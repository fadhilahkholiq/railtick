# architecture.md — RailTick System Architecture

## 1. High-Level Overview
**RailTick** operates entirely inside the browser as a static bundle hosted on **Cloudflare Pages**. Computation is split cleanly between pure TypeScript domain engines (synchronous, sub-millisecond parsing & layout math) and an isolated Web Worker sandbox (unsafe Regex matching & unit test execution).

```text
+-------------------------------------------------------------------------+
|                           React UI Workspace                            |
|  +-------------------------------+  +--------------------------------+  |
|  |       Regex Workspace         |  |        Cron Workspace          |  |
|  | - CodeMirror 6 Pattern Input  |  | - Segmented Interactive Editor |  |
|  | - Interactive SVG Railroad    |  | - Human Sentence Highlighter   |  |
|  | - Collapsible Breakdown Tree  |  | - Dual-TZ Next Runs & Travel   |  |
|  | - Live Unit Test Runner       |  | - Monthly Calendar Heatmap     |  |
|  +---------------+---------------+  | - Schedule Assertion Runner    |  |
|                  |                  +---------------+----------------+  |
+------------------|----------------------------------|-------------------+
                   |                                  |
                   v                                  v
+-------------------------------------------------------------------------+
|                       Zustand State Layer                               |
|  [workspaceStore]   [regexStore]   [cronStore]   [hoverStore (isolated)]|
+------------------+----------------------------------+-------------------+
                   |                                  |
       +-----------+-----------+                      v
       |                       |        +---------------------------------+
       v                       v        |       Pure Core Engines         |
+--------------+    +-------------------+  - src/core/regex/ (AST, Layout)|
| Web Worker   |    | URL Hash & Export |  - src/core/cron/  (Dialects,   |
| Watchdog     |    | - fflate codec    |    croner sim, cronstrue, traps)|
| (ReDoS Safe) |    | - Code/Config gen |  - src/core/i18n/  (EN / ID)    |
+--------------+    +-------------------+---------------------------------+
```

---

## 2. Directory Structure

