#!/usr/bin/env node
// Opens a page in Chromium, takes screenshots and measures what source code cannot show.
// Usage: node capture.mjs <url-or-html-file> [--out design/shots]
// Exit code 1 if an error is found, 2 for a bad call or an unreachable page, 3 if Playwright is missing.
// Needs Playwright in the project or installed globally. axe-core is used when present.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const outAt = args.indexOf('--out');
const out = resolve(outAt >= 0 ? args[outAt + 1] ?? '' : 'design/shots');
const target = args.find((a, i) => !a.startsWith('--') && (outAt < 0 || i !== outAt + 1));
if (!target || (outAt >= 0 && !args[outAt + 1])) { console.error('Usage: node capture.mjs <url-or-html-file> [--out folder]'); process.exit(2); }
const url = /^(?:https?|file):\/\//.test(target) ? target : existsSync(target) ? pathToFileURL(resolve(target)).href : null;
if (!url) { console.error(`Not an http(s) address or an existing file: ${target}`); process.exit(2); }

const local = createRequire(join(process.cwd(), 'noop.js'));
function load(name) {
  try { return local.resolve(name); } catch { /* try global */ }
  try { return createRequire(import.meta.url).resolve(name); } catch { /* try npm root */ }
  try { return local.resolve(join(execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim(), name)); } catch { return null; }
}
const pw = load('playwright') ?? load('@playwright/test');
if (!pw) { console.error('Playwright not found. Ask before running: npm i -D playwright && npx playwright install chromium'); process.exit(3); }
const { chromium } = local(pw);
const axe = load('axe-core');

const VIEWS = [['phone', 390, 844], ['tablet', 768, 1024], ['between', 900, 800], ['desktop', 1440, 900]];
const errors = [];
const warnings = [];
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();

async function open(width, height, options = {}) {
  const context = await browser.newContext({ viewport: { width, height }, ...options });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(`${width}px: script error: ${e.message}`));
  page.on('requestfailed', (r) => warnings.push(`${width}px: request failed: ${r.url()}`));
  const response = await page.goto(url, { waitUntil: 'load' }).catch((e) => { console.error(`Could not open ${url}: ${e.message.split('\n')[0]}`); process.exit(2); });
  if (response?.status() >= 400) { console.error(`Could not open ${url}: HTTP ${response.status()}`); process.exit(2); }
  if (options.javaScriptEnabled !== false) await page.evaluate(() => document.fonts.ready.then(() => true));
  return { context, page };
}
// Scroll through once so lazy images and reveals run before the full-page shot.
const scrollThrough = (page) => page.evaluate(async () => {
  for (let y = 0; y < Math.min(document.documentElement.scrollHeight, 40000); y += innerHeight * 0.8) { scrollTo({ top: y, behavior: 'instant' }); await new Promise((r) => setTimeout(r, 60)); }
  scrollTo({ top: 0, behavior: 'instant' });
  await new Promise((r) => setTimeout(r, 200));
});
const overflow = (page) => page.evaluate(() => {
  const root = document.documentElement;
  const w = root.clientWidth;
  if (root.scrollWidth <= w) return null;
  const style = (e) => getComputedStyle(e).overflowX;
  // Something inside its own scroller or clipping box is not what widens the page.
  const contained = (e) => { for (let n = e.parentElement; n && n !== document.body; n = n.parentElement) if (style(n) !== 'visible') return true; return false; };
  const all = [...document.body.querySelectorAll('*')].filter((e) => !contained(e));
  // Text can spill out of a box that itself fits, so fall back to the innermost box that is too full.
  const el = all.find((e) => e.getBoundingClientRect().right > w + 1) ?? all.findLast((e) => e.scrollWidth > e.clientWidth && e.clientWidth > 0);
  return { cut: [root, document.body].some((e) => /hidden|clip/.test(style(e))), first: el ? `<${el.tagName.toLowerCase()}${el.id ? ` id="${el.id}"` : ''}${typeof el.className === 'string' && el.className ? ` class="${el.className.slice(0, 60)}"` : ''}>` : 'unknown element' };
});
async function reportOverflow(page, width) {
  const wide = await overflow(page);
  if (wide?.cut) warnings.push(`${width}px: content wider than the page is cut off, first cause ${wide.first} (layout.reflow; fine if decorative)`);
  else if (wide) errors.push(`${width}px: page scrolls sideways, first cause ${wide.first} (layout.reflow)`);
}
// Counts text that is invisible at rest. An element still fading in, or tied to scroll position, is not counted.
const HIDDEN = () => [...document.body.querySelectorAll('h1,h2,h3,p,li,a,button,img')].filter((e) => {
  if (e.closest('[aria-hidden=true],[inert],[hidden],dialog,template,noscript')) return false;
  for (let n = e; n && n !== document.documentElement; n = n.parentElement) { const s = getComputedStyle(n); if (s.display === 'none' || s.visibility === 'hidden') return false; if (Number(s.opacity) < 0.05) return !n.getAnimations().some((a) => a.playState === 'running'); }
  return false;
}).length;
let hiddenNormally = 0;

