import pkg from "../package.json";
import {
  CliError,
  EXIT_CONFIG,
  isUmamiCloudUrl,
  redactSecret,
  sanitizeOutputValue,
  validateBaseUrl,
} from "./config.ts";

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

export const FILTER_COLUMN_NAMES = [
  "path",
  "referrer",
  "title",
  "query",
  "os",
  "browser",
  "device",
  "country",
  "region",
  "city",
  "tag",
  "hostname",
  "distinctId",
  "language",
  "event",
  "eventType",
  "utmSource",
  "utmMedium",
  "utmCampaign",
  "utmContent",
  "utmTerm",
] as const;

const FILTER_COLUMN_SET = new Set<string>(FILTER_COLUMN_NAMES);

export type StatKey = (typeof STAT_KEYS)[number];
export type EntityType = "website" | "link" | "pixel";

export interface Website {
  id: string;
  name: string;
  domain: string;
  slug?: string | null;
  url?: string | null;
  entityType?: EntityType;
  shareId?: string | null;
  teamId?: string | null;
  createdAt?: string | null;
  [key: string]: unknown;
}

export interface SiteSummary {
  id: string;
  name: string;
  domain: string;
  type?: EntityType;
  slug?: string;
}

export interface TrackedLink {
  id: string;
  name: string;
  url: string;
  slug: string;
  userId?: string | null;
  teamId?: string | null;
  createdAt?: string | null;
  [key: string]: unknown;
}

export interface TrackingPixel {
  id: string;
  name: string;
  slug: string;
  userId?: string | null;
  teamId?: string | null;
  createdAt?: string | null;
  [key: string]: unknown;
}

export interface TeamRecord {
  id: string;
  name: string;
  accessCode?: string | null;
  createdAt?: string | null;
  [key: string]: unknown;
}

export interface BoardRecord {
  id: string;
  name: string;
  description?: string | null;
  type?: string | null;
  userId?: string | null;
  teamId?: string | null;
  parameters?: unknown;
  createdAt?: string | null;
  [key: string]: unknown;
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

// Umami omits entry, exit, and domain from filterParams: bare keys are silently stripped by Zod
// with HTTP 200 unfiltered data, and suffixed keys query raw url_path or referrer_domain SQL.
export function parseExtraParams(
  items: string[],
  options: { raw?: boolean } = {},
): Record<string, string> {
  const params: Record<string, string> = {};
  const bareFilters: Array<[string, string]> = [];
  const filterCounts: Record<string, number> = {};
  for (const item of items) {
    const idx = item.indexOf("=");
    if (idx <= 0) {
      throw new CliError(
        `Invalid --param '${item}'. Expected KEY=VALUE with a non-empty key.`,
        { code: "INVALID_ARGS" },
      );
    }
    const key = item.slice(0, idx).trim();
    if (!key) {
      throw new CliError(`Invalid --param '${item}': key must not be empty.`, {
        code: "INVALID_ARGS",
      });
    }
    if (!options.raw) {
      const baseKey = key.replace(/\d+$/, "");
      if (baseKey === "entry" || baseKey === "exit") {
        throw new CliError(
          `Unsupported filter '${key}' in --param. Umami does not filter by '${baseKey}'. Use --param path=<PATH> to filter by URL, 'umami metrics --type ${baseKey}' to rank ${baseKey} pages, or 'umami journeys' to anchor flows.`,
          { code: "INVALID_ARGS" },
        );
      }
      if (baseKey === "domain") {
        throw new CliError(
          `Unsupported filter '${key}' in --param. Umami does not filter by 'domain'. Use --param referrer=<DOMAIN> to filter by referrer or 'umami metrics --type domain' to rank grouped referrer domains.`,
          { code: "INVALID_ARGS" },
        );
      }
    }
    const value = item.slice(idx + 1);
    if (FILTER_COLUMN_SET.has(key)) {
      bareFilters.push([key, value]);
    } else {
      params[key] = value;
    }
  }
  for (const [key, value] of bareFilters) {
    const count = filterCounts[key] ?? 0;
    filterCounts[key] = count + 1;
    let targetKey = count === 0 ? key : `${key}${count}`;
    let suffix = count === 0 ? 1 : count;
    while (Object.hasOwn(params, targetKey)) {
      targetKey = `${key}${suffix}`;
      suffix += 1;
    }
    params[targetKey] = value;
  }
  return params;
}

function parseApiPath(rawPath: string): {
  canonicalPath: string;
  sourcePrefix: "/api" | "/v1" | "/v1/us" | "/v1/eu";
} {
  const path = rawPath.trim();
  if (/[\s\x00-\x1f\x7f]/.test(path)) {
    throw new CliError("API path must not contain whitespace or control characters.", {
      code: "INVALID_PATH",
    });
  }
  if (
    path.includes("?") ||
    path.includes("#") ||
    path.includes("\\") ||
    /%(?:2f|5c)/i.test(path)
  ) {
    throw new CliError(
      "API path must not contain query strings ('?'), fragments ('#'), backslashes, or encoded path separators. Pass query parameters via --param KEY=VALUE.",
      { code: "INVALID_PATH" },
    );
  }
  if (!/^\/(?:api|v1)(?:\/|$)/.test(path)) {
    throw new CliError("API path must start with '/api/' (or '/v1/' for Umami Cloud).", {
      code: "INVALID_PATH",
    });
  }
  if (/^\/(?:api|v1(?:\/(?:us|eu))?)\/?$/i.test(path)) {
    throw new CliError("API path must include a resource segment after '/api/' or '/v1/'.", {
      code: "INVALID_PATH",
    });
  }

  let decoded: string;
  try {
    decoded = decodeURIComponent(path);
  } catch {
    throw new CliError("API path contains invalid percent-encoding.", {
      code: "INVALID_PATH",
    });
  }
  if (/[\s\x00-\x1f\x7f]/.test(decoded)) {
    throw new CliError("API path must not contain whitespace or control characters.", {
      code: "INVALID_PATH",
    });
  }

  const rawSegments = path.split("/");
  const decodedSegments = decoded.split("/");

  let sourcePrefix: "/api" | "/v1" | "/v1/us" | "/v1/eu";
  let resourceStartIndex: number;
  if (rawSegments[1] === "api") {
    sourcePrefix = "/api";
    resourceStartIndex = 2;
  } else {
    const seg2 = decodedSegments[2]?.toLowerCase();
    if (seg2 === "us") {
      sourcePrefix = "/v1/us";
      resourceStartIndex = 3;
    } else if (seg2 === "eu") {
      sourcePrefix = "/v1/eu";
      resourceStartIndex = 3;
    } else {
      sourcePrefix = "/v1";
      resourceStartIndex = 2;
    }
  }

  for (let i = 1; i < decodedSegments.length; i += 1) {
    if (decodedSegments[i] === "..") {
      throw new CliError("API path must not contain path traversal ('..').", {
        code: "INVALID_PATH",
      });
    }
  }
  for (let i = 1; i < decodedSegments.length; i += 1) {
    if (decodedSegments[i] === ".") {
      throw new CliError("API path must not contain dot segments ('.').", {
        code: "INVALID_PATH",
      });
    }
  }
  for (let i = 1; i < decodedSegments.length; i += 1) {
    if (decodedSegments[i] === "") {
      if (i === decodedSegments.length - 1) {
        if (decodedSegments.length <= resourceStartIndex + 1) {
          throw new CliError(
            "API path must include a resource segment after '/api/' or '/v1/'.",
            { code: "INVALID_PATH" },
          );
        }
        throw new CliError(
          "API path must not contain empty '//' segments or trailing slashes.",
          { code: "INVALID_PATH" },
        );
      }
      throw new CliError("API path must not contain empty '//' segments.", {
        code: "INVALID_PATH",
      });
    }
  }

  const resourceRaw = rawSegments.slice(resourceStartIndex);
  const resourceDecoded = decodedSegments.slice(resourceStartIndex);
  if (resourceDecoded.length === 0) {
    throw new CliError("API path must include a resource segment after '/api/' or '/v1/'.", {
      code: "INVALID_PATH",
    });
  }

  const canonicalNormalized = `/api/${resourceDecoded.join("/").toLowerCase()}`;
  for (const blocked of BLOCKED_API_PREFIXES) {
    if (canonicalNormalized === blocked || canonicalNormalized.startsWith(`${blocked}/`)) {
      throw new CliError(
        `Path '${path}' is blocked because Umami API keys cannot access account, auth, or admin routes.`,
        { code: "BLOCKED_PATH" },
      );
    }
  }

  const canonicalPath = `/api/${resourceRaw.join("/")}`;
  const urlCheckPath = canonicalPath.replaceAll(
    "{websiteId}",
    "00000000-0000-4000-8000-000000000000",
  );
  if (new URL(`https://umami.invalid${urlCheckPath}`).pathname !== urlCheckPath) {
    throw new CliError("API path contains unencoded special characters.", {
      code: "INVALID_PATH",
    });
  }

  return { canonicalPath, sourcePrefix };
}

export function validateApiPath(rawPath: string): string {
  return parseApiPath(rawPath).canonicalPath;
}

export function resolveRequestPath(
  baseUrl: string,
  rawPath: string,
): {
  normalizedBaseUrl: string;
  cloudMode: boolean;
  wirePath: string;
  requestPath: string;
} {
  const normalizedBaseUrl = validateBaseUrl(baseUrl);
  const { canonicalPath, sourcePrefix } = parseApiPath(rawPath);
  const cloudMode = isUmamiCloudUrl(normalizedBaseUrl);

  if (sourcePrefix !== "/api") {
    if (!cloudMode) {
      throw new CliError(
        "Paths starting with '/v1/' are only valid for Umami Cloud. Use '/api/...' for self-hosted Umami.",
        { code: "INVALID_PATH" },
      );
    }
    if (sourcePrefix === "/v1/us" || sourcePrefix === "/v1/eu") {
      const baseCloudPath = new URL(normalizedBaseUrl).pathname.toLowerCase();
      if (sourcePrefix !== baseCloudPath) {
        throw new CliError(
          `Regional path '${sourcePrefix}/...' conflicts with configured UMAMI_URL '${normalizedBaseUrl}'. Use '/v1/...' (or '/api/...') or update UMAMI_URL.`,
          { code: "INVALID_PATH" },
        );
      }
    }
  }

  const wirePath = cloudMode ? canonicalPath.slice(4) : canonicalPath;
  const basePathname = new URL(normalizedBaseUrl).pathname.replace(/\/+$/, "");
  const requestPath = wirePath.includes("{websiteId}")
    ? `${basePathname}${wirePath}`
    : new URL(`${normalizedBaseUrl}${wirePath}`).pathname;
  return { normalizedBaseUrl, cloudMode, wirePath, requestPath };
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
  const { normalizedBaseUrl, cloudMode, wirePath } = resolveRequestPath(baseUrl, path);

  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === "") {
      continue;
    }
    search.set(k, String(v));
  }
  const qs = search.toString();
  const url = `${normalizedBaseUrl}${wirePath}${qs ? `?${qs}` : ""}`;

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
        `Unexpected HTTP ${response.status} redirect from ${normalizedBaseUrl}${locHint}. Refusing to forward credentials across redirects; update UMAMI_URL to the canonical destination URL.`,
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
        `Timed out reaching Umami at ${normalizedBaseUrl} after ${timeoutMs}ms.`,
        "TIMEOUT",
      );
    }
    throw new ApiError(
      null,
      `Could not reach Umami at ${normalizedBaseUrl}. Check UMAMI_URL and network access.`,
      "NETWORK_ERROR",
    );
  }

  if (!response.ok) {
    const detail = safeErrorDetail(bodyText, apiKey);
    let hint = "";
    if (response.status === 401) {
      hint = " Verify UMAMI_KEY is a valid API key for this Umami instance.";
    } else if (response.status === 403) {
      hint = " This API key or account does not have permission to read the requested resource.";
    } else if (response.status === 404) {
      hint = " Verify the website ID, endpoint path, and Umami version.";
    } else if (response.status === 400) {
      hint =
        cloudMode && !apiKey
          ? " Umami Cloud requires UMAMI_KEY on all requests, including heartbeat."
          : " Verify the query parameters, metric type, and date range.";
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
      `Umami returned a non-JSON response from ${wirePath}. Verify UMAMI_URL points to an Umami v3 or Umami Cloud endpoint.`,
      "NON_JSON_RESPONSE",
    );
  }
}

