import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import pkg from "../package.json";
import {
  apiGet,
  extractActiveCount,
  FILTER_COLUMN_NAMES,
  mapWithConcurrency,
  normalizeStats,
  parseExtraParams,
  resolveRequestPath,
  resolveSite,
  validateApiPath,
} from "../src/client.ts";
import {
  clearConfig,
  CliError,
  isUmamiCloudUrl,
  redactSecret,
  sanitizeOutputValue,
  validateApiKey,
  validateBaseUrl,
} from "../src/config.ts";
import {
  parseTimestamp,
  resolveDateRange,
  resolvePeriodRange,
  resolveTimeUnit,
  resolveTimeUnitInfo,
} from "../src/dates.ts";

const BUNDLE_PATH = resolve(import.meta.dir, "..", "skills", "umami", "bin", "umami.mjs");
const TEST_API_KEY = "umami_test_secret_token_1234567890abcdef";
const SITE_A_ID = "11111111-1111-4111-8111-111111111111";
const SITE_B_ID = "22222222-2222-4222-8222-222222222222";
const SITE_FORBIDDEN_ID = "33333333-3333-4333-8333-333333333333";
const LINK_PERSONAL_ID = "44444444-4444-4444-8444-444444444444";
const PIXEL_TEAM_ID = "55555555-5555-4555-8555-555555555555";
const GOAL_A_ID = "66666666-6666-4666-8666-666666666666";
const FUNNEL_A_ID = "77777777-7777-4777-8777-777777777777";
const TEAM_1_ID = "88888888-8888-4888-8888-888888888888";
const BOARD_TEAM_ID = "99999999-9999-4999-8999-999999999999";

interface RunResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

async function runCli(
  args: string[],
  options: {
    env?: Record<string, string | undefined>;
    stdin?: string;
  } = {},
): Promise<RunResult> {
  const cleanEnv: Record<string, string> = {};
  for (const [k, v] of Object.entries(process.env)) {
    if (
      v !== undefined &&
      k !== "UMAMI_URL" &&
      k !== "UMAMI_KEY" &&
      k !== "UMAMI_TIMEZONE" &&
      k !== "UMAMI_CONFIG_PATH"
    ) {
      cleanEnv[k] = v;
    }
  }
  for (const [k, v] of Object.entries(options.env ?? {})) {
    if (v === undefined) {
      delete cleanEnv[k];
    } else {
      cleanEnv[k] = v;
    }
  }

  const proc = Bun.spawn({
    cmd: ["node", BUNDLE_PATH, ...args],
    env: cleanEnv,
    stdin: options.stdin !== undefined ? Buffer.from(options.stdin, "utf8") : undefined,
    stdout: "pipe",
    stderr: "pipe",
  });

  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);

  return { exitCode, stdout, stderr };
}

