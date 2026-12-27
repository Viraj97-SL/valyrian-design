// Drives the four ai-kit pieces in a real browser. node tests/browser/ai-kit-a.mjs
// Needs Playwright installed globally; it is not part of `npm test`.
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire('/')(`${execSync('npm root -g').toString().trim()}/playwright`);
const root = fileURLToPath(new URL('../../plugins/valyrian-design/skills/design-pieces/assets', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const server = createServer((q, a) => {
  const f = path.join(root, path.normalize(q.url.split('?')[0]));
  if (!f.startsWith(root) || !existsSync(f) || statSync(f).isDirectory()) { a.writeHead(404); return a.end(); }
  a.writeHead(200, { 'content-type': TYPES[path.extname(f)] ?? 'application/octet-stream' });
  a.end(readFileSync(f));
});
await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();
const IDS = ['checked-sources', 'run-timeline', 'approval-gate', 'memory-drawer'];
let failures = 0;

async function check(name, id, fn, context = {}) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, ...context });
  const errors = [], outside = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && errors.push(m.text()));
  page.on('request', (r) => { if (!r.url().startsWith(base) && !r.url().startsWith('blob:')) outside.push(r.url()); });
  try {
    await page.goto(`${base}/${id}/index.html`, { waitUntil: 'networkidle' });
    await fn(page);
    assert.deepEqual(errors, []);
    assert.deepEqual(outside, [], 'no network requests');
    console.log('ok   ', id, name);
  } catch (e) { failures++; console.log('FAIL ', id, name, '\n     ', e.message.split('\n').slice(0, 8).join('\n      ')); } finally { await page.close(); }
}
const active = (page) => page.evaluate(() => { let a = document.activeElement; while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement; return `${a?.tagName} ${a?.className} ${a?.textContent?.slice(0, 80)}`; });
const piece = (page, body, arg) => page.evaluate(body, arg);
const overflow = (page) => page.evaluate(() => {
  const wide = [];
  const stage = document.querySelector('[data-ai-kit]').shadowRoot.querySelector('.stage');
  const limit = stage.getBoundingClientRect().right + 1;
  for (const el of stage.querySelectorAll('*')) {
    if (el.closest('.tabs,.thread,.handle,.bar,.knob,.cursor,.sr,thead,.pin') || !el.getClientRects().length) continue;
    if (el.getBoundingClientRect().right > limit) wide.push(`${el.tagName}.${el.getAttribute('class')}`);
  }
  return [document.documentElement.scrollWidth - document.documentElement.clientWidth, wide.slice(0, 5)];
});

for (const id of IDS) {
  for (const width of [320, 390, 768, 1440]) {
    await check(`fits ${width}px`, id, async (p) => assert.deepEqual(await overflow(p), [0, []]), { viewport: { width, height: 800 }, hasTouch: width < 500 });
  }
  await check('can be destroyed and mounted again, twice over', id, async (p) => {
    await piece(p, async (i) => {
      const { mount } = await import(`./${i}.js`);
      const el = document.getElementById('stage');
      el.piece.destroy();
      const a = mount(el, {}); a.destroy(); a.destroy?.();
      el.piece = mount(el, {});
    }, id);
    assert.equal(await p.locator('[data-ai-kit]').count(), 1);
  });
  await check('text from data is never markup', id, async (p) => {
    await piece(p, async (i) => {
      const { mount } = await import(`./${i}.js`);
      const el = document.getElementById('stage');
      el.piece.destroy();
      const x = '<img src=x onerror="window.hit=1">';
      const data = {
        'checked-sources': { question: x, documents: [{ id: 'd', title: x, name: x, text: `${x} one two three` }], claims: [{ text: x, citations: [{ document: 'd', quote: x }] }] },
        'run-timeline': { title: x, spans: [{ id: x, name: x, start: 0, end: 5, attributes: { input: x, output: x } }] },
        'approval-gate': { request: { id: x, title: x, actor: x, reason: x, changes: [{ id: x, about: x, field: x, before: x, after: x }], messages: [{ to: x, subject: x, body: x }], calls: [{ tool: x, arguments: { x } }], always: { covers: x } } },
        'memory-drawer': { notes: [{ id: x, text: x, group: x, source: { quote: x, date: x } }] },
      }[i];
      el.piece = mount(el, data);
    }, id);
    await p.waitForTimeout(200);
    assert.equal(await p.evaluate(() => window.hit), undefined);
    assert.equal(await p.locator('img[src=x]').count(), 0);
  });
  await check('starts empty without breaking', id, async (p) => {
    await piece(p, async (i) => { const { mount } = await import(`./${i}.js`); const el = document.getElementById('stage'); el.piece.destroy(); el.piece = mount(el); }, id);
    assert.ok((await p.locator('.empty:visible, .blank:visible').count()) === 1);
  });
}

