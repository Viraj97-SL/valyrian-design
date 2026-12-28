import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FRONT, pieces } from '../scripts/build-showcase.mjs';

const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('the front page starts with a short list, and every piece is still in it', () => {
  const ids = pieces().map((p) => p.id);
  for (const id of FRONT) assert.ok(ids.includes(id), `${id} is no longer a piece`);
  assert.equal(new Set(FRONT).size, FRONT.length);
  const rows = [...page.matchAll(/<li( class="more")? data-kind="[^"]*"><a href="[^"]*\/assets\/([^/]+)\//g)];
  assert.deepEqual(rows.filter((r) => !r[1]).map((r) => r[2]), FRONT);
  assert.deepEqual(rows.map((r) => r[2]).sort(), [...ids].sort());
});
