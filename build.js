// build.js — inline the engine into index.html. Result: dist/quilt-live.html
// Run with: node build.js

const fs = require('fs');
const path = require('path');

const here = __dirname;
const enginePath = path.join(here, 'src', 'engine.js');
const htmlPath = path.join(here, 'index.html');
const distPath = path.join(here, 'dist', 'quilt-live.html');

const engine = fs.readFileSync(enginePath, 'utf8');
const html = fs.readFileSync(htmlPath, 'utf8');

if (!html.includes('__QUILT_ENGINE__')) {
  console.error('error: index.html missing __QUILT_ENGINE__ placeholder');
  process.exit(1);
}

let out = html.replace('__QUILT_ENGINE__', () => engine);

// Inject a stub boot-state script so downloadApp() can find and replace it.
const bootStub = '<scr' + 'ipt>window.__QUILT_BOOT_STATE__ = null;</scr' + 'ipt>';
out = out.replace(
  /<script>\s*\n?\s*\/\/ quilt-lite\.js/,
  () => bootStub + '\n<script>\n// quilt-lite.js'
);

fs.mkdirSync(path.dirname(distPath), { recursive: true });
fs.writeFileSync(distPath, out);

const bytes = fs.statSync(distPath).size;
console.log(`wrote ${distPath} (${(bytes / 1024).toFixed(1)} KB)`);