await check('keyboard moves between claims; states are announced', 'checked-sources', async (p) => {
  await p.locator('.claim.on').focus();
  await p.keyboard.press('ArrowDown');
  assert.match(await active(p), /You can send the notice by email/);
  await p.waitForTimeout(200);
  assert.match(await p.locator('[role=status]').textContent(), /Claim 3 of 4\. Quote differs/);
  assert.equal(await p.locator('.proof del').count() > 0, true);
  await p.keyboard.press('End');
  assert.match(await p.locator('.proof').textContent(), /Not found in the sources/);
  assert.equal(await p.locator('.thread path').count(), 0);
  assert.equal(await p.locator('mark').count(), 0);
  await p.keyboard.press('Home'); await p.keyboard.press('Enter');
  assert.match(await active(p), /DIV pane/);
  await p.keyboard.press('Escape');
  assert.match(await active(p), /claim on/);
});
await check('the thread lets go when the passage scrolls away, says which way, and comes back', 'checked-sources', async (p) => {
  await p.waitForTimeout(800);
  assert.ok(await p.locator('.thread path').count() > 0);
  await p.locator('.pane').evaluate((el) => { el.style.maxHeight = '160px'; el.scrollTop = 0; el.dispatchEvent(new Event('scroll')); });
  await p.waitForTimeout(150);
  assert.match(await p.locator('.away').textContent(), /below/);
  assert.equal(await p.locator('.thread path').count(), 0);
  await p.locator('.pane').evaluate((el) => { el.scrollTop = el.scrollHeight; });
  await p.waitForTimeout(150);
  assert.match(await p.locator('.away').textContent(), /above/);
  await p.locator('.away').click();
  await p.waitForTimeout(900);
  assert.ok(await p.locator('.thread path').count() > 0);
  await p.setViewportSize({ width: 600, height: 800 });
  await p.waitForTimeout(900);
  assert.equal(await p.locator('li .source').count(), 1, 'document moves under the claim');
});

