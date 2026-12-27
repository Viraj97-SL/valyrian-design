import assert from 'node:assert/strict';
import { test } from 'node:test';
import { check, day } from '../../../../../plugins/valyrian-design/skills/design-pieces/assets/guest-pages/letters.js';

const full = { quote: 'q', name: 'n', date: '2026-05-14', source: 'Email' };
test('only letters with words, name, date and source are kept', () => {
  const { kept, refused } = check([full, { ...full, date: '' }, { quote: 'q' }, null, { ...full, name: '  ' }]);
  assert.deepEqual(kept, [full]);
  assert.deepEqual(refused.map((r) => r.index), [1, 2, 3, 4]);
  assert.deepEqual(refused[1].missing, ['name', 'date', 'source']);
  assert.deepEqual(check().kept, []);
});
test('dates are written out, and never silently moved', () => {
  assert.equal(day('2026-05-14'), '14 May 2026');
  assert.equal(day('2026-02-30'), '2026-02-30');
  assert.equal(day('Spring 2026'), 'Spring 2026');
});
