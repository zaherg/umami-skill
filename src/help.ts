import pkg from "../package.json";
import { PERIODS, UNITS } from "./dates.ts";

export const CLI_VERSION: string = pkg.version;

// Exact 25 documented metric dimensions from https://docs.umami.is/docs/api-reference/get-website-metrics
export const METRIC_TYPES = [
  "path",
  "entry",
  "exit",
  "title",
  "query",
  "hostname",
  "referrer",
  "domain",
  "channel",
  "event",
  "tag",
  "browser",
  "os",
  "device",
  "screen",
  "language",
  "country",
  "region",
  "city",
  "distinctId",
  "utmSource",
  "utmMedium",
  "utmCampaign",
  "utmContent",
  "utmTerm",
] as const;

export const COMMON_FILTERS = [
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
  "utmSource",
  "utmMedium",
  "utmCampaign",
  "utmContent",
  "utmTerm",
  "segment",
  "cohort",
  "eventType",
  "excludeBounce",
  "match",
] as const;

export const ROOT_HELP = `umami v${CLI_VERSION} - Read-only CLI for self-hosted Umami v3 analytics

USAGE
  umami <command> [options]
  umami <command> --help
  umami help [command [subcommand]]

DESCRIPTION
  Queries a self-hosted Umami v3 instance using its REST API (/api/*) and prints
  compact JSON to stdout. Strictly read-only (HTTP GET only; never mutates websites,
  users, or tracking data). Does not support Umami Cloud (https://api.umami.is/v1).

FIRST-TIME SETUP & AUTHENTICATION
  Configuration resolves in this order (highest precedence first):
    1. Environment variables:
         UMAMI_URL       Base URL of the Umami instance (e.g. https://analytics.example.com)
         UMAMI_KEY       API key from Umami (Settings -> API keys; e.g. umami_...)
         UMAMI_TIMEZONE  Optional default IANA timezone (default: local system timezone)
    2. JSON config file at $HOME/.config/umami/config.json (mode 0600).
       Override directory or file path with UMAMI_CONFIG_PATH.

  To inspect current setup without exposing secrets:
    umami config status

  If unconfigured (exit code 2, code "CONFIG_MISSING"), ask the user for:
    1. Their self-hosted Umami instance URL
    2. Their Umami API key
  Then choose one of two options:
    Option A (save to $HOME/.config/umami/config.json with 0600 permissions):
      printf '%s' '<API_KEY>' | umami config set --url '<URL>' --key-stdin
      (or let the user run "umami config init" interactively in their terminal)
    Option B (environment variables):
      export UMAMI_URL='<URL>'
      export UMAMI_KEY='<API_KEY>'

COMMANDS
  config       Inspect, save, interactively configure, test, or clear credentials
  heartbeat    Check instance availability via GET /api/heartbeat (no key needed)
  websites     List accessible websites (auto-paginated) or inspect one site
  summary      Cross-site (or single-site) KPIs, comparisons, totals, and active users
  stats        Aggregate KPIs for one website (pageviews, visitors, bounce rate, etc.)
  active       Current active visitors (last ~5 minutes) for one website
  realtime     Live realtime activity snapshot (events, countries, referrers, series)
  pageviews    Pageviews and sessions time series over a date range
  metrics      Ranked breakdown for a dimension (path, referrer, country, browser, etc.)
  events       List recent events, event time series (--series), or event stats (--stats)
  sessions     List visitor sessions, session stats (--stats), or weekly heatmap (--weekly)
  daterange    Earliest and latest recorded timestamps for a website
  raw          Read-only GET escape hatch for any other /api/... endpoint
  help         Show root or command-specific help

GLOBAL OPTIONS
  -h, --help          Show help for the root CLI or a specific command
  -v, --version       Print CLI version
  --pretty            Pretty-print JSON output (default is compact single-line JSON)
  --timeout <MS>      HTTP request timeout in milliseconds (default: 30000)

SITE RESOLUTION (--site)
  Commands that take --site accept an exact match on any of:
    - Website UUID        (direct GET /api/websites/{id}; fastest)
    - Domain              (case-insensitive, ignores leading http(s):// and www.)
    - Exact website name  (case-insensitive)
  Run "umami websites" first if you need to see available sites.

DATE RANGES & TIMEZONES
  Default range: --period 7d.
  Provide EITHER --period OR both --start and --end (never both together).
  Relative periods (--period):
    Rolling:   24h, 7d, 30d, 90d
    Calendar:  today, yesterday, 0day, 24hour, 0week, 7day, 0month, 30day, 90day,
               0year, 6m, 6month, 12m, 12month, 1y
    (Calendar periods match the Umami dashboard's startOf/endOf day/hour/month bounds.)
  Explicit dates (--start / --end):
    - YYYY-MM-DD             Start uses 00:00:00.000, end uses 23:59:59.999 in --timezone
    - YYYY-MM-DDTHH:mm[:ss]  Interpreted in --timezone
    - ISO 8601 with offset   e.g. 2026-12-01T00:00:00Z
    - Unix timestamp         10-digit seconds or 13-digit milliseconds
  Timezone (--timezone):
    Any IANA timezone (e.g. UTC, America/New_York, Europe/Istanbul).
    Defaults to UMAMI_TIMEZONE, saved config timezone, or local system timezone.

FILTERING (--param KEY=VALUE)
  Analytics commands accept repeatable --param KEY=VALUE filters.
  Common filter keys:
    ${COMMON_FILTERS.join(", ")}
  Operator prefixes supported by Umami v3:
    exact match (default)   --param country=US
    not equal (neq.)        --param path=neq./admin
    contains (c.)           --param path=c./blog
    regex (re.)             --param referrer=re.google|bing

OUTPUT & EXIT CODES
  - Success: compact JSON written to stdout (use --pretty for indentation), exit code 0.
  - Errors:  structured JSON written to stderr:
      {"error":{"code":"...","message":"...","details":{...}}}
  - Exit codes:
      0  Success
      1  CLI argument error, network error, or API error
      2  Missing/invalid configuration or HTTP 401 Unauthorized

QUICK EXAMPLES
  umami config status
  umami heartbeat
  umami websites
  umami summary --period 7d
  umami summary --active-only
  umami stats --site example.com --period 30d --compare yoy
  umami metrics --site example.com --type path --limit 10 --period 30d --expanded
  umami pageviews --site example.com --period 30d --unit day
  umami events --site example.com --stats --period 7d
  umami sessions --site example.com --weekly --period 30d
  umami raw /api/websites/{websiteId}/retention --site example.com --period 30d

Run "umami <command> --help" for complete flags, response shapes, and examples.
`;

