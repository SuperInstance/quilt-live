# Architecture

Quilt Live is ~400 lines of vanilla JS. This document explains how it
fits together.

## The mental model

A Quilt sheet is a graph of **cells**. Each cell has an `id`, a
`kind`, and a value. Some cells are static (value). Some compute
(formula, program, api). Some react (listener). Some route
(router, caller-aware).

When you change a value cell, the engine walks the graph, marks every
transitive dependent as **stale**, and re-evaluates them on next read.

A formula doesn't run unless someone reads it (or someone reads
something that depends on it).

## The 8 cell kinds

```
                   ┌────────┐
                   │ value  │ ← the leaves
                   └────┬───┘
                        │
        ┌───────┬───────┴───────┬──────────┐
        │       │               │          │
   ┌────▼───┐ ┌─▼─────┐  ┌──────▼────┐ ┌──▼────┐
   │ formula│ │sensor │  │   api     │ │program│ ← pure compute
   └───┬────┘ └───┬───┘  └──────┬────┘ └───┬────┘
       │          │             │          │
       └──────────┴──────┬──────┴──────────┘
                         │
                  ┌──────▼──────┐
                  │  listener   │ ← fires when its watched cell changes
                  └──────┬──────┘
                         │
                  ┌──────▼──────┐
                  │   router    │ ← picks a destination by caller context
                  └──────┬──────┘
                         │
                  ┌──────▼──────┐
                  │     io      │ ← outbound ports (log, ws, file, …)
                  └─────────────┘
```

## The reactive DAG

Each cell tracks two sets:

- `dependencies` — cells it reads.
- `dependents` — cells that read it (the reverse edge).

When you `set(id, value)`:

1. The cell's value updates.
2. Its context cache clears.
3. We walk the dependent graph transitively. Every dependent is marked
   **stale** and its context cache is cleared.
4. Subscribers are notified.

When you `get(id, ctx)`:

1. If a cached value exists for this context, return it.
2. Otherwise, run the cell's evaluator (formula, program, api, etc.).
3. Cache the result.
4. Return it.

The `with-context` key is the JSON of the context. So the same cell
called from `caller.row=premium` and `caller.row=standard` memoizes
two separate results. This is **per-context memoization** — the
engine remembers.

## Formulas

A formula is JavaScript. At compile time we rewrite bare identifiers
to bracket access:

```
= a + b
```

becomes a function whose variables are the cells it names:

```js
new Function('cells', 'abs', 'min', 'max', 'clamp', 'caller', 'a', 'b',
  'return (a + b);')
```

JavaScript does the rest, so a word inside a string stays a word, and
`[...names]`, `{ length: length }` and `rows.map(b => b.owes)` mean what they
say. An id that cannot be a variable (`net.monthly`, `a-b`, `class`) is
written as `cells["net.monthly"]` instead. When several ids start at one place,
the longest wins.

Names are looked up at the places in the text where a word can start and end,
so the cost depends on the formula, not on the size of the sheet.

Helpers (`abs`, `min`, `max`, `clamp`) are always in scope. In a sheet with a
cell called `abs`, `abs(x)` is still the helper and a bare `abs` is the cell.

Before a formula runs, the formulas it reads are worked out, from a list of
steps rather than by functions calling each other. A ring gives the error
`circular reference: a -> b -> a`.

Errors are
caught and turned into a `CellValue` with `status: 'error'`.

## Program cells

A program cell is an `AsyncFunction` over a `runtime` object. The
runtime exposes:

```js
runtime.get(id)        // sync read of last known value
runtime.set(id, value) // async set
runtime.call(id, input) // async get-with-input
runtime.list()         // ids of all cells
```

Because programs are async, you can `await` anything:

```js
const r = await fetch('https://api.example.com/data');
const data = await r.json();
runtime.set('last_fetch', Date.now());
return data;
```

The IIFE wrapper makes the user code into a real async function —
so `return` at the top level works.

## Routers

Routers are the most flexible cell. They look at the caller context
and the input, and pick a destination. The destination can be:

- A cell id — call that cell, return its value.
- A literal value — return it directly.
- A model — return a synthetic object describing the chosen model.

Rules are evaluated in order. First match wins.

## API cells

API cells fetch on first read. The result is cached in the cell's
context cache, just like formulas. To force a refresh, set the cell
to a new value (which invalidates the cache) or just call `get` with
a different context.

In the browser, the fetch goes through the browser's native `fetch`.
CORS is respected — if the endpoint doesn't allow cross-origin
requests, the cell will end up in `status: 'error'`.

## State persistence

The engine has two persistence layers:

1. **Cookie** — `quilt-live-state-v1`. A JSON serialization of the
   full engine state. Limited to ~4KB by browser cookie limits. The
   user opts in via the save dialog.
2. **Downloadable .html** — the entire app with the state baked into
   a `<script>window.__QUILT_BOOT_STATE__ = ...;</script>` block at
   the top. On load, the app checks for this block and restores from
   it if present.

The boot-state path is what makes the downloaded .html a true
single-file app: you can email it, archive it, run it on a server
that will never have internet, and it will Just Work.

## What's the same as the bigger Quilt engines

- Cell kinds: 8, identical.
- Formula semantics: same expression language (JS in TS/Rust, JS
  in the browser).
- Per-context memoization: same.
- Reactive invalidation: same algorithm (BFS through dependents).
- Sheet format: same YAML structure.

## What's different

- **No build step** — the engine is hand-written, hand-tested, ~400
  lines. No transpilation, no bundling.
- **No MCP, no TUI, no async effects** — this is the simplest
  possible Quilt. It runs in one tab, in one file.
- **No rhai** — the formula DSL is plain JS, with `with(cells)`-
  style access via bracket rewriting. So you can use any JS
  expression.

The larger engines (`@quilt/core` and `quilt` crate) have all the
bells and whistles: MCP servers, TUI, async effects, rhai, native
binaries. But the on-ramp is the same: a sheet, a runtime, a graph.