```text
railtick/
├── public/
│   ├── _headers                    # Cloudflare Pages CSP & caching headers
│   └── favicon.svg
├── src/
│   ├── core/                       # 100% pure TS (zero React / DOM deps)
│   │   ├── i18n/
│   │   │   ├── types.ts
│   │   │   ├── en.ts
│   │   │   └── id.ts
│   │   ├── regex/
│   │   │   ├── types.ts            # RailASTNode, ParseResult, TestCase, AssertionResult
│   │   │   ├── parser.ts           # @eslint-community/regexpp wrapper & AST normalizer
│   │   │   ├── humanizer.ts        # AST -> localized human explanations & sample matches
│   │   │   ├── railroadLayout.ts   # Pure geometry engine (boxes, paths, connectors)
│   │   │   ├── exporter.ts         # JS/TS, PHP, Go, Python, Vitest/Jest generator
│   │   │   └── presets.ts          # Curated real-world Regex presets
│   │   ├── cron/
│   │   │   ├── types.ts            # CronDialect, CronFieldToken, SimRun, CronTestCase
│   │   │   ├── dialects.ts         # Unix, Cloudflare, GitHub Actions, Quartz validators
│   │   │   ├── parser.ts           # Offset-preserving segment tokenizer & trap detector
│   │   │   ├── humanizer.ts        # cronstrue wrapper + field-level phrase mapping
│   │   │   ├── simulator.ts        # croner next/prev runs, time-travel, dual-TZ formatter
│   │   │   ├── heatmap.ts          # Monthly calendar execution density matrix
│   │   │   ├── tester.ts           # Schedule assertion evaluator (Trigger vs Skip)
│   │   │   ├── exporter.ts         # wrangler.toml, GitHub YAML, crontab, croner code
│   │   │   └── presets.ts          # Curated Cron presets
│   │   └── share/
│   │       ├── types.ts            # SharePayloadV1 schema
│   │       ├── codec.ts            # fflate zlib + base64url encode/decode + size guards
│   │       └── validate.ts         # Strict runtime validator for decoded hash state
│   ├── workers/
│   │   ├── protocol.ts             # Discriminated union request/response types
│   │   ├── regex.worker.ts         # Isolated RegExp matcher & unit test executor
│   │   └── regexWorkerClient.ts    # Timeout watchdog, terminate/respawn manager
│   ├── store/
│   │   ├── useWorkspaceStore.ts    # Active tab ('regex' | 'cron'), locale, theme
│   │   ├── useHoverStore.ts        # Isolated hoveredNodeId, selectedNodeId, hoverSource
│   │   ├── useRegexStore.ts        # Pattern, flags, parsed AST, test cases, worker results
│   │   └── useCronStore.ts         # Expression, dialect, TZ pair, baseDate, assertions
│   ├── components/
│   │   ├── editor/
│   │   │   ├── RegexCodeMirror.tsx # CM6 editor with token highlight & error underlines
│   │   │   ├── CronCodeMirror.tsx  # CM6 editor with per-segment coloring & cursor sync
│   │   │   └── cmExtensions.ts     # Custom StateField/StateEffect decoration helpers
│   │   ├── regex/
│   │   │   ├── RegexWorkspace.tsx
│   │   │   ├── FlagBar.tsx         # g, i, m, s, u, v flag toggles
│   │   │   ├── RailroadDiagram.tsx # Declarative SVG renderer with pan/zoom & hover sync
│   │   │   ├── BreakdownTree.tsx   # Collapsible hierarchical explanation tree
│   │   │   └── RegexTestRunner.tsx # Live text match highlight + structured assertions
│   │   ├── cron/
│   │   │   ├── CronWorkspace.tsx
│   │   │   ├── DialectSwitcher.tsx
│   │   │   ├── SegmentedEditor.tsx # Interactive field cards + contextual quick-pickers
│   │   │   ├── HumanPreview.tsx    # Highlighted natural-language schedule breakdown
│   │   │   ├── NextRunsPanel.tsx   # Dual-timezone table, countdown & time-travel picker
│   │   │   ├── CalendarHeatmap.tsx # Monthly grid highlighting active run days
│   │   │   └── CronTestRunner.tsx  # Timestamp assertion suite (Should Trigger / Skip)
│   │   └── shared/
│   │       ├── TopNav.tsx
│   │       ├── PresetDrawer.tsx
│   │       ├── ExportModal.tsx
│   │       └── ShareButton.tsx
│   ├── App.tsx
│   └── main.tsx
├── tests/
│   ├── regex/
│   ├── cron/
│   ├── share/
│   └── worker/
├── index.html
├── vite.config.ts
├── tsconfig.json
└── package.json
```

---

## 3. Regex Engine Architecture

### 3.1 Parsing & AST Normalization (`src/core/regex/parser.ts`)
- Uses `RegExpParser().parsePattern(pattern, 0, pattern.length, { unicode, unicodeSets })` from `@eslint-community/regexpp` so raw patterns do not require manual `/` escaping before parsing.
- Transforms the raw `regexpp` AST into a UI-friendly `RailASTNode` tree:

```ts
export interface RailASTNode {
  id: string;                      // Deterministic path-based ID, e.g. "alt-0.seq-1.grp-2"
  kind:
    | 'pattern'
    | 'alternative'
    | 'group'
    | 'capturingGroup'
    | 'characterClass'
    | 'characterSet'
    | 'character'
    | 'quantifier'
    | 'assertion'
    | 'backreference';
  raw: string;
  range: [number, number];         // Exact UTF-16 indices in pattern input
  meta: {
    groupIndex?: number;
    groupName?: string;
    negated?: boolean;
    min?: number;
    max?: number;                  // Infinity for * or +
    greedy?: boolean;
  };
  title: string;                   // Localized short label
  description: string;             // Localized human explanation
  example?: string;                // Concrete matching example
  children: RailASTNode[];
}
```

- On syntax error, `parseRegex()` catches `SyntaxError` from `regexpp`, extracts `index` (if available), and returns `{ ok: false, error: { message, start, end } }` while preserving the last valid layout optionally or showing an inline diagnostic state.

