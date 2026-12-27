#!/usr/bin/env node
// A picture of every slide, 1600 by 900. node scripts/shots.mjs deck.html outDir [count] [width] [height]
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { launch } from './browser.mjs';

const [file, out, count, width = 1600, height = 900] = process.argv.slice(2);
if (!out) throw new Error('usage: shots.mjs deck.html outDir [count] [width] [height]');
mkdirSync(out, { recursive: true });
const browser = await launch();
const page = await browser.newPage({ viewport: { width: Number(width), height: Number(height) } });
page.on('pageerror', (e) => console.error('PAGE ERROR', e.message));
await page.goto(pathToFileURL(resolve(file)).href);
await page.evaluate(() => document.fonts.ready);
const total = Math.min(Number(count) || Infinity, await page.locator('.slide').count());
for (let i = 1; i <= total; i += 1) {
  await page.evaluate((n) => { location.hash = String(n); }, i);
  await page.waitForTimeout(150);
  await page.screenshot({ path: join(out, `${String(i).padStart(2, '0')}.png`) });
}
await browser.close();
