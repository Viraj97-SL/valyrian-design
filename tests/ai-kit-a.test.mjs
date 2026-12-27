import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const dir = '../plugins/valyrian-design/skills/design-pieces/assets';
const { findPassage, checkClaims, normalise, diff, fromClaude } = await import(`${dir}/checked-sources/match.js`);
const run = await import(`${dir}/run-timeline/spans.js`);
const gate = await import(`${dir}/approval-gate/gate-state.js`);
const memory = await import(`${dir}/memory-drawer/memory.js`);
const read = (p) => readFileSync(fileURLToPath(new URL(`${dir}/${p}`, import.meta.url)), 'utf8');

const DOC = { text: 'Notice must be delivered by hand or sent by recorded post to the address in clause 1.\n\nThe tenant shall pay a sum equal to one month’s rent, due on the date the notice is given.' };

test('sources: an exact quote is found and its offsets point back at the original', () => {
  const m = findPassage('one month’s rent', DOC);
  assert.equal(m.status, 'exact');
  assert.equal(DOC.text.slice(m.start, m.end), 'one month’s rent');
});
test('sources: spaces, quotation marks, hyphens, soft hyphens and ligatures do not matter', () => {
  const doc = 'He  said \u201Cthe six\u2011month\n notice\u201D is \uFB01nal and long\u00ADstanding.';
  for (const q of ['"the six-month notice" is final', "six\u2013month notice", 'longstanding']) assert.equal(findPassage(q, doc).status, 'exact', q);
  const m = findPassage('is final and', doc);
  assert.equal(doc.slice(m.start, m.end), 'is \uFB01nal and');
});
test('sources: astral characters keep offsets right', () => {
  const doc = 'Meet 👍 at noon by the door.';
  const m = findPassage('👍 at noon', doc);
  assert.equal(doc.slice(m.start, m.end), '👍 at noon');
});
test('sources: a changed word is close, never exact, and the difference is shown', () => {
  const m = findPassage('Notice may be delivered by hand, by email or sent by recorded post to the address in clause 1.', DOC);
  assert.equal(m.status, 'close');
  assert.deepEqual(m.diff.filter((d) => d.type === 'document').map((d) => d.text), ['must']);
  assert.ok(m.diff.some((d) => d.type === 'quoted' && d.text.includes('email')));
});
test('sources: a dropped "not" is close and visible', () => {
  const m = findPassage('the tenant may sublet the unit to another business', 'Under this lease the tenant may not sublet the unit to another business.');
  assert.equal(m.status, 'close');
  assert.ok(m.diff.some((d) => d.type === 'document' && d.text === 'not'));
});
test('sources: invented, empty, short near-misses and half words are absent', () => {
  for (const q of ['the deposit is returned within thirty days of leaving', '', '   ', 'two months rent']) assert.equal(findPassage(q, DOC).status, 'absent', q);
  assert.equal(findPassage('lease', 'Press the release button.').status, 'absent');
});
test('sources: the reported offset picks between repeats, and a wrong one is said', () => {
  const doc = 'pay the fee. Later, pay the fee.';
  const m = findPassage('pay the fee', doc, 20);
  assert.deepEqual([m.start, m.count, m.moved], [20, 2, false]);
  assert.equal(findPassage('pay the fee', doc, 9).moved, true);
});
test('sources: a claim takes its worst citation; none is not found; Claude citations read as they are', () => {
  const claims = fromClaude([{ type: 'text', text: 'Yes.', citations: [{ cited_text: 'one month’s rent', document_index: 0, start_char_index: 3 }, { cited_text: 'a full refund is always given to every tenant', document_index: 0 }] }, { type: 'text', text: 'No idea.' }, { type: 'text', text: '  ' }]);
  assert.deepEqual(checkClaims(claims, [DOC]).map((r) => r.status), ['absent', 'none']);
  assert.equal(checkClaims([{ text: 'x', citations: [{ document: 'nowhere', quote: 'one month’s rent' }] }], [DOC])[0].status, 'absent');
});
test('sources: a long document is searched quickly', () => {
  const doc = { text: 'alpha beta gamma delta epsilon zeta eta theta. '.repeat(5000) };
  const t = Date.now();
  findPassage('alpha beta gamma delta epsilon zeta iota kappa lambda', doc);
  findPassage('nothing like this is written anywhere at all in there', doc);
  assert.ok(Date.now() - t < 3000);
  assert.equal(normalise('  a \n b ').text, 'a b');
  assert.equal(diff('a b', 'a b')[0].type, 'same');
});

const S = (id, parent, name, start, end, more = {}) => ({ id, parent, name, start, end, ...more });
const sample = () => [S('plan', null, 'Plan', 0, 1800, { attributes: { cost_usd: 0.004 } }), S('g', null, 'Gather', 1800, 13600), S('s', 'g', 'Search', 1800, 2500),
  S('c', 'g', 'Contracts', 1800, 4200, { attributes: { cost_usd: 0.002 } }), S('r1', 'g', 'Rates', 1800, 11800, { status: 'error', error: 'timeout' }), S('r2', 'g', 'Rates', 12800, 13600),
  S('a', null, 'Analyse', 13600, 38400, { attributes: { cost_usd: 0.208 } })];

