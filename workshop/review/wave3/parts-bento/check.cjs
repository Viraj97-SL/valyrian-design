// node workshop/review/wave3/parts-bento/check.cjs <outDir> [piece ...]   Behaviour, edge cases and contrast, in Chromium.
// Software rendering is slow: leaded-glass can take minutes to come to rest.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const A = path.resolve(__dirname, '../../../../plugins/valyrian-design/skills/design-pieces/assets');
const [out, ...only] = process.argv.slice(2), PIECES = only.length ? only : ['type-case', 'chocolate-tray', 'milled-aluminium', 'leaded-glass'];
let failed = 0; const ok = (cond, what) => { if (!cond) { failed++; console.log('  FAIL', what); } };
const INIT = () => { window.__raf = new Set(); const r = requestAnimationFrame, c = cancelAnimationFrame; window.requestAnimationFrame = f => { const i = r(t => { window.__raf.delete(i); f(t); }); window.__raf.add(i); return i; }; window.cancelAnimationFrame = i => { window.__raf.delete(i); c(i); }; };
/** Words that stick out of their label, labels that stick out of their cell. */
const spill = () => [...document.querySelectorAll('.vb-list>li')].flatMap((li, i) => { const a = li.getBoundingClientRect(), card = li.querySelector('.vb-card'), b = card.getBoundingClientRect(), bad = [];
  if (b.left < a.left - 1 || b.right > a.right + 1 || b.top < a.top - 1 || b.bottom > a.bottom + 1) bad.push(`card ${i} leaves its cell`);
  for (const child of card.children) { const c = child.getBoundingClientRect(); if (c.left < b.left - 1 || c.right > b.right + 1 || c.top < b.top - 1 || c.bottom > b.bottom + 1) bad.push(`${child.tagName} ${i} leaves its label`); const r = document.createRange(); r.selectNodeContents(child); for (const q of r.getClientRects()) if (q.right > b.right + 1) { bad.push(`${child.tagName} ${i} words stick out ${Math.round(q.right - b.right)}px`); break; } } return bad; });
