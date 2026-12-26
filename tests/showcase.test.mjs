import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { catalog, outputs } from '../scripts/build-showcase.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const items = catalog();

test('generated files are up to date', () => {
  for (const [path, text] of Object.entries(outputs())) assert.equal(readFileSync(root + path, 'utf8'), text, `${path}: run npm run build:showcase`);
});
test('ids are unique and every page has a picture', () => {
  assert.equal(new Set(items.map((i) => i.id)).size, items.length);
  assert.deepEqual(items.filter((i) => !existsSync(`${root}showcase/${i.id}.jpg`)).map((i) => i.id), []);
});
for (const i of items) {
  test(`${i.id}: complete metadata, no outside requests, local files exist`, () => {
    for (const k of ['title', 'category', 'use', 'tags', 'tech']) assert.ok(i[k]?.length, k);
    const page = readFileSync(root + i.path, 'utf8');
    assert.ok(statSync(root + i.path).size < 140_000, 'too large');
    assert.doesNotMatch(page, /<(?:script|img|iframe|source|video|audio)[^>]+src=["']https?:|<link[^>]+href=["']https?:|@import\s+(?:url\()?["']?https?:|url\(["']?https?:|fetch\(["']https?:/i);
    for (const [, u] of page.matchAll(/url\(["']?((?:\.\.?\/)[^)"'#]+)["']?\)/g)) assert.ok(existsSync(resolve(root, dirname(i.path), u)), u);
  });
}
