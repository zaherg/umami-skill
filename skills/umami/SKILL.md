---
name: umami
description: "Queries read-only analytics from self-hosted Umami v3 instances and Umami Cloud via the bundled umami CLI. Use when asked about website traffic, pageviews, visitors, visits, bounce rate, visit duration, active users, realtime activity, top pages, referrers, countries, browsers, devices, UTM campaigns, custom events and properties, visitor sessions, retention, multi-dimension breakdowns, funnels, goals, conversions, user journeys, attribution, Web Vitals performance, client JS errors, revenue, tracked short links, tracking pixels, boards, teams, or date-range reports."
---

# Umami Analytics (Self-Hosted & Cloud)

Query read-only analytics from any self-hosted Umami v3 instance (`/api/*`) or Umami Cloud (`https://api.umami.is/v1`, including `/v1/us` and `/v1/eu`) using the bundled zero-dependency CLI at `<skill-dir>/bin/umami.mjs`, where `<skill-dir>` is the directory containing this `SKILL.md`.

## Critical Rules and Gotchas

- Never inspect or read `<skill-dir>/bin/umami.mjs` or any source files; discover flags, valid dimension enums, filters, and JSON schemas via `node <skill-dir>/bin/umami.mjs <command> --help`.
- Substitute the absolute path to `<skill-dir>/bin/umami.mjs` in every command so calls succeed from any working directory. Require Node.js 20+ or Bun (`bun <skill-dir>/bin/umami.mjs` works when `node` is absent).
- Match Umami web dashboard numbers by passing calendar periods (`24hour`, `today`, `yesterday`, `7day`, `30day`, `90day`, `0week`, `0month`, `6month`, `12month`, `0year`); `24h`, `7d`, `30d`, and `90d` are rolling windows from `now`, and `all` queries the target's full recorded history. Every `--period` compiles locally to `startAt` and `endAt` (Unix ms) so all routes work identically across v3.0-v3.5+ and Umami Cloud.
- Check the returned `unit` (and `requestedUnit` when present) on time-series commands: Umami caps `minute` at 60 minutes, `hour` at 30 days, and `day` at 7 calendar months, promoting finer units on longer windows. `realtime` timestamps are always UTC.
- Distinguish metric counts on `metrics`: without `--expanded`, `y` counts views or events for page and event dimensions (`path`, `fullPath`, `entry`, `exit`, `referrer`, `domain`, `title`, `query`, `hostname`, `tag`, `event`, `utm*`) and unique visitors for visitor and channel dimensions (`country`, `region`, `city`, `browser`, `os`, `device`, `screen`, `language`, `distinctId`, `channel`). Pass `--expanded` when both pageviews and visitors are needed per row.
- Query click or impression analytics for tracked short links and pixels by listing them with `links` or `pixels` (which merge personal and team items) and passing the link or pixel UUID, slug, or name to `--site` on `stats`, `pageviews`, `metrics`, `events`, or `sessions`.
- Repeat `--param KEY=VALUE` for multi-condition filters; the CLI auto-numbers duplicate filter columns (`path`, `path1`, ...) and combines them with `--param match=all` (default) or `--param match=any`.
- Pace batch runs on Umami Cloud: Cloud enforces 50 API calls per 15 seconds per API key with no rate-limit headers.

## Workflow

### 1. Check configuration and credentials

Run `config status` before issuing analytics queries:

```bash
node <skill-dir>/bin/umami.mjs config status
```

The CLI checks environment variables (`UMAMI_URL`, `UMAMI_KEY`, optional `UMAMI_TIMEZONE`) first, then `$HOME/.config/umami/config.json`. `config status` always exits `0` and surfaces any corrupt config file in `fileError`.

When `configured` is `false` (or a command exits with status `2` and code `CONFIG_MISSING`), stop and ask the user for:

1. Their Umami URL: either their self-hosted root URL without trailing `/api` (such as `https://analytics.example.com`) or `https://api.umami.is/v1` for Umami Cloud (or regional `https://api.umami.is/v1/us` / `https://api.umami.is/v1/eu`; `https://api.umami.is` and `https://cloud.umami.is` normalize automatically to `https://api.umami.is/v1`).
2. Their Umami API key (created under Settings -> API keys; prefixed with `umami_` on self-hosted Umami v3 or `api_` on Umami Cloud). Offer two setup options:

1. Save to `$HOME/.config/umami/config.json` (mode `0600`, verified live before saving) by piping via stdin so the key never appears in process arguments:
   ```bash
   printf '%s' '<API_KEY>' | node <skill-dir>/bin/umami.mjs config set --url '<URL>' --key-stdin
   ```
   If the user prefers not to paste their key into chat, ask them to run `node <skill-dir>/bin/umami.mjs config init` in their own terminal.
2. Export `UMAMI_URL` and `UMAMI_KEY` in their shell environment, then verify with `node <skill-dir>/bin/umami.mjs config test`.

Never print, echo, or commit the raw API key, never pass it in a URL or query string, and never send mutating HTTP requests to Umami (`GET` only).

### 2. Run analytics queries

Run `node <skill-dir>/bin/umami.mjs <command> --help` when unsure of a command's flags or enum values.