test('run: a retry is one row, and its cost in time allows for what ran alongside', () => {
  const tree = run.buildTree(run.toSpans(sample()));
  assert.deepEqual(tree.map((n) => n.name), ['Plan', 'Gather', 'Analyse']);
  const rates = tree[1].children.find((n) => n.name === 'Rates');
  assert.equal(rates.attempts.length, 2);
  assert.equal(run.retryCost(tree, rates), 9400);
  assert.equal(run.finding(tree).node, rates);
  const t = run.totals(tree);
  assert.equal(t.duration, 38400);
  assert.ok(Math.abs(t.cost - 0.214) < 1e-9);
  assert.equal(run.longest(tree, 3)[0].name, 'Analyse');
});
test('run: a retry that others outlast costs nothing', () => {
  const tree = run.buildTree(run.toSpans([S('a', null, 'slow', 0, 20000), S('b', null, 'x', 0, 100, { status: 'error' }), S('c', null, 'x', 200, 300)]));
  assert.equal(run.finding(tree), null);
});
test('run: OpenTelemetry spans and OTLP exports are read', () => {
  const otel = { resourceSpans: [{ scopeSpans: [{ spans: [
    { spanId: 'a', name: 'chat', startTimeUnixNano: '1750000000000000000', endTimeUnixNano: '1750000002000000000', attributes: [{ key: 'gen_ai.operation.name', value: { stringValue: 'chat' } }, { key: 'gen_ai.usage.input_tokens', value: { intValue: '120' } }, { key: 'gen_ai.usage.output_tokens', value: { intValue: '30' } }] },
    { spanId: 'b', parentSpanId: 'a', name: 'lookup', startTimeUnixNano: '1750000000500000000', endTimeUnixNano: '1750000001000000000', status: { code: 2, message: 'boom' }, attributes: [{ key: 'openinference.span.kind', value: { stringValue: 'TOOL' } }] },
    { spanId: 'c', parentSpanId: 'a', name: 'open', startTimeUnixNano: '1750000001500000000', endTimeUnixNano: '0' }] }] }] };
  const [a, b, c] = run.toSpans(otel);
  assert.deepEqual([a.kind, a.start, a.end, a.tokensIn, a.tokensOut, a.status], ['model', 0, 2000, 120, 30, 'ok']);
  assert.deepEqual([b.parent, b.kind, b.status, b.error, b.start, b.end], ['a', 'tool', 'error', 'boom', 500, 1000]);
  assert.deepEqual([c.status, c.end], ['running', 2000]);
});
test('run: no spans, orphans, cycles and a parent cost are safe', () => {
  assert.deepEqual(run.buildTree(run.toSpans([])), []);
  assert.equal(run.totals([]).duration, 0);
  assert.equal(run.buildTree(run.toSpans([S('o', 'missing', 'orphan', 0, 1)])).length, 1);
  assert.equal(run.buildTree(run.toSpans([S('x', 'y', 'x', 0, 1), S('y', 'x', 'y', 0, 1)])).length >= 1, true);
  const tree = run.buildTree(run.toSpans([S('p', null, 'p', 0, 9, { attributes: { cost_usd: 1 } }), S('k', 'p', 'k', 0, 9, { attributes: { cost_usd: 1 } })]));
  assert.equal(run.totals(tree).cost, 1);
});
test('run: 500 calls fold to a short list, and failures stay open', () => {
  const spans = [S('root', null, 'Index', 0, 60000), ...Array.from({ length: 500 }, (_, i) => S(`e${i}`, 'root', 'embed', i * 100, i * 100 + 90)), S('bad', 'root', 'write', 50000, 51000, { status: 'error' })];
  const tree = run.buildTree(run.toSpans(spans));
  const open = run.startOpen(tree);
  const rows = run.rows(tree, open);
  assert.ok(rows.length < 10, `${rows.length}`);
  assert.equal(rows.find((r) => r.node.many).node.many, 500);
  assert.ok(open.has('root'));
  const big = Array.from({ length: 5000 }, (_, i) => S(`n${i}`, null, `step ${i}`, i, i + 1, { attributes: { cost_usd: 0.001 } }));
  const t = Date.now();
  const wide = run.buildTree(run.toSpans(big));
  run.totals(wide); run.finding(wide); run.costLayout(wide); run.spendCurve(wide);
  assert.ok(Date.now() - t < 3000, 'quick enough for long runs');
});
test('run: in cost mode calls lie end to end', () => {
  const layout = run.costLayout(run.buildTree(run.toSpans(sample())));
  assert.ok(Math.abs(layout.total - 0.214) < 1e-9);
  assert.equal(layout.at.get('plan')[0], 0);
  assert.ok(Math.abs(layout.at.get('a')[1] - 0.214) < 1e-9);
});

