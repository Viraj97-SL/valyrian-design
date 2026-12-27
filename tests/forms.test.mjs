// The logic of the six input pieces. The page behaviour is in tests/browser/forms.mjs.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const home = fileURLToPath(new URL('../plugins/valyrian-design/skills/design-pieces/assets/', import.meta.url));
const load = (f) => import(pathToFileURL(home + f).href);
const read = (f) => readFileSync(home + f, 'utf8').replaceAll('\r\n', '\n');
const IDS = ['stay-diary', 'upload-folder', 'drawer-select', 'choice-sets', 'code-tiles', 'card-counter'];
const sample = (id) => JSON.parse(read(`${id}/piece.json`)).sample;

const D = await load('stay-diary/dates.js');
const card = await load('card-counter/card-counter.js');
const { cleanCode } = await load('code-tiles/code-tiles.js');
const Q = await load('upload-folder/queue.js');
const F = await load('drawer-select/find.js');

test('the form helper is the same file in every piece', () => {
  for (const id of IDS) assert.equal(read(`${id}/form.js`), read('choice-sets/form.js'), id);
});
for (const id of IDS) {
  test(`${id}: the page holds the plain form that html() makes`, async () => {
    const { html } = await load(`${id}/${id}.js`);
    assert.ok(read(`${id}/index.html`).includes(`<!--piece-->${html(sample(id))}<!--/piece-->`), 'run node workshop/review/wave4/forms/pages.mjs');
  });
  test(`${id}: words from the caller are escaped`, async () => {
    const { html } = await load(`${id}/${id}.js`);
    const bad = '"><img src=x onerror=alert(1)>';
    const out = html({ ...sample(id), id: bad, name: bad, label: bad, help: bad, legend: bad, error: bad, groups: [{ name: bad, legend: bad, options: [{ value: bad, label: bad }] }], options: [{ value: bad, label: bad }] });
    assert.doesNotMatch(out, /<img/);
  });
}

test('dates: only real days, and sums across months, years and leap days', () => {
  for (const bad of ['', '2027-02-29', '2027-13-01', '29/12/2026', null]) assert.ok(Number.isNaN(D.num(bad)), String(bad));
  assert.equal(D.add('2026-12-31', 1), '2027-01-01');
  assert.equal(D.add('2028-02-28', 1), '2028-02-29');
  assert.equal(D.addMonths('2027-01-31', 1), '2027-02-28');
  assert.equal(D.addMonths('2027-01-15', -1), '2026-12-15');
  assert.equal(D.weekday('2027-01-01'), 4, 'a Friday');
});
test('dates: the clock change and the time zone move nothing', () => {
  const code = `const D = await import(${JSON.stringify(pathToFileURL(`${home}stay-diary/dates.js`).href)});
    const r = D.rulesFrom({ today: '2027-01-01', price: 100 });
    console.log(JSON.stringify([D.checkStay('2027-03-27', '2027-03-29', r).nights, D.checkStay('2027-10-30', '2027-11-02', r).nights, D.today(new Date(2027, 2, 28, 0, 30)), D.add('2027-03-28', 1)]));`;
  for (const TZ of ['Europe/London', 'Pacific/Auckland', 'America/Los_Angeles', 'Pacific/Apia']) {
    const out = execFileSync(process.execPath, ['--input-type=module', '-e', code], { env: { ...process.env, TZ }, encoding: 'utf8' });
    assert.deepEqual(JSON.parse(out), [2, 3, '2027-03-28', '2027-03-29'], TZ);
  }
});
test('dates: the sample stay costs £550 and the rules hold', () => {
  const r = D.rulesFrom(sample('stay-diary'));
  const stay = D.checkStay('2026-12-29', '2027-01-02', r);
  assert.deepEqual([stay.ok, stay.nights, stay.total], [true, 4, 550]);
  assert.equal(D.checkStay('2026-12-29', '2026-12-31', r).code, 'short');
  assert.equal(D.checkStay('2027-01-09', '2027-01-12', r).code, 'closed');
  assert.equal(D.checkStay('2027-01-09', '2027-01-11', r).ok, true, 'leaving on the first closed day');
  assert.equal(D.checkStay('2027-01-03', '2027-01-05', r).ok, true, 'leaving the day another guest arrives');
  assert.equal(D.checkStay('2027-01-08', '2027-01-10', r).ok, true, 'arriving the day another guest leaves');
  assert.equal(D.checkStay('2027-01-04', '2027-01-06', r).code, 'booked');
  assert.equal(D.checkStay('2026-12-26', '2026-12-30', r).code, 'past');
  assert.equal(D.checkStay('2027-02-01', '2027-02-01', r).code, 'order');
  assert.equal(D.checkStay('2027-02-01', '2027-03-15', r).code, 'long');
});
test('dates: a day with too few free nights after it cannot begin a stay', () => {
  const r = D.rulesFrom({ today: '2027-01-01', minNights: 3, closed: ['2027-01-12'] });
  assert.equal(r.arrive('2027-01-10'), 'gap');
  assert.equal(r.arrive('2027-01-09'), '');
  assert.equal(D.checkStay('2027-01-01', '2027-01-05', r).total, null, 'no price given, no total invented');
});

