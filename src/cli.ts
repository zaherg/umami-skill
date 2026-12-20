import { createInterface } from "node:readline";
import { parseArgs } from "node:util";
import {
  ApiError,
  apiGet,
  computeDerived,
  DEFAULT_TIMEOUT_MS,
  extractActiveCount,
  fetchAllPages,
  isRecord,
  listBoards,
  listLinks,
  listPixels,
  listTeams,
  listWebsites,
  mapWithConcurrency,
  normalizeStats,
  parseExtraParams,
  parseStrictNumber,
  resolveRequestPath,
  resolveSite,
  STAT_KEYS,
  toSiteSummary,
  type NormalizedStats,
  type SiteSummary,
  type Website,
} from "./client.ts";
import {
  clearConfig,
  CliError,
  EXIT_ERROR,
  EXIT_OK,
  mergeStoredConfig,
  redactSecret,
  requireCredentials,
  resolveConfig,
  saveConfig,
  validateApiKey,
  validateBaseUrl,
  validateTimezoneName,
  type ResolvedConfig,
} from "./config.ts";
import {
  resolveDateRange,
  resolveTimeUnitInfo,
  type ResolvedDateRange,
} from "./dates.ts";
import {
  BREAKDOWN_DIMENSIONS,
  CLI_VERSION,
  COMMAND_HELP,
  ERROR_STATUSES,
  ERROR_VALUE_TYPES,
  METRIC_TYPES,
  PERFORMANCE_METRICS,
  PERFORMANCE_METRIC_TYPES,
  REVENUE_METRIC_TYPES,
  ROOT_HELP,
  SAVED_BREAKDOWN_FIELDS,
} from "./help.ts";

type OptionSpec = Record<
  string,
  { type: "string" | "boolean"; short?: string; multiple?: boolean }
>;
type ParsedValues = Record<string, string | boolean | (string | boolean)[] | undefined>;

interface Credentials {
  url: string;
  key: string;
  timezone: string;
}

interface CommandContext {
  values: ParsedValues;
  positionals: string[];
  timeoutMs: number;
  pretty: boolean;
  config?: ResolvedConfig;
  creds?: Credentials;
  site?: Website;
  secretRef: { value?: string };
}

interface CommandDef {
  help: string;
  options: OptionSpec;
  allowPositionals?: boolean;
  requiresAuth?: boolean;
  requiresSite?: boolean;
  run: (ctx: CommandContext) => Promise<unknown>;
}

const METRIC_TYPE_SET = new Set<string>(METRIC_TYPES);
const BREAKDOWN_DIMENSION_SET = new Set<string>(BREAKDOWN_DIMENSIONS);
const SAVED_BREAKDOWN_FIELD_SET = new Set<string>(SAVED_BREAKDOWN_FIELDS);
const PERFORMANCE_METRIC_SET = new Set<string>(PERFORMANCE_METRICS);
const PERFORMANCE_METRIC_TYPE_SET = new Set<string>(PERFORMANCE_METRIC_TYPES);
const REVENUE_METRIC_TYPE_SET = new Set<string>(REVENUE_METRIC_TYPES);
const ERROR_STATUS_SET = new Set<string>(ERROR_STATUSES);
const ERROR_VALUE_TYPE_SET = new Set<string>(ERROR_VALUE_TYPES);
const STDIN_READ_TIMEOUT_MS = 5_000;

const COMMON_OPTIONS: OptionSpec = {
  help: { type: "boolean", short: "h" },
  timeout: { type: "string" },
  pretty: { type: "boolean" },
};

const RANGE_OPTIONS: OptionSpec = {
  period: { type: "string" },
  start: { type: "string" },
  end: { type: "string" },
  timezone: { type: "string" },
};

const PARAM_OPTIONS: OptionSpec = {
  param: { type: "string", multiple: true },
};

const SITE_OPTION: OptionSpec = {
  site: { type: "string" },
};

function formatJson(data: unknown, pretty: boolean): string {
  return `${pretty ? JSON.stringify(data, null, 2) : JSON.stringify(data)}\n`;
}

function writeJson(data: unknown, pretty: boolean): void {
  process.stdout.write(formatJson(data, pretty));
}

function writeErrorJson(error: unknown, secret: string | undefined, pretty: boolean): number {
  if (error instanceof CliError) {
    const payload: Record<string, unknown> = {
      code: error.code,
      message: redactSecret(error.message, secret),
    };
    if (error.details) {
      payload.details = error.details;
    }
    process.stderr.write(formatJson({ error: payload }, pretty));
    return error.exitCode;
  }

  const rawMessage = error instanceof Error ? error.message : String(error);
  process.stderr.write(
    formatJson(
      {
        error: {
          code: "UNEXPECTED_ERROR",
          message: redactSecret(rawMessage, secret),
        },
      },
      pretty,
    ),
  );
  return EXIT_ERROR;
}

function parseOptions(
  args: string[],
  options: OptionSpec,
  allowPositionals = false,
): { values: ParsedValues; positionals: string[] } {
  try {
    const parsed = parseArgs({
      args,
      options: { ...COMMON_OPTIONS, ...options },
      allowPositionals,
      strict: true,
    });
    return {
      values: parsed.values as ParsedValues,
      positionals: parsed.positionals,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid CLI arguments.";
    throw new CliError(`${message} Run with --help for usage details.`, {
      code: "INVALID_ARGS",
    });
  }
}

function strVal(values: ParsedValues, key: string): string | undefined {
  const v = values[key];
  return typeof v === "string" ? v : undefined;
}

function boolVal(values: ParsedValues, key: string): boolean {
  return values[key] === true;
}

function multiStrVal(values: ParsedValues, key: string): string[] {
  const v = values[key];
  if (Array.isArray(v)) {
    return v.filter((item): item is string => typeof item === "string");
  }
  return typeof v === "string" ? [v] : [];
}

function intVal(
  values: ParsedValues,
  key: string,
  bounds: { min?: number; max?: number } = {},
): number | undefined {
  const raw = strVal(values, key);
  if (raw === undefined) {
    return undefined;
  }
  const trimmed = raw.trim();
  if (!/^-?\d+$/.test(trimmed)) {
    throw new CliError(`--${key} must be an integer, got '${raw}'.`, {
      code: "INVALID_ARGS",
    });
  }
  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isSafeInteger(parsed)) {
    throw new CliError(`--${key} is out of range.`, { code: "INVALID_ARGS" });
  }
  if (bounds.min !== undefined && parsed < bounds.min) {
    throw new CliError(`--${key} must be at least ${bounds.min}.`, {
      code: "INVALID_ARGS",
    });
  }
  if (bounds.max !== undefined && parsed > bounds.max) {
    throw new CliError(`--${key} must be at most ${bounds.max}.`, {
      code: "INVALID_ARGS",
    });
  }
  return parsed;
}

function timeoutFromValues(values: ParsedValues): number {
  return intVal(values, "timeout", { min: 100, max: 300_000 }) ?? DEFAULT_TIMEOUT_MS;
}

