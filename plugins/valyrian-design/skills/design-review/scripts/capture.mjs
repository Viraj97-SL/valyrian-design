#!/usr/bin/env node
// Opens a page in Chromium, takes screenshots and measures what source code cannot show.
// Usage: node capture.mjs <url-or-html-file> [options]
//   --out design/shots        where to write screenshots, report.json and summary.md
//   --scroll 0,12,25,45,60,80,100   scroll positions, in percent, for the visitor screenshots
//   --wait 1200               ms to let the page settle at each position
//   --cpu 4                   CPU slowdown while frame time is measured
//   --timing 4000             ms of scrolling to time at each width; 0 skips it
//   --budget weight=2000      make this limit an error; repeat or separate by commas (weight, hosts, shift, frame)
//   --visit-only              skip the four-width, reduced-motion, no-script and axe passes
//   --headed                  open a real window, which lets the browser use the GPU
// Exit code 1 if an error is found, 2 for a bad call or an unreachable page, 3 if Playwright is missing.
// Needs Playwright in the project or installed globally. axe-core is used when present.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { BUDGETS, judge, snap, summary, visit } from './visit.mjs';

const USAGE = 'Usage: node capture.mjs <url-or-html-file> [--out folder] [--scroll 0,50,100] [--wait ms] [--cpu n] [--timing ms] [--budget name=limit] [--visit-only] [--headed]';
const fail = (message) => { console.error(`${message}\n${USAGE}`); process.exit(2); };
const VALUED = ['--out', '--scroll', '--wait', '--cpu', '--timing', '--budget'];
const options = { '--out': 'design/shots', '--scroll': '0,12,25,45,60,80,100', '--wait': '1200', '--cpu': '4', '--timing': '4000' };
const budgets = {};
const flags = new Set();
let target;
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i += 1) {
  const arg = args[i];
  if (VALUED.includes(arg)) {
    const value = args[i += 1];
    if (value === undefined || value === '' || value.startsWith('--')) fail(`${arg} needs a value`);
    if (arg !== '--budget') { options[arg] = value; continue; }
    for (const pair of value.split(',')) {
      const [name, limit] = pair.split('=');
      if (!Object.hasOwn(BUDGETS, name) || !limit || !(Number(limit) >= 0)) fail(`Bad budget "${pair}". Known: ${Object.entries(BUDGETS).map(([k, v]) => `${k} (${v})`).join(', ')}`);
      budgets[name] = Number(limit);
    }
  } else if (arg === '--visit-only' || arg === '--headed') flags.add(arg);
  else if (arg.startsWith('--')) fail(`Unknown option ${arg}`);
  else target ??= arg;
}
const positions = options['--scroll'].split(',').map((n) => (n.trim() === '' ? NaN : Number(n)));
if (positions.some((n) => !(n >= 0 && n <= 100))) fail('--scroll takes percentages from 0 to 100');
const wait = Number(options['--wait']);
const cpu = Number(options['--cpu']);
const timing = Number(options['--timing']);
if (!(wait >= 0) || !(cpu >= 1) || !(timing >= 0)) fail('--wait and --timing must be 0 or more, --cpu 1 or more');
if (budgets.frame !== undefined && !timing) fail('A frame budget needs --timing above 0');
const out = resolve(options['--out']);
if (!target) fail('No page given');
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
// The flag lets WebGL pages draw on machines without a GPU instead of staying empty.
const browser = await chromium.launch({ headless: !flags.has('--headed'), args: ['--enable-unsafe-swiftshader'] });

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

if (!flags.has('--visit-only')) {
  for (const [name, width, height] of VIEWS) {
    const { context, page } = await open(width, height);
    await snap(page, { path: join(out, `${name}-first-screen.png`) });
    await scrollThrough(page);
    await snap(page, { path: join(out, `${name}-full.png`), fullPage: true });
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
        // Text that is still fading in would fail on contrast, so opening animations are taken to their end first.
        await page.evaluate(() => { for (const a of document.getAnimations()) if (a.timeline instanceof DocumentTimeline && a.effect?.getComputedTiming().endTime !== Infinity) a.finish(); });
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
    await snap(page, { path: join(out, `${name}.png`), fullPage: true });
    const hidden = (await page.evaluate(HIDDEN)) - hiddenNormally;
    if (hidden > 0) errors.push(`${name}: ${hidden} content element(s) stay invisible (motion.reduced)`);
    await context.close();
  }
}
const seen = await visit({ browser, url, out, positions, wait, cpu, timing }).catch((e) => { console.error(`Could not review ${url}: ${e.message.split('\n')[0]}`); process.exit(2); });
const judged = judge(seen, budgets);
errors.push(...judged.errors);
warnings.push(...judged.warnings);
await browser.close();

const report = { url, date: new Date().toISOString(), errors: [...new Set(errors)], warnings: [...new Set(warnings)], budgets, visit: seen };
writeFileSync(join(out, 'report.json'), `${JSON.stringify(report, null, 2)}\n`);
summary(report, join(out, 'summary.md'));
for (const e of report.errors) console.log(`error    ${e}`);
for (const w of report.warnings) console.log(`warning  ${w}`);
if (seen.graphics.software) console.log('\nnote     No real GPU: the page was drawn in software, so frame times are misleading.');
console.log(`\n${report.errors.length} errors, ${report.warnings.length} warnings. Screenshots, report.json and summary.md in ${out}`);
console.log(`Look at the contact sheets first: ${Object.values(seen.widths).map((w) => join(out, w.contactSheet)).join(' and ')}`);
console.log('Automated checks miss most design problems. Look at the screenshots.');
process.exitCode = report.errors.length ? 1 : 0;