### 3.2 Pure SVG Railroad Layout Engine (`src/core/regex/railroadLayout.ts`)
- Computes visual coordinates bottom-up so React only renders static geometry primitives (`Rect`, `Path`, `Text`, `Group`):
  - **Sequence:** Left-to-right horizontal chain joined by straight rails along a shared baseline `entryY`.
  - **Alternation (`|`):** Vertical stack with smooth cubic Bezier split/merge tracks.
  - **Quantifier (`*`, `+`, `?`, `{n,m}`):**
    - `?` / `{0,1}`: Forward bypass arc over the node.
    - `+`: Backward loop track underneath with repetition badge.
    - `*` / `{0,n}`: Both bypass arc and backward loop.
    - Non-greedy (`?` modifier): Styled with dashed loop badge (`lazy`).
  - **Capturing / Named Groups:** Dashed bounding container with top-left pill badge (`Group #1` or `?<year>`).
- Every rendered SVG `<g>` carries `data-node-id={node.id}` and attaches `onMouseEnter`, `onMouseLeave`, and `onClick` handlers directly to `useHoverStore`.

### 3.3 Web Worker ReDoS Watchdog (`src/workers/`)
```ts
// Worker Protocol
export type WorkerRequest =
  | {
      type: 'EVALUATE_REGEX';
      requestId: number;
      pattern: string;
      flags: string;
      sampleText: string;
      testCases: RegexTestCase[];
      maxMatches: number;
    };

export type WorkerResponse =
  | {
      type: 'EVALUATE_RESULT';
      requestId: number;
      durationMs: number;
      sampleMatches: MatchSpan[];
      truncated: boolean;
      testResults: RegexTestResult[];
    }
  | {
      type: 'EVALUATE_ERROR';
      requestId: number;
      error: string;
    };
```

- **Execution Lifecycle:**
  1. `regexWorkerClient` increments `requestId` and cancels any in-flight execution. If a previous job is still running (busy worker), it immediately terminates and respawns the worker before dispatching the new job.
  2. Starts a `setTimeout` watchdog (`350ms` default).
  3. Inside `regex.worker.ts`, constructs `new RegExp(pattern, flags)`, runs match extraction on `sampleText` (with empty-match `lastIndex++` safety and `maxMatches` cap), then executes each `RegexTestCase`:
     - `SHOULD_MATCH`
     - `SHOULD_NOT_MATCH`
     - `EXACT_GROUPS` (asserts numbered or named capture groups match expected key-value pairs)
  4. If the watchdog fires first, `regexWorkerClient` calls `worker.terminate()`, creates a fresh worker (`new Worker(new URL('./regex.worker.ts', import.meta.url), { type: 'module' })`), and resolves with `status: 'TIMEOUT'`.

---

## 4. Cron Engine Architecture

### 4.1 Dialect Matrix (`src/core/cron/dialects.ts`)
RailTick validates expressions against the selected platform dialect before simulation:

| Dialect | Field Count | Extended Syntax (`?`, `L`, `W`, `#`) | Default Timezone | Platform-Specific Rules |
|---|---|---|---|---|
| **Standard Unix** | 5 (`min hr dom mon dow`) | No | Local / UTC | Warns on DOM+DOW `OR` trap; supports `0` & `7` as Sunday. |
| **Cloudflare Cron Triggers** | 5 (`min hr dom mon dow`) | No | `UTC` | Strictly 5 fields, UTC only, no `@reboot` or Quartz tokens. |
| **GitHub Actions** | 5 (`min hr dom mon dow`) | No | `UTC` | POSIX 5-field UTC; notes shortest practical interval (~5 min) warning. |
| **Quartz / Extended** | 6 or 7 (`sec min hr dom mon dow [yr]`) | Yes (`?`, `L`, `W`, `#`) | Local / UTC | Supports seconds & optional year; requires `?` in DOM or DOW when the other is specified. |

