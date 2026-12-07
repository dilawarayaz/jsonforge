# JSONForge — JSON Formatter, Validator & Diff Tool

Format, validate, explore and compare JSON — with exact error line + column, syntax highlighting, a collapsible tree view, and a proper diff that shows what actually changed. Free, no sign-up, 100% client-side.

**Live demo:** https://jsonforge-dilawars-projects-825d5766.vercel.app/

## What it does

- **Format / beautify** — pretty-print any JSON with 2, 4 or 1-space indentation, with syntax highlighting (keys, strings, numbers, booleans, null each get their own colour).
- **Validate with exact error location** — invalid JSON reports the precise line (and the offending line of text), plus plain-English hints about the usual culprits: trailing commas, single quotes, unquoted keys, missing commas.
- **Minify** — strip all whitespace down to the smallest valid JSON in one click.
- **Sort keys A–Z** — recursively sort every object's keys, so diffs and configs stay tidy.
- **Tree explorer** — browse any JSON as a collapsible tree (objects and arrays expand/collapse, nested paths shown).
- **JSON diff** — paste two versions of the same JSON and see every added, removed and changed value with old → new values, filterable by change type. Perfect for comparing API responses or config edits.
- **Stats at a glance** — size, line count, total keys, max nesting depth, object/array counts.
- **Copy & download** — copy the formatted output or download it as `formatted.json`.
- **Sample JSONs** — one-click API response, app config, and a deliberately broken JSON to see the error pinpointing in action.
- **Private by design** — everything runs in the browser; your JSON is never uploaded. Your last input is remembered in localStorage.

## How developers use it

- **Debug API responses** — paste a response, format it, and read it in seconds instead of squinting at one long line.
- **Fix broken JSON fast** — the error line points straight at the problem instead of a vague "Unexpected token".
- **Spot config drift** — diff staging vs production config and see exactly which keys changed.
- **Review payloads** — the tree view makes deeply nested payloads easy to navigate.

## Tech stack

- **Next.js 14** (App Router) + **React 18**
- **TypeScript**
- **Tailwind CSS**
- Fully client-side — no API keys, no backend, no database

## Run it locally

```bash
npm install
npm run dev
# open http://localhost:3000
```

Production build:

```bash
npm run build
npm start
```

## Tests

The JSON engine (`lib/json.ts`) is unit-tested — parsing, error positions, formatting, minify, key sorting, stats, and the diff algorithm:

```bash
npx tsx test-lib.mts
```

## Project structure

```
app/
  layout.tsx      # metadata + page shell
  page.tsx        # the whole tool UI (format + diff modes)
  globals.css     # Tailwind + output styling
lib/
  json.ts         # parse/validate, format, sort, stats, diff engine
test-lib.mts      # unit tests for the JSON engine
```

## License

MIT — use it however you like.
