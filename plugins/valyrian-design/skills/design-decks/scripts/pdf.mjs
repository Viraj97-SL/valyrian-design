#!/usr/bin/env node
// One page a slide, fonts inside, links live. node scripts/pdf.mjs deck.html [out.pdf] [--4x3]
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { launch } from './browser.mjs';

const args = process.argv.slice(2).filter((a) => a !== '--4x3');
const [file, out = file?.replace(/\.html$/, '.pdf')] = args;
if (!file) throw new Error('usage: pdf.mjs deck.html [out.pdf] [--4x3]');
const narrow = process.argv.includes('--4x3');
const browser = await launch();
try {
  const page = await browser.newPage({ viewport: { width: narrow ? 1200 : 1600, height: 900 } });
  await page.goto(`${pathToFileURL(resolve(file)).href}${narrow ? '?ratio=4:3' : ''}`);
  await page.evaluate(() => document.fonts.ready);
  await page.pdf({ path: resolve(out), printBackground: true, preferCSSPageSize: true });
  console.log(out);
} finally {
  await browser.close();
}
