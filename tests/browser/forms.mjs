// Use: node tests/browser/forms.mjs (needs Playwright; not part of npm test).
// Puts each input piece in a real <form method="post">, sends it with and without JavaScript and reads
// what arrives, then drives the keyboard, paste, errors and the phone's native picker.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { fileURLToPath } from 'node:url';
import { server } from '../../scripts/serve.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url)), home = 'plugins/valyrian-design/skills/design-pieces/assets';
const load = () => { const r = createRequire(import.meta.url); try { return r('playwright'); } catch { return r(`${execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim()}/playwright`); } };
await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
const origin = `http://127.0.0.1:${server.address().port}`;
const browser = await load().chromium.launch();
let failures = 0;

async function open(id, { js = true, options, body, context: extra = {} } = {}) {
  const { sample } = JSON.parse(readFileSync(`${root}${home}/${id}/piece.json`, 'utf8'));
  const piece = await import(pathToFileURL(`${root}${home}/${id}/${id}.js`).href);
  const context = await browser.newContext({ javaScriptEnabled: js, locale: 'en-GB', ...extra }), page = await context.newPage(), posts = [], errors = [], requests = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => requests.push(r.url()));
  const o = { ...sample, ...options };
  await page.route('**/sink', (route) => { posts.push(route.request().postDataBuffer()?.toString('latin1') ?? ''); return route.fulfill({ contentType: 'text/html', body: '<p id=got>got</p>' }); });
  await page.route('**/fixture.html', (route) => route.fulfill({ contentType: 'text/html', body: `<!doctype html><meta charset=utf-8><link rel=stylesheet href=./${id}.css><form method=post action="${origin}/sink"${id === 'upload-folder' ? ' enctype="multipart/form-data"' : ''}>${body ?? piece.html(o)}<button id=send>Send</button></form>
<script type=module>import { mount } from './${id}.js'; window.api = mount(document.querySelector('form'), ${JSON.stringify(o)}); window.ready = true;</script>` }));
  await page.goto(`${origin}/${home}/${id}/fixture.html`);
  if (js) await page.waitForFunction(() => window.ready);
  const send = async () => { await page.click('#send'); await page.waitForTimeout(250); return posts.at(-1); };
  return { page, posts, errors, requests, send, done: async () => { assert.deepEqual(errors, []); await context.close(); } };
}
async function check(name, fn) {
  try { await fn(); console.log('ok  ', name); } catch (e) { failures++; console.log('FAIL', name, '\n    ', e.message.split('\n').slice(0, 14).join('\n     ')); }
}
const params = (body) => [...new URLSearchParams(body)];

for (const js of [false, true]) {
  const how = js ? 'with JavaScript' : 'without JavaScript';
  await check(`choice sets post ${how}`, async () => {
    const t = await open('choice-sets', { js });
    await t.send();
    assert.equal(t.posts.length, 0, 'a required radio stops the form');
    if (js) assert.match(await t.page.textContent('.vf-sum'), /Choose a wrapping paper/);
    await t.page.check('input[value=marbled]');
    assert.deepEqual(params(await t.send()), [['paper', 'marbled'], ['extra', 'note']]);
    await t.done();
  });
  await check(`code posts ${how}`, async () => {
    const t = await open('code-tiles', { js });
    await t.page.fill('#code', '481902');
    assert.deepEqual(params(await t.send()), [['code', '481902']]);
    await t.done();
  });
  await check(`card boxes never reach the form ${how}`, async () => {
    const t = await open('card-counter', { js });
    await t.page.fill('#cc-number', '4111 1111 1111 1111'); await t.page.fill('#cc-exp', '09/49'); await t.page.fill('#cc-csc', '123'); await t.page.fill('#cc-name', 'Sam Example');
    const n = t.requests.length;
    assert.equal(await t.send(), '');
    assert.ok(t.requests.slice(n).every((u) => !/4111/.test(u)));
    await t.done();
  });
  await check(`a number that is not a test number is refused ${how}`, async () => {
    const t = await open('card-counter', { js });
    await t.page.fill('#cc-number', '4929000000006'); await t.page.fill('#cc-exp', '09/49'); await t.page.fill('#cc-csc', '123'); await t.page.fill('#cc-name', 'Sam');
    await t.send();
    assert.equal(t.posts.length, 0);
    if (js) {
      assert.match(await t.page.textContent('#cc-number-err'), /published test numbers only/);
      assert.equal(await t.page.inputValue('#cc-number'), '', 'emptied when left');
      assert.doesNotMatch(await t.page.textContent('.cc-card'), /4929/);
      assert.equal(await t.page.evaluate(() => localStorage.length + sessionStorage.length + document.cookie.length), 0);
    }
    await t.done();
  });
  await check(`files go with the form ${how}`, async () => {
    const t = await open('upload-folder', { js });
    await t.page.setInputFiles('#drawings', [{ name: 'one.pdf', mimeType: 'application/pdf', buffer: Buffer.from('first') }, { name: 'two.png', mimeType: 'image/png', buffer: Buffer.from('second') }]);
    if (js) await t.page.click('[aria-label="Move two.png up"]');
    const body = await t.send();
    assert.match(body, /filename="one\.pdf"/);
    assert.match(body, /filename="two\.png"/);
    if (js) assert.ok(body.indexOf('two.png') < body.indexOf('one.pdf'), 'in the order on screen');
    await t.done();
  });
  await check(`select posts ${how}`, async () => {
    const t = await open('drawer-select', { js });
    await t.send();
    assert.equal(t.posts.length, 0);
    if (js) { await t.page.focus('#vegetable-box'); await t.page.keyboard.press('k'); await t.page.keyboard.press('Enter'); } else await t.page.selectOption('#vegetable', 'Kale');
    assert.deepEqual(params(await t.send()), [['vegetable', 'Kale']]);
    await t.done();
  });
  await check(`stay posts ${how}`, async () => {
    const t = await open('stay-diary', { js, options: { from: '', to: '' } });
    await t.send();
    assert.equal(t.posts.length, 0);
    await t.page.fill('#stay-from', '2027-02-01'); await t.page.fill('#stay-to', '2027-02-03');
    assert.deepEqual(params(await t.send()), [['stay-from', '2027-02-01'], ['stay-to', '2027-02-03']]);
    await t.done();
  });
}

