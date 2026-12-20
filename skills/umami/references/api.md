# Umami v3 Read-Only API Reference (Self-Hosted & Cloud)

This reference covers base URLs, filter operators, custom property filter encoding, and read-only `GET` endpoints beyond the dedicated CLI subcommands for use with `node <skill-dir>/bin/umami.mjs raw`.

Run `node <skill-dir>/bin/umami.mjs raw --help` before calling custom endpoints.

## Table of Contents

- [Authentication, Base URLs, and Guardrails](#authentication-base-urls-and-guardrails)
- [Filter Parameters, Operators, and Property Filters](#filter-parameters-operators-and-property-filters)
- [Additional Website Analytics Endpoints (`raw`)](#additional-website-analytics-endpoints-raw)
- [Event Data Pivot and Session Data Series (`raw`)](#event-data-pivot-and-session-data-series-raw)
- [Replays, Exports, Shares, and Workspace Charts (`raw`)](#replays-exports-shares-and-workspace-charts-raw)
- [Example `raw` Commands](#example-raw-commands)

## Authentication, Base URLs, and Guardrails

- Both self-hosted Umami v3 API keys (`umami_...`, or session JWTs) and Umami Cloud API keys (`api_...`, Pro plan and above) authenticate via `Authorization: Bearer <UMAMI_KEY>`.
- Self-hosted requests target `<UMAMI_URL>/api/...`, and Umami Cloud requests target `https://api.umami.is/v1/...` (or regional `https://api.umami.is/v1/us/...` and `https://api.umami.is/v1/eu/...`). On Umami Cloud, `raw` accepts either `/api/...` or `/v1/...` paths and maps them automatically without double-prefixing.
- Umami Cloud enforces 50 API calls per 15 seconds per API key without rate-limit headers, and requires `UMAMI_KEY` on all `/v1/*` requests (returning HTTP 400 when omitted).
- Umami blocks API keys from `/api/auth`, `/api/me/password`, `/api/me/api-keys`, `/api/2fa`, `/api/users`, and `/api/admin`. The CLI enforces the same blocklist client-side across both `/api/*` and `/v1/*`.
- `GET /api/heartbeat` checks availability (`{ "ok": true }`).
- `GET /api/me` returns the authenticated user and auth type. The CLI redacts `token`, `authKey`, and team `accessCode` fields.

## Filter Parameters, Operators, and Property Filters

Passing `--period <PERIOD>` (including `all`) or `--start <VAL> --end <VAL>` (plus `--timezone <TZ>`) to `raw` injects `startAt` (UTC ms), `endAt` (UTC ms), and `timezone`. Passing `--site <SITE>` resolves websites, tracked links, or tracking pixels and replaces `{websiteId}` in `<PATH>`.

### Standard Filter Columns

Repeatable filter columns via `--param KEY=VALUE`:
`path`, `referrer`, `title`, `query`, `os`, `browser`, `device`, `country`, `region`, `city`, `tag`, `hostname`, `distinctId`, `language`, `event`, `eventType` (`1` is pageview, `2` is custom event, `3` is link, `4` is pixel, `5` is performance), `utmSource`, `utmMedium`, `utmCampaign`, `utmContent`, `utmTerm`.

Additional filter controls via `--param KEY=VALUE`:
`segment` (UUID), `cohort` (UUID), `excludeBounce` (`1`), `match` (`all` default, or `any`).

Repeating the same filter column across multiple `--param` flags automatically numbers duplicates (`path`, `path1`, `path2`) as Umami v3 requires.

### All 16 Umami v3 Filter Operators

Prefix the filter value with `<operator>.` (unprefixed values default to `eq`):

| Operator | Prefix | Example |
| --- | --- | --- |
| Equals (single or comma list) | default or `eq.` | `--param country=US` or `--param country=US,DE,GB` |
| Not equals (single or comma list) | `neq.` | `--param path=neq./admin` |
| Contains | `c.` | `--param path=c./blog` |
| Does not contain | `dnc.` | `--param path=dnc./draft` |
| Regex match | `re.` | `--param referrer=re.google\|bing` |
| Regex non-match | `nre.` | `--param path=nre.^/internal` |
| Value is set or not set | `s.` or `ns.` | `--param utmCampaign=s.1` or `--param tag=ns.1` |
| Boolean true or false | `t.` or `f.` | `--param handled=t.1` |
| Greater or less than | `gt.`, `lt.`, `gte.`, `lte.` | `--param amount=gte.100` |
| Date before or after | `bf.` or `af.` | `--param created=af.2026-01-01` |

### Custom Event and Session Property Filters

Analytics endpoints accept indexed universal property filters via `--param`:

- Event properties: `--param epf0=<dataType>.<operator>.<urlEncodedPropertyName>.<value>` (increment `epf1`, `epf2`, ...).
- Session properties: `--param spf0=<dataType>.<operator>.<urlEncodedPropertyName>.<value>` (increment `spf1`, `spf2`, ...).
- Pivot endpoints (`/event-data-pivot*`, `/session-data-pivot`, `/session-data/stats`): `--param pf_<propertyName>=<dataType>.<operator>.<value>`.
- `dataType` codes: `1` = string, `2` = number, `3` = boolean, `4` = date, `5` = array (encode dots in property names as `%2E`).

## Additional Website Analytics Endpoints (`raw`)

Prefer the dedicated CLI commands (`breakdown`, `retention`, `journeys`, `attribution`, `goals`, `funnels`, `performance`, `errors`, `revenue`, `event-data`, `session-data`, `links`, `pixels`, `teams`, `boards`) when available. Those commands validate enums and serialize JSON query arguments automatically. Use `raw` for the remaining routes below:

| Endpoint | Purpose | Query Params |
| --- | --- | --- |
| `GET /api/websites/{websiteId}/values` | Distinct values for a filter dimension | `type` (one of the 20 breakdown dimensions), required date range, optional `search` |
| `GET /api/websites/{websiteId}/utm/metrics` | Pageviews grouped by one UTM parameter | `startAt`, `endAt`, `type` (`utm_source`, `utm_medium`, `utm_campaign`, `utm_term`, `utm_content`), optional `timezone`, filters |
| `GET /api/websites/{websiteId}/heatmaps` | Click and scroll heatmap coordinate data | `startAt`, `endAt`, optional `urlPath`, `mode` (`click` or `scroll`), `timezone`, filters |
| `GET /api/websites/{websiteId}/annotations` | Timeline annotations for a website | optional date range, `search`, `page`, `pageSize` |
| `GET /api/websites/{websiteId}/annotations/{annotationId}` | Single timeline annotation detail | none |
| `GET /api/websites/{websiteId}/segments` | Saved segments or cohorts | `type` (`segment` or `cohort`), optional `search` |
| `GET /api/websites/{websiteId}/segments/{segmentId}` | Single saved segment or cohort definition | none |
| `GET /api/websites/{websiteId}/errors/{issueId}/events/{eventId}` | Single client error event payload and stack | none |

When calling `/breakdown` or `/funnels/stats` directly via `raw` instead of `umami breakdown` or `umami funnels`, pass JSON strings for `fields` and `steps` because Umami parses them with `JSON.parse()`. For example, pass `--param 'fields=["country","device"]'` and `--param 'steps=[{"type":"path","value":"/"},{"type":"event","value":"signup"}]'`.

## Event Data Pivot and Session Data Series (`raw`)

| Endpoint | Purpose | Key Query Params |
| --- | --- | --- |
| `GET /api/websites/{websiteId}/event-data-pivot` | Pivot table of custom event properties | `startAt`, `endAt`, `eventName`, optional `timezone`, `unit`, `page`, `pageSize`, `pf_*` |
| `GET /api/websites/{websiteId}/event-data-pivot/property-series` | Event property breakdown over time | `startAt`, `endAt`, `eventName`, `propertyName`, optional `unit`, `timezone`, `pf_*` |
| `GET /api/websites/{websiteId}/event-data-pivot/numeric-stats` | Total, average, median, min, and max for a numeric event property | `startAt`, `endAt`, `eventName`, `propertyName`, optional `pf_*` |
| `GET /api/websites/{websiteId}/event-data-pivot/numeric-series` | Time series for a numeric event property | `startAt`, `endAt`, `eventName`, `propertyName`, optional `metric` (`sum` default, `avg`, `count`), `unit`, `timezone`, `pf_*` |
| `GET /api/websites/{websiteId}/event-data-pivot/date-series` | Date distribution for a date event property | `startAt`, `endAt`, `eventName`, `propertyName`, optional `timezone`, `pf_*` |
| `GET /api/websites/{websiteId}/event-data-pivot/array-series` | Element counts for an array event property | `startAt`, `endAt`, `eventName`, `propertyName`, optional `unit`, `timezone`, `pf_*` |
| `GET /api/websites/{websiteId}/session-data-pivot` | Pivot table of custom session properties | `startAt`, `endAt`, `propertyName`, optional `timezone`, `unit`, `page`, `pageSize`, `pf_*` |
| `GET /api/websites/{websiteId}/session-data/property-series` | Session property breakdown over time | `startAt`, `endAt`, `propertyName`, optional `unit`, `timezone`, `pf_*` |
| `GET /api/websites/{websiteId}/session-data/numeric-stats` | Total, average, median, min, and max for a numeric session property | `startAt`, `endAt`, `propertyName`, optional `timezone`, `pf_*` |
| `GET /api/websites/{websiteId}/session-data/numeric-series` | Time series for a numeric session property | `startAt`, `endAt`, `propertyName`, optional `metric` (`sum` default, `avg`, `count`), `unit`, `timezone`, `pf_*` |
| `GET /api/websites/{websiteId}/session-data/date-series` | Distribution for a date session property | `startAt`, `endAt`, `propertyName`, optional `timezone`, `pf_*` |
| `GET /api/websites/{websiteId}/session-data/array-series` | Element counts for an array session property | `startAt`, `endAt`, `propertyName`, optional `unit`, `timezone`, `pf_*` |

## Replays, Exports, Shares, and Workspace Charts (`raw`)

| Endpoint | Purpose | Key Query Params |
| --- | --- | --- |
| `GET /api/websites/{websiteId}/recorder` | Website session replay and heatmap sampling config | none |
| `GET /api/websites/{websiteId}/replays` | Recorded session replays list | required date range, optional `minDuration`, `page`, `pageSize`, `search`, filters |
| `GET /api/websites/{websiteId}/replays/saved` | Saved session replays | optional `page`, `pageSize`, `search` |
| `GET /api/websites/{websiteId}/replays/{replayId}` | Replay event stream metadata and chunks | optional `until`, `chunkIndex`, `eventIndex` |
| `GET /api/websites/{websiteId}/sessions/{sessionId}/replays` | Replays associated with one visitor session | required date range, optional `page`, `pageSize`, `search` |
| `GET /api/websites/{websiteId}/export` | Base64-encoded ZIP of CSV metric exports (`{ "zip": "..." }`) | required date range, optional `page`, `pageSize`, `maxResults` |
| `GET /api/websites/{websiteId}/shares` | Public share links configured for a website | optional `page`, `pageSize` |
| `GET /api/links/{linkId}/shares` | Public share links configured for a short link | optional `page`, `pageSize` |
| `GET /api/pixels/{pixelId}/shares` | Public share links configured for a pixel | optional `page`, `pageSize` |
| `GET /api/boards/{boardId}/shares` | Public share links configured for a board | optional `page`, `pageSize` |
| `GET /api/share/{slug}` | Resolve public share metadata (`token` is redacted) | none |
| `GET /api/websites/charts` | Batch sparkline series for up to 20 websites | `ids` (comma-separated UUIDs), optional `startAt`, `endAt`, `period`, `timezone` |
| `GET /api/links/charts` | Batch sparkline series for up to 20 tracked links | `ids` (comma-separated UUIDs), optional `startAt`, `endAt`, `timezone` |
| `GET /api/pixels/charts` | Batch sparkline series for up to 20 tracking pixels | `ids` (comma-separated UUIDs), optional `startAt`, `endAt`, `timezone` |
| `GET /api/teams/{teamId}/websites` | Websites owned by a specific team | optional `search`, `page`, `pageSize` |
| `GET /api/teams/{teamId}/links` | Short links owned by a specific team | optional `search`, `page`, `pageSize` |
| `GET /api/teams/{teamId}/pixels` | Tracking pixels owned by a specific team | optional `search`, `page`, `pageSize` |
| `GET /api/teams/{teamId}/boards` | Boards owned by a specific team | optional `search`, `page`, `pageSize` |

## Example `raw` Commands

```bash
node <skill-dir>/bin/umami.mjs raw /api/websites/{websiteId}/values --site example.com --period 30d --param type=country
node <skill-dir>/bin/umami.mjs raw /api/websites/{websiteId}/annotations --site example.com --period 90d
node <skill-dir>/bin/umami.mjs raw /api/websites/{websiteId}/segments --site example.com --param type=segment
node <skill-dir>/bin/umami.mjs raw /api/websites/{websiteId}/heatmaps --site example.com --period 7d --param urlPath=/pricing --param mode=click
node <skill-dir>/bin/umami.mjs raw /api/websites/{websiteId}/replays --site example.com --period 7d --param minDuration=5000
node <skill-dir>/bin/umami.mjs raw /api/websites/{websiteId}/sessions/<SESSION_ID>/replays --site example.com --period 30d
node <skill-dir>/bin/umami.mjs raw /api/websites/{websiteId}/event-data-pivot/numeric-stats --site example.com --period 30d --param eventName=purchase --param propertyName=cartValue
```
