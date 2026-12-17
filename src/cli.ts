import { createInterface } from "node:readline";
import { parseArgs } from "node:util";
import {
  ApiError,
  apiGet,
  computeDerived,
  DEFAULT_TIMEOUT_MS,
  extractActiveCount,
  isRecord,
  listWebsites,
  normalizeStats,
  parseStrictNumber,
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
  redactSecret,
  requireCredentials,
  resolveConfig,
  saveConfig,
  validateApiKey,
  validateBaseUrl,
  validateTimezoneName,
  type ResolvedConfig,
} from "./config.ts";
import { resolveDateRange, resolveTimeUnit, type ResolvedDateRange } from "./dates.ts";
import { CLI_VERSION, COMMAND_HELP, METRIC_TYPES, ROOT_HELP } from "./help.ts";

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

function parseExtraParams(items: string[]): Record<string, string> {
  const params: Record<string, string> = {};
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
    params[key] = item.slice(idx + 1);
  }
  return params;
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
    const cleanup = () => {
      stdin.removeListener("data", onData);
      if (stdin.isTTY && typeof stdin.setRawMode === "function") {
        stdin.setRawMode(Boolean(wasRaw));
      }
      stdin.pause();
    };

    const onData = (buf: Buffer) => {
      const text = buf.toString("utf8");
      for (const ch of text) {
        if (ch === "\u0003") {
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

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;
  const workerCount = Math.min(limit, items.length);

  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (nextIndex < items.length) {
        const current = nextIndex;
        nextIndex += 1;
        results[current] = await fn(items[current]!);
      }
    }),
  );

  return results;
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

    const current = resolveConfig();
    const effectiveUrl = resolvedUrl ?? current.url;
    const effectiveKey = resolvedKey ?? current.key;
    secretRef.value = effectiveKey;

    let verification:
      | {
          heartbeat: { ok: boolean; latencyMs: number };
          auth: { ok: boolean; accessibleWebsites: number; latencyMs: number };
        }
      | undefined;

    if (!skipVerify && effectiveUrl && effectiveKey) {
      verification = await verifyConnection(effectiveUrl, effectiveKey, timeoutMs);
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
      ? `Umami instance URL [${existing.url}]: `
      : "Umami instance URL (e.g. https://analytics.example.com): ";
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
    async run({ values, timeoutMs }) {
      const urlArg = strVal(values, "url");
      let baseUrl: string;
      if (urlArg) {
        baseUrl = validateBaseUrl(urlArg);
      } else {
        const cfg = resolveConfig();
        if (!cfg.url) {
          throw new CliError(
            "No Umami URL configured. Pass --url <URL>, set UMAMI_URL, or configure with 'umami config set'.",
            { code: "CONFIG_MISSING", exitCode: 2 },
          );
        }
        baseUrl = cfg.url;
      }

      const started = Date.now();
      const response = await apiGet({ baseUrl, path: "/api/heartbeat", timeoutMs });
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

      const range = rangeFromValues(values, creds!.timezone);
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
      const range = rangeFromValues(values, creds!.timezone);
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
      const timezone = validateTimezoneName(strVal(values, "timezone") ?? creds!.timezone);
      const extraParams = parseExtraParams(multiStrVal(values, "param"));
      const data = await apiGet({
        baseUrl: creds!.url,
        apiKey: creds!.key,
        path: `/api/realtime/${site!.id}`,
        params: { timezone, ...extraParams },
        timeoutMs,
      });
      return { site: toSiteSummary(site!), timezone, data };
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
      const range = rangeFromValues(values, creds!.timezone);
      const unit = resolveTimeUnit(range.startAt, range.endAt, strVal(values, "unit"));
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
      const range = rangeFromValues(values, creds!.timezone);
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

      const range = rangeFromValues(values, creds!.timezone);
      const extraParams = parseExtraParams(multiStrVal(values, "param"));

      if (isSeries) {
        const unit = resolveTimeUnit(range.startAt, range.endAt, strVal(values, "unit"));
        const limit = intVal(values, "limit", { min: 1 });
        const data = await apiGet({
          baseUrl: creds!.url,
          apiKey: creds!.key,
          path: `/api/websites/${site!.id}/events/series`,
          params: { ...rangeQueryParams(range), unit, limit, ...extraParams },
          timeoutMs,
        });
        return { site: toSiteSummary(site!), range, mode: "series", unit, data };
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
      stats: { type: "boolean" },
      weekly: { type: "boolean" },
      limit: { type: "string" },
      page: { type: "string" },
      search: { type: "string" },
    },
    requiresAuth: true,
    requiresSite: true,
    async run({ values, creds, site, timeoutMs }) {
      const isStats = boolVal(values, "stats");
      const isWeekly = boolVal(values, "weekly");
      if (isStats && isWeekly) {
        throw new CliError("Use either --stats or --weekly, not both.", {
          code: "INVALID_ARGS",
        });
      }

      const range = rangeFromValues(values, creds!.timezone);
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
          "Expected exactly one positional API path starting with '/api/' (for example: umami raw /api/websites/{websiteId}/retention --site example.com --period 30d).",
          { code: "INVALID_ARGS" },
        );
      }

      let targetPath = positionals[0]!;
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

      const params: Record<string, string | number> = {};
      const hasRangeArg =
        strVal(values, "period") !== undefined ||
        strVal(values, "start") !== undefined ||
        strVal(values, "end") !== undefined;

      let range: ResolvedDateRange | undefined;
      if (hasRangeArg) {
        range = rangeFromValues(values, creds!.timezone);
        Object.assign(params, rangeQueryParams(range));
      } else if (strVal(values, "timezone") !== undefined) {
        params.timezone = validateTimezoneName(strVal(values, "timezone")!);
      }

      Object.assign(params, parseExtraParams(multiStrVal(values, "param")));

      const data = await apiGet({
        baseUrl: creds!.url,
        apiKey: creds!.key,
        path: targetPath,
        params,
        timeoutMs,
      });

      return {
        path: targetPath,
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