await check('choice sets: choose all, mixed state, a minimum and read-only', async () => {
  const t = await open('choice-sets');
  const all = t.page.locator('[data-all]');
  assert.equal(await all.evaluate((n) => n.indeterminate), true);
  await all.check();
  assert.equal(await t.page.locator('input[name=extra]:checked').count(), 3);
  await all.uncheck(); await t.page.check('input[value=brown]'); await t.send();
  assert.equal(t.posts.length, 0, 'at least one extra');
  assert.match(await t.page.textContent('.vf-sum'), /at least one extra/);
  await t.done();
  const r = await open('choice-sets', { options: { groups: [{ name: 'x', legend: 'X', readonly: true, options: [{ value: 'a', label: 'A', checked: true }, { value: 'b', label: 'B' }] }] } });
  assert.deepEqual(params(await r.send()), [['x', 'a']]);
  await r.done();
});
await check('code: paste is cleaned, refusal says why and selects, one tab stop', async () => {
  const t = await open('code-tiles');
  await t.page.focus('#code');
  await t.page.evaluate(() => { const d = new DataTransfer(); d.setData('text', 'Your code is 481 902.'); document.getElementById('code').dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); });
  assert.equal(await t.page.inputValue('#code'), '481902');
  assert.equal(await t.page.locator('.ct-slot.full').count(), 6);
  await t.page.evaluate(() => window.api.refuse('That code has expired.'));
  assert.match(await t.page.textContent('#code-err'), /expired/);
  await t.page.keyboard.type('7');
  assert.equal(await t.page.inputValue('#code'), '7', 'typing replaces the refused code');
  await t.page.keyboard.press('Tab');
  assert.equal(await t.page.evaluate(() => document.activeElement.id), 'send');
  await t.done();
});
await check('upload: wrong type and size are refused, a failure can be tried again', async () => {
  const t = await open('upload-folder');
  await t.page.evaluate(async () => {
    const { mount } = await import('./upload-folder.js');
    const box = document.body.appendChild(document.createElement('form')); box.id = 'second';
    let tries = 0;
    mount(box, { id: 'f2', name: 'f2', maxBytes: 100, upload: async (file) => { if (!tries++) throw new Error('The connection dropped.'); return `id-${file.name}`; } });
  });
  await t.page.setInputFiles('#f2', [{ name: 'a.pdf', mimeType: 'application/pdf', buffer: Buffer.from('x') }, { name: 'b.exe', mimeType: 'application/x', buffer: Buffer.from('x') }, { name: 'c.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(101) }]);
  assert.match(await t.page.textContent('#second .vf-err'), /b\.exe was not added.*c\.pdf was not added/);
  await t.page.click('#second .uf-retry');
  await t.page.waitForSelector('#second [data-state=done]');
  assert.equal(await t.page.locator('#second input[type=hidden][name=f2]').getAttribute('value'), 'id-a.pdf');
  await t.page.click('#second .uf-remove');
  assert.equal(await t.page.locator('#second .uf-item').count(), 0);
  await t.done();
});
await check('select: many, typed filter, 2,000 items and the list flips', async () => {
  const options = Array.from({ length: 2000 }, (_, i) => `Variety ${i + 1}`);
  const t = await open('drawer-select', { options: { options, filter: true } });
  await t.page.setViewportSize({ width: 800, height: 500 });
  await t.page.evaluate(() => { document.querySelector('form').style.paddingTop = '330px'; });
  const t0 = Date.now();
  await t.page.click('#vegetable-box'); await t.page.keyboard.type('1999');
  assert.ok(Date.now() - t0 < 4000, 'quick enough');
  assert.equal(await t.page.locator('[role=option]:visible').count(), 1);
  assert.ok(await t.page.locator('.ds-pop.up').count(), 'no room below');
  await t.page.keyboard.press('Enter');
  assert.deepEqual(params(await t.send()), [['vegetable', 'Variety 1999']]);
  await t.done();
  const m = await open('drawer-select', { options: { options: ['A', 'B', 'C'], multiple: true, max: 2 } });
  await m.page.focus('#vegetable-box');
  for (const key of ['ArrowDown', 'Space', 'ArrowDown', 'Space', 'ArrowDown', 'Space', 'Escape']) await m.page.keyboard.press(key);
  assert.equal(await m.page.getAttribute('#vegetable-box', 'aria-expanded'), 'false');
  assert.deepEqual(params(await m.send()), [['vegetable', 'A'], ['vegetable', 'B']]);
  await m.done();
});
await check('select: on touch the native picker stays', async () => {
  const t = await open('drawer-select', { context: { hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } } });
  assert.equal(await t.page.locator('[role=combobox]').count(), 0);
  assert.ok(await t.page.locator('#vegetable').isVisible());
  await t.done();
});
for (const timezoneId of ['Europe/London', 'Pacific/Auckland', 'America/Los_Angeles']) {
  await check(`stay: the keyboard grid keeps its dates in ${timezoneId}`, async () => {
    const t = await open('stay-diary', { context: { timezoneId }, options: { from: '', to: '', today: '2027-03-01' } });
    await t.page.focus('[data-day="2027-03-01"]');
    await t.page.keyboard.press('End'); await t.page.keyboard.press('ArrowDown'); await t.page.keyboard.press('ArrowDown'); await t.page.keyboard.press('ArrowDown');
    await t.page.keyboard.press('Enter');
    await t.page.keyboard.press('ArrowRight'); await t.page.keyboard.press('Enter');
    assert.deepEqual(params(await t.send()), [['stay-from', '2027-03-28'], ['stay-to', '2027-03-29']]);
    await t.done();
  });
}
await check('stay: a short stay is refused in words and the arrival is kept', async () => {
  const t = await open('stay-diary', { options: { from: '', to: '' } });
  await t.page.click('[data-day="2026-12-29"]'); await t.page.click('[data-day="2026-12-30"]', { force: true });
  assert.equal(await t.page.inputValue('#stay-from'), '2026-12-29');
  assert.equal(await t.page.inputValue('#stay-to'), '');
  assert.match(await t.page.textContent('#stay-to-err'), /shortest stay from that day is 3 nights/);
  await t.page.keyboard.press('PageDown');
  assert.equal(await t.page.evaluate(() => document.activeElement.dataset.day), '2027-01-30');
  await t.done();
});

await check('every piece: no sideways scroll at 320, 390, 768 and 1440, and destroy leaves nothing', async () => {
  for (const id of ['stay-diary', 'upload-folder', 'drawer-select', 'choice-sets', 'code-tiles', 'card-counter']) {
    for (const width of [320, 390, 768, 1440]) {
      const context = await browser.newContext({ viewport: { width, height: 800 } }), page = await context.newPage(), errors = [];
      page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
      await page.goto(`${origin}/${home}/${id}/index.html`); await page.waitForTimeout(700);
      const wide = await page.evaluate(() => {
        const out = [...document.querySelectorAll('form *')].filter((n) => { const r = n.getBoundingClientRect(); return r.width > 1 && (r.right > innerWidth + 1 || r.left < -1) && !n.closest('.vf-sr,[hidden]'); });
        return [document.documentElement.scrollWidth - innerWidth, out.slice(0, 3).map((n) => `${n.tagName}.${n.className}`)];
      });
      assert.deepEqual(wide, [0, []], `${id} at ${width}`);
      assert.deepEqual(errors, [], `${id} at ${width}`);
      await context.close();
    }
    const t = await open(id);
    assert.equal(await t.page.evaluate(() => { window.api.destroy(); return document.querySelector('form').children.length; }), 1, `${id} left something behind`);
    await t.done();
  }
});

await browser.close(); server.close(); server.closeAllConnections();
process.exitCode = failures ? 1 : 0;
