import assert from 'node:assert/strict';
import { test } from 'node:test';
import { check, contrast, textRuns } from '../plugins/valyrian-design/skills/design-email/scripts/check.mjs';

const page = (body, head = '') => `<!DOCTYPE html><html lang="en"><head><title>t</title>${head}</head><body>${body}</body></html>`;
const good = page('<table role="presentation"><tr><td bgcolor="#ffffff"><a href="https://shop.test/a" style="color:#000000">See it</a><img src="https://shop.test/p.jpg" alt="A chair" width="10" height="10"></td></tr></table>');
const codes = (html, txt = 'https://shop.test/a', options) => [...new Set(check(html, txt, options).map(([c]) => c))];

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
  assert.equal(textRuns(html, true)[0].color, '#eeeeee');
  assert.match(check(html, 'x')[0][1], /^dark:/);
});
test('marketing mail needs a way out', () => assert.deepEqual(codes(page('<p>x</p>', '<meta name="x-email-kind" content="marketing">'), 'x'), ['unsubscribe']));
test('sample addresses fail only when sending', () => {
  const html = good.replaceAll('shop.test', 'example.com');
  assert.deepEqual(codes(html, 'https://example.com/a'), []);
  assert.deepEqual(codes(html, 'https://example.com/a', { sending: true }), ['sample']);
});
