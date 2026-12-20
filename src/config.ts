import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmdirSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

export const EXIT_OK = 0;
export const EXIT_ERROR = 1;
export const EXIT_CONFIG = 2;

export interface StoredConfig {
  url?: string;
  key?: string;
  timezone?: string;
}

export type FieldSource = "env" | "file" | "missing";
export type TimezoneSource = "env" | "file" | "system";

export interface ResolvedConfig {
  url?: string;
  urlSource: FieldSource;
  key?: string;
  keySource: FieldSource;
  timezone: string;
  timezoneSource: TimezoneSource;
  configRoot: string;
  configFile: string;
  fileExists: boolean;
  fileError?: string;
}

export class CliError extends Error {
  readonly code: string;
  readonly exitCode: number;
  readonly details?: Record<string, unknown>;

  constructor(
    message: string,
    options: {
      code?: string;
      exitCode?: number;
      details?: Record<string, unknown>;
    } = {},
  ) {
    super(message);
    this.name = "CliError";
    this.code = options.code ?? "CLI_ERROR";
    this.exitCode = options.exitCode ?? EXIT_ERROR;
    this.details = options.details;
  }
}

export function getConfigLocations(): { configRoot: string; configFile: string } {
  const override = process.env.UMAMI_CONFIG_PATH?.trim();
  if (override) {
    if (override.endsWith(".json")) {
      return { configRoot: dirname(override), configFile: override };
    }
    return { configRoot: override, configFile: join(override, "config.json") };
  }
  const configRoot = join(homedir(), ".config", "umami");
  return { configRoot, configFile: join(configRoot, "config.json") };
}

function getSystemTimezone(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz) {
      return tz;
    }
  } catch {
    // Fall back to UTC if the runtime cannot detect a local timezone.
  }
  return "UTC";
}

function normalizeHostname(hostname: string): string {
  return hostname.replace(/^\[|\]$/g, "").toLowerCase();
}

function parseIpv4Octets(host: string): [number, number, number, number] | null {
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!ipv4) {
    return null;
  }
  const octets: [number, number, number, number] = [
    Number(ipv4[1]),
    Number(ipv4[2]),
    Number(ipv4[3]),
    Number(ipv4[4]),
  ];
  return octets.some((octet) => octet > 255) ? null : octets;
}

function isLoopbackHost(hostname: string): boolean {
  const host = normalizeHostname(hostname);
  if (host === "localhost" || host === "::1") {
    return true;
  }
  const octets = parseIpv4Octets(host);
  return octets !== null && octets[0] === 127;
}

function isLocalOrPrivateHost(hostname: string): boolean {
  if (isLoopbackHost(hostname)) {
    return true;
  }
  const host = normalizeHostname(hostname);
  if (
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".lan") ||
    host.endsWith(".internal") ||
    host.endsWith(".home.arpa")
  ) {
    return true;
  }
  // Single-label hostnames (such as Docker service names like http://umami:3000)
  if (!host.includes(".") && !host.includes(":")) {
    return true;
  }
  const octets = parseIpv4Octets(host);
  if (octets) {
    const [a, b] = octets;
    if (a === 10) {
      return true;
    }
    if (a === 172 && b >= 16 && b <= 31) {
      return true;
    }
    if (a === 192 && b === 168) {
      return true;
    }
    // Carrier-grade NAT / Tailscale (100.64.0.0/10)
    if (a === 100 && b >= 64 && b <= 127) {
      return true;
    }
  }
  return false;
}

const UMAMI_CLOUD_API_HOST = "api.umami.is";
const UMAMI_CLOUD_APP_HOST = "cloud.umami.is";
const UMAMI_CLOUD_V1_PATHS = new Set(["/v1", "/v1/us", "/v1/eu"]);

export function isUmamiCloudUrl(baseUrl: string): boolean {
  try {
    const parsed = new URL(baseUrl);
    const host = parsed.hostname.toLowerCase();
    if (host === UMAMI_CLOUD_API_HOST || host === UMAMI_CLOUD_APP_HOST) {
      return true;
    }
    if (!isLoopbackHost(parsed.hostname)) {
      return false;
    }
    const cleanPath = parsed.pathname.replace(/\/+$/, "").toLowerCase();
    return UMAMI_CLOUD_V1_PATHS.has(cleanPath);
  } catch {
    return false;
  }
}

