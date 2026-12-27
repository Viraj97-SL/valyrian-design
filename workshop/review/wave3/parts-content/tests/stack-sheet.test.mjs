// node --test workshop/review/wave3/parts-content/tests/stack-sheet.test.mjs   (needs the global Playwright)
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
  url = `http://127.0.0.1:${server.address().port}/${HOME}/stack-sheet/index.html`;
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
  }, ['stack-sheet', options, setup]);
  return { page, errors, done: async () => { assert.deepEqual(errors, []); await page.close(); } };
}
const base = { trigger: 'Open', title: 'Delete it?', body: ['Gone for good.'], confirmLabel: 'Delete', cancelLabel: 'Keep' };
const focused = (page) => page.evaluate(() => document.activeElement.textContent || document.activeElement.tagName);
const isOpen = (page) => page.evaluate(() => api.isOpen);
const shut = (page) => page.waitForFunction(() => !api.isOpen);
const overflow = (page) => page.evaluate(() => document.documentElement.style.overflow);

test('a modal dialog with a name and a description; focus on the heading, or on the safe choice', async () => {
  for (const [danger, first] of [[false, 'Delete it?'], [true, 'Keep']]) {
    const { page, done } = await open({ ...base, danger });
    await page.getByRole('button', { name: 'Open' }).press('Enter');
    assert.equal(await page.getByRole('dialog', { name: 'Delete it?' }).count(), 1);
    assert.equal(await page.evaluate(() => document.querySelector('dialog').matches(':modal')), true);
    assert.equal(await focused(page), first);
    assert.equal(await overflow(page), 'hidden');
    await done();
  }
});
test('Tab stays inside, Escape closes, focus and scrolling come back', async () => {
  const { page, done } = await open(base);
  await page.getByRole('button', { name: 'Open' }).press('Enter');
  for (const key of ['Tab', 'Shift+Tab']) for (let i = 0; i < 7; i++) { await page.keyboard.press(key); assert.equal(await page.evaluate(() => !!document.activeElement.closest('dialog')), true, key); }
  await page.keyboard.press('Escape'); await shut(page);
  assert.equal(await focused(page), 'Open');
  assert.equal(await overflow(page), '');
  assert.deepEqual(await page.evaluate(() => seen.filter((s) => s[0] === 'close').map((s) => s[1].result)), ['cancel']);
  await done();
});
test('confirm waits for the work, cannot be left or doubled meanwhile, then reports it', async () => {
  const { page, done } = await open(base, { setup: '{ onConfirm: () => new Promise((ok) => { calls.push(1); window.finish = ok; }) }' });
  await page.getByRole('button', { name: 'Open' }).click();
  const confirm = page.locator('.ss-primary');
  await confirm.click(); await confirm.click({ force: true });
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  assert.equal(await isOpen(page), true);
  assert.equal(await page.evaluate(() => calls.length), 1);
  await page.evaluate(() => finish()); await shut(page);
  assert.deepEqual(await page.evaluate(() => seen.filter((s) => s[0] === 'close').map((s) => s[1].result)), ['confirm']);
  await done();
});
test('a failure keeps the sheet up and says so', async () => {
  const { page, done } = await open(base, { setup: '{ onConfirm: () => Promise.reject(new Error("no")) }' });
  await page.getByRole('button', { name: 'Open' }).click();
  await page.locator('.ss-primary').click();
  assert.match(await page.getByRole('alert').innerText(), /did not work/);
  assert.equal(await isOpen(page), true);
  assert.equal(await page.locator('.ss-primary').innerText(), 'Delete');
  await done();
});
test('a click outside closes an ordinary sheet and not a dangerous one', async () => {
  for (const [danger, stays] of [[false, false], [true, true]]) {
    const { page, done } = await open({ ...base, danger });
    await page.getByRole('button', { name: 'Open' }).click();
    await page.waitForTimeout(550);
    await page.mouse.click(10, 10);
    await page.waitForTimeout(450);
    assert.equal(await isOpen(page), stays);
    await done();
  }
});
test('long text scrolls inside and the buttons stay in view on a small phone', async () => {
  const { page, done } = await open({ ...base, body: Array(20).fill('A long paragraph of terms to read through.') }, { width: 320, height: 568 });
  await page.getByRole('button', { name: 'Open' }).click(); await page.waitForTimeout(550);
  const b = await page.locator('.ss-primary').boundingBox();
  assert.ok(b.y + b.height <= 568);
  assert.equal(await page.getAttribute('.ss-body', 'tabindex'), '0', 'the text can be scrolled from the keyboard');
  await done();
});
test('destroy while open leaves the page as it was', async () => {
  const { page, done } = await open(base, { reducedMotion: 'reduce' });
  await page.evaluate(() => { api.open(); api.destroy(); api.destroy(); });
  assert.equal(await overflow(page), '');
  assert.equal(await page.locator('dialog, .ss').count(), 0);
  await done();
});