test('card: only published test numbers count, however they are typed', () => {
  assert.equal(card.digits('4111-1111 1111.1111'), '4111111111111111');
  assert.ok(card.isTestNumber('4111111111111111') && card.couldBeTest('41111'));
  assert.ok(!card.couldBeTest('4929') && !card.isTestNumber('411111111111111'));
  assert.equal(card.group('371260714673002'), '3712 607146 73002');
  const pattern = /pattern="(4111[^"]+)"/.exec(card.html())[1];
  const native = new RegExp(`^(?:${pattern})$`);
  for (const n of card.TEST_NUMBERS) assert.match(card.group(n), native);
  assert.doesNotMatch('4929 0000 0000 0006', native);
});
test('card: the demo boxes have no names, so a form cannot carry them', () => {
  assert.doesNotMatch(card.html(), /<input[^>]*\sname=/);
  assert.doesNotMatch(read('card-counter/card-counter.js'), /localStorage|sessionStorage|indexedDB|document\.cookie|fetch\(|sendBeacon|XMLHttpRequest/);
});
test('card: expiry in several shapes, good to the end of its month', () => {
  for (const raw of ['09/29', '9/29', '0929', '09 / 2029']) assert.deepEqual(card.parseExpiry(raw), { month: 9, year: 2029 }, raw);
  for (const raw of ['13/29', '00/29', '929', 'soon']) assert.equal(card.parseExpiry(raw), null, raw);
  const now = new Date(2027, 0, 31, 23, 59);
  assert.equal(card.expired({ month: 1, year: 2027 }, now), false);
  assert.equal(card.expired({ month: 12, year: 2026 }, now), true);
});

test('code: paste and autofill are cleaned', () => {
  assert.equal(cleanCode('481 902'), '481902');
  assert.equal(cleanCode('481-902'), '481902');
  assert.equal(cleanCode('Your code is 481902. It lasts 10 minutes.'), '481902');
  assert.equal(cleanCode('2027: code 4819', 4), '2027', 'the first run of the right length');
  assert.equal(cleanCode('４８１９０２'), '481902', 'full-width digits');
  assert.equal(cleanCode('ab3-k9z2', 8, true), 'AB3K9Z2');
  assert.equal(cleanCode('123456789', 99), '12345678', 'never more than 8');
});

const file = (name, size = 10, type = '') => ({ name, size, type, lastModified: 1 });
test('upload: refused before sending, in words', () => {
  const rule = { accept: '.pdf,.png,image/jpeg', maxBytes: 10e6 };
  assert.equal(Q.refuse(file('plan.PDF'), rule), '');
  assert.equal(Q.refuse(file('a.jpg', 5, 'image/jpeg'), rule), '');
  assert.match(Q.refuse(file('survey.dwg'), rule), /survey\.dwg was not added/);
  assert.match(Q.refuse(file('big.png', 14e6), rule), /14\.0 MB/);
  assert.match(Q.refuse(file('none.png', 0), rule), /empty/);
});
test('upload: two at a time, retry, cancel and order', async () => {
  const calls = [];
  const queue = Q.createQueue({ maxFiles: 3, upload: (f, { signal }) => new Promise((ok, no) => calls.push({ f, ok, no, signal })) });
  const refused = queue.add([file('a'), file('b'), file('c'), file('d'), file('a')]);
  assert.equal(refused.length, 2);
  assert.deepEqual(queue.items.map((i) => i.state), ['sending', 'sending', 'waiting']);
  calls[0].no(new Error('Dropped.'));
  await new Promise((r) => { setImmediate(r); });
  assert.deepEqual(queue.items.map((i) => i.state), ['failed', 'sending', 'sending']);
  queue.remove(queue.items[1].id);
  assert.ok(calls[1].signal.aborted);
  queue.retry(queue.items[0].id);
  assert.equal(queue.items[0].state, 'sending');
  calls.at(-1).ok('id-a');
  await new Promise((r) => { setImmediate(r); });
  assert.deepEqual([queue.items[0].state, queue.items[0].value], ['done', 'id-a']);
  assert.ok(queue.move(queue.items[1].id, -1));
  assert.deepEqual(queue.items.map((i) => i.file.name), ['c', 'a']);
  assert.equal(queue.move(queue.items[0].id, -1), false);
});

test('select: matching ignores accents and capitals', () => {
  assert.ok(F.matches('Crème Brûlée bean', 'brulee CREME'));
  assert.ok(!F.matches('Broad bean', 'pea'));
  const list = ['Basil', 'Chervil', 'Chives', 'Coriander'];
  assert.equal(F.typeahead(list, 'ch', 0), 1);
  assert.equal(F.typeahead(list, 'c', 1), 2);
  assert.equal(F.typeahead(list, 'cc', 3), 1, 'one letter again steps on, round to the start');
  assert.equal(F.typeahead(list, 'z', 0), -1);
});
