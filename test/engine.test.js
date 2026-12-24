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

  // ============= Shapes that used to be slow or wrong =============
  const ladder = (n, expr) => {
    const e = new QuiltEngine('t');
    const cells = [{ id: 'x0', kind: 'value', value: 1 }];
    for (let i = 1; i <= n; i++) cells.push({ id: 'x' + i, kind: 'formula', expr: expr(i) });
    e.loadSheet({ cells });
    return e;
  };

  await test('formulas in a ring are an error that names the ring', async () => {
    const e = ladder(3, i => (i === 1 ? 'x3 + 1' : `x${i - 1} + 1`));
    const v = await e.get('x1');
    assert.strictEqual(v.status, CellStatus.ERROR);
    assert.strictEqual(v.error.message, 'circular reference: x1 -> x3 -> x2 -> x1');
  });

  await test('a chain of 5000 formulas does not run out of stack', async () => {
    const e = ladder(5000, i => `x${i - 1} + 1`);
    assert.strictEqual((await e.get('x5000')).data, 5001);
    await e.set('x0', 10);
    assert.strictEqual((await e.get('x5000')).data, 5010);
  });

  await test('a formula is not tried against every id in the sheet', async () => {
    // Counted rather than timed: a clock makes a poor judge on a busy machine.
    const e = ladder(2000, () => 'x0 + 1');
    let asked = 0;
    const has = e.cells.has;
    e.cells.has = function (id) { asked++; return has.call(this, id); };
    e.cells.keys = () => { throw new Error('walked every cell'); };
    e._autoDetectDeps(e.getCell('x7'));
    assert.ok(asked < 20, `looked up ${asked} pieces`);
    assert.deepStrictEqual([...e.getCell('x7').dependencies], ['x0']);
  });

  await test('a formula that does not compile says so', async () => {
    const e = ladder(1, () => 'x0 +');
    const v = await e.get('x1');
    assert.strictEqual(v.status, CellStatus.ERROR);
    assert.ok(/Unexpected token/.test(v.error.message));
  });

  await test('a formula that looks at `cells` sees all of them', async () => {
    const e = ladder(3, i => (i === 3 ? 'Object.keys(cells).length' : 'x0'));
    assert.strictEqual((await e.get('x3')).data, 4);
  });

  // ============= What a formula means =============
  const sheetOf = (cells) => {
    const e = new QuiltEngine('t');
    e.loadSheet({ cells: Object.entries(cells).map(([id, x]) =>
      typeof x === 'string' && x[0] === '=' ? { id, kind: 'formula', expr: x } : { id, kind: 'value', value: x }) });
    return async (id, ctx) => {
      const v = await e.get(id, ctx);
      if (v.error) throw new Error(v.error.message);
      return JSON.parse(JSON.stringify(v.data)); // plain objects of this realm
    };
  };

  await test('names in strings are words, not cells', async () => {
    const get = sheetOf({ rate: 2, a: '="rate is " + rate', b: '=`rate ${rate} rate`', c: '=cells["rate"] + rate' });
    assert.strictEqual(await get('a'), 'rate is 2');
    assert.strictEqual(await get('b'), 'rate 2 rate');
    assert.strictEqual(await get('c'), 4);
  });

  await test('cells can be spread, called, used as keys and hidden by a parameter', async () => {
    const get = sheetOf({
      xs: [3, 1, 2], n: 2, twice: '=v => v * 2',
      top: '=Math.max(...xs)', called: '=twice(n)', key: '=({ n: n, xs })', hidden: '=xs.map(n => n + 1)',
    });
    assert.strictEqual(await get('top'), 3);
    assert.strictEqual(await get('called'), 4);
    assert.deepStrictEqual(await get('key'), { n: 2, xs: [3, 1, 2] });
    assert.deepStrictEqual(await get('hidden'), [4, 2, 3]);
  });

  await test('ids that cannot be variables, and a cell named after a property', async () => {
    const get = sheetOf({ 'net.monthly': 10, 'a-b': 3, abs: 7, net: { yearly: 1 }, word: 'quilt',
      sum: '=net.monthly + a-b + net.yearly', helper: '=abs(-2) + abs', 'word.length': '=word.length' });
    assert.strictEqual(await get('sum'), 14);
    assert.strictEqual(await get('helper'), 9);
    assert.strictEqual(await get('word.length'), 5);
  });

  await test('`x.length` waits for x when x is a formula', async () => {
    const get = sheetOf({ size: '=list.length', list: '=[1, 2, 3]' });
    assert.strictEqual(await get('size'), 3);
  });

  await test('two callers each get their own answer through a shared formula', async () => {
    const get = sheetOf({ mine: '=caller.row * 10', plus: '=mine + 1' });
    assert.strictEqual(await get('plus', { row: 1 }), 11);
    assert.strictEqual(await get('plus', { row: 2 }), 21);
    assert.strictEqual(await get('mine', { row: 1 }), 10);
    const e = sheetOf({ mine: '=caller.row * 10', b: '=mine + 1', c: '=mine + 2' });
    await e('b', { row: 1 }); await e('mine', { row: 2 });
    assert.strictEqual(await e('c', { row: 1 }), 12);
  });

  await test('the sheet reader: lists of lists, of objects and of words, maps, and the cell after them', async () => {
    const sheet = parseSheet(`id: t
cells:
  - id: grid
    value:
      - [1, 2]
      - [3, 4]
  - id: people
    value:
      - { name: "Ada, Lady", age: 36 }
      - { name: "Bob", tags: [a, "b, c"] }
  - id: words
    value:
      - one
      - "two: three"
  - id: map
    value:
      left: 1
      right: "x, y"
  - id: count
    kind: formula
    expr: "words[1].split(/\\\\s+/).length"
`);
    const got = JSON.parse(JSON.stringify(Object.fromEntries(sheet.cells.map(c => [c.id, c.value]))));
    assert.deepStrictEqual(got, {
      grid: [[1, 2], [3, 4]],
      people: [{ name: 'Ada, Lady', age: 36 }, { name: 'Bob', tags: ['a', 'b, c'] }],
      words: ['one', 'two: three'],
      map: { left: 1, right: 'x, y' },
    });
    const e = new QuiltEngine('t');
    e.loadSheet(sheet);
    assert.strictEqual((await e.get('count')).data, 2);
  });

  // Done
  console.log('\n' + (passed + failed) + ' tests: ' + passed + ' passed, ' + failed + ' failed');
  process.exit(failed === 0 ? 0 : 1);
})();
