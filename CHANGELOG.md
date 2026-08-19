# Changelog

## v0.1.0 (initial release)

Quilt Live — a portable, reactive data OS in one HTML file.

**Engine (`src/engine.js`, ~400 lines, vanilla JS)**
- `QuiltLite` class — a self-contained reactive runtime.
- 8 cell kinds: value, formula, api, program, sensor, listener, router, io.
- Per-context memoization.
- Reactive DAG with transitive invalidation.
- Formula DSL: JS expressions with auto-detected deps and helper
  functions (`abs`, `min`, `max`, `clamp`).
- Program cells via `AsyncFunction` with `runtime.get/set/call/list`.
- Router cells with caller-context-aware rules.
- `toJSON` / `fromJSON` for portable serialization.
- 17 unit tests, all green.

**App (`index.html`)**
- Single-page grid UI with click-to-edit value cells.
- Live recomputation as values change.
- 5 built-in examples: starter, weather monitor, habit tracker,
  counter, caller-aware router.
- Save state to a cookie (auto-loads next visit).
- Download self-contained .html with state baked in.
- Onboarding overlay for first-time users.
- Help modal with keyboard shortcuts.
- Add-cell dialog (6 kinds).
- Delete cell from the detail panel.
- Keyboard shortcuts: j/k, s, d, +, ?, Enter, Esc.
- ~65 KB single file. No build, no deps, no network.

**Examples** (`examples/`)
- `budget-tracker.yaml` — monthly budget with reactive % and status.
- `counter-service.yaml` — counter with audit log via program cells.
- `tic-tac-toe.yaml` — board with reactive win detection.
- `api-fetch.yaml` — GitHub API + derived stats.

**Docs** (`docs/`)
- `architecture.md` — how the engine works.
- `comparing-to-quilt.md` — how this relates to the bigger Quilt engines.
- `privacy.md` — what we send (nothing) and don't send (everything else).

**Themes** (`themes/`)
- `README.md` — variable reference and 3 example palettes.