function validatePathSegment(raw: string, flag: string): string {
  const trimmed = raw.trim();
  if (
    !trimmed ||
    /[/?#\\\s\x00-\x1f\x7f]/.test(trimmed) ||
    trimmed === "." ||
    trimmed === ".."
  ) {
    throw new CliError(`Invalid ${flag} '${raw}'.`, { code: "INVALID_ARGS" });
  }
  return encodeURIComponent(trimmed);
}

function enumVal<T extends string>(
  values: ParsedValues,
  key: string,
  allowed: Set<string>,
  allowedList: readonly T[],
): T | undefined {
  const raw = strVal(values, key);
  if (raw === undefined) {
    return undefined;
  }
  const trimmed = raw.trim();
  if (!allowed.has(trimmed)) {
    throw new CliError(
      `Invalid --${key} '${raw}'. Valid values: ${allowedList.join(", ")}.`,
      { code: "INVALID_ARGS" },
    );
  }
  return trimmed as T;
}

function parseFunnelSteps(
  stepItems: string[],
  rawJsonSteps: string | undefined,
): Array<{ type: "path" | "event"; value: string; filters?: unknown }> {
  if (stepItems.length > 0 && rawJsonSteps !== undefined) {
    throw new CliError("Use either repeatable --step or --steps <JSON>, not both.", {
      code: "INVALID_ARGS",
    });
  }

  let parsed: Array<{ type: "path" | "event"; value: string; filters?: unknown }> = [];

  if (rawJsonSteps !== undefined) {
    let decoded: unknown;
    try {
      decoded = JSON.parse(rawJsonSteps);
    } catch {
      throw new CliError("--steps must be valid JSON (array of {type, value} step objects).", {
        code: "INVALID_ARGS",
      });
    }
    if (!Array.isArray(decoded)) {
      throw new CliError("--steps must be a JSON array of 2 to 8 step objects.", {
        code: "INVALID_ARGS",
      });
    }
    parsed = decoded.map((item, idx) => {
      if (
        !isRecord(item) ||
        (item.type !== "path" && item.type !== "event") ||
        typeof item.value !== "string" ||
        !item.value.trim()
      ) {
        throw new CliError(
          `Invalid step at index ${idx} in --steps: expected {"type":"path"|"event","value":"..."}.`,
          { code: "INVALID_ARGS" },
        );
      }
      return {
        type: item.type,
        value: item.value.trim(),
        ...(item.filters !== undefined ? { filters: item.filters } : {}),
      };
    });
  } else {
    parsed = stepItems.map((spec) => {
      const idx = spec.indexOf(":");
      const type = idx > 0 ? spec.slice(0, idx).trim() : "";
      const value = idx > 0 ? spec.slice(idx + 1).trim() : "";
      if ((type !== "path" && type !== "event") || !value) {
        throw new CliError(
          `Invalid --step '${spec}'. Expected 'path:<URL_PATH>' or 'event:<EVENT_NAME>' (for example --step path:/pricing or --step event:signup).`,
          { code: "INVALID_ARGS" },
        );
      }
      return { type, value };
    });
  }

  if (parsed.length < 2 || parsed.length > 8) {
    throw new CliError(
      `Ad-hoc funnels require between 2 and 8 steps (got ${parsed.length}).`,
      { code: "INVALID_ARGS" },
    );
  }
  return parsed;
}

function compareFromValues(values: ParsedValues): "prev" | "yoy" | undefined {
  const raw = strVal(values, "compare");
  if (raw === undefined) {
    return undefined;
  }
  if (raw !== "prev" && raw !== "yoy") {
    throw new CliError(`Invalid --compare '${raw}'. Expected 'prev' or 'yoy'.`, {
      code: "INVALID_ARGS",
    });
  }
  return raw;
}

function rangeFromValues(values: ParsedValues, defaultTimezone: string): ResolvedDateRange {
  return resolveDateRange({
    period: strVal(values, "period"),
    start: strVal(values, "start"),
    end: strVal(values, "end"),
    timezone: strVal(values, "timezone") ?? defaultTimezone,
  });
}

async function resolveCommandRange(options: {
  values: ParsedValues;
  creds: Credentials;
  site?: { id: string };
  timeoutMs: number;
}): Promise<ResolvedDateRange> {
  const range = rangeFromValues(options.values, options.creds.timezone);
  if (range.period !== "all" || !options.site) {
    return range;
  }

  const raw = await apiGet({
    baseUrl: options.creds.url,
    apiKey: options.creds.key,
    path: `/api/websites/${options.site.id}/daterange`,
    timeoutMs: options.timeoutMs,
  });

  if (isRecord(raw)) {
    const rawStart =
      typeof raw.startDate === "string"
        ? raw.startDate
        : typeof raw.mindate === "string"
          ? raw.mindate
          : undefined;
    const rawEnd =
      typeof raw.endDate === "string"
        ? raw.endDate
        : typeof raw.maxdate === "string"
          ? raw.maxdate
          : undefined;

    if (rawStart) {
      const parsedStart = Date.parse(rawStart);
      if (Number.isFinite(parsedStart) && parsedStart >= 0) {
        const nowMs = Date.now();
        const parsedEnd = rawEnd ? Date.parse(rawEnd) : Number.NaN;
        const startAt = Math.min(parsedStart, nowMs);
        const endAt = Number.isFinite(parsedEnd) ? Math.max(nowMs, parsedEnd) : nowMs;
        return {
          startAt,
          endAt,
          startIso: new Date(startAt).toISOString(),
          endIso: new Date(endAt).toISOString(),
          timezone: range.timezone,
          period: "all",
        };
      }
    }
  }

  // Empty site with zero recorded events: bound to today so unit selection stays clean.
  const today = resolveDateRange({ period: "today", timezone: range.timezone });
  return { ...today, period: "all" };
}

function rangeQueryParams(range: ResolvedDateRange): Record<string, string | number> {
  return {
    startAt: range.startAt,
    endAt: range.endAt,
    timezone: range.timezone,
  };
}

async function readStdinSecret(timeoutMs: number): Promise<string> {
  if (process.stdin.isTTY) {
    throw new CliError(
      "--key-stdin requires piping the API key via stdin (for example: printf '%s' '<KEY>' | umami config set --url '<URL>' --key-stdin), or run 'umami config init' interactively.",
      { code: "INVALID_ARGS" },
    );
  }
  const readLimitMs = Math.min(timeoutMs, STDIN_READ_TIMEOUT_MS);
  const raw = await new Promise<string>((resolve, reject) => {
    const chunks: Buffer[] = [];
    const stdin = process.stdin;

    const cleanup = () => {
      clearTimeout(timer);
      stdin.removeListener("data", onData);
      stdin.removeListener("end", onEnd);
      stdin.removeListener("error", onError);
      stdin.pause();
    };

    const timer = setTimeout(() => {
      cleanup();
      reject(
        new CliError(
          `Timed out waiting for API key on stdin after ${readLimitMs}ms. Pipe the key and close stdin (for example: printf '%s' '<KEY>' | umami config set --url '<URL>' --key-stdin).`,
          { code: "STDIN_TIMEOUT" },
        ),
      );
    }, readLimitMs);

    const onData = (chunk: Buffer | string) => {
      chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
    };
    const onEnd = () => {
      cleanup();
      resolve(Buffer.concat(chunks).toString("utf8").trim());
    };
    const onError = (err: Error) => {
      cleanup();
      reject(new CliError(`Failed to read API key from stdin: ${err.message}`, { code: "STDIN_ERROR" }));
    };

    stdin.on("data", onData);
    stdin.once("end", onEnd);
    stdin.once("error", onError);
    stdin.resume();
  });

  return validateApiKey(raw);
}

async function promptLine(question: string): Promise<string> {
  const rl = createInterface({
    input: process.stdin,
    output: process.stderr,
  });
  return new Promise((resolve) => {
    rl.question(question, (answer: string) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

async function promptMasked(question: string): Promise<string> {
  process.stderr.write(question);
  return new Promise((resolve, reject) => {
    const stdin = process.stdin;
    const wasRaw = stdin.isRaw;
    if (stdin.isTTY && typeof stdin.setRawMode === "function") {
      stdin.setRawMode(true);
    }
    stdin.resume();

    let value = "";
    let settled = false;
    const cleanup = () => {
      if (settled) {
        return;
      }
      settled = true;
      stdin.removeListener("data", onData);
      stdin.removeListener("end", onEnd);
      stdin.removeListener("error", onError);
      if (stdin.isTTY && typeof stdin.setRawMode === "function") {
        stdin.setRawMode(Boolean(wasRaw));
      }
      stdin.pause();
    };

    const onEnd = () => {
      if (settled) {
        return;
      }
      cleanup();
      process.stderr.write("\n");
      reject(new CliError("Interactive setup cancelled: input stream closed.", { code: "CANCELLED" }));
    };

    const onError = (err: Error) => {
      if (settled) {
        return;
      }
      cleanup();
      process.stderr.write("\n");
      reject(new CliError(`Failed to read API key: ${err.message}`, { code: "STDIN_ERROR" }));
    };

    const onData = (buf: Buffer) => {
      const text = buf.toString("utf8");
      for (const ch of text) {
        if (ch === "\u0003" || ch === "\u0004") {
          cleanup();
          process.stderr.write("\n");
          reject(new CliError("Interactive setup cancelled by user.", { code: "CANCELLED" }));
          return;
        }
        if (ch === "\r" || ch === "\n") {
          cleanup();
          process.stderr.write("\n");
          resolve(value.trim());
          return;
        }
        if (ch === "\u007f" || ch === "\b") {
          if (value.length > 0) {
            value = value.slice(0, -1);
            process.stderr.write("\b \b");
          }
          continue;
        }
        if (ch >= " ") {
          value += ch;
          process.stderr.write("*");
        }
      }
    };

    stdin.on("data", onData);
    stdin.once("end", onEnd);
    stdin.once("error", onError);
  });
}

async function verifyConnection(
  baseUrl: string,
  apiKey: string,
  timeoutMs: number,
): Promise<{
  heartbeat: { ok: boolean; latencyMs: number };
  auth: { ok: boolean; accessibleWebsites: number; latencyMs: number };
}> {
  const hbStart = Date.now();
  let hbOk = false;
  try {
    const hb = await apiGet({
      baseUrl,
      apiKey,
      path: "/api/heartbeat",
      timeoutMs,
    });
    hbOk = isRecord(hb) ? hb.ok !== false : true;
  } catch {
    hbOk = false;
  }
  const hbLatency = Date.now() - hbStart;

  const authStart = Date.now();
  const sitesResp = await apiGet({
    baseUrl,
    apiKey,
    path: "/api/websites",
    params: { page: 1, pageSize: 1, includeTeams: true },
    timeoutMs,
  });
  const authLatency = Date.now() - authStart;

  if (!isRecord(sitesResp) || !Array.isArray(sitesResp.data)) {
    throw new ApiError(
      null,
      "Unexpected response shape from /api/websites during verification.",
      "UNEXPECTED_RESPONSE",
    );
  }
  const count = parseStrictNumber(sitesResp.count) ?? sitesResp.data.length;

  return {
    heartbeat: { ok: hbOk, latencyMs: hbLatency },
    auth: { ok: true, accessibleWebsites: count, latencyMs: authLatency },
  };
}

function normalizeExpandedMetricRow(raw: unknown, index: number): Record<string, unknown> {
  if (!isRecord(raw)) {
    throw new ApiError(
      null,
      `Unexpected response shape from /metrics/expanded: row ${index} is not an object.`,
      "UNEXPECTED_RESPONSE",
    );
  }
  const nums = {} as Record<(typeof STAT_KEYS)[number], number>;
  for (const key of STAT_KEYS) {
    const parsed = parseStrictNumber(raw[key]);
    if (parsed === null) {
      throw new ApiError(
        null,
        `Unexpected response shape from /metrics/expanded: row ${index} has missing or non-numeric '${key}'.`,
        "UNEXPECTED_RESPONSE",
      );
    }
    nums[key] = parsed;
  }
  return {
    name: typeof raw.name === "string" ? raw.name : String(raw.name ?? raw.x ?? ""),
    ...nums,
    ...computeDerived(nums),
  };
}

async function handleConfig(args: string[], secretRef: { value?: string }): Promise<void> {
  const sub = args[0];
  if (!sub || sub === "--help" || sub === "-h") {
    process.stdout.write(COMMAND_HELP.config!);
    return;
  }
  const rest = args.slice(1);

  if (sub === "status") {
    const { values } = parseOptions(rest, {});
    if (boolVal(values, "help")) {
      process.stdout.write(COMMAND_HELP["config status"]!);
      return;
    }
    const cfg = resolveConfig();
    secretRef.value = cfg.key;
    writeJson(
      {
        configured: Boolean(cfg.url && cfg.key),
        url: cfg.url ?? null,
        urlSource: cfg.urlSource,
        keyConfigured: Boolean(cfg.key),
        keySource: cfg.keySource,
        timezone: cfg.timezone,
        timezoneSource: cfg.timezoneSource,
        configRoot: cfg.configRoot,
        configFile: cfg.configFile,
        fileExists: cfg.fileExists,
        fileError: cfg.fileError ?? null,
      },
      boolVal(values, "pretty"),
    );
    return;
  }

  if (sub === "clear") {
    const { values } = parseOptions(rest, {});
    if (boolVal(values, "help")) {
      process.stdout.write(COMMAND_HELP["config clear"]!);
      return;
    }
    const result = clearConfig();
    writeJson({ cleared: result.removed, filePath: result.filePath }, boolVal(values, "pretty"));
    return;
  }

  if (sub === "test") {
    const { values } = parseOptions(rest, {});
    if (boolVal(values, "help")) {
      process.stdout.write(COMMAND_HELP["config test"]!);
      return;
    }
    const timeoutMs = timeoutFromValues(values);
    const cfg = resolveConfig();
    secretRef.value = cfg.key;
    const creds = requireCredentials(cfg);
    const verification = await verifyConnection(creds.url, creds.key, timeoutMs);
    writeJson({ ok: true, url: creds.url, ...verification }, boolVal(values, "pretty"));
    return;
  }

  if (sub === "set") {
    const { values } = parseOptions(rest, {
      url: { type: "string" },
      key: { type: "string" },
      "key-stdin": { type: "boolean" },
      timezone: { type: "string" },
      "skip-verify": { type: "boolean" },
    });
    if (boolVal(values, "help")) {
      process.stdout.write(COMMAND_HELP["config set"]!);
      return;
    }

    const urlArg = strVal(values, "url");
    const keyArg = strVal(values, "key");
    const keyStdin = boolVal(values, "key-stdin");
    const tzArg = strVal(values, "timezone");
    const skipVerify = boolVal(values, "skip-verify");
    const timeoutMs = timeoutFromValues(values);

    if (keyArg !== undefined && keyStdin) {
      throw new CliError("Use either --key-stdin or --key, not both.", {
        code: "INVALID_ARGS",
      });
    }

    let resolvedKey: string | undefined;
    if (keyStdin) {
      resolvedKey = await readStdinSecret(timeoutMs);
    } else if (keyArg !== undefined) {
      resolvedKey = validateApiKey(keyArg);
    }

    const resolvedUrl = urlArg !== undefined ? validateBaseUrl(urlArg) : undefined;
    const resolvedTz = tzArg !== undefined ? validateTimezoneName(tzArg) : undefined;

    if (resolvedUrl === undefined && resolvedKey === undefined && resolvedTz === undefined) {
      throw new CliError(
        "Provide at least one of --url, --key-stdin, --key, or --timezone. Run 'umami config set --help' for examples.",
        { code: "MISSING_ARG" },
      );
    }

    const { merged: candidate } = mergeStoredConfig({
      url: resolvedUrl,
      key: resolvedKey,
      timezone: resolvedTz,
    });
    secretRef.value = candidate.key;

    let verification:
      | {
          heartbeat: { ok: boolean; latencyMs: number };
          auth: { ok: boolean; accessibleWebsites: number; latencyMs: number };
        }
      | undefined;

    if (!skipVerify && candidate.url && candidate.key) {
      verification = await verifyConnection(candidate.url, candidate.key, timeoutMs);
    }

    const saved = saveConfig({
      url: resolvedUrl,
      key: resolvedKey,
      timezone: resolvedTz,
    });

    writeJson(
      {
        saved: true,
        filePath: saved.filePath,
        url: saved.saved.url ?? null,
        keyConfigured: saved.saved.keyConfigured,
        timezone: saved.saved.timezone ?? null,
        verified: Boolean(verification),
        ...(verification ? { verification } : {}),
      },
      boolVal(values, "pretty"),
    );
    return;
  }

  if (sub === "init") {
    const { values } = parseOptions(rest, { "skip-verify": { type: "boolean" } });
    if (boolVal(values, "help")) {
      process.stdout.write(COMMAND_HELP["config init"]!);
      return;
    }
    if (!process.stdin.isTTY) {
      throw new CliError(
        "'umami config init' requires an interactive terminal. In non-interactive environments, run: printf '%s' '<API_KEY>' | umami config set --url '<URL>' --key-stdin",
        { code: "NON_INTERACTIVE" },
      );
    }
    const timeoutMs = timeoutFromValues(values);
    const skipVerify = boolVal(values, "skip-verify");
    const existing = resolveConfig();

    const urlPrompt = existing.url
      ? `Umami URL [${existing.url}]: `
      : "Umami URL (for example https://analytics.example.com or https://api.umami.is/v1): ";
    const rawUrl = (await promptLine(urlPrompt)) || existing.url || "";
    const url = validateBaseUrl(rawUrl);

    const keyPrompt = existing.key
      ? "Umami API key [leave blank to keep existing]: "
      : "Umami API key: ";
    const rawKey = await promptMasked(keyPrompt);
    const key = rawKey ? validateApiKey(rawKey) : existing.key;
    if (!key) {
      throw new CliError("Umami API key is required.", { code: "INVALID_KEY" });
    }
    secretRef.value = key;

    const tzPrompt = `Default IANA timezone [${existing.timezone}]: `;
    const rawTz = await promptLine(tzPrompt);
    const timezone = rawTz ? validateTimezoneName(rawTz) : existing.timezone;

    let verification:
      | {
          heartbeat: { ok: boolean; latencyMs: number };
          auth: { ok: boolean; accessibleWebsites: number; latencyMs: number };
        }
      | undefined;

    if (!skipVerify) {
      verification = await verifyConnection(url, key, timeoutMs);
    }

    const saved = saveConfig({ url, key, timezone });
    writeJson(
      {
        saved: true,
        filePath: saved.filePath,
        url: saved.saved.url ?? null,
        keyConfigured: saved.saved.keyConfigured,
        timezone: saved.saved.timezone ?? null,
        verified: Boolean(verification),
        ...(verification ? { verification } : {}),
      },
      boolVal(values, "pretty"),
    );
    return;
  }

  throw new CliError(
    `Unknown config subcommand '${sub}'. Valid subcommands: status, init, set, test, clear.`,
    { code: "UNKNOWN_COMMAND" },
  );
}

const COMMANDS: Record<string, CommandDef> = {
  heartbeat: {
    help: COMMAND_HELP.heartbeat!,
    options: { url: { type: "string" } },
    async run({ values, timeoutMs, secretRef }) {
      const urlArg = strVal(values, "url");
      const cfg = resolveConfig();
      let baseUrl: string;
      let apiKey: string | undefined;
      if (urlArg) {
        baseUrl = validateBaseUrl(urlArg);
        // Only send configured UMAMI_KEY when pinging the configured baseUrl, never to an arbitrary --url host.
        if (cfg.url && cfg.url === baseUrl) {
          apiKey = cfg.key;
        }
      } else {
        if (!cfg.url) {
          throw new CliError(
            "No Umami URL configured. Pass --url <URL>, set UMAMI_URL, or configure with 'umami config set'.",
            { code: "CONFIG_MISSING", exitCode: 2 },
          );
        }
        baseUrl = cfg.url;
        apiKey = cfg.key;
      }
      secretRef.value = apiKey;

      const started = Date.now();
      const response = await apiGet({ baseUrl, apiKey, path: "/api/heartbeat", timeoutMs });
      const latencyMs = Date.now() - started;
      const ok = isRecord(response) ? response.ok !== false : true;
      return { ok, url: baseUrl, latencyMs, response };
    },
  },

  websites: {
    help: COMMAND_HELP.websites!,
    options: {
      ...SITE_OPTION,
      search: { type: "string" },
      "no-teams": { type: "boolean" },
    },
    requiresAuth: true,
    async run({ values, creds, timeoutMs }) {
      const siteArg = strVal(values, "site");
      if (siteArg !== undefined) {
        const website = await resolveSite({
          baseUrl: creds!.url,
          apiKey: creds!.key,
          identifier: siteArg,
          websitesOnly: true,
          timeoutMs,
        });
        return { website };
      }
      const websites = await listWebsites({
        baseUrl: creds!.url,
        apiKey: creds!.key,
        search: strVal(values, "search"),
        includeTeams: !boolVal(values, "no-teams"),
        timeoutMs,
      });
      return { count: websites.length, websites };
    },
  },

  summary: {
    help: COMMAND_HELP.summary!,
    options: {
      ...SITE_OPTION,
      ...RANGE_OPTIONS,
      ...PARAM_OPTIONS,
      "active-only": { type: "boolean" },
      compare: { type: "string" },
    },
    requiresAuth: true,
    async run({ values, creds, timeoutMs }) {
      const siteArg = strVal(values, "site");
      const activeOnly = boolVal(values, "active-only");
      const singleSiteMode = siteArg !== undefined;

      const targets: SiteSummary[] = singleSiteMode
        ? [
            toSiteSummary(
              await resolveSite({
                baseUrl: creds!.url,
                apiKey: creds!.key,
                identifier: siteArg,
                timeoutMs,
              }),
            ),
          ]
        : (
            await listWebsites({
              baseUrl: creds!.url,
              apiKey: creds!.key,
              includeTeams: true,
              timeoutMs,
            })
          ).map(toSiteSummary);

      if (activeOnly) {
        type ActiveOutcome =
          | { ok: true; site: SiteSummary; active: number }
          | { ok: false; site: SiteSummary; error: { code: string; message: string; status: number | null } };

        const outcomes = await mapWithConcurrency<SiteSummary, ActiveOutcome>(
          targets,
          5,
          async (site) => {
            try {
              const raw = await apiGet({
                baseUrl: creds!.url,
                apiKey: creds!.key,
                path: `/api/websites/${site.id}/active`,
                timeoutMs,
              });
              return { ok: true, site, active: extractActiveCount(raw) };
            } catch (error) {
              if (singleSiteMode || !(error instanceof ApiError)) {
                throw error;
              }
              return {
                ok: false,
                site,
                error: { code: error.code, message: error.message, status: error.status },
              };
            }
          },
        );

        const sites = outcomes
          .filter((o): o is Extract<ActiveOutcome, { ok: true }> => o.ok)
          .map((o) => ({ site: o.site, active: o.active }));
        const errors = outcomes
          .filter((o): o is Extract<ActiveOutcome, { ok: false }> => !o.ok)
          .map((o) => ({ site: o.site, error: o.error }));

        if (targets.length > 0 && sites.length === 0 && errors.length > 0) {
          throw new ApiError(
            errors[0]!.error.status,
            `All ${errors.length} websites failed: ${errors[0]!.error.message}`,
            errors[0]!.error.code,
          );
        }

        const totalActive = sites.reduce((acc, row) => acc + row.active, 0);
        return {
          siteCount: sites.length,
          ...(errors.length > 0 ? { failedCount: errors.length } : {}),
          totalActive,
          sites,
          ...(errors.length > 0 ? { errors } : {}),
        };
      }

      const range = await resolveCommandRange({
        values,
        creds: creds!,
        site: singleSiteMode ? targets[0] : undefined,
        timeoutMs,
      });
      const compare = compareFromValues(values) ?? "prev";
      const extraParams = parseExtraParams(multiStrVal(values, "param"));

      type SummaryOutcome =
        | { ok: true; site: SiteSummary; active: number; stats: NormalizedStats }
        | { ok: false; site: SiteSummary; error: { code: string; message: string; status: number | null } };

      const outcomes = await mapWithConcurrency<SiteSummary, SummaryOutcome>(
        targets,
        5,
        async (site) => {
          try {
            const [rawStats, rawActive] = await Promise.all([
              apiGet({
                baseUrl: creds!.url,
                apiKey: creds!.key,
                path: `/api/websites/${site.id}/stats`,
                params: { ...rangeQueryParams(range), compare, ...extraParams },
                timeoutMs,
              }),
              apiGet({
                baseUrl: creds!.url,
                apiKey: creds!.key,
                path: `/api/websites/${site.id}/active`,
                timeoutMs,
              }),
            ]);
            return {
              ok: true,
              site,
              active: extractActiveCount(rawActive),
              stats: normalizeStats(rawStats),
            };
          } catch (error) {
            if (singleSiteMode || !(error instanceof ApiError)) {
              throw error;
            }
            return {
              ok: false,
              site,
              error: { code: error.code, message: error.message, status: error.status },
            };
          }
        },
      );

      const rows = outcomes
        .filter((o): o is Extract<SummaryOutcome, { ok: true }> => o.ok)
        .map(({ site, active, stats }) => ({ site, active, stats }));
      const errors = outcomes
        .filter((o): o is Extract<SummaryOutcome, { ok: false }> => !o.ok)
        .map(({ site, error }) => ({ site, error }));

      if (targets.length > 0 && rows.length === 0 && errors.length > 0) {
        throw new ApiError(
          errors[0]!.error.status,
          `All ${errors.length} websites failed: ${errors[0]!.error.message}`,
          errors[0]!.error.code,
        );
      }

      const sumCurrent = { pageviews: 0, visitors: 0, visits: 0, bounces: 0, totaltime: 0 };
      const sumComp = { pageviews: 0, visitors: 0, visits: 0, bounces: 0, totaltime: 0 };
      let totalActive = 0;
      let hasComparison = false;

      for (const row of rows) {
        totalActive += row.active;
        for (const key of STAT_KEYS) {
          sumCurrent[key] += row.stats[key];
          if (row.stats.comparison) {
            hasComparison = true;
            sumComp[key] += row.stats.comparison[key];
          }
        }
      }

      const totals: NormalizedStats & { active: number } = {
        ...sumCurrent,
        ...computeDerived(sumCurrent),
        active: totalActive,
        ...(hasComparison ? { comparison: { ...sumComp, ...computeDerived(sumComp) } } : {}),
      };

      return {
        range,
        compare,
        siteCount: rows.length,
        ...(errors.length > 0 ? { failedCount: errors.length } : {}),
        totals,
        sites: rows,
        ...(errors.length > 0 ? { errors } : {}),
      };
    },
  },

  stats: {
    help: COMMAND_HELP.stats!,
    options: {
      ...SITE_OPTION,
      ...RANGE_OPTIONS,
      ...PARAM_OPTIONS,
      compare: { type: "string" },
    },
    requiresAuth: true,
    requiresSite: true,
    async run({ values, creds, site, timeoutMs }) {
      const range = await resolveCommandRange({ values, creds: creds!, site, timeoutMs });
      const compare = compareFromValues(values) ?? "prev";
      const extraParams = parseExtraParams(multiStrVal(values, "param"));

      const raw = await apiGet({
        baseUrl: creds!.url,
        apiKey: creds!.key,
        path: `/api/websites/${site!.id}/stats`,
        params: { ...rangeQueryParams(range), compare, ...extraParams },
        timeoutMs,
      });

      return {
        site: toSiteSummary(site!),
        range,
        compare,
        stats: normalizeStats(raw),
      };
    },
  },

  active: {
    help: COMMAND_HELP.active!,
    options: { ...SITE_OPTION },
    requiresAuth: true,
    requiresSite: true,
    async run({ creds, site, timeoutMs }) {
      const raw = await apiGet({
        baseUrl: creds!.url,
        apiKey: creds!.key,
        path: `/api/websites/${site!.id}/active`,
        timeoutMs,
      });
      return {
        site: toSiteSummary(site!),
        visitors: extractActiveCount(raw),
      };
    },
  },

  realtime: {
    help: COMMAND_HELP.realtime!,
    options: {
      ...SITE_OPTION,
      ...PARAM_OPTIONS,
      timezone: { type: "string" },
    },
    requiresAuth: true,
    requiresSite: true,
    async run({ values, creds, site, timeoutMs }) {
      const explicitTz = strVal(values, "timezone");
      const validatedFlagTz =
        explicitTz !== undefined ? validateTimezoneName(explicitTz) : undefined;
      const extraParams = parseExtraParams(multiStrVal(values, "param"));
      const validatedParamTz =
        extraParams.timezone !== undefined
          ? validateTimezoneName(String(extraParams.timezone))
          : undefined;
      const requestedTz = validatedParamTz ?? validatedFlagTz;
      const data = await apiGet({
        baseUrl: creds!.url,
        apiKey: creds!.key,
        path: `/api/realtime/${site!.id}`,
        params: {
          ...extraParams,
          ...(requestedTz !== undefined ? { timezone: requestedTz } : {}),
        },
        timeoutMs,
      });
      return { site: toSiteSummary(site!), timezone: requestedTz ?? "UTC", data };
    },
  },

  pageviews: {
    help: COMMAND_HELP.pageviews!,
    options: {
      ...SITE_OPTION,
      ...RANGE_OPTIONS,
      ...PARAM_OPTIONS,
      unit: { type: "string" },
      compare: { type: "string" },
    },
    requiresAuth: true,
    requiresSite: true,
    async run({ values, creds, site, timeoutMs }) {
      const range = await resolveCommandRange({ values, creds: creds!, site, timeoutMs });
      const { unit, requestedUnit } = resolveTimeUnitInfo(
        range.startAt,
        range.endAt,
        strVal(values, "unit"),
      );
      const compare = compareFromValues(values);
      const extraParams = parseExtraParams(multiStrVal(values, "param"));
      const data = await apiGet({
        baseUrl: creds!.url,
        apiKey: creds!.key,
        path: `/api/websites/${site!.id}/pageviews`,
        params: { ...rangeQueryParams(range), unit, compare, ...extraParams },
        timeoutMs,
      });
      return {
        site: toSiteSummary(site!),
        range,
        unit,
        ...(requestedUnit ? { requestedUnit } : {}),
        ...(compare ? { compare } : {}),
        data,
      };
    },
  },

  metrics: {
    help: COMMAND_HELP.metrics!,
    options: {
      ...SITE_OPTION,
      ...RANGE_OPTIONS,
      ...PARAM_OPTIONS,
      type: { type: "string" },
      expanded: { type: "boolean" },
      limit: { type: "string" },
      offset: { type: "string" },
      search: { type: "string" },
    },
    requiresAuth: true,
    requiresSite: true,
    async run({ values, creds, site, timeoutMs }) {
      const metricType = strVal(values, "type")?.trim();
      if (!metricType) {
        throw new CliError(
          `--type <TYPE> is required for 'metrics'. Valid types: ${METRIC_TYPES.join(", ")}.`,
          { code: "MISSING_ARG" },
        );
      }
      if (!METRIC_TYPE_SET.has(metricType)) {
        throw new CliError(
          `Unsupported metric --type '${metricType}'. Valid types: ${METRIC_TYPES.join(", ")}.`,
          { code: "INVALID_ARGS" },
        );
      }

      const expanded = boolVal(values, "expanded");
      const limit = intVal(values, "limit", { min: 1 });
      const offset = intVal(values, "offset", { min: 0 });
      const search = strVal(values, "search");
      const range = await resolveCommandRange({ values, creds: creds!, site, timeoutMs });
      const extraParams = parseExtraParams(multiStrVal(values, "param"));

      const endpoint = expanded
        ? `/api/websites/${site!.id}/metrics/expanded`
        : `/api/websites/${site!.id}/metrics`;

      const raw = await apiGet({
        baseUrl: creds!.url,
        apiKey: creds!.key,
        path: endpoint,
        params: {
          ...rangeQueryParams(range),
          type: metricType,
          limit,
          offset,
          search,
          ...extraParams,
        },
        timeoutMs,
      });

      if (!Array.isArray(raw)) {
        throw new ApiError(
          null,
          `Unexpected response shape from ${endpoint}: expected a JSON array.`,
          "UNEXPECTED_RESPONSE",
        );
      }

      const rows = expanded ? raw.map((row, idx) => normalizeExpandedMetricRow(row, idx)) : raw;

      return {
        site: toSiteSummary(site!),
        range,
        type: metricType,
        expanded,
        count: rows.length,
        rows,
      };
    },
  },

  events: {
    help: COMMAND_HELP.events!,
    options: {
      ...SITE_OPTION,
      ...RANGE_OPTIONS,
      ...PARAM_OPTIONS,
      series: { type: "boolean" },
      stats: { type: "boolean" },
      unit: { type: "string" },
      limit: { type: "string" },
      page: { type: "string" },
      search: { type: "string" },
    },
    requiresAuth: true,
    requiresSite: true,
    async run({ values, creds, site, timeoutMs }) {
      const isSeries = boolVal(values, "series");
      const isStats = boolVal(values, "stats");
      if (isSeries && isStats) {
        throw new CliError("Use either --series or --stats, not both.", {
          code: "INVALID_ARGS",
        });
      }

      const range = await resolveCommandRange({ values, creds: creds!, site, timeoutMs });
      const extraParams = parseExtraParams(multiStrVal(values, "param"));

      if (isSeries) {
        const { unit, requestedUnit } = resolveTimeUnitInfo(
          range.startAt,
          range.endAt,
          strVal(values, "unit"),
        );
        const limit = intVal(values, "limit", { min: 1 });
        const data = await apiGet({
          baseUrl: creds!.url,
          apiKey: creds!.key,
          path: `/api/websites/${site!.id}/events/series`,
          params: { ...rangeQueryParams(range), unit, limit, ...extraParams },
          timeoutMs,
        });
        return {
          site: toSiteSummary(site!),
          range,
          mode: "series",
          unit,
          ...(requestedUnit ? { requestedUnit } : {}),
          data,
        };
      }

      if (isStats) {
        const data = await apiGet({
          baseUrl: creds!.url,
          apiKey: creds!.key,
          path: `/api/websites/${site!.id}/events/stats`,
          params: { ...rangeQueryParams(range), ...extraParams },
          timeoutMs,
        });
        return { site: toSiteSummary(site!), range, mode: "stats", data };
      }

      const limit = intVal(values, "limit", { min: 1 }) ?? 20;
      const page = intVal(values, "page", { min: 1 }) ?? 1;
      const search = strVal(values, "search");
      const data = await apiGet({
        baseUrl: creds!.url,
        apiKey: creds!.key,
        path: `/api/websites/${site!.id}/events`,
        params: { ...rangeQueryParams(range), page, pageSize: limit, search, ...extraParams },
        timeoutMs,
      });
      return { site: toSiteSummary(site!), range, mode: "list", data };
    },
  },

  sessions: {
    help: COMMAND_HELP.sessions!,
    options: {
      ...SITE_OPTION,
      ...RANGE_OPTIONS,
      ...PARAM_OPTIONS,
      id: { type: "string" },
      activity: { type: "boolean" },
      properties: { type: "boolean" },
      stats: { type: "boolean" },
      weekly: { type: "boolean" },
      limit: { type: "string" },
      page: { type: "string" },
      search: { type: "string" },
    },
    requiresAuth: true,
    requiresSite: true,
    async run({ values, creds, site, timeoutMs }) {
      const sessionIdArg = strVal(values, "id");
      const isActivity = boolVal(values, "activity");
      const isProperties = boolVal(values, "properties");
      const isStats = boolVal(values, "stats");
      const isWeekly = boolVal(values, "weekly");

      const topModes = [sessionIdArg !== undefined, isStats, isWeekly].filter(Boolean).length;
      if (topModes > 1) {
        throw new CliError("Combine at most one of --id, --stats, or --weekly.", {
          code: "INVALID_ARGS",
        });
      }
      if ((isActivity || isProperties) && sessionIdArg === undefined) {
        throw new CliError("--activity and --properties require --id <SESSION_ID>.", {
          code: "INVALID_ARGS",
        });
      }
      if (isActivity && isProperties) {
        throw new CliError("Use either --activity or --properties with --id, not both.", {
          code: "INVALID_ARGS",
        });
      }

      if (sessionIdArg !== undefined) {
        const sessionSeg = validatePathSegment(sessionIdArg, "--id");
        if (isProperties) {
          const data = await apiGet({
            baseUrl: creds!.url,
            apiKey: creds!.key,
            path: `/api/websites/${site!.id}/sessions/${sessionSeg}/properties`,
            timeoutMs,
          });
          return {
            site: toSiteSummary(site!),
            sessionId: sessionIdArg.trim(),
            mode: "properties",
            data,
          };
        }
        if (isActivity) {
          const range = await resolveCommandRange({ values, creds: creds!, site, timeoutMs });
          const extraParams = parseExtraParams(multiStrVal(values, "param"));
          const data = await apiGet({
            baseUrl: creds!.url,
            apiKey: creds!.key,
            path: `/api/websites/${site!.id}/sessions/${sessionSeg}/activity`,
            params: { startAt: range.startAt, endAt: range.endAt, ...extraParams },
            timeoutMs,
          });
          return {
            site: toSiteSummary(site!),
            sessionId: sessionIdArg.trim(),
            range,
            mode: "activity",
            data,
          };
        }
        const data = await apiGet({
          baseUrl: creds!.url,
          apiKey: creds!.key,
          path: `/api/websites/${site!.id}/sessions/${sessionSeg}`,
          timeoutMs,
        });
        return {
          site: toSiteSummary(site!),
          sessionId: sessionIdArg.trim(),
          mode: "detail",
          session: data,
        };
      }

      const range = await resolveCommandRange({ values, creds: creds!, site, timeoutMs });
      const extraParams = parseExtraParams(multiStrVal(values, "param"));

      if (isStats) {
        // /sessions/stats accepts startAt and endAt without timezone per official Umami API docs.
        const data = await apiGet({
          baseUrl: creds!.url,
          apiKey: creds!.key,
          path: `/api/websites/${site!.id}/sessions/stats`,
          params: { startAt: range.startAt, endAt: range.endAt, ...extraParams },
          timeoutMs,
        });
        return { site: toSiteSummary(site!), range, mode: "stats", data };
      }

      if (isWeekly) {
        const data = await apiGet({
          baseUrl: creds!.url,
          apiKey: creds!.key,
          path: `/api/websites/${site!.id}/sessions/weekly`,
          params: { ...rangeQueryParams(range), ...extraParams },
          timeoutMs,
        });
        return { site: toSiteSummary(site!), range, mode: "weekly", data };
      }

      const limit = intVal(values, "limit", { min: 1 }) ?? 20;
      const page = intVal(values, "page", { min: 1 }) ?? 1;
      const search = strVal(values, "search");
      const data = await apiGet({
        baseUrl: creds!.url,
        apiKey: creds!.key,
        path: `/api/websites/${site!.id}/sessions`,
        params: { ...rangeQueryParams(range), page, pageSize: limit, search, ...extraParams },
        timeoutMs,
      });
      return { site: toSiteSummary(site!), range, mode: "list", data };
    },
  },

  links: {
    help: COMMAND_HELP.links!,
    options: {
      search: { type: "string" },
      id: { type: "string" },
      "no-teams": { type: "boolean" },
    },
    requiresAuth: true,
    async run({ values, creds, timeoutMs }) {
      const idArg = strVal(values, "id");
      if (idArg !== undefined) {
        const seg = validatePathSegment(idArg, "--id");
        const link = await apiGet({
          baseUrl: creds!.url,
          apiKey: creds!.key,
          path: `/api/links/${seg}`,
          timeoutMs,
        });
        if (!isRecord(link) || typeof link.id !== "string") {
          throw new CliError(`Link '${idArg.trim()}' not found.`, { code: "NOT_FOUND" });
        }
        return { link };
      }
      const links = await listLinks({
        baseUrl: creds!.url,
        apiKey: creds!.key,
        search: strVal(values, "search"),
        includeTeams: !boolVal(values, "no-teams"),
        timeoutMs,
      });
      return { count: links.length, links };
    },
  },

  pixels: {
    help: COMMAND_HELP.pixels!,
    options: {
      search: { type: "string" },
      id: { type: "string" },
      "no-teams": { type: "boolean" },
    },
    requiresAuth: true,
    async run({ values, creds, timeoutMs }) {
      const idArg = strVal(values, "id");
      if (idArg !== undefined) {
        const seg = validatePathSegment(idArg, "--id");
        const pixel = await apiGet({
          baseUrl: creds!.url,
          apiKey: creds!.key,
          path: `/api/pixels/${seg}`,
          timeoutMs,
        });
        if (!isRecord(pixel) || typeof pixel.id !== "string") {
          throw new CliError(`Pixel '${idArg.trim()}' not found.`, { code: "NOT_FOUND" });
        }
        return { pixel };
      }
      const pixels = await listPixels({
        baseUrl: creds!.url,
        apiKey: creds!.key,
        search: strVal(values, "search"),
        includeTeams: !boolVal(values, "no-teams"),
        timeoutMs,
      });
      return { count: pixels.length, pixels };
    },
  },

  teams: {
    help: COMMAND_HELP.teams!,
    options: {
      id: { type: "string" },
      members: { type: "boolean" },
    },
    requiresAuth: true,
    async run({ values, creds, timeoutMs }) {
      const idArg = strVal(values, "id");
      const includeMembers = boolVal(values, "members");
      if (includeMembers && idArg === undefined) {
        throw new CliError("--members requires --id <TEAM_ID>.", { code: "INVALID_ARGS" });
      }
      if (idArg !== undefined) {
        const seg = validatePathSegment(idArg, "--id");
        const team = await apiGet({
          baseUrl: creds!.url,
          apiKey: creds!.key,
          path: `/api/teams/${seg}`,
          timeoutMs,
        });
        if (!isRecord(team) || typeof team.id !== "string") {
          throw new CliError(`Team '${idArg.trim()}' not found.`, { code: "NOT_FOUND" });
        }
        if (!includeMembers) {
          return { team };
        }
        const members = await fetchAllPages({
          baseUrl: creds!.url,
          apiKey: creds!.key,
          path: `/api/teams/${seg}/users`,
          parseItem: (raw) => {
            if (!isRecord(raw)) {
              return null;
            }
            const id =
              typeof raw.id === "string"
                ? raw.id
                : typeof raw.userId === "string"
                  ? raw.userId
                  : null;
            return id ? { ...raw, id } : null;
          },
          timeoutMs,
        });
        return { team, memberCount: members.length, members };
      }
      const teams = await listTeams({
        baseUrl: creds!.url,
        apiKey: creds!.key,
        timeoutMs,
      });
      return { count: teams.length, teams };
    },
  },

  boards: {
    help: COMMAND_HELP.boards!,
    options: {
      search: { type: "string" },
      id: { type: "string" },
      dashboard: { type: "boolean" },
      "no-teams": { type: "boolean" },
    },
    requiresAuth: true,
    async run({ values, creds, timeoutMs }) {
      const idArg = strVal(values, "id");
      const isDashboard = boolVal(values, "dashboard");
      if (idArg !== undefined && isDashboard) {
        throw new CliError("Use either --id or --dashboard, not both.", { code: "INVALID_ARGS" });
      }
      if (isDashboard) {
        const board = await apiGet({
          baseUrl: creds!.url,
          apiKey: creds!.key,
          path: "/api/dashboard",
          timeoutMs,
        });
        return { board };
      }
      if (idArg !== undefined) {
        const seg = validatePathSegment(idArg, "--id");
        const board = await apiGet({
          baseUrl: creds!.url,
          apiKey: creds!.key,
          path: `/api/boards/${seg}`,
          timeoutMs,
        });
        if (!isRecord(board) || typeof board.id !== "string") {
          throw new CliError(`Board '${idArg.trim()}' not found.`, { code: "NOT_FOUND" });
        }
        return { board };
      }
      const boards = await listBoards({
        baseUrl: creds!.url,
        apiKey: creds!.key,
        search: strVal(values, "search"),
        includeTeams: !boolVal(values, "no-teams"),
        timeoutMs,
      });
      return { count: boards.length, boards };
    },
  },

  retention: {
    help: COMMAND_HELP.retention!,
    options: {
      ...SITE_OPTION,
      ...RANGE_OPTIONS,
      ...PARAM_OPTIONS,
    },
    requiresAuth: true,
    requiresSite: true,
    async run({ values, creds, site, timeoutMs }) {
      const range = await resolveCommandRange({ values, creds: creds!, site, timeoutMs });
      const extraParams = parseExtraParams(multiStrVal(values, "param"));
      const data = await apiGet({
        baseUrl: creds!.url,
        apiKey: creds!.key,
        path: `/api/websites/${site!.id}/retention`,
        params: { ...rangeQueryParams(range), ...extraParams },
        timeoutMs,
      });
      return { site: toSiteSummary(site!), range, data };
    },
  },

  breakdown: {
    help: COMMAND_HELP.breakdown!,
    options: {
      ...SITE_OPTION,
      ...RANGE_OPTIONS,
      ...PARAM_OPTIONS,
      fields: { type: "string", multiple: true },
    },
    requiresAuth: true,
    requiresSite: true,
    async run({ values, creds, site, timeoutMs }) {
      const rawFields = multiStrVal(values, "fields")
        .flatMap((entry) => entry.split(","))
        .map((f) => f.trim())
        .filter(Boolean);
      const fields = Array.from(new Set(rawFields));
      if (fields.length === 0) {
        throw new CliError(
          `--fields <DIM1,DIM2,...> is required for 'breakdown'. Valid dimensions: ${BREAKDOWN_DIMENSIONS.join(", ")}.`,
          { code: "MISSING_ARG" },
        );
      }
      for (const field of fields) {
        if (!BREAKDOWN_DIMENSION_SET.has(field)) {
          throw new CliError(
            `Unsupported breakdown field '${field}'. Valid dimensions: ${BREAKDOWN_DIMENSIONS.join(", ")}.`,
            { code: "INVALID_ARGS" },
          );
        }
      }

      const range = await resolveCommandRange({ values, creds: creds!, site, timeoutMs });
      const extraParams = parseExtraParams(multiStrVal(values, "param"));
      const data = await apiGet({
        baseUrl: creds!.url,
        apiKey: creds!.key,
        path: `/api/websites/${site!.id}/breakdown`,
        params: {
          ...rangeQueryParams(range),
          fields: JSON.stringify(fields),
          ...extraParams,
        },
        timeoutMs,
      });
      return { site: toSiteSummary(site!), range, fields, data };
    },
  },

  journeys: {
    help: COMMAND_HELP.journeys!,
    options: {
      ...SITE_OPTION,
      ...RANGE_OPTIONS,
      ...PARAM_OPTIONS,
      steps: { type: "string" },
      "start-step": { type: "string" },
      "end-step": { type: "string" },
    },
    requiresAuth: true,
    requiresSite: true,
    async run({ values, creds, site, timeoutMs }) {
      const steps = intVal(values, "steps", { min: 2, max: 7 }) ?? 3;
      const startStep = strVal(values, "start-step")?.trim() || undefined;
      const endStep = strVal(values, "end-step")?.trim() || undefined;
      const range = await resolveCommandRange({ values, creds: creds!, site, timeoutMs });
      const extraParams = parseExtraParams(multiStrVal(values, "param"));
      const data = await apiGet({
        baseUrl: creds!.url,
        apiKey: creds!.key,
        path: `/api/websites/${site!.id}/journeys`,
        params: {
          ...rangeQueryParams(range),
          steps,
          startStep,
          endStep,
          ...extraParams,
        },
        timeoutMs,
      });
      return {
        site: toSiteSummary(site!),
        range,
        steps,
        ...(startStep ? { startStep } : {}),
        ...(endStep ? { endStep } : {}),
        data,
      };
    },
  },

  attribution: {
    help: COMMAND_HELP.attribution!,
    options: {
      ...SITE_OPTION,
      ...RANGE_OPTIONS,
      ...PARAM_OPTIONS,
      type: { type: "string" },
      step: { type: "string" },
      model: { type: "string" },
      currency: { type: "string" },
    },
    requiresAuth: true,
    requiresSite: true,
    async run({ values, creds, site, timeoutMs }) {
      const type = strVal(values, "type")?.trim();
      if (type !== "path" && type !== "event") {
        throw new CliError("--type <path|event> is required for 'attribution'.", {
          code: type ? "INVALID_ARGS" : "MISSING_ARG",
        });
      }
      const step = strVal(values, "step")?.trim();
      if (!step) {
        throw new CliError("--step <TARGET> is required for 'attribution'.", {
          code: "MISSING_ARG",
        });
      }
      const model = strVal(values, "model")?.trim() ?? "first-click";
      if (model !== "first-click" && model !== "last-click") {
        throw new CliError("Invalid --model. Expected 'first-click' or 'last-click'.", {
          code: "INVALID_ARGS",
        });
      }
      const currency = strVal(values, "currency")?.trim().toUpperCase() || undefined;
      const range = await resolveCommandRange({ values, creds: creds!, site, timeoutMs });
      const extraParams = parseExtraParams(multiStrVal(values, "param"));
      const data = await apiGet({
        baseUrl: creds!.url,
        apiKey: creds!.key,
        path: `/api/websites/${site!.id}/attribution`,
        params: {
          ...rangeQueryParams(range),
          model,
          type,
          step,
          currency,
          ...extraParams,
        },
        timeoutMs,
      });
      return {
        site: toSiteSummary(site!),
        range,
        model,
        type,
        step,
        ...(currency ? { currency } : {}),
        data,
      };
    },
  },

  goals: {
    help: COMMAND_HELP.goals!,
    options: {
      ...SITE_OPTION,
      ...RANGE_OPTIONS,
      ...PARAM_OPTIONS,
      id: { type: "string" },
      stats: { type: "boolean" },
      summary: { type: "boolean" },
      chart: { type: "boolean" },
      breakdown: { type: "string" },
      definition: { type: "boolean" },
      type: { type: "string" },
      value: { type: "string" },
      search: { type: "string" },
      unit: { type: "string" },
    },
    requiresAuth: true,
    requiresSite: true,
    async run({ values, creds, site, timeoutMs }) {
      const idArg = strVal(values, "id");
      const typeArg = strVal(values, "type")?.trim();
      const valueArg = strVal(values, "value")?.trim();
      const isStats = boolVal(values, "stats");
      const isSummary = boolVal(values, "summary");
      const isChart = boolVal(values, "chart");
      const breakdownField = enumVal(
        values,
        "breakdown",
        SAVED_BREAKDOWN_FIELD_SET,
        SAVED_BREAKDOWN_FIELDS,
      );
      const isDefinition = boolVal(values, "definition");

      if (idArg !== undefined) {
        if (typeArg !== undefined || valueArg !== undefined) {
          throw new CliError("Do not combine --id with ad-hoc --type/--value.", {
            code: "INVALID_ARGS",
          });
        }
        const subModes = [
          isStats,
          isSummary,
          isChart,
          breakdownField !== undefined,
          isDefinition,
        ].filter(Boolean).length;
        if (subModes > 1) {
          throw new CliError(
            "Combine at most one of --stats, --summary, --chart, --breakdown, or --definition with --id.",
            { code: "INVALID_ARGS" },
          );
        }
        const goalSeg = validatePathSegment(idArg, "--id");
        const goalId = idArg.trim();

        if (isDefinition) {
          const goal = await apiGet({
            baseUrl: creds!.url,
            apiKey: creds!.key,
            path: `/api/websites/${site!.id}/goals/${goalSeg}`,
            timeoutMs,
          });
          return { site: toSiteSummary(site!), goalId, mode: "definition", goal };
        }

        const range = await resolveCommandRange({ values, creds: creds!, site, timeoutMs });
        const extraParams = parseExtraParams(multiStrVal(values, "param"));

        if (breakdownField !== undefined) {
          const data = await apiGet({
            baseUrl: creds!.url,
            apiKey: creds!.key,
            path: `/api/websites/${site!.id}/goals/${goalSeg}/breakdown`,
            params: { ...rangeQueryParams(range), field: breakdownField, ...extraParams },
            timeoutMs,
          });
          return {
            site: toSiteSummary(site!),
            goalId,
            range,
            mode: "breakdown",
            field: breakdownField,
            data,
          };
        }

        if (isChart) {
          const { unit, requestedUnit } = resolveTimeUnitInfo(
            range.startAt,
            range.endAt,
            strVal(values, "unit"),
          );
          const data = await apiGet({
            baseUrl: creds!.url,
            apiKey: creds!.key,
            path: `/api/websites/${site!.id}/goals/${goalSeg}/chart`,
            params: { ...rangeQueryParams(range), unit, ...extraParams },
            timeoutMs,
          });
          return {
            site: toSiteSummary(site!),
            goalId,
            range,
            mode: "chart",
            unit,
            ...(requestedUnit ? { requestedUnit } : {}),
            data,
          };
        }

        const subRoute = isSummary ? "summary" : "stats";
        const data = await apiGet({
          baseUrl: creds!.url,
          apiKey: creds!.key,
          path: `/api/websites/${site!.id}/goals/${goalSeg}/${subRoute}`,
          params: { ...rangeQueryParams(range), ...extraParams },
          timeoutMs,
        });
        return { site: toSiteSummary(site!), goalId, range, mode: subRoute, data };
      }

      if (isStats || isSummary || isChart || breakdownField !== undefined || isDefinition) {
        throw new CliError(
          "--stats, --summary, --chart, --breakdown, and --definition require --id <GOAL_ID>.",
          { code: "INVALID_ARGS" },
        );
      }

      if (typeArg !== undefined || valueArg !== undefined) {
        if ((typeArg !== "path" && typeArg !== "event") || !valueArg) {
          throw new CliError(
            "Ad-hoc goal queries require both --type <path|event> and --value <TARGET>.",
            { code: "INVALID_ARGS" },
          );
        }
        const range = await resolveCommandRange({ values, creds: creds!, site, timeoutMs });
        const extraParams = parseExtraParams(multiStrVal(values, "param"));
        const data = await apiGet({
          baseUrl: creds!.url,
          apiKey: creds!.key,
          path: `/api/websites/${site!.id}/goals/stats`,
          params: {
            ...rangeQueryParams(range),
            type: typeArg,
            value: valueArg,
            ...extraParams,
          },
          timeoutMs,
        });
        return {
          site: toSiteSummary(site!),
          range,
          mode: "adhoc-stats",
          type: typeArg,
          value: valueArg,
          data,
        };
      }

      const goals = await fetchAllPages({
        baseUrl: creds!.url,
        apiKey: creds!.key,
        path: `/api/websites/${site!.id}/goals`,
        params: { search: strVal(values, "search") },
        parseItem: (raw) =>
          isRecord(raw) && typeof raw.id === "string" ? (raw as { id: string }) : null,
        timeoutMs,
      });
      return { site: toSiteSummary(site!), count: goals.length, goals };
    },
  },

  funnels: {
    help: COMMAND_HELP.funnels!,
    options: {
      ...SITE_OPTION,
      ...RANGE_OPTIONS,
      ...PARAM_OPTIONS,
      id: { type: "string" },
      stats: { type: "boolean" },
      chart: { type: "boolean" },
      times: { type: "boolean" },
      breakdown: { type: "string" },
      definition: { type: "boolean" },
      step: { type: "string", multiple: true },
      steps: { type: "string" },
      window: { type: "string" },
      strict: { type: "boolean" },
      search: { type: "string" },
      unit: { type: "string" },
    },
    requiresAuth: true,
    requiresSite: true,
    async run({ values, creds, site, timeoutMs }) {
      const idArg = strVal(values, "id");
      const stepSpecs = multiStrVal(values, "step");
      const rawStepsJson = strVal(values, "steps");
      const isStats = boolVal(values, "stats");
      const isChart = boolVal(values, "chart");
      const isTimes = boolVal(values, "times");
      const breakdownField = enumVal(
        values,
        "breakdown",
        SAVED_BREAKDOWN_FIELD_SET,
        SAVED_BREAKDOWN_FIELDS,
      );
      const isDefinition = boolVal(values, "definition");

      if (idArg !== undefined) {
        if (stepSpecs.length > 0 || rawStepsJson !== undefined) {
          throw new CliError("Do not combine --id with ad-hoc --step/--steps.", {
            code: "INVALID_ARGS",
          });
        }
        const subModes = [
          isStats,
          isChart,
          isTimes,
          breakdownField !== undefined,
          isDefinition,
        ].filter(Boolean).length;
        if (subModes > 1) {
          throw new CliError(
            "Combine at most one of --stats, --chart, --times, --breakdown, or --definition with --id.",
            { code: "INVALID_ARGS" },
          );
        }
        const funnelSeg = validatePathSegment(idArg, "--id");
        const funnelId = idArg.trim();

        if (isDefinition) {
          const funnel = await apiGet({
            baseUrl: creds!.url,
            apiKey: creds!.key,
            path: `/api/websites/${site!.id}/funnels/${funnelSeg}`,
            timeoutMs,
          });
          return { site: toSiteSummary(site!), funnelId, mode: "definition", funnel };
        }

        const range = await resolveCommandRange({ values, creds: creds!, site, timeoutMs });
        const extraParams = parseExtraParams(multiStrVal(values, "param"));

        if (breakdownField !== undefined) {
          const data = await apiGet({
            baseUrl: creds!.url,
            apiKey: creds!.key,
            path: `/api/websites/${site!.id}/funnels/${funnelSeg}/breakdown`,
            params: { ...rangeQueryParams(range), field: breakdownField, ...extraParams },
            timeoutMs,
          });
          return {
            site: toSiteSummary(site!),
            funnelId,
            range,
            mode: "breakdown",
            field: breakdownField,
            data,
          };
        }

        if (isChart) {
          const { unit, requestedUnit } = resolveTimeUnitInfo(
            range.startAt,
            range.endAt,
            strVal(values, "unit"),
          );
          const data = await apiGet({
            baseUrl: creds!.url,
            apiKey: creds!.key,
            path: `/api/websites/${site!.id}/funnels/${funnelSeg}/chart`,
            params: { ...rangeQueryParams(range), unit, ...extraParams },
            timeoutMs,
          });
          return {
            site: toSiteSummary(site!),
            funnelId,
            range,
            mode: "chart",
            unit,
            ...(requestedUnit ? { requestedUnit } : {}),
            data,
          };
        }

        const subRoute = isTimes ? "times" : "stats";
        const data = await apiGet({
          baseUrl: creds!.url,
          apiKey: creds!.key,
          path: `/api/websites/${site!.id}/funnels/${funnelSeg}/${subRoute}`,
          params: { ...rangeQueryParams(range), ...extraParams },
          timeoutMs,
        });
        return { site: toSiteSummary(site!), funnelId, range, mode: subRoute, data };
      }

      if (isStats || isChart || isTimes || breakdownField !== undefined || isDefinition) {
        throw new CliError(
          "--stats, --chart, --times, --breakdown, and --definition require --id <FUNNEL_ID>.",
          { code: "INVALID_ARGS" },
        );
      }

      if (stepSpecs.length > 0 || rawStepsJson !== undefined) {
        const steps = parseFunnelSteps(stepSpecs, rawStepsJson);
        const windowMinutes = intVal(values, "window", { min: 1 }) ?? 60;
        const strict = boolVal(values, "strict");
        const range = await resolveCommandRange({ values, creds: creds!, site, timeoutMs });
        const extraParams = parseExtraParams(multiStrVal(values, "param"));
        const data = await apiGet({
          baseUrl: creds!.url,
          apiKey: creds!.key,
          path: `/api/websites/${site!.id}/funnels/stats`,
          params: {
            ...rangeQueryParams(range),
            window: windowMinutes,
            ...(strict ? { strict: "true" } : {}),
            steps: JSON.stringify(steps),
            ...extraParams,
          },
          timeoutMs,
        });
        return {
          site: toSiteSummary(site!),
          range,
          mode: "adhoc-stats",
          window: windowMinutes,
          ...(strict ? { strict: true } : {}),
          steps,
          data,
        };
      }

      const funnels = await fetchAllPages({
        baseUrl: creds!.url,
        apiKey: creds!.key,
        path: `/api/websites/${site!.id}/funnels`,
        params: { search: strVal(values, "search") },
        parseItem: (raw) =>
          isRecord(raw) && typeof raw.id === "string" ? (raw as { id: string }) : null,
        timeoutMs,
      });
      return { site: toSiteSummary(site!), count: funnels.length, funnels };
    },
  },

  performance: {
    help: COMMAND_HELP.performance!,
    options: {
      ...SITE_OPTION,
      ...RANGE_OPTIONS,
      ...PARAM_OPTIONS,
      chart: { type: "boolean" },
      type: { type: "string" },
      metric: { type: "string" },
      unit: { type: "string" },
      limit: { type: "string" },
    },
    requiresAuth: true,
    requiresSite: true,
    async run({ values, creds, site, timeoutMs }) {
      const isChart = boolVal(values, "chart");
      const type = enumVal(
        values,
        "type",
        PERFORMANCE_METRIC_TYPE_SET,
        PERFORMANCE_METRIC_TYPES,
      );
      const metric = enumVal(values, "metric", PERFORMANCE_METRIC_SET, PERFORMANCE_METRICS);
      if (isChart && type !== undefined) {
        throw new CliError("Use either --chart or --type, not both.", { code: "INVALID_ARGS" });
      }

      const range = await resolveCommandRange({ values, creds: creds!, site, timeoutMs });
      const extraParams = parseExtraParams(multiStrVal(values, "param"));

      if (isChart) {
        const { unit, requestedUnit } = resolveTimeUnitInfo(
          range.startAt,
          range.endAt,
          strVal(values, "unit"),
        );
        const data = await apiGet({
          baseUrl: creds!.url,
          apiKey: creds!.key,
          path: `/api/websites/${site!.id}/performance/chart`,
          params: { ...rangeQueryParams(range), unit, metric, ...extraParams },
          timeoutMs,
        });
        return {
          site: toSiteSummary(site!),
          range,
          mode: "chart",
          unit,
          ...(requestedUnit ? { requestedUnit } : {}),
          ...(metric ? { metric } : {}),
          data,
        };
      }

      if (type !== undefined) {
        const limit = intVal(values, "limit", { min: 1, max: 500 });
        const data = await apiGet({
          baseUrl: creds!.url,
          apiKey: creds!.key,
          path: `/api/websites/${site!.id}/performance/metrics`,
          params: { ...rangeQueryParams(range), type, metric, limit, ...extraParams },
          timeoutMs,
        });
        return {
          site: toSiteSummary(site!),
          range,
          mode: "metrics",
          type,
          ...(metric ? { metric } : {}),
          data,
        };
      }

      const data = await apiGet({
        baseUrl: creds!.url,
        apiKey: creds!.key,
        path: `/api/websites/${site!.id}/performance/stats`,
        params: { ...rangeQueryParams(range), ...extraParams },
        timeoutMs,
      });
      return { site: toSiteSummary(site!), range, mode: "stats", data };
    },
  },

  errors: {
    help: COMMAND_HELP.errors!,
    options: {
      ...SITE_OPTION,
      ...RANGE_OPTIONS,
      ...PARAM_OPTIONS,
      stats: { type: "boolean" },
      values: { type: "string" },
      issue: { type: "string" },
      events: { type: "boolean" },
      status: { type: "string" },
      release: { type: "string" },
      environment: { type: "string" },
      browser: { type: "string" },
      "url-path": { type: "string" },
      search: { type: "string" },
      limit: { type: "string" },
      page: { type: "string" },
    },
    requiresAuth: true,
    requiresSite: true,
    async run({ values, creds, site, timeoutMs }) {
      const isStats = boolVal(values, "stats");
      const valuesField = enumVal(values, "values", ERROR_VALUE_TYPE_SET, ERROR_VALUE_TYPES);
      const issueArg = strVal(values, "issue");
      const isEvents = boolVal(values, "events");
      const status = enumVal(values, "status", ERROR_STATUS_SET, ERROR_STATUSES);

      if (isStats && (valuesField !== undefined || issueArg !== undefined || isEvents)) {
        throw new CliError("Do not combine --stats with --values, --issue, or --events.", {
          code: "INVALID_ARGS",
        });
      }
      if (isEvents && issueArg === undefined) {
        throw new CliError("--events requires --issue <ISSUE_ID>.", { code: "INVALID_ARGS" });
      }
      if (isEvents && valuesField !== undefined) {
        throw new CliError("Use either --events or --values with --issue, not both.", {
          code: "INVALID_ARGS",
        });
      }

      const range = await resolveCommandRange({ values, creds: creds!, site, timeoutMs });
      const extraParams = parseExtraParams(multiStrVal(values, "param"));
      const baseFilters = {
        startAt: range.startAt,
        endAt: range.endAt,
        status,
        release: strVal(values, "release"),
        environment: strVal(values, "environment"),
        browser: strVal(values, "browser"),
        urlPath: strVal(values, "url-path"),
      };
      const search = strVal(values, "search");

      if (isStats) {
        const data = await apiGet({
          baseUrl: creds!.url,
          apiKey: creds!.key,
          path: `/api/websites/${site!.id}/errors/stats`,
          params: { ...baseFilters, search, ...extraParams },
          timeoutMs,
        });
        return { site: toSiteSummary(site!), range, mode: "stats", data };
      }

      if (issueArg !== undefined) {
        const issueSeg = validatePathSegment(issueArg, "--issue");
        const issueId = issueArg.trim();

        if (valuesField !== undefined) {
          const data = await apiGet({
            baseUrl: creds!.url,
            apiKey: creds!.key,
            path: `/api/websites/${site!.id}/errors/${issueSeg}/values`,
            params: { ...baseFilters, type: valuesField, value: search, ...extraParams },
            timeoutMs,
          });
          return {
            site: toSiteSummary(site!),
            issueId,
            range,
            mode: "issue-values",
            type: valuesField,
            data,
          };
        }

        if (isEvents) {
          const limit = intVal(values, "limit", { min: 1, max: 100 }) ?? 25;
          const page = intVal(values, "page", { min: 1 }) ?? 1;
          const data = await apiGet({
            baseUrl: creds!.url,
            apiKey: creds!.key,
            path: `/api/websites/${site!.id}/errors/${issueSeg}/events`,
            params: { ...baseFilters, search, page, pageSize: limit, ...extraParams },
            timeoutMs,
          });
          return { site: toSiteSummary(site!), issueId, range, mode: "issue-events", data };
        }

        const data = await apiGet({
          baseUrl: creds!.url,
          apiKey: creds!.key,
          path: `/api/websites/${site!.id}/errors/${issueSeg}`,
          params: { ...baseFilters, search, ...extraParams },
          timeoutMs,
        });
        return { site: toSiteSummary(site!), issueId, range, mode: "issue-detail", issue: data };
      }

      if (valuesField !== undefined) {
        const data = await apiGet({
          baseUrl: creds!.url,
          apiKey: creds!.key,
          path: `/api/websites/${site!.id}/errors/values`,
          params: { ...baseFilters, type: valuesField, value: search, ...extraParams },
          timeoutMs,
        });
        return {
          site: toSiteSummary(site!),
          range,
          mode: "values",
          type: valuesField,
          data,
        };
      }

      const limit = intVal(values, "limit", { min: 1, max: 100 }) ?? 25;
      const page = intVal(values, "page", { min: 1 }) ?? 1;
      const data = await apiGet({
        baseUrl: creds!.url,
        apiKey: creds!.key,
        path: `/api/websites/${site!.id}/errors`,
        params: { ...baseFilters, search, page, pageSize: limit, ...extraParams },
        timeoutMs,
      });
      return { site: toSiteSummary(site!), range, mode: "list", data };
    },
  },

  revenue: {
    help: COMMAND_HELP.revenue!,
    options: {
      ...SITE_OPTION,
      ...RANGE_OPTIONS,
      ...PARAM_OPTIONS,
      currency: { type: "string" },
      chart: { type: "boolean" },
      type: { type: "string" },
      sessions: { type: "boolean" },
      unit: { type: "string" },
      compare: { type: "string" },
      limit: { type: "string" },
      page: { type: "string" },
      search: { type: "string" },
    },
    requiresAuth: true,
    requiresSite: true,
    async run({ values, creds, site, timeoutMs }) {
      const currency = strVal(values, "currency")?.trim().toUpperCase();
      if (!currency) {
        throw new CliError(
          "--currency <CODE> is required for 'revenue' (for example --currency USD or --currency EUR).",
          { code: "MISSING_ARG" },
        );
      }

      const isChart = boolVal(values, "chart");
      const type = enumVal(values, "type", REVENUE_METRIC_TYPE_SET, REVENUE_METRIC_TYPES);
      const isSessions = boolVal(values, "sessions");
      const subModes = [isChart, type !== undefined, isSessions].filter(Boolean).length;
      if (subModes > 1) {
        throw new CliError("Combine at most one of --chart, --type, or --sessions.", {
          code: "INVALID_ARGS",
        });
      }

      const range = await resolveCommandRange({ values, creds: creds!, site, timeoutMs });
      const extraParams = parseExtraParams(multiStrVal(values, "param"));

      if (isChart) {
        const { unit, requestedUnit } = resolveTimeUnitInfo(
          range.startAt,
          range.endAt,
          strVal(values, "unit"),
        );
        const data = await apiGet({
          baseUrl: creds!.url,
          apiKey: creds!.key,
          path: `/api/websites/${site!.id}/revenue/chart`,
          params: { ...rangeQueryParams(range), currency, unit, ...extraParams },
          timeoutMs,
        });
        return {
          site: toSiteSummary(site!),
          range,
          currency,
          mode: "chart",
          unit,
          ...(requestedUnit ? { requestedUnit } : {}),
          data,
        };
      }

      if (type !== undefined) {
        const data = await apiGet({
          baseUrl: creds!.url,
          apiKey: creds!.key,
          path: `/api/websites/${site!.id}/revenue/metrics`,
          params: { ...rangeQueryParams(range), currency, type, ...extraParams },
          timeoutMs,
        });
        return { site: toSiteSummary(site!), range, currency, mode: "metrics", type, data };
      }

      if (isSessions) {
        const limit = intVal(values, "limit", { min: 1 }) ?? 20;
        const page = intVal(values, "page", { min: 1 }) ?? 1;
        const search = strVal(values, "search");
        const data = await apiGet({
          baseUrl: creds!.url,
          apiKey: creds!.key,
          path: `/api/websites/${site!.id}/revenue/sessions`,
          params: {
            ...rangeQueryParams(range),
            currency,
            page,
            pageSize: limit,
            search,
            ...extraParams,
          },
          timeoutMs,
        });
        return { site: toSiteSummary(site!), range, currency, mode: "sessions", data };
      }

      const compare = compareFromValues(values) ?? "prev";
      const data = await apiGet({
        baseUrl: creds!.url,
        apiKey: creds!.key,
        path: `/api/websites/${site!.id}/revenue/stats`,
        params: { ...rangeQueryParams(range), currency, compare, ...extraParams },
        timeoutMs,
      });
      return { site: toSiteSummary(site!), range, currency, compare, mode: "stats", data };
    },
  },

  "event-data": {
    help: COMMAND_HELP["event-data"]!,
    options: {
      ...SITE_OPTION,
      ...RANGE_OPTIONS,
      ...PARAM_OPTIONS,
      id: { type: "string" },
      stats: { type: "boolean" },
      properties: { type: "boolean" },
      fields: { type: "boolean" },
      events: { type: "boolean" },
      values: { type: "boolean" },
      property: { type: "string" },
      event: { type: "string" },
      limit: { type: "string" },
      page: { type: "string" },
    },
    requiresAuth: true,
    requiresSite: true,
    async run({ values, creds, site, timeoutMs }) {
      const idArg = strVal(values, "id");
      const isStats = boolVal(values, "stats");
      const isProperties = boolVal(values, "properties");
      const isFields = boolVal(values, "fields");
      const isEvents = boolVal(values, "events");
      const isValues = boolVal(values, "values");

      const modes = [
        idArg !== undefined,
        isStats,
        isProperties,
        isFields,
        isEvents,
        isValues,
      ].filter(Boolean).length;
      if (modes > 1) {
        throw new CliError(
          "Combine at most one of --id, --stats, --properties, --fields, --events, or --values.",
          { code: "INVALID_ARGS" },
        );
      }

      if (idArg !== undefined) {
        const seg = validatePathSegment(idArg, "--id");
        const data = await apiGet({
          baseUrl: creds!.url,
          apiKey: creds!.key,
          path: `/api/websites/${site!.id}/event-data/${seg}`,
          timeoutMs,
        });
        return {
          site: toSiteSummary(site!),
          eventId: idArg.trim(),
          mode: "detail",
          data,
        };
      }

      const range = await resolveCommandRange({ values, creds: creds!, site, timeoutMs });
      const extraParams = parseExtraParams(multiStrVal(values, "param"));
      const eventName = strVal(values, "event")?.trim() || undefined;
      const propertyName = strVal(values, "property")?.trim() || undefined;
      const rangeParams = { startAt: range.startAt, endAt: range.endAt };

      if (isValues) {
        if (!propertyName) {
          throw new CliError("--property <NAME> is required with --values.", {
            code: "MISSING_ARG",
          });
        }
        const data = await apiGet({
          baseUrl: creds!.url,
          apiKey: creds!.key,
          path: `/api/websites/${site!.id}/event-data/values`,
          params: { ...rangeParams, propertyName, eventName, ...extraParams },
          timeoutMs,
        });
        return {
          site: toSiteSummary(site!),
          range,
          mode: "values",
          property: propertyName,
          ...(eventName ? { event: eventName } : {}),
          data,
        };
      }

      if (isFields) {
        const data = await apiGet({
          baseUrl: creds!.url,
          apiKey: creds!.key,
          path: `/api/websites/${site!.id}/event-data/fields`,
          params: { ...rangeParams, eventName, ...extraParams },
          timeoutMs,
        });
        return {
          site: toSiteSummary(site!),
          range,
          mode: "fields",
          ...(eventName ? { event: eventName } : {}),
          data,
        };
      }

      if (isEvents) {
        const data = await apiGet({
          baseUrl: creds!.url,
          apiKey: creds!.key,
          path: `/api/websites/${site!.id}/event-data/events`,
          params: { ...rangeParams, event: eventName, ...extraParams },
          timeoutMs,
        });
        return {
          site: toSiteSummary(site!),
          range,
          mode: "events",
          ...(eventName ? { event: eventName } : {}),
          data,
        };
      }

      if (isProperties) {
        const data = await apiGet({
          baseUrl: creds!.url,
          apiKey: creds!.key,
          path: `/api/websites/${site!.id}/event-data/properties`,
          params: { ...rangeParams, ...extraParams },
          timeoutMs,
        });
        return { site: toSiteSummary(site!), range, mode: "properties", data };
      }

      if (isStats) {
        const data = await apiGet({
          baseUrl: creds!.url,
          apiKey: creds!.key,
          path: `/api/websites/${site!.id}/event-data/stats`,
          params: { ...rangeParams, ...extraParams },
          timeoutMs,
        });
        return { site: toSiteSummary(site!), range, mode: "stats", data };
      }

      const limit = intVal(values, "limit", { min: 1 }) ?? 20;
      const page = intVal(values, "page", { min: 1 }) ?? 1;
      const data = await apiGet({
        baseUrl: creds!.url,
        apiKey: creds!.key,
        path: `/api/websites/${site!.id}/event-data`,
        params: { ...rangeParams, page, pageSize: limit, ...extraParams },
        timeoutMs,
      });
      return { site: toSiteSummary(site!), range, mode: "list", data };
    },
  },

  "session-data": {
    help: COMMAND_HELP["session-data"]!,
    options: {
      ...SITE_OPTION,
      ...RANGE_OPTIONS,
      ...PARAM_OPTIONS,
      properties: { type: "boolean" },
      values: { type: "boolean" },
      stats: { type: "boolean" },
      property: { type: "string" },
    },
    requiresAuth: true,
    requiresSite: true,
    async run({ values, creds, site, timeoutMs }) {
      const isProperties = boolVal(values, "properties");
      const isValues = boolVal(values, "values");
      const isStats = boolVal(values, "stats");
      const modes = [isProperties, isValues, isStats].filter(Boolean).length;
      if (modes > 1) {
        throw new CliError("Combine at most one of --properties, --values, or --stats.", {
          code: "INVALID_ARGS",
        });
      }

      const propertyName = strVal(values, "property")?.trim() || undefined;
      const range = await resolveCommandRange({ values, creds: creds!, site, timeoutMs });
      const extraParams = parseExtraParams(multiStrVal(values, "param"));
      const rangeParams = { startAt: range.startAt, endAt: range.endAt };

      if (isStats) {
        if (!propertyName) {
          throw new CliError("--property <NAME> is required with --stats.", {
            code: "MISSING_ARG",
          });
        }
        const data = await apiGet({
          baseUrl: creds!.url,
          apiKey: creds!.key,
          path: `/api/websites/${site!.id}/session-data/stats`,
          params: { ...rangeQueryParams(range), propertyName, ...extraParams },
          timeoutMs,
        });
        return {
          site: toSiteSummary(site!),
          range,
          mode: "stats",
          property: propertyName,
          data,
        };
      }

      if (isValues) {
        const data = await apiGet({
          baseUrl: creds!.url,
          apiKey: creds!.key,
          path: `/api/websites/${site!.id}/session-data/values`,
          params: { ...rangeParams, propertyName, ...extraParams },
          timeoutMs,
        });
        return {
          site: toSiteSummary(site!),
          range,
          mode: "values",
          ...(propertyName ? { property: propertyName } : {}),
          data,
        };
      }

      const data = await apiGet({
        baseUrl: creds!.url,
        apiKey: creds!.key,
        path: `/api/websites/${site!.id}/session-data/properties`,
        params: { ...rangeParams, propertyName, ...extraParams },
        timeoutMs,
      });
      return {
        site: toSiteSummary(site!),
        range,
        mode: "properties",
        ...(propertyName ? { property: propertyName } : {}),
        data,
      };
    },
  },

  daterange: {
    help: COMMAND_HELP.daterange!,
    options: { ...SITE_OPTION },
    requiresAuth: true,
    requiresSite: true,
    async run({ creds, site, timeoutMs }) {
      const data = await apiGet({
        baseUrl: creds!.url,
        apiKey: creds!.key,
        path: `/api/websites/${site!.id}/daterange`,
        timeoutMs,
      });
      return { site: toSiteSummary(site!), data };
    },
  },

  raw: {
    help: COMMAND_HELP.raw!,
    options: {
      ...SITE_OPTION,
      ...RANGE_OPTIONS,
      ...PARAM_OPTIONS,
    },
    allowPositionals: true,
    requiresAuth: true,
    async run({ values, positionals, creds, timeoutMs }) {
      if (positionals.length !== 1) {
        throw new CliError(
          "Expected exactly one positional API path starting with '/api/' or '/v1/' (for example: umami raw /api/websites/{websiteId}/annotations --site example.com --period 30d).",
          { code: "INVALID_ARGS" },
        );
      }

      let targetPath = positionals[0]!;
      resolveRequestPath(creds!.url, targetPath);

      const siteArg = strVal(values, "site");
      let resolvedSite: SiteSummary | undefined;

      if (targetPath.includes("{websiteId}")) {
        if (!siteArg) {
          throw new CliError(
            "Path contains '{websiteId}' placeholder; pass --site <SITE> to resolve it automatically.",
            { code: "MISSING_ARG" },
          );
        }
        const site = await resolveSite({
          baseUrl: creds!.url,
          apiKey: creds!.key,
          identifier: siteArg,
          timeoutMs,
        });
        resolvedSite = toSiteSummary(site);
        targetPath = targetPath.replaceAll("{websiteId}", site.id);
      } else if (siteArg) {
        throw new CliError(
          "--site on 'raw' is only used to replace '{websiteId}' in <PATH> (for example /api/websites/{websiteId}/retention).",
          { code: "INVALID_ARGS" },
        );
      }

      const { requestPath } = resolveRequestPath(creds!.url, targetPath);

      const params: Record<string, string | number> = {};
      const hasRangeArg =
        strVal(values, "period") !== undefined ||
        strVal(values, "start") !== undefined ||
        strVal(values, "end") !== undefined;

      let range: ResolvedDateRange | undefined;
      if (hasRangeArg) {
        range = await resolveCommandRange({
          values,
          creds: creds!,
          site: resolvedSite,
          timeoutMs,
        });
        Object.assign(params, rangeQueryParams(range));
      } else if (strVal(values, "timezone") !== undefined) {
        params.timezone = validateTimezoneName(strVal(values, "timezone")!);
      }

      Object.assign(params, parseExtraParams(multiStrVal(values, "param"), { raw: true }));

      const data = await apiGet({
        baseUrl: creds!.url,
        apiKey: creds!.key,
        path: targetPath,
        params,
        timeoutMs,
      });

      return {
        path: requestPath,
        ...(resolvedSite ? { site: resolvedSite } : {}),
        ...(range ? { range } : {}),
        data,
      };
    },
  },
};

function handleHelp(args: string[]): void {
  if (args.length === 0) {
    process.stdout.write(ROOT_HELP);
    return;
  }
  if (args[0] === "--help" || args[0] === "-h") {
    process.stdout.write(COMMAND_HELP.help!);
    return;
  }
  const key = args.slice(0, 2).join(" ");
  if (COMMAND_HELP[key]) {
    process.stdout.write(COMMAND_HELP[key]!);
    return;
  }
  const primary = args[0]!;
  if (COMMAND_HELP[primary]) {
    process.stdout.write(COMMAND_HELP[primary]!);
    return;
  }
  throw new CliError(
    `Unknown help topic '${args.join(" ")}'. Run 'umami --help' to list all commands.`,
    { code: "UNKNOWN_COMMAND" },
  );
}

async function main(argv: string[], secretRef: { value?: string }): Promise<number> {
  const command = argv[0];
  const rest = argv.slice(1);

  if (!command || command === "--help" || command === "-h") {
    process.stdout.write(ROOT_HELP);
    return EXIT_OK;
  }
  if (command === "--version" || command === "-v") {
    process.stdout.write(`umami ${CLI_VERSION}\n`);
    return EXIT_OK;
  }
  if (command === "help") {
    handleHelp(rest);
    return EXIT_OK;
  }
  if (command === "config") {
    await handleConfig(rest, secretRef);
    return EXIT_OK;
  }

  const def = COMMANDS[command];
  if (!def) {
    throw new CliError(
      `Unknown command '${command}'. Run 'umami --help' to see available commands.`,
      { code: "UNKNOWN_COMMAND" },
    );
  }

  const { values, positionals } = parseOptions(rest, def.options, def.allowPositionals);
  if (boolVal(values, "help")) {
    process.stdout.write(def.help);
    return EXIT_OK;
  }

  const timeoutMs = timeoutFromValues(values);
  const pretty = boolVal(values, "pretty");

  let config: ResolvedConfig | undefined;
  let creds: Credentials | undefined;
  let site: Website | undefined;

  if (def.requiresAuth) {
    config = resolveConfig();
    secretRef.value = config.key;
    creds = requireCredentials(config);
  }

  if (def.requiresSite) {
    const siteArg = strVal(values, "site")?.trim();
    if (!siteArg) {
      throw new CliError(
        `--site <SITE> is required for '${command}'. Run 'umami websites' to list available sites.`,
        { code: "MISSING_ARG" },
      );
    }
    site = await resolveSite({
      baseUrl: creds!.url,
      apiKey: creds!.key,
      identifier: siteArg,
      timeoutMs,
    });
  }

  const output = await def.run({
    values,
    positionals,
    timeoutMs,
    pretty,
    config,
    creds,
    site,
    secretRef,
  });
  writeJson(output, pretty);
  return EXIT_OK;
}

const secretRef: { value?: string } = {};
const prettyRequested = process.argv.slice(2).includes("--pretty");
try {
  const code = await main(process.argv.slice(2), secretRef);
  process.exit(code);
} catch (error) {
  const code = writeErrorJson(error, secretRef.value, prettyRequested);
  process.exit(code);
}
