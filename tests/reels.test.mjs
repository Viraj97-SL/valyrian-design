import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, statSync } from 'node:fs';

const root = new URL('../', import.meta.url);

test('every film has a small sheet for the phone front page', () => {
  for (const film of readdirSync(new URL('examples/cinema', root))) {
    const sheet = new URL(`showcase/reels/${film}.webp`, root);
    assert.ok(existsSync(sheet), `run python3 scripts/build-reels.py ${film}`);
    assert.ok(statSync(sheet).size < 900_000, `${film} sheet is too heavy for a phone`);
  }
});
