// The 1200x900 still of each hero. Usage: node stills.mjs <workDir> [id,...]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const { server } = await import(new URL('../../../../../scripts/serve.mjs', import.meta.url));
const [work, only] = process.argv.slice(2);
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const id of only?.split(',') ?? ['hero-paint-room', 'hero-ferry-window', 'hero-cider-flight', 'hero-move-sentence', 'hero-joiner-bench']) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  await page.goto(`http://127.0.0.1:${server.address().port}/plugins/valyrian-design/skills/design-pieces/assets/${id}/index.html`);
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${work}/${id}-still.png` });
  await page.close();
}
await browser.close();
server.close(); server.closeAllConnections();
