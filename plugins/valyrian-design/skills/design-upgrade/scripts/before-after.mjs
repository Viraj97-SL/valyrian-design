#!/usr/bin/env node
// Photographs two versions of a site at the same sizes and sets them side by side.
//   node before-after.mjs <before> [<after>] [--out design/before-after] [--routes /,/prices.html]
//        [--widths 320,390,768,1440] [--column 720] [--dom]
// A route may end in #id to photograph that section. --column sets how wide each side of a pair is.
// This makes the pictures only. For overflow, contrast, scroll shots and the rest, run
// design-review's capture.mjs.
// <before> and <after> are folders (served here on 127.0.0.1) or http addresses of running servers.
// With one site it only photographs it, for the record taken before any change.
// --dom also saves the rendered HTML under <out>/dom/, which inventory.mjs can read for framework sites.
// Exit code: 0 done, 1 the after version has a script error or a failed request, 2 bad call, 3 no Playwright.
import { execFileSync } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, extname, join, resolve, sep } from 'node:path';

const args = process.argv.slice(2);
const options = { out: 'design/before-after', routes: '/', widths: '320,390,768,1440', column: '720' };
const sites = [];
for (let i = 0; i < args.length; i++) {
  const name = args[i].slice(2);
  if (args[i] === '--dom') options.dom = true;
  else if (args[i].startsWith('--') && name in options && args[i + 1]) options[name] = args[++i];
  else if (!args[i].startsWith('--')) sites.push(args[i]);
  else sites.push(null, null, null);
}
const widths = options.widths.split(',').map(Number);
const usable = (s) => /^https?:\/\//.test(s) || (existsSync(s) && statSync(s).isDirectory());
if (sites.length < 1 || sites.length > 2 || !sites.every((s) => s && usable(s)) || !widths.every((w) => w >= 200)) {
  console.error('Usage: node before-after.mjs <before-folder-or-url> [<after-folder-or-url>] [--out dir] [--routes /,/x.html] [--widths 390,1440] [--column px] [--dom]');
  process.exit(2);
}

const local = createRequire(join(process.cwd(), 'noop.js'));
function load(name) {
  try { return local.resolve(name); } catch { /* try global */ }
  try { return local.resolve(join(execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim(), name)); } catch { return null; }
}
const pw = load('playwright') ?? load('@playwright/test');
if (!pw) { console.error('Playwright not found. Ask before running: npm i -D playwright && npx playwright install chromium'); process.exit(3); }
const { chromium } = local(pw);

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.avif': 'image/avif', '.woff2': 'font/woff2', '.mp4': 'video/mp4' };
const servers = [];
async function serve(folder) {
  const root = resolve(folder);
  const server = createServer((req, res) => {
    let path;
    try { path = decodeURIComponent(req.url.split('?')[0]); } catch { path = '/'; }
    let file = join(root, path);
    if (file !== root && !file.startsWith(root + sep)) { res.writeHead(403); return res.end(); }
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    if (!existsSync(file)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream' });
    createReadStream(file).pipe(res);
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  servers.push(server);
  return `http://127.0.0.1:${server.address().port}`;
}

const out = resolve(options.out);
mkdirSync(out, { recursive: true });
const bases = await Promise.all(sites.map((s) => (/^https?:/.test(s) ? s.replace(/\/$/, '') : serve(s))));
const browser = await chromium.launch();
const problems = [];

async function shoot(base, route, width, label) {
  const context = await browser.newContext({ viewport: { width, height: width < 700 ? 844 : 900 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`script error: ${e.message}`));
  page.on('requestfailed', (r) => errors.push(`request failed: ${r.url()}`));
  page.on('response', (r) => r.status() >= 400 && errors.push(`HTTP ${r.status()}: ${r.url()}`));
  await page.goto(base + route, { waitUntil: 'networkidle' });
  await page.evaluate(async () => { // bring in lazy pictures
    for (let y = 0; y < Math.min(document.documentElement.scrollHeight, 30000); y += innerHeight * 0.7) { scrollTo({ top: y, behavior: 'instant' }); await new Promise((r) => setTimeout(r, 80)); }
    await document.fonts.ready;
    await Promise.all([...document.images].map((i) => i.decode().catch(() => {})));
    scrollTo({ top: 0, behavior: 'instant' });
  });
  await page.waitForTimeout(300);
  const anchor = route.split('#')[1];
  if (anchor) {
    await page.evaluate((id) => document.getElementById(id)?.scrollIntoView({ behavior: 'instant' }), anchor);
    await page.waitForTimeout(400);
  }
  const first = await page.screenshot();
  const full = await page.screenshot({ fullPage: true });
  if (options.dom && width === widths.at(-1)) {
    const file = join(out, 'dom', label, route.split('#')[0].replace(/\/$/, '/index.html'));
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, await page.content());
  }
  await context.close();
  for (const e of new Set(errors)) problems.push({ label, text: `${label} ${route} at ${width}px: ${e}` });
  return { first, full };
}

async function pair(name, before, after, width) {
  const context = await browser.newContext({ viewport: { width: 1200, height: 100 } }); // short, so the picture ends where the pages do
  const page = await context.newPage();
  const column = width < 700 ? width : Number(options.column);
  const cell = (label, data) => `<figure><figcaption>${label}</figcaption><img src="data:image/png;base64,${data.toString('base64')}"></figure>`;
  await page.setContent(`<style>body{margin:0;background:#202020;display:flex;gap:16px;padding:16px;align-items:flex-start;width:max-content;font:600 16px system-ui,sans-serif;color:#fff}figure{margin:0;width:${column}px}figcaption{padding:0 0 10px}img{width:100%;display:block}</style>${cell('Before', before)}${cell('After', after)}`, { waitUntil: 'load' });
  writeFileSync(join(out, name), await page.screenshot({ fullPage: true }));
  await context.close();
}

for (const route of options.routes.split(',')) {
  const slug = route.replace(/^\/#?|\.html?$|\/$/g, '').replace(/[^\w-]+/g, '-') || 'home';
  for (const width of widths) {
    const before = await shoot(bases[0], route, width, 'before');
    if (bases.length === 1) {
      for (const view of ['first', 'full']) writeFileSync(join(out, `${slug}-${width}-${view}.png`), before[view]);
      continue;
    }
    const after = await shoot(bases[1], route, width, 'after');
    for (const view of ['first', 'full']) await pair(`${slug}-${width}-${view}.png`, before[view], after[view], width);
  }
}
await browser.close();
for (const s of servers) { s.closeAllConnections(); s.close(); }
for (const p of problems) console.log(p.text);
console.log(`${bases.length === 1 ? 'Pictures' : 'Pairs'} written to ${out}. Open each one and look.`);
process.exitCode = problems.some((p) => p.label === 'after') ? 1 : 0;