export function validateBaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, "");
  if (!trimmed) {
    throw new CliError("UMAMI_URL must not be empty.", { code: "INVALID_URL" });
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new CliError(
      `Invalid Umami URL '${trimmed}'. Expected an http:// or https:// base URL (for example https://analytics.example.com or https://api.umami.is/v1).`,
      { code: "INVALID_URL" },
    );
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new CliError("UMAMI_URL must use http:// or https://.", {
      code: "INVALID_URL",
    });
  }
  if (parsed.username || parsed.password) {
    throw new CliError("UMAMI_URL must not include embedded credentials.", {
      code: "INVALID_URL",
    });
  }
  if (parsed.search || parsed.hash || trimmed.includes("?") || trimmed.includes("#")) {
    throw new CliError("UMAMI_URL must not contain a query string or fragment.", {
      code: "INVALID_URL",
    });
  }
  if (parsed.protocol === "http:" && !isLocalOrPrivateHost(parsed.hostname)) {
    throw new CliError(
      `Refusing cleartext http:// for public host '${parsed.hostname}'. Use https:// so the API key is not transmitted unencrypted.`,
      { code: "INSECURE_URL" },
    );
  }

  const host = parsed.hostname.toLowerCase();
  const cleanPath = parsed.pathname.replace(/\/+$/, "");
  const lowerPath = cleanPath.toLowerCase();

  if (host === UMAMI_CLOUD_APP_HOST) {
    if (cleanPath === "") {
      return `https://${UMAMI_CLOUD_API_HOST}/v1`;
    }
    throw new CliError(
      "For Umami Cloud, use https://api.umami.is/v1 (or regional https://api.umami.is/v1/us or https://api.umami.is/v1/eu).",
      { code: "INVALID_URL" },
    );
  }

  if (host === UMAMI_CLOUD_API_HOST) {
    if (cleanPath === "") {
      return `https://${UMAMI_CLOUD_API_HOST}/v1`;
    }
    if (UMAMI_CLOUD_V1_PATHS.has(lowerPath)) {
      return `https://${UMAMI_CLOUD_API_HOST}${lowerPath}`;
    }
    throw new CliError(
      "Umami Cloud UMAMI_URL must be https://api.umami.is/v1 (or regional https://api.umami.is/v1/us or https://api.umami.is/v1/eu).",
      { code: "INVALID_URL" },
    );
  }

  if (lowerPath === "/api" || lowerPath.endsWith("/api")) {
    throw new CliError(
      "UMAMI_URL should be the instance root URL without a trailing '/api' path (for example https://analytics.example.com).",
      { code: "INVALID_URL" },
    );
  }
  return trimmed;
}

export function validateApiKey(rawKey: string): string {
  const trimmed = rawKey.trim();
  if (!trimmed) {
    throw new CliError("UMAMI_KEY must not be empty.", { code: "INVALID_KEY" });
  }
  if (/[\s\x00-\x1f\x7f]/.test(trimmed)) {
    throw new CliError("UMAMI_KEY must not contain whitespace or control characters.", {
      code: "INVALID_KEY",
    });
  }
  return trimmed;
}

export function validateTimezoneName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) {
    throw new CliError("Timezone must not be empty.", { code: "INVALID_TIMEZONE" });
  }
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: trimmed }).format(new Date());
  } catch {
    throw new CliError(
      `Invalid timezone '${trimmed}'. Use a valid IANA timezone such as UTC, America/New_York, or Europe/Istanbul.`,
      { code: "INVALID_TIMEZONE" },
    );
  }
  return trimmed;
}

function parseJsonConfig(content: string, filePath: string): StoredConfig {
  const trimmed = content.trim();
  if (!trimmed) {
    return {};
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    throw new CliError(`Config file '${filePath}' contains invalid JSON.`, {
      code: "INVALID_CONFIG_FILE",
      exitCode: EXIT_CONFIG,
    });
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new CliError(`Config file '${filePath}' must contain a JSON object.`, {
      code: "INVALID_CONFIG_FILE",
      exitCode: EXIT_CONFIG,
    });
  }
  const obj = parsed as Record<string, unknown>;
  const readStringField = (key: "url" | "key" | "timezone"): string | undefined => {
    const raw = obj[key];
    if (raw === undefined) {
      return undefined;
    }
    if (typeof raw !== "string") {
      throw new CliError(`Config file '${filePath}' has a non-string '${key}' field.`, {
        code: "INVALID_CONFIG_FILE",
        exitCode: EXIT_CONFIG,
      });
    }
    const value = raw.trim();
    return value === "" ? undefined : value;
  };

  return {
    url: readStringField("url"),
    key: readStringField("key"),
    timezone: readStringField("timezone"),
  };
}

