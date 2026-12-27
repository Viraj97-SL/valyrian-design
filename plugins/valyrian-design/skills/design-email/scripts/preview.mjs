#!/usr/bin/env node
// node preview.mjs [id ...] --out folder
// Pictures of each built email: 600 px, phone, dark and pictures off. Needs Playwright and Chromium.
// This is Chromium, not a mail program: it shows the design, not how Outlook or Gmail will draw it.
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join, normalize } from 'node:path';
import { ASSETS, SKILL, build, ids, load } from './build.mjs';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(join(execSync('npm root -g').toString().trim(), 'playwright'))); }

const args = process.argv.slice(2);
const at = args.indexOf('--out');
const out = at < 0 ? 'previews' : args.splice(at, 2)[1];
mkdirSync(out, { recursive: true });

const views = [
  { name: '600', width: 640, scale: 2 },
  { name: 'phone', width: 390, scale: 2 },
  { name: 'dark', width: 640, scale: 2, scheme: 'dark' },
  // Word-based Outlook with pictures blocked: no web fonts, only the alt text.
  { name: 'pictures-off', width: 640, scale: 2, blocked: true },
];
const types = { '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };

const browser = await chromium.launch();
for (const id of args.length ? args : ids()) {
  const { files } = await build(id, { out: join(out, '_built') });
  for (const v of views) {
    const page = await browser.newPage({ viewport: { width: v.width, height: 800 }, deviceScaleFactor: v.scale, colorScheme: v.scheme ?? 'light' });
    await page.route('**/*', (route) => {
      const url = route.request().url();
      if (url === 'https://example.com/preview') return route.fulfill({ contentType: 'text/html; charset=utf-8', body: files['email.html'] });
      const file = url.startsWith(ASSETS) ? join(SKILL, 'assets', normalize(`/${url.slice(ASSETS.length)}`)) : '';
      if (v.blocked || !file || !existsSync(file)) return route.abort();
      return route.fulfill({ contentType: types[extname(file)], body: readFileSync(file), headers: { 'access-control-allow-origin': '*' } });
    });
    await page.goto('https://example.com/preview', { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    const path = join(out, `${id}-${v.name}.png`);
    await page.screenshot({ path, fullPage: true });
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    console.log(`${path}${wide > 0 ? `  SIDEWAYS SCROLL ${wide}px` : ''}`);
    if (v.name === '600' && (await load(id)).printable) {
      // Chromium's printing, on A4. A mail program's own print command may lay it out differently.
      const pdf = await page.pdf({ path: join(out, `${id}-print.pdf`), format: 'A4', preferCSSPageSize: false });
      console.log(`${id}: prints on ${(pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length} page(s) of A4`);
    }
    await page.close();
  }
}
await browser.close();
