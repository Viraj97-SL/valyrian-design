// node workshop/review/wave3/parts-cta/source/behaviour.mjs
// Keyboard, failures, missing callbacks, double submits, motion, resting loops and destroy.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const { chromium } = createRequire('/')(execSync('npm root -g').toString().trim() + '/playwright');
const root = new URL('../../../../../', import.meta.url);
const { server } = await import(new URL('scripts/serve.mjs', root));
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/plugins/valyrian-design/skills/design-pieces/assets`;
const browser = await chromium.launch();
let failed = 0, passed = 0;
async function check(name, id, query, body, options = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, ...options });
  const page = await context.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => {
    const open = new Set(), raf = requestAnimationFrame.bind(window), cancel = cancelAnimationFrame.bind(window);
    window.__frames = open; window.__most = 0;
    window.requestAnimationFrame = f => { const n = raf(t => { open.delete(n); f(t); }); open.add(n); window.__most = Math.max(window.__most, open.size); return n; };
    window.cancelAnimationFrame = n => { open.delete(n); cancel(n); };
  });
  try {
    await page.goto(`${base}/${id}/index.html?test${query}`); await page.waitForFunction(() => window.__piece);
    await body(page);
    assert.deepEqual(errors, []);
    passed++; console.log(`ok   ${id}: ${name}`);
  } catch (e) { failed++; console.log(`FAIL ${id}: ${name}\n     ${e.message.split('\n').slice(0, 6).join('\n     ')}`); }
  await context.close();
}
const state = p => p.evaluate(() => window.__piece.state);
const until = (p, s) => p.waitForFunction(s => window.__piece.state === s, s, { timeout: 8000, polling: 100 });
const tabTo = async (p, selector) => { for (let i = 0; i < 80; i++) { if (await p.evaluate(s => document.activeElement?.matches(s), selector)) return; await p.keyboard.press('Tab'); } throw new Error(`cannot reach ${selector} by Tab`); };
const focusRing = p => p.evaluate(() => { const s = getComputedStyle(document.activeElement); return s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2; });
const resting = async p => { await p.waitForTimeout(8000); assert.equal(await p.evaluate(() => window.__frames.size), 0, 'a loop is still running at rest'); assert.ok(await p.evaluate(() => window.__most <= 1), 'more than one loop'); };
const remount = (p, id, options) => p.evaluate(async ([id, options]) => { window.__piece.destroy(); if (document.querySelector('.cta')) throw new Error('destroy left the section'); const { mount } = await import(`./${id}.js`); window.__piece = mount(document.getElementById('stage'), options); }, [id, options]);

await check('keyboard signs the book, focus shows, the line is kept', 'visitors-book', '', async p => {
  await tabTo(p, 'input'); assert.ok(await focusRing(p));
  await p.keyboard.type('reader@example.org'); await p.keyboard.press('Enter');
  await until(p, 'done');
  assert.match(await p.locator('li').filter({ hasText: 'reader@example.org' }).textContent(), /reader/);
});
await check('a bad address is refused', 'visitors-book', '', async p => { await p.fill('input', 'nope'); await p.click('button'); assert.equal(await state(p), 'error'); assert.equal(await p.inputValue('input'), 'nope'); });
await check('a failed send keeps the words', 'visitors-book', '&fail', async p => { await p.fill('input', 'a@b.co'); await p.click('button'); await until(p, 'error'); assert.equal(await p.inputValue('input'), 'a@b.co'); assert.equal(await p.locator('li', { hasText: 'a@b.co' }).count(), 0); });
await check('without a callback it never says sent', 'visitors-book', '', async p => { await remount(p, 'visitors-book', {}); await p.fill('input', 'a@b.co'); await p.click('button'); assert.equal(await state(p), 'error'); assert.match(await p.textContent('[role=status]'), /nothing was sent/); });
await check('two presses send once, and closed is closed', 'visitors-book', '', async p => {
  await remount(p, 'visitors-book', {});
  const calls = await p.evaluate(async () => { const { mount } = await import('./visitors-book.js'); window.__piece.destroy(); let n = 0; window.__piece = mount(document.getElementById('stage'), { onSign: () => new Promise(r => setTimeout(r, 300)).then(() => n++) }); window.__piece.sign('a@b.co'); window.__piece.sign('a@b.co'); await new Promise(r => setTimeout(r, 700)); return n; });
  assert.equal(calls, 1);
  await remount(p, 'visitors-book', { closed: 'The book is closed for the winter.' });
  assert.equal(await state(p), 'closed'); assert.equal(await p.locator('form').isVisible(), false);
});

await check('open shows the number, closing turns the sign and offers a note', 'door-sign', '', async p => {
  await remount(p, 'door-sign', {});
  await p.evaluate(async () => { const { mount } = await import('./door-sign.js'); window.__piece.destroy(); window.__at = Date.parse('2027-01-04T17:29:58Z'); window.__start = Date.now(); const d = [['09:00', '17:30']]; window.__piece = mount(document.getElementById('stage'), { hours: { mon: d, tue: d }, phone: '01632 960214', now: () => new Date(window.__at + Date.now() - window.__start), onNote: () => {} }); });
  assert.ok(await p.locator('a.cta-enamel').isVisible()); assert.equal(await p.getAttribute('.ds', 'data-open'), 'true');
  await p.waitForFunction(() => document.querySelector('.ds').dataset.open === 'false', null, { timeout: 6000 });
  assert.ok(await p.locator('textarea').isVisible()); assert.equal(await p.locator('a.cta-enamel').isVisible(), false);
  await p.waitForFunction(() => document.querySelector('.ds-face b').textContent === 'Closed');
});
await check('a note by keyboard; a failure keeps it', 'door-sign', '&at=2027-01-04T20:00Z&fail', async p => {
  await tabTo(p, 'textarea'); assert.ok(await focusRing(p)); await p.keyboard.type('Chair leg'); await p.keyboard.press('Tab'); await p.keyboard.type('a@b.co'); await p.keyboard.press('Tab'); assert.ok(await focusRing(p)); await p.keyboard.press('Enter');
  await until(p, 'error'); assert.equal(await p.inputValue('textarea'), 'Chair leg');
});
await check('a visitor on another clock is told both times', 'door-sign', '&at=2027-01-04T12:00Z', async p => { assert.match(await p.textContent('.ds-line'), /17:30.*06:30 (on|where)|17:30.*where you are/s); }, { timezoneId: 'Pacific/Auckland' });
await check('one loop, and it rests', 'door-sign', '', async p => { await p.hover('.ds-hang'); await resting(p); });
await check('reduced motion does not swing', 'door-sign', '', async p => { await p.hover('.ds-hang'); await p.waitForTimeout(200); assert.equal(await p.evaluate(() => window.__frames.size), 0); assert.match(await p.getAttribute('.ds-hang', 'style'), /rotate\(0(\.0+)?rad\)/); }, { reducedMotion: 'reduce' });

await check('arrows move between free keys, Book books the one taken', 'key-cabinet', '', async p => {
  await tabTo(p, 'input[type=radio]'); assert.ok(await focusRing(p)); await p.keyboard.press('Space');
  assert.equal(await p.evaluate(() => window.__piece.taken), '1');
  await p.keyboard.press('ArrowRight'); await p.waitForTimeout(800); assert.equal(await p.evaluate(() => window.__piece.taken), '2');
  assert.equal(await p.locator('.kc-hook[data-out]').count(), 1);
  await p.keyboard.press('Tab'); assert.ok(await focusRing(p)); assert.match(await p.evaluate(() => document.activeElement.textContent), /Book room 2/); await p.keyboard.press('Enter');
  await until(p, 'done'); assert.match(await p.textContent('h2'), /^5 rooms/); assert.equal(await p.locator('.kc-fly').count(), 0);
});
await check('a failed booking keeps the key', 'key-cabinet', '&fail', async p => { await p.evaluate(() => { window.__piece.take('1'); window.__piece.book(); }); await until(p, 'error'); assert.equal(await p.evaluate(() => window.__piece.taken), '1'); });
await check('one left and none left', 'key-cabinet', '&free=1', async p => {
  assert.match(await p.textContent('h2'), /^One room/);
  await p.evaluate(() => window.__piece.update({ rooms: [{ number: 1, free: false }] }));
  assert.match(await p.textContent('h2'), /^No rooms/); assert.equal(await p.locator('button.cta-plate').isVisible(), false); assert.equal(await p.locator('input:enabled').count(), 0);
});

await check('the number comes from the callback, tears by keyboard', 'queue-ticket', '', async p => {
  assert.doesNotMatch(await p.textContent('.qt-ticket'), /\d/);
  await tabTo(p, 'button'); assert.ok(await focusRing(p)); await p.keyboard.press('Enter');
  assert.equal(await state(p), 'busy'); assert.doesNotMatch(await p.textContent('.qt-ticket'), /\d/);
  await until(p, 'done'); assert.match(await p.textContent('.qt-ticket'), /18/); await p.waitForTimeout(1800);
  await tabTo(p, 'button'); await p.keyboard.press('Enter'); assert.ok(await p.locator('.qt-ticket.torn').count());
  await resting(p);
});
await check('drag the paper to tear it', 'queue-ticket', '', async p => {
  await p.evaluate(() => window.__piece.take()); await until(p, 'done'); await p.waitForTimeout(1800);
  const r = await p.locator('.qt-ticket').boundingBox(); const x = r.x + r.width / 2, y = r.y + r.height / 2;
  await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x, y + 100, { steps: 5 }); await p.mouse.up();
  assert.ok(await p.locator('.qt-ticket.torn').count());
});
await check('a failure or an empty answer prints nothing', 'queue-ticket', '&fail', async p => {
  await p.evaluate(() => window.__piece.take()); await until(p, 'error'); assert.equal(await p.evaluate(() => window.__piece.number), null);
  await remount(p, 'queue-ticket', {}); await p.evaluate(async () => { window.__piece.destroy(); const { mount } = await import('./queue-ticket.js'); window.__piece = mount(document.getElementById('stage'), { onTake: () => ({}) }); window.__piece.take(); });
  await until(p, 'error'); assert.doesNotMatch(await p.textContent('.qt-ticket'), /\d/);
});

const card = async p => { await p.check('input[value="Sash windows"]'); await p.fill('input[name=place]', 'Hebden Bridge'); await p.fill('input[name=email]', 'a@b.co'); };
await check('an empty card is refused', 'post-slot', '', async p => { await p.click('.ps-stamp'); assert.equal(await state(p), 'error'); });
await check('keyboard posts the card and it goes in', 'post-slot', '', async p => {
  await tabTo(p, 'input[type=checkbox]'); assert.ok(await focusRing(p)); await p.keyboard.press('Space');
  await tabTo(p, 'input[name=place]'); await p.keyboard.type('Leeds'); await p.keyboard.press('Tab'); await p.keyboard.type('a@b.co'); await p.keyboard.press('Enter');
  assert.equal(await state(p), 'busy'); await until(p, 'done'); assert.equal(await p.locator('form').isVisible(), false); assert.ok(await focusRing(p));
  await p.keyboard.press('Enter'); assert.equal(await state(p), 'idle'); assert.equal(await p.inputValue('input[name=place]'), '');
});
await check('a failed send brings the card back with every word', 'post-slot', '&fail', async p => {
  await card(p); await p.click('.ps-stamp'); await until(p, 'error'); await p.waitForTimeout(1200);
  assert.ok(await p.locator('form').isVisible()); assert.equal(await p.evaluate(() => document.querySelector('form').inert), false);
  assert.equal(await p.inputValue('input[name=place]'), 'Hebden Bridge'); assert.ok(await p.isChecked('input[value="Sash windows"]'));
  assert.match(await p.textContent('[role=status]'), /kept/);
});

await browser.close(); server.close(); server.closeAllConnections();
console.log(`${passed} passed, ${failed} failed`);
process.exitCode = failed ? 1 : 0;
