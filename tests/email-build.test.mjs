import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { SKILLS } from './helpers.mjs';
import { ASSETS, SKILL, ids, load } from '../plugins/valyrian-design/skills/design-email/scripts/build.mjs';
import { esc, render, renderIcs } from '../plugins/valyrian-design/skills/design-email/scripts/lib.mjs';
import { checkFolder } from '../plugins/valyrian-design/skills/design-email/scripts/check.mjs';

const built = join(SKILLS, 'design-email/assets/built');

test('there are templates to build', () => assert.ok(ids().length >= 3));

for (const id of ids()) {
  test(`email ${id}: the built files match the source`, async () => {
    for (const [name, body] of Object.entries(render(await load(id), ASSETS))) assert.equal(readFileSync(join(built, id, name), 'utf8'), body, `${name} is stale: run build.mjs`);
  });
  test(`email ${id}: passes the checker`, () => assert.deepEqual(checkFolder(join(built, id)), []));
  test(`email ${id}: every hosted picture and font is in assets`, () => {
    const html = readFileSync(join(built, id, 'email.html'), 'utf8');
    const files = [...html.matchAll(new RegExp(`${ASSETS}((?:pictures|fonts)/[\\w./-]+)`, 'g'))].map((m) => m[1]);
    assert.ok(files.length > 1);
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
