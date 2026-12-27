#!/usr/bin/env node
// Draws the data report's charts with design-charts and saves each as SVG, so the deck stays one file.
// node scripts/charts.mjs          needs Playwright and Chromium
import { createServer } from 'node:http';
import { createReadStream, existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch } from './browser.mjs';

const SKILLS = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const DECK = join(SKILLS, 'design-decks/assets/decks/data-report/charts');
// width is what the chart is laid out at: the slide scales it up, so its own text grows with it.
const CHARTS = [
  { name: 'calendar', folder: 'calendar-heatmap', data: 'calendar', width: 760, font: 1.5 },
  { name: 'minutes', folder: 'scrubbable-line', data: 'minutes', width: 760, font: 1.25, strip: false },
  { name: 'energy', folder: 'token-cost-sankey', data: 'energy', width: 820, font: 1.12, upright: true },
];
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.webp': 'image/webp', '.html': 'text/html' };
const server = createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  if (url === '/blank.html') return res.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><meta charset="utf-8"><body style="margin:0"><div id="slot"></div>');
  const file = join(SKILLS, normalize(url));
  if (!file.startsWith(SKILLS) || !existsSync(file) || statSync(file).isDirectory()) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const origin = `http://127.0.0.1:${server.address().port}`;
const browser = await launch();
try {
  for (const chart of CHARTS) {
    const page = await browser.newPage({ viewport: { width: 1200, height: 900 }, reducedMotion: 'reduce' });
    await page.goto(`${origin}/blank.html`);
    const data = JSON.parse(readFileSync(join(DECK, `${chart.data}.json`), 'utf8'));
    const svg = await page.evaluate(async ({ chart, data }) => {
      const slot = document.getElementById('slot');
      slot.style.width = `${chart.width}px`;
      const { mount } = await import(`/design-charts/assets/${chart.folder}/${chart.folder}.js`);
      const handle = mount(slot, { data, theme: 'observatory', mode: 'dark' });
      await handle.ready;
      await document.fonts.ready;
      if (chart.strip === false) handle.chart.setOption({ grid: { bottom: 8 }, dataZoom: [{ type: 'inside' }, { type: 'slider', show: false }] });
      handle.chart.resize();
      await new Promise((r) => setTimeout(r, 400));
      const node = slot.querySelector('.vc-plot svg');
      const out = node.cloneNode(true);
      const w = Number(node.getAttribute('width'));
      const h = Number(node.getAttribute('height'));
      out.setAttribute('viewBox', `0 0 ${w} ${h}`);
      out.removeAttribute('width');
      out.removeAttribute('height');
      out.removeAttribute('style');
      for (const text of out.querySelectorAll('text')) {
        const size = parseFloat(text.style.fontSize);
        if (size) text.style.fontSize = `${Math.round(size * chart.font * 10) / 10}px`;
        // italic is hard to read from the back of a room
        if (chart.upright) text.style.fontStyle = 'normal';
      }
      return out.outerHTML;
    }, { chart, data });
    // ids are only unique inside one chart
    const own = svg.replace(/\bid="(zr[\w-]+)"/g, `id="${chart.name}-$1"`).replace(/(url\(#|href="#)(zr[\w-]+)/g, `$1${chart.name}-$2`);
    writeFileSync(join(DECK, `${chart.name}.svg`), `${own}\n`);
    console.log(chart.name, Math.round(own.length / 1024), 'KB', /viewBox="[^"]+"/.exec(own)[0]);
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
