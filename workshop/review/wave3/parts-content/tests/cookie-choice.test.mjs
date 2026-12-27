// node --test workshop/review/wave3/parts-content/tests/cookie-choice.test.mjs   (needs the global Playwright)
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
  url = `http://127.0.0.1:${server.address().port}/${HOME}/cookie-choice/index.html`;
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
  }, ['cookie-choice', options, setup]);
  return { page, errors, done: async () => { assert.deepEqual(errors, []); await page.close(); } };
}
const record = { setup: '{ onChoose: (c) => { calls.push(c); } }' };
const yes = { name: 'Accept optional cookies' }, no = { name: 'Only necessary cookies' };

test('two buttons with the same size and the same look, at every width', async () => {
  for (const width of [1000, 390, 320]) {
    const { page, done } = await open({}, { width, ...record });
    const [a, b] = await page.$$eval('.cc-buttons button', (all) => all.map((x) => { const s = getComputedStyle(x); return [x.offsetWidth, x.offsetHeight, s.backgroundColor, s.color, s.fontWeight, s.fontSize, s.border]; }));
    assert.deepEqual(a, b, `at ${width}`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    await done();
  }
});
test('it does not take focus, block the page or store anything', async () => {
  const { page, done } = await open({}, record);
  assert.equal(await page.evaluate(() => document.activeElement === document.body && !document.querySelector('dialog')), true);
  await page.getByRole('button', yes).press('Enter');
  assert.deepEqual(await page.evaluate(() => [calls, document.cookie, localStorage.length, sessionStorage.length, seen.map((s) => s[1].choice)]), [['all'], '', 0, 0, ['all']]);
  assert.match(await page.getByRole('status').innerText(), /accepted/);
  assert.equal(await page.getByRole('button', yes).count(), 0);
  await done();
});
test('the other answer, the details, and asking again with focus returned', async () => {
  const { page, done } = await open({ details: [{ name: 'Session', purpose: 'Keeps the basket.' }], link: { href: 'javascript:alert(1)' } }, record);
  assert.equal(await page.locator('a').count(), 0, 'a script address is not made into a link');
  await page.locator('summary').press('Enter');
  assert.match(await page.locator('dl').innerText(), /Session \(always on\)/);
  await page.getByRole('button', no).click();
  await page.evaluate(() => { const b = document.createElement('button'); b.textContent = 'Cookie settings'; document.body.append(b); b.focus(); api.open(); });
  assert.equal(await page.evaluate(() => document.activeElement.className), 'cc-slip');
  await page.getByRole('button', no).click();
  assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Cookie settings');
  assert.deepEqual(await page.evaluate(() => calls), ['necessary', 'necessary']);
  await done();
});
test('if saving fails the question stays and says so', async () => {
  const { page, done } = await open({}, { setup: '{ onChoose: () => Promise.reject(new Error("offline")) }' });
  await page.getByRole('button', no).click();
  assert.match(await page.getByRole('status').innerText(), /could not be saved/);
  assert.equal(await page.getByRole('button', no).getAttribute('aria-disabled'), null);
  await page.evaluate(() => { api.destroy(); api.destroy(); });
  assert.equal(await page.locator('main > *').count(), 0);
  await done();
});