describe("validation and security helpers", () => {
  test("validateBaseUrl accepts https and local/private http, rejects insecure public http and bad urls", () => {
    expect(validateBaseUrl("https://analytics.example.com/")).toBe(
      "https://analytics.example.com",
    );
    expect(validateBaseUrl("https://analytics.example.com/v1")).toBe(
      "https://analytics.example.com/v1",
    );
    expect(validateBaseUrl("http://localhost:3000/")).toBe("http://localhost:3000");
    expect(validateBaseUrl("http://127.0.0.1:3000")).toBe("http://127.0.0.1:3000");
    expect(validateBaseUrl("http://192.168.1.50:3000")).toBe("http://192.168.1.50:3000");
    expect(validateBaseUrl("http://umami:3000")).toBe("http://umami:3000");
    expect(validateBaseUrl("https://api.umami.is")).toBe("https://api.umami.is/v1");
    expect(validateBaseUrl("https://api.umami.is/v1/")).toBe("https://api.umami.is/v1");
    expect(validateBaseUrl("https://api.umami.is/v1/eu/")).toBe("https://api.umami.is/v1/eu");
    expect(validateBaseUrl("https://api.umami.is/v1/us")).toBe("https://api.umami.is/v1/us");
    expect(validateBaseUrl("https://cloud.umami.is/")).toBe("https://api.umami.is/v1");
    expect(isUmamiCloudUrl("https://api.umami.is/v1")).toBe(true);
    expect(isUmamiCloudUrl("https://api.umami.is/v1/us")).toBe(true);
    expect(isUmamiCloudUrl("https://api.umami.is/v1/eu")).toBe(true);
    expect(isUmamiCloudUrl("https://cloud.umami.is")).toBe(true);
    expect(isUmamiCloudUrl("http://127.0.0.1:4321/v1")).toBe(true);
    expect(isUmamiCloudUrl("http://127.1.2.3:4321/v1")).toBe(true);
    expect(isUmamiCloudUrl("http://localhost:4321/v1/eu")).toBe(true);
    expect(isUmamiCloudUrl("http://[::1]:4321/v1/us")).toBe(true);
    expect(isUmamiCloudUrl("https://analytics.example.com")).toBe(false);
    expect(isUmamiCloudUrl("https://analytics.example.com/v1")).toBe(false);
    expect(isUmamiCloudUrl("https://analytics.example.com/v1/eu")).toBe(false);
    expect(isUmamiCloudUrl("http://192.168.1.50:3000/v1")).toBe(false);
    expect(isUmamiCloudUrl("http://umami:3000/v1")).toBe(false);
    expect(isUmamiCloudUrl("http://127.0.0.1:3000")).toBe(false);
    expect(isUmamiCloudUrl("http://localhost:3000/umami")).toBe(false);

    expect(() => validateBaseUrl("http://analytics.example.com")).toThrow(/cleartext http/i);
    expect(() => validateBaseUrl("http://api.umami.is/v1")).toThrow(/cleartext http/i);
    expect(() => validateBaseUrl("https://api.umami.is/v2")).toThrow(/v1/i);
    expect(() => validateBaseUrl("https://api.umami.is/api")).toThrow(/v1/i);
    expect(() => validateBaseUrl("https://user:pass@analytics.example.com")).toThrow(
      /credentials/i,
    );
    expect(() => validateBaseUrl("https://analytics.example.com/api")).toThrow(/\/api/i);
    expect(() => validateBaseUrl("https://analytics.example.com/API")).toThrow(/\/api/i);
    expect(() => validateBaseUrl("https://analytics.example.com/umami/Api")).toThrow(/\/api/i);
    expect(() => validateBaseUrl("https://analytics.example.com?x=1")).toThrow(/query/i);
    expect(() => validateBaseUrl("https://analytics.example.com?")).toThrow(/query/i);
    expect(() => validateBaseUrl("https://analytics.example.com#")).toThrow(/fragment/i);
    expect(() => validateBaseUrl("https://analytics.example.com/umami?")).toThrow(/query/i);
    expect(() => validateBaseUrl("https://analytics.example.com/umami#")).toThrow(/fragment/i);
    expect(() => validateBaseUrl("ftp://analytics.example.com")).toThrow(/http/i);
  });

  test("validateApiKey rejects empty or whitespace-containing keys", () => {
    expect(validateApiKey(`  ${TEST_API_KEY}\n`)).toBe(TEST_API_KEY);
    expect(() => validateApiKey("")).toThrow(/empty/i);
    expect(() => validateApiKey("umami_abc def")).toThrow(/whitespace/i);
    expect(() => validateApiKey("umami_abc\ndef")).toThrow(/whitespace/i);
  });

  test("validateApiPath rejects traversal, dots, control chars, duplicate slashes, queries, non-/api, and blocked auth/admin paths", () => {
    const expectErrorCode = (fn: () => unknown, code: string, pattern?: RegExp) => {
      let caught: unknown;
      try {
        fn();
      } catch (error) {
        caught = error;
      }
      expect(caught).toBeInstanceOf(CliError);
      expect((caught as CliError).code).toBe(code);
      if (pattern) {
        expect((caught as CliError).message).toMatch(pattern);
      }
    };

    expect(validateApiPath("/api/websites")).toBe("/api/websites");
    expect(validateApiPath("/v1/websites")).toBe("/api/websites");
    expect(validateApiPath("/v1/eu/websites")).toBe("/api/websites");
    expect(validateApiPath("/v1/%65%75/websites")).toBe("/api/websites");
    expect(validateApiPath(`/api/websites/${SITE_A_ID}/retention`)).toBe(
      `/api/websites/${SITE_A_ID}/retention`,
    );
    expect(validateApiPath("/api/websites/{websiteId}/retention")).toBe(
      "/api/websites/{websiteId}/retention",
    );

    expectErrorCode(() => validateApiPath("/websites"), "INVALID_PATH", /\/api\//);
    expectErrorCode(() => validateApiPath("/api"), "INVALID_PATH", /resource segment/i);
    expectErrorCode(() => validateApiPath("/api/"), "INVALID_PATH", /resource segment/i);
    expectErrorCode(() => validateApiPath("/v1"), "INVALID_PATH", /resource segment/i);
    expectErrorCode(() => validateApiPath("/v1/"), "INVALID_PATH", /resource segment/i);
    expectErrorCode(() => validateApiPath("/v1/eu"), "INVALID_PATH", /resource segment/i);
    expectErrorCode(() => validateApiPath("/v1/us/"), "INVALID_PATH", /resource segment/i);
    expectErrorCode(() => validateApiPath("/v1/%65%75"), "INVALID_PATH", /resource segment/i);
    expectErrorCode(() => validateApiPath("/v1/%65%75/"), "INVALID_PATH", /resource segment/i);
    expectErrorCode(() => validateApiPath("/api/websites?foo=1"), "INVALID_PATH", /query/i);
    expectErrorCode(() => validateApiPath("/api/websites/../admin/users"), "INVALID_PATH", /traversal/i);
    expectErrorCode(() => validateApiPath("/api/websites/%2e%2e/admin/users"), "INVALID_PATH", /traversal/i);
    expectErrorCode(() => validateApiPath("/v1/%2e%2e/admin/users"), "INVALID_PATH", /traversal/i);

    for (const badDotPath of [
      "/api/.",
      "/v1/.",
      "/api/./auth/login",
      "/api/%2e/auth/login",
      "/v1/eu/./auth/login",
    ]) {
      expectErrorCode(() => validateApiPath(badDotPath), "INVALID_PATH", /dot/i);
    }

    for (const badWhitespaceOrControlPath of [
      "/api/.\t./secret",
      "/api/au\tth/login",
      "/v1/e\tu/websites",
      "/api/%09auth/login",
      "/api/share/my slug",
      "/api/\x00websites",
    ]) {
      expectErrorCode(() => validateApiPath(badWhitespaceOrControlPath), "INVALID_PATH");
    }

    for (const badSeparatorOrEmptySegmentPath of [
      "/api//websites",
      "/v1//websites",
      "/v1/eu%2fwebsites",
      "/api/websites/",
      "/api/websites/abc<def",
      "/api/websites/abc{def",
    ]) {
      expectErrorCode(() => validateApiPath(badSeparatorOrEmptySegmentPath), "INVALID_PATH");
    }

    expectErrorCode(() => validateApiPath("/api/auth/login"), "BLOCKED_PATH", /blocked/i);
    expectErrorCode(() => validateApiPath("/api/%61uth/login"), "BLOCKED_PATH", /blocked/i);
    expectErrorCode(() => validateApiPath("/v1/users"), "BLOCKED_PATH", /blocked/i);
    expectErrorCode(() => validateApiPath("/v1/eu/me/password"), "BLOCKED_PATH", /blocked/i);
    expectErrorCode(() => validateApiPath("/api/me/api-keys"), "BLOCKED_PATH", /blocked/i);
    expectErrorCode(() => validateApiPath("/api/admin/users"), "BLOCKED_PATH", /blocked/i);
    expectErrorCode(() => validateApiPath("/api/2fa/status"), "BLOCKED_PATH", /blocked/i);
  });

  test("resolveRequestPath validates Cloud vs self-hosted routing and computes effective request paths", () => {
    const validCases: Array<{
      baseUrl: string;
      path: string;
      expected: ReturnType<typeof resolveRequestPath>;
    }> = [
      {
        baseUrl: "https://analytics.example.com",
        path: "/api/websites",
        expected: {
          normalizedBaseUrl: "https://analytics.example.com",
          cloudMode: false,
          wirePath: "/api/websites",
          requestPath: "/api/websites",
        },
      },
      {
        baseUrl: "https://analytics.example.com/",
        path: "/api/websites",
        expected: {
          normalizedBaseUrl: "https://analytics.example.com",
          cloudMode: false,
          wirePath: "/api/websites",
          requestPath: "/api/websites",
        },
      },
      {
        baseUrl: "https://analytics.example.com/umami",
        path: "/api/websites",
        expected: {
          normalizedBaseUrl: "https://analytics.example.com/umami",
          cloudMode: false,
          wirePath: "/api/websites",
          requestPath: "/umami/api/websites",
        },
      },
      {
        baseUrl: "https://analytics.example.com/v1",
        path: "/api/websites",
        expected: {
          normalizedBaseUrl: "https://analytics.example.com/v1",
          cloudMode: false,
          wirePath: "/api/websites",
          requestPath: "/v1/api/websites",
        },
      },
      {
        baseUrl: "https://api.umami.is",
        path: "/v1/websites",
        expected: {
          normalizedBaseUrl: "https://api.umami.is/v1",
          cloudMode: true,
          wirePath: "/websites",
          requestPath: "/v1/websites",
        },
      },
      {
        baseUrl: "https://cloud.umami.is",
        path: "/v1/websites",
        expected: {
          normalizedBaseUrl: "https://api.umami.is/v1",
          cloudMode: true,
          wirePath: "/websites",
          requestPath: "/v1/websites",
        },
      },
      {
        baseUrl: "https://api.umami.is/v1/eu",
        path: "/v1/websites",
        expected: {
          normalizedBaseUrl: "https://api.umami.is/v1/eu",
          cloudMode: true,
          wirePath: "/websites",
          requestPath: "/v1/eu/websites",
        },
      },
      {
        baseUrl: "https://api.umami.is/v1/eu/",
        path: "/v1/eu/websites",
        expected: {
          normalizedBaseUrl: "https://api.umami.is/v1/eu",
          cloudMode: true,
          wirePath: "/websites",
          requestPath: "/v1/eu/websites",
        },
      },
      {
        baseUrl: "https://api.umami.is/v1/eu",
        path: "/v1/%65%75/websites",
        expected: {
          normalizedBaseUrl: "https://api.umami.is/v1/eu",
          cloudMode: true,
          wirePath: "/websites",
          requestPath: "/v1/eu/websites",
        },
      },
      {
        baseUrl: "https://api.umami.is/v1/eu",
        path: "/api/websites",
        expected: {
          normalizedBaseUrl: "https://api.umami.is/v1/eu",
          cloudMode: true,
          wirePath: "/websites",
          requestPath: "/v1/eu/websites",
        },
      },
    ];

    for (const { baseUrl, path, expected } of validCases) {
      const res = resolveRequestPath(baseUrl, path);
      expect(res).toEqual(expected);
      expect(new URL(`${res.normalizedBaseUrl}${res.wirePath}`).pathname).toBe(res.requestPath);
    }

    expect(
      resolveRequestPath("https://analytics.example.com/", "/api/websites/{websiteId}/retention"),
    ).toEqual({
      normalizedBaseUrl: "https://analytics.example.com",
      cloudMode: false,
      wirePath: "/api/websites/{websiteId}/retention",
      requestPath: "/api/websites/{websiteId}/retention",
    });

    expect(() =>
      resolveRequestPath("https://analytics.example.com", "/v1/websites"),
    ).toThrow(/Umami Cloud/);
    expect(() =>
      resolveRequestPath("https://analytics.example.com/v1", "/v1/websites"),
    ).toThrow(/Umami Cloud/);
    expect(() =>
      resolveRequestPath("https://api.umami.is/v1/us", "/v1/eu/websites"),
    ).toThrow(/conflicts with configured UMAMI_URL/);
    expect(() =>
      resolveRequestPath("https://api.umami.is/v1/us", "/v1/%65%75/websites"),
    ).toThrow(/conflicts with configured UMAMI_URL/);
    expect(() =>
      resolveRequestPath("https://api.umami.is/v1", "/v1/eu/websites"),
    ).toThrow(/conflicts with configured UMAMI_URL/);

    for (const [baseUrl, invalidPath] of [
      ["https://api.umami.is/v1/eu", "/v1//eu/websites"],
      ["https://api.umami.is/v1/eu", "/v1/./eu/websites"],
      ["https://api.umami.is/v1/eu", "/v1/eu%2fwebsites"],
    ] as const) {
      let caught: unknown;
      try {
        resolveRequestPath(baseUrl, invalidPath);
      } catch (error) {
        caught = error;
      }
      expect(caught).toBeInstanceOf(CliError);
      expect((caught as CliError).code).toBe("INVALID_PATH");
    }
  });

  test("parseExtraParams numbers repeatable filter columns, rejects unsupported entry/exit/domain filters, and leaves raw open", () => {
    expect(FILTER_COLUMN_NAMES).toHaveLength(21);
    expect(FILTER_COLUMN_NAMES).not.toContain("entry");
    expect(FILTER_COLUMN_NAMES).not.toContain("exit");
    expect(FILTER_COLUMN_NAMES).not.toContain("domain");

    expect(
      parseExtraParams(["path1=c./a", "path=c./b", "path=dnc./c", "match=all"]),
    ).toEqual({
      path1: "c./a",
      path: "c./b",
      path2: "dnc./c",
      match: "all",
    });

    expect(parseExtraParams(["path=a", "path=b", "path1=c"])).toEqual({
      path1: "c",
      path: "a",
      path2: "b",
    });

    expect(() => parseExtraParams(["entry=/pricing"])).toThrow(/--param path=/);
    expect(() => parseExtraParams(["entry1=/pricing"])).toThrow(/--param path=/);
    expect(() => parseExtraParams(["exit=/checkout"])).toThrow(/--param path=/);
    expect(() => parseExtraParams(["exit2=/checkout"])).toThrow(/--param path=/);
    expect(() => parseExtraParams(["domain=google.com"])).toThrow(/--param referrer=/);
    expect(() => parseExtraParams(["domain1=google.com"])).toThrow(/--param referrer=/);

    expect(
      parseExtraParams(["domain=example.com", "entry=/pricing", "path=c./a", "path=dnc./b"], {
        raw: true,
      }),
    ).toEqual({
      domain: "example.com",
      entry: "/pricing",
      path: "c./a",
      path1: "dnc./b",
    });
  });

  test("secret redaction strips only exact keys and Bearer headers without corrupting umami_ analytics data", () => {
    expect(redactSecret(`failed with ${TEST_API_KEY}`, TEST_API_KEY)).toBe(
      "failed with [REDACTED]",
    );
    expect(redactSecret("Header Authorization: Bearer abc.def.ghi")).toBe(
      "Header Authorization: Bearer [REDACTED]",
    );

    const cleaned = sanitizeOutputValue(
      {
        token: TEST_API_KEY,
        authKey: "auth:redis_session_secret_key",
        accessCode: "team_9fK3pL2xQ8vM1nR4",
        event: "umami_signup_clicked",
        path: "/docs/umami_install_guide",
        x: "token",
        dataKey: "accessCode",
        propertyName: "authKey",
        nested: {
          note: `saw ${TEST_API_KEY}`,
          token: "eyJhbGciOiJIUzI1NiJ9.share.jwt",
          accessCode: null,
        },
        [TEST_API_KEY]: "echoed",
      },
      TEST_API_KEY,
    ) as Record<string, unknown>;
    expect(cleaned.token).toBe("[REDACTED]");
    expect(cleaned.authKey).toBe("[REDACTED]");
    expect(cleaned.accessCode).toBe("[REDACTED]");
    expect(cleaned.event).toBe("umami_signup_clicked");
    expect(cleaned.path).toBe("/docs/umami_install_guide");
    expect(cleaned.x).toBe("token");
    expect(cleaned.dataKey).toBe("accessCode");
    expect(cleaned.propertyName).toBe("authKey");
    expect(cleaned[TEST_API_KEY]).toBeUndefined();
    expect(cleaned["[REDACTED]"]).toBe("echoed");
    const nested = cleaned.nested as Record<string, unknown>;
    expect(nested.note).toBe("saw [REDACTED]");
    expect(nested.token).toBe("[REDACTED]");
    expect(nested.accessCode).toBeNull();

    // Even when secret is omitted, token/authKey/accessCode object fields are still redacted.
    const withoutSecret = sanitizeOutputValue({
      token: "eyJhbGciOiJIUzI1NiJ9.public.share",
      accessCode: "team_unauth_check_1234",
    }) as Record<string, unknown>;
    expect(withoutSecret.token).toBe("[REDACTED]");
    expect(withoutSecret.accessCode).toBe("[REDACTED]");
  });

  test("normalizeStats and extractActiveCount compute derived fields and reject unexpected shapes", () => {
    const stats = normalizeStats({
      pageviews: 200,
      visitors: 100,
      visits: 120,
      bounces: 30,
      totaltime: 3600,
      comparison: {
        pageviews: 150,
        visitors: 80,
        visits: 100,
        bounces: 40,
        totaltime: 2500,
      },
    });
    expect(stats.bounceRate).toBe(25);
    expect(stats.avgVisitDurationSeconds).toBe(30);
    expect(stats.comparison?.bounceRate).toBe(40);
    expect(stats.comparison?.avgVisitDurationSeconds).toBe(25);

    expect(() => normalizeStats({ unexpected: true })).toThrow(/Unexpected response shape/);
    expect(() => normalizeStats(null)).toThrow(/Unexpected response shape/);
    expect(extractActiveCount({ visitors: 9 })).toBe(9);
    expect(() => extractActiveCount({ unexpected: true })).toThrow(/Unexpected response shape/);
  });

  test("clearConfig returns removed false cleanly when file does not exist", () => {
    const dir = mkdtempSync(join(tmpdir(), "umami-clear-missing-"));
    const prev = process.env.UMAMI_CONFIG_PATH;
    process.env.UMAMI_CONFIG_PATH = join(dir, "config.json");
    try {
      expect(clearConfig()).toEqual({
        removed: false,
        filePath: join(dir, "config.json"),
      });
    } finally {
      if (prev === undefined) {
        delete process.env.UMAMI_CONFIG_PATH;
      } else {
        process.env.UMAMI_CONFIG_PATH = prev;
      }
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("mapWithConcurrency rejects invalid limits and stops claiming new items after rejection", async () => {
    for (const badLimit of [0, -1, 1.5, Number.NaN]) {
      let caught: unknown;
      try {
        await mapWithConcurrency([1, 2], badLimit, async (x) => x + 1);
      } catch (error) {
        caught = error;
      }
      expect(caught).toBeInstanceOf(CliError);
      expect((caught as CliError).code).toBe("INVALID_ARGS");
    }

    const started: number[] = [];
    let releaseItem1!: () => void;
    const item1Gate = new Promise<void>((res) => {
      releaseItem1 = res;
    });

    await expect(
      mapWithConcurrency([0, 1, 2], 2, async (item) => {
        started.push(item);
        if (item === 0) {
          throw new Error("boom");
        }
        if (item === 1) {
          await item1Gate;
        }
        return item;
      }),
    ).rejects.toThrow("boom");

    releaseItem1();
    await new Promise((res) => setTimeout(res, 10));
    expect(started).toEqual([0, 1]);
  });

  test("resolveSite prefers exact domain matches over normalized matches", async () => {
    const mock = Bun.serve({
      port: 0,
      hostname: "127.0.0.1",
      fetch() {
        return Response.json({
          data: [
            { id: SITE_A_ID, name: "Apex", domain: "example.com" },
            { id: SITE_B_ID, name: "WWW", domain: "www.example.com" },
            { id: SITE_FORBIDDEN_ID, name: "Blog", domain: "example.com/blog" },
          ],
          count: 3,
          page: 1,
          pageSize: 100,
        });
      },
    });
    try {
      const mockUrl = `http://127.0.0.1:${mock.port}`;
      const apex = await resolveSite({
        baseUrl: mockUrl,
        apiKey: TEST_API_KEY,
        identifier: "example.com",
      });
      expect(apex.id).toBe(SITE_A_ID);

      const www = await resolveSite({
        baseUrl: mockUrl,
        apiKey: TEST_API_KEY,
        identifier: "www.example.com",
      });
      expect(www.id).toBe(SITE_B_ID);
    } finally {
      mock.stop(true);
    }
  });
});

describe("date range and timezone math", () => {
  test("parses date-only, ISO, 10-digit Unix seconds, and 13-digit Unix ms, rejecting 8-digit compact dates", () => {
    const startUtc = parseTimestamp("2026-12-01", "UTC", false);
    const endUtc = parseTimestamp("2026-12-01", "UTC", true);
    expect(new Date(startUtc).toISOString()).toBe("2026-12-01T00:00:00.000Z");
    expect(new Date(endUtc).toISOString()).toBe("2026-12-01T23:59:59.999Z");

    // Europe/Istanbul is UTC+3 year-round
    const startIst = parseTimestamp("2026-12-01", "Europe/Istanbul", false);
    expect(new Date(startIst).toISOString()).toBe("2026-11-30T21:00:00.000Z");

    expect(parseTimestamp("1700000000", "UTC", false)).toBe(1700000000000);
    expect(parseTimestamp("1700000000123", "UTC", false)).toBe(1700000000123);
    expect(() => parseTimestamp("20261201", "UTC", false)).toThrow(/10-digit Unix seconds/);
  });

  test("matches Umami rolling vs dashboard calendar period semantics and rejects invalid ranges", () => {
    const fixedNow = new Date("2026-12-17T12:34:56.789Z");

    const rolling7d = resolveDateRange({ period: "7d", timezone: "UTC" }, fixedNow);
    expect(rolling7d.startIso).toBe("2026-12-10T12:34:56.789Z");
    expect(rolling7d.endIso).toBe("2026-12-17T12:34:56.789Z");

    // Umami dashboard 7day spans startOfDay(now - 7 days) through endOfDay(now)
    const cal7day = resolveDateRange({ period: "7day", timezone: "UTC" }, fixedNow);
    expect(cal7day.startIso).toBe("2026-12-10T00:00:00.000Z");
    expect(cal7day.endIso).toBe("2026-12-17T23:59:59.999Z");

    // Umami dashboard 24hour spans startOfHour(now) - 24h through endOfHour(now)
    const cal24hour = resolveDateRange({ period: "24hour", timezone: "UTC" }, fixedNow);
    expect(cal24hour.startIso).toBe("2026-12-16T12:00:00.000Z");
    expect(cal24hour.endIso).toBe("2026-12-17T12:59:59.999Z");

    // Umami dashboard 6month spans startOfMonth(now - 6 months) through endOfMonth(now)
    const cal6month = resolveDateRange({ period: "6month", timezone: "UTC" }, fixedNow);
    expect(cal6month.startIso).toBe("2026-06-01T00:00:00.000Z");
    expect(cal6month.endIso).toBe("2026-12-31T23:59:59.999Z");

    const todayRange = resolveDateRange({ period: "today", timezone: "UTC" }, fixedNow);
    expect(todayRange.startIso).toBe("2026-12-17T00:00:00.000Z");
    expect(todayRange.endIso).toBe("2026-12-17T23:59:59.999Z");

    const yestRange = resolveDateRange({ period: "yesterday", timezone: "UTC" }, fixedNow);
    expect(yestRange.startIso).toBe("2026-12-16T00:00:00.000Z");
    expect(yestRange.endIso).toBe("2026-12-16T23:59:59.999Z");

    expect(() =>
      resolveDateRange({ period: "7d", start: "2026-12-01", end: "2026-12-05", timezone: "UTC" }),
    ).toThrow(/not both/i);
    expect(() =>
      resolveDateRange({ start: "2026-12-10", end: "2026-12-01", timezone: "UTC" }),
    ).toThrow(/earlier/i);
    expect(() =>
      resolveDateRange({ start: "2026-02-30", end: "2026-03-01", timezone: "UTC" }),
    ).toThrow(/Invalid calendar date/i);

    // Invalid timezone/now throw CliError rather than raw RangeError.
    let badTzErr: unknown;
    try {
      resolvePeriodRange("7d", "Not/AZone");
    } catch (error) {
      badTzErr = error;
    }
    expect(badTzErr).toBeInstanceOf(CliError);
    expect((badTzErr as CliError).code).toBe("INVALID_TIMEZONE");

    let badNowErr: unknown;
    try {
      resolvePeriodRange("7d", "UTC", new Date("Invalid Date"));
    } catch (error) {
      badNowErr = error;
    }
    expect(badNowErr).toBeInstanceOf(CliError);
    expect((badNowErr as CliError).code).toBe("INVALID_DATE");

    // Pre-2000 "all" clamps startAt to nowMs so startAt <= endAt.
    expect(resolvePeriodRange("all", "UTC", new Date("1970-01-01T00:00:00.000Z"))).toEqual({
      startAt: 0,
      endAt: 0,
    });

    // DST fall-back repeated hour: 24hour window contains nowMs.
    const nyFall = new Date("2026-11-01T06:30:00.000Z");
    const ny24 = resolvePeriodRange("24hour", "America/New_York", nyFall);
    expect(ny24.startAt).toBeLessThanOrEqual(nyFall.getTime());
    expect(nyFall.getTime()).toBeLessThanOrEqual(ny24.endAt);

    // Midnight spring-forward: yesterday and today stay strictly disjoint and contiguous.
    const havNow = new Date("2026-03-08T12:00:00.000Z");
    const havYest = resolvePeriodRange("yesterday", "America/Havana", havNow);
    const havToday = resolvePeriodRange("today", "America/Havana", havNow);
    expect(havYest.endAt).toBeLessThan(havToday.startAt);
    expect(havYest.endAt + 1).toBe(havToday.startAt);

    // Spring-forward gap: wall-clock timestamps remain monotonic.
    const tBeforeGap = parseTimestamp("2026-03-08T01:45:00", "America/New_York", false);
    const tInGap = parseTimestamp("2026-03-08T02:30:00", "America/New_York", true);
    const tAfterGap = parseTimestamp("2026-03-08T03:15:00", "America/New_York", true);
    expect(tBeforeGap).toBeLessThanOrEqual(tInGap);
    expect(tInGap).toBeLessThanOrEqual(tAfterGap);

    // Invalid calendar dates with Z/offset are rejected consistently, valid ISO still parses.
    let feb30Err: unknown;
    try {
      parseTimestamp("2026-02-30T00:00:00Z", "UTC", false);
    } catch (error) {
      feb30Err = error;
    }
    expect(feb30Err).toBeInstanceOf(CliError);
    expect((feb30Err as CliError).code).toBe("INVALID_DATE");
    expect(parseTimestamp("2026-12-01T03:00:00+03:00", "UTC", false)).toBe(
      Date.UTC(2026, 11, 1, 0, 0, 0, 0),
    );
    expect(parseTimestamp("2026-12-01T00:00:00.5Z", "UTC", false)).toBe(
      Date.UTC(2026, 11, 1, 0, 0, 0, 500),
    );
  });

  test("enforces Umami 60-minute unit ceiling and promotes out-of-bounds explicit units", () => {
    const base = 1_700_000_000_000;
    expect(resolveTimeUnit(base, base + 30 * 60_000)).toBe("minute");
    expect(resolveTimeUnit(base, base + 60 * 60_000)).toBe("minute");
    // 61 minutes exceeds Umami's 60-minute ceiling and must auto-select hour, not minute
    expect(resolveTimeUnit(base, base + 61 * 60_000)).toBe("hour");
    expect(resolveTimeUnit(base, base + 24 * 3_600_000)).toBe("hour");
    expect(resolveTimeUnit(base, base + 30 * 86_400_000)).toBe("day");
    expect(resolveTimeUnit(base, base + 365 * 86_400_000)).toBe("month");
    expect(resolveTimeUnit(base, base + 900 * 86_400_000)).toBe("year");
    expect(resolveTimeUnitInfo(base, base + 30 * 86_400_000, "hour")).toEqual({ unit: "hour" });
    expect(resolveTimeUnitInfo(base, base + 31 * 86_400_000, "hour")).toEqual({
      unit: "day",
      requestedUnit: "hour",
    });
    expect(resolveTimeUnitInfo(base, base + 90 * 60_000, "minute")).toEqual({
      unit: "hour",
      requestedUnit: "minute",
    });
    expect(resolveTimeUnitInfo(Date.UTC(2026, 0, 1), Date.UTC(2026, 7, 31), "day")).toEqual({
      unit: "day",
    });
    expect(resolveTimeUnitInfo(Date.UTC(2026, 0, 1), Date.UTC(2026, 8, 1), "day")).toEqual({
      unit: "month",
      requestedUnit: "day",
    });
    expect(resolveTimeUnitInfo(Date.UTC(2024, 0, 1), Date.UTC(2026, 0, 31), "day")).toEqual({
      unit: "month",
      requestedUnit: "day",
    });
    expect(resolveTimeUnitInfo(Date.UTC(2024, 0, 1), Date.UTC(2026, 1, 1), "day")).toEqual({
      unit: "year",
      requestedUnit: "day",
    });
    expect(resolveTimeUnitInfo(Date.UTC(2024, 0, 1), Date.UTC(2026, 1, 1), "month")).toEqual({
      unit: "month",
    });
  });
});

describe("bundled skills/umami/bin/umami.mjs CLI behavior (under Node.js)", () => {
  let server: ReturnType<typeof Bun.serve>;
  let baseUrl: string;
  let tempRoot: string;
  let serverMode: "normal" | "ignore-page" | "metrics-object" | "stats-garbage" | "include-forbidden" =
    "normal";
  let websitesListCalls = 0;
  const seenMethods = new Set<string>();
  const lastQueries: Record<string, string> = {};
  const lastAuthHeaders: Record<string, string | null> = {};

  beforeAll(() => {
    tempRoot = mkdtempSync(join(tmpdir(), "umami-cli-test-"));

    server = Bun.serve({
      port: 0,
      hostname: "127.0.0.1",
      fetch(req: Request) {
        seenMethods.add(req.method);
        const rawUrl = new URL(req.url);
        lastQueries[rawUrl.pathname] = rawUrl.search;
        lastAuthHeaders[rawUrl.pathname] = req.headers.get("authorization");

        // Simulate Umami Cloud gateway (/v1, /v1/us, /v1/eu): requires API key on ALL routes,
        // including /v1/heartbeat (returns 400 when missing), and maps /v1[/us|/eu]/* -> /api/*.
        let pathname = rawUrl.pathname;
        if (pathname.startsWith("/v1/")) {
          if (!req.headers.get("authorization")) {
            return Response.json(
              { error: { message: "No API key specified.", code: "bad-request", status: 400 } },
              { status: 400 },
            );
          }
          pathname = pathname.replace(/^\/v1(?:\/(?:us|eu))?(?=\/)/, "/api");
        }
        const u = { pathname, search: rawUrl.search, searchParams: rawUrl.searchParams };

        if (u.pathname === "/api/heartbeat") {
          return Response.json({ ok: true });
        }

        if (u.pathname === "/api/redirect-test") {
          return new Response(null, {
            status: 302,
            headers: { Location: "https://evil.example.com/steal" },
          });
        }

        if (u.pathname === "/api/slow-body") {
          const stream = new ReadableStream({
            start(controller) {
              controller.enqueue(new TextEncoder().encode("{"));
              // Never closes so AbortSignal.timeout triggers during response.text()
            },
          });
          return new Response(stream, {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }

        const auth = req.headers.get("authorization");
        if (auth !== `Bearer ${TEST_API_KEY}`) {
          return Response.json(
            { error: { message: "Unauthorized", code: "unauthorized", status: 401 } },
            { status: 401 },
          );
        }

        if (u.pathname === "/api/me") {
          return Response.json({
            token: TEST_API_KEY,
            authKey: "auth:redis_live_session_999",
            authType: "session",
            user: { id: "user-1", username: "admin" },
          });
        }
        if (u.pathname === "/api/share/publicslug1") {
          return Response.json({
            shareId: "share-1",
            shareType: 1,
            websiteId: SITE_A_ID,
            token: "eyJhbGciOiJIUzI1NiJ9.share.jwt_secret",
          });
        }

        const siteA = {
          id: SITE_A_ID,
          name: "Main Blog",
          domain: "blog.example.com",
          shareId: null,
          teamId: null,
          createdAt: "2026-01-01T00:00:00.000Z",
        };
        const siteB = {
          id: SITE_B_ID,
          name: "Docs Portal",
          domain: "docs.example.com",
          shareId: null,
          teamId: "team-1",
          createdAt: "2026-02-01T00:00:00.000Z",
        };
        const siteForbidden = {
          id: SITE_FORBIDDEN_ID,
          name: "Locked Site",
          domain: "locked.example.com",
          shareId: null,
          teamId: "team-2",
          createdAt: "2026-03-01T00:00:00.000Z",
        };

        if (u.pathname === `/api/websites/${SITE_A_ID}`) {
          return Response.json(siteA);
        }
        if (u.pathname === `/api/websites/${SITE_B_ID}`) {
          return Response.json(siteB);
        }

        if (u.pathname === "/api/websites") {
          websitesListCalls += 1;
          if (serverMode === "ignore-page") {
            return Response.json({ data: [siteA], count: 150, page: 1, pageSize: 1 });
          }

          const page = Number(u.searchParams.get("page") ?? "1");
          const search = (u.searchParams.get("search") ?? "").toLowerCase();
          const baseList =
            serverMode === "include-forbidden" ? [siteA, siteForbidden] : [siteA, siteB];
          const all = baseList.filter(
            (s) =>
              !search ||
              s.name.toLowerCase().includes(search) ||
              s.domain.toLowerCase().includes(search),
          );

          if (!search && serverMode === "normal" && page === 1) {
            return Response.json({ data: [all[0]], count: 2, page: 1, pageSize: 1 });
          }
          if (!search && serverMode === "normal" && page === 2) {
            return Response.json({ data: [all[1]], count: 2, page: 2, pageSize: 1 });
          }
          return Response.json({ data: all, count: all.length, page: 1, pageSize: 100 });
        }

        if (u.pathname === `/api/websites/${SITE_A_ID}/stats`) {
          if (serverMode === "stats-garbage") {
            return Response.json({ unexpected: true });
          }
          return Response.json({
            pageviews: 500,
            visitors: 200,
            visits: 250,
            bounces: 50,
            totaltime: 12500,
            comparison: {
              pageviews: 400,
              visitors: 180,
              visits: 200,
              bounces: 60,
              totaltime: 10000,
            },
          });
        }

        if (u.pathname === `/api/websites/${SITE_B_ID}/stats`) {
          return Response.json({
            pageviews: 100,
            visitors: 50,
            visits: 50,
            bounces: 10,
            totaltime: 1500,
            comparison: {
              pageviews: 80,
              visitors: 40,
              visits: 40,
              bounces: 10,
              totaltime: 1000,
            },
          });
        }

        if (u.pathname === `/api/websites/${SITE_FORBIDDEN_ID}/stats`) {
          return Response.json(
            { error: { message: "Forbidden", code: "forbidden", status: 403 } },
            { status: 403 },
          );
        }

        if (u.pathname === `/api/websites/${SITE_A_ID}/active`) {
          return Response.json({ visitors: 7 });
        }
        if (u.pathname === `/api/websites/${SITE_B_ID}/active`) {
          return Response.json({ visitors: 3 });
        }
        if (u.pathname === `/api/websites/${SITE_FORBIDDEN_ID}/active`) {
          return Response.json(
            { error: { message: "Forbidden", code: "forbidden", status: 403 } },
            { status: 403 },
          );
        }

        if (u.pathname === `/api/realtime/${SITE_A_ID}`) {
          return Response.json({ countries: { US: 4 }, events: [], totals: { views: 12 } });
        }

        if (u.pathname === `/api/websites/${SITE_A_ID}/pageviews`) {
          return Response.json({
            pageviews: [{ x: "2026-12-10T00:00:00Z", y: 75 }],
            sessions: [{ x: "2026-12-10T00:00:00Z", y: 40 }],
          });
        }

        if (u.pathname === `/api/websites/${SITE_A_ID}/metrics`) {
          if (serverMode === "metrics-object") {
            return Response.json({ data: [{ x: "/", y: 5 }] });
          }
          return Response.json([
            { x: "umami_signup_clicked", y: 120 },
            { x: "/docs/umami_install_guide", y: 45 },
          ]);
        }

        if (u.pathname === `/api/websites/${SITE_A_ID}/metrics/expanded`) {
          return Response.json([
            {
              name: "/",
              pageviews: "120",
              visitors: 80,
              visits: 100,
              bounces: 25,
              totaltime: 5000,
            },
          ]);
        }

        if (u.pathname === `/api/websites/${SITE_A_ID}/events`) {
          return Response.json({
            data: [{ id: "e1", urlPath: "/" }],
            count: 1,
            page: 1,
            pageSize: 20,
          });
        }
        if (u.pathname === `/api/websites/${SITE_A_ID}/events/series`) {
          return Response.json([{ x: "signup", t: "2026-12-10T00:00:00Z", y: 9 }]);
        }
        if (u.pathname === `/api/websites/${SITE_A_ID}/events/stats`) {
          return Response.json({ data: { comparison: [], length: 0 } });
        }

        if (u.pathname === `/api/websites/${SITE_A_ID}/sessions`) {
          return Response.json({
            data: [{ id: "s1", country: "US" }],
            count: 1,
            page: 1,
            pageSize: 20,
          });
        }
        if (u.pathname === `/api/websites/${SITE_A_ID}/sessions/stats`) {
          return Response.json({
            pageviews: { value: 500 },
            visitors: { value: 200 },
            visits: { value: 250 },
            countries: { value: 12 },
            events: { value: 85 },
          });
        }
        if (u.pathname === `/api/websites/${SITE_A_ID}/sessions/weekly`) {
          return Response.json([[0, 1, 2]]);
        }
        if (u.pathname === `/api/websites/${SITE_A_ID}/sessions/s1`) {
          return Response.json({ id: "s1", country: "US", visits: 2, views: 5 });
        }
        if (u.pathname === `/api/websites/${SITE_A_ID}/sessions/s1/properties`) {
          return Response.json([{ dataKey: "tier", dataType: 1, stringValue: "enterprise" }]);
        }

        if (u.pathname === `/api/websites/${SITE_A_ID}/daterange`) {
          return Response.json({
            startDate: "2026-01-01T00:00:00.000Z",
            endDate: "2026-12-17T11:00:00.000Z",
          });
        }

        if (u.pathname === `/api/websites/${SITE_A_ID}/retention`) {
          return Response.json([
            { date: "2026-12-01", day: 1, visitors: 10, returnVisitors: 4, percentage: 40 },
          ]);
        }

        // Umami v3 returns HTTP 200 with null for GET /api/websites/{linkOrPixelId},
        // and GET /api/links/{pixelId} returns HTTP 401 when canViewLink() misses.
        const personalLink = {
          id: LINK_PERSONAL_ID,
          name: "Launch Link",
          url: "https://example.com/launch",
          slug: "launch-promo",
          userId: "user-1",
          teamId: null,
        };
        const teamPixel = {
          id: PIXEL_TEAM_ID,
          name: "Newsletter Pixel",
          slug: "newsletter-open",
          userId: null,
          teamId: TEAM_1_ID,
        };
        const teamBoard = {
          id: BOARD_TEAM_ID,
          name: "Growth Board",
          description: "Team KPIs",
          type: "website",
          teamId: TEAM_1_ID,
        };

        if (
          u.pathname === `/api/websites/${LINK_PERSONAL_ID}` ||
          u.pathname === `/api/websites/${PIXEL_TEAM_ID}`
        ) {
          return Response.json(null);
        }
        if (u.pathname === `/api/links/${LINK_PERSONAL_ID}`) {
          return Response.json(personalLink);
        }
        if (u.pathname === `/api/links/${PIXEL_TEAM_ID}`) {
          return Response.json(
            { error: { message: "Unauthorized", code: "unauthorized", status: 401 } },
            { status: 401 },
          );
        }
        if (u.pathname === `/api/pixels/${PIXEL_TEAM_ID}`) {
          return Response.json(teamPixel);
        }
        if (u.pathname === `/api/websites/${LINK_PERSONAL_ID}/stats`) {
          return Response.json({
            pageviews: 42,
            visitors: 30,
            visits: 35,
            bounces: 5,
            totaltime: 700,
          });
        }
        if (u.pathname === `/api/websites/${PIXEL_TEAM_ID}/stats`) {
          return Response.json({
            pageviews: 88,
            visitors: 60,
            visits: 60,
            bounces: 60,
            totaltime: 0,
          });
        }
        if (u.pathname === `/api/websites/${SITE_B_ID}/daterange`) {
          return Response.json({ startDate: null, endDate: null });
        }

        if (u.pathname === "/api/teams") {
          return Response.json({
            data: [{ id: TEAM_1_ID, name: "Analytics Team", accessCode: "team_9fK3pL2xQ8vM1nR4" }],
            count: 1,
            page: 1,
            pageSize: 100,
          });
        }
        if (u.pathname === `/api/teams/${TEAM_1_ID}`) {
          return Response.json({
            id: TEAM_1_ID,
            name: "Analytics Team",
            accessCode: "team_9fK3pL2xQ8vM1nR4",
          });
        }
        if (u.pathname === `/api/teams/${TEAM_1_ID}/users`) {
          return Response.json({
            data: [{ userId: "user-1", role: "team-owner" }],
            count: 1,
            page: 1,
            pageSize: 100,
          });
        }
        if (u.pathname === "/api/links") {
          return Response.json({ data: [personalLink], count: 1, page: 1, pageSize: 100 });
        }
        if (u.pathname === `/api/teams/${TEAM_1_ID}/links`) {
          return Response.json({ data: [], count: 0, page: 1, pageSize: 100 });
        }
        if (u.pathname === "/api/pixels") {
          return Response.json({ data: [], count: 0, page: 1, pageSize: 100 });
        }
        if (u.pathname === `/api/teams/${TEAM_1_ID}/pixels`) {
          return Response.json({ data: [teamPixel], count: 1, page: 1, pageSize: 100 });
        }
        if (u.pathname === "/api/boards") {
          return Response.json({ data: [], count: 0, page: 1, pageSize: 100 });
        }
        if (u.pathname === `/api/teams/${TEAM_1_ID}/boards`) {
          return Response.json({ data: [teamBoard], count: 1, page: 1, pageSize: 100 });
        }
        if (u.pathname === `/api/boards/${BOARD_TEAM_ID}`) {
          return Response.json(teamBoard);
        }
        if (u.pathname === "/api/dashboard") {
          return Response.json({ id: "user-1", type: "dashboard", parameters: {} });
        }

        // Umami v3 jsonQuery routes: reject non-JSON fields/steps with HTTP 400
        if (u.pathname === `/api/websites/${SITE_A_ID}/breakdown`) {
          const rawFields = u.searchParams.get("fields") ?? "";
          try {
            const parsed = JSON.parse(rawFields);
            if (!Array.isArray(parsed)) {
              return Response.json({ error: { message: "fields must be array" } }, { status: 400 });
            }
            return Response.json([{ country: "US", device: "desktop", views: 120, visitors: 80 }]);
          } catch {
            return Response.json(
              { error: { message: "Invalid JSON query parameter" } },
              { status: 400 },
            );
          }
        }

        if (u.pathname === `/api/websites/${SITE_A_ID}/journeys`) {
          return Response.json([
            { e1: "/", e2: "/pricing", e3: "/signup", e4: null, count: 24 },
          ]);
        }
        if (u.pathname === `/api/websites/${SITE_A_ID}/attribution`) {
          return Response.json({ referrer: [{ name: "google.com", value: 18 }] });
        }

        if (u.pathname === `/api/websites/${SITE_A_ID}/goals`) {
          return Response.json({
            data: [{ id: GOAL_A_ID, name: "Signup Goal", type: "goal" }],
            count: 1,
            page: 1,
            pageSize: 100,
          });
        }
        if (u.pathname === `/api/websites/${SITE_A_ID}/goals/${GOAL_A_ID}`) {
          return Response.json({
            id: GOAL_A_ID,
            name: "Signup Goal",
            type: "goal",
            parameters: { type: "event", value: "signup" },
          });
        }
        if (u.pathname === `/api/websites/${SITE_A_ID}/goals/${GOAL_A_ID}/stats`) {
          return Response.json({ num: 15, total: 100 });
        }
        if (u.pathname === `/api/websites/${SITE_A_ID}/goals/${GOAL_A_ID}/summary`) {
          return Response.json({ num: 15, total: 100, rate: 15 });
        }
        if (u.pathname === `/api/websites/${SITE_A_ID}/goals/${GOAL_A_ID}/chart`) {
          return Response.json([{ t: "2026-12-10T00:00:00Z", num: 5, total: 30 }]);
        }
        if (u.pathname === `/api/websites/${SITE_A_ID}/goals/stats`) {
          return Response.json({ num: 15, total: 100 });
        }
        if (u.pathname === `/api/websites/${SITE_A_ID}/goals/${GOAL_A_ID}/breakdown`) {
          return Response.json([{ field: u.searchParams.get("field"), num: 10, total: 50 }]);
        }

        if (u.pathname === `/api/websites/${SITE_A_ID}/funnels`) {
          return Response.json({
            data: [{ id: FUNNEL_A_ID, name: "Checkout Funnel", type: "funnel" }],
            count: 1,
            page: 1,
            pageSize: 100,
          });
        }
        if (u.pathname === `/api/websites/${SITE_A_ID}/funnels/${FUNNEL_A_ID}`) {
          return Response.json({ id: FUNNEL_A_ID, name: "Checkout Funnel", type: "funnel" });
        }
        if (u.pathname === `/api/websites/${SITE_A_ID}/funnels/${FUNNEL_A_ID}/stats`) {
          return Response.json([{ type: "path", value: "/", visitors: 100, dropoff: 0 }]);
        }
        if (u.pathname === `/api/websites/${SITE_A_ID}/funnels/${FUNNEL_A_ID}/chart`) {
          return Response.json([{ t: "2026-12-10T00:00:00Z", rate: 42 }]);
        }
        if (u.pathname === `/api/websites/${SITE_A_ID}/funnels/${FUNNEL_A_ID}/breakdown`) {
          return Response.json([{ field: "US", visitors: 60, rate: 45 }]);
        }
        if (u.pathname === `/api/websites/${SITE_A_ID}/funnels/${FUNNEL_A_ID}/times`) {
          return Response.json([{ step: 2, medianSeconds: 34 }]);
        }
        if (u.pathname === `/api/websites/${SITE_A_ID}/funnels/stats`) {
          const rawSteps = u.searchParams.get("steps") ?? "";
          try {
            const parsed = JSON.parse(rawSteps);
            if (!Array.isArray(parsed) || parsed.length < 2) {
              return Response.json({ error: { message: "steps min 2" } }, { status: 400 });
            }
            return Response.json(parsed.map((s: { value: string }, i: number) => ({ ...s, visitors: 100 - i * 40 })));
          } catch {
            return Response.json(
              { error: { message: "Invalid JSON query parameter" } },
              { status: 400 },
            );
          }
        }

        if (u.pathname === `/api/websites/${SITE_A_ID}/performance/stats`) {
          return Response.json({
            lcp: { p50: 1200, p75: 1850, p95: 2400 },
            inp: { p50: 60, p75: 95, p95: 160 },
            cls: { p50: 0.02, p75: 0.04, p95: 0.09 },
            fcp: { p50: 700, p75: 920, p95: 1400 },
            ttfb: { p50: 150, p75: 210, p95: 380 },
            count: 310,
          });
        }
        if (u.pathname === `/api/websites/${SITE_A_ID}/performance/chart`) {
          return Response.json([{ t: "2026-12-10T00:00:00Z", p75: 1800 }]);
        }
        if (u.pathname === `/api/websites/${SITE_A_ID}/performance/metrics`) {
          return Response.json([{ name: "/pricing", p75: 1950, count: 44 }]);
        }

        if (u.pathname === `/api/websites/${SITE_A_ID}/errors`) {
          return Response.json({
            data: [{ id: "iss-1", name: "TypeError", message: "x is null", status: "unresolved" }],
            count: 1,
            page: 1,
            pageSize: 25,
          });
        }
        if (u.pathname === `/api/websites/${SITE_A_ID}/errors/stats`) {
          return Response.json({ events: 14, issues: 2 });
        }
        if (u.pathname === `/api/websites/${SITE_A_ID}/errors/values`) {
          return Response.json([{ value: "v1.4.0", count: 14 }]);
        }
        if (u.pathname === `/api/websites/${SITE_A_ID}/errors/iss-1`) {
          return Response.json({
            id: "iss-1",
            name: "TypeError",
            message: "x is null",
            status: "unresolved",
          });
        }
        if (u.pathname === `/api/websites/${SITE_A_ID}/errors/iss-1/values`) {
          return Response.json([{ value: "Chrome", count: 9 }]);
        }
        if (u.pathname === `/api/websites/${SITE_A_ID}/errors/iss-1/events`) {
          return Response.json({ data: [{ id: "err-ev-1" }], count: 1, page: 1, pageSize: 25 });
        }

        if (u.pathname === `/api/websites/${SITE_A_ID}/revenue/stats`) {
          return Response.json({ sum: 4200, count: 42, comparison: { sum: 3500, count: 35 } });
        }
        if (u.pathname === `/api/websites/${SITE_A_ID}/revenue/chart`) {
          return Response.json([{ x: "USD", t: "2026-12-10T00:00:00Z", y: 600 }]);
        }
        if (u.pathname === `/api/websites/${SITE_A_ID}/revenue/metrics`) {
          return Response.json([{ name: "US", value: 3100 }]);
        }
        if (u.pathname === `/api/websites/${SITE_A_ID}/revenue/sessions`) {
          return Response.json({ data: [{ id: "s1", sum: 100 }], count: 1, page: 1, pageSize: 20 });
        }

        if (u.pathname === `/api/websites/${SITE_A_ID}/event-data`) {
          return Response.json({
            data: [{ id: "ev-1", eventName: "signup", propertyName: "plan" }],
            count: 1,
            page: 2,
            pageSize: 10,
          });
        }
        if (u.pathname === `/api/websites/${SITE_A_ID}/event-data/stats`) {
          return Response.json({ events: 12, properties: 4, records: 38 });
        }
        if (u.pathname === `/api/websites/${SITE_A_ID}/event-data/properties`) {
          return Response.json([{ eventName: "signup", propertyName: "plan", total: 19 }]);
        }
        if (u.pathname === `/api/websites/${SITE_A_ID}/event-data/fields`) {
          return Response.json([
            { propertyName: "plan", dataType: 1, value: "pro", total: 19 },
          ]);
        }
        if (u.pathname === `/api/websites/${SITE_A_ID}/event-data/events`) {
          return Response.json([
            { eventName: "signup", propertyName: "plan", dataType: 1, total: 19 },
          ]);
        }
        if (u.pathname === `/api/websites/${SITE_A_ID}/event-data/values`) {
          return Response.json([{ value: "pro", total: 19 }]);
        }
        if (u.pathname === `/api/websites/${SITE_A_ID}/event-data/ev-1`) {
          return Response.json([{ dataKey: "plan", stringValue: "pro" }]);
        }
        if (u.pathname === `/api/websites/${SITE_A_ID}/session-data/properties`) {
          return Response.json([{ propertyName: "tier", total: 6 }]);
        }
        if (u.pathname === `/api/websites/${SITE_A_ID}/session-data/values`) {
          return Response.json([{ value: "enterprise", total: 6 }]);
        }
        if (u.pathname === `/api/websites/${SITE_A_ID}/session-data/stats`) {
          return Response.json([{ value: "enterprise", visitors: 6, pageviews: 90 }]);
        }
        if (u.pathname === `/api/websites/${SITE_A_ID}/sessions/s1/activity`) {
          return Response.json([{ createdAt: "2026-12-10T01:00:00Z", urlPath: "/pricing" }]);
        }

        return Response.json({ error: { message: "Not found" } }, { status: 404 });
      },
    });

    baseUrl = `http://127.0.0.1:${server.port}`;
  });

  afterAll(() => {
    server.stop(true);
    rmSync(tempRoot, { recursive: true, force: true });
  });

  const authEnv = () => ({
    UMAMI_URL: baseUrl,
    UMAMI_KEY: TEST_API_KEY,
    UMAMI_TIMEZONE: "UTC",
    UMAMI_CONFIG_PATH: join(tempRoot, "unused"),
  });

  test("help, version, compact JSON default, and --pretty work as documented", async () => {
    const root = await runCli(["--help"]);
    expect(root.exitCode).toBe(0);
    expect(root.stdout).toContain("UMAMI_URL");
    expect(root.stdout).toContain("UMAMI_KEY");
    expect(root.stdout).toContain("$HOME/.config/umami/config.json");
    expect(root.stdout).toContain("--pretty");

    const metricsHelp = await runCli(["metrics", "--help"]);
    expect(metricsHelp.exitCode).toBe(0);
    expect(metricsHelp.stdout).toContain("utmCampaign");
    expect(metricsHelp.stdout).toContain("fullPath");

    const ver = await runCli(["--version"]);
    expect(ver.exitCode).toBe(0);
    expect(ver.stdout.trim()).toBe(`umami ${pkg.version}`);

    const compact = await runCli(["config", "status"], {
      env: { UMAMI_CONFIG_PATH: join(tempRoot, "compact-check") },
    });
    expect(compact.exitCode).toBe(0);
    expect(compact.stdout.trim().includes("\n")).toBe(false);

    const pretty = await runCli(["config", "status", "--pretty"], {
      env: { UMAMI_CONFIG_PATH: join(tempRoot, "compact-check") },
    });
    expect(pretty.exitCode).toBe(0);
    expect(pretty.stdout.trim().includes("\n")).toBe(true);
  });

  test("config lifecycle: unconfigured exit 2, set/status/test/clear, env precedence, and corrupt file diagnostics", async () => {
    const cfgDir = join(tempRoot, "saved-dir");
    const unconf = await runCli(["websites"], { env: { UMAMI_CONFIG_PATH: cfgDir } });
    expect(unconf.exitCode).toBe(2);
    expect(JSON.parse(unconf.stderr).error.code).toBe("CONFIG_MISSING");

    const setRes = await runCli(
      ["config", "set", "--url", baseUrl, "--key-stdin", "--timezone", "UTC"],
      { env: { UMAMI_CONFIG_PATH: cfgDir }, stdin: `${TEST_API_KEY}\n` },
    );
    expect(setRes.exitCode).toBe(0);
    expect(setRes.stdout).not.toContain(TEST_API_KEY);
    const parsedSet = JSON.parse(setRes.stdout);
    expect(parsedSet.saved).toBe(true);
    expect(parsedSet.verified).toBe(true);
    expect(statSync(parsedSet.filePath).mode & 0o777).toBe(0o600);
    expect(statSync(cfgDir).mode & 0o777).toBe(0o700);

    const status = JSON.parse((await runCli(["config", "status"], { env: { UMAMI_CONFIG_PATH: cfgDir } })).stdout);
    expect(status.configured).toBe(true);
    expect(status.fileError).toBeNull();

    const envStatus = JSON.parse(
      (
        await runCli(["config", "status"], {
          env: {
            UMAMI_CONFIG_PATH: cfgDir,
            UMAMI_URL: "https://override.example.com",
            UMAMI_KEY: "umami_override_key_999999999",
          },
        })
      ).stdout,
    );
    expect(envStatus.urlSource).toBe("env");
    expect(envStatus.keySource).toBe("env");

    const testRes = await runCli(["config", "test"], { env: { UMAMI_CONFIG_PATH: cfgDir } });
    expect(testRes.exitCode).toBe(0);
    expect(JSON.parse(testRes.stdout).ok).toBe(true);

    const clearRes = await runCli(["config", "clear"], { env: { UMAMI_CONFIG_PATH: cfgDir } });
    expect(clearRes.exitCode).toBe(0);
    expect(JSON.parse(clearRes.stdout).cleared).toBe(true);

    // Corrupt config.json: status still exits 0 with fileError, and complete env vars still run analytics.
    const corruptDir = join(tempRoot, "corrupt-dir");
    mkdirSync(corruptDir, { recursive: true });
    writeFileSync(join(corruptDir, "config.json"), "{ broken", { mode: 0o600 });

    const corruptStatus = await runCli(["config", "status"], {
      env: { UMAMI_CONFIG_PATH: corruptDir },
    });
    expect(corruptStatus.exitCode).toBe(0);
    const cs = JSON.parse(corruptStatus.stdout);
    expect(cs.configured).toBe(false);
    expect(cs.fileError).toContain("invalid JSON");

    const corruptWithEnv = await runCli(["websites"], {
      env: { ...authEnv(), UMAMI_CONFIG_PATH: corruptDir },
    });
    expect(corruptWithEnv.exitCode).toBe(0);

    const corruptWithoutEnv = await runCli(["websites"], {
      env: { UMAMI_CONFIG_PATH: corruptDir },
    });
    expect(corruptWithoutEnv.exitCode).toBe(2);
    expect(JSON.parse(corruptWithoutEnv.stderr).error.code).toBe("INVALID_CONFIG_FILE");

    // config set verifies candidate disk state only, never an env UMAMI_KEY override.
    const envOnlyDir = join(tempRoot, "env-only-set");
    const envOnlySet = await runCli(["config", "set", "--url", baseUrl], {
      env: { UMAMI_CONFIG_PATH: envOnlyDir, UMAMI_KEY: TEST_API_KEY },
    });
    expect(envOnlySet.exitCode).toBe(0);
    const envOnlyJson = JSON.parse(envOnlySet.stdout);
    expect(envOnlyJson.keyConfigured).toBe(false);
    expect(envOnlyJson.verified).toBe(false);

    const mismatchDir = join(tempRoot, "mismatch-set");
    mkdirSync(mismatchDir, { recursive: true });
    writeFileSync(
      join(mismatchDir, "config.json"),
      JSON.stringify({ url: baseUrl, key: "umami_invalid_disk_key_000" }),
      { mode: 0o600 },
    );
    const mismatchSet = await runCli(["config", "set", "--url", baseUrl], {
      env: { UMAMI_CONFIG_PATH: mismatchDir, UMAMI_KEY: TEST_API_KEY },
    });
    expect(mismatchSet.exitCode).toBe(2);
    expect(JSON.parse(mismatchSet.stderr).error.code).toBe("UNAUTHORIZED");
  });

  test("--key-stdin times out cleanly on an unclosed pipe and non-TTY config init fails immediately", async () => {
    const proc = Bun.spawn(
      ["node", BUNDLE_PATH, "config", "set", "--url", baseUrl, "--key-stdin", "--skip-verify", "--timeout", "250"],
      {
        env: {
          PATH: process.env.PATH ?? "",
          HOME: tempRoot,
          UMAMI_CONFIG_PATH: join(tempRoot, "stdin-timeout"),
        },
        stdin: "pipe",
        stdout: "pipe",
        stderr: "pipe",
      },
    );
    const [, stderr, code] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
      proc.exited,
    ]);
    expect(code).toBe(1);
    expect(JSON.parse(stderr).error.code).toBe("STDIN_TIMEOUT");

    const initRes = await runCli(["config", "init"], { env: authEnv() });
    expect(initRes.exitCode).toBe(1);
    expect(JSON.parse(initRes.stderr).error.code).toBe("NON_INTERACTIVE");
  });

  test("heartbeat works without API key", async () => {
    const res = await runCli(["heartbeat", "--url", baseUrl], {
      env: { UMAMI_CONFIG_PATH: join(tempRoot, "none") },
    });
    expect(res.exitCode).toBe(0);
    expect(JSON.parse(res.stdout).ok).toBe(true);
  });

  test("pagination stops when server ignores ?page, and UUID --site fetches directly without listing all sites", async () => {
    serverMode = "ignore-page";
    websitesListCalls = 0;
    const dupRes = await runCli(["websites"], { env: authEnv() });
    expect(dupRes.exitCode).toBe(0);
    expect(websitesListCalls).toBe(2); // page 1 adds 1 site; page 2 adds 0 new sites and stops
    serverMode = "normal";

    websitesListCalls = 0;
    const uuidRes = await runCli(["active", "--site", SITE_A_ID], { env: authEnv() });
    expect(uuidRes.exitCode).toBe(0);
    expect(JSON.parse(uuidRes.stdout).visitors).toBe(7);
    expect(websitesListCalls).toBe(0);

    // Substring-only --site is rejected instead of silently guessing a website
    const subRes = await runCli(["active", "--site", "blog"], { env: authEnv() });
    expect(subRes.exitCode).toBe(1);
    expect(JSON.parse(subRes.stderr).error.code).toBe("SITE_NOT_FOUND");
    expect(JSON.parse(subRes.stderr).error.message).toContain("Main Blog");
  });

  test("summary aggregates across sites and preserves partial results when one site returns 403", async () => {
    const full = await runCli(["summary", "--period", "7d"], { env: authEnv() });
    expect(full.exitCode).toBe(0);
    const fullJson = JSON.parse(full.stdout);
    expect(fullJson.siteCount).toBe(2);
    expect(fullJson.totals.pageviews).toBe(600);
    expect(fullJson.totals.active).toBe(10);
    expect(fullJson.totals.bounceRate).toBe(20);

    const activeOnly = await runCli(["summary", "--active-only"], { env: authEnv() });
    expect(activeOnly.exitCode).toBe(0);
    expect(JSON.parse(activeOnly.stdout).totalActive).toBe(10);

    serverMode = "include-forbidden";
    const partial = await runCli(["summary", "--period", "7d"], { env: authEnv() });
    serverMode = "normal";
    expect(partial.exitCode).toBe(0);
    const partialJson = JSON.parse(partial.stdout);
    expect(partialJson.siteCount).toBe(1);
    expect(partialJson.failedCount).toBe(1);
    expect(partialJson.errors[0].site.id).toBe(SITE_FORBIDDEN_ID);
    expect(partialJson.totals.pageviews).toBe(500);
  });

  test("analytics commands preserve umami_ values, validate response shapes, omit timezone on sessions --stats, and enforce security", async () => {
    const env = authEnv();

    // stats with domain normalization & filters
    const statsRes = await runCli(
      ["stats", "--site", "www.blog.example.com", "--period", "30d", "--compare", "yoy", "--param", "country=US"],
      { env },
    );
    expect(statsRes.exitCode).toBe(0);
    expect(JSON.parse(statsRes.stdout).stats.avgVisitDurationSeconds).toBe(50);
    expect(lastQueries[`/api/websites/${SITE_A_ID}/stats`]).toContain("country=US");

    // stats unexpected shape fails instead of returning zeros
    serverMode = "stats-garbage";
    const badStats = await runCli(["stats", "--site", SITE_A_ID], { env });
    serverMode = "normal";
    expect(badStats.exitCode).toBe(1);
    expect(JSON.parse(badStats.stderr).error.code).toBe("UNEXPECTED_RESPONSE");

    // metrics preserves umami_ event/path names and rejects non-array responses
    const met = await runCli(["metrics", "--site", SITE_A_ID, "--type", "event"], { env });
    expect(met.exitCode).toBe(0);
    const metRows = JSON.parse(met.stdout).rows;
    expect(metRows[0].x).toBe("umami_signup_clicked");
    expect(metRows[1].x).toBe("/docs/umami_install_guide");

    serverMode = "metrics-object";
    const badMet = await runCli(["metrics", "--site", SITE_A_ID, "--type", "path"], { env });
    serverMode = "normal";
    expect(badMet.exitCode).toBe(1);
    expect(JSON.parse(badMet.stderr).error.code).toBe("UNEXPECTED_RESPONSE");

    // metrics --expanded coerces numeric strings
    const metExp = await runCli(["metrics", "--site", SITE_A_ID, "--type", "path", "--expanded"], { env });
    expect(metExp.exitCode).toBe(0);
    expect(JSON.parse(metExp.stdout).rows[0].pageviews).toBe(120);

    // realtime, daterange, pageviews, events
    expect((await runCli(["realtime", "--site", SITE_A_ID], { env })).exitCode).toBe(0);
    expect((await runCli(["daterange", "--site", SITE_A_ID], { env })).exitCode).toBe(0);
    expect(JSON.parse((await runCli(["pageviews", "--site", SITE_A_ID, "--period", "7d"], { env })).stdout).unit).toBe("day");
    expect((await runCli(["events", "--site", SITE_A_ID], { env })).exitCode).toBe(0);
    expect((await runCli(["events", "--site", SITE_A_ID, "--series"], { env })).exitCode).toBe(0);
    expect((await runCli(["events", "--site", SITE_A_ID, "--stats"], { env })).exitCode).toBe(0);

    // sessions --stats omits undocumented timezone parameter
    expect((await runCli(["sessions", "--site", SITE_A_ID], { env })).exitCode).toBe(0);
    expect((await runCli(["sessions", "--site", SITE_A_ID, "--weekly"], { env })).exitCode).toBe(0);
    const sessStats = await runCli(["sessions", "--site", SITE_A_ID, "--stats", "--period", "30d"], { env });
    expect(sessStats.exitCode).toBe(0);
    expect(lastQueries[`/api/websites/${SITE_A_ID}/sessions/stats`]).not.toContain("timezone=");

    // raw {websiteId}, /api/me token redaction, redirect rejection, body timeout, 401 exit code 2
    const rawRet = await runCli(
      ["raw", "/api/websites/{websiteId}/retention", "--site", "Main Blog", "--period", "30d"],
      { env },
    );
    expect(rawRet.exitCode).toBe(0);
    expect(JSON.parse(rawRet.stdout).path).toBe(`/api/websites/${SITE_A_ID}/retention`);
    expect(JSON.parse(rawRet.stdout).data[0].percentage).toBe(40);

    const rawV1SelfHosted = await runCli(["raw", "/v1/websites"], { env });
    expect(rawV1SelfHosted.exitCode).toBe(1);
    expect(JSON.parse(rawV1SelfHosted.stderr).error.code).toBe("INVALID_PATH");

    const websitesListCallsBefore = websitesListCalls;
    const rawV1TemplateSelfHosted = await runCli(
      ["raw", "/v1/websites/{websiteId}/retention", "--site", "Main Blog"],
      { env },
    );
    expect(rawV1TemplateSelfHosted.exitCode).toBe(1);
    expect(JSON.parse(rawV1TemplateSelfHosted.stderr).error.code).toBe("INVALID_PATH");
    expect(websitesListCalls).toBe(websitesListCallsBefore);

    const meRes = await runCli(["raw", "/api/me"], { env });
    expect(meRes.exitCode).toBe(0);
    expect(meRes.stdout).not.toContain(TEST_API_KEY);
    expect(meRes.stdout).not.toContain("redis_live_session_999");
    expect(JSON.parse(meRes.stdout).data.token).toBe("[REDACTED]");
    expect(JSON.parse(meRes.stdout).data.authKey).toBe("[REDACTED]");

    const shareRes = await runCli(["raw", "/api/share/publicslug1"], { env });
    expect(shareRes.exitCode).toBe(0);
    expect(shareRes.stdout).not.toContain("jwt_secret");
    expect(JSON.parse(shareRes.stdout).data.token).toBe("[REDACTED]");

    const redirRes = await runCli(["raw", "/api/redirect-test"], { env });
    expect(redirRes.exitCode).toBe(1);
    expect(JSON.parse(redirRes.stderr).error.code).toBe("UNEXPECTED_REDIRECT");

    const slowRes = await runCli(["raw", "/api/slow-body", "--timeout", "150"], { env });
    expect(slowRes.exitCode).toBe(1);
    expect(JSON.parse(slowRes.stderr).error.code).toBe("TIMEOUT");

    const badAuth = await runCli(["websites"], {
      env: { ...env, UMAMI_KEY: "umami_wrong_key_123456" },
    });
    expect(badAuth.exitCode).toBe(2);
    expect(JSON.parse(badAuth.stderr).error.code).toBe("UNAUTHORIZED");

    expect([...seenMethods]).toEqual(["GET"]);
  });

  test("resolves tracked links and team pixels via UUID and slug while keeping websites --site strict", async () => {
    const env = authEnv();

    // Merge personal + team links/pixels/boards, and honor --no-teams
    const allPixels = JSON.parse((await runCli(["pixels"], { env })).stdout);
    expect(allPixels.count).toBe(1);
    expect(allPixels.pixels[0].id).toBe(PIXEL_TEAM_ID);

    const personalOnlyPixels = JSON.parse((await runCli(["pixels", "--no-teams"], { env })).stdout);
    expect(personalOnlyPixels.count).toBe(0);

    const allLinks = JSON.parse((await runCli(["links"], { env })).stdout);
    expect(allLinks.count).toBe(1);
    expect(allLinks.links[0].slug).toBe("launch-promo");

    const allBoards = JSON.parse((await runCli(["boards"], { env })).stdout);
    expect(allBoards.count).toBe(1);
    expect(allBoards.boards[0].id).toBe(BOARD_TEAM_ID);
    expect(JSON.parse((await runCli(["boards", "--dashboard"], { env })).stdout).board.type).toBe(
      "dashboard",
    );

    const teamsListRun = await runCli(["teams"], { env });
    expect(teamsListRun.exitCode).toBe(0);
    expect(teamsListRun.stdout).not.toContain("team_9fK3pL2xQ8vM1nR4");
    expect(JSON.parse(teamsListRun.stdout).teams[0].accessCode).toBe("[REDACTED]");

    const teamDetailRun = await runCli(["teams", "--id", TEAM_1_ID, "--members"], { env });
    expect(teamDetailRun.exitCode).toBe(0);
    expect(teamDetailRun.stdout).not.toContain("team_9fK3pL2xQ8vM1nR4");
    const teamDetail = JSON.parse(teamDetailRun.stdout);
    expect(teamDetail.team.accessCode).toBe("[REDACTED]");
    expect(teamDetail.memberCount).toBe(1);

    // Pixel UUID resolution survives GET /api/websites/{id} -> 200 null AND GET /api/links/{id} -> 401
    const pixelStatsByUuid = await runCli(["stats", "--site", PIXEL_TEAM_ID], { env });
    expect(pixelStatsByUuid.exitCode).toBe(0);
    const pixelParsed = JSON.parse(pixelStatsByUuid.stdout);
    expect(pixelParsed.site.type).toBe("pixel");
    expect(pixelParsed.site.slug).toBe("newsletter-open");
    expect(pixelParsed.stats.pageviews).toBe(88);

    // Link slug resolution works across analytics commands
    const linkStatsBySlug = await runCli(["stats", "--site", "launch-promo"], { env });
    expect(linkStatsBySlug.exitCode).toBe(0);
    expect(JSON.parse(linkStatsBySlug.stdout).site.type).toBe("link");
    expect(JSON.parse(linkStatsBySlug.stdout).stats.pageviews).toBe(42);

    // websites --site stays strict to websites only
    const linkAsWebsite = await runCli(["websites", "--site", LINK_PERSONAL_ID], { env });
    expect(linkAsWebsite.exitCode).toBe(1);
    expect(JSON.parse(linkAsWebsite.stderr).error.code).toBe("SITE_NOT_FOUND");
  });

  test("supports fullPath metrics, auto-numbered duplicate --param filters, and --period all daterange lookup", async () => {
    const env = authEnv();

    // fullPath dimension + duplicate --param path=... auto-numbered as path and path1
    const fullPathRes = await runCli(
      [
        "metrics",
        "--site",
        SITE_A_ID,
        "--type",
        "fullPath",
        "--param",
        "path=c./docs",
        "--param",
        "path=dnc./docs/draft",
        "--param",
        "match=all",
      ],
      { env },
    );
    expect(fullPathRes.exitCode).toBe(0);
    const qs = new URLSearchParams(lastQueries[`/api/websites/${SITE_A_ID}/metrics`]);
    expect(qs.get("type")).toBe("fullPath");
    expect(qs.get("path")).toBe("c./docs");
    expect(qs.get("path1")).toBe("dnc./docs/draft");
    expect(qs.get("match")).toBe("all");

    // Non-filter params on raw still override range params and pass custom keys untouched
    const rawOverride = await runCli(
      [
        "raw",
        "/api/websites/{websiteId}/retention",
        "--site",
        SITE_A_ID,
        "--period",
        "7d",
        "--param",
        "startAt=1764547200000",
        "--param",
        "domain=example.com",
      ],
      { env },
    );
    expect(rawOverride.exitCode).toBe(0);
    const retQs = new URLSearchParams(lastQueries[`/api/websites/${SITE_A_ID}/retention`]);
    expect(retQs.get("startAt")).toBe("1764547200000");
    expect(retQs.get("startAt1")).toBeNull();
    expect(retQs.get("domain")).toBe("example.com");

    // Unsupported entry, exit, and domain filters fail fast on analytics commands
    for (const badFilter of ["entry=/docs", "exit1=/docs", "domain=google.com"]) {
      const badRes = await runCli(["stats", "--site", SITE_A_ID, "--param", badFilter], { env });
      expect(badRes.exitCode).toBe(1);
      expect(JSON.parse(badRes.stderr).error.code).toBe("INVALID_ARGS");
    }

    // --period all resolves exact site startDate from /daterange, and handles null daterange on empty sites
    const allSiteA = await runCli(["stats", "--site", SITE_A_ID, "--period", "all"], { env });
    expect(allSiteA.exitCode).toBe(0);
    expect(JSON.parse(allSiteA.stdout).range.startIso).toBe("2026-01-01T00:00:00.000Z");

    const allEmptySiteB = await runCli(["stats", "--site", SITE_B_ID, "--period", "all"], { env });
    expect(allEmptySiteB.exitCode).toBe(0);
    const emptyRange = JSON.parse(allEmptySiteB.stdout).range;
    expect(emptyRange.period).toBe("all");
    expect(emptyRange.endAt - emptyRange.startAt).toBeLessThanOrEqual(86_400_000);
  });

  test("first-class v3 report commands serialize JSON params, validate enums, and block path injection", async () => {
    const env = authEnv();

    // breakdown JSON-encodes --fields
    const bd = await runCli(
      ["breakdown", "--site", SITE_A_ID, "--fields", "country,device", "--period", "30d"],
      { env },
    );
    expect(bd.exitCode).toBe(0);
    const bdQs = new URLSearchParams(lastQueries[`/api/websites/${SITE_A_ID}/breakdown`]);
    expect(bdQs.get("fields")).toBe('["country","device"]');

    // retention, journeys (boundary check <2 rejected), attribution
    expect((await runCli(["retention", "--site", SITE_A_ID, "--period", "30d"], { env })).exitCode).toBe(0);
    expect(
      (await runCli(["journeys", "--site", SITE_A_ID, "--steps", "1"], { env })).exitCode,
    ).toBe(1);
    const journeyRes = await runCli(
      [
        "journeys",
        "--site",
        SITE_A_ID,
        "--steps",
        "4",
        "--start-step",
        "/pricing",
        "--end-step",
        "/signup",
      ],
      { env },
    );
    expect(journeyRes.exitCode).toBe(0);
    expect(JSON.parse(journeyRes.stdout).data).toEqual([
      { e1: "/", e2: "/pricing", e3: "/signup", e4: null, count: 24 },
    ]);
    const journeyQs = new URLSearchParams(lastQueries[`/api/websites/${SITE_A_ID}/journeys`]);
    expect(journeyQs.get("steps")).toBe("4");
    expect(journeyQs.get("startStep")).toBe("/pricing");
    expect(journeyQs.get("endStep")).toBe("/signup");

    const attrRes = await runCli(
      [
        "attribution",
        "--site",
        SITE_A_ID,
        "--type",
        "event",
        "--step",
        "signup",
        "--model",
        "last-click",
        "--currency",
        "usd",
      ],
      { env },
    );
    expect(attrRes.exitCode).toBe(0);
    expect(JSON.parse(attrRes.stdout).currency).toBe("USD");
    const attrQs = new URLSearchParams(lastQueries[`/api/websites/${SITE_A_ID}/attribution`]);
    expect(attrQs.get("type")).toBe("event");
    expect(attrQs.get("step")).toBe("signup");
    expect(attrQs.get("model")).toBe("last-click");
    expect(attrQs.get("currency")).toBe("USD");

    // goals (list, saved breakdown, ad-hoc)
    expect(JSON.parse((await runCli(["goals", "--site", SITE_A_ID], { env })).stdout).count).toBe(1);
    const goalBd = await runCli(
      ["goals", "--site", SITE_A_ID, "--id", GOAL_A_ID, "--breakdown", "country"],
      { env },
    );
    expect(goalBd.exitCode).toBe(0);
    expect(JSON.parse(goalBd.stdout).mode).toBe("breakdown");
    const goalBdQs = new URLSearchParams(
      lastQueries[`/api/websites/${SITE_A_ID}/goals/${GOAL_A_ID}/breakdown`],
    );
    expect(goalBdQs.get("field")).toBe("country");

    const adhocGoal = await runCli(
      ["goals", "--site", SITE_A_ID, "--type", "path", "--value", "/thank-you"],
      { env },
    );
    expect(adhocGoal.exitCode).toBe(0);
    expect(JSON.parse(adhocGoal.stdout).mode).toBe("adhoc-stats");
    const adhocGoalQs = new URLSearchParams(lastQueries[`/api/websites/${SITE_A_ID}/goals/stats`]);
    expect(adhocGoalQs.get("type")).toBe("path");
    expect(adhocGoalQs.get("value")).toBe("/thank-you");

    // funnels (list, saved times, ad-hoc JSON encoding preserving colons in event names)
    expect(JSON.parse((await runCli(["funnels", "--site", SITE_A_ID], { env })).stdout).count).toBe(1);
    expect(
      (await runCli(["funnels", "--site", SITE_A_ID, "--id", FUNNEL_A_ID, "--times"], { env }))
        .exitCode,
    ).toBe(0);
    const adhocFunnel = await runCli(
      [
        "funnels",
        "--site",
        SITE_A_ID,
        "--step",
        "path:/pricing",
        "--step",
        "event:auth:signup_completed",
        "--window",
        "45",
        "--strict",
      ],
      { env },
    );
    expect(adhocFunnel.exitCode).toBe(0);
    const funnelQs = new URLSearchParams(lastQueries[`/api/websites/${SITE_A_ID}/funnels/stats`]);
    expect(JSON.parse(funnelQs.get("steps")!)).toEqual([
      { type: "path", value: "/pricing" },
      { type: "event", value: "auth:signup_completed" },
    ]);
    expect(funnelQs.get("strict")).toBe("true");

    // performance (stats, chart, metrics, and rejecting unsupported --type country)
    const perfStats = await runCli(["performance", "--site", SITE_A_ID], { env });
    expect(perfStats.exitCode).toBe(0);
    expect(JSON.parse(perfStats.stdout).data.lcp).toEqual({ p50: 1200, p75: 1850, p95: 2400 });

    const perfChart = await runCli(
      ["performance", "--site", SITE_A_ID, "--chart", "--metric", "lcp"],
      { env },
    );
    expect(perfChart.exitCode).toBe(0);
    expect(JSON.parse(perfChart.stdout).mode).toBe("chart");
    const perfChartQs = new URLSearchParams(
      lastQueries[`/api/websites/${SITE_A_ID}/performance/chart`],
    );
    expect(perfChartQs.get("metric")).toBe("lcp");
    expect(perfChartQs.get("unit")).toBe("day");

    const perfMetrics = await runCli(
      ["performance", "--site", SITE_A_ID, "--type", "path", "--metric", "inp", "--limit", "25"],
      { env },
    );
    expect(perfMetrics.exitCode).toBe(0);
    expect(JSON.parse(perfMetrics.stdout).mode).toBe("metrics");
    const perfMetricsQs = new URLSearchParams(
      lastQueries[`/api/websites/${SITE_A_ID}/performance/metrics`],
    );
    expect(perfMetricsQs.get("type")).toBe("path");
    expect(perfMetricsQs.get("metric")).toBe("inp");
    expect(perfMetricsQs.get("limit")).toBe("25");
    expect(
      (await runCli(["performance", "--site", SITE_A_ID, "--type", "country"], { env })).exitCode,
    ).toBe(1);

    // errors (omits timezone, enforces limit <= 100, supports stats/values/issue events)
    const errList = await runCli(
      ["errors", "--site", SITE_A_ID, "--status", "unresolved", "--url-path", "/checkout"],
      { env },
    );
    expect(errList.exitCode).toBe(0);
    expect(lastQueries[`/api/websites/${SITE_A_ID}/errors`]).not.toContain("timezone=");
    expect(lastQueries[`/api/websites/${SITE_A_ID}/errors`]).toContain("urlPath=%2Fcheckout");
    expect(
      (await runCli(["errors", "--site", SITE_A_ID, "--limit", "101"], { env })).exitCode,
    ).toBe(1);
    expect((await runCli(["errors", "--site", SITE_A_ID, "--stats"], { env })).exitCode).toBe(0);
    const errVals = await runCli(
      ["errors", "--site", SITE_A_ID, "--values", "release", "--search", "v1.4"],
      { env },
    );
    expect(errVals.exitCode).toBe(0);
    expect(JSON.parse(errVals.stdout).mode).toBe("values");
    const errValsQs = new URLSearchParams(lastQueries[`/api/websites/${SITE_A_ID}/errors/values`]);
    expect(errValsQs.get("type")).toBe("release");
    expect(errValsQs.get("value")).toBe("v1.4");
    expect(errValsQs.has("timezone")).toBe(false);
    expect(
      (
        await runCli(
          ["errors", "--site", SITE_A_ID, "--issue", "iss-1", "--events"],
          { env },
        )
      ).exitCode,
    ).toBe(0);

    // revenue (requires --currency, uppercases code, validates --type enum)
    expect((await runCli(["revenue", "--site", SITE_A_ID], { env })).exitCode).toBe(1);
    const revStats = await runCli(["revenue", "--site", SITE_A_ID, "--currency", "usd"], { env });
    expect(revStats.exitCode).toBe(0);
    expect(JSON.parse(revStats.stdout).currency).toBe("USD");
    const revStatsQs = new URLSearchParams(lastQueries[`/api/websites/${SITE_A_ID}/revenue/stats`]);
    expect(revStatsQs.get("currency")).toBe("USD");
    expect(revStatsQs.get("compare")).toBe("prev");

    const revMetrics = await runCli(
      ["revenue", "--site", SITE_A_ID, "--currency", "USD", "--type", "country"],
      { env },
    );
    expect(revMetrics.exitCode).toBe(0);
    expect(JSON.parse(revMetrics.stdout).data).toEqual([{ name: "US", value: 3100 }]);
    const revMetricsQs = new URLSearchParams(
      lastQueries[`/api/websites/${SITE_A_ID}/revenue/metrics`],
    );
    expect(revMetricsQs.get("currency")).toBe("USD");
    expect(revMetricsQs.get("type")).toBe("country");

    expect(
      (
        await runCli(
          ["revenue", "--site", SITE_A_ID, "--currency", "USD", "--type", "path"],
          { env },
        )
      ).exitCode,
    ).toBe(1);
    const revSessions = await runCli(
      [
        "revenue",
        "--site",
        SITE_A_ID,
        "--currency",
        "USD",
        "--sessions",
        "--limit",
        "15",
        "--page",
        "2",
        "--search",
        "pro",
      ],
      { env },
    );
    expect(revSessions.exitCode).toBe(0);
    expect(JSON.parse(revSessions.stdout).mode).toBe("sessions");
    const revSessionsQs = new URLSearchParams(
      lastQueries[`/api/websites/${SITE_A_ID}/revenue/sessions`],
    );
    expect(revSessionsQs.get("currency")).toBe("USD");
    expect(revSessionsQs.get("page")).toBe("2");
    expect(revSessionsQs.get("pageSize")).toBe("15");
    expect(revSessionsQs.get("search")).toBe("pro");

    // event-data, session-data, sessions --id --activity, and path-segment traversal block
    expect(
      (await runCli(["event-data", "--site", SITE_A_ID, "--values"], { env })).exitCode,
    ).toBe(1);
    const edVals = await runCli(
      [
        "event-data",
        "--site",
        SITE_A_ID,
        "--values",
        "--property",
        "plan",
        "--event",
        "signup",
      ],
      { env },
    );
    expect(edVals.exitCode).toBe(0);
    expect(JSON.parse(edVals.stdout).data[0].value).toBe("pro");
    const edValsQs = new URLSearchParams(
      lastQueries[`/api/websites/${SITE_A_ID}/event-data/values`],
    );
    expect(edValsQs.get("propertyName")).toBe("plan");
    expect(edValsQs.get("eventName")).toBe("signup");
    expect(edValsQs.has("timezone")).toBe(false);
    expect(
      (await runCli(["event-data", "--site", SITE_A_ID, "--id", "ev-1"], { env })).exitCode,
    ).toBe(0);

    expect(
      (await runCli(["session-data", "--site", SITE_A_ID, "--stats"], { env })).exitCode,
    ).toBe(1);
    const sdStats = await runCli(
      ["session-data", "--site", SITE_A_ID, "--stats", "--property", "tier"],
      { env },
    );
    expect(sdStats.exitCode).toBe(0);
    expect(JSON.parse(sdStats.stdout).mode).toBe("stats");
    const sdStatsQs = new URLSearchParams(
      lastQueries[`/api/websites/${SITE_A_ID}/session-data/stats`],
    );
    expect(sdStatsQs.get("propertyName")).toBe("tier");
    expect(sdStatsQs.get("timezone")).toBe("UTC");

    const sdVals = await runCli(
      ["session-data", "--site", SITE_A_ID, "--values", "--property", "tier"],
      { env },
    );
    expect(sdVals.exitCode).toBe(0);
    expect(JSON.parse(sdVals.stdout).mode).toBe("values");
    const sdValsQs = new URLSearchParams(
      lastQueries[`/api/websites/${SITE_A_ID}/session-data/values`],
    );
    expect(sdValsQs.get("propertyName")).toBe("tier");
    expect(sdValsQs.has("timezone")).toBe(false);

    const sessAct = await runCli(
      ["sessions", "--site", SITE_A_ID, "--id", "s1", "--activity"],
      { env },
    );
    expect(sessAct.exitCode).toBe(0);
    expect(JSON.parse(sessAct.stdout).mode).toBe("activity");
    const sessActQs = new URLSearchParams(
      lastQueries[`/api/websites/${SITE_A_ID}/sessions/s1/activity`],
    );
    expect(sessActQs.has("startAt")).toBe(true);
    expect(sessActQs.has("endAt")).toBe(true);
    expect(sessActQs.has("timezone")).toBe(false);

    const traversalId = await runCli(["links", "--id", "../admin"], { env });
    expect(traversalId.exitCode).toBe(1);
    expect(JSON.parse(traversalId.stderr).error.code).toBe("INVALID_ARGS");

    const controlCharId = await runCli(["links", "--id", "abc\tdef"], { env });
    expect(controlCharId.exitCode).toBe(1);
    expect(JSON.parse(controlCharId.stderr).error.code).toBe("INVALID_ARGS");

    expect([...seenMethods]).toEqual(["GET"]);
  });

  test("covers remaining event-data, session-data, sessions, goals, funnels, revenue, and errors modes", async () => {
    const env = authEnv();

    // event-data: list, --stats, --properties, --fields, --events
    const edList = await runCli(
      ["event-data", "--site", SITE_A_ID, "--limit", "10", "--page", "2"],
      { env },
    );
    expect(edList.exitCode).toBe(0);
    const edListOut = JSON.parse(edList.stdout);
    expect(edListOut.mode).toBe("list");
    expect(edListOut.data.data[0].id).toBe("ev-1");
    const edListQs = new URLSearchParams(lastQueries[`/api/websites/${SITE_A_ID}/event-data`]);
    expect(edListQs.get("page")).toBe("2");
    expect(edListQs.get("pageSize")).toBe("10");
    expect(edListQs.has("timezone")).toBe(false);

    const edStats = await runCli(["event-data", "--site", SITE_A_ID, "--stats"], { env });
    expect(edStats.exitCode).toBe(0);
    const edStatsOut = JSON.parse(edStats.stdout);
    expect(edStatsOut.mode).toBe("stats");
    expect(edStatsOut.data).toEqual({ events: 12, properties: 4, records: 38 });
    const edStatsQs = new URLSearchParams(
      lastQueries[`/api/websites/${SITE_A_ID}/event-data/stats`],
    );
    expect(edStatsQs.has("startAt")).toBe(true);
    expect(edStatsQs.has("endAt")).toBe(true);
    expect(edStatsQs.has("timezone")).toBe(false);

    const edProps = await runCli(["event-data", "--site", SITE_A_ID, "--properties"], { env });
    expect(edProps.exitCode).toBe(0);
    const edPropsOut = JSON.parse(edProps.stdout);
    expect(edPropsOut.mode).toBe("properties");
    expect(edPropsOut.data).toEqual([{ eventName: "signup", propertyName: "plan", total: 19 }]);
    const edPropsQs = new URLSearchParams(
      lastQueries[`/api/websites/${SITE_A_ID}/event-data/properties`],
    );
    expect(edPropsQs.has("startAt")).toBe(true);
    expect(edPropsQs.has("endAt")).toBe(true);
    expect(edPropsQs.has("timezone")).toBe(false);

    const edFields = await runCli(
      ["event-data", "--site", SITE_A_ID, "--fields", "--event", "signup"],
      { env },
    );
    expect(edFields.exitCode).toBe(0);
    const edFieldsOut = JSON.parse(edFields.stdout);
    expect(edFieldsOut.mode).toBe("fields");
    expect(edFieldsOut.event).toBe("signup");
    expect(edFieldsOut.data).toEqual([
      { propertyName: "plan", dataType: 1, value: "pro", total: 19 },
    ]);
    const edFieldsQs = new URLSearchParams(
      lastQueries[`/api/websites/${SITE_A_ID}/event-data/fields`],
    );
    expect(edFieldsQs.get("eventName")).toBe("signup");
    expect(edFieldsQs.has("event")).toBe(false);
    expect(edFieldsQs.has("timezone")).toBe(false);

    const edEvents = await runCli(
      ["event-data", "--site", SITE_A_ID, "--events", "--event", "signup"],
      { env },
    );
    expect(edEvents.exitCode).toBe(0);
    const edEventsOut = JSON.parse(edEvents.stdout);
    expect(edEventsOut.mode).toBe("events");
    expect(edEventsOut.event).toBe("signup");
    expect(edEventsOut.data).toEqual([
      { eventName: "signup", propertyName: "plan", dataType: 1, total: 19 },
    ]);
    const edEventsQs = new URLSearchParams(
      lastQueries[`/api/websites/${SITE_A_ID}/event-data/events`],
    );
    expect(edEventsQs.get("event")).toBe("signup");
    expect(edEventsQs.has("eventName")).toBe(false);
    expect(edEventsQs.has("timezone")).toBe(false);

    // session-data: --properties --property tier and default without mode flag
    const sdProps = await runCli(
      ["session-data", "--site", SITE_A_ID, "--properties", "--property", "tier"],
      { env },
    );
    expect(sdProps.exitCode).toBe(0);
    const sdPropsOut = JSON.parse(sdProps.stdout);
    expect(sdPropsOut.mode).toBe("properties");
    expect(sdPropsOut.property).toBe("tier");
    expect(sdPropsOut.data).toEqual([{ propertyName: "tier", total: 6 }]);
    const sdPropsQs = new URLSearchParams(
      lastQueries[`/api/websites/${SITE_A_ID}/session-data/properties`],
    );
    expect(sdPropsQs.get("propertyName")).toBe("tier");
    expect(sdPropsQs.has("timezone")).toBe(false);

    const sdDefault = await runCli(["session-data", "--site", SITE_A_ID], { env });
    expect(sdDefault.exitCode).toBe(0);
    const sdDefaultOut = JSON.parse(sdDefault.stdout);
    expect(sdDefaultOut.mode).toBe("properties");
    expect(sdDefaultOut.property).toBeUndefined();
    expect(sdDefaultOut.data).toEqual([{ propertyName: "tier", total: 6 }]);
    const sdDefaultQs = new URLSearchParams(
      lastQueries[`/api/websites/${SITE_A_ID}/session-data/properties`],
    );
    expect(sdDefaultQs.has("propertyName")).toBe(false);
    expect(sdDefaultQs.has("timezone")).toBe(false);

    // sessions: --id s1 and --id s1 --properties
    const sessDetail = await runCli(["sessions", "--site", SITE_A_ID, "--id", "s1"], { env });
    expect(sessDetail.exitCode).toBe(0);
    const sessDetailOut = JSON.parse(sessDetail.stdout);
    expect(sessDetailOut.mode).toBe("detail");
    expect(sessDetailOut.sessionId).toBe("s1");
    expect(sessDetailOut.session).toEqual({ id: "s1", country: "US", visits: 2, views: 5 });
    expect(lastQueries[`/api/websites/${SITE_A_ID}/sessions/s1`]).toBe("");

    const sessProps = await runCli(
      ["sessions", "--site", SITE_A_ID, "--id", "s1", "--properties"],
      { env },
    );
    expect(sessProps.exitCode).toBe(0);
    const sessPropsOut = JSON.parse(sessProps.stdout);
    expect(sessPropsOut.mode).toBe("properties");
    expect(sessPropsOut.sessionId).toBe("s1");
    expect(sessPropsOut.data).toEqual([
      { dataKey: "tier", dataType: 1, stringValue: "enterprise" },
    ]);
    expect(lastQueries[`/api/websites/${SITE_A_ID}/sessions/s1/properties`]).toBe("");

    // goals: --id ... --stats, --summary, --chart --unit day, --definition
    const goalStats = await runCli(
      ["goals", "--site", SITE_A_ID, "--id", GOAL_A_ID, "--stats"],
      { env },
    );
    expect(goalStats.exitCode).toBe(0);
    const goalStatsOut = JSON.parse(goalStats.stdout);
    expect(goalStatsOut.mode).toBe("stats");
    expect(goalStatsOut.goalId).toBe(GOAL_A_ID);
    expect(goalStatsOut.data).toEqual({ num: 15, total: 100 });
    const goalStatsQs = new URLSearchParams(
      lastQueries[`/api/websites/${SITE_A_ID}/goals/${GOAL_A_ID}/stats`],
    );
    expect(goalStatsQs.get("timezone")).toBe("UTC");

    const goalSummary = await runCli(
      ["goals", "--site", SITE_A_ID, "--id", GOAL_A_ID, "--summary"],
      { env },
    );
    expect(goalSummary.exitCode).toBe(0);
    const goalSummaryOut = JSON.parse(goalSummary.stdout);
    expect(goalSummaryOut.mode).toBe("summary");
    expect(goalSummaryOut.data).toEqual({ num: 15, total: 100, rate: 15 });
    const goalSummaryQs = new URLSearchParams(
      lastQueries[`/api/websites/${SITE_A_ID}/goals/${GOAL_A_ID}/summary`],
    );
    expect(goalSummaryQs.get("timezone")).toBe("UTC");

    const goalChart = await runCli(
      ["goals", "--site", SITE_A_ID, "--id", GOAL_A_ID, "--chart", "--unit", "day"],
      { env },
    );
    expect(goalChart.exitCode).toBe(0);
    const goalChartOut = JSON.parse(goalChart.stdout);
    expect(goalChartOut.mode).toBe("chart");
    expect(goalChartOut.unit).toBe("day");
    expect(goalChartOut.data).toEqual([{ t: "2026-12-10T00:00:00Z", num: 5, total: 30 }]);
    const goalChartQs = new URLSearchParams(
      lastQueries[`/api/websites/${SITE_A_ID}/goals/${GOAL_A_ID}/chart`],
    );
    expect(goalChartQs.get("unit")).toBe("day");
    expect(goalChartQs.get("timezone")).toBe("UTC");

    const goalDef = await runCli(
      ["goals", "--site", SITE_A_ID, "--id", GOAL_A_ID, "--definition"],
      { env },
    );
    expect(goalDef.exitCode).toBe(0);
    const goalDefOut = JSON.parse(goalDef.stdout);
    expect(goalDefOut.mode).toBe("definition");
    expect(goalDefOut.goal).toEqual({
      id: GOAL_A_ID,
      name: "Signup Goal",
      type: "goal",
      parameters: { type: "event", value: "signup" },
    });
    expect(lastQueries[`/api/websites/${SITE_A_ID}/goals/${GOAL_A_ID}`]).toBe("");

    // funnels: --id ... --stats, --chart --unit day, --breakdown country, --definition
    const funnelStats = await runCli(
      ["funnels", "--site", SITE_A_ID, "--id", FUNNEL_A_ID, "--stats"],
      { env },
    );
    expect(funnelStats.exitCode).toBe(0);
    const funnelStatsOut = JSON.parse(funnelStats.stdout);
    expect(funnelStatsOut.mode).toBe("stats");
    expect(funnelStatsOut.funnelId).toBe(FUNNEL_A_ID);
    expect(funnelStatsOut.data).toEqual([{ type: "path", value: "/", visitors: 100, dropoff: 0 }]);
    const funnelStatsQs = new URLSearchParams(
      lastQueries[`/api/websites/${SITE_A_ID}/funnels/${FUNNEL_A_ID}/stats`],
    );
    expect(funnelStatsQs.get("timezone")).toBe("UTC");

    const funnelChart = await runCli(
      ["funnels", "--site", SITE_A_ID, "--id", FUNNEL_A_ID, "--chart", "--unit", "day"],
      { env },
    );
    expect(funnelChart.exitCode).toBe(0);
    const funnelChartOut = JSON.parse(funnelChart.stdout);
    expect(funnelChartOut.mode).toBe("chart");
    expect(funnelChartOut.unit).toBe("day");
    expect(funnelChartOut.data).toEqual([{ t: "2026-12-10T00:00:00Z", rate: 42 }]);
    const funnelChartQs = new URLSearchParams(
      lastQueries[`/api/websites/${SITE_A_ID}/funnels/${FUNNEL_A_ID}/chart`],
    );
    expect(funnelChartQs.get("unit")).toBe("day");
    expect(funnelChartQs.get("timezone")).toBe("UTC");

    const funnelBd = await runCli(
      ["funnels", "--site", SITE_A_ID, "--id", FUNNEL_A_ID, "--breakdown", "country"],
      { env },
    );
    expect(funnelBd.exitCode).toBe(0);
    const funnelBdOut = JSON.parse(funnelBd.stdout);
    expect(funnelBdOut.mode).toBe("breakdown");
    expect(funnelBdOut.field).toBe("country");
    expect(funnelBdOut.data).toEqual([{ field: "US", visitors: 60, rate: 45 }]);
    const funnelBdQs = new URLSearchParams(
      lastQueries[`/api/websites/${SITE_A_ID}/funnels/${FUNNEL_A_ID}/breakdown`],
    );
    expect(funnelBdQs.get("field")).toBe("country");
    expect(funnelBdQs.get("timezone")).toBe("UTC");

    const funnelDef = await runCli(
      ["funnels", "--site", SITE_A_ID, "--id", FUNNEL_A_ID, "--definition"],
      { env },
    );
    expect(funnelDef.exitCode).toBe(0);
    const funnelDefOut = JSON.parse(funnelDef.stdout);
    expect(funnelDefOut.mode).toBe("definition");
    expect(funnelDefOut.funnel).toEqual({
      id: FUNNEL_A_ID,
      name: "Checkout Funnel",
      type: "funnel",
    });
    expect(lastQueries[`/api/websites/${SITE_A_ID}/funnels/${FUNNEL_A_ID}`]).toBe("");

    // revenue: --currency usd --chart --unit day
    const revChart = await runCli(
      ["revenue", "--site", SITE_A_ID, "--currency", "usd", "--chart", "--unit", "day"],
      { env },
    );
    expect(revChart.exitCode).toBe(0);
    const revChartOut = JSON.parse(revChart.stdout);
    expect(revChartOut.mode).toBe("chart");
    expect(revChartOut.currency).toBe("USD");
    expect(revChartOut.unit).toBe("day");
    expect(revChartOut.data).toEqual([{ x: "USD", t: "2026-12-10T00:00:00Z", y: 600 }]);
    const revChartQs = new URLSearchParams(
      lastQueries[`/api/websites/${SITE_A_ID}/revenue/chart`],
    );
    expect(revChartQs.get("currency")).toBe("USD");
    expect(revChartQs.get("unit")).toBe("day");
    expect(revChartQs.get("timezone")).toBe("UTC");

    // errors: --issue iss-1 and --issue iss-1 --values browser --search Chrome
    const errDetail = await runCli(["errors", "--site", SITE_A_ID, "--issue", "iss-1"], { env });
    expect(errDetail.exitCode).toBe(0);
    const errDetailOut = JSON.parse(errDetail.stdout);
    expect(errDetailOut.mode).toBe("issue-detail");
    expect(errDetailOut.issueId).toBe("iss-1");
    expect(errDetailOut.issue).toEqual({
      id: "iss-1",
      name: "TypeError",
      message: "x is null",
      status: "unresolved",
    });
    const errDetailQs = new URLSearchParams(lastQueries[`/api/websites/${SITE_A_ID}/errors/iss-1`]);
    expect(errDetailQs.has("startAt")).toBe(true);
    expect(errDetailQs.has("endAt")).toBe(true);
    expect(errDetailQs.has("timezone")).toBe(false);

    const errIssueVals = await runCli(
      [
        "errors",
        "--site",
        SITE_A_ID,
        "--issue",
        "iss-1",
        "--values",
        "browser",
        "--search",
        "Chrome",
      ],
      { env },
    );
    expect(errIssueVals.exitCode).toBe(0);
    const errIssueValsOut = JSON.parse(errIssueVals.stdout);
    expect(errIssueValsOut.mode).toBe("issue-values");
    expect(errIssueValsOut.issueId).toBe("iss-1");
    expect(errIssueValsOut.type).toBe("browser");
    expect(errIssueValsOut.data).toEqual([{ value: "Chrome", count: 9 }]);
    const errIssueValsQs = new URLSearchParams(
      lastQueries[`/api/websites/${SITE_A_ID}/errors/iss-1/values`],
    );
    expect(errIssueValsQs.get("type")).toBe("browser");
    expect(errIssueValsQs.get("value")).toBe("Chrome");
    expect(errIssueValsQs.has("search")).toBe(false);
    expect(errIssueValsQs.has("timezone")).toBe(false);

    expect([...seenMethods]).toEqual(["GET"]);
  });

  test("supports Umami Cloud /v1 and /v1/eu endpoints, unit promotion metadata, realtime UTC, and safe heartbeat --url scoping", async () => {
    const cloudEuEnv = {
      UMAMI_URL: `${baseUrl}/v1/eu`,
      UMAMI_KEY: TEST_API_KEY,
      UMAMI_TIMEZONE: "Europe/Istanbul",
      UMAMI_CONFIG_PATH: join(tempRoot, "cloud-unused"),
    };

    // Cloud config test & heartbeat pass UMAMI_KEY to /v1/eu/heartbeat so Cloud's gateway succeeds
    const testRun = await runCli(["config", "test"], { env: cloudEuEnv });
    expect(testRun.exitCode).toBe(0);
    expect(JSON.parse(testRun.stdout).heartbeat.ok).toBe(true);
    expect(lastAuthHeaders["/v1/eu/heartbeat"]).toBe(`Bearer ${TEST_API_KEY}`);

    const hbRun = await runCli(["heartbeat"], { env: cloudEuEnv });
    expect(hbRun.exitCode).toBe(0);
    expect(JSON.parse(hbRun.stdout).ok).toBe(true);

    // Passing --url to a different endpoint must NOT leak configured UMAMI_KEY
    const hbOverride = await runCli(["heartbeat", "--url", baseUrl], { env: cloudEuEnv });
    expect(hbOverride.exitCode).toBe(0);
    expect(lastAuthHeaders["/api/heartbeat"]).toBeNull();

    // Cloud analytics & raw /v1 paths map cleanly to /v1/eu/* without double-prefixing
    const cloudStats = await runCli(["stats", "--site", "blog.example.com", "--period", "7day"], {
      env: cloudEuEnv,
    });
    expect(cloudStats.exitCode).toBe(0);
    expect(lastQueries[`/v1/eu/websites/${SITE_A_ID}/stats`]).toBeDefined();

    const cloudRaw = await runCli(
      ["raw", "/v1/websites/{websiteId}/retention", "--site", SITE_A_ID, "--period", "30d"],
      { env: cloudEuEnv },
    );
    expect(cloudRaw.exitCode).toBe(0);
    expect(JSON.parse(cloudRaw.stdout).path).toBe(`/v1/eu/websites/${SITE_A_ID}/retention`);
    expect(lastQueries[`/v1/eu/websites/${SITE_A_ID}/retention`]).toBeDefined();

    const cloudRawUsConflict = await runCli(["raw", "/v1/us/websites"], { env: cloudEuEnv });
    expect(cloudRawUsConflict.exitCode).toBe(1);
    expect(JSON.parse(cloudRawUsConflict.stderr).error.code).toBe("INVALID_PATH");

    // Out-of-bounds --unit hour over 90d promotes to day and exposes requestedUnit
    const promotedPv = await runCli(
      ["pageviews", "--site", SITE_A_ID, "--period", "90d", "--unit", "hour"],
      { env: cloudEuEnv },
    );
    expect(promotedPv.exitCode).toBe(0);
    const pvJson = JSON.parse(promotedPv.stdout);
    expect(pvJson.unit).toBe("day");
    expect(pvJson.requestedUnit).toBe("hour");

    // realtime reports UTC rather than labeling UTC buckets with UMAMI_TIMEZONE
    const rt = await runCli(["realtime", "--site", SITE_A_ID], { env: cloudEuEnv });
    expect(rt.exitCode).toBe(0);
    expect(JSON.parse(rt.stdout).timezone).toBe("UTC");
    expect(lastQueries[`/v1/eu/realtime/${SITE_A_ID}`]).toBe("");

    await expect(
      apiGet({ baseUrl: `${baseUrl}/`, apiKey: TEST_API_KEY, path: "/api/heartbeat" }),
    ).resolves.toEqual({ ok: true });
    await expect(
      apiGet({
        baseUrl: `${baseUrl}/v1/eu/`,
        apiKey: TEST_API_KEY,
        path: "/v1/%65%75/heartbeat",
      }),
    ).resolves.toEqual({ ok: true });

    expect([...seenMethods]).toEqual(["GET"]);
  });

  test("realtime defaults to UTC while forwarding and validating explicit --timezone and --param timezone", async () => {
    const env = authEnv();

    const rtHelp = await runCli(["realtime", "--help"]);
    expect(rtHelp.exitCode).toBe(0);
    expect(rtHelp.stdout).toContain("[--timezone <TZ>]");
    expect(rtHelp.stdout).toContain("UMAMI_TIMEZONE");
    expect(rtHelp.stdout).toContain("createdAt");

    const rtFlag = await runCli(
      ["realtime", "--site", SITE_A_ID, "--timezone", "Europe/Istanbul"],
      { env },
    );
    expect(rtFlag.exitCode).toBe(0);
    expect(JSON.parse(rtFlag.stdout).timezone).toBe("Europe/Istanbul");
    expect(lastQueries[`/api/realtime/${SITE_A_ID}`]).toBe("?timezone=Europe%2FIstanbul");

    const rtPadded = await runCli(
      ["realtime", "--site", SITE_A_ID, "--timezone", "  Europe/Istanbul  "],
      { env },
    );
    expect(rtPadded.exitCode).toBe(0);
    expect(JSON.parse(rtPadded.stdout).timezone).toBe("Europe/Istanbul");
    expect(lastQueries[`/api/realtime/${SITE_A_ID}`]).toBe("?timezone=Europe%2FIstanbul");

    const rtParam = await runCli(
      ["realtime", "--site", SITE_A_ID, "--param", "timezone=America/New_York"],
      { env },
    );
    expect(rtParam.exitCode).toBe(0);
    expect(JSON.parse(rtParam.stdout).timezone).toBe("America/New_York");
    expect(lastQueries[`/api/realtime/${SITE_A_ID}`]).toBe("?timezone=America%2FNew_York");

    const rtPrecedence = await runCli(
      [
        "realtime",
        "--site",
        SITE_A_ID,
        "--timezone",
        "Europe/Istanbul",
        "--param",
        "timezone=America/New_York",
      ],
      { env },
    );
    expect(rtPrecedence.exitCode).toBe(0);
    expect(JSON.parse(rtPrecedence.stdout).timezone).toBe("America/New_York");
    expect(lastQueries[`/api/realtime/${SITE_A_ID}`]).toBe("?timezone=America%2FNew_York");

    const rtDefaultIgnoresEnv = await runCli(["realtime", "--site", SITE_A_ID], {
      env: { ...env, UMAMI_TIMEZONE: "Europe/Istanbul" },
    });
    expect(rtDefaultIgnoresEnv.exitCode).toBe(0);
    expect(JSON.parse(rtDefaultIgnoresEnv.stdout).timezone).toBe("UTC");
    expect(lastQueries[`/api/realtime/${SITE_A_ID}`]).toBe("");

    for (const args of [
      ["realtime", "--site", SITE_A_ID, "--timezone", "Not/AZone"],
      ["realtime", "--site", SITE_A_ID, "--param", "timezone=Not/AZone"],
      ["realtime", "--site", SITE_A_ID, "--timezone", ""],
      ["realtime", "--site", SITE_A_ID, "--param", "timezone="],
    ]) {
      const badTz = await runCli(args, { env });
      expect(badTz.exitCode).toBe(1);
      expect(JSON.parse(badTz.stderr).error.code).toBe("INVALID_TIMEZONE");
    }

    expect([...seenMethods]).toEqual(["GET"]);
  });
});

describe("bundled CLI runtime portability", () => {
  test("skills/umami/bin/umami.mjs runs under Node, Bun, and direct executable invocation", async () => {
    const mode = statSync(BUNDLE_PATH).mode & 0o111;
    expect(mode).toBeGreaterThan(0);

    for (const cmd of [
      ["node", BUNDLE_PATH, "--version"],
      ["bun", BUNDLE_PATH, "--version"],
      [BUNDLE_PATH, "--version"],
    ]) {
      const proc = Bun.spawn(cmd, { stdout: "pipe", stderr: "pipe" });
      const [stdout, stderr, exitCode] = await Promise.all([
        new Response(proc.stdout).text(),
        new Response(proc.stderr).text(),
        proc.exited,
      ]);
      expect(exitCode, `${cmd.join(" ")} stderr: ${stderr}`).toBe(0);
      expect(stdout.trim()).toBe(`umami ${pkg.version}`);
    }
  });
});
