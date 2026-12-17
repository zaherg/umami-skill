import pkg from "../package.json";
import { CliError, EXIT_CONFIG, redactSecret, sanitizeOutputValue } from "./config.ts";

export const DEFAULT_TIMEOUT_MS = 30_000;
const USER_AGENT = `umami-analytics-cli/${pkg.version}`;

const BLOCKED_API_PREFIXES = [
  "/api/auth",
  "/api/me/password",
  "/api/me/api-keys",
  "/api/2fa",
  "/api/users",
  "/api/admin",
];

const UUID_RE =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$/;

export const STAT_KEYS = [
  "pageviews",
  "visitors",
  "visits",
  "bounces",
  "totaltime",
] as const;

export type StatKey = (typeof STAT_KEYS)[number];

export interface Website {
  id: string;
  name: string;
  domain: string;
  shareId?: string | null;
  teamId?: string | null;
  createdAt?: string | null;
  [key: string]: unknown;
}

export interface SiteSummary {
  id: string;
  name: string;
  domain: string;
}

export interface StatBlock {
  pageviews: number;
  visitors: number;
  visits: number;
  bounces: number;
  totaltime: number;
  bounceRate: number;
  avgVisitDurationSeconds: number;
}

export interface NormalizedStats extends StatBlock {
  comparison?: StatBlock;
}

export class ApiError extends CliError {
  readonly status: number | null;

  constructor(status: number | null, message: string, code = "API_ERROR") {
    super(message, {
      code,
      exitCode: status === 401 ? EXIT_CONFIG : 1,
      details: status === null ? undefined : { status },
    });
    this.name = "ApiError";
    this.status = status;
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function validateApiPath(rawPath: string): string {
  const path = rawPath.trim();
  if (!path.startsWith("/api/")) {
    throw new CliError("API path must start with '/api/'.", { code: "INVALID_PATH" });
  }
  if (path.includes("?") || path.includes("#") || path.includes("\\")) {
    throw new CliError(
      "API path must not contain query strings ('?'), fragments ('#'), or backslashes. Pass query parameters via --param KEY=VALUE.",
      { code: "INVALID_PATH" },
    );
  }
  let decoded: string;
  try {
    decoded = decodeURIComponent(path);
  } catch {
    throw new CliError("API path contains invalid percent-encoding.", {
      code: "INVALID_PATH",
    });
  }
  const normalized = decoded.replace(/[\\/]+/g, "/").toLowerCase();
  if (normalized.split("/").includes("..")) {
    throw new CliError("API path must not contain path traversal ('..').", {
      code: "INVALID_PATH",
    });
  }
  for (const blocked of BLOCKED_API_PREFIXES) {
    if (normalized === blocked || normalized.startsWith(`${blocked}/`)) {
      throw new CliError(
        `Path '${path}' is blocked because Umami API keys cannot access account, auth, or admin routes.`,
        { code: "BLOCKED_PATH" },
      );
    }
  }
  return path;
}

function safeErrorDetail(body: string, apiKey?: string): string {
  const text = body.trim();
  if (!text) {
    return "empty response body";
  }
  try {
    const parsed: unknown = JSON.parse(text);
    if (isRecord(parsed)) {
      const error = parsed.error;
      if (isRecord(error)) {
        const message = error.message;
        const code = error.code;
        if (typeof message === "string" && typeof code === "string") {
          return redactSecret(`${message} (${code})`, apiKey);
        }
        if (typeof message === "string") {
          return redactSecret(message, apiKey);
        }
      }
      if (typeof error === "string") {
        return redactSecret(error, apiKey);
      }
      if (typeof parsed.message === "string") {
        return redactSecret(parsed.message, apiKey);
      }
    }
  } catch {
    // Fall through to plain text truncation.
  }
  return redactSecret(text.replace(/\s+/g, " ").slice(0, 300), apiKey);
}

export async function apiGet(options: {
  baseUrl: string;
  apiKey?: string;
  path: string;
  params?: Record<string, string | number | boolean | undefined>;
  timeoutMs?: number;
}): Promise<unknown> {
  const { baseUrl, apiKey, path, params = {}, timeoutMs = DEFAULT_TIMEOUT_MS } = options;
  const cleanPath = validateApiPath(path);

  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === "") {
      continue;
    }
    search.set(k, String(v));
  }
  const qs = search.toString();
  const url = `${baseUrl}${cleanPath}${qs ? `?${qs}` : ""}`;

