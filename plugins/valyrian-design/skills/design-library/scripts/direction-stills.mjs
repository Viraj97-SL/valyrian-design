#!/usr/bin/env node
// Screenshots of each theme direction on the shared page, light beside dark, as review stills.
// Usage: node direction-stills.mjs OUTDIR [id ...] [--width 1100]   Needs Playwright with Chromium.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const assets = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets');
const { chromium } = createRequire('/')(`${execSync('npm root -g').toString().trim()}/playwright`);
const args = process.argv.slice(2);
const w = args.includes('--width') ? Number(args.splice(args.indexOf('--width'), 2)[1]) : 1100;
const [out, ...only] = args;
mkdirSync(out, { recursive: true });
const { directions } = JSON.parse(readFileSync(join(assets, 'directions.json')));
const browser = await chromium.launch();
const tmp = join(resolve(out), '_stills.html');
const url = (p) => pathToFileURL(join(assets, p)).href;
let problems = 0;
for (const d of directions) {
  if (only.length && !only.includes(d.id)) continue;
  for (const scheme of ['light', 'dark']) {
    const page = await browser.newPage({ viewport: { width: w, height: 800 }, reducedMotion: 'reduce' });
    page.on('pageerror', (e) => { problems++; console.error(e.message); });
    writeFileSync(tmp, `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="${url('../fonts/fonts.css')}"><link rel="stylesheet" href="${url('direction-tokens.css')}"><link rel="stylesheet" href="${url('directions.css')}"><style>body{margin:0}</style><div id="root"></div><script src="${url('demo-page.js')}"></script><script>const [c,p]=VD_CARDS['${d.id}'];root.innerHTML=vdPage('${d.id}',{scheme:'${scheme}',image:'${url(`materials/${d.palette}.webp`)}',caption:c,price:p})</script>`);
    await page.goto(pathToFileURL(tmp).href);
    await page.evaluate(() => document.fonts.ready);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (over > 0) { problems++; console.error(`${d.id} ${scheme}: ${over}px sideways scroll at ${w}`); }
    await page.screenshot({ path: join(out, `${d.id}-${scheme}.png`), fullPage: true });
    await page.close();
  }
  console.log(d.id);
}
rmSync(tmp, { force: true });
await browser.close();
process.exitCode = problems ? 1 : 0;