await check('the runner is a slider and Space replays with one loop', 'run-timeline', async (p) => {
  const knob = p.getByRole('slider');
  await knob.focus();
  await p.keyboard.press('End');
  assert.equal(await knob.getAttribute('aria-valuenow'), '38.4');
  await p.keyboard.press('Home'); await p.keyboard.press('PageDown');
  assert.equal(await knob.getAttribute('aria-valuenow'), '1.8');
  // Count frames that are really waiting: a cancelled one is not.
  await p.evaluate(() => {
    const raf = window.requestAnimationFrame.bind(window), cancel = window.cancelAnimationFrame.bind(window), waiting = new Set();
    window.waiting = waiting; window.peak = 0;
    window.requestAnimationFrame = (f) => { const id = raf((t) => { waiting.delete(id); f(t); }); waiting.add(id); window.peak = Math.max(window.peak, waiting.size); return id; };
    window.cancelAnimationFrame = (id) => { waiting.delete(id); cancel(id); };
  });
  await p.keyboard.press(' ');
  await p.waitForTimeout(600);
  for (let i = 0; i < 4; i++) { await p.keyboard.press(' '); await p.keyboard.press(' '); }
  await p.waitForTimeout(400);
  assert.ok(Number(await knob.getAttribute('aria-valuenow')) > 3);
  await p.keyboard.press(' ');
  await p.waitForTimeout(200);
  assert.deepEqual(await p.evaluate(() => [window.waiting.size, window.peak <= 2]), [0, true]);
});
await check('dragging the ruler seeks; groups fold; a step can be chosen; cost mode', 'run-timeline', async (p) => {
  const r = await p.locator('.ticks').boundingBox();
  await p.mouse.move(r.x + r.width * 0.5, r.y + r.height / 2); await p.mouse.down(); await p.mouse.move(r.x + r.width * 0.9, r.y + 5); await p.mouse.up();
  assert.ok(Math.abs(Number(await p.getByRole('slider').getAttribute('aria-valuenow')) - 34.5) < 1);
  await p.getByRole('button', { name: /^Gather figures/ }).click();
  await p.locator('.fold[aria-expanded=true]').click();
  assert.equal(await p.locator('.row').count(), 5);
  await p.getByRole('button', { name: /^Plan the work/ }).click();
  assert.match(await p.locator('.now h3').textContent(), /^Plan the work$/);
  await p.getByRole('button', { name: 'by cost' }).click();
  assert.equal(await p.getByRole('slider').isVisible(), false);
  await p.getByRole('button', { name: 'Follow the replay' }).isVisible();
  await p.evaluate(() => document.getElementById('stage').piece.select(null));
  assert.match(await p.locator('.now h3').textContent(), /^Cost most: Analyse/);
});
await check('500 steps and 5,000 steps keep the page small and quick', 'run-timeline', async (p) => {
  for (const n of [500, 5000]) {
    const ms = await p.evaluate((count) => {
      const spans = Array.from({ length: count }, (_, i) => ({ id: `s${i}`, name: `step ${i}`, start: i * 10, end: i * 10 + 9, attributes: { cost_usd: 0.001 } }));
      const t = performance.now(); document.getElementById('stage').piece.update({ spans }); return performance.now() - t;
    }, n);
    assert.ok(ms < 1500, `${n} took ${ms} ms`);
    assert.ok(await p.locator('.row').count() < 40, 'only rows in view are drawn');
  }
  await p.locator('.scroll').evaluate((el) => { el.scrollTop = el.scrollHeight; });
  await p.waitForTimeout(100);
  assert.equal(await p.getByRole('button', { name: 'step 4999' }).count(), 1);
});
await check('a phone opens with the finding and the longest three', 'run-timeline', async (p) => {
  assert.equal(await p.locator('.row').count(), 3);
  await p.getByRole('button', { name: 'Show all 8 steps' }).click();
  assert.equal(await p.locator('.row').count(), 8);
  assert.equal(await p.locator('kbd:visible').count(), 0);
}, { viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true });
await check('reduced motion replays step by step', 'run-timeline', async (p) => {
  await p.evaluate(() => document.getElementById('stage').piece.seek(0));
  await p.getByRole('button', { name: /^Play/ }).click();
  await p.waitForTimeout(1100);
  assert.equal(await p.getByRole('slider').getAttribute('aria-valuenow'), '1.8');
}, { reducedMotion: 'reduce' });

const decisions = (p) => p.evaluate(() => { window.seen = []; document.getElementById('stage').addEventListener('approval-gate:decision', (e) => window.seen.push(e.detail)); });
await check('A allows only with focus in the card; the bar waits for the server', 'approval-gate', async (p) => {
  await decisions(p);
  await p.keyboard.press('a');
  assert.equal(await p.evaluate(() => window.seen.length), 0);
  await p.locator('.gate').focus();
  await p.keyboard.press('a'); await p.keyboard.press('a');
  assert.equal(await p.locator('.gate').getAttribute('data-state'), 'sending');
  await p.waitForTimeout(1000);
  assert.equal(await p.locator('.gate').getAttribute('data-state'), 'allowed');
  assert.deepEqual(await p.evaluate(() => window.seen.map((d) => d.decision)), ['allow_once']);
});
await check('"always" takes two presses and has no key', 'approval-gate', async (p) => {
  await decisions(p);
  await p.locator('.gate').focus();
  await p.keyboard.press('s');
  await p.getByRole('button', { name: /Always for this/ }).click();
  assert.equal(await p.evaluate(() => window.seen.length), 0);
  await p.getByRole('button', { name: 'Allow now, and always for this' }).click();
  assert.equal(await p.evaluate(() => window.seen[0].decision), 'allow_always');
});
await check('refusing needs a reason, which is sent as written', 'approval-gate', async (p) => {
  await decisions(p);
  await p.locator('.gate').focus();
  await p.keyboard.press('r');
  const send = p.getByRole('button', { name: 'Send refusal' });
  assert.equal(await send.isDisabled(), true);
  await p.keyboard.type('Ask them first, are all three agreed?');
  await send.click();
  await p.waitForTimeout(1000);
  assert.equal(await p.locator('.gate').getAttribute('data-state'), 'refused');
  assert.equal(await p.evaluate(() => window.seen[0].reason), 'Ask them first, are all three agreed?');
});
await check('silence refuses, and nothing can be allowed afterwards', 'approval-gate', async (p) => {
  await decisions(p);
  await p.evaluate(() => document.getElementById('stage').piece.update({ request: { id: 'x', title: 't', expiresIn: 1 } }));
  await p.waitForTimeout(1800);
  assert.equal(await p.locator('.gate').getAttribute('data-state'), 'expired');
  await p.locator('.gate').focus(); await p.keyboard.press('a');
  assert.equal(await p.evaluate(() => window.seen.length), 0);
});
await check('changed records hold the gate', 'approval-gate', async (p) => {
  await decisions(p);
  await p.locator('#move').click();
  await p.locator('.gate').focus(); await p.keyboard.press('a');
  assert.equal(await p.evaluate(() => window.seen.length), 0);
  assert.match(await p.locator('.result').textContent(), /INV-2047: Due date is now 25 Mar \(was 18 Mar\)/);
  assert.equal(await p.getByRole('button', { name: /Allow/ }).count(), 0);
});
await check('a failed send never claims success and can be sent again', 'approval-gate', async (p) => {
  await p.evaluate(async () => {
    const { mount } = await import('./approval-gate.js');
    const el = document.getElementById('stage'); el.piece.destroy();
    let n = 0;
    el.piece = mount(el, { request: { id: 'f', title: 't' }, decide: async () => { if (!n++) throw new Error('Network down.'); return { ok: true }; } });
  });
  await p.getByRole('button', { name: /Allow once/ }).click();
  await p.waitForTimeout(200);
  assert.match(await p.locator('.result').textContent(), /did not confirm.*Network down/);
  await p.getByRole('button', { name: 'Send the same answer again' }).click();
  await p.waitForTimeout(200);
  assert.equal(await p.locator('.gate').getAttribute('data-state'), 'allowed');
});

