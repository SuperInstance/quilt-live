// test/examples.test.js — Verify every .yaml in examples/ parses and runs.
// Run with: node test/examples.test.js

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const code = fs.readFileSync(path.join(__dirname, '..', 'src', 'engine.js'), 'utf8');
const sandbox = { module: { exports: {} }, exports: {} };
vm.createContext(sandbox);
vm.runInContext(code + '\n; this.__exports = module.exports;', sandbox);
const { QuiltLite, parseSheet } = sandbox.__exports;

const examplesDir = path.join(__dirname, '..', 'examples');
const files = fs.readdirSync(examplesDir).filter(f => f.endsWith('.yaml')).sort();

let passed = 0, failed = 0, skipped = 0;
const failures = [];

(async () => {
  console.log(`verifying ${files.length} example files\n`);

  for (const file of files) {
    const fullPath = path.join(examplesDir, file);
    const yaml = fs.readFileSync(fullPath, 'utf8');
    try {
      const sheet = parseSheet(yaml);
      if (!sheet.cells || sheet.cells.length === 0) {
        throw new Error('parsed sheet has no cells');
      }
      const e = new QuiltLite(sheet.id);
      e.loadSheet(sheet);
      // Try evaluating every formula and program cell. Errors are caught
      // per-cell, so a single bad cell doesn't fail the whole sheet.
      // We skip errors that are expected in a Node test environment
      // (no `fetch`, no `btoa`, etc.) — those are browser-only.
      const nodeEnvErrors = (msg) =>
        msg.includes('fetch is not defined') ||
        msg.includes('btoa is not defined') ||
        msg.includes('XMLHttpRequest') ||
        msg.includes('Network request failed') ||
        msg.includes('window is not defined') ||
        msg.includes('document is not defined');
      let cellErrors = 0;
      let envErrors = 0;
      const realErrors = [];
      for (const [id, cell] of e.cells) {
        try {
          await e.get(id);
        } catch (err) {
          const msg = String(err.message || err);
          if (nodeEnvErrors(msg)) { envErrors++; continue; }
          if (!msg.includes('await')) cellErrors++;
        }
        if (cell.value && cell.value.status === 'error' && cell.value.error) {
          const msg = cell.value.error.message || '';
          if (nodeEnvErrors(msg)) { envErrors++; continue; }
          cellErrors++;
          realErrors.push(`${id}: ${msg}`);
        }
      }
      const parts = [];
      if (cellErrors === 0) parts.push('✓');
      else parts.push(`⚠ ${cellErrors} cell errors`);
      if (envErrors > 0) parts.push(`${envErrors} env-expected (browser-only)`);
      const label = parts.join(' ');
      console.log(`  ${label.padEnd(40)} ${file}  (${sheet.cells.length} cells)`);
      if (realErrors.length > 0) {
        realErrors.forEach(e => console.log(`       ${e}`));
      }
      // Real errors fail; environment errors don't.
      if (cellErrors > 0) {
        failures.push({ file, err: `${cellErrors} cell errors` });
        failed++;
      } else {
        passed++;
      }
    } catch (err) {
      console.log(`  ✗ ${file}  — ${err.message}`);
      failures.push({ file, err: err.message });
      failed++;
    }
  }

  console.log(`\n${passed} verified, ${failed} failed, ${skipped} skipped`);
  if (failures.length) {
    console.log('\nFailures:');
    failures.forEach(f => console.log(`  ${f.file}: ${f.err}`));
  }
  process.exit(failed === 0 ? 0 : 1);
})();

