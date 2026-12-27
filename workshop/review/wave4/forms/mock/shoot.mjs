// node shoot.mjs <backplateDir> [piece ...]: writes ../<piece>-{1440,390,states}.webp, each under 200 KB.
import { createRequire } from 'node:module';
import { execFileSync, execSync } from 'node:child_process';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const { chromium } = createRequire('/')(execSync('npm root -g').toString().trim() + '/playwright');
const here = path.dirname(fileURLToPath(import.meta.url)), repo = path.resolve(here, '../../../../..');
const [bg, ...only] = process.argv.slice(2);
const roots = { bg: path.resolve(bg), assets: `${repo}/plugins/valyrian-design/skills/design-pieces/assets`, fonts: `${repo}/plugins/valyrian-design/skills/design-library/fonts`, m: here };
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };
const s = http.createServer((q, a) => {
  const [, top, ...rest] = decodeURIComponent(q.url.split('?')[0]).split('/'); const f = roots[top] && path.join(roots[top], path.normalize('/' + rest.join('/')));
  if (!f || !fs.existsSync(f)) { a.writeHead(404); return a.end(); }
  a.writeHead(200, { 'content-type': types[path.extname(f)] }); fs.createReadStream(f).pipe(a);
}).listen(0, '127.0.0.1');
await new Promise((r) => s.on('listening', r));
const b = await chromium.launch();
const pieces = only.length ? only : ['stay-diary', 'upload-folder', 'drawer-select', 'choice-sets', 'code-tiles', 'card-counter'];
for (const p of pieces) for (const [v, name, dsf] of [['d', '1440', 1.25], ['m', '390', 2], ['s', 'states', 1.25]]) {
  const page = await b.newPage({ viewport: { width: v === 'm' ? 390 : v === 's' ? 1200 : 1440, height: 300 }, deviceScaleFactor: dsf });
  page.on('pageerror', (e) => console.log('PAGE ERROR', p, v, e.message)); page.on('console', (m) => m.type() === 'error' && console.log('CONSOLE', p, v, m.text()));
  await page.goto(`http://127.0.0.1:${s.address().port}/m/mock.html?p=${p}&v=${v}`); await page.waitForSelector('body[data-ready]'); await page.waitForTimeout(500);
  const png = `${roots.bg}/shot-${p}-${name}.png`, out = path.join(here, '..', `${p}-${name}.webp`);
  await page.screenshot({ path: png, fullPage: true });
  for (let quality = 88; quality >= 40; quality -= 8) {
    execFileSync('/tmp/bpy/bin/python', ['-I', '-c', 'import sys;from PIL import Image;Image.open(sys.argv[1]).convert("RGB").save(sys.argv[2],"WEBP",quality=int(sys.argv[3]),method=6)', png, out, String(quality)]);
    if (fs.statSync(out).size < 200_000) break;
  }
  const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  console.log(p, name, Math.round(fs.statSync(out).size / 1024) + ' KB', over ? `overflow-x ${over}` : '');
  await page.close();
}
await b.close(); s.close();