export async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  if (!Number.isInteger(limit) || limit < 1) {
    throw new CliError(`Concurrency limit must be a positive integer, got ${limit}.`, {
      code: "INVALID_ARGS",
    });
  }
  const results = new Array<R>(items.length);
  let nextIndex = 0;
  let failed = false;
  const workerCount = Math.min(limit, items.length);

  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (!failed && nextIndex < items.length) {
        const current = nextIndex;
        nextIndex += 1;
        try {
          results[current] = await fn(items[current]!);
        } catch (error) {
          failed = true;
          throw error;
        }
      }
    }),
  );

  return results;
}

export async function fetchAllPages<T extends { id: string }>(options: {
  baseUrl: string;
  apiKey: string;
  path: string;
  params?: Record<string, string | number | boolean | undefined>;
  parseItem: (raw: unknown) => T | null;
  timeoutMs?: number;
}): Promise<T[]> {
  const items: T[] = [];
  const seen = new Set<string>();
  let page = 1;

  while (page <= 100) {
    const data = await apiGet({
      baseUrl: options.baseUrl,
      apiKey: options.apiKey,
      path: options.path,
      params: {
        ...options.params,
        page,
        pageSize: 100,
      },
      timeoutMs: options.timeoutMs,
    });

    if (!isRecord(data) || !Array.isArray(data.data)) {
      throw new ApiError(
        null,
        `Unexpected response shape from ${options.path}: expected an object with a 'data' array.`,
        "UNEXPECTED_RESPONSE",
      );
    }

    const batch = data.data;
    let added = 0;
    for (const rawItem of batch) {
      const parsed = options.parseItem(rawItem);
      if (parsed && !seen.has(parsed.id)) {
        seen.add(parsed.id);
        items.push(parsed);
        added += 1;
      }
    }

    const totalRaw = Number(data.count);
    const total = Number.isFinite(totalRaw) ? totalRaw : items.length;
    if (batch.length === 0 || added === 0 || items.length >= total) {
      break;
    }
    page += 1;
  }

  return items;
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

function parseLink(raw: unknown): TrackedLink | null {
  if (!isRecord(raw) || typeof raw.id !== "string") {
    return null;
  }
  return {
    ...raw,
    id: raw.id,
    name: typeof raw.name === "string" ? raw.name : "",
    url: typeof raw.url === "string" ? raw.url : "",
    slug: typeof raw.slug === "string" ? raw.slug : "",
  };
}

function parsePixel(raw: unknown): TrackingPixel | null {
  if (!isRecord(raw) || typeof raw.id !== "string") {
    return null;
  }
  return {
    ...raw,
    id: raw.id,
    name: typeof raw.name === "string" ? raw.name : "",
    slug: typeof raw.slug === "string" ? raw.slug : "",
  };
}

function parseTeam(raw: unknown): TeamRecord | null {
  if (!isRecord(raw) || typeof raw.id !== "string") {
    return null;
  }
  return {
    ...raw,
    id: raw.id,
    name: typeof raw.name === "string" ? raw.name : "",
  };
}

function parseBoard(raw: unknown): BoardRecord | null {
  if (!isRecord(raw) || typeof raw.id !== "string") {
    return null;
  }
  return {
    ...raw,
    id: raw.id,
    name: typeof raw.name === "string" ? raw.name : "",
  };
}

function linkToSite(link: TrackedLink): Website {
  return {
    ...link,
    id: link.id,
    name: link.name,
    domain: link.url || link.slug,
    slug: link.slug,
    url: link.url,
    entityType: "link",
  };
}

function pixelToSite(pixel: TrackingPixel): Website {
  return {
    ...pixel,
    id: pixel.id,
    name: pixel.name,
    domain: pixel.slug,
    slug: pixel.slug,
    entityType: "pixel",
  };
}

export async function listWebsites(options: {
  baseUrl: string;
  apiKey: string;
  search?: string;
  includeTeams?: boolean;
  timeoutMs?: number;
}): Promise<Website[]> {
  return fetchAllPages({
    baseUrl: options.baseUrl,
    apiKey: options.apiKey,
    path: "/api/websites",
    params: {
      includeTeams: options.includeTeams === false ? undefined : true,
      search: options.search,
    },
    parseItem: parseWebsite,
    timeoutMs: options.timeoutMs,
  });
}

export async function listTeams(options: {
  baseUrl: string;
  apiKey: string;
  timeoutMs?: number;
}): Promise<TeamRecord[]> {
  return fetchAllPages({
    baseUrl: options.baseUrl,
    apiKey: options.apiKey,
    path: "/api/teams",
    parseItem: parseTeam,
    timeoutMs: options.timeoutMs,
  });
}

async function listUserAndTeamEntities<T extends { id: string }>(options: {
  baseUrl: string;
  apiKey: string;
  personalPath: string;
  teamSubpath: "links" | "pixels" | "boards";
  parseItem: (raw: unknown) => T | null;
  search?: string;
  includeTeams?: boolean;
  timeoutMs?: number;
}): Promise<T[]> {
  const personal = await fetchAllPages({
    baseUrl: options.baseUrl,
    apiKey: options.apiKey,
    path: options.personalPath,
    params: { search: options.search },
    parseItem: options.parseItem,
    timeoutMs: options.timeoutMs,
  });

  if (options.includeTeams === false) {
    return personal;
  }

  let teams: TeamRecord[] = [];
  try {
    teams = await listTeams({
      baseUrl: options.baseUrl,
      apiKey: options.apiKey,
      timeoutMs: options.timeoutMs,
    });
  } catch (error) {
    if (!(error instanceof ApiError && (error.status === 403 || error.status === 404))) {
      throw error;
    }
  }

  if (teams.length === 0) {
    return personal;
  }

  const teamBatches = await mapWithConcurrency(teams, 5, async (team) => {
    try {
      return await fetchAllPages({
        baseUrl: options.baseUrl,
        apiKey: options.apiKey,
        path: `/api/teams/${team.id}/${options.teamSubpath}`,
        params: { search: options.search },
        parseItem: options.parseItem,
        timeoutMs: options.timeoutMs,
      });
    } catch (error) {
      if (error instanceof ApiError && (error.status === 401 || error.status === 403 || error.status === 404)) {
        return [];
      }
      throw error;
    }
  });

  const merged = [...personal];
  const seen = new Set(personal.map((item) => item.id));
  for (const batch of teamBatches) {
    for (const item of batch) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        merged.push(item);
      }
    }
  }
  return merged;
}