function readConfigFileSafe(configFile: string): {
  data: StoredConfig;
  exists: boolean;
  error?: string;
} {
  if (!existsSync(configFile)) {
    return { data: {}, exists: false };
  }
  try {
    const st = statSync(configFile);
    if (!st.isFile()) {
      return {
        data: {},
        exists: true,
        error: `Config path '${configFile}' is not a regular file.`,
      };
    }
    const raw = readFileSync(configFile, "utf8");
    const data = parseJsonConfig(raw, configFile);
    if (data.url !== undefined) {
      data.url = validateBaseUrl(data.url);
    }
    if (data.key !== undefined) {
      data.key = validateApiKey(data.key);
    }
    if (data.timezone !== undefined) {
      data.timezone = validateTimezoneName(data.timezone);
    }
    return { data, exists: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not read config file.";
    return { data: {}, exists: true, error: message };
  }
}

export function resolveConfig(): ResolvedConfig {
  const { configRoot, configFile } = getConfigLocations();
  const fileResult = readConfigFileSafe(configFile);

  const envUrl = process.env.UMAMI_URL?.trim();
  const envKey = process.env.UMAMI_KEY?.trim();
  const envTz = process.env.UMAMI_TIMEZONE?.trim();

  let url: string | undefined;
  let urlSource: FieldSource = "missing";
  if (envUrl) {
    url = validateBaseUrl(envUrl);
    urlSource = "env";
  } else if (fileResult.data.url) {
    url = fileResult.data.url;
    urlSource = "file";
  }

  let key: string | undefined;
  let keySource: FieldSource = "missing";
  if (envKey) {
    key = validateApiKey(envKey);
    keySource = "env";
  } else if (fileResult.data.key) {
    key = fileResult.data.key;
    keySource = "file";
  }

  let timezone: string;
  let timezoneSource: TimezoneSource;
  if (envTz) {
    timezone = validateTimezoneName(envTz);
    timezoneSource = "env";
  } else if (fileResult.data.timezone) {
    timezone = fileResult.data.timezone;
    timezoneSource = "file";
  } else {
    timezone = getSystemTimezone();
    timezoneSource = "system";
  }

  return {
    url,
    urlSource,
    key,
    keySource,
    timezone,
    timezoneSource,
    configRoot,
    configFile,
    fileExists: fileResult.exists,
    ...(fileResult.error ? { fileError: fileResult.error } : {}),
  };
}

export function requireCredentials(config: ResolvedConfig): {
  url: string;
  key: string;
  timezone: string;
} {
  const missing: string[] = [];
  if (!config.url) {
    missing.push("UMAMI_URL");
  }
  if (!config.key) {
    missing.push("UMAMI_KEY");
  }
  if (missing.length > 0) {
    if (config.fileError) {
      throw new CliError(
        `${config.fileError} Fix or remove it with 'umami config clear', or set UMAMI_URL and UMAMI_KEY in the environment.`,
        {
          code: "INVALID_CONFIG_FILE",
          exitCode: EXIT_CONFIG,
          details: { configPath: config.configFile, missing },
        },
      );
    }
    throw new CliError(
      `Missing Umami configuration: ${missing.join(", ")}. Ask the user for their Umami URL (self-hosted instance URL or https://api.umami.is/v1 for Umami Cloud) and API key, then save them to ${config.configRoot} or set UMAMI_URL and UMAMI_KEY in the environment.`,
      {
        code: "CONFIG_MISSING",
        exitCode: EXIT_CONFIG,
        details: {
          missing,
          configPath: config.configFile,
          setup: {
            saveViaStdin: "printf '%s' '<API_KEY>' | umami config set --url '<URL>' --key-stdin",
            interactive: "umami config init",
            environment: "export UMAMI_URL='<URL>' UMAMI_KEY='<API_KEY>'",
          },
        },
      },
    );
  }
  return {
    url: config.url!,
    key: config.key!,
    timezone: config.timezone,
  };
}

export function mergeStoredConfig(
  update: StoredConfig,
): { configRoot: string; configFile: string; merged: StoredConfig } {
  const { configRoot, configFile } = getConfigLocations();
  const existing = readConfigFileSafe(configFile);

  if (existing.error && (update.url === undefined || update.key === undefined)) {
    throw new CliError(
      `${existing.error} Run 'umami config clear' first or pass both --url and --key-stdin to replace it.`,
      { code: "INVALID_CONFIG_FILE", exitCode: EXIT_CONFIG },
    );
  }

  const merged: StoredConfig = existing.error ? {} : { ...existing.data };
  if (update.url !== undefined) {
    merged.url = validateBaseUrl(update.url);
  }
  if (update.key !== undefined) {
    merged.key = validateApiKey(update.key);
  }
  if (update.timezone !== undefined) {
    merged.timezone = validateTimezoneName(update.timezone);
  }

  return { configRoot, configFile, merged };
}

export function saveConfig(
  update: StoredConfig,
): { filePath: string; saved: { url?: string; keyConfigured: boolean; timezone?: string } } {
  const { configRoot, configFile, merged } = mergeStoredConfig(update);

  const targetDir = dirname(configFile);
  mkdirSync(targetDir, { recursive: true, mode: 0o700 });
  if (targetDir === configRoot) {
    try {
      chmodSync(targetDir, 0o700);
    } catch {
      // Ignore chmod failure on platforms/filesystems without POSIX modes.
    }
  }

  const payload: Record<string, string> = {};
  if (merged.url) {
    payload.url = merged.url;
  }
  if (merged.key) {
    payload.key = merged.key;
  }
  if (merged.timezone) {
    payload.timezone = merged.timezone;
  }

  const tempFile = join(
    targetDir,
    `.config.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2)}.tmp`,
  );
  const serialized = `${JSON.stringify(payload, null, 2)}\n`;
  try {
    writeFileSync(tempFile, serialized, { encoding: "utf8", mode: 0o600 });
    try {
      chmodSync(tempFile, 0o600);
    } catch {
      // Ignore chmod failure on non-POSIX filesystems.
    }
    renameSync(tempFile, configFile);
  } catch (error) {
    try {
      if (existsSync(tempFile)) {
        unlinkSync(tempFile);
      }
    } catch {
      // Best-effort cleanup of temp file.
    }
    const reason = error instanceof Error ? error.message : "unknown write error";
    throw new CliError(`Failed to save config to '${configFile}': ${reason}`, {
      code: "CONFIG_WRITE_ERROR",
    });
  }

  return {
    filePath: configFile,
    saved: {
      url: merged.url,
      keyConfigured: Boolean(merged.key),
      timezone: merged.timezone,
    },
  };
}

export function clearConfig(): { removed: boolean; filePath: string } {
  const { configRoot, configFile } = getConfigLocations();
  try {
    unlinkSync(configFile);
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") {
      return { removed: false, filePath: configFile };
    }
    throw error;
  }
  if (dirname(configFile) === configRoot) {
    try {
      rmdirSync(configRoot);
    } catch {
      // Directory not empty or cannot be removed; leave it intact.
    }
  }
  return { removed: true, filePath: configFile };
}

export function redactSecret(text: string, secret?: string): string {
  let out = text;
  if (secret && secret.length > 0) {
    out = out.split(secret).join("[REDACTED]");
  }
  out = out.replace(/Bearer\s+[A-Za-z0-9._~+/-]+=*/gi, "Bearer [REDACTED]");
  return out;
}

const SENSITIVE_FIELD_KEYS = new Set(["token", "authKey", "accessCode"]);

export function sanitizeOutputValue(value: unknown, secret?: string): unknown {
  if (typeof value === "string") {
    return secret && value.includes(secret) ? value.split(secret).join("[REDACTED]") : value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeOutputValue(item, secret));
  }
  if (typeof value === "object" && value !== null) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      const safeKey =
        secret && secret.length > 0 && k.includes(secret)
          ? k.split(secret).join("[REDACTED]")
          : k;
      if (SENSITIVE_FIELD_KEYS.has(k) && typeof v === "string" && v.length > 0) {
        out[safeKey] = "[REDACTED]";
      } else {
        out[safeKey] = sanitizeOutputValue(v, secret);
      }
    }
    return out;
  }
  return value;
}
