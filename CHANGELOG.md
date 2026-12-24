# Changelog

## Unreleased

- Engine: names in a formula are looked up in the text instead of trying
  every id in the sheet. 2,000 formulas load in 10 ms instead of 2.3 s, and a
  chain of 800 reads in 18 ms instead of 551 ms.
- Engine: formulas that read each other give the error
  `circular reference: x2 -> x1 -> x2`. The answer used to be `NaN`, without
  an error.
- Engine: a chain of thousands of formulas no longer runs out of stack.
- Engine: a formula that does not compile gives an error on its own cell.
  `get` used to reject instead, or, when another formula asked, nothing was
  said at all.
- Engine: cells are variables of the formula instead of being pasted into its
  text. Words in strings are left alone, and spreads, function cells, object
  keys and arrow parameters work.
- Engine: `people.length` depends on `people`. If `people` was a formula, the
  answer used to come out before it had run.
- Engine: a formula shared by two callers gives each its own answer.
- Parser: the cell after a list is no longer lost; lists can hold lists, maps
  and plain words; a nested map is a map; `\\` and `\"` in double quotes are
  unescaped.
- All 84 examples run without errors; 13 did not. `dice-roller` named a cell
  that was not there and now uses `average`.

## v0.2.0

**54 ready-to-load examples** spanning 8+ domains. New categories:
fitness, music, photography, education, automotive, networking,
communication, science, security, geography, real estate, travel.

Plus:
- New `docs/patterns.md` — 20 reusable Quilt patterns with code snippets.
- New `kitchen-sink.yaml` — every cell kind in one sheet.
- New `tutorial.yaml` — a 60-second guided tour.
- New `playground.yaml` — a blank canvas.
- Engine: fixed formula rewrite to use a placeholder pass, so cell
  ids containing dot-segments (e.g. `netflix.monthly`) no longer
  collide.
- Engine: program cells now auto-detect dependencies from
  `runtime.get("id")` / `runtime.set("id", ...)` / `runtime.call("id", ...)`
  calls, and pre-evaluate their dependencies before running.
- Parser: fixed a bug that dropped cells when a multi-line block
  scalar was followed immediately by another cell.
- `test/examples.test.js` — runs all 54 examples through the engine
  and verifies they parse + evaluate without errors (browser-only
  errors like missing `fetch` are flagged as expected).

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
