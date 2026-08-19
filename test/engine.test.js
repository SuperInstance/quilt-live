// test/engine.test.js — Node test suite for the vanilla JS engine.
// Run with: node test/engine.test.js

const fs = require('fs');
const path = require('path');
const assert = require('assert');

// Load the engine by stripping browser globals and using vm.
const code = fs.readFileSync(path.join(__dirname, '..', 'src', 'engine.js'), 'utf8');
const sandbox = { module: { exports: {} }, exports: {} };
require('vm').createContext(sandbox);
const wrapped = code + '\n; this.__exports = module.exports;';
require('vm').runInContext(wrapped, sandbox);
const { QuiltLite, parseSheet, CellStatus } = sandbox.__exports;
const QuiltEngine = QuiltLite;

let passed = 0, failed = 0;
async function test(name, fn) {
  try {
    await fn();
    console.log('  ✓ ' + name);
    passed++;
  } catch (e) {
    console.log('  ✗ ' + name + ' — ' + e.message);
    failed++;
  }
}

(async () => {
  console.log('engine tests');

  // ============= Basics =============
  await test('define and get a value cell', async () => {
    const e = new QuiltEngine('t');
    e.defineCell({ id: 'a', kind: 'value', value: 42 });
    const v = await e.get('a');
    assert.strictEqual(v.data, 42);
    assert.strictEqual(v.status, CellStatus.READY);
  });

  await test('formula cell computes from value cells', async () => {
    const e = new QuiltEngine('t');
    e.defineCell({ id: 'a', kind: 'value', value: 10 });
    e.defineCell({ id: 'b', kind: 'value', value: 32 });
    e.defineCell({ id: 'sum', kind: 'formula', expr: '=a + b' });
    e._autoDetectDeps(e.getCell('sum'));
    const v = await e.get('sum');
    assert.strictEqual(v.data, 42);
  });

  await test('set propagates to dependents', async () => {
    const e = new QuiltEngine('t');
    e.defineCell({ id: 'a', kind: 'value', value: 1 });
    e.defineCell({ id: 'b', kind: 'value', value: 2 });
    e.defineCell({ id: 'sum', kind: 'formula', expr: '=a + b' });
    e._autoDetectDeps(e.getCell('sum'));
    let v = await e.get('sum');
    assert.strictEqual(v.data, 3);
    await e.set('a', 100);
    v = await e.get('sum');
    assert.strictEqual(v.data, 102);
  });

  await test('chained formulas recompute', async () => {
    const e = new QuiltEngine('t');
    e.defineCell({ id: 'a', kind: 'value', value: 1 });
    e.defineCell({ id: 'b', kind: 'value', value: 2 });
    e.defineCell({ id: 'sum', kind: 'formula', expr: '=a + b' });
    e.defineCell({ id: 'doubled', kind: 'formula', expr: '=sum * 2' });
    e._autoDetectDeps(e.getCell('sum'));
    e._autoDetectDeps(e.getCell('doubled'));
    let v = await e.get('doubled');
    assert.strictEqual(v.data, 6);
    await e.set('a', 10);
    v = await e.get('doubled');
    assert.strictEqual(v.data, 24);
  });

  await test('boolean formula works', async () => {
    const e = new QuiltEngine('t');
    e.defineCell({ id: 'a', kind: 'value', value: 5 });
    e.defineCell({ id: 'big', kind: 'formula', expr: '=a > 100' });
    e._autoDetectDeps(e.getCell('big'));
    const v = await e.get('big');
    assert.strictEqual(v.data, false);
  });

  await test('program cell executes JS', async () => {
    const e = new QuiltEngine('t');
    e.defineCell({ id: 'a', kind: 'value', value: 7 });
    e.defineCell({ id: 'doubled', kind: 'program', code: 'return runtime.get("a").data * 2;' });
    const v = await e.get('doubled');
    assert.strictEqual(v.data, 14);
  });

  await test('program cell can mutate via runtime.set', async () => {
    const e = new QuiltEngine('t');
    e.defineCell({ id: 'counter', kind: 'value', value: 0 });
    e.defineCell({ id: 'bump', kind: 'program', code: 'await runtime.set("counter", runtime.get("counter").data + 1); return runtime.get("counter").data;' });
    const v = await e.get('bump');
    assert.strictEqual(v.data, 1);
    const c = await e.get('counter');
    assert.strictEqual(c.data, 1);
  });

  await test('router picks destination by caller', async () => {
    const e = new QuiltEngine('t');
    e.defineCell({ id: 'premium', kind: 'value', value: 'p' });
    e.defineCell({ id: 'standard', kind: 'value', value: 's' });
    e.defineCell({ id: 'route', kind: 'router', rules: [
      { when: "caller.row == 'premium'", route: { cell: 'premium' } },
      { when: "caller.row == 'standard'", route: { cell: 'standard' } },
    ]});
    const v1 = await e.get('route', { row: 'premium' });
    assert.strictEqual(v1.data, 'p');
    const v2 = await e.get('route', { row: 'standard' });
    assert.strictEqual(v2.data, 's');
  });

  await test('subscribeAll fires on set', async () => {
    const e = new QuiltEngine('t');
    e.defineCell({ id: 'a', kind: 'value', value: 1 });
    let fired = 0;
    e.subscribeAll(() => { fired++; });
    await e.set('a', 2);
    assert.strictEqual(fired, 1);
  });

  await test('per-context memoization', async () => {
    const e = new QuiltEngine('t');
    e.defineCell({ id: 'route', kind: 'router', rules: [
      { when: "caller.row == 'a'", route: { value: 'A' } },
      { when: "caller.row == 'b'", route: { value: 'B' } },
    ]});
    const v1 = await e.get('route', { row: 'a' });
    const v2 = await e.get('route', { row: 'b' });
    const v1b = await e.get('route', { row: 'a' });
    assert.strictEqual(v1.data, 'A');
    assert.strictEqual(v2.data, 'B');
    assert.strictEqual(v1b.data, 'A');
    // Values should be deep-equal even though not reference-equal
    // (we always return a fresh clone so callers can mutate freely).
    assert.deepStrictEqual(v1, v1b);
  });

  await test('toJSON and fromJSON roundtrip', async () => {
    const e = new QuiltEngine('demo');
    e.defineCell({ id: 'a', kind: 'value', value: 42 });
    e.defineCell({ id: 'b', kind: 'formula', expr: '=a * 2' });
    e._autoDetectDeps(e.getCell('b'));
    const json = JSON.stringify(e.toJSON());
    const e2 = QuiltEngine.fromJSON(JSON.parse(json));
    const v = await e2.get('b');
    assert.strictEqual(v.data, 84);
  });

  await test('parseSheet handles the starter example', async () => {
    const yaml = `id: starter
cells:
  - id: a
    kind: value
    value: 10
  - id: b
    kind: value
    value: 32
  - id: sum
    kind: formula
    expr: "=a + b"
`;
    const sheet = parseSheet(yaml);
    assert.strictEqual(sheet.id, 'starter');
    assert.strictEqual(sheet.cells.length, 3);
    assert.strictEqual(sheet.cells[2].expr, '=a + b');
  });

  await test('parseSheet handles block scalars (multi-line code)', async () => {
    const yaml = `id: x
cells:
  - id: pg
    kind: program
    code: |
      const a = runtime.get("a").data;
      return a * 3;
`;
    const sheet = parseSheet(yaml);
    assert.ok(sheet.cells[0].code.includes('return a * 3;'));
  });

  await test('cloneCellValue deep-clones', async () => {
    const e = new QuiltEngine('t');
    e.defineCell({ id: 'a', kind: 'value', value: { x: 1, y: [1, 2, 3] } });
    const v1 = await e.get('a');
    v1.data.x = 999;
    const v2 = await e.get('a');
    assert.strictEqual(v2.data.x, 1);
  });

  await test('sensor cell has default', async () => {
    const e = new QuiltEngine('t');
    e.defineCell({ id: 's', kind: 'sensor', default: 22.5 });
    const v = await e.get('s');
    assert.strictEqual(v.data, 22.5);
  });

  await test('helper functions (abs, min, max, clamp)', async () => {
    const e = new QuiltEngine('t');
    e.defineCell({ id: 'x', kind: 'value', value: -10 });
    e.defineCell({ id: 'abs', kind: 'formula', expr: '=abs(x)' });
    e.defineCell({ id: 'mx', kind: 'value', value: 5 });
    e.defineCell({ id: 'big', kind: 'formula', expr: '=max(x, mx)' });
    e._autoDetectDeps(e.getCell('abs'));
    e._autoDetectDeps(e.getCell('big'));
    const va = await e.get('abs');
    const vb = await e.get('big');
    assert.strictEqual(va.data, 10);
    assert.strictEqual(vb.data, 5);
  });

  await test('loading sheet from YAML', async () => {
    const yaml = `id: tracker
title: "Habit tracker"
cells:
  - id: a
    kind: value
    value: 12
  - id: pct
    kind: formula
    expr: "=a / 30"
`;
    const sheet = parseSheet(yaml);
    const e = new QuiltEngine(sheet.id);
    e.loadSheet(sheet);
    const v = await e.get('pct');
    assert.strictEqual(v.data, 0.4);
  });

  // Done
  console.log('\n' + (passed + failed) + ' tests: ' + passed + ' passed, ' + failed + ' failed');
  process.exit(failed === 0 ? 0 : 1);
})();
