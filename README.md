# RailTick — Interactive Regex & Cron Visualizer

**RailTick** is a client-side, privacy-first **Interactive Regex & Cron Visualizer** built for static deployment on **Cloudflare Pages**. It parses Regular Expressions and Cron schedules directly in the browser—rendering SVG railroad diagrams, human-readable explanations, multi-timezone execution tables, calendar heatmaps, and unit test assertions with zero backend servers or telemetry.

## Screenshots

### Regex Workspace & Bi-Directional Sync
CodeMirror 6 pattern editor with syntax decorations, interactive flag bar (`g`, `i`, `m`, `s`, `u`, `v`), declarative SVG Railroad Diagram with pan/zoom, and synchronized AST Token Breakdown tree.

<kbd><img src="docs/screenshots/regex-workspace.png" alt="" /></kbd>

### ReDoS Watchdog & Unit Test Assertions
Isolated Web Worker regex evaluation with configurable watchdog timeout (`350ms` default, `worker.terminate()` + clean respawn on catastrophic backtracking), live match highlights, and structured capture-group assertions.

<kbd><img src="docs/screenshots/redos-watchdog.png" alt="" /></kbd>

### Cron Dialect Switcher, Segmented Editor & Trap Detector
Supports `Standard Unix`, `Cloudflare Cron Triggers`, `GitHub Actions`, and `Quartz/Extended` with color-coded CodeMirror editing, contextual quick-pickers, localized `cronstrue` descriptions, and automatic warnings for classic pitfalls like the DOM + DOW `OR` trap.

<kbd><img src="docs/screenshots/cron-editor-trap.png" alt="" /></kbd>

### Dual-Timezone Simulator, Calendar Heatmap & Schedule Assertions
Simulates `Next Runs` and `Previous Runs` across dual IANA timezones with Time-Travel presets (`Now`, `Month End`, `Leap Year 2028-02-28`), interactive monthly execution heatmap with per-day sample timestamps, and timestamp assertions.

<kbd><img src="docs/screenshots/cron-simulator-heatmap.png" alt="" /></kbd>

### Code & Config Exporter
Generates copy-ready snippets for JavaScript, TypeScript, PHP, Go (RE2 with automatic lookaround/backreference incompatibility warnings), Python, Vitest/Jest, Cloudflare `wrangler.toml`, GitHub Actions YAML, `crontab`, and `croner`.

<kbd><img src="docs/screenshots/export-modal.png" alt="" /></kbd>

### Bilingual (`/id/`) Localization & Mobile Responsive Layout
Dedicated English (`/`) and Indonesian (`/id/`) routes with canonical & `hreflang` SEO metadata, US/ID flag switcher, and responsive mobile layout (`375px+`).

<kbd><img src="docs/screenshots/mobile-indonesian.png" alt="" /></kbd>

## Key Features

### Regex Workspace
- **CodeMirror 6 Pattern Editor:** Syntax-colored tokens, exact `[start..end]` inline error underlines, and bi-directional hover/selection sync across editor, diagram, and breakdown tree.
- **Declarative SVG Railroad Diagram:** Sequence rails, cubic Bézier alternations, optional bypass arcs, greedy/lazy repetition loops, group/lookaround containers, and pan/zoom controls.
- **Token Breakdown Tree:** Collapsible hierarchical AST explanation with concrete match examples in English (`/`) and Indonesian (`/id/`).
- **ReDoS-Safe Web Worker Execution:** All user `RegExp` matching and unit tests run off the main thread inside a dedicated module Web Worker with a configurable watchdog timeout (`350ms` default, `50ms–1000ms` range), immediate `worker.terminate()` + clean respawn on timeout, zero-length loop protection (`/a*/g`), and a `500`-match cap.
- **Unit Test Assertions:** Assert `Should Match`, `Should Not Match`, and `Exact Capture Group` (numbered and named groups).

