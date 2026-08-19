# Comparing to the rest of Quilt

Quilt Live is one of three Quilt runtimes. They share a vocabulary but
target different environments.

| Aspect               | Quilt Live              | `@quilt/core` (TS)            | `quilt` crate (Rust)        |
| -------------------- | ----------------------- | ----------------------------- | --------------------------- |
| File                 | One HTML                | npm package                   | Cargo crate                 |
| Size                 | ~65 KB                  | ~30 KB minified               | ~1 MB binary (release)      |
| Engine language      | Vanilla JS              | TypeScript                    | Rust + rhai                 |
| Formula DSL          | JS                      | JS (with ternaries)           | rhai (if/else expressions)  |
| Async cells          | ✓ (AsyncFunction)       | ✓                             | ✓ (driven by `drive_async`) |
| Per-context memo     | ✓                       | ✓                             | ✓                           |
| Reactive DAG         | ✓                       | ✓                             | ✓                           |
| MCP server           | —                       | ✓                             | ✓                           |
| TUI                  | —                       | ✓ (`@quilt/tui`)              | ✓ (`quilt-tui` crate)       |
| Web UI               | ✓ (this file)           | ✓ (`@quilt/web`)              | ✓ (`quilt-web` crate)       |
| Native binary        | —                       | —                             | ✓                           |
| Browser-native       | ✓ (its whole point)     | ✓ (via build)                 | via WASM (planned)          |
| Single-file portable | ✓ (downloadable .html)  | —                             | —                           |
| License              | MIT                     | MIT                           | MIT                         |

## When to use which

**Use Quilt Live** when:

- You want to share a sheet without asking anyone to install anything.
- You want a portable, single-file artifact that you can email, commit,
  or run on a machine that will never have internet.
- You want to onboard a teammate or stakeholder to Quilt in 30
  seconds.
- You're prototyping and the build step is in the way.

**Use `@quilt/core`** when:

- You're building an app, service, or agent in TypeScript or Node.
- You want MCP integration, a TUI, or a richer web framework.
- You're deploying to a server, edge function, or browser via
  bundler.

**Use the `quilt` crate** when:

- You need a native binary (CLI, MCP server, embedded system).
- You care about throughput or memory.
- You want a long-running process that doesn't depend on a JS runtime.

## Same sheet, all three

A sheet built in Quilt Live loads in `@quilt/core` and the `quilt`
crate. The format is the same YAML, the cell kinds are the same, the
formula semantics are the same. The differences are:

- **Quilt Live**: `=` prefix optional, JS expressions, helpers are
  passed as args. The single-file browser version.
- **`@quilt/core`**: same as Quilt Live.
- **`quilt` (Rust)**: `=` prefix optional, rhai expressions
  (mostly JS-compatible), helpers registered on the engine. Use
  `if/else` for ternaries.

Example — the same budget tracker in all three:

```yaml
id: budget
title: "Monthly budget"
cells:
  - id: total
    kind: value
    value: 5000
  - id: spent
    kind: value
    value: 2750
  - id: remaining
    kind: formula
    expr: "=total - spent"
  - id: pct
    kind: formula
    expr: "=spent / total"
```

Loads and runs identically in all three runtimes.

## What you lose going from Live to the bigger engines

- **In Quilt Live**, the formula DSL is JS. You can use any JS
  expression. But you can also shadow helpers by accident.
- **In the larger engines**, the formula DSL is JS (TS) or rhai
  (Rust). Rhai doesn't support ternaries (`?:`) — use `if/else`.
  But it's a tighter language: less risk of accidents.
- **In Quilt Live**, the file is one HTML. You can't have multiple
  files, or use `import`.
- **In the larger engines**, you can `import` cells from other
  sheets, run multiple engines side by side, and have proper async
  effects (API cells, listeners) without `await`.

## What you gain going from the bigger engines to Live

- **Zero install**. Double-click, it's running.
- **Total portability**. Email the file. Commit it. Run it offline.
- **No build step**. The engine is in the HTML. You can read it.
- **Cookie-sized state**. The cookie is a few KB, but the
  downloadable .html is the whole app, your state included.

## The mental model is the same

Regardless of which runtime you use, the shape is:

1. A sheet (YAML) defines cells.
2. Cells are reactive — changing a value cascades.
3. Cells can be formulas, programs, API calls, sensors, listeners,
   routers, IO.
4. The runtime memoizes per context, so the same cell called from
   different places is allowed to return different results.
5. You can serialize the engine and ship it (a saved .html, a
   snapshot, a config blob).

Quilt Live is the **minimum viable form** of that. The other runtimes
add the stuff you need to build real systems.