test('gate: expiry, the clock and a date that cannot be read', () => {
  assert.deepEqual(gate.expiry({ expiresIn: 60 }, 1000), { at: 61000, from: 1000 });
  assert.equal(gate.expiry({}, 0), null);
  assert.ok(gate.expiry({ expiresAt: 'soon' }, 5000).at <= 5000, 'fails closed');
  assert.deepEqual([gate.clock(252000), gate.clock(-5), gate.clock(3_723_000)], ['4:12', '0:00', '1:02:03']);
});
test('gate: changed records are found, and only an open question can be allowed', () => {
  const changes = [{ id: 'a', before: '1', after: '2' }, { id: 'b', before: 3, after: 4 }];
  assert.deepEqual(gate.staleChanges(changes, { a: '1', b: '3' }), []);
  assert.equal(gate.staleChanges(changes, { b: 9 })[0].now, 9);
  for (const state of ['sending', 'allowed', 'refused', 'expired', 'stale']) assert.equal(gate.may(state, 'allow_once'), false, state);
  assert.equal(gate.may('stale', 'refuse'), true);
  assert.equal(gate.may('expired', 'refuse'), false);
  const out = gate.payload({ id: 'r', version: 2, always: { covers: 'x', scope: { days: 14 } } }, 'allow_always', 0);
  assert.deepEqual(out, { id: 'r', version: 2, decision: 'allow_always', at: '1970-01-01T00:00:00.000Z', scope: { days: 14 } });
  assert.equal(gate.payload({ id: 'r' }, 'refuse', 0, 'no').reason, 'no');
});
test('gate: a single key never allows "always"', () => {
  const source = read('approval-gate/approval-gate.js');
  const keys = /function keys\(e\) \{[\s\S]*?\n  \}/.exec(source)[0];
  assert.doesNotMatch(keys, /always/);
});

const notes = [{ id: 'a', text: 'You like café tables.', source: { quote: 'the “café” ones' } }, { id: 'b', text: 'No VAT.', conflictsWith: 'c', used: true }, { id: 'c', text: 'VAT.', paused: true }];
test('memory: search ignores case and accents and reads the source words', () => {
  assert.deepEqual(memory.search(notes, 'CAFE "cafe"').map((n) => n.id), ['a']);
  assert.equal(memory.search(notes, '').length, 3);
  assert.equal(memory.search(notes, 'zzz').length, 0);
});
test('memory: paused notes are not sent; correcting keeps what it said first', () => {
  assert.deepEqual(memory.sent(notes), { count: 2, tokens: 8, estimated: true });
  const once = memory.correct(notes, 'a', 'You like oak.'), twice = memory.correct(once, 'a', 'You like ash.');
  assert.equal(twice[0].correctedFrom, 'You like café tables.');
  assert.equal(twice[0].source.quote, 'the “café” ones');
  assert.equal(memory.correct(notes, 'a', '  ')[0].text, notes[0].text);
});
test('memory: a disagreement is marked on one note only, and used notes come first', () => {
  assert.equal(memory.clash(notes, notes[1]).id, 'c');
  assert.equal(memory.clash(notes, notes[2]), undefined);
  assert.equal(memory.groups(notes)[0][0], 'Used in the last reply');
});

test('the four pieces: one shared kit, documented data, no HTML parsing of data', () => {
  const ids = ['checked-sources', 'run-timeline', 'approval-gate', 'memory-drawer'];
  assert.equal(new Set(ids.map((id) => read(`${id}/ai-kit.js`))).size, 1);
  for (const id of ids) {
    const meta = JSON.parse(read(`${id}/piece.json`));
    assert.equal(meta.category, 'AI');
    assert.ok(Object.keys(meta.data).length >= 2, `${id} documents its data`);
    for (const f of meta.files) if (f.endsWith('.js')) assert.doesNotMatch(read(`${id}/${f}`), /innerHTML|outerHTML|insertAdjacentHTML|document\.write/, f);
  }
});

test('spent so far always ends at the total, even when a parent costs more than its steps', () => {
  const span = (id, parent, end, cost) => ({ id, parent, name: id, start: 0, end, attributes: { cost_usd: cost } });
  for (const [own, expected] of [[5, 5], [1, 1], [0, 1]]) {
    const tree = run.buildTree(run.toSpans([span('p', undefined, 30, own), span('c', 'p', 10, 1)]));
    assert.ok(Math.abs(run.totals(tree).cost - expected) < 1e-9);
    assert.ok(Math.abs(run.spendCurve(tree).at(-1)[1] - expected) < 1e-9, `own ${own}`);
    assert.ok(Math.abs(run.costLayout(tree).total - expected) < 1e-9);
  }
});
