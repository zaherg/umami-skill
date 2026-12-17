# Self-Hosted Umami v3 Read-Only API Reference

This reference lists additional read-only `GET` endpoints available on self-hosted Umami v3 instances for use with `node bin/umami.mjs raw`.
Run `node bin/umami.mjs raw --help` before calling custom endpoints.

## Authentication and System Health

- Self-hosted Umami v3 API keys (prefixed with `umami_`) and bearer tokens are sent in `Authorization: Bearer <UMAMI_KEY>`.
- API keys are blocked by Umami from accessing `/api/auth`, `/api/me/password`, `/api/me/api-keys`, `/api/2fa`, `/api/users`, and `/api/admin`.
- System availability endpoint (no API key required):
  - `GET /api/heartbeat` returns `{ "ok": true }`.

## Common Query Parameters for `raw`

Passing `--period <PERIOD>` or `--start <VAL> --end <VAL>` (plus `--timezone <TZ>`) to `node bin/umami.mjs raw` automatically injects `startAt` (UTC ms), `endAt` (UTC ms), and `timezone`.
Passing `--site <SITE>` replaces `{websiteId}` in the path automatically.

Common filter parameters accepted via repeated `--param KEY=VALUE`:
`path`, `referrer`, `title`, `query`, `os`, `browser`, `device`, `country`, `region`, `city`, `tag`, `hostname`, `distinctId`, `language`, `event`, `utmSource`, `utmMedium`, `utmCampaign`, `utmContent`, `utmTerm`, `segment`, `cohort`, `eventType`, `excludeBounce`, `match`.

Umami v3 filter operator prefixes:
- Exact match (default): `--param country=US`
- Not equal: `--param path=neq./admin`
- Contains: `--param path=c./blog`
- Regex: `--param referrer=re.google|bing`

## Read-Only Endpoints Beyond Built-In Commands

### Website Analytics Reports

| Endpoint | Purpose | Required Query Params |
| --- | --- | --- |
| `GET /api/websites/{websiteId}/breakdown` | Totals grouped by dimensions | `startAt`, `endAt`, `fields` (e.g. `country,device`) |
| `GET /api/websites/{websiteId}/values` | Distinct values for a filter dimension | `type` (e.g. `country`, `path`), date range |
| `GET /api/websites/{websiteId}/retention` | Daily returning-visitor retention cohorts | `startAt`, `endAt` (optional `timezone`) |
| `GET /api/websites/{websiteId}/utm/metrics` | Pageviews grouped by a UTM parameter | `startAt`, `endAt`, `type` (`utm_source`, `utm_medium`, `utm_campaign`, `utm_term`, `utm_content`) |
| `GET /api/websites/{websiteId}/attribution` | Conversion attribution (first-click / last-click) | `startAt`, `endAt`, `model`, `type`, `step` |
| `GET /api/websites/{websiteId}/goals` | Saved goal definitions | none |
| `GET /api/websites/{websiteId}/goals/stats` | Goal conversion statistics | `startAt`, `endAt`, `type`, `value` |
| `GET /api/websites/{websiteId}/funnels` | Saved funnel definitions | none |
| `GET /api/websites/{websiteId}/funnels/stats` | Funnel step conversion stats | `startAt`, `endAt`, `window`, `steps` |
| `GET /api/websites/{websiteId}/journeys` | Multi-step user path journeys | `startAt`, `endAt`, `steps` |
| `GET /api/websites/{websiteId}/heatmaps` | Click and scroll heatmap data | `startAt`, `endAt` (optional `urlPath`, `mode`) |
| `GET /api/websites/{websiteId}/annotations` | Website timeline annotations | none |
| `GET /api/websites/{websiteId}/segments` | Saved segments and cohorts | `type` (`segment` or `cohort`) |
| `GET /api/websites/{websiteId}/performance/stats` | Web Vitals / browser performance stats | `startAt`, `endAt` |
| `GET /api/websites/{websiteId}/performance/metrics` | Performance metrics by dimension | `startAt`, `endAt`, `type` |
| `GET /api/websites/{websiteId}/performance/chart` | Performance time series | `startAt`, `endAt` (optional `unit`) |
| `GET /api/websites/{websiteId}/errors` | Tracked client error groups | `startAt`, `endAt` |
| `GET /api/websites/{websiteId}/revenue/stats` | Revenue summary totals | `currency` (plus date range) |
| `GET /api/websites/{websiteId}/revenue/chart` | Revenue time series | `currency` (plus date range, optional `unit`) |
| `GET /api/websites/{websiteId}/revenue/metrics` | Revenue grouped by dimension | `type`, `currency` (plus date range) |

### Event Properties and Session Detail

| Endpoint | Purpose | Key Query Params |
| --- | --- | --- |
| `GET /api/websites/{websiteId}/event-data/events` | Property counts per custom event | date range |
| `GET /api/websites/{websiteId}/event-data/fields` | Custom event property field names | date range |
| `GET /api/websites/{websiteId}/event-data/properties` | Event property usage summary | date range |
| `GET /api/websites/{websiteId}/event-data/stats` | Aggregate event property totals | date range |
| `GET /api/websites/{websiteId}/sessions/{sessionId}` | Single visitor session detail | none |
| `GET /api/websites/{websiteId}/sessions/{sessionId}/activity` | Chronological events for a session | date range |
| `GET /api/websites/{websiteId}/sessions/{sessionId}/properties` | Custom properties attached to a session | none |
| `GET /api/websites/{websiteId}/session-data/properties` | Session property usage summary | date range |
| `GET /api/websites/{websiteId}/session-data/values` | Values for a session property | `propertyName`, date range |

### Workspace Resources

| Endpoint | Purpose |
| --- | --- |
| `GET /api/teams` | Teams accessible to the account |
| `GET /api/boards` | Saved dashboards/boards |
| `GET /api/links` | Tracked short links |
| `GET /api/pixels` | Tracking pixels |

## Example `raw` Commands

```bash
node bin/umami.mjs raw /api/websites/{websiteId}/retention --site example.com --period 30d
node bin/umami.mjs raw /api/websites/{websiteId}/values --site example.com --period 30d --param type=country
node bin/umami.mjs raw /api/websites/{websiteId}/utm/metrics --site example.com --period 30d --param type=utm_source
node bin/umami.mjs raw /api/websites/{websiteId}/performance/stats --site example.com --period 7d
node bin/umami.mjs raw /api/websites/{websiteId}/goals --site example.com
node bin/umami.mjs raw /api/teams
```
