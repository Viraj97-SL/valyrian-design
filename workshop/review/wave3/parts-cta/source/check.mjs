// node workshop/review/wave3/parts-cta/source/check.mjs
// Contrast behind every line of text, sideways scroll, small print size, errors and network, at five widths,
// with short, long and German-length words, one item and many, and every state of each piece.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const require = createRequire('/');
const { chromium } = require(execSync('npm root -g').toString().trim() + '/playwright');
const root = new URL('../../../../../', import.meta.url);
const { server } = await import(new URL('scripts/serve.mjs', root));
await new Promise(r => server.listen(0, '127.0.0.1', r));
const origin = `http://127.0.0.1:${server.address().port}`;
const assets = 'plugins/valyrian-design/skills/design-pieces/assets';
const de = 'Donaudampfschifffahrtsgesellschaft Terminvereinbarungsmöglichkeiten';
const long = 'A much longer line than anybody planned for, which goes on to explain every exception there could be. ';
const words = { short: {}, long: { headline: long, reason: long.repeat(2), doubt: long }, german: { headline: de, reason: `${de}. ${de}.`, doubt: de }, tiny: { headline: 'Go', reason: 'Yes.', doubt: 'Free.' } };
const fill = (sel, v) => `document.querySelector('${sel}').value=${JSON.stringify(v)};`;
const pieces = {
  'visitors-book': { extra: { one: { guests: ['A sample guest'] }, twelve: { guests: Array.from({ length: 12 }, (_, i) => `Sample guest ${i + 1}`) } },
    states: { error: '__piece.sign("nope")', busy: '__piece.sign("you@example.org")', done: '__piece.sign("you@example.org");await new Promise(r=>setTimeout(r,3500))' }, base: { onSign: 'slow' } },
  'door-sign': { extra: { shut: { now: 'sat-night' } }, states: { error: 'document.querySelector("form").requestSubmit()', done: `${fill('textarea', 'A note')}${fill('input[name=contact]', 'x@example.org')}document.querySelector("form").requestSubmit();await new Promise(r=>setTimeout(r,500))` }, base: { onNote: 'fast', now: 'night', phone: '01632 960214' } },
  'key-cabinet': { extra: { one: { free: 1, count: 1 }, many: { free: 24, count: 24 }, none: { free: 0, count: 8 } }, states: { chosen: '__piece.take("1");await new Promise(r=>setTimeout(r,900))', done: '__piece.take("1");__piece.book();await new Promise(r=>setTimeout(r,900))' }, base: { onBook: 'fast', count: 8, free: 6 } },
  'queue-ticket': { extra: {}, states: { busy: '__piece.take();await new Promise(r=>setTimeout(r,900))', done: '__piece.take();await new Promise(r=>setTimeout(r,3500))', torn: '__piece.take();await new Promise(r=>setTimeout(r,3500));__piece.tear();await new Promise(r=>setTimeout(r,900))' }, base: { onTake: 'number' } },
  'post-slot': { extra: { one: { choices: ['One job'] }, twelve: { choices: Array.from({ length: 12 }, (_, i) => `Sample job number ${i + 1}`) } },
    states: { error: '__piece.post()', done: `document.querySelector("[type=checkbox]").click();${fill('input[name=place]', 'Town')}${fill('input[name=email]', 'x@example.org')}__piece.post();await new Promise(r=>setTimeout(r,1800))` }, base: { onSend: 'fast' } },
};

/* runs in the page: mount the piece with these options */
async function set(id, options) {
  const { mount } = await import(`./${id}.js`);
  window.__piece.destroy?.();
  const slow = ms => () => new Promise(r => setTimeout(r, ms));
  for (const [k, v] of Object.entries(options)) if (k.startsWith('on')) options[k] = v === 'number' ? () => new Promise(r => setTimeout(() => r({ number: 214 }), 1500)) : slow(v === 'slow' ? 60000 : 100);
  if (options.now) { const at = new Date('2027-01-04T20:00:00Z'); options.now = () => at; const d = [['09:00', '17:30']]; options.hours = { mon: d, tue: d, wed: d, thu: d, fri: d }; }
  if (options.count) { options.rooms = Array.from({ length: options.count }, (_, i) => ({ number: i + 1, name: 'Room with a long name', price: '£95 a night.', free: i < options.free })); delete options.count; delete options.free; }
  window.__piece = mount(document.getElementById('stage'), options);
}
/* runs in the page: every visible run of text with its box and colour */
function texts() {
  const out = [], walk = document.createTreeWalker(document.querySelector('.cta'), NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) {
    const e = n.parentElement;
    if (!n.textContent.trim() || e.closest('.cta-sr,[hidden],[aria-disabled=true],style,svg')) continue;
    const s = getComputedStyle(e);
    if (s.visibility === 'hidden') continue;
    const range = document.createRange(); range.selectNodeContents(n);
    for (const r of range.getClientRects()) {
      if (r.width < 3 || r.height < 3) continue;
      // Skip what is behind something else, or clipped away (a ticket not yet fed, a card gone into the slot).
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      if (hit && !(hit === e || e.contains(hit) || hit.contains(e) || hit.tagName === 'IMG' || hit.tagName === 'INPUT')) continue;
      if (e.closest('.qt-ticket') && (!window.__piece.number || r.bottom < document.querySelector('.qt-mouth').getBoundingClientRect().top)) continue;
      if (e.closest('.ps-card') && ['done', 'busy'].includes(document.querySelector('.cta').dataset.state)) continue;
      out.push({ x: r.x, y: r.y + scrollY, w: r.width, h: r.height, color: s.color, size: parseFloat(s.fontSize), text: n.textContent.trim().slice(0, 30) });
    }
  }
  return out;
}
/* runs in the page: the worst contrast between each text colour and the pixels behind it */
async function measure({ png, list }) {
  const img = new Image(); img.src = 'data:image/png;base64,' + png; await img.decode();
  const c = new OffscreenCanvas(img.width, img.height), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
  const lum = ([r, gg, b]) => [r, gg, b].reduce((s, v, i) => { v /= 255; return s + [.2126, .7152, .0722][i] * (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); }, 0);
  return list.map(t => {
    const x = Math.max(0, Math.floor(t.x + 1)), y = Math.max(0, Math.floor(t.y + t.h * .12));
    const w = Math.min(img.width - x, Math.ceil(t.w - 2)), h = Math.min(img.height - y, Math.ceil(t.h * .76));
    if (w < 1 || h < 1) return null;
    const d = g.getImageData(x, y, w, h).data, ink = lum(t.color.match(/[\d.]+/g).slice(0, 3).map(Number));
    const all = [];
    for (let i = 0; i < d.length; i += 4) { const l = lum([d[i], d[i + 1], d[i + 2]]); all.push((Math.max(l, ink) + .05) / (Math.min(l, ink) + .05)); }
    all.sort((a, b) => a - b);
    // the darkest (or lightest) one in two hundred: single stray pixels aside
    return { ratio: all[Math.floor(all.length * .005)], text: t.text, size: t.size };
  }).filter(Boolean);
}

const browser = await chromium.launch();
let bad = 0;
const only = process.argv[2];
for (const [id, spec] of Object.entries(pieces)) {
  if (only && only !== id) continue;
  let worst = { ratio: 99 }, runs = 0;
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const complain = m => { bad++; console.log(`  ${id}: ${m}`); };
  page.on('pageerror', e => complain(`error ${e.message}`));
  page.on('request', r => { if (!r.url().startsWith(origin) && !r.url().startsWith('data:')) complain(`outside request ${r.url()}`); });
  const cases = [...Object.keys(words).map(k => [k, words[k], null]), ...Object.entries(spec.extra).map(([k, v]) => [k, v, null]), ...Object.entries(spec.states).map(([k, v]) => [k, {}, v])];
  for (const width of [320, 390, 768, 1440, 1600]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${origin}/${assets}/${id}/index.html?test`); await page.waitForFunction(() => window.__piece);
    for (const [name, options, act] of cases) {
      await page.evaluate(`(${set})(${JSON.stringify(id)}, ${JSON.stringify({ ...spec.base, ...options, ...(options.headline && id === 'key-cabinet' ? { headlineOne: options.headline, headlineNone: options.headline } : {}) })})`);
      await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map(i => i.decode().catch(() => {}))]));
      await page.waitForTimeout(150);
      if (act) await page.evaluate(`(async()=>{${act}})()`);
      await page.waitForTimeout(150);
      const height = await page.evaluate(() => Math.ceil(document.documentElement.scrollHeight));
      await page.setViewportSize({ width, height: Math.max(600, height) });
      await page.waitForTimeout(250);
      const where = `${width}px ${name}`;
      const over = await page.evaluate(() => Math.max(document.documentElement.scrollWidth - innerWidth, ...[...document.querySelectorAll('.cta h2,.cta p,.cta button,.cta a,.cta label,.cta li')].filter(e => e.offsetParent).map(e => e.getBoundingClientRect().right - innerWidth)));
      if (over > 1) complain(`${where}: runs ${Math.round(over)}px off the side`);
      const list = await page.evaluate(texts);
      await page.evaluate(() => { const s = document.createElement('style'); s.id = 'hide-ink'; s.textContent = '.cta *,.cta *::placeholder{color:transparent!important;text-shadow:none!important;caret-color:transparent!important;-webkit-text-fill-color:transparent!important;text-decoration-color:transparent!important;transition:none!important}'; document.head.append(s); });
      const png = (await page.screenshot({ fullPage: true })).toString('base64');
      const found = await page.evaluate(measure, { png, list });
      await page.evaluate(() => document.getElementById('hide-ink').remove());
      for (const f of found) {
        runs++;
        if (f.ratio < worst.ratio) worst = { ...f, where };
        const need = 4.5;                                   // large words are held to the same figure
        if (f.ratio < need) complain(`${where}: contrast ${f.ratio.toFixed(2)} "${f.text}" ${f.size}px`);
        if (f.size < 14) complain(`${where}: ${f.size}px text "${f.text}"`);
      }
      await page.setViewportSize({ width, height: 900 });
    }
  }
  console.log(`${id}: ${runs} runs of text, lowest contrast ${worst.ratio.toFixed(2)} ("${worst.text}", ${worst.where})`);
  await page.close();
}
await browser.close(); server.close(); server.closeAllConnections();
console.log(bad ? `${bad} problems` : 'no problems');
process.exitCode = bad ? 1 : 0;