  const headers: Record<string, string> = {
    Accept: "application/json",
    "User-Agent": USER_AGENT,
  };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  let response: Response;
  let bodyText: string;
  try {
    response = await fetch(url, {
      method: "GET",
      headers,
      redirect: "manual",
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      const locHint = location ? ` (Location: ${redactSecret(location, apiKey)})` : "";
      throw new ApiError(
        response.status,
        `Unexpected HTTP ${response.status} redirect from ${baseUrl}${locHint}. Refusing to forward credentials across redirects; update UMAMI_URL to the canonical destination URL.`,
        "UNEXPECTED_REDIRECT",
      );
    }

    bodyText = await response.text();
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    const name = error instanceof Error ? error.name : "";
    if (name === "TimeoutError" || name === "AbortError") {
      throw new ApiError(
        null,
        `Timed out reaching Umami at ${baseUrl} after ${timeoutMs}ms.`,
        "TIMEOUT",
      );
    }
    throw new ApiError(
      null,
      `Could not reach Umami at ${baseUrl}. Check UMAMI_URL and network access.`,
      "NETWORK_ERROR",
    );
  }

  if (!response.ok) {
    const detail = safeErrorDetail(bodyText, apiKey);
    let hint = "";
    if (response.status === 401) {
      hint = " Verify UMAMI_KEY is a valid API key for this self-hosted instance.";
    } else if (response.status === 403) {
      hint = " This API key or account does not have permission to read the requested resource.";
    } else if (response.status === 404) {
      hint = " Verify the website ID, endpoint path, and Umami version.";
    } else if (response.status === 400) {
      hint = " Verify the query parameters, metric type, and date range.";
    }
    throw new ApiError(
      response.status,
      `Umami API returned HTTP ${response.status}: ${detail}.${hint}`,
      response.status === 401 ? "UNAUTHORIZED" : "API_ERROR",
    );
  }

  if (!bodyText.trim()) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(bodyText);
    return sanitizeOutputValue(parsed, apiKey);
  } catch {
    throw new ApiError(
      null,
      `Umami returned a non-JSON response from ${cleanPath}. Verify UMAMI_URL points to a self-hosted Umami instance.`,
      "NON_JSON_RESPONSE",
    );
  }
}

function parseWebsite(raw: unknown): Website | null {
  if (!isRecord(raw) || typeof raw.id !== "string") {
    return null;
  }
  return {
    ...raw,
    id: raw.id,
    name: typeof raw.name === "string" ? raw.name : "",
    domain: typeof raw.domain === "string" ? raw.domain : "",
  };
}

export async function listWebsites(options: {
  baseUrl: string;
  apiKey: string;
  search?: string;
  includeTeams?: boolean;
  timeoutMs?: number;
}): Promise<Website[]> {
  const websites: Website[] = [];
  const seen = new Set<string>();
  let page = 1;

  while (page <= 100) {
    const params: Record<string, string | number | boolean | undefined> = {
      page,
      pageSize: 100,
      includeTeams: options.includeTeams === false ? undefined : true,
      search: options.search,
    };
    const data = await apiGet({
      baseUrl: options.baseUrl,
      apiKey: options.apiKey,
      path: "/api/websites",
      params,
      timeoutMs: options.timeoutMs,
    });

    if (!isRecord(data) || !Array.isArray(data.data)) {
      throw new ApiError(
        null,
        "Unexpected response shape from /api/websites: expected an object with a 'data' array.",
        "UNEXPECTED_RESPONSE",
      );
    }

    const batch = data.data;
    let added = 0;
    for (const item of batch) {
      const site = parseWebsite(item);
      if (site && !seen.has(site.id)) {
        seen.add(site.id);
        websites.push(site);
        added += 1;
      }
    }

    const totalRaw = Number(data.count);
    const total = Number.isFinite(totalRaw) ? totalRaw : websites.length;
    if (batch.length === 0 || added === 0 || websites.length >= total) {
      break;
    }
    page += 1;
  }

  return websites;
}

function normalizeDomain(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .split("/")[0]!
    .replace(/^www\./, "");
}

export function toSiteSummary(site: Website): SiteSummary {
  return {
    id: site.id,
    name: site.name,
    domain: site.domain,
  };
}