| Command | Purpose |
| --- | --- |
| `config status\|init\|set\|test\|clear` | Inspect, configure, verify, or clear credentials |
| `heartbeat [--url URL]` | Check Umami availability via `GET /api/heartbeat` (no key required) |
| `websites [--search TEXT] [--site SITE]` | List accessible personal and team websites or inspect one site |
| `links [--search TEXT] [--id ID]` | List personal and team tracked short links or inspect one link |
| `pixels [--search TEXT] [--id ID]` | List personal and team tracking pixels or inspect one pixel |
| `teams [--id ID] [--members]` | List accessible teams or inspect a team and its members |
| `boards [--search TEXT] [--id ID \| --dashboard]` | List personal and team boards, inspect a board, or read the overview dashboard |
| `summary [--site SITE] [--active-only]` | Cross-site or single-site KPIs, comparisons, totals, and active visitors |
| `stats --site SITE [--compare prev\|yoy]` | Pageviews, visitors, visits, bounces, totaltime, bounce rate, avg duration, and comparison |
| `active --site SITE` | Active visitors in the last ~5 minutes |
| `realtime --site SITE` | Live 30-minute snapshot (events, countries, referrers, URLs, series) |
| `pageviews --site SITE [--unit UNIT] [--compare prev\|yoy]` | Pageviews and sessions time series |
| `metrics --site SITE --type TYPE [--expanded]` | Ranked top values across all 26 dimensions (`path`, `fullPath`, `referrer`, `country`, `channel`, UTM, etc.) |
| `breakdown --site SITE --fields DIM1,DIM2` | Multi-dimension traffic breakdown (auto-encodes JSON `fields`) |
| `retention --site SITE` | Daily returning-visitor cohort retention |
| `journeys --site SITE [--steps 2..7]` | Multi-step navigation and event flows (`--start-step`, `--end-step`) |
| `attribution --site SITE --type path\|event --step TARGET` | First-click or last-click conversion attribution (`--model`, `--currency`) |
| `goals --site SITE [--id ID \| --type T --value V]` | List saved goals, run saved goal reports (`--stats`, `--summary`, `--chart`, `--breakdown`), or query ad-hoc goals |
| `funnels --site SITE [--id ID \| --step path:/a --step event:b]` | List saved funnels, run saved funnel reports (`--stats`, `--chart`, `--times`, `--breakdown`), or run ad-hoc funnels |
| `performance --site SITE [--chart \| --type TYPE]` | Core Web Vitals (`lcp`, `inp`, `cls`, `fcp`, `ttfb`) stats, time series, or page/device breakdown |
| `errors --site SITE [--stats \| --values FIELD \| --issue ID]` | Client JS error issues, error stats, filter values, and issue occurrences (`--events`) |
| `revenue --site SITE --currency CODE [--chart \| --type TYPE \| --sessions]` | Revenue totals, time series, country/referrer/channel metrics, and revenue sessions |
| `events --site SITE [--series \| --stats]` | Recent events list, event counts over time, or event statistics |
| `event-data --site SITE [--stats \| --properties \| --fields \| --events \| --values]` | Custom event properties, field names, value distributions (`--property`), or single-event properties (`--id`) |
| `sessions --site SITE [--stats \| --weekly \| --id ID]` | Visitor sessions list, session stats, weekday-by-hour heatmap, or single-session detail/activity/properties |
| `session-data --site SITE [--properties \| --values \| --stats]` | Custom `umami.identify()` session properties, value distributions, and activity stats |
| `daterange --site SITE` | Earliest and latest recorded event timestamps |
| `raw /api/... [--site SITE] [range options]` | Read-only `GET` escape hatch for remaining `/api/...` routes |

Read [references/api.md](references/api.md) when you need advanced filter operators, custom event/session property filters (`epf0`, `spf0`), or endpoints accessed via `raw` (such as `values`, `heatmaps`, `annotations`, `segments`, `replays`, `event-data-pivot`, `session-data-pivot`, `export`, `shares`, or `charts`).

## Presenting Analytics Results

All commands emit compact JSON to stdout (`--pretty` for indentation) and structured JSON errors to stderr. Present results as concise prose and Markdown tables unless the user asks for raw JSON.

- State the target name/domain, resolved date range (`startIso` to `endIso`), and `timezone` used.
- Format `avgVisitDurationSeconds` as a human-readable duration (such as `1m 23s`) and `bounceRate` as a percentage.
- Show `comparison` figures (previous period or year-over-year) alongside current values when present.
- Note that `active` counts visitors in roughly the last 5 minutes rather than a daily total, and that cross-site `summary` visitor totals sum per-site visitors without deduplicating across domains.
- Disclose any `failedCount` and `errors` entries from `summary` alongside succeeding sites.
- Report the exact CLI error `code` and `message` on failure without inventing numbers.

## Exit Codes

- `0`: Success (JSON written to stdout).
- `1`: CLI argument error, network error, unexpected response shape, or API error (JSON written to stderr).
- `2`: Missing or invalid configuration (`CONFIG_MISSING`, `INVALID_CONFIG_FILE`) or HTTP 401 `UNAUTHORIZED`.