### 4.2 Offset-Preserving Tokenizer & Trap Detector (`src/core/cron/parser.ts`)
- Parses whitespace-separated tokens while tracking exact `[start, end]` indices in the raw string.
- Maps each token to a deterministic segment ID (`second`, `minute`, `hour`, `dayOfMonth`, `month`, `dayOfWeek`, `year`).
- **Classic Cron Trap Detector:**
  - Flags **DOM + DOW `OR` Logic** in Unix/Cloudflare/GitHub dialects when both `dayOfMonth !== '*'` and `dayOfWeek !== '*'` (explaining that the job runs when *either* condition matches, not both).
  - Flags **Impossible Calendar Dates** (e.g., `0 0 31 2 *` — Feb 31 never occurs).
  - Flags **High-Frequency Runs** (e.g., `* * * * *` or every-second Quartz schedules).

### 4.3 Schedule Simulator, Time-Travel & Dual Timezone (`src/core/cron/simulator.ts`)
- Instantiates `new Cron(expression, { timezone: primaryTz, paused: true })` from `croner`.
- Supports **Time-Travel Simulation**: accepts any reference `baseDate` (default: `new Date()`), allowing developers to inspect leap years (`2028-02-28`), month-end rollovers (`2026-01-31`), or DST boundaries.
- Computes `nextRuns(count, baseDate)` and `previousRuns(count, baseDate)`.
- Formats every resulting `Date` simultaneously in:
  - **Primary / Server Timezone** (e.g., `UTC`)
  - **Secondary / Local Timezone** (defaulting to `Intl.DateTimeFormat().resolvedOptions().timeZone`, e.g., `Asia/Jakarta`)
  - **Relative Countdown** (e.g., `in 2h 14m`).

### 4.4 Calendar Heatmap (`src/core/cron/heatmap.ts`)
- Given a target `(year, month)` and active `Cron` instance, iterates across `[startOfMonth, endOfMonth]` via `nextRuns` (capped safely per day for per-minute/per-second jobs so rendering stays O(days) fast).
- Produces a 35/42-cell calendar matrix containing `{ date, runCount, sampleTimes: string[], isCurrentMonth }`.

### 4.5 Cron Schedule Assertions (`src/core/cron/tester.ts`)
- Allows defining unit tests with `{ id, label, isoTimestamp, timezone, expectation: 'SHOULD_TRIGGER' | 'SHOULD_SKIP' }`.
- Evaluates exact schedule match reliably across `croner` versions by querying `nextRun` from `timestamp - granularityMs` (1 minute for 5-field, 1 second for 6/7-field) and verifying exact equality with the target timestamp.

---

## 5. Bi-Directional Hover & Selection Synchronization

To maintain 60fps interaction across CodeMirror, SVG diagrams, and explanation trees without cascading re-renders:

1. `useHoverStore` holds only primitive IDs:
   ```ts
   interface HoverState {
     hoveredNodeId: string | null;
     selectedNodeId: string | null;
     activeCronSegment: CronSegmentKey | null;
     source: 'editor' | 'diagram' | 'tree' | 'segment' | null;
     setHover: (id: string | null, source: HoverState['source']) => void;
     setSelected: (id: string | null) => void;
   }
   ```
2. **Editor -> Visuals:** CodeMirror `ViewPlugin` listens to pointer hover (`posAtCoords`) and cursor selection changes, performs an O(N) lookup against flattened AST leaf ranges (innermost matching node wins), and updates `useHoverStore`.
3. **Visuals -> Editor:** `RegexCodeMirror` and `CronCodeMirror` subscribe to `useHoverStore` via Zustand's non-React `subscribe()` inside a `useEffect`, dispatching a lightweight CodeMirror `StateEffect` (`setHighlightedRange`) that applies a decoration mark without re-initializing the editor or losing caret focus.
4. **Diagram <-> Tree:** Individual SVG groups and Tree rows use fine-grained selectors (`const isHighlighted = useHoverStore((s) => s.hoveredNodeId === node.id || s.selectedNodeId === node.id)`) so only the 2 affected nodes re-render on pointer movement.

---

## 6. Zero-Backend Share Link Codec (`src/core/share/`)