await check('correct, forget, undo, search and empty', 'memory-drawer', async (p) => {
  await p.getByRole('button', { name: /^Correct: Glue/ }).click();
  await p.locator('textarea').fill('Glue-ups happen on Tuesdays.');
  await p.keyboard.press('Enter');
  assert.match(await p.locator('[data-id=glue]').textContent(), /You corrected this\. It said: Glue-ups happen on Monday.*we glued up after/);
  await p.getByRole('button', { name: /^Forget: You work/ }).click();
  assert.equal(await p.locator('[data-id=fri]').count(), 0);
  assert.match(await active(p), /Undo/);
  assert.match(await p.locator('.tray').textContent(), /does not delete the conversation/);
  await p.keyboard.press('Enter');
  assert.equal(await p.locator('[data-id=fri]').count(), 1);
  await p.locator('.drawer').focus(); await p.keyboard.press('/');
  await p.keyboard.type('zzz');
  assert.match(await p.locator('.blank').textContent(), /Nothing matches “zzz”/);
  await p.keyboard.press('Escape');
  assert.equal(await p.locator('.slip').count(), 7);
  await p.getByRole('button', { name: 'Empty the drawer…' }).click();
  assert.match(await active(p), /Keep them/);
  await p.getByRole('button', { name: 'Forget everything' }).click();
  assert.match(await p.locator('.blank').textContent(), /Nothing is remembered/);
});
await check('a change the server refuses is put back', 'memory-drawer', async (p) => {
  await p.evaluate(async () => {
    const { mount } = await import('./memory-drawer.js');
    const el = document.getElementById('stage'); el.piece.destroy();
    el.piece = mount(el, { notes: [{ id: 'a', text: 'One.' }], forget: async () => { throw new Error('No.'); } });
  });
  await p.getByRole('button', { name: /^Forget/ }).click();
  await p.waitForTimeout(200);
  assert.equal(await p.locator('[data-id=a]').count(), 1);
  assert.match(await p.locator('[role=alert]').textContent(), /nothing has changed/);
});
await check('Escape closes and the chat button opens it again', 'memory-drawer', async (p) => {
  await p.locator('.drawer').focus();
  await p.keyboard.press('Escape');
  assert.equal(await p.locator('.drawer').isVisible(), false);
  await p.locator('#open').click();
  assert.equal(await p.locator('.drawer').isVisible(), true);
});

await browser.close();
server.close();
console.log(failures ? `${failures} failed` : 'all passed');
process.exitCode = failures ? 1 : 0;