export async function listLinks(options: {
  baseUrl: string;
  apiKey: string;
  search?: string;
  includeTeams?: boolean;
  timeoutMs?: number;
}): Promise<TrackedLink[]> {
  return listUserAndTeamEntities({
    ...options,
    personalPath: "/api/links",
    teamSubpath: "links",
    parseItem: parseLink,
  });
}

export async function listPixels(options: {
  baseUrl: string;
  apiKey: string;
  search?: string;
  includeTeams?: boolean;
  timeoutMs?: number;
}): Promise<TrackingPixel[]> {
  return listUserAndTeamEntities({
    ...options,
    personalPath: "/api/pixels",
    teamSubpath: "pixels",
    parseItem: parsePixel,
  });
}

export async function listBoards(options: {
  baseUrl: string;
  apiKey: string;
  search?: string;
  includeTeams?: boolean;
  timeoutMs?: number;
}): Promise<BoardRecord[]> {
  return listUserAndTeamEntities({
    ...options,
    personalPath: "/api/boards",
    teamSubpath: "boards",
    parseItem: parseBoard,
  });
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
    ...(site.entityType && site.entityType !== "website" ? { type: site.entityType } : {}),
    ...(site.entityType && site.entityType !== "website" && typeof site.slug === "string" && site.slug
      ? { slug: site.slug }
      : {}),
  };
}

