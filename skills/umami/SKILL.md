---
name: umami
description: >-
  Access and read analytics from any self-hosted Umami v3 instance using the bundled umami CLI.
  Use when asked about website traffic, pageviews, visitors, visits, bounce rate, visit duration,
  active users, realtime activity, top pages, referrers, countries, browsers, devices, UTM campaigns,
  custom events, visitor sessions, retention, or date-range reports on a self-hosted Umami server.
---

# Umami Self-Hosted Analytics

Query read-only analytics from any self-hosted Umami v3 instance via the bundled zero-dependency CLI at `bin/umami.mjs`.
This skill targets self-hosted Umami v3 (`/api/*`) and does not support Umami Cloud (`https://api.umami.is/v1`).

Paths in this file are relative to the directory containing this `SKILL.md`.
Resolve them to absolute paths when running from another working directory.

## Critical Usage Rule: CLI Only, Never Read Scripts

Do NOT inspect or read `bin/umami.mjs` or any source files when running this skill.
Interact strictly by executing the CLI for fast, low-token runs.
Discover commands, flags, filters, date formats, and JSON output schemas directly from CLI help:

```bash
node bin/umami.mjs --help
node bin/umami.mjs <command> --help
node bin/umami.mjs config <subcommand> --help
```

On macOS and Linux, `bin/umami.mjs` is also executable directly (`./bin/umami.mjs`).
If `node` is not on `PATH` and `bun` is available, run `bun bin/umami.mjs` instead.

## Workflow

### 1. Verify the CLI

```bash
node bin/umami.mjs --version
```

The bundle requires Node.js 20+ or Bun and needs no package installation.
Examples below use `node bin/umami.mjs` for cross-platform reliability across macOS, Linux, and Windows.
You may use `bun bin/umami.mjs`, `./bin/umami.mjs`, or `umami` if installed on `PATH`.

### 2. Check configuration and credentials

Before running analytics queries, check whether the instance URL and API key are configured:

```bash
node bin/umami.mjs config status
```

The CLI checks environment variables (`UMAMI_URL`, `UMAMI_KEY`, optional `UMAMI_TIMEZONE`) first, then `$HOME/.config/umami/config.json`.
`config status` always exits `0` and reports any corrupt config file in `fileError`.

If `configured` is `false` (or any command exits with status `2` and error code `CONFIG_MISSING`), stop and ask the user for:

1. The URL of their self-hosted Umami instance (root URL without trailing `/api`, for example `https://analytics.example.com`).
2. The API key for accessing the instance (created in Umami under Settings -> API keys; prefixed with `umami_` on self-hosted Umami v3).

Offer the user both storage choices:

- **Option 1: Save in `$HOME/.config/umami/config.json`** (saved with owner-only `0600` permissions and verified live before saving):
  Pipe the key via stdin so it does not appear in process arguments:
  ```bash
  printf '%s' '<API_KEY>' | node bin/umami.mjs config set --url '<URL>' --key-stdin
  ```
  If the user prefers not to paste their API key into chat, instruct them to run `node bin/umami.mjs config init` directly in their own terminal.
- **Option 2: Save as environment variables**:
  Ask the user to export `UMAMI_URL` and `UMAMI_KEY` in their shell profile (such as `~/.zshrc` or `~/.bashrc`), then confirm connectivity with `node bin/umami.mjs config test`.

#### Credential safety rules

- Never print, echo, copy, or store the raw API key in conversation replies or project files.
- Never pass the API key inside a URL or query string.
- Never issue write or mutating requests against Umami; the CLI is strictly read-only (`GET` only).

### 3. Run analytics queries

Run `node bin/umami.mjs <command> --help` for full options, supported `--type` values, filters, and output schemas.

| Command | Purpose |
| --- | --- |
| `config status\|init\|set\|test\|clear` | Inspect, configure, verify, or clear credentials |
| `heartbeat [--url URL]` | Check Umami server availability via `GET /api/heartbeat` (no key required) |
| `websites [--search TEXT] [--site SITE]` | List accessible websites and UUIDs |
| `summary [--site SITE] [--active-only]` | Cross-site or single-site KPIs, comparisons, totals, and active users |
| `stats --site SITE` | Pageviews, visitors, visits, bounces, totaltime, bounce rate, avg duration, and comparison |
| `active --site SITE` | Current active visitors in the last ~5 minutes |
| `realtime --site SITE` | Live realtime snapshot (events, countries, referrers, series) |
| `pageviews --site SITE [--unit UNIT]` | Pageviews and sessions time series |
| `metrics --site SITE --type TYPE [--expanded]` | Ranked breakdown by dimension (`path`, `referrer`, `country`, `browser`, `device`, `event`, UTM, etc.) |
| `events --site SITE [--series \| --stats]` | Recent events list, event counts over time, or event statistics |
| `sessions --site SITE [--stats \| --weekly]` | Visitor sessions list, session statistics, or weekday-by-hour heatmap |
| `daterange --site SITE` | Earliest and latest recorded event timestamps |
| `raw /api/... [--site SITE] [range options]` | Read-only `GET` escape hatch for any other `/api/...` endpoint |

Common commands:

```bash
node bin/umami.mjs heartbeat
node bin/umami.mjs websites
node bin/umami.mjs summary --period 7d
node bin/umami.mjs summary --active-only
node bin/umami.mjs stats --site example.com --period 30d --compare yoy
node bin/umami.mjs metrics --site example.com --type path --limit 10 --period 30d --expanded
node bin/umami.mjs pageviews --site example.com --period 30d --unit day
node bin/umami.mjs events --site example.com --stats --period 7d
node bin/umami.mjs sessions --site example.com --weekly --period 30d
node bin/umami.mjs raw /api/websites/{websiteId}/retention --site example.com --period 30d
```

For endpoints beyond the built-in commands (such as retention, breakdown, attribution, funnels, goals, heatmaps, journeys, performance, or revenue), consult [references/api.md](references/api.md) and call them through `node bin/umami.mjs raw`.

## Presenting Analytics Results

All CLI commands output compact JSON to stdout (pass `--pretty` for indentation) and structured JSON errors to stderr.
Translate the JSON into concise, readable answers and Markdown tables unless the user explicitly asks for raw JSON.

- Always state the website, resolved date range, and timezone used.
- Format `avgVisitDurationSeconds` as a human-readable duration (for example `1m 23s`) and `bounceRate` as a percentage.
- When `comparison` is present, show previous-period or year-over-year values alongside current figures.
- Note that `active` reflects visitors in the last few minutes, not a daily total.
- Note that `summary` cross-site `visitors` totals are sums across websites, not de-duplicated unique visitors across domains.
- If `summary` reports `failedCount` or `errors`, disclose which sites failed alongside the succeeding sites.
- If the CLI returns an error, report the exact error code and message without guessing numbers or retrying blindly.

## Exit Codes

| Code | Meaning |
| --- | --- |
| `0` | Success (compact JSON payload written to stdout). |
| `1` | CLI argument error, network error, unexpected response shape, or API error (JSON error written to stderr). |
| `2` | Missing/invalid configuration (`CONFIG_MISSING`, `INVALID_CONFIG_FILE`) or HTTP 401 `UNAUTHORIZED`. |
