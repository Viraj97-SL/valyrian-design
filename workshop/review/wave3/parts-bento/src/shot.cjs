// node shot.cjs <outDir> <piece>[:width[:height[:query]]] ...   Serves the assets folder on a random local port.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const A = path.resolve(__dirname, '../../../../../plugins/valyrian-design/skills/design-pieces/assets'), [out, ...jobs] = process.argv.slice(2);
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(A, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.woff2': 'font/woff2' }[path.extname(f)] || 'text/plain' }); r.end(d); }); });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const job of jobs) {
    const [id, w = 1440, h = 900, query = ''] = job.split(':'); const p = await b.newPage({ viewport: { width: +w, height: +h } });
    p.on('console', m => { if (!/GL Driver/.test(m.text())) console.log(id, m.text().slice(0, 900)); }); p.on('pageerror', e => console.log(id, 'ERR', e.message.slice(0, 900)));
    await p.goto(`http://127.0.0.1:${srv.address().port}/${id}/index.html?${query}`);
    try { await p.waitForFunction(() => document.querySelector('[data-ready]'), null, { timeout: 90000 }); await p.waitForTimeout(400);
      await p.screenshot({ path: `${out}/${id}-${w}${query ? '-' + query.split('=')[1] : ''}.png`, fullPage: true, timeout: 120000 });
      console.log(id, w, 'sideways', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'height', await p.evaluate(() => document.documentElement.scrollHeight));
    } catch (e) { console.log(id, e.message.slice(0, 300)); }
    await p.close();
  }
  await b.close(); srv.close();
})();