export async function resolveSite(options: {
  baseUrl: string;
  apiKey: string;
  identifier: string;
  websitesOnly?: boolean;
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

    if (!options.websitesOnly) {
      // Umami v3 uses /api/websites/{id}/* analytics routes for tracked Links and Pixels,
      // while GET /api/websites/{id} returns null for non-website entities.
      try {
        const rawLink = await apiGet({
          baseUrl: options.baseUrl,
          apiKey: options.apiKey,
          path: `/api/links/${ident}`,
          timeoutMs: options.timeoutMs,
        });
        const link = parseLink(rawLink);
        if (link) {
          return linkToSite(link);
        }
      } catch (error) {
        if (!(error instanceof ApiError && (error.status === 401 || error.status === 403 || error.status === 404))) {
          throw error;
        }
      }

      try {
        const rawPixel = await apiGet({
          baseUrl: options.baseUrl,
          apiKey: options.apiKey,
          path: `/api/pixels/${ident}`,
          timeoutMs: options.timeoutMs,
        });
        const pixel = parsePixel(rawPixel);
        if (pixel) {
          return pixelToSite(pixel);
        }
      } catch (error) {
        if (!(error instanceof ApiError && (error.status === 401 || error.status === 403 || error.status === 404))) {
          throw error;
        }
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

  const exactDomainMatches = websites.filter(
    (w) => w.domain.trim().toLowerCase() === lower,
  );
  const exactNameMatches =
    exactDomainMatches.length > 0
      ? []
      : websites.filter((w) => w.name.trim().toLowerCase() === lower);
  const normalizedMatches =
    exactDomainMatches.length > 0 || exactNameMatches.length > 0 || normIdent === ""
      ? []
      : websites.filter((w) => normalizeDomain(w.domain) === normIdent);

  const matches =
    exactDomainMatches.length > 0
      ? exactDomainMatches
      : exactNameMatches.length > 0
        ? exactNameMatches
        : normalizedMatches;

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

  let extraEntities: Website[] = [];
  if (!options.websitesOnly) {
    const [links, pixels] = await Promise.all([
      listLinks({
        baseUrl: options.baseUrl,
        apiKey: options.apiKey,
        includeTeams: true,
        timeoutMs: options.timeoutMs,
      }).catch((error) => {
        if (error instanceof ApiError && (error.status === 403 || error.status === 404)) {
          return [] as TrackedLink[];
        }
        throw error;
      }),
      listPixels({
        baseUrl: options.baseUrl,
        apiKey: options.apiKey,
        includeTeams: true,
        timeoutMs: options.timeoutMs,
      }).catch((error) => {
        if (error instanceof ApiError && (error.status === 403 || error.status === 404)) {
          return [] as TrackingPixel[];
        }
        throw error;
      }),
    ]);

    extraEntities = [...links.map(linkToSite), ...pixels.map(pixelToSite)];
    const entityMatches = extraEntities.filter((item) => {
      const slug = (item.slug ?? "").trim().toLowerCase();
      const name = item.name.trim().toLowerCase();
      return slug === lower || name === lower;
    });

    if (entityMatches.length === 1) {
      return entityMatches[0]!;
    }
    if (entityMatches.length > 1) {
      const choices = entityMatches
        .map((item) => `${item.name} (${item.entityType}:${item.slug ?? item.domain}, ${item.id})`)
        .join(", ");
      throw new CliError(
        `Identifier '${ident}' matched multiple links/pixels: ${choices}. Pass the exact UUID.`,
        { code: "AMBIGUOUS_SITE" },
      );
    }
  }

  const allCandidates = [...websites, ...extraEntities];
  const suggestions = allCandidates.filter(
    (w) =>
      w.name.toLowerCase().includes(lower) ||
      w.domain.toLowerCase().includes(lower) ||
      (typeof w.slug === "string" && w.slug.toLowerCase().includes(lower)),
  );
  const formatItem = (w: Website) =>
    w.entityType && w.entityType !== "website"
      ? `${w.name} (${w.entityType}:${w.slug ?? w.domain}, ${w.id})`
      : `${w.name} (${w.domain}, ${w.id})`;
  const formatList = (list: Website[]) => list.map(formatItem).join(", ");
  const hint =
    suggestions.length > 0
      ? ` Did you mean: ${formatList(suggestions)}? Pass the exact domain, slug, name, or UUID.`
      : ` Accessible targets: ${allCandidates.length > 0 ? formatList(allCandidates) : "none"}.`;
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