export async function resolveSite(options: {
  baseUrl: string;
  apiKey: string;
  identifier: string;
  timeoutMs?: number;
}): Promise<Website> {
  const ident = options.identifier.trim();
  if (!ident) {
    throw new CliError("--site must not be empty.", { code: "INVALID_SITE" });
  }

  if (UUID_RE.test(ident)) {
    try {
      const raw = await apiGet({
        baseUrl: options.baseUrl,
        apiKey: options.apiKey,
        path: `/api/websites/${ident}`,
        timeoutMs: options.timeoutMs,
      });
      const site = parseWebsite(raw);
      if (site) {
        return site;
      }
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 404)) {
        throw error;
      }
    }
    throw new CliError(`Site '${ident}' not found.`, { code: "SITE_NOT_FOUND" });
  }

  const websites = await listWebsites({
    baseUrl: options.baseUrl,
    apiKey: options.apiKey,
    includeTeams: true,
    timeoutMs: options.timeoutMs,
  });

  const lower = ident.toLowerCase();
  const normIdent = normalizeDomain(ident);

  const matches = websites.filter((w) => {
    const domain = w.domain.trim().toLowerCase();
    const name = w.name.trim().toLowerCase();
    return (
      domain === lower ||
      (normIdent !== "" && normalizeDomain(domain) === normIdent) ||
      name === lower
    );
  });

  if (matches.length === 1) {
    return matches[0]!;
  }
  if (matches.length > 1) {
    const choices = matches.map((w) => `${w.name} (${w.domain}, ${w.id})`).join(", ");
    throw new CliError(
      `Site '${ident}' is ambiguous. Matching websites: ${choices}. Pass a domain or UUID.`,
      { code: "AMBIGUOUS_SITE" },
    );
  }

  const suggestions = websites.filter(
    (w) => w.name.toLowerCase().includes(lower) || w.domain.toLowerCase().includes(lower),
  );
  const formatList = (list: Website[]) =>
    list.map((w) => `${w.name} (${w.domain}, ${w.id})`).join(", ");
  const hint =
    suggestions.length > 0
      ? ` Did you mean: ${formatList(suggestions)}? Pass the exact domain, name, or UUID.`
      : ` Accessible websites: ${websites.length > 0 ? formatList(websites) : "none"}.`;
  throw new CliError(`Site '${ident}' not found.${hint}`, {
    code: "SITE_NOT_FOUND",
  });
}

export function parseStrictNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return null;
}

function round(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function computeDerived(metrics: {
  visits: number;
  bounces: number;
  totaltime: number;
}): { bounceRate: number; avgVisitDurationSeconds: number } {
  if (metrics.visits <= 0) {
    return { bounceRate: 0, avgVisitDurationSeconds: 0 };
  }
  return {
    bounceRate: round((metrics.bounces / metrics.visits) * 100, 2),
    avgVisitDurationSeconds: round(metrics.totaltime / metrics.visits, 2),
  };
}

function parseStatBlock(raw: unknown, label: string): StatBlock {
  if (!isRecord(raw)) {
    throw new ApiError(
      null,
      `Unexpected response shape for ${label}: expected an object.`,
      "UNEXPECTED_RESPONSE",
    );
  }
  const values = {} as Record<StatKey, number>;
  for (const key of STAT_KEYS) {
    const parsed = parseStrictNumber(raw[key]);
    if (parsed === null) {
      throw new ApiError(
        null,
        `Unexpected response shape for ${label}: missing or non-numeric '${key}' field.`,
        "UNEXPECTED_RESPONSE",
      );
    }
    values[key] = parsed;
  }
  return {
    ...values,
    ...computeDerived(values),
  };
}

export function normalizeStats(raw: unknown): NormalizedStats {
  const current = parseStatBlock(raw, "/stats");
  const obj = raw as Record<string, unknown>;
  const comparison =
    obj.comparison !== undefined && obj.comparison !== null
      ? parseStatBlock(obj.comparison, "/stats.comparison")
      : undefined;
  return comparison ? { ...current, comparison } : current;
}

export function extractActiveCount(raw: unknown): number {
  if (!isRecord(raw)) {
    throw new ApiError(
      null,
      "Unexpected response shape from /active: expected an object with numeric 'visitors'.",
      "UNEXPECTED_RESPONSE",
    );
  }
  const visitors = parseStrictNumber(raw.visitors);
  if (visitors === null) {
    throw new ApiError(
      null,
      "Unexpected response shape from /active: missing or non-numeric 'visitors' field.",
      "UNEXPECTED_RESPONSE",
    );
  }
  return visitors;
}