const lum = ([r, g, b]) => [r, g, b].reduce((s, v, i) => { v /= 255; return s + [.2126, .7152, .0722][i] * (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); }, 0);
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(A, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.woff2': 'font/woff2' }[path.extname(f)] || 'text/plain' }); r.end(d); }); });
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const base = `http://127.0.0.1:${srv.address().port}`;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const open = async (id, width, extra = {}) => { const ctx = await b.newContext({ viewport: { width, height: 800 }, ...extra }); const p = await ctx.newPage(); await p.addInitScript(INIT);
    p.errors = []; p.on('pageerror', e => p.errors.push(e.message)); p.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !/GL Driver/.test(m.text())) p.errors.push(m.text().slice(0, 300)); });
    p.on('request', r => { if (!r.url().startsWith(base) && !r.url().startsWith('blob:') && !r.url().startsWith('data:')) p.errors.push('network ' + r.url()); });
    await p.goto(`${base}/${id}/index.html`); await p.waitForSelector('[data-ready]', { timeout: 90000 }); return p; };
  for (const id of PIECES) {
    console.log(id);
    for (const w of [320, 768, 1600]) { const p = await open(id, w);
      ok((await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `sideways scroll at ${w}`);
      for (const s of await p.evaluate(spill)) ok(false, `${w}: ${s}`); ok(!p.errors.length, `${w}: ${p.errors}`); await p.screenshot({ path: `${out}/${id}-${w}.png`, fullPage: true, timeout: 120000 }); await p.context().close(); }
    // long, German, one and twelve cells, a client's own picture and child, a stage colour of their own
    const p = await open(id, 390);
    const res = await p.evaluate(async ([id, spillSrc]) => {
      const { mount } = await import(`./${id}.js`); const spill = eval(spillSrc), stage = document.getElementById('stage'); stage.piece.destroy(); const found = [];
      const clean = stage.querySelectorAll('*').length === 0 && !stage.hasAttribute('data-ready') && !stage.classList.contains('vb');
      const photo = Object.assign(document.createElement('canvas'), { width: 300, height: 200 }); const g = photo.getContext('2d'); g.fillStyle = '#467'; g.fillRect(0, 0, 300, 200); g.fillStyle = '#eb7'; g.fillRect(40, 40, 90, 90);
      const child = document.createElement('a'); child.href = '#mine'; child.textContent = 'My own element';
      const long = 'Donaudampfschifffahrtsgesellschaftskapitänswitwenversicherung', text = 'Außergewöhnlich ausführliche Beschreibungen mit sehr langen zusammengesetzten Wörtern, die umbrochen werden müssen. '.repeat(2);
      for (const [name, cells] of [['one', [{ weight: 1, heading: 'One' }]], ['twelve', Array.from({ length: 12 }, (_, i) => ({ weight: 1 + i % 4, heading: 'Cell ' + i, text: 'Short.' }))],
        ['german', [{ weight: 4, heading: long, text, picture: photo.toDataURL(), alt: 'Sample', href: '#a' }, { weight: 1, heading: long, text }, { weight: 1, number: '1.000.000', heading: 'Ok', child }, { weight: 2, heading: 'B', text, action: true }]]]) {
        const api = mount(stage, { cells, stage: '#336699' }); await api.ready; await new Promise(r => setTimeout(r, 150));
        const items = stage.querySelectorAll('.vb-list>li'); if (items.length !== cells.length) found.push(`${name}: ${items.length} items`);
        found.push(...spill().map(s => `${name}: ${s}`)); if (document.documentElement.scrollWidth > innerWidth) found.push(`${name}: sideways`);
        if (name === 'german') { if (!stage.contains(child)) found.push('child missing'); const c = stage.querySelector('canvas'), q = document.createElement('canvas').getContext('2d'); q.drawImage(c, 1, 1, 1, 1, 0, 0, 1, 1); const px = [...q.getImageData(0, 0, 1, 1).data.slice(0, 3)];
          if (Math.abs(px[0] - 0x33) + Math.abs(px[1] - 0x66) + Math.abs(px[2] - 0x99) > 24) found.push(`stage colour ${px}`); }
        api.destroy(); }
      return { clean, found };
    }, [id, '(' + spill.toString() + ')']);
    ok(res.clean, 'destroy leaves things behind'); res.found.forEach(f => ok(false, f)); ok(!p.errors.length, `edge: ${p.errors}`); await p.context().close();
    // keyboard, events, one loop, rest
    const k = await open(id, 1200);
    await k.evaluate(id => { window.__got = []; for (const n of ['select', 'change']) addEventListener(`${id}:${n}`, e => window.__got.push([n, e.detail.id, e.detail.value])); }, id);
    const stops = await k.evaluate(() => document.querySelectorAll('.vb a[href],.vb button,.vb input').length); const order = []; let most = 0;
    for (let i = 0; i < stops; i++) { await k.keyboard.press('Tab'); most = Math.max(most, await k.evaluate(() => window.__raf.size));
      const at = await k.evaluate(() => { const e = document.activeElement; return { li: [...document.querySelectorAll('.vb-list>li')].indexOf(e.closest('li')), tag: e.type || e.tagName, ring: getComputedStyle(e.closest('li')).outlineStyle !== 'none' || getComputedStyle(e.closest('li'), '::after').borderStyle !== 'none' }; });
      order.push(at.li); ok(at.ring, `no focus ring on cell ${at.li} (${at.tag})`);
      if (at.tag === 'button' || at.tag === 'submit') await k.keyboard.press('Enter'); if (at.tag === 'checkbox') await k.keyboard.press('Space'); if (at.tag === 'range') await k.keyboard.press('ArrowRight'); }
    ok(order.every((v, i) => !i || v >= order[i - 1]), `tab order ${order}`);
    const got = await k.evaluate(() => window.__got); ok(got.length > 0 || !stops, 'no events'); console.log('  events', JSON.stringify(got), 'most pending frames', most); ok(most <= 1, 'more than one loop');
    await k.mouse.move(400, 300); await k.mouse.move(420, 320); await k.evaluate(() => document.activeElement.blur()); await k.mouse.move(1, 1); await k.waitForFunction(() => window.__raf.size === 0, null, { timeout: 300000, polling: 1000 }).catch(() => {});
    if (await k.evaluate(() => window.__raf.size)) console.log('  frames in the last 3 s', await k.evaluate(async () => { let n = 0; const seen = new Set(); const t0 = performance.now(); while (performance.now() - t0 < 3000) { for (const i of window.__raf) seen.add(i); await new Promise(r => setTimeout(r, 20)); } return seen.size; }));
    ok((await k.evaluate(() => window.__raf.size)) === 0, 'still drawing at rest'); ok(!k.errors.length, `keys: ${k.errors}`);
    // hover picture, for the review folder
    const link = await k.$('.vb-list>li:has(a[href]),.vb-list>li:has(button)'); if (link) { await link.hover({ timeout: 120000 }); await k.waitForTimeout(2500); await k.screenshot({ path: `${out}/${id}-hover.png`, timeout: 120000 }); }
    await k.context().close();
    // contrast: take the words away and measure what is behind each line of them
    const c = await open(id, 1440);
    const boxes = await c.evaluate(() => { const list = []; for (const node of document.querySelectorAll('.vb-card h3,.vb-card p,.vb-card .vb-num,.milled-aluminium .ma-list li')) { const r = document.createRange(); r.selectNodeContents(node); const col = getComputedStyle(node).color.match(/\d+/g).slice(0, 3).map(Number); for (const q of r.getClientRects()) list.push({ x: q.x, y: q.y + scrollY, w: q.width, h: q.height, col, say: node.textContent.slice(0, 24) }); } return list; });
    await c.addStyleTag({ content: '.vb *{color:transparent!important;text-shadow:none!important;text-decoration-color:transparent!important}' });
    const png = (await c.screenshot({ fullPage: true, timeout: 120000 })).toString('base64');
    const behind = await c.evaluate(async ([png, boxes]) => { const img = new Image(); img.src = 'data:image/png;base64,' + png; await img.decode(); const g = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height }).getContext('2d'); g.drawImage(img, 0, 0);
      return boxes.map(b => { const d = g.getImageData(b.x, b.y, Math.max(1, b.w), Math.max(1, b.h)).data, px = []; for (let i = 0; i < d.length; i += 12) px.push([d[i], d[i + 1], d[i + 2]]); return px; }); }, [png, boxes]);
    let worst = 99, where = ''; boxes.forEach((bx, i) => { const t = lum(bx.col); const ratios = behind[i].map(p => { const l = lum(p); return (Math.max(l, t) + .05) / (Math.min(l, t) + .05); }).sort((x, y) => x - y); const v = ratios[Math.floor(ratios.length * .03)]; if (v < worst) { worst = v; where = bx.say; } });
    console.log(`  contrast: worst ${worst.toFixed(2)} (${where}) over ${boxes.length} lines`); ok(worst >= 4.5, 'contrast'); await c.context().close();
    // reduced motion and no WebGL
    const m = await open(id, 768, { reducedMotion: 'reduce' }); const l = await m.$('.vb-list>li:has(a[href]),.vb-list>li:has(button)'); if (l) { await l.hover(); await m.waitForTimeout(800); ok((await m.evaluate(() => window.__raf.size)) === 0, 'reduced motion keeps drawing'); } await m.context().close();
    const ctx = await b.newContext({ viewport: { width: 768, height: 900 } }); const f = await ctx.newPage(); await f.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, o) { return t === 'webgl2' ? null : get.call(this, t, o); }; });
    await f.goto(`${base}/${id}/index.html`); await f.waitForSelector('.vb-flat[data-ready]', { timeout: 30000 }); ok((await f.evaluate(spill)).length === 0, 'flat: spill ' + await f.evaluate(spill)); await f.screenshot({ path: `${out}/${id}-flat.png`, fullPage: true }); await ctx.close();
  }
  await b.close(); srv.close(); console.log(failed ? `${failed} failed` : 'all checks passed'); process.exitCode = failed ? 1 : 0;
})();
