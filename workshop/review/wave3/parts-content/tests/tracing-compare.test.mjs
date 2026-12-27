// node --test workshop/review/wave3/parts-content/tests/tracing-compare.test.mjs   (needs the global Playwright)
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { server } from '../../../../../scripts/serve.mjs';

const { chromium } = createRequire('/')(`${execSync('npm root -g').toString().trim()}/playwright`);
const HOME = 'plugins/valyrian-design/skills/design-pieces/assets';
let browser, url;
before(async () => {
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
  url = `http://127.0.0.1:${server.address().port}/${HOME}/tracing-compare/index.html`;
  browser = await chromium.launch();
});
after(async () => { await browser.close(); server.close(); server.closeAllConnections(); });

/** A blank stage with the piece mounted on it, its handle in window.api and every event in window.seen. */
async function open(options = {}, { width = 1000, height = 800, setup = '', ...context } = {}) {
  const page = await browser.newPage({ viewport: { width, height }, ...context }), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url);
  await page.evaluate(async ([id, options, setup]) => {
    const { mount } = await import(`./${id}.js`), main = document.querySelector('main');
    main.replaceChildren(); window.seen = []; window.calls = [];
    for (const n of ['change', 'open', 'close', 'choose']) main.addEventListener(`${id}:${n}`, (e) => seen.push([n, e.detail]));
    const extra = setup ? new Function(`return (${setup})`)() : {};
    window.api = mount(main, { ...options, ...extra });
  }, ['tracing-compare', options, setup]);
  return { page, errors, done: async () => { assert.deepEqual(errors, []); await page.close(); } };
}
const data = { title: 'Plans', names: ['One', 'Two'], rows: [{ label: 'Visits', a: '2', b: '6' }, { label: 'Reply', a: 'Same day', b: 'Same day' }, { label: '<img src=x onerror=alert(1)>', a: '£1', b: '£2' }] };
const range = 'input[type=range]';

test('the plain table carries everything; the sheets are hidden from screen readers', async () => {
  const { page, done } = await open(data);
  assert.equal(await page.locator('.tc-glass[aria-hidden=true]').count(), 1);
  assert.deepEqual(await page.locator('tbody tr').allInnerTexts().then((r) => r.map((t) => t.replace(/\s+/g, ' ').trim())), ['Visits 2 6', 'Reply Same day (both)', '<img src=x onerror=alert(1)> £1 £2']);
  assert.equal(await page.locator('img').count(), 0, 'client words are text, never markup');
  await done();
});
test('both sheets lay out row for row, so equal rows fall on each other', async () => {
  for (const width of [1200, 320]) {
    const { page, done } = await open(data, { width });
    await page.evaluate(() => api.set(1, false));
    const rows = await page.evaluate(() => [...document.querySelectorAll('.tc-sheet')].map((s) => [...s.querySelectorAll('.tc-row')].map((r) => { const b = r.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.height)]; })));
    assert.deepEqual(rows[0], rows[1], `at ${width}`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    await done();
  }
});
test('keyboard: the slider and both buttons, with one announcement and one event for each change', async () => {
  const { page, done } = await open(data);
  await page.focus(range); await page.keyboard.press('End');
  assert.match(await page.locator('[role=status]').innerText(), /2 of 3 rows differ/);
  assert.equal(await page.getAttribute(range, 'aria-valuetext'), 'Differences only');
  await page.keyboard.press('Home');
  await page.getByRole('button', { name: 'Differences only' }).press('Enter');
  assert.equal(await page.getByRole('button', { name: 'Differences only' }).getAttribute('aria-pressed'), 'true');
  assert.deepEqual(await page.evaluate(() => seen.map((s) => s[1].together)), [true, false, true]);
  await done();
});
test('dragging the upper sheet lays it down', async () => {
  const { page, done } = await open(data);
  const b = await page.locator('.tc-b').boundingBox();
  await page.mouse.move(b.x + 60, b.y + 60); await page.mouse.down(); await page.mouse.move(b.x - 500, b.y + 60, { steps: 6 }); await page.mouse.up();
  assert.equal(await page.evaluate(() => api.value), 1);
  await done();
});
test('reduced motion does not glide; update and destroy work', async () => {
  const { page, done } = await open(data, { reducedMotion: 'reduce' });
  await page.getByRole('button', { name: 'Differences only' }).click();
  assert.equal(await page.locator('.tc-glide').count(), 0);
  await page.evaluate(() => api.update({ rows: [{ label: 'Only', a: '1', b: '1' }] }));
  assert.equal(await page.locator('tbody tr').count(), 1);
  await page.evaluate(() => { api.destroy(); api.destroy(); });
  assert.equal(await page.locator('main > *').count(), 0);
  await done();
});
