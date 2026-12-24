// quilt-lite.js — a minimal Quilt engine in ~400 lines of vanilla JS.
// No build step. No dependencies. Just one file you can drop into
// any HTML page.
//
// Implements the eight cell kinds (value, formula, api, program,
// sensor, listener, router, io) plus reactive propagation and
// per-context memoization. Exposes a QuiltLite class via window.QuiltEngine
// (kept that name for app compat) — a minimal browser-friendly version.
//
// Design goals:
//   1. Self-contained (no external deps, no build, no fetch).
//   2. Readable end-to-end in one file.
//   3. The full power of Quilt in the browser.
//
// The formula DSL is JS itself, with a `with(cells)` block —
// so the user can use any JS syntax. Program cells use
// AsyncFunction. Router cells pick a destination by evaluating
// rule conditions.

'use strict';

// Wrap the whole module in an IIFE so the helper functions (compileFormula,
// evalFormula, parseSheet, etc.) don't pollute the global scope when
// this file is inlined into an HTML page with other scripts.
(function () {

// =============================================================================
// Types — defined as plain JS shapes (no TypeScript runtime).
// =============================================================================

const CellStatus = Object.freeze({
  IDLE: 'idle',
  READY: 'ready',
  STALE: 'stale',
  ERROR: 'error',
  COMPUTING: 'computing',
});

function makeCell(id, def) {
  return {
    id,
    def: { kind: 'value', value: null, ...def },
    value: { data: undefined, status: CellStatus.IDLE, error: null, computedAt: null },
    dependencies: new Set(),
    dependents: new Set(),
    contextCache: new Map(),
  };
}

function makeCellValue(data, status = CellStatus.READY, error = null) {
  return { data, status, error, computedAt: status === CellStatus.READY ? Date.now() : null };
}

function cloneCellValue(v) {
  if (v === null || v === undefined) return v;
  if (Array.isArray(v)) return v.map(cloneCellValue);
  if (typeof v === 'object') {
    const out = {};
    for (const k of Object.keys(v)) out[k] = cloneCellValue(v[k]);
    return out;
  }
  return v;
}

// =============================================================================
// Sheet parser — minimal YAML subset for Quilt sheets.
// We support the document format we ship in examples/.
//   id, title, description (block scalar), version, cells (list of objects).
//   Each cell: id, kind, value, expr, code, endpoint, source, default, deps.
//   Block scalars (|) for multi-line strings.
//   No anchors, no flow-style maps, no !!tags — keep it simple.
// =============================================================================

function parseSheet(yaml) {
  const sheet = { cells: [], title: null, description: null, version: null };
  const lines = yaml.split('\n');

  // Walk through lines, tracking current top-level key.
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line || line.match(/^\s*#/)) { i++; continue; }

    // Top-level key.
    const topM = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (topM) {
      const key = topM[1];
      let v = topM[2].trim();
      if (v === '' || v === '|') {
        // Block scalar or list follows.
        if (key === 'cells') {
          i++;
          sheet.cells = readCells(lines, i);
          // skip past the cells block
          i = skipCellsBlock(lines, i);
          continue;
        }
        if (v === '|') {
          i++;
          const block = [];
          while (i < lines.length && (lines[i].startsWith('  ') || lines[i] === '')) {
            block.push(lines[i].replace(/^  /, ''));
            i++;
          }
          sheet[key] = block.join('\n').replace(/\n+$/, '');
          continue;
        }
        // Empty value: just skip
        i++;
        continue;
      }
      // Scalar value.
      sheet[key] = coerceScalar(v);
      i++;
      continue;
    }
    i++;
  }
  return sheet;
}

function coerceScalar(v) {
  if (v === '~' || v === 'null' || v === '') return null;
  if (v === 'true') return true;
  if (v === 'false') return false;
  if (/^-?\d+$/.test(v)) return Number(v);
  if (/^-?\d+\.\d+$/.test(v)) return Number(v);
  // Escapes: \\ and \" inside double quotes, '' inside single ones. Others,
  // like \n, are left for the formula they are usually part of.
  if (v.length > 1 && v.startsWith('"') && v.endsWith('"')) return v.slice(1, -1).replace(/\\([\\"])/g, '$1');
  if (v.length > 1 && v.startsWith("'") && v.endsWith("'")) return v.slice(1, -1).replace(/''/g, "'");
  if (v.startsWith('{') && v.endsWith('}')) {
    return parseFlowMap(v);
  }
  if (v.startsWith('[') && v.endsWith(']')) {
    return parseInlineList(v);
  }
  return v;
}

// The parts of `a, "b, c", [d, e]`: split at commas, but not inside quotes or
// brackets.
function splitFlow(inner) {
  const parts = [];
  let depth = 0, cur = '', inStr = null;
  for (const c of inner) {
    if (inStr) {
      cur += c;
      if (c === inStr) inStr = null;
    } else if (c === '"' || c === "'") {
      cur += c;
      inStr = c;
    } else if (c === '{' || c === '[') { depth++; cur += c; }
    else if (c === '}' || c === ']') { depth--; cur += c; }
    else if (c === ',' && depth === 0) { parts.push(cur); cur = ''; }
    else cur += c;
  }
  if (cur.trim()) parts.push(cur);
  return parts.map(p => p.trim());
}

function parseFlowMap(v) {
  // Inline map: { key: value, key: value }
  const obj = {};
  for (const part of splitFlow(v.slice(1, -1))) {
    const colonAt = part.indexOf(':');
    if (colonAt === -1) continue;
    obj[part.slice(0, colonAt).trim()] = coerceScalar(part.slice(colonAt + 1).trim());
  }
  return obj;
}

function parseInlineList(v) {
  // Inline list: [a, "b, c", [1, 2]]
  return splitFlow(v.slice(1, -1)).map(coerceScalar);
}

function skipCellsBlock(lines, i) {
  while (i < lines.length) {
    const line = lines[i];
    if (line.match(/^[A-Za-z_]/) && line.match(/^[\w-]+:/)) return i; // back at top level
    i++;
  }
  return i;
}

function readCells(lines, start) {
  const cells = [];
  let i = start;
  while (i < lines.length) {
    const line = lines[i];
    if (line.match(/^\s*#/)) { i++; continue; }
    // New top-level key — stop.
    if (line.match(/^[A-Za-z_][\w-]*:\s*/)) break;
    // Empty line.
    if (line.trim() === '') { i++; continue; }
    // Cell start: "  - id: foo"
    const cellStart = line.match(/^\s*-\s+id:\s*(.*)$/);
    if (cellStart) {
      const cell = { id: cellStart[1].trim().replace(/^["']|["']$/g, ''), kind: 'value' };
      i++;
      // Read sub-keys.
      while (i < lines.length) {
        const sub = lines[i];
        if (sub.trim() === '') { i++; continue; }
        if (sub.match(/^\s+-\s+id:/)) break; // next cell
        if (sub.match(/^[A-Za-z_][\w-]*:/)) break; // top-level key
        const m = sub.match(/^    (\w+):\s*(.*)$/);
        if (!m) { i++; continue; }
        const k = m[1];
        let v = m[2].trim();
        // A block has already moved on to the line after it.
        let pastBlock = false;
        // Block list: a `key:` followed by `  - item` lines.
        // Example:
        //   rules:
        //     - when: "..."
        //       route: { ... }
        //     - when: "..."
        if (v === '' && lines[i + 1] && lines[i + 1].match(/^      -\s+/)) {
          i++;
          const items = [];
          while (i < lines.length && lines[i].match(/^      -\s+/)) {
            const itemLines = [lines[i].replace(/^      -\s+/, '')];
            i++;
            while (i < lines.length && (lines[i].startsWith('        ') || lines[i] === '')) {
              if (lines[i] === '') break;
              itemLines.push(lines[i].replace(/^        /, ''));
              i++;
            }
            // `key: value` lines make an object; anything else is a value.
            items.push(/^\w+:(\s|$)/.test(itemLines[0])
              ? parseObject(itemLines)
              : coerceScalar(itemLines.join(' ').trim()));
          }
          v = items;
          pastBlock = true;
        } else if (v === '' || v === '|') {
          // block scalar (multi-line)
          i++;
          const block = [];
          while (i < lines.length) {
            const b = lines[i];
            if (b === '' || b.startsWith('      ')) {
              block.push(b.replace(/^      /, ''));
              i++;
            } else if (b.match(/^\s*-\s+id:/)) {
              break;
            } else if (b.match(/^    \w+:/) || b.match(/^[A-Za-z_][\w-]*:/)) {
              break;
            } else {
              break;
            }
          }
          const filled = block.filter(b => b.trim() !== '');
          // After a bare `key:`, lines of `name: value` are a map.
          v = v === '' && filled.length && filled.every(b => /^\w+:\s+\S/.test(b))
            ? parseObject(filled)
            : block.join('\n').replace(/\n+$/, '');
          pastBlock = true;
        } else {
          v = coerceScalar(v);
        }
        cell[k] = v;
        if (!pastBlock) i++;
      }
      cells.push(cell);
      continue;
    }
    i++;
  }
  return cells;
}

function parseObject(lines) {
  // Parse a list of "key: value" lines into an object. Handles
  // inline flow-style maps like `{ cell: greeting.formal }`.
  const obj = {};
  for (const raw of lines) {
    const m = raw.match(/^(\w+):\s*(.*)$/);
    if (!m) continue;
    const k = m[1];
    const v = m[2].trim();
    obj[k] = coerceScalar(v);
  }
  return obj;
}

// =============================================================================
// Formula engine
// =============================================================================

// The text with everything inside quotes blanked out, position for position,
// so that a word in a sentence is not taken for a cell. The code in `${...}`
// stays.
function maskStrings(text) {
  let out = '', quote = null, depth = 0;
  const outer = [];
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === '\\') { out += i + 1 < text.length ? '  ' : ' '; i++; }
      else if (c === quote) { quote = null; out += c; }
      else if (quote === '`' && c === '$' && text[i + 1] === '{') {
        out += '${'; i++; outer.push(depth); depth = 0; quote = null;
      } else out += ' ';
      continue;
    }
    if (c === '"' || c === "'" || c === '`') quote = c;
    else if (c === '{') depth++;
    else if (c === '}') {
      if (depth === 0 && outer.length) { quote = '`'; depth = outer.pop(); }
      else depth--;
    }
    out += c;
  }
  return out;
}

// Where a formula names cells: [{ id, start }], left to right, the longest id
// when several start at one place. Only pieces of text between two edges of
// words are looked up, so the cost depends on the formula and not on how many
// cells the sheet has. The cell itself is not looked for: in a cell called
// `input.length`, `input.length` is a property of `input`.
function findNames(text, known, longest, selfId) {
  const code = maskStrings(text);
  const word = (i) => i >= 0 && i < code.length && /[A-Za-z0-9_$]/.test(code[i]);
  const ends = [];
  for (let i = 1; i <= code.length; i++) if (!word(i)) ends.push(i);
  const found = [];
  let first = 0;
  for (let start = 0; start < code.length; start++) {
    while (first < ends.length && ends[first] <= start) first++;
    if (word(start - 1)) continue;
    // `x.total` is a property of x; `...total` is the cell, spread out.
    if (code[start - 1] === '.' && code.slice(start - 3, start) !== '...') continue;
    let last = first;
    while (last < ends.length && ends[last] - start <= longest) last++;
    for (let e = last - 1; e >= first; e--) {
      const id = code.slice(start, ends[e]);
      if (id === selfId || !known.has(id)) continue;
      // The key in `{ total: 1 }` is not the cell either.
      if (/[{,]\s*$/.test(code.slice(0, start)) && /^\s*:/.test(code.slice(ends[e]))) break;
      found.push({ id, start });
      start = ends[e] - 1;
      break;
    }
  }
  return found;
}

// The cells a formula reads: those it names, and `cells["id"]` or `cells.id`.
function cellsReadBy(text, known, longest, selfId) {
  const ids = new Set(findNames(text, known, longest, selfId).map(n => n.id));
  if (/\bcells\b/.test(text)) {
    for (const m of text.matchAll(/\bcells\s*(?:\[\s*(["'`])(.*?)\1\s*\]|\.([A-Za-z_$][\w$]*))/g)) {
      const id = m[2] !== undefined ? m[2] : m[3];
      if (known.has(id)) ids.add(id);
    }
  }
  return ids;
}

const FORMULA_GIVEN = ['cells', 'abs', 'min', 'max', 'clamp', 'caller'];

// Can this id be a variable? `total` can; `net.monthly`, `a-b` and `class`
// cannot, and neither can a name the formula is given anyway.
function canBeVariable(id) {
  if (!/^[A-Za-z_$][\w$]*$/.test(id) || FORMULA_GIVEN.includes(id)) return false;
  try { new Function(id, ''); return true; } catch { return false; }
}

// Cells become variables of the function, and JavaScript does the rest:
// strings, `[...names]`, `{ length: length }` and `b => b.owes` mean what they
// say. Only ids that cannot be variables are written as `cells["id"]`.
function compileFormula(expr, known, longest, selfId) {
  const body = expr.startsWith('=') ? expr.slice(1) : expr;
  const variables = new Set();
  let out = '', at = 0;
  for (const { id, start } of findNames(body, known, longest, selfId)) {
    if (canBeVariable(id)) { variables.add(id); continue; }
    // `abs(x)` is the helper even when a cell is called abs.
    if (body[start + id.length] === '(' && FORMULA_GIVEN.includes(id)) continue;
    out += body.slice(at, start) + `cells[${JSON.stringify(id)}]`;
    at = start + id.length;
  }
  const names = [...variables];
  return { names, fn: new Function(...FORMULA_GIVEN, ...names, `return (${out + body.slice(at)});`) };
}

// `fresh` holds the formulas this one reads, worked out for this caller.
function evalFormula(cell, ctx, allCells, longest, fresh) {
  const expr = cell.def.expr || '';
  let compiled;
  try {
    compiled = compileFormula(expr, allCells, longest, cell.id);
  } catch (err) {
    // `undefined`, not `null`: a sum over it is then NaN, which shows, where
    // null would count as 0.
    return { data: undefined, status: CellStatus.ERROR, error: { message: String(err.message || err) }, computedAt: null };
  }
  const read = (id) => (fresh.get(id) || allCells.get(id).value).data;
  // A formula that says `cells` itself may look at any of them; the others
  // read only the cells they name.
  const cellsObj = {};
  for (const id of /\bcells\b/.test(expr) ? allCells.keys() : cellsReadBy(expr, allCells, longest, cell.id)) {
    cellsObj[id] = read(id);
  }
  const proxy = new Proxy(cellsObj, {
    get(t, p) { return typeof p === 'string' && p in t ? t[p] : undefined; },
    has(t, p) { return typeof p === 'string' && p in t; },
  });
  const caller = ctx || {};
  try {
    const data = compiled.fn(proxy, Math.abs, Math.min, Math.max,
      (n, lo, hi) => Math.min(Math.max(n, lo), hi), caller, ...compiled.names.map(read));
    return makeCellValue(data);
  } catch (err) {
    return { data: null, status: CellStatus.ERROR, error: { message: String(err.message || err) }, computedAt: null };
  }
}

// =============================================================================
// Program cell — JS expression or block, async. We use AsyncFunction
// so the user can `await` things. The script gets `runtime` with
// .get/.set/.call/.list and `input` (the call input) and `caller`.
// =============================================================================

async function evalProgram(cell, ctx, input, engine) {
  const code = cell.def.code || '';
  // Pre-evaluate any formula/program dependencies so they're cached
  // before the program runs. This is best-effort; we don't await any
  // top-level await errors that aren't related to the dep itself.
  for (const dep of cell.dependencies) {
    const depCell = engine.cells.get(dep);
    if (depCell && (depCell.def.kind === 'formula' || depCell.def.kind === 'program' || depCell.def.kind === 'value' || depCell.def.kind === 'sensor')) {
      try { await engine.get(dep, ctx); } catch { /* ignore */ }
    }
  }
  try {
    const fn = new Function('runtime', 'input', 'caller',
      `return (async () => { ${code} })();`);
    const runtime = makeProgramRuntime(engine, ctx);
    const result = await fn(runtime, input ?? null, ctx || {});
    return makeCellValue(result === undefined ? null : result);
  } catch (err) {
    return { data: null, status: CellStatus.ERROR, error: { message: String(err.message || err) }, computedAt: null };
  }
}

function makeProgramRuntime(engine, ctx) {
  return {
    get(id) {
      // Synchronous read from the last known value.
      const c = engine.cells.get(id);
      if (!c) return undefined;
      return c.value;
    },
    async set(id, value) {
      await engine.set(id, value, ctx);
      return true;
    },
    async call(id, input) {
      return await engine.call(id, input, ctx);
    },
    list() {
      return engine.listCells().map(c => c.id);
    },
  };
}

// =============================================================================
// Router cell — picks a destination by evaluating rule conditions.
// =============================================================================

async function evalRouter(cell, ctx, input, engine) {
  for (const rule of (cell.def.rules || [])) {
    if (evalRuleCondition(rule.when, ctx, input, engine)) {
      const route = rule.route;
      if (typeof route === 'string') {
        return await engine.call(route, input, ctx);
      } else if (route && typeof route === 'object') {
        if (route.value !== undefined) return makeCellValue(route.value);
        if (route.cell) return await engine.call(route.cell, input, ctx);
        if (route.model) return makeCellValue({ model: route.model, note: 'model swap (not implemented in lite)' });
      }
    }
  }
  return makeCellValue(input ?? null);
}

function evalRuleCondition(when, ctx, input, engine) {
  if (!when) return false;
  const w = when.trim();
  if (w === 'true') return true;
  if (w === 'false') return false;
  // caller.row > N, caller.row == 'X', input == X
  let m = w.match(/^caller\.row\s*([<>=!]+)\s*(.+)$/);
  if (m) {
    const op = m[1];
    const rhs = JSON.parse(m[2].replace(/'/g, '"'));
    return compare(ctx.row, op, rhs);
  }
  m = w.match(/^caller\.column\s*([<>=!]+)\s*(.+)$/);
  if (m) {
    const op = m[1];
    const rhs = JSON.parse(m[2].replace(/'/g, '"'));
    return compare(ctx.column, op, rhs);
  }
  m = w.match(/^input\s*([<>=!]+)\s*(.+)$/);
  if (m) {
    const op = m[1];
    const rhs = JSON.parse(m[2].replace(/'/g, '"'));
    return compare(input, op, rhs);
  }
  // .includes / .equals
  if (w.includes('.includes(')) {
    const [obj, val] = w.split('.includes(');
    const v = val.replace(/\)$/, '').replace(/'/g, '');
    const target = obj.includes('caller.row') ? ctx.row : null;
    if (Array.isArray(target)) return target.includes(v);
  }
  // bare id (cell truthy?)
  const cell = engine.cells.get(w);
  if (cell) return Boolean(cell.value.data);
  return false;
}

function compare(a, op, b) {
  if (op === '==') return a == b;
  if (op === '!=') return a != b;
  if (op === '>') return a > b;
  if (op === '<') return a < b;
  if (op === '>=') return a >= b;
  if (op === '<=') return a <= b;
  return false;
}

// =============================================================================
// API cell — fetches the endpoint. In the browser, we use the
// global `fetch`. Real-world deployments would proxy through a
// CORS-friendly backend; for demo, we handle the `model:` and
// `mcp://` pseudo-endpoints and try fetch for everything else.
// =============================================================================

async function evalApi(cell, ctx, input) {
  const ep = cell.def.endpoint || '';
  const method = (cell.def.method || 'GET').toUpperCase();
  if (ep.startsWith('model:')) {
    return makeCellValue({ model: ep.slice(6), note: 'model endpoint (synthetic in lite)' });
  }
  if (ep.startsWith('mcp://')) {
    return makeCellValue({ mcp: ep.slice(6), note: 'mcp endpoint (synthetic in lite)' });
  }
  try {
    const res = await fetch(ep, {
      method,
      headers: { 'content-type': 'application/json', ...(cell.def.headers || {}) },
      body: (method === 'GET' || method === 'HEAD') ? undefined : JSON.stringify(input),
    });
    const text = await res.text();
    let body;
    try { body = JSON.parse(text); } catch { body = text; }
    return makeCellValue({ status: res.status, body });
  } catch (err) {
    return { data: null, status: CellStatus.ERROR, error: { message: 'fetch: ' + err.message }, computedAt: null };
  }
}

// =============================================================================
// Engine
// =============================================================================

class QuiltLite {
  constructor(id) {
    this.id = id || 'quilt';
    this.cells = new Map();
    this.subscriptions = new Map();
    this._subCounter = 0;
    this._longestId = 0;
  }

  defineCell(def) {
    if (this.cells.has(def.id)) throw new Error(`cell already defined: ${def.id}`);
    let initial = { data: undefined, status: CellStatus.IDLE, error: null, computedAt: null };
    if (def.value !== undefined) {
      initial = makeCellValue(cloneCellValue(def.value));
    } else if (def.kind === 'sensor' && def.default !== undefined) {
      initial = makeCellValue(cloneCellValue(def.default));
    }
    const cell = makeCell(def.id, def);
    cell.value = initial;
    this.cells.set(def.id, cell);
    this._longestId = Math.max(this._longestId, String(def.id).length);
    return cell;
  }

  loadSheet(sheet) {
    this.cells.clear();
    for (const def of sheet.cells) this.defineCell(def);
    // First pass: register explicit deps.
    for (const cell of this.cells.values()) {
      for (const dep of (cell.def.deps || [])) this._addDep(cell.id, dep);
    }
    // Second pass: auto-detect formula deps from the expression.
    for (const cell of this.cells.values()) {
      if (cell.def.kind === 'formula' && cell.def.expr) {
        this._autoDetectDeps(cell);
      }
    }
    // Third pass: auto-detect program deps from runtime.get('...') calls.
    for (const cell of this.cells.values()) {
      if (cell.def.kind === 'program' && cell.def.code) {
        this._autoDetectProgramDeps(cell);
      }
    }
  }

  _autoDetectProgramDeps(cell) {
    // Find all runtime.get("...") or runtime.get('...') or
    // runtime.set("...", ...) or runtime.call("...", ...) calls.
    const re = /runtime\.(get|set|call)\(\s*['"]([^'"]+)['"]/g;
    const seen = new Set();
    let m;
    while ((m = re.exec(cell.def.code || '')) !== null) {
      const id = m[2];
      if (id === cell.id) continue;
      if (seen.has(id)) continue;
      seen.add(id);
      if (this.cells.has(id)) this._addDep(cell.id, id);
    }
  }

  _autoDetectDeps(cell) {
    for (const id of cellsReadBy(cell.def.expr || '', this.cells, this._longestId, cell.id)) {
      if (id !== cell.id) this._addDep(cell.id, id);
    }
  }

  _addDep(from, to) {
    if (!this.cells.has(from) || !this.cells.has(to)) return;
    this.cells.get(from).dependencies.add(to);
    this.cells.get(to).dependents.add(from);
  }

  listCells() { return [...this.cells.values()]; }

  getCell(id) { return this.cells.get(id); }

  subscribe(cellId) {
    if (!this.cells.has(cellId)) throw new Error('cell not found: ' + cellId);
    const subId = 'sub-' + (++this._subCounter);
    const sub = { id: subId, cellId, callback: null };
    this.subscriptions.set(subId, sub);
    return sub;
  }

  unsubscribe(subId) { this.subscriptions.delete(subId); }

  subscribeAll(callback) {
    const subId = 'sub-all-' + (++this._subCounter);
    this.subscriptions.set(subId, { id: subId, cellId: '*', callback });
    return subId;
  }

  _notifyChange(cellId) {
    const cell = this.cells.get(cellId);
    if (!cell) return;
    const event = { cellId, newValue: cell.value };
    for (const [id, sub] of this.subscriptions) {
      if (sub.cellId === '*' || sub.cellId === cellId) {
        if (sub.callback) sub.callback(event);
      }
    }
  }

  async get(id, ctx) {
    ctx = ctx || {};
    const cell = this.cells.get(id);
    if (!cell) return { data: null, status: CellStatus.ERROR, error: { message: 'no such cell: ' + id }, computedAt: null };
    const fullCtx = { ...ctx, caller: cell.id };
    const key = JSON.stringify(fullCtx);
    if (cell.contextCache.has(key) && cell.contextCache.get(key).status === CellStatus.READY && !cell.contextCache.get(key).error) {
      // Return a fresh clone so callers can mutate freely.
      return cloneCellValue(cell.contextCache.get(key));
    }
    let result;
    switch (cell.def.kind) {
      case 'value': {
        // Use the latest known value (which set() updates), falling back to def.
        const data = cell.value.data !== undefined ? cell.value.data : cell.def.value;
        result = makeCellValue(cloneCellValue(data));
        break;
      }
      case 'formula': result = this._evalFormulaChain(cell, fullCtx); break;
      case 'api': result = await evalApi(cell, fullCtx, null); break;
      case 'program': result = await evalProgram(cell, fullCtx, null, this); break;
      case 'router': result = await evalRouter(cell, fullCtx, null, this); break;
      case 'sensor':
      case 'io':
      case 'listener':
        result = makeCellValue(cloneCellValue(cell.value.data));
        result.status = cell.value.status;
        result.error = cell.value.error;
        result.computedAt = cell.value.computedAt;
        break;
      default:
        result = { data: null, status: CellStatus.ERROR, error: { message: 'unknown kind: ' + cell.def.kind }, computedAt: null };
    }
    this._remember(cell, fullCtx, result);
    return cloneCellValue(result);
  }

  // Work out a formula, and first the formulas it needs. A list of steps
  // rather than functions calling each other, so a long chain does not run
  // out of stack, and a ring is noticed and named.
  _evalFormulaChain(cell, ctx) {
    const step = (c, fullCtx) => ({ cell: c, ctx: fullCtx, needs: [...c.dependencies], at: 0 });
    const path = [step(cell, ctx)];
    const open = new Set([cell.id]);
    const done = new Map();
    for (;;) {
      const top = path[path.length - 1];
      if (top.at < top.needs.length) {
        const id = top.needs[top.at++];
        const need = this.cells.get(id);
        if (!need || need.def.kind !== 'formula' || done.has(id)) continue;
        if (open.has(id)) {
          const ids = path.map(s => s.cell.id);
          const ring = [...ids.slice(ids.indexOf(id)), id].join(' -> ');
          const error = { data: null, status: CellStatus.ERROR, error: { message: 'circular reference: ' + ring }, computedAt: null };
          for (const s of path) this._remember(s.cell, s.ctx, error);
          return error;
        }
        const needCtx = { ...top.ctx, caller: id };
        const known = need.contextCache.get(JSON.stringify(needCtx));
        if (known && known.status === CellStatus.READY && !known.error) { done.set(id, known); continue; }
        open.add(id);
        path.push(step(need, needCtx));
        continue;
      }
      path.pop();
      open.delete(top.cell.id);
      const result = evalFormula(top.cell, top.ctx, this.cells, this._longestId, done);
      if (path.length === 0) return result;
      done.set(top.cell.id, result);
      this._remember(top.cell, top.ctx, result);
    }
  }

  _remember(cell, fullCtx, result) {
    cell.contextCache.set(JSON.stringify(fullCtx), result);
    cell.value = result;
    cell.lastContext = fullCtx;
  }

  async set(id, value, ctx) {
    const cell = this.cells.get(id);
    if (!cell) throw new Error('no such cell: ' + id);
    cell.value = makeCellValue(cloneCellValue(value));
    cell.contextCache.clear();
    this._notifyChange(id);
    // Invalidate transitive dependents — mark stale and clear caches.
    const stack = [...cell.dependents];
    const seen = new Set();
    while (stack.length) {
      const depId = stack.pop();
      if (seen.has(depId)) continue;
      seen.add(depId);
      const dep = this.cells.get(depId);
      if (dep) {
        dep.value = { data: null, status: CellStatus.STALE, error: null, computedAt: null };
        dep.contextCache.clear();
        for (const t of dep.dependents) stack.push(t);
      }
    }
  }

  async push(id, data) {
    return this.set(id, data);
  }

  async call(id, input, ctx) {
    return this.get(id, ctx);
  }

  // Serialize the engine state to a portable JSON object.
  static fromJSON(snapshot) {
    const e = new QuiltLite(snapshot.id);
    e.cells.clear();
    for (const c of snapshot.cells) {
      const cell = makeCell(c.id, c.def);
      cell.value = c.value;
      cell.contextCache = new Map(Object.entries(c.contextCache || {}));
      e.cells.set(c.id, cell);
      e._longestId = Math.max(e._longestId, String(c.id).length);
    }
    // Re-establish dep edges.
    for (const cell of e.cells.values()) {
      for (const depId of (cell.def.deps || [])) e._addDep(cell.id, depId);
    }
    for (const cell of e.cells.values()) {
      if (cell.def.kind === 'formula' && cell.def.expr) e._autoDetectDeps(cell);
    }
    return e;
  }

  // Serialize the engine state to a portable JSON object.
  toJSON() {
    return {
      id: this.id,
      cells: this.listCells().map(c => ({
        id: c.id,
        def: c.def,
        value: c.value,
        contextCache: Object.fromEntries(c.contextCache),
      })),
    };
  }
}

// =============================================================================
// Export
// =============================================================================

const QuiltLiteExports = { QuiltLite, parseSheet, CellStatus };
if (typeof module !== 'undefined' && module.exports) {
  module.exports = QuiltLiteExports;
}
if (typeof window !== 'undefined') {
  window.QuiltEngine = QuiltLite;
  window.QuiltLite = QuiltLite;
  window.parseSheet = parseSheet;
  window.CellStatus = CellStatus;
}

})();  // end IIFE
