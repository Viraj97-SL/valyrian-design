// Takes a small picture of every demo for the showcase. Needs Playwright. Usage: node scripts/build-thumbs.mjs [id ...]
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { catalog } from './build-showcase.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const req = createRequire(import.meta.url);
let pw;
try { pw = req('playwright'); } catch { pw = req(join(execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim(), 'playwright')); }
const only = process.argv.slice(2);
const queue = catalog().filter((i) => !only.length || only.includes(i.id));
const browser = await pw.chromium.launch();
await Promise.all([1, 2, 3, 4].map(async () => {
  for (let i = queue.shift(); i; i = queue.shift()) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 0.5 });
    await page.goto(pathToFileURL(root + i.path).href);
    await page.waitForTimeout(3000);
    await page.screenshot({ path: `${root}showcase/${i.id}.jpg`, type: 'jpeg', quality: 82 });
    await page.close();
  }
}));
await browser.close();
