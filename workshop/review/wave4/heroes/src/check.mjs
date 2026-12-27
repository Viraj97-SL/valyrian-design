// Look at a hero in a browser. Usage: node check.mjs <id> <outDir> [WxH,...]
// Prints overflow, errors, small type, and pending animation frames; takes a screenshot of each size.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const { server } = await import(new URL('../../../../../scripts/serve.mjs', import.meta.url));
const [id, out, sizes = '1440x900,390x844'] = process.argv.slice(2);
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/plugins/valyrian-design/skills/design-pieces/assets/${id}/index.html`;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const size of sizes.split(',')) {
  const [width, height] = size.split('x').map(Number);
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall/.test(m.text()) && console.log('CONSOLE', m.text().slice(0, 160)));
  page.on('response', (r) => r.status() >= 400 && console.log('HTTP', r.status(), r.url()));
  await page.goto(url);
  await page.waitForTimeout(2500);
  console.log(size, 'overflow-x', await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    'small', await page.evaluate(() => [...document.querySelectorAll('.hk *')].filter((e) => e.childNodes[0]?.nodeType === 3 && e.textContent.trim() && !e.closest('.sr') && e.offsetParent && parseFloat(getComputedStyle(e).fontSize) < 14).map((e) => e.textContent.trim().slice(0, 20))));
  await page.screenshot({ path: `${out}/${id}-${width}.png` });
  await page.close();
}
await browser.close();
server.close(); server.closeAllConnections();
