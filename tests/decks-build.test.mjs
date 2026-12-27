import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { SKILL, build, ids } from '../plugins/valyrian-design/skills/design-decks/scripts/build.mjs';

for (const id of ids()) {
  const html = build(id);
  test(`deck ${id}: the finished file is the one its sources give`, () => {
    assert.equal(readFileSync(join(SKILL, 'assets/finished', `${id}.html`), 'utf8'), html);
  });
  test(`deck ${id}: one file, nothing fetched`, () => {
    const loads = [...html.matchAll(/(?:\bsrc=|url\()\s*["']?([^"')\s>]+)/g)].map((m) => m[1]);
    assert.ok(loads.length);
    assert.deepEqual(loads.filter((u) => !u.startsWith('data:') && !u.startsWith('#')), []);
  });
  test(`deck ${id}: every slide has notes and every picture has a description`, () => {
    const slides = html.split('<section class="slide').slice(1);
    assert.ok(slides.length >= 6);
    for (const slide of slides) assert.match(slide, /<aside class="notes">[^<]+<\/aside>/);
    for (const [img] of html.matchAll(/<img [^>]*>/g)) assert.match(img, /alt="/);
  });
  test(`deck ${id}: says its figures are sample`, () => assert.match(html, /sample/i));
}