### Cron Workspace
- **Multi-Dialect Validation:** Supports `Standard Unix` (5-field), `Cloudflare Cron Triggers` (5-field UTC), `GitHub Actions` (5-field UTC), and `Quartz/Extended` (6/7-field with `?`, `L`, `W`, `#`).
- **Segmented Interactive Editor & Quick-Pickers:** Per-field color-coded CodeMirror editor synchronized with clickable segment cards and dialect-aware quick-pickers.
- **Classic Cron Trap Detector:** Flags DOM + DOW `OR` logic traps in 5-field dialects, impossible calendar dates (e.g., Feb 31), leap-day schedules, and high-frequency intervals.
- **Dual-Timezone Simulator & Time-Travel:** Computes `Next Runs` and `Previous Runs` via `croner`, formatted simultaneously in Primary/Server and Secondary/Local IANA timezones with relative countdowns and quick Time-Travel presets (`Now`, `Month End`, `Leap Year 2028-02-28`).
- **Monthly Calendar Heatmap:** Visualizes daily execution density with safe per-day capping and clickable sample execution timestamps.
- **Schedule Assertions:** Verify specific ISO timestamps and timezones against `Should Trigger` and `Should Skip`.

### Developer Ergonomics, Share & Export
- **Zero-Backend Share Links (`#s=...`):** Compresses workspace state with `fflate` (zlib level 9 + unpadded Base64URL) with `16 KB` raw and `64 KB` streaming decompression limits.
- **Code & Config Exporters:** Generates copy-ready snippets for **JavaScript**, **TypeScript**, **PHP**, **Go (RE2)** (with automatic lookaround/backreference incompatibility warnings), **Python**, **Vitest/Jest** test suites, **Cloudflare `wrangler.toml`**, **GitHub Actions YAML**, **Linux `crontab`**, and **Node/TypeScript (`croner`)**.
- **Curated Presets & Keyboard Shortcuts:** Built-in real-world presets (including a safe ReDoS Demo and DOM+DOW `OR` Trap Demo) plus keyboard shortcuts (`1`/`2` mode, `P` presets, `E` export, `S` share, `L` language, `Esc` close).
- **Bilingual & SEO Ready:** English at `/` and Indonesian at `/id/` with static HTML entry points, canonical links, `hreflang` (`en`, `id`, `x-default`), Open Graph/Twitter cards, JSON-LD `WebApplication` schema, `robots.txt`, and `sitemap.xml`.

## Tech Stack

- **Framework & Build:** React 19, TypeScript (`strict: true`), Vite 6, Tailwind CSS v4
- **State Management:** Zustand (split workspace, regex, cron, and isolated hover stores)
- **Editors:** CodeMirror 6 (`@codemirror/state`, `@codemirror/view`, `@codemirror/commands`)
- **Domain Engines:** `@eslint-community/regexpp`, `croner`, `cronstrue`, `fflate`
- **Icons & Testing:** `lucide-react`, Vitest, `@testing-library/react`

## Getting Started

```bash
npm install
npm run dev
```

Open `http://localhost:5173/` for English or `http://localhost:5173/id/` for Indonesian.

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the Vite development server |
| `npm run typecheck` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm run lint` | Run ESLint across all source and test files |
| `npm run test` | Run the Vitest unit and UI test suite |
| `npm run build` | Typecheck and build static production assets into `dist/` |
| `npm run preview` | Preview the production `dist/` build locally |

## Cloudflare Pages Deployment

- **Build command:** `npm run build`
- **Build output directory:** `dist`
- **Optional environment variable:** `VITE_SITE_URL` (defaults to `https://railtick.pages.dev`) for generating canonical URLs, `hreflang` links, `robots.txt`, and `sitemap.xml`.
- **Security Headers:** Configured in [`public/_headers`](public/_headers) with `connect-src 'none'`, `worker-src 'self'`, `script-src 'self'`, `frame-ancestors 'none'`, and immutable `/assets/*` caching.

## Project Structure

```text
├── docs/screenshots/     # Feature screenshots referenced in README.md
├── id/                   # Indonesian (/id/) HTML entry point
├── public/               # _headers, favicon.svg, og-card.svg, robots.txt, sitemap.xml
├── src/
│   ├── core/             # Pure framework-agnostic TS engines (regex, cron, share, i18n, seo)
│   ├── workers/          # ReDoS-safe Web Worker evaluator, protocol & watchdog client
│   ├── store/            # Split Zustand stores (workspace, hover, regex, cron)
│   └── components/       # CodeMirror editors, Regex workspace, Cron workspace, shared UI
├── tests/                # Vitest unit & component tests (core, worker, share, seo, UI)
├── index.html            # English (/) HTML entry point
└── vite.config.ts        # Multi-page Vite + SEO plugin configuration
```
