// test/ui.test.js — Test the actual UI click-to-load flow.
// Opens the dist, clicks each example in the modal, verifies the
// cells appear in the DOM and the formulas compute.

const fs = require('fs');
const path = require('path');
const http = require('http');
const puppeteer = require('puppeteer');

const examplesDir = path.join(__dirname, '..', 'examples');
const httpPort = 8767;

(async () => {
  const server = http.createServer((req, res) => {
    let p = req.url.split('?')[0];
    if (p === '/') p = '/index.html';
    if (p === '/quilt-live.html') p = '/dist/quilt-live.html';
    let abs = path.join(__dirname, '..', p);
    if (!fs.existsSync(abs)) { res.writeHead(404); res.end(); return; }
    const content = fs.readFileSync(abs);
    res.writeHead(200, { 'content-type': p.endsWith('.html') ? 'text/html' : 'text/plain' });
    res.end(content);
  });
  await new Promise(r => server.listen(httpPort, r));
  const url = `http://localhost:${httpPort}/quilt-live.html`;

  const browser = await puppeteer.launch({
    headless: true,
    // Lets a machine without puppeteer's bundled Chrome point at a local one.
    executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });
  const page = await browser.newPage();
  page.on('pageerror', err => console.log('  PAGE ERROR:', err.message));
  page.on('dialog', d => d.accept());
  await page.goto(url, { waitUntil: 'load' });
  await new Promise(r => setTimeout(r, 500));

  // Dismiss onboarding
  await page.click('#btn-onboard-done').catch(() => {});
  await new Promise(r => setTimeout(r, 200));

  // Open the examples modal
  await page.click('#btn-examples');
  await new Promise(r => setTimeout(r, 300));

  // Read the built-in example names (not the YAML files)
  const builtIns = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('#examples-grid li'))
      .map(el => el.querySelector('div')?.textContent);
  });
  console.log('built-in examples in UI:');
  builtIns.forEach((n, i) => console.log(`  ${i + 1}. ${n}`));

  // Click each built-in and verify it loads
  let passed = 0, failed = 0;
  for (let i = 0; i < builtIns.length; i++) {
    const name = builtIns[i];
    await page.evaluate(idx => {
      const items = document.querySelectorAll('#examples-grid li');
      items[idx].click();
    }, i);
    await new Promise(r => setTimeout(r, 600));

    const state = await page.evaluate(() => {
      const cells = Array.from(document.querySelectorAll('.cell'));
      return {
        count: cells.length,
        values: cells.slice(0, 5).map(c => ({
          id: c.querySelector('.id')?.textContent,
          status: c.querySelector('.status')?.textContent.trim(),
          value: c.querySelector('.value')?.textContent.trim() || c.querySelector('input.editor')?.value,
        })),
      };
    });
    const hasErrors = state.values.some(v => v.status === 'error' || (v.value && v.value.startsWith('<error:')));
    if (state.count === 0) {
      console.log(`  ✗ ${name}  — no cells rendered`);
      failed++;
    } else if (hasErrors) {
      const errs = state.values.filter(v => v.status === 'error' || (v.value && v.value.startsWith('<error:')));
      console.log(`  ✗ ${name}  — ${errs.length} cell errors in UI`);
      errs.forEach(e => console.log(`       ${e.id}: status=${e.status}, value=${e.value?.slice(0, 60)}`));
      failed++;
    } else {
      console.log(`  ✓ ${name}  — ${state.count} cells, first values:`);
      state.values.forEach(v => console.log(`       ${v.id}: ${v.value?.slice(0, 60)}`));
      passed++;
    }

    // Re-open the modal for the next iteration
    await page.click('#btn-examples').catch(() => {});
    await new Promise(r => setTimeout(r, 200));
  }

  await browser.close();
  server.close();

  console.log(`\n${passed}/${builtIns.length} UI examples working on click-to-load`);
  process.exit(failed === 0 ? 0 : 1);
})();
