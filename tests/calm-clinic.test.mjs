import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import '../plugins/valyrian-design/skills/design-templates/assets/sites/calm-clinic/visit.js';

const { STEPS, total, REASONS, APPOINTMENTS, find, slots } = globalThis.Clinic;
const page = readFileSync(new URL('../plugins/valyrian-design/skills/design-templates/assets/sites/calm-clinic/index.html', import.meta.url), 'utf8');
const combos = [];
for (const reason of Object.keys(REASONS)) for (const been of ['new', 'back']) for (const nervous of [false, true]) for (const stepFree of [false, true]) combos.push({ reason, been, nervous, stepFree });

test('the visit adds up, with and without the optional clean', () => {
  assert.deepEqual(total(), { min: 40, price: 92 });
  assert.deepEqual(total(['clean']), { min: 25, price: 48 });
  assert.deepEqual(total(['talk', 'look']), total(), 'only optional steps can be left out');
  assert.deepEqual(total(['clean']), { min: APPOINTMENTS.first.min, price: APPOINTMENTS.first.price });
});

test('every combination of answers gives one complete appointment', () => {
  assert.equal(combos.length, 48);
  for (const c of combos) {
    const r = find(c);
    assert.ok(r.name && r.min > 0 && r.price >= 0, JSON.stringify(c));
    assert.equal(r.min - APPOINTMENTS[r.id].min, c.nervous ? 15 : 0);
    assert.equal(r.price, APPOINTMENTS[r.id].price, 'asking for care never changes the price');
    assert.equal(r.urgentFirst, c.reason === 'hurts' || c.reason === 'broken');
  }
});

test('no answer or an unknown one gives nothing', () => {
  for (const bad of [undefined, {}, { reason: 'toString' }]) assert.equal(find(bad), null);
});

test('sample times skip Sundays, fit inside opening hours and repeat for the same date', () => {
  for (let day = 1; day <= 60; day++) {
    const from = new Date(2027, 0, day);
    for (const min of [18, 20, 45]) {
      const list = slots(from, min);
      assert.equal(list.length, 4);
      assert.deepEqual(slots(from, min), list);
      for (const s of list) {
        const wd = new Date(s.date + 'T12:00:00Z').getUTCDay();
        assert.notEqual(wd, 0);
        for (const t of s.times) {
          const [h, m] = t.split(':').map(Number);
          assert.ok(h * 60 + m >= (wd === 6 ? 540 : 510) && h * 60 + m + min <= (wd === 6 ? 780 : 1080), `${s.date} ${t}`);
        }
      }
    }
  }
});

test('urgent help is in the header, the finder and the footer, and the page calls nothing outside', () => {
  assert.ok((page.match(/NHS 111/g) || []).length >= 3);
  assert.match(page, /href="tel:999"/);
  assert.doesNotMatch(page, /(?:src|href)=["']https?:|fetch\(/);
});
