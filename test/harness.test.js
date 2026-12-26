// test/harness.test.js — Regression tests for the test harness itself.
//
// The browser suites used to be pinned to one machine: they required
// puppeteer from '/tmp/node_modules/puppeteer' and served the app from
// '/workspace/quilt-live'. On any other checkout — CI included — they died
// with MODULE_NOT_FOUND before running a single assertion. These checks
// keep the suite portable.
//
// Run with: node test/harness.test.js

const fs = require('fs');
const path = require('path');
const assert = require('assert');

const testDir = __dirname;
const repoRoot = path.join(__dirname, '..');
const browserSuites = ['browser.test.js', 'ui.test.js', 'e2e.test.js'];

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
  console.log('harness tests');

  await test('browser suites do not hard-code machine-local paths', () => {
    for (const file of browserSuites) {
      const src = fs.readFileSync(path.join(testDir, file), 'utf8');
      assert.ok(
        !src.includes('/tmp/node_modules'),
        file + ' must not require puppeteer from /tmp/node_modules'
      );
      assert.ok(!src.includes('/workspace/'), file + ' must not serve files from /workspace');
    }
  });

  await test('browser suites require puppeteer by package name', () => {
    for (const file of browserSuites) {
      const src = fs.readFileSync(path.join(testDir, file), 'utf8');
      assert.ok(src.includes("require('puppeteer')"), file + " must use require('puppeteer')");
    }
  });

  await test('puppeteer is installed and resolvable', () => {
    const resolved = require.resolve('puppeteer');
    assert.ok(resolved.length > 0, 'puppeteer must be resolvable from the repo');
  });

  await test('the browser suites serve the built app from the repository root', () => {
    const dist = path.join(repoRoot, 'dist', 'quilt-live.html');
    assert.ok(fs.existsSync(dist), 'dist/quilt-live.html is missing — run `npm run build`');
  });

  await test('the example sheets are reachable from the repository root', () => {
    const examplesDir = path.join(repoRoot, 'examples');
    const sheets = fs.readdirSync(examplesDir).filter((f) => f.endsWith('.yaml'));
    assert.ok(sheets.length > 0, 'examples directory must contain sheets');
  });

  console.log('\n' + (passed + failed) + ' tests: ' + passed + ' passed, ' + failed + ' failed');
  process.exit(failed === 0 ? 0 : 1);
})();
