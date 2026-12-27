import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { FIX, check, checkFolder, contrast, report, textRuns } from '../plugins/valyrian-design/skills/design-email/scripts/check.mjs';

const page = (body, head = '') => `<!DOCTYPE html><html lang="en"><head><title>t</title>${head}</head><body><div data-preheader style="display:none">Preview</div><h1>Heading</h1>${body}</body></html>`;
const good = page('<table role="presentation"><tr><td bgcolor="#ffffff"><a href="https://shop.test/a" style="color:#000000">See it</a><img src="https://shop.test/p.jpg" alt="A chair" width="10" height="10"></td></tr></table>');
const codes = (html, txt = 'https://shop.test/a', options) => [...new Set(check(html, txt, options).map((p) => p.code))];

test('a sound email passes', () => assert.deepEqual(codes(good), []));
test('size over 100 KB', () => assert.deepEqual(codes(page(`<p>${'a '.repeat(60000)}</p>`), 'x'), ['size']));
test('a picture with no alt, no size, webp and http', () => assert.deepEqual(codes(page('<img src="http://shop.test/p.webp">'), 'x').sort(), ['alt', 'img-format', 'img-size', 'img-src']));
test('links that go nowhere', () => assert.deepEqual(codes(page('<a href="#">x</a>'), 'x'), ['link']));
test('a missing plain-text version, or a link left out of it', () => {
  assert.deepEqual(codes(good, null), ['text']);
  assert.deepEqual(codes(good, 'hello'), ['text-link']);
});
test('flex, background images and forms', () => {
  assert.deepEqual(codes(page('<p style="display:flex">x</p>'), 'x'), ['css']);
  assert.deepEqual(codes(page('<p style="background-image:url(a.jpg)">x</p>'), 'x'), ['css']);
  assert.deepEqual(codes(page('<form></form>'), 'x'), ['element']);
});
test('contrast is measured against the ground the text sits on', () => {
  assert.equal(contrast('#000', '#fff').toFixed(1), '21.0');
  assert.deepEqual(codes(page('<p style="color:#999999">pale</p>'), 'x'), ['contrast']);
  assert.deepEqual(codes(page('<div style="background-color:#000000"><p style="color:#000000">lost</p></div>'), 'x'), ['contrast']);
});
test('dark mode colours are checked too', () => {
  const html = page('<p class="fg-ink" style="color:#000000">x</p>', '<style>@media (prefers-color-scheme:dark){.fg-ink{color:#eeeeee!important}}\n</style>');
  assert.equal(textRuns(html, true).find((r) => r.text === 'x').color, '#eeeeee');
  assert.match(check(html, 'x')[0].message, /^dark:/);
});
test('marketing mail needs a way out', () => assert.deepEqual(codes(page('<p>x</p>', '<meta name="x-email-kind" content="marketing">'), 'x'), ['unsubscribe']));
test('sample addresses fail only when sending', () => {
  const html = good.replaceAll('shop.test', 'example.com');
  assert.deepEqual(codes(html, 'https://example.com/a'), []);
  assert.deepEqual(codes(html, 'https://example.com/a', { sending: true }), ['sample']);
});

test('headings, preview line and headers', () => {
  assert.deepEqual(codes(page('<h1>again</h1>'), 'x'), ['h1']);
  assert.deepEqual(codes(page('<p>x</p>').replace('data-preheader ', ''), 'x'), ['preheader']);
  assert.deepEqual(codes(good, 'https://shop.test/a', { headers: 'Reply-To: no-reply@shop.test' }), ['reply-to']);
  assert.deepEqual(codes(good, 'https://shop.test/a', { headers: 'Reply-To: a@shop.test\nList-Unsubscribe: <https://shop.test/u>' }), ['service-unsubscribe']);
  const news = page('<a href="https://shop.test/u">Unsubscribe</a>', '<meta name="x-email-kind" content="marketing">');
  assert.deepEqual(codes(news, 'Unsubscribe https://shop.test/u', { headers: 'Reply-To: a@shop.test\nList-Unsubscribe: <https://shop.test/u>' }), ['unsubscribe']);
});

test('every problem names its line and what to change', () => {
  const problems = checkFolder(fileURLToPath(new URL('../plugins/valyrian-design/skills/design-email/assets/bad-email/', import.meta.url)));
  const at = Object.fromEntries(problems.map((p) => [`${p.code}@${p.file}:${p.line}`, p]));
  for (const key of ['h1@email.html:9', 'table-role@email.html:10', 'alt@email.html:12', 'img-format@email.html:12', 'link@email.html:13', 'element@email.html:14', 'placeholder@email.html:11', 'contrast@email.html:11', 'css@email.html:5', 'text@email.txt:1', 'reply-to@headers.txt:1']) assert.ok(at[key], `missing ${key}`);
  for (const p of problems) assert.ok(p.fix, `${p.code} has no advice`);
  assert.match(report('x', problems), /email\.html:12 {2}alt: banner\.webp has no alt text\n {8}fix: add alt text/);
  assert.ok(Object.keys(FIX).length > 20);
});
