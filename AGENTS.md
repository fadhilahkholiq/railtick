# AGENTS.md — RailTick Engineering Guidelines

## 1. Project Identity
**RailTick** is a 100% client-side, privacy-first **Interactive Regex & Cron Visualizer** deployed as a static SPA on **Cloudflare Pages**. It breaks down Regular Expressions and Cron expressions into human-readable explanations, renders interactive SVG Railroad Diagrams and calendar heatmaps, simulates multi-timezone execution schedules, and runs isolated unit test assertions—all locally in the browser with zero backend servers or telemetry.

## 2. Document Authority & Precedence
When resolving ambiguity during implementation, follow this hierarchy:
1. `AGENTS.md` — Non-negotiable safety invariants, stack boundaries, coding standards, and verification gates.
2. `architecture.md` — System topology, folder layout, core engine contracts, worker protocol, and state flow.
3. `DESIGN.md` — Visual identity, layout grid, color tokens, typography, and component interaction specs (if present; do not override its visual tokens).

## 3. Approved Tech Stack
Do **not** introduce unapproved packages, backend frameworks, or heavyweight alternatives (e.g., Monaco Editor, Moment.js, Lodash, Axios) without explicit approval.

- **Core:** Vite, React 19 (or 18+), TypeScript (`strict: true`), Tailwind CSS
- **State Management:** Zustand (split stores with atomic selectors)
- **Regex AST Parser:** `@eslint-community/regexpp`
- **Cron Simulation Engine:** `croner`
- **Cron Humanizer:** `cronstrue` (via `cronstrue/i18n` for `en` and `id` locales)
- **Code/Expression Editor:** CodeMirror 6 (`@codemirror/state`, `@codemirror/view`, `@codemirror/commands`)
- **URL State Compression:** `fflate`
- **Icons:** `lucide-react`
- **Testing:** Vitest + `@testing-library/react`

## 4. Non-Negotiable Engineering Invariants

### 4.1 Zero Main-Thread Regex Execution (ReDoS Protection)
- **NEVER** execute user-supplied `RegExp` matching, replacement, or unit tests on the main UI thread.
- All Regex evaluation MUST execute inside `src/workers/regex.worker.ts` managed by `src/workers/regexWorkerClient.ts`.
- Every execution request MUST have a hard watchdog timeout (default `350ms`, user-adjustable up to `1000ms`). On timeout or superseding input, immediately call `worker.terminate()`, respawn a clean worker instance, and surface a structured ReDoS warning without freezing the UI.
- Guard against zero-length infinite loops (e.g., `/a*/g`) by advancing `lastIndex` when `match[0].length === 0` and capping total matches per input (default cap: `500`).

### 4.2 Pure Core Engine Separation
- Everything inside `src/core/` MUST be **100% framework-agnostic TypeScript**.
- **FORBIDDEN** inside `src/core/`: React imports, `window`, `document`, DOM APIs, or browser-only globals (standard `Intl.DateTimeFormat` and `TextEncoder`/`TextDecoder` are permitted).
- Every AST parser, humanizer, SVG layout calculator, Cron dialect validator, schedule simulator, exporter, and URL hash codec must be independently unit-testable in Vitest.

### 4.3 Deterministic Token IDs for Bi-Directional Sync
- Every parsed Regex AST node and Cron field segment MUST carry a deterministic `id` and exact source offset `range: [start, end]`.
- CodeMirror decorations, SVG Railroad Diagram elements, Breakdown Tree rows, and Cron segment pills MUST all bind to this single `id`. Never maintain separate offset mappings in UI components.

### 4.4 Security, XSS & Static Hosting Constraints
- **NEVER** use `eval()`, `new Function()`, or `dangerouslySetInnerHTML`.
- Render the Railroad Diagram as declarative React SVG JSX components derived from pure layout coordinates—never concatenate raw SVG HTML strings.
- URL Hash Decoding (`#s=...`) MUST enforce a maximum compressed length and a hard decompressed byte limit (`64 KB`) before calling `JSON.parse`, followed by strict runtime schema validation. Malformed or oversized hashes must gracefully fall back to default presets.
- Target output is static assets in `dist/` compatible with Cloudflare Pages and strict CSP headers in `public/_headers`. No Node.js built-ins (`fs`, `path`, `crypto`) may enter the client bundle.

### 4.5 Performance Discipline
- Separate high-frequency UI interaction state (`hoveredNodeId`, `selectedNodeId`) into a dedicated lightweight store slice so hovering over diagram nodes or editor tokens never triggers AST re-parsing or worker execution.
- Keep CodeMirror typing synchronous and 60fps; debounce heavy AST/diagram updates (`~80ms`) and worker test execution (`~150ms`).

## 5. Coding Standards
- **TypeScript Strictness:** Zero `any`, zero `@ts-ignore`, zero non-null assertions (`!`) on external or parsed data. Use discriminated unions for AST nodes, Cron dialects, worker messages, and assertion results.
- **Exports:** Prefer named exports across all modules; reserve default exports strictly for entry points or lazy-loaded chunks if needed.
- **Localization Ready:** Keep human-readable explanation strings centralized in dictionaries (`src/core/i18n/`) supporting English (`en`) and Indonesian (`id`) so both Regex breakdown and `cronstrue` stay language-consistent.
- **Error Handling:** Invalid Regex or Cron syntax is an expected state, not an exception crash. Parsers must return structured `Result` objects containing exact error messages and character ranges (`start`, `end`) for inline CodeMirror error underlines.

## 6. Verification Gates (Definition of Done)
Before declaring any phase or task complete, run and verify all checks:
1. `npm run typecheck` (`tsc --noEmit`) — zero errors.
2. `npm run lint` — zero errors or unused imports.
3. `npm run test` — all Vitest unit tests pass (including ReDoS timeout simulation, zero-length match safety, Cron DOM+DOW `OR` trap detection, dialect validation, and URL hash round-trip/corruption tests).
4. `npm run build` — clean Vite production build into `dist/` with no bundling warnings for Node polyfills.

## 7. Phased Execution Rules
- Implement only the scope requested in the active phase.
- Do not silently skip edge cases (e.g., Unicode `u`/`v` flags, empty patterns, leap years, DST transitions, Cron `L`/`W`/`#` modifiers).
- When modifying core contracts, update both tests and `architecture.md` references to stay in sync.