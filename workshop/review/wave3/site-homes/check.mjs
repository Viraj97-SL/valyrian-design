// node workshop/review/wave3/site-homes/check.mjs
// Drives every state of the page in Chromium. Exits 1 on the first failed expectation count.
import { createRequire } from 'module'; import { execSync } from 'child_process'; import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const { chromium } = createRequire('/')(execSync('npm root -g').toString().trim() + '/playwright');
const root = fileURLToPath(new URL('../../../../plugins/valyrian-design/skills/design-templates/assets/sites/homes-agent', import.meta.url));
const types = { '.html': 'text/html', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const server = http.createServer((q, a) => { const f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0])).replace(/\/$/, '/index.html'));
  if (!f.startsWith(root) || !fs.existsSync(f)) { a.writeHead(404); return a.end(); } a.writeHead(200, { 'content-type': types[path.extname(f)] || 'text/plain' }); fs.createReadStream(f).pipe(a); }).listen(0, '127.0.0.1');
await new Promise(r => server.on('listening', r));
const url = `http://127.0.0.1:${server.address().port}/index.html`;
let passed = 0; const failed = [];
const ok = (cond, what) => cond ? passed++ : failed.push(what);
const browser = await chromium.launch();
async function open(width, height, opts = {}, query = '') {
  const ctx = await browser.newContext({ viewport: { width, height }, ...opts }); const page = await ctx.newPage(); const errors = [], outside = [];
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  page.on('request', r => { if (!r.url().startsWith(url.replace('/index.html', ''))) outside.push(r.url()); });
  await page.goto(url + query); await page.waitForLoadState('networkidle');
  return { ctx, page, errors, outside };
}
const loaded = (page, sel) => page.$eval(sel, i => i.decode().then(() => i.naturalWidth > 0).catch(() => false));

for (const [w, h] of [[320, 640], [390, 844], [768, 1024], [1440, 900]]) {
  const { ctx, page, errors, outside } = await open(w, h);
  const over = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  ok(await over() === 0, `${w}: sideways scroll`);
  const head = await page.evaluate(() => [...document.querySelectorAll('header a')].filter(a => a.offsetParent).every(a => a.getBoundingClientRect().right <= innerWidth));
  ok(head, `${w}: header does not fit`);
  const board = await page.$eval('#board', e => e.getBoundingClientRect().bottom);
  ok(board <= h, `${w}: model is not wholly in the first view (bottom ${Math.round(board)} of ${h})`);
  for (const room of ['living', 'kitchen', 'bedroom', 'study', 'bath', 'hall', '']) {
    await page.click(`#rooms [data-r="${room}"]`); await page.waitForTimeout(room && room !== 'hall' ? 950 : 900);
    for (const time of ['am', 'noon', 'pm']) for (const furn of ['', '-empty']) {
      await page.click(`[data-time="${time}"]`); await page.click(`[data-furn="${furn}"]`);
      const sel = room && room !== 'hall' ? '#room' : '#model';
      const want = sel === '#room' ? `images/${room}-${time}${furn}${w <= 700 ? '-s' : ''}.webp` : `images/${w <= 700 ? 'tall' : 'plan'}-${time}${furn}.webp`;
      await page.waitForFunction(([s, x]) => (document.querySelector(s).currentSrc || document.querySelector(s).src).endsWith(x), [sel, want], { timeout: 4000 }).catch(() => {});
      ok(await page.$eval(sel, (i, x) => (i.currentSrc || i.src).endsWith(x), want) && await loaded(page, sel), `${w}: ${want} not shown`);
    }
    ok(await page.isVisible('#roomview') === !!(room && room !== 'hall'), `${w}: ${room || 'whole'} view visibility`);
    ok(await over() === 0, `${w}: sideways scroll in ${room || 'whole flat'}`);
  }
  for (const bed of ['90', '135', '150', '160', '180']) for (const room of ['', 'living', 'kitchen', 'bedroom', 'study', 'bath', 'hall']) {
    await page.click(`#rooms [data-r="${room}"]`); await page.selectOption('#bed', bed);
    ok(/: (Yes|Only|No)/.test(await page.textContent('#fit')), `${w}: no bed answer for ${room} ${bed}`);
  }
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await page.waitForTimeout(900);
  // calculator at the ends of every slider
  for (const dep of ['20000', '200000']) for (const rate of ['1', '9']) for (const term of ['10', '35']) for (const svc of ['0', '300']) {
    for (const [id, v] of Object.entries({ dep, rate, term, svc })) await page.$eval('#' + id, (e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, v);
    const t = await page.textContent('#costs'); ok(!/NaN|Infinity|undefined/.test(t), `${w}: bad figure at ${dep} ${rate} ${term} ${svc}`);
    ok(await over() === 0, `${w}: calculator overflows at ${dep} ${rate} ${term}`);
  }
  await page.focus('#chart'); await page.keyboard.press('End'); ok((await page.textContent('#readout')).startsWith('Year 35'), `${w}: chart keyboard`);
  // every filter combination
  const homes = [[2, 425000, 1], [1, 298000, 0], [1, 335000, 1], [2, 312000, 0], [0, 235000, 1], [2, 402000, 1]];
  for (const beds of ['', '0', '1', '2']) for (const max of ['', '300000', '400000']) for (const out of ['', '1']) {
    for (const [f, v] of Object.entries({ beds, max, out })) await page.click(`[data-f="${f}"] [data-v="${v}"]`);
    const n = homes.filter(([b, p, o]) => (beds === '' || b === +beds) && (max === '' || p <= +max) && (out === '' || o)).length;
    ok(await page.$$eval('#cards .home', e => e.length) === n && await page.isVisible('#cards .none') === (n === 0), `${w}: filter ${beds}/${max}/${out}`);
    const q = new URLSearchParams(new URL(page.url()).search);
    ok((q.get('beds') || '') === beds && (q.get('max') || '') === max && (q.get('out') || '') === out, `${w}: URL for ${beds}/${max}/${out}`);
  }
  await page.click('[data-f="beds"] [data-v="0"]'); await page.click('[data-f="max"] [data-v="300000"]'); await page.click('[data-f="out"] [data-v=""]');
  await page.click('[data-f="beds"] [data-v="2"]'); ok(await page.isVisible('#clear'), `${w}: no-results state`); await page.click('#clear');
  ok(await page.$$eval('#cards .home', e => e.length) === 6, `${w}: clear filters`);
  // compare: none, one, two, third refused, clear
  await page.click('[data-c="1"]'); ok((await page.textContent('#compare')).includes('one more'), `${w}: one chosen`);
  await page.click('[data-c="2"]'); ok((await page.textContent('#compare')).includes('costs £127,000 more'), `${w}: two compared`);
  ok(await page.isDisabled('[data-c="3"]'), `${w}: third not refused`); ok(await over() === 0, `${w}: compare overflows`);
  await page.click('#unpick'); ok(await page.isHidden('#compare'), `${w}: comparison cleared`);
  // booking: taken, chosen, errors, busy, confirmed, kept on reload, changed, cancelled
  ok(await page.isDisabled('[data-s="09:30"]') && await page.isDisabled('#confirm'), `${w}: taken or empty state`);
  await page.click('[data-s="11:00"]'); await page.click('#confirm'); ok((await page.textContent('#berr')).includes('name'), `${w}: name error`);
  await page.fill('#bname', 'Sam'); await page.fill('#bmail', 'nope'); await page.click('#confirm'); ok((await page.textContent('#berr')).includes('email'), `${w}: email error`);
  await page.fill('#bmail', 'sam@example.com'); await page.click('#confirm'); ok(await page.getAttribute('#confirm', 'aria-busy') === 'true', `${w}: busy`);
  await page.waitForSelector('#done:visible'); ok((await page.textContent('#dhead')).includes('booked'), `${w}: confirmed`);
  await page.reload(); ok((await page.textContent('#dhead')).includes('You have'), `${w}: kept after reload`);
  await page.click('#change'); await page.click('[data-s="14:15"]'); await page.click('#confirm'); await page.waitForSelector('#done:visible'); ok((await page.textContent('#dtext')).includes('14:15') && (await page.textContent('#dhead')).includes('moved'), `${w}: changed`);
  await page.click('#cancel'); ok((await page.textContent('#dhead')).includes('cancelled'), `${w}: cancelled`); await page.click('#again'); ok(await page.isVisible('#bform'), `${w}: book again`);
  await page.click('#pause'); ok(await page.$eval('#keys', e => getComputedStyle(e).animationPlayState) === 'paused', `${w}: pause`);
  await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise(r => setTimeout(r, 40)); } });
  await page.waitForLoadState('networkidle');
  ok(await page.$$eval('img', a => a.filter(i => i.offsetParent && i.complete && !i.naturalWidth).length) === 0, `${w}: broken image`);
  ok(!errors.length, `${w}: errors ${errors.join(' | ')}`); ok(!outside.length, `${w}: outside requests ${outside}`);
  await ctx.close();
}
{ // reduced motion: instant, and the keys stand still, all of them showing once
  const { ctx, page } = await open(1440, 900, { reducedMotion: 'reduce' });
  await page.click('#rooms [data-r="living"]'); await page.waitForTimeout(250);
  ok(await page.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length) === 0, 'reduced motion still moves');
  ok(await page.$$eval('.key', k => k.filter(e => e.offsetParent).length) === 6 && await page.isHidden('#pause'), 'reduced motion rail');
  await ctx.close();
}
{ // the move can be skipped, the model and its labels are clickable, the URL restores filters
  const { ctx, page } = await open(1440, 900, {}, '?beds=1&max=300000');
  ok(await page.$$eval('#cards .home', e => e.length) === 1, 'filters from URL');
  await page.click('.tag[data-r="kitchen"]'); await page.waitForTimeout(120); await page.click('#board'); await page.waitForTimeout(80);
  ok(await page.evaluate(() => document.getAnimations().filter(a => a.playState === 'running' && a.effect?.target?.closest('#board')).length) === 0, 'move not skipped');
  ok((await page.textContent('#rname')) === 'Kitchen', 'label click');
  await page.click('#back'); await page.waitForTimeout(900); await page.click('#hot polygon[data-r="study"]', { position: { x: 20, y: 20 } }); await page.waitForTimeout(900);
  ok((await page.textContent('#rname')) === 'Second bedroom', 'model click');
  await ctx.close();
}
await browser.close(); server.close();
console.log(`${passed} passed, ${failed.length} failed`); failed.slice(0, 40).forEach(f => console.log('  FAIL', f)); process.exit(failed.length ? 1 : 0);