Enables sharing full Regex or Cron workspaces (including unit test cases) via URL hash `#s=<encoded>`:

```ts
export interface SharePayloadV1 {
  v: 1;
  m: 'regex' | 'cron';
  // Compact keys to minimize URL length
  r?: { p: string; f: string; t: string; c: CompactRegexTest[] };
  k?: { e: string; d: CronDialect; tz: [string, string]; b?: string; c: CompactCronTest[] };
}
```

- **Encode:** `JSON.stringify` -> `strToU8` -> `fflate.zlibSync(bytes, { level: 9 })` -> Base64URL (no padding `=`). Warn user if resulting URL exceeds `4096` characters.
- **Decode Guardrails:**
  1. Reject raw hash payloads exceeding `16 KB` before base64 decoding.
  2. Inflate using `fflate.unzlibSync` and verify decompressed byte length `<= 65536` (`64 KB`) to prevent decompression bombs.
  3. Validate schema via `validateSharePayload()` before hydrating Zustand stores; on any error, log a non-fatal toast and load defaults.

---

## 7. Code & Config Export Engine

Pure string template generators (zero external dependencies) outputting copy-ready snippets:
- **Regex Exports:**
  - JavaScript / TypeScript (`new RegExp(...)` or literal with proper `/` escaping)
  - PHP (`preg_match('/.../', $input, $matches)`)
  - Go (`regexp.MustCompile(\`...\`)` with RE2 compatibility note if lookarounds/backreferences are detected)
  - Python (`re.compile(r"...", flags)`)
  - Vitest / Jest Test Suite (generated directly from the user's `RegexTestCase[]`)
- **Cron Exports:**
  - Cloudflare `wrangler.toml` (`[triggers]\ncrons = ["..."]`)
  - GitHub Actions YAML (`on:\n  schedule:\n    - cron: '...'`)
  - Standard Linux `crontab` entry
  - Node/TS `croner` initialization snippet

---

## 8. Cloudflare Pages Deployment & Security Headers

- **Build Command:** `npm run build`
- **Build Output Directory:** `dist`
- **SPA Routing:** Single-page root app (all state in hash `#s=...`; no dynamic server routes required).
- **Security Headers (`public/_headers`):**

```text
/*
  Content-Security-Policy: default-src 'self'; script-src 'self'; worker-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'none'
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), microphone=(), geolocation=(), interest-cohort=()

/assets/*
  Cache-Control: public, max-age=31536000, immutable
```

*(Note: `connect-src 'none'` enforces RailTick's zero-network privacy guarantee at the browser level.)*

---

## 9. Phased Implementation Roadmap

1. **Phase 1 — Core Pure Engines & Unit Tests:** Scaffold Vite + React + TS + Tailwind, implement `src/core/regex/` (parser, humanizer, railroad layout engine) and `src/core/cron/` (dialects, tokenizer, trap detector, simulator, heatmap, assertion evaluator) with full Vitest coverage.
2. **Phase 2 — Worker Watchdog, State Stores & Share Codec:** Build `regex.worker.ts` + `regexWorkerClient.ts` (ReDoS timeout + terminate/respawn), Zustand stores (`useWorkspaceStore`, `useHoverStore`, `useRegexStore`, `useCronStore`), and `fflate` URL hash codec with security guards.
3. **Phase 3 — Regex Workspace UI:** Integrate CodeMirror 6 editor with bi-directional range decorations, interactive SVG Railroad Diagram (with zoom/pan), collapsible Breakdown Tree, FlagBar, and Live Unit Test Runner.
4. **Phase 4 — Cron Workspace UI:** Build Segmented Interactive Editor with contextual quick-pickers, Dialect Switcher, highlighted natural-language preview, Dual-Timezone Next Runs + Time-Travel picker, Calendar Heatmap, and Schedule Assertion Runner.
5. **Phase 5 — Exporters, Presets, Ergonomics & Security Audit:** Add Code/Config export modal, Preset Drawer, EN/ID locale toggle, keyboard shortcuts, `public/_headers` CSP verification, and final bundle/security audit.