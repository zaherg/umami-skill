# Umami Analytics Skill

Read-only AI agent skill and zero-dependency `umami` CLI for both self-hosted [Umami](https://github.com/umami-software/umami) v3 instances (`/api/*`) and [Umami Cloud](https://umami.is) (`https://api.umami.is/v1`, including `/v1/us` and `/v1/eu`).

The installable skill folder (`skills/umami`) ships only `SKILL.md`, `references/api.md`, and a single minified bundle (`bin/umami.mjs`, ~127 KB).
It has zero npm dependencies, requires no binary download or macOS notarization, and runs on Node.js 20+ or Bun across macOS, Linux, and Windows.

## Install

### Install as an agent skill

Install directly from GitHub with either the `skills` CLI or the Amp CLI:

```bash
npx --yes skills add zaherg/umami-skill
# or in Amp:
amp skill add zaherg/umami-skill/skills/umami
```

No extra installation step is needed.
The bundled `bin/umami.mjs` file is ready to run immediately with `node bin/umami.mjs` or `bun bin/umami.mjs` (and directly as `./bin/umami.mjs` on macOS and Linux).

### Build from source (for development)

Clone the repository and rebuild `skills/umami/bin/umami.mjs` with Bun (`1.4.5` or newer):

```bash
git clone https://github.com/zaherg/umami-skill.git && cd umami-skill
bun run build
bun run test
```

- `bun run build` compiles `src/cli.ts` into the minified zero-dependency bundle at `skills/umami/bin/umami.mjs`.
- `bun run test` rebuilds the bundle and runs the unit and CLI integration test suite.

## Configuration

The CLI resolves credentials in this order (highest precedence first):

1. Environment variables:
   - `UMAMI_URL`: Base URL of your self-hosted Umami instance (for example `https://analytics.example.com`) or Umami Cloud (`https://api.umami.is/v1`, `https://api.umami.is/v1/us`, or `https://api.umami.is/v1/eu`).
   - `UMAMI_KEY`: Umami API key (created in Umami under **Settings** > **API keys**, `umami_...` on self-hosted or `api_...` on Umami Cloud).
   - `UMAMI_TIMEZONE`: Optional default IANA timezone (defaults to the local system timezone).
2. JSON config file at `$HOME/.config/umami/config.json` (mode `0600`).

Interactive setup in a terminal:

```bash
node skills/umami/bin/umami.mjs config init
```

Non-interactive setup (passing the API key via stdin to avoid process-list exposure):

```bash
printf '%s' '<API_KEY>' | node skills/umami/bin/umami.mjs config set --url 'https://analytics.example.com' --key-stdin
```

Inspect configuration without printing secrets:

```bash
node skills/umami/bin/umami.mjs config status
node skills/umami/bin/umami.mjs config test
```

## CLI usage

Output is compact single-line JSON by default. Pass `--pretty` for indented JSON.
Run `node skills/umami/bin/umami.mjs --help` or `node skills/umami/bin/umami.mjs <command> --help` for full flags, filters, date range formats, and JSON output schemas.

```bash
node skills/umami/bin/umami.mjs heartbeat
node skills/umami/bin/umami.mjs websites
node skills/umami/bin/umami.mjs links
node skills/umami/bin/umami.mjs pixels
node skills/umami/bin/umami.mjs summary --period 7day
node skills/umami/bin/umami.mjs summary --active-only
node skills/umami/bin/umami.mjs stats --site example.com --period 30day --compare yoy
node skills/umami/bin/umami.mjs metrics --site example.com --type fullPath --limit 10 --period 30d --expanded
node skills/umami/bin/umami.mjs breakdown --site example.com --fields country,device --period 30d
node skills/umami/bin/umami.mjs retention --site example.com --period 30d
node skills/umami/bin/umami.mjs journeys --site example.com --steps 4 --start-step /pricing --period 30d
node skills/umami/bin/umami.mjs attribution --site example.com --type event --step signup --model first-click --period 30d
node skills/umami/bin/umami.mjs goals --site example.com --type event --value signup --period 30d
node skills/umami/bin/umami.mjs funnels --site example.com --step path:/ --step path:/pricing --step event:signup --period 30d
node skills/umami/bin/umami.mjs performance --site example.com --period 7d
node skills/umami/bin/umami.mjs errors --site example.com --status unresolved --period 7d
node skills/umami/bin/umami.mjs revenue --site example.com --currency USD --period 30d
node skills/umami/bin/umami.mjs event-data --site example.com --values --property plan --event signup --period 30d
node skills/umami/bin/umami.mjs pageviews --site example.com --period 30d --unit day
node skills/umami/bin/umami.mjs events --site example.com --stats --period 7d
node skills/umami/bin/umami.mjs sessions --site example.com --weekly --period 30d
node skills/umami/bin/umami.mjs raw /api/websites/{websiteId}/annotations --site example.com --period 90d
```
