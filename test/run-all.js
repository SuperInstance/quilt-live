// test/run-all.js — Run all tests in sequence.
//   - engine.test.js      : 17 engine unit tests
//   - examples.test.js    : 54 examples verified
//   - browser.test.js     : real-browser end-to-end
//   - ui.test.js          : UI click-to-load
//   - e2e.test.js         : full visitor journey
//
// Run with: node test/run-all.js

const { execSync } = require('child_process');
const path = require('path');

const here = __dirname;
const tests = [
  'engine.test.js',
  'examples.test.js',
  'harness.test.js',
  'browser.test.js',
  'ui.test.js',
  'e2e.test.js',
];

let pass = 0, fail = 0;
for (const t of tests) {
  console.log('\n' + '='.repeat(60));
  console.log(`RUNNING ${t}`);
  console.log('='.repeat(60));
  try {
    execSync(`node ${path.join(here, t)}`, { stdio: 'inherit' });
    pass++;
  } catch (err) {
    console.log(`\n✗ ${t} FAILED`);
    fail++;
  }
}
console.log('\n' + '='.repeat(60));
console.log(`${pass} test files passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
