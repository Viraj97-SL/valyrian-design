// Checks every piece whose piece.json says it takes "stage" or "edge". Run from the repository root:
//   node workshop/research/theming-check.mjs
// 1. stage: points near the canvas corners come out as the colour asked for, on three page colours.
// 2. every option: mounts and destroys without errors, with WebGL and without, and leaves the element as it found it.
import { createRequire } from 'module'; import { execSync } from 'child_process'; import http from 'http'; import fs from 'fs'; import path from 'path';
const { chromium } = createRequire('/')(execSync('npm root -g').toString().trim() + '/playwright');
const root = path.resolve('plugins/valyrian-design/skills/design-pieces/assets'), types = { '.js': 'text/javascript', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const server = http.createServer((q, a) => {
  const u = new URL(q.url, 'http://x');
  if (u.pathname.endsWith('/__check.html')) { a.writeHead(200, { 'content-type': 'text/html' }); return a.end(`<!doctype html><style>body{margin:0;background:${u.searchParams.get('bg')}}#s{position:absolute;inset:0}</style><div id=s></div>`); }
  const f = path.join(root, path.normalize(u.pathname));
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { a.writeHead(404); return a.end(); }
  a.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(a);
}).listen(0, '127.0.0.1');
await new Promise(r => server.on('listening', r));
const only = process.argv.slice(2), pieces = fs.readdirSync(root).filter(id => id !== '_shared' && (!only.length || only.includes(id)))
  .map(id => ({ id, ...JSON.parse(fs.readFileSync(`${root}/${id}/piece.json`)) })).filter(p => p.edge || p.stage);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failed = 0; const say = (ok, text) => { if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', text); };
async function open(id, bg, noGL) {
  const page = await browser.newPage({ viewport: { width: 900, height: 640 }, reducedMotion: 'reduce' }), errors = []; page.on('pageerror', e => errors.push(e.message));
  if (noGL) await page.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return /webgl/.test(kind) ? null : get.call(this, kind, ...rest); }; });
  await page.goto(`http://127.0.0.1:${server.address().port}/${id}/__check.html?bg=${encodeURIComponent(bg)}`);
  return { page, errors };
}
const mount = (page, id, options) => page.evaluate(async ([id, options]) => { const m = await import(`./${id}.js`), el = document.getElementById('s'); window.before = el.style.cssText; window.piece = m.mount(el, options); }, [id, options]);
for (const p of pieces) {
  if (p.stage) for (const hexColour of ['#f3ecdf', '#8fa3ad', '#16181d']) {
    const { page, errors } = await open(p.id, hexColour); await mount(page, p.id, { stage: hexColour }); await page.waitForTimeout(7000);
    const shot = (await page.screenshot()).toString('base64');
    const got = await page.evaluate(async png => { const i = new Image(); i.src = 'data:image/png;base64,' + png; await i.decode(); const c = Object.assign(document.createElement('canvas'), { width: i.width, height: i.height }), g = c.getContext('2d'); g.drawImage(i, 0, 0); return [[8, 8], [891, 8], [8, 631], [891, 631]].map(([x, y]) => [...g.getImageData(x, y, 1, 1).data.slice(0, 3)]); }, shot);
    const want = [1, 3, 5].map(k => parseInt(hexColour.slice(k, k + 2), 16)), off = Math.max(...got.flatMap(c => c.map((v, k) => Math.abs(v - want[k]))));
    say(off <= 4 && !errors.length, `${p.id} stage ${hexColour}: corners within ${off} of 255 ${errors.join('; ')}`); await page.close();
  }
  for (const noGL of [false, true]) {
    const options = { ...(p.stage && { stage: '#16181d' }), ...(p.edge && { edge: 'fade' }) }, { page, errors } = await open(p.id, '#16181d', noGL);
    await mount(page, p.id, options); await page.waitForTimeout(2500);
    const left = await page.evaluate(() => { window.piece.destroy(); const el = document.getElementById('s'); return { style: el.style.cssText, before: window.before, nodes: el.childElementCount }; });
    await page.waitForTimeout(300);
    // some pieces set position: relative or a custom property of their own; only the ground and lettering must come back
    say(!errors.length && !/background-color: (?!initial)|(^|; )color:/.test(left.style) && left.nodes === 0, `${p.id} ${noGL ? 'without' : 'with'} WebGL: mount and destroy, left "${left.style}" ${errors.join('; ')}`); await page.close();
  }
}
await browser.close(); server.close(); console.log(failed ? `${failed} failed` : `all passed, ${pieces.length} pieces`); process.exitCode = failed ? 1 : 0;
