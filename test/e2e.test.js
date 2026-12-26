// test/e2e.test.js — End-to-end smoke test of Quilt Live.
// Verifies the full visitor journey:
//   1. Open the page
//   2. Dismiss onboarding
//   3. Open examples modal, load each
//   4. Add a new cell
//   5. Edit a value, verify reactivity
//   6. Save to cookie, reload, verify state preserved
//   7. Download .html, open it, verify state preserved

const fs = require('fs');
const path = require('path');
const http = require('http');
const puppeteer = require('puppeteer');

const dist = path.join(__dirname, '..', 'dist', 'quilt-live.html');
const examplesDir = path.join(__dirname, '..', 'examples');
const port = 8771;

(async () => {
  const server = http.createServer((req, res) => {
    let p = req.url.split('?')[0];
    if (p === '/quilt-live.html') p = '/dist/quilt-live.html';
    let abs = path.join(__dirname, '..', p);
    if (!fs.existsSync(abs)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': p.endsWith('.html') ? 'text/html' : 'text/plain' });
    res.end(fs.readFileSync(abs));
  });
  await new Promise(r => server.listen(port, r));
  const url = `http://localhost:${port}/quilt-live.html`;

  const browser = await puppeteer.launch({
    headless: true,
    // Lets a machine without puppeteer's bundled Chrome point at a local one.
    executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });
  const page = await browser.newPage();
  page.on('pageerror', err => console.log('PAGE ERROR:', err.message));
  page.on('console', msg => {
    if (msg.type() === 'error' && !msg.text().includes('favicon') && !msg.text().includes('Failed to load resource')) {
      console.log('CONSOLE ERROR:', msg.text());
    }
  });
  page.on('dialog', d => d.accept());

  let allOk = true;
  const expect = (cond, msg) => {
    if (!cond) { console.log('  ✗ ' + msg); allOk = false; }
    else { console.log('  ✓ ' + msg); }
  };

  console.log('1. Open the page');
  await page.goto(url, { waitUntil: 'load' });
  await new Promise(r => setTimeout(r, 500));
  expect(await page.$eval('.app', el => !!el), 'app container present');
  expect(await page.$eval('#onboarding', el => el.style.display), 'onboarding shown on first visit');

  console.log('\n2. Dismiss onboarding');
  await page.click('#btn-onboard-done');
  await new Promise(r => setTimeout(r, 200));
  const onboardHidden = await page.evaluate(() => document.getElementById('onboarding').style.display);
  expect(onboardHidden === 'none', 'onboarding hidden after click');

  console.log('\n3. Open examples modal');
  await page.click('#btn-examples');
  await new Promise(r => setTimeout(r, 300));
  const exampleCount = await page.$$eval('#examples-grid li', els => els.length);
  expect(exampleCount === 5, `examples modal shows 5 built-ins (got ${exampleCount})`);

  // Load each built-in
  const builtIns = ['Starter', 'Weather monitor', 'Habit tracker', 'Program cell demo', 'Caller-aware router'];
  for (let i = 0; i < builtIns.length; i++) {
    const name = builtIns[i];
    await page.evaluate(idx => document.querySelectorAll('#examples-grid li')[idx].click(), i);
    await new Promise(r => setTimeout(r, 500));
    const state = await page.evaluate(() => {
      const cells = Array.from(document.querySelectorAll('.cell'));
      const errors = cells.filter(c => {
        const s = c.querySelector('.status')?.textContent.trim();
        const v = c.querySelector('.value')?.textContent.trim();
        return s === 'error' || (v && v.startsWith('<error:'));
      });
      return { count: cells.length, errors: errors.length };
    });
    expect(state.count > 0, `${name} loaded (${state.count} cells)`);
    expect(state.errors === 0, `${name} has no cell errors (${state.errors} errors)`);
    // Re-open the modal
    await page.click('#btn-examples').catch(() => {});
    await new Promise(r => setTimeout(r, 200));
  }

  console.log('\n4. Add a new cell');
  // Make sure we're working with a clean state — load Starter fresh
  await page.click('#btn-examples').catch(() => {});
  await new Promise(r => setTimeout(r, 200));
  await page.evaluate(() => document.querySelectorAll('#examples-grid li')[0].click());
  await new Promise(r => setTimeout(r, 600));
  // Check engine state
  const before = await page.evaluate(() => ({
    cellCount: window.engine.cells.size,
    ids: [...window.engine.cells.keys()],
  }));
  console.log('  engine before add:', JSON.stringify(before));
  await page.click('#btn-add-cell');
  await new Promise(r => setTimeout(r, 200));
  await page.type('#new-id', 'e2e_test');
  await page.select('#new-kind', 'value');
  await page.type('#new-body', '99');
  await page.click('#btn-add-confirm');
  await new Promise(r => setTimeout(r, 300));
  const after = await page.evaluate(() => ({
    cellCount: window.engine.cells.size,
    ids: [...window.engine.cells.keys()],
    e2e: window.engine.getCell('e2e_test') ? window.engine.getCell('e2e_test').value : null,
  }));
  console.log('  engine after add:', JSON.stringify(after));
  const hasNewCell = after.e2e ? after.e2e.data : null;
  expect(hasNewCell === 99, `new cell e2e_test = 99 (got ${hasNewCell})`);

  console.log('\n5. Save to cookie + reload');
  await page.evaluate(() => {
    setCookie('quilt-live-consent', 'yes', 9999);
    saveToCookie();
  });
  await page.reload({ waitUntil: 'load' });
  await new Promise(r => setTimeout(r, 500));
  const afterReload = await page.evaluate(() => {
    const c = window.engine.getCell('e2e_test');
    return c ? c.value.data : null;
  });
  expect(afterReload === 99, `state preserved across reload (got ${afterReload})`);

  console.log('\n6. Download .html and reopen');
  const dlContent = await page.evaluate(() => {
    let blob = null;
    const origCreate = URL.createObjectURL;
    URL.createObjectURL = function(b) { blob = b; return origCreate(b); };
    const origClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function() {};
    downloadApp();
    HTMLAnchorElement.prototype.click = origClick;
    URL.createObjectURL = origCreate;
    return new Promise(r => {
      const reader = new FileReader();
      reader.onload = () => r(reader.result);
      reader.readAsText(blob);
    });
  });
  fs.writeFileSync('/tmp/quilt-e2e.html', dlContent);
  await page.goto('file:///tmp/quilt-e2e.html', { waitUntil: 'load' });
  await new Promise(r => setTimeout(r, 800));
  const downloadedState = await page.evaluate(() => {
    const c = window.engine.getCell('e2e_test');
    return c ? c.value.data : null;
  });
  expect(downloadedState === 99, `state preserved in downloaded .html (got ${downloadedState})`);

  console.log('\n7. Help modal works');
  await page.evaluate(() => openHelp());
  await new Promise(r => setTimeout(r, 200));
  const helpVisible = await page.evaluate(() => {
    const m = document.getElementById('modal-generic');
    return m && m.style.display === 'flex';
  });
  expect(helpVisible, 'help modal opens');

  console.log('\n8. Keyboard shortcut: ? opens help');
  await page.keyboard.press('Escape');
  await new Promise(r => setTimeout(r, 100));
  await page.keyboard.press('?');
  await new Promise(r => setTimeout(r, 200));
  const helpFromKey = await page.evaluate(() => {
    const m = document.getElementById('modal-generic');
    return m && m.style.display === 'flex';
  });
  expect(helpFromKey, 'help modal opens from ? key');

  await browser.close();
  server.close();

  console.log('\n' + (allOk ? '✓ ALL E2E TESTS PASSED' : '✗ SOME E2E TESTS FAILED'));
  process.exit(allOk ? 0 : 1);
})();