export const COMMAND_HELP: Record<string, string> = {
  config: `USAGE
  umami config <subcommand> [options]

DESCRIPTION
  Manage self-hosted Umami credentials stored in $HOME/.config/umami/config.json
  (mode 0600) or inspect effective configuration resolved from environment variables
  (UMAMI_URL, UMAMI_KEY) and disk.

SUBCOMMANDS
  status   Show whether URL and key are configured, their sources (env|file|missing),
           config file path, and any fileError. Never outputs the raw API key.
  init     Interactively prompt in a TTY for instance URL, API key (masked), and
           optional timezone; verifies connectivity before saving.
  set      Save URL, API key, and/or timezone non-interactively to config.json.
           Verifies connectivity against the instance unless --skip-verify is passed.
  test     Check server heartbeat (GET /api/heartbeat) and API key auth
           (GET /api/websites?pageSize=1), reporting latency and site count.
  clear    Remove $HOME/.config/umami/config.json.

EXAMPLES
  umami config status
  umami config init
  printf '%s' "$MY_KEY" | umami config set --url https://analytics.example.com --key-stdin
  umami config set --timezone UTC --skip-verify
  umami config test
  umami config clear

Run "umami config <subcommand> --help" for detailed options.
`,

  "config status": `USAGE
  umami config status [--pretty]

DESCRIPTION
  Inspect effective configuration without contacting the server and without printing
  any secret material. Always exits 0, reporting any corrupt config file in fileError.

OUTPUT SCHEMA
  {
    "configured": boolean,
    "url": string | null,
    "urlSource": "env" | "file" | "missing",
    "keyConfigured": boolean,
    "keySource": "env" | "file" | "missing",
    "timezone": string,
    "timezoneSource": "env" | "file" | "system",
    "configRoot": string,
    "configFile": string,
    "fileExists": boolean,
    "fileError": string | null
  }
`,

  "config init": `USAGE
  umami config init [--skip-verify] [--timeout <MS>] [--pretty]

DESCRIPTION
  Interactive terminal setup wizard. Prompts for:
    1. Umami instance URL (e.g. https://analytics.example.com)
    2. Umami API key (masked input; created under Settings -> API keys)
    3. Optional default IANA timezone

  Verifies reachability and authentication before writing $HOME/.config/umami/config.json
  with owner-only permissions (0700 directory, 0600 file). Requires an interactive TTY.
  For non-interactive agent execution, use "umami config set --url <URL> --key-stdin".

OPTIONS
  --skip-verify     Save without verifying against the Umami server
  --timeout <MS>    Verification timeout in milliseconds (default: 30000)
  --pretty          Pretty-print JSON output
`,

  "config set": `USAGE
  umami config set [--url <URL>] [--key-stdin | --key <KEY>] [--timezone <TZ>] [--skip-verify] [--timeout <MS>] [--pretty]

DESCRIPTION
  Save one or more settings into $HOME/.config/umami/config.json (0600 permissions),
  merging with any already-saved values. Verifies the resulting URL and key against
  GET /api/heartbeat and GET /api/websites?pageSize=1 before saving unless --skip-verify
  is specified.

OPTIONS
  --url <URL>       Base URL of the Umami instance (without trailing /api)
  --key-stdin       Read UMAMI_KEY from stdin (RECOMMENDED; times out after 5s if stdin stays open)
  --key <KEY>       Pass UMAMI_KEY directly as an argument (avoid on shared systems)
  --timezone <TZ>   Save a default IANA timezone (e.g. UTC, Europe/Istanbul)
  --skip-verify     Skip live server verification before saving
  --timeout <MS>    Verification timeout in milliseconds (default: 30000)
  --pretty          Pretty-print JSON output

EXAMPLES
  printf '%s' '<API_KEY>' | umami config set --url https://analytics.example.com --key-stdin
  umami config set --timezone America/New_York --skip-verify
`,

  "config test": `USAGE
  umami config test [--timeout <MS>] [--pretty]

DESCRIPTION
  Verify live connectivity and authentication using the resolved UMAMI_URL and UMAMI_KEY.
  Calls GET /api/heartbeat (availability) and GET /api/websites?pageSize=1 (auth check).

OUTPUT SCHEMA
  {
    "ok": true,
    "url": string,
    "heartbeat": { "ok": boolean, "latencyMs": number },
    "auth": { "ok": true, "accessibleWebsites": number, "latencyMs": number }
  }
`,

  "config clear": `USAGE
  umami config clear [--pretty]

DESCRIPTION
  Delete $HOME/.config/umami/config.json. Does not modify shell environment variables
  (UMAMI_URL, UMAMI_KEY).
`,

  heartbeat: `USAGE
  umami heartbeat [--url <URL>] [--timeout <MS>] [--pretty]

DESCRIPTION
  Ping the Umami availability endpoint (GET /api/heartbeat) to confirm the instance is
  reachable and responding. Does not require an API key.

OPTIONS
  --url <URL>       Override UMAMI_URL for this check
  --timeout <MS>    HTTP timeout in milliseconds (default: 30000)
  --pretty          Pretty-print JSON output

OUTPUT SCHEMA
  {
    "ok": boolean,
    "url": string,
    "latencyMs": number,
    "response": { "ok": true }
  }

EXAMPLES
  umami heartbeat
  umami heartbeat --url https://analytics.example.com
`,

  websites: `USAGE
  umami websites [--search <TEXT>] [--site <SITE>] [--no-teams] [--timeout <MS>] [--pretty]

DESCRIPTION
  List all websites accessible to the configured API key via GET /api/websites
  (automatically paginating all pages), or return a single resolved website if --site
  is supplied.

OPTIONS
  --search <TEXT>   Filter websites by name or domain substring
  --site <SITE>     Return a single website matching UUID, exact domain, or exact name
  --no-teams        Exclude team-owned websites (team websites are included by default)
  --timeout <MS>    HTTP timeout in milliseconds (default: 30000)
  --pretty          Pretty-print JSON output

OUTPUT SCHEMA
  Without --site:
    { "count": number, "websites": [{ "id", "name", "domain", "shareId", "teamId", "createdAt" }] }
  With --site:
    { "website": { "id", "name", "domain", ... } }

EXAMPLES
  umami websites
  umami websites --search blog
  umami websites --site example.com
`,

  summary: `USAGE
  umami summary [--site <SITE>] [--active-only] [--period <PERIOD> | --start <VAL> --end <VAL>]
                [--timezone <TZ>] [--compare prev|yoy] [--param KEY=VALUE]... [--timeout <MS>] [--pretty]

DESCRIPTION
  Fetch an executive traffic summary for all accessible websites (or one --site).
  Combines GET /api/websites/:id/stats (with comparison) and GET /api/websites/:id/active,
  computes bounceRate (%) and avgVisitDurationSeconds for every site, and aggregates
  totals across succeeding sites.

  In multi-site mode, if individual sites fail (for example HTTP 403), succeeding sites
  and totals are still returned alongside failedCount and an errors array. Cross-site
  visitor totals are sums of per-site visitors (not de-duplicated across domains).

OPTIONS
  --site <SITE>        Limit summary to one website (UUID, exact domain, or exact name)
  --active-only        Skip stats calls and only return current active visitors per site
  --period <PERIOD>    Relative period (${PERIODS.join(", ")}; default: 7d)
  --start <VAL>        Range start (YYYY-MM-DD, ISO 8601, 10/13-digit Unix). Requires --end.
  --end <VAL>          Range end (YYYY-MM-DD, ISO 8601, 10/13-digit Unix). Requires --start.
  --timezone <TZ>      IANA timezone (default: UMAMI_TIMEZONE / config / system)
  --compare <MODE>     Comparison period: prev (default) or yoy (year over year)
  --param KEY=VALUE    Repeatable Umami filter (e.g. --param country=US --param device=mobile)
  --timeout <MS>       HTTP timeout in milliseconds (default: 30000)
  --pretty             Pretty-print JSON output

EXAMPLES
  umami summary
  umami summary --period 30d --compare yoy
  umami summary --site example.com --period 24h
  umami summary --active-only
  umami summary --start 2026-12-01 --end 2026-12-15 --timezone UTC
`,

  stats: `USAGE
  umami stats --site <SITE> [--period <PERIOD> | --start <VAL> --end <VAL>]
              [--timezone <TZ>] [--compare prev|yoy] [--param KEY=VALUE]... [--timeout <MS>] [--pretty]

DESCRIPTION
  Fetch aggregate statistics for one website via GET /api/websites/:websiteId/stats
  and add derived bounceRate (%) and avgVisitDurationSeconds.

OPTIONS
  --site <SITE>        REQUIRED. Website UUID, exact domain, or exact name
  --period <PERIOD>    Relative period (default: 7d)
  --start <VAL>        Explicit range start (must pair with --end)
  --end <VAL>          Explicit range end (must pair with --start)
  --timezone <TZ>      IANA timezone
  --compare <MODE>     Comparison period: prev (default) or yoy
  --param KEY=VALUE    Repeatable Umami filter (country, path, referrer, browser, utmSource, etc.)
  --timeout <MS>       HTTP timeout in milliseconds (default: 30000)
  --pretty             Pretty-print JSON output

OUTPUT SCHEMA
  {
    "site": { "id", "name", "domain" },
    "range": { "startAt", "endAt", "startIso", "endIso", "timezone", "period?" },
    "compare": "prev" | "yoy",
    "stats": {
      "pageviews": number,
      "visitors": number,
      "visits": number,
      "bounces": number,
      "totaltime": number,
      "bounceRate": number,
      "avgVisitDurationSeconds": number,
      "comparison": { ... }
    }
  }

EXAMPLES
  umami stats --site example.com --period 24h
  umami stats --site example.com --period 30d --param country=US --param device=mobile
  umami stats --site example.com --start 2026-11-01 --end 2026-11-30 --compare yoy
`,

  active: `USAGE
  umami active --site <SITE> [--timeout <MS>] [--pretty]

DESCRIPTION
  Return the number of currently active visitors (last ~5 minutes) for a single website
  via GET /api/websites/:websiteId/active.

OPTIONS
  --site <SITE>     REQUIRED. Website UUID, exact domain, or exact name
  --timeout <MS>    HTTP timeout in milliseconds (default: 30000)
  --pretty          Pretty-print JSON output

OUTPUT SCHEMA
  { "site": { "id", "name", "domain" }, "visitors": number }

EXAMPLES
  umami active --site example.com
`,

  realtime: `USAGE
  umami realtime --site <SITE> [--timezone <TZ>] [--param KEY=VALUE]... [--timeout <MS>] [--pretty]

DESCRIPTION
  Return the live realtime snapshot via GET /api/realtime/:websiteId, including recent
  events, active countries, referrers, URLs, totals, and short-term series (last 30 minutes).

OPTIONS
  --site <SITE>        REQUIRED. Website UUID, exact domain, or exact name
  --timezone <TZ>      IANA timezone
  --param KEY=VALUE    Repeatable Umami filter
  --timeout <MS>       HTTP timeout in milliseconds (default: 30000)
  --pretty             Pretty-print JSON output

EXAMPLES
  umami realtime --site example.com
  umami realtime --site example.com --timezone Europe/Istanbul
`,

  pageviews: `USAGE
  umami pageviews --site <SITE> [--unit <UNIT>] [--period <PERIOD> | --start <VAL> --end <VAL>]
                  [--timezone <TZ>] [--compare prev|yoy] [--param KEY=VALUE]... [--timeout <MS>] [--pretty]

DESCRIPTION
  Return pageviews and sessions as time-bucketed series via GET /api/websites/:websiteId/pageviews.
  If --unit is omitted, an appropriate granularity is automatically selected from the range length.

OPTIONS
  --site <SITE>        REQUIRED. Website UUID, exact domain, or exact name
  --unit <UNIT>        Bucket size: ${UNITS.join(", ")} (auto-selected if omitted)
  --period <PERIOD>    Relative period (default: 7d)
  --start <VAL>        Explicit range start (must pair with --end)
  --end <VAL>          Explicit range end (must pair with --start)
  --timezone <TZ>      IANA timezone
  --compare <MODE>     Include comparison series: prev or yoy
  --param KEY=VALUE    Repeatable Umami filter
  --timeout <MS>       HTTP timeout in milliseconds (default: 30000)
  --pretty             Pretty-print JSON output

EXAMPLES
  umami pageviews --site example.com --period 7d --unit day
  umami pageviews --site example.com --period 24h --unit hour --timezone UTC
  umami pageviews --site example.com --period 30d --compare prev --param path=/pricing
`,

  metrics: `USAGE
  umami metrics --site <SITE> --type <TYPE> [--expanded] [--limit <N>] [--offset <N>]
                [--search <TEXT>] [--period <PERIOD> | --start <VAL> --end <VAL>]
                [--timezone <TZ>] [--param KEY=VALUE]... [--timeout <MS>] [--pretty]

DESCRIPTION
  Return ranked top values for a single analytics dimension via GET /api/websites/:websiteId/metrics
  (or GET /api/websites/:websiteId/metrics/expanded with --expanded).

VALID --type VALUES (25 documented Umami v3 dimensions)
  Page & navigation:  path, entry, exit, title, query, hostname
  Acquisition:        referrer, domain, channel, utmSource, utmMedium, utmCampaign, utmContent, utmTerm
  Events & tags:      event, tag
  Visitor & tech:     country, region, city, browser, os, device, screen, language, distinctId

OPTIONS
  --site <SITE>        REQUIRED. Website UUID, exact domain, or exact name
  --type <TYPE>        REQUIRED. Dimension from the list above
  --expanded           Call /metrics/expanded for full per-row metrics (pageviews, visitors,
                       visits, bounces, totaltime, bounceRate, avgVisitDurationSeconds)
  --limit <N>          Max rows to return (integer >= 1)
  --offset <N>         Row offset for pagination (integer >= 0)
  --search <TEXT>      Filter dimension values containing TEXT
  --period <PERIOD>    Relative period (default: 7d)
  --start <VAL>        Explicit range start (must pair with --end)
  --end <VAL>          Explicit range end (must pair with --start)
  --timezone <TZ>      IANA timezone
  --param KEY=VALUE    Repeatable Umami filter
  --timeout <MS>       HTTP timeout in milliseconds (default: 30000)
  --pretty             Pretty-print JSON output

EXAMPLES
  umami metrics --site example.com --type path --limit 10 --period 30d
  umami metrics --site example.com --type referrer --expanded --limit 15 --period 30d
  umami metrics --site example.com --type country --period 7d --param path=c./blog
  umami metrics --site example.com --type utmCampaign --period 30d
`,

  events: `USAGE
  umami events --site <SITE> [--series | --stats] [--unit <UNIT>] [--limit <N>] [--page <N>]
               [--search <TEXT>] [--period <PERIOD> | --start <VAL> --end <VAL>]
               [--timezone <TZ>] [--param KEY=VALUE]... [--timeout <MS>] [--pretty]

DESCRIPTION
  Inspect pageview and custom events for a website:
    Default:   List recent events newest-first (GET /api/websites/:websiteId/events)
    --series:  Custom event counts over time (GET /api/websites/:websiteId/events/series)
    --stats:   Aggregate custom event totals (GET /api/websites/:websiteId/events/stats)

OPTIONS
  --site <SITE>        REQUIRED. Website UUID, exact domain, or exact name
  --series             Fetch time series of custom events (cannot combine with --stats)
  --stats              Fetch aggregate custom event statistics (cannot combine with --series)
  --unit <UNIT>        Time bucket for --series: ${UNITS.join(", ")} (auto-selected if omitted)
  --limit <N>          Page size (default list: 20) or max series items
  --page <N>           Page number for list mode (default: 1)
  --search <TEXT>      Search filter in list mode
  --period <PERIOD>    Relative period (default: 7d)
  --start <VAL>        Explicit range start (must pair with --end)
  --end <VAL>          Explicit range end (must pair with --start)
  --timezone <TZ>      IANA timezone
  --param KEY=VALUE    Repeatable Umami filter (e.g. --param eventType=2 for custom events only)
  --timeout <MS>       HTTP timeout in milliseconds (default: 30000)
  --pretty             Pretty-print JSON output

EXAMPLES
  umami events --site example.com --period 24h --limit 25
  umami events --site example.com --series --period 30d --unit day
  umami events --site example.com --stats --period 30d
`,

  sessions: `USAGE
  umami sessions --site <SITE> [--stats | --weekly] [--limit <N>] [--page <N>]
                 [--search <TEXT>] [--period <PERIOD> | --start <VAL> --end <VAL>]
                 [--timezone <TZ>] [--param KEY=VALUE]... [--timeout <MS>] [--pretty]

DESCRIPTION
  Inspect visitor sessions for a website:
    Default:   List sessions newest-first (GET /api/websites/:websiteId/sessions)
    --stats:   Aggregate session statistics (GET /api/websites/:websiteId/sessions/stats)
    --weekly:  Weekday-by-hour traffic distribution (GET /api/websites/:websiteId/sessions/weekly)

OPTIONS
  --site <SITE>        REQUIRED. Website UUID, exact domain, or exact name
  --stats              Fetch session summary stats (cannot combine with --weekly)
  --weekly             Fetch weekday x hour traffic matrix (cannot combine with --stats)
  --limit <N>          Page size for list mode (default: 20)
  --page <N>           Page number for list mode (default: 1)
  --search <TEXT>      Search filter in list mode
  --period <PERIOD>    Relative period (default: 7d)
  --start <VAL>        Explicit range start (must pair with --end)
  --end <VAL>          Explicit range end (must pair with --start)
  --timezone <TZ>      IANA timezone (used for --weekly bucketing and date parsing)
  --param KEY=VALUE    Repeatable Umami filter
  --timeout <MS>       HTTP timeout in milliseconds (default: 30000)
  --pretty             Pretty-print JSON output

EXAMPLES
  umami sessions --site example.com --period 24h --limit 20
  umami sessions --site example.com --stats --period 30d
  umami sessions --site example.com --weekly --period 30d --timezone Europe/Istanbul
`,

  daterange: `USAGE
  umami daterange --site <SITE> [--timeout <MS>] [--pretty]

DESCRIPTION
  Return the earliest and latest recorded analytics timestamps for a website via
  GET /api/websites/:websiteId/daterange. Useful before running historical queries.

OPTIONS
  --site <SITE>     REQUIRED. Website UUID, exact domain, or exact name
  --timeout <MS>    HTTP timeout in milliseconds (default: 30000)
  --pretty          Pretty-print JSON output

EXAMPLES
  umami daterange --site example.com
`,

  raw: `USAGE
  umami raw <PATH> [--site <SITE>] [--period <PERIOD> | --start <VAL> --end <VAL>]
            [--timezone <TZ>] [--param KEY=VALUE]... [--timeout <MS>] [--pretty]

DESCRIPTION
  Strictly read-only GET escape hatch for any Umami /api/... endpoint not covered by a
  dedicated command (such as retention, breakdown, attribution, goals, funnels, journeys,
  heatmaps, annotations, segments, utm/metrics, performance/stats, errors, revenue/stats,
  values, event-data, session-data, links, pixels, boards, or teams).

  Convenience features:
    - If <PATH> contains "{websiteId}" and --site <SITE> is passed, the site is resolved
      and "{websiteId}" is automatically replaced with the website UUID.
    - If --period or --start/--end is passed, startAt, endAt, and timezone query parameters
      are automatically computed and added (explicit --param overrides them if needed).

  Security guardrails:
    - Only HTTP GET is ever issued.
    - <PATH> must start with "/api/", contain no query/fragment/traversal ("..").
    - Account/auth/admin routes (/api/auth, /api/me/password, /api/me/api-keys, /api/2fa,
      /api/users, /api/admin) are blocked, and any leaked secret token is redacted.

OPTIONS
  <PATH>               REQUIRED positional. API path starting with /api/
  --site <SITE>        Optional website to substitute into {websiteId} in <PATH>
  --period <PERIOD>    Optional relative period (computes startAt, endAt, timezone)
  --start <VAL>        Optional explicit range start (requires --end)
  --end <VAL>          Optional explicit range end (requires --start)
  --timezone <TZ>      Optional IANA timezone
  --param KEY=VALUE    Repeatable query parameter
  --timeout <MS>       HTTP timeout in milliseconds (default: 30000)
  --pretty             Pretty-print JSON output

EXAMPLES
  umami raw /api/websites/{websiteId}/retention --site example.com --period 30d
  umami raw /api/websites/{websiteId}/values --site example.com --period 30d --param type=country
  umami raw /api/websites/{websiteId}/utm/metrics --site example.com --period 30d --param type=utm_source
  umami raw /api/websites/{websiteId}/goals --site example.com
  umami raw /api/websites/{websiteId}/funnels --site example.com
  umami raw /api/websites/{websiteId}/annotations --site example.com
  umami raw /api/websites/{websiteId}/performance/stats --site example.com --period 7d
`,

  help: `USAGE
  umami help [command [subcommand]]

DESCRIPTION
  Print extensive usage documentation for the CLI or a specific command.

EXAMPLES
  umami help
  umami help metrics
  umami help config set
`,
};
