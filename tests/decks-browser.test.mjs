import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { SKILL, ids } from '../plugins/valyrian-design/skills/design-decks/scripts/build.mjs';
import { check, contrast, wordCount } from '../plugins/valyrian-design/skills/design-decks/scripts/check.mjs';
import { launch } from '../plugins/valyrian-design/skills/design-decks/scripts/browser.mjs';
import { project } from './helpers.mjs';

const finished = (id) => join(SKILL, 'assets/finished', `${id}.html`);
let missing = false;
try {
  await (await launch()).close();
} catch {
  missing = 'Playwright is not installed';
}

test('contrast and word counting', () => {
  assert.equal(Math.round(contrast([0, 0, 0], [255, 255, 255])), 21);
  assert.equal(contrast([9, 9, 9], [9, 9, 9]), 1);
  assert.equal(wordCount('£94,700 of electricity, 3.1 → 0.8 a day.'), 7);
});

test('the checker finds each kind of fault', { skip: missing }, async (t) => {
  const file = join(project(t), 'bad.html');
  const long = Array.from({ length: 60 }, (_, i) => `word${i}`).join(' ');
  writeFileSync(file, `<!doctype html><meta charset="utf-8"><style>body{margin:0}.stage{width:1600px;height:900px}.slide{position:relative;width:1600px;height:900px;background:#fff;color:#000;font:40px/1.4 sans-serif}p{position:absolute;left:40px}</style>
<main class="stage"><section class="slide on"><p style="top:0;font-size:14px">tiny</p><p style="top:100px;color:#bbb">faint</p><p style="top:200px">on top</p><p style="top:205px">underneath</p><p style="top:400px;width:900px">${long}</p><p style="top:850px;left:1560px;white-space:nowrap">off the edge</p></section></main>`);
  const found = (await check(file, [[1600, 900]])).map((f) => f.what).join('\n');
  for (const fault of [/"tiny" is 14\.0 px/, /"faint" has contrast/, /"on top" overlaps "underneath"/, /words, more than 45/, /"off the edge" leaves the slide/]) assert.match(found, fault);
});

test('the finished decks pass at 16:9 and 4:3', { skip: missing }, async () => {
  for (const id of ids()) assert.deepEqual(await check(finished(id)), [], id);
});

test('a highlighted line stays in its box wherever it breaks', { skip: missing }, async (t) => {
  const browser = await launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  await page.goto(`${pathToFileURL(finished('case-study')).href}#4`);
  await page.evaluate(() => document.fonts.ready);
  const out = await page.evaluate(() => [...document.querySelectorAll('.slide.on .thread .form')].flatMap((form) => {
    const full = form.clientWidth, bad = [];
    for (let less = 0; less < 120; less += 1) { form.style.width = `${full - less}px`; if (form.scrollWidth > form.clientWidth + 1) bad.push(full - less); }
    form.style.width = '';
    return bad;
  }));
  assert.deepEqual(out, []);
});

test('keyboard, presenter view on one screen, and a second screen', { skip: missing }, async (t) => {
  const browser = await launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto(pathToFileURL(finished('case-study')).href);
  await page.keyboard.press('ArrowRight');
  assert.match(page.url(), /#2$/);
  await page.keyboard.press('End');
  assert.match(page.url(), /#12$/);
  await page.keyboard.press('Home');
  await page.keyboard.press('p');
  assert.ok(await page.locator('.presenter').isVisible());
  assert.match(await page.locator('.presenter .say').textContent(), /Open with the promise/);
  assert.equal(await page.locator('.presenter .view .slide').count(), 2);
  await page.getByRole('button', { name: 'Next slide' }).press('Enter');
  assert.match(page.url(), /#2$/);
  assert.match(await page.locator('.presenter .say').textContent(), /not finding a page/);
  const [second] = await Promise.all([page.waitForEvent('popup'), page.getByRole('button', { name: 'Second screen' }).click()]);
  await second.waitForLoadState();
  await page.keyboard.press('ArrowRight');
  await second.waitForFunction(() => location.hash === '#3');
  await second.keyboard.press('ArrowRight');
  await page.waitForFunction(() => location.hash === '#4');
  await page.keyboard.press('p');
  assert.ok(await page.locator('.presenter').isHidden());
});

test('a phone: no sideways scroll, words at a readable size, swipe buttons', { skip: missing }, async (t) => {
  const browser = await launch();
  t.after(() => browser.close());
  for (const width of [320, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 844 }, hasTouch: true });
    await page.goto(pathToFileURL(finished('pitch')).href);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    assert.match(await page.locator('.reader').textContent(), /A speaker you can keep/);
    await page.locator('.reader').getByRole('button', { name: 'Next' }).tap();
    assert.match(page.url(), /#2$/);
  }
});

test('the PDF has one page a slide, its fonts inside and live links', { skip: missing }, async (t) => {
  const browser = await launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  for (const id of ids()) {
    await page.goto(pathToFileURL(finished(id)).href);
    await page.evaluate(() => document.fonts.ready);
    const path = join(project(t), `${id}.pdf`);
    await page.pdf({ path, printBackground: true, preferCSSPageSize: true });
    const pdf = readFileSync(path, 'latin1');
    assert.equal(pdf.match(/\/Type\s*\/Page\b/g).length, id === 'layouts' ? 20 : 12, id);
    assert.match(pdf, /\/FontFile|\/Subtype\s*\/Type3/, id);
    assert.match(pdf, /\/URI \(mailto:/, id);
  }
});
