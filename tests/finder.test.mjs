import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const page = readFileSync(new URL('index.html', root), 'utf8');
const all = JSON.parse(/const ALL=(\[\[.*?\]\]);const q=/s.exec(page)[1]);

test('the front page search knows every film, website, piece and chart', () => {
  const skills = 'plugins/valyrian-design/skills';
  const count = (d) => readdirSync(new URL(d, root)).filter((x) => !x.startsWith('_')).length;
  assert.equal(all.length, count('examples/cinema') + count(`${skills}/design-templates/assets/sites`) + count(`${skills}/design-pieces/assets`) + count(`${skills}/design-charts/assets`));
});

test('every search result has a title, a page, a picture and a purpose', () => {
  for (const [kind, title, href, img, what, words] of all) {
    assert.ok(kind && title && what && words, title);
    assert.ok(existsSync(new URL(href, root)), href);
    assert.ok(existsSync(new URL(img, root)), img);
  }
});