for (const [name, width, height] of VIEWS) {
  const { context, page } = await open(width, height);
  await page.screenshot({ path: join(out, `${name}-first-screen.png`) });
  await scrollThrough(page);
  await page.screenshot({ path: join(out, `${name}-full.png`), fullPage: true });
  await reportOverflow(page, width);
  if (name === 'phone') {
    const small = await page.evaluate(() => [...document.querySelectorAll('a[href],button,input:not([type=hidden]),select,textarea,[role=button]')].filter((e) => {
      const b = e.getBoundingClientRect();
      const inline = e.tagName === 'A' && getComputedStyle(e).display === 'inline' && e.closest('p,li,dd,blockquote,figcaption');
      return b.width > 1 && b.height > 1 && getComputedStyle(e).visibility !== 'hidden' && !inline && !e.closest('label') && (b.width < 24 || b.height < 24);
    }).map((e) => `${(e.textContent.trim() || e.getAttribute('aria-label') || e.tagName).slice(0, 40)}`));
    for (const s of small) warnings.push(`phone: target under 24px: "${s}" (input.target-size; fine if spaced apart)`);
  }
  if (name === 'desktop') {
    hiddenNormally = await page.evaluate(HIDDEN);
    if (hiddenNormally) warnings.push(`desktop: ${hiddenNormally} content element(s) are invisible at rest (fine if they appear on hover or focus)`);
    const long = await page.evaluate(() => [...document.querySelectorAll('p')].filter((p) => p.innerText.trim().length > 160).filter((p) => {
      const range = document.createRange(); range.selectNodeContents(p);
      const lines = new Set([...range.getClientRects()].map((r) => Math.round(r.top / 4))).size;
      return lines > 1 && p.innerText.trim().length / lines > 85;
    }).length);
    if (long) warnings.push(`desktop: ${long} paragraph(s) run past about 85 characters a line (type.measure)`);
    if (axe) {
      await page.evaluate(readFileSync(axe, 'utf8')); // not a script tag, which a strict CSP would block
      const found = await page.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }).then((r) => r.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length}x, e.g. ${v.nodes[0].target.join(' ')})`)));
      for (const f of found) errors.push(`axe ${f}`);
    } else warnings.push('axe-core not found, so contrast and ARIA were not checked');
  }
  await context.close();
}
{
  const { context, page } = await open(320, 640);
  await reportOverflow(page, 320);
  await context.close();
}
// Without motion or without scripts, nothing more may be invisible than in the normal page.
for (const [name, options] of [['reduced-motion', { reducedMotion: 'reduce' }], ['no-script', { javaScriptEnabled: false }]]) {
  const { context, page } = await open(1440, 900, options);
  if (name === 'reduced-motion') {
    await scrollThrough(page);
    const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect?.getComputedTiming().iterations === Infinity).length);
    if (running) errors.push(`${running} endless animation(s) still run with reduced motion (motion.reduced)`);
  }
  await page.screenshot({ path: join(out, `${name}.png`), fullPage: true });
  const hidden = (await page.evaluate(HIDDEN)) - hiddenNormally;
  if (hidden > 0) errors.push(`${name}: ${hidden} content element(s) stay invisible (motion.reduced)`);
  await context.close();
}
await browser.close();

const report = { url, date: new Date().toISOString(), errors: [...new Set(errors)], warnings: [...new Set(warnings)] };
writeFileSync(join(out, 'report.json'), `${JSON.stringify(report, null, 2)}\n`);
for (const e of report.errors) console.log(`error    ${e}`);
for (const w of report.warnings) console.log(`warning  ${w}`);
console.log(`\n${report.errors.length} errors, ${report.warnings.length} warnings. Screenshots in ${out}`);
console.log('Automated checks miss most design problems. Look at the screenshots.');
process.exitCode = report.errors.length ? 1 : 0;
