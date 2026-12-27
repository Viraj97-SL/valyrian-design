import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { SKILLS } from './helpers.mjs';
import { ASSETS, SKILL, ids, load } from '../plugins/valyrian-design/skills/design-email/scripts/build.mjs';
import { esc, render, renderIcs } from '../plugins/valyrian-design/skills/design-email/scripts/lib.mjs';
import { checkFolder } from '../plugins/valyrian-design/skills/design-email/scripts/check.mjs';
import { gallery } from '../plugins/valyrian-design/skills/design-email/scripts/gallery.mjs';

const built = join(SKILLS, 'design-email/assets/built');

test('there are templates to build', () => assert.equal(ids().length, 8));

for (const id of ids()) {
  test(`email ${id}: the built files match the source`, async () => {
    for (const [name, body] of Object.entries(render(await load(id), ASSETS))) assert.equal(readFileSync(join(built, id, name), 'utf8'), body, `${name} is stale: run build.mjs`);
  });
  test(`email ${id}: passes the checker`, () => assert.deepEqual(checkFolder(join(built, id)), []));
  test(`email ${id}: every hosted picture and font is in assets`, () => {
    const html = readFileSync(join(built, id, 'email.html'), 'utf8');
    const files = [...html.matchAll(new RegExp(`${ASSETS}((?:pictures|fonts)/[\\w./-]+)`, 'g'))].map((m) => m[1]);
    assert.ok(files.length > 0);
    assert.deepEqual(files.filter((f) => !existsSync(join(SKILL, 'assets', f))), []);
    for (const f of files.filter((x) => x.startsWith('fonts/'))) assert.ok(existsSync(join(SKILL, 'assets', f.replace(/(-italic)?\.woff2$/, '-OFL.txt'))), `${f} has no licence beside it`);
  });
}

test('text put into the HTML is escaped', () => assert.equal(esc('<a b="c">&'), '&lt;a b=&quot;c&quot;&gt;&amp;'));

test('a calendar file escapes, folds at 75 octets and ends lines with CRLF', () => {
  const ics = renderIcs({ uid: 'u@example.com', stamp: '20270101T000000Z', start: '20270611', end: '20270614', title: 'A, B; C', where: 'x', details: `one\ntwo ${'€'.repeat(60)}` });
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
  assert.doesNotMatch(ics, /[^\r]\n/);
  for (const line of ics.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75, line);
  const unfolded = ics.replace(/\r\n /g, '');
  assert.ok(unfolded.includes('SUMMARY:A\\, B\\; C'));
  assert.ok(unfolded.includes(`DESCRIPTION:one\\ntwo ${'€'.repeat(60)}`));
  assert.ok(unfolded.includes('DTSTART;VALUE=DATE:20270611'));
});

test('the preview page is current', async () => assert.equal(readFileSync(join(SKILL, 'assets/preview.html'), 'utf8'), await gallery(), 'run gallery.mjs'));

test('only marketing mail carries unsubscribe headers', async () => {
  for (const id of ids()) {
    const email = await load(id);
    const headers = readFileSync(join(built, id, 'headers.txt'), 'utf8');
    assert.equal(/^List-Unsubscribe-Post: List-Unsubscribe=One-Click$/m.test(headers), email.kind === 'marketing', id);
    assert.match(headers, /^Reply-To: \S+@\S+$/m, id);
  }
});

test('the sign-in code copies as plain digits and is in the text version', () => {
  const html = readFileSync(join(built, 'sign-in-code/email.html'), 'utf8');
  assert.match(html, />482915<\/div>/);
  assert.match(readFileSync(join(built, 'sign-in-code/email.txt'), 'utf8'), /^482915$/m);
});

test('the receipt adds up', () => {
  const text = readFileSync(join(built, 'receipt/email.txt'), 'utf8');
  const pence = [...text.matchAll(/^\d x .*: £([\d.]+)$/gm)].reduce((sum, m) => sum + Math.round(Number(m[1]) * 100), 0);
  assert.equal(pence, 10050);
  assert.ok(text.includes('Total: £100.50') && text.includes('already in the total: £16.75'));
});

test('the order adds up', () => {
  const text = readFileSync(join(built, 'order-confirmed/email.txt'), 'utf8');
  const sum = [...text.matchAll(/: £([\d,]+)$/gm)].map((m) => Number(m[1].replace(',', '')));
  assert.equal(sum.slice(0, -1).reduce((a, b) => a + b, 0), sum.at(-1));
});
