import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const DIR = fileURLToPath(new URL('../plugins/valyrian-design/skills/design-pieces/assets/', import.meta.url));
const load = f => import(pathToFileURL(DIR + f).href);
const { parse, createStream, safeHref } = await load('streaming-answer/md.js');
const { create, patch, renderer, view } = await load('streaming-answer/render.js');
const { tex } = await load('streaming-answer/tex.js');
const { highlight } = await load('streaming-answer/hl.js');
const { announcer } = await load('streaming-answer/say.js');
const { ANSWER, chunks } = await load('streaming-answer/sample.js');
const budget = await load('message-box/budget.js');
const v = await load('judge-two/verdicts.js');

const bare = blocks => JSON.parse(JSON.stringify(blocks, (k, x) => (k === 'at' ? undefined : x)));
const TRICKY = `# Title

A **bold** and *em* with \`co|de\`, [a link](https://example.org/a_(b)) and $x_1$; it costs $5 and $10.

| a | \`b|c\` |
|---|--:|
| 1 | 2 |
| 3 |

- one
- two
  - nested
    \`\`\`js
    let x = "1";
    \`\`\`

7. seven
8. eight

~~~
~~ not struck ~~
~~~

$$
\\frac{a}{b}
$$
> quote
> - with a list

---
para
next line  
broken
Intro:
- a

- b

[x](
text
| h |
| - |
`;

/* ---------- unfinished markdown ---------- */

test('a half table: nothing raw while the header waits, then rows that fill', () => {
  assert.deepEqual(parse('| a | b', true), []);
  assert.deepEqual(parse('| a | b |\n', true), []);
  assert.deepEqual(parse('| a | b |\n|--', true), []);
  const [t] = parse('| a | b |\n|---|---|\n| 1', true);
  assert.equal(t.type, 'table');
  assert.equal(t.rows.length, 1);
  assert.equal(t.rows[0].length, 2, 'the missing cell is there, empty');
  assert.equal(parse('| a | b')[0].type, 'p', 'once nothing more is coming the line is shown as it is');
});
test('a half code fence stays code, and its closing marks are not shown as code', () => {
  for (const text of ['```py\ndef f(', '```py\ndef f(\n`', '```py\ndef f(\n``']) {
    const [c] = parse(text, true);
    assert.deepEqual([c.type, c.lang, c.text, c.open], ['code', 'py', 'def f(', true], JSON.stringify(text));
  }
  assert.deepEqual(parse('``', true), []);
  assert.equal(parse('```\n# not a heading\n**x**\n```')[0].text, '# not a heading\n**x**');
});
test('a half formula is a formula, and money is not', () => {
  assert.deepEqual(bare(parse('$$\n\\frac{a}{', true)), [{ type: 'math', tex: '\\frac{a}{', open: true }]);
  assert.equal(parse('so $\\alpha + ', true)[0].c.at(-1).t, 'math');
  assert.deepEqual(parse('from $5 to $10 a month')[0].c, [{ t: 'text', v: 'from $5 to $10 a month' }]);
  for (const s of ['\\frac{', '\\sqrt[', 'x^', '_', '{{{{', '\\', '\\nosuch{x}', '}'.repeat(50)]) assert.equal(tex(s).tag, 'math', s);
});
test('a link that is not closed yet is only its words', () => {
  for (const t of ['see [the docs', 'see [the docs]', 'see [the docs](', 'see [the docs](https://exa']) {
    const [p] = parse(t, true);
    assert.ok(!p.c.some(n => n.t === 'link'), t);
    assert.match(p.c.map(n => n.v).join(''), /^see \[?the docs\]?$/, t);
  }
  assert.equal(parse('**half', true)[0].c[0].t, 'strong');
  assert.equal(parse('2 * 3 and snake_case', true)[0].c[0].v, '2 * 3 and snake_case');
});
test('very long and hostile lines are read quickly', () => {
  const start = performance.now();
  for (const line of ['a'.repeat(200_000), ' '.repeat(20_000) + 'x', '['.repeat(3000), '*a '.repeat(3000), '`'.repeat(5000), '> '.repeat(500) + 'x', '- '.repeat(500) + 'x', '$'.repeat(5000), 'a|b\n' + '-'.repeat(20_000) + 'x']) {
    parse(line, true); parse(line);
  }
  assert.ok(performance.now() - start < 4000, `${Math.round(performance.now() - start)} ms`);
});

test('read in pieces of any size, the result is the same as read at once', () => {
  for (const doc of [TRICKY, ANSWER]) for (const step of [1, 2, 3, 5, 8, 13, 64]) {
    const s = createStream();
    for (let i = 0; i < doc.length; i += step) assert.deepEqual(bare(s.append(doc.slice(i, i + step))), bare(parse(doc.slice(0, i + step), true)), `step ${step} at ${i}`);
    assert.deepEqual(bare(s.end()), bare(parse(doc)), `step ${step}, end`);
  }
});
test('random text never throws, and pieces still agree with the whole', () => {
  const bits = ['a', ' ', ' ', '\n', '\n', '*', '_', '`', '```', '$', '$$', '|', '-', '#', '>', '[', ']', '(', ')', '\\', '1.', '<', 'https://x.example', '~~', ':'];
  let seed = 11;
  const rand = n => (seed = (seed * 48271) % 2147483647) % n;
  for (let round = 0; round < 1500; round++) {
    const doc = Array.from({ length: rand(60) }, () => bits[rand(bits.length)]).join('');
    const s = createStream();
    let at = 0, got = [];
    while (at < doc.length) { const n = 1 + rand(6); got = s.append(doc.slice(at, at += n)); }
    if (doc) assert.deepEqual(bare(got), bare(parse(doc, true)), JSON.stringify(doc));
  }
});
test('finished blocks keep the same object, so they are not drawn again', () => {
  const s = createStream();
  const first = s.append('one\n\ntwo\n\nthree\n\n')[0];
  assert.equal(s.append('four\n\nfive')[0], first);
});

/* ---------- safety and the page ---------- */

/** Just enough of a document. It has no innerHTML, so using it would fail. */
function fakeDocument() {
  const node = extra => ({
    childNodes: [], attrs: {}, parentNode: null, ...extra,
    setAttribute(k, x) { this.attrs[k] = x; }, removeAttribute(k) { delete this.attrs[k]; },
    appendChild(c) { c.parentNode = this; this.childNodes.push(c); return c; },
    removeChild(c) { this.childNodes.splice(this.childNodes.indexOf(c), 1); return c; },
    replaceChild(n, o) { n.parentNode = this; this.childNodes[this.childNodes.indexOf(o)] = n; return o; },
  });
  return { createElement: tag => node({ tag }), createElementNS: (ns, tag) => node({ tag, ns }), createTextNode: text => node({ nodeValue: text }) };
}
const dump = n => (n.tag ? `<${n.tag} ${JSON.stringify(Object.entries(n.attrs).sort())}>${n.childNodes.map(dump).join('')}</${n.tag}>` : JSON.stringify(n.nodeValue));
const all = n => [n, ...n.childNodes.flatMap(all)];

test('nothing a model writes becomes markup, a script or a fetched picture', () => {
  const nasty = `<script>alert(1)</script> <img src=x onerror=alert(1)>

[a](javascript:alert(1)) [b](JaVaScRiPt:alert(1)) [c](data:text/html,x) [d](//evil.example) [e](vbscript:x)
![pixel](https://evil.example/?q=secret) <javascript:alert(1)> [f](https://ok.example" onmouseover="x)

\`\`\`" onload="x
</code><script>
\`\`\`

| <b> | $\\href{javascript:1}{x}$ |
|---|---|
| \\<i> | <a href=x> |`;
  const doc = fakeDocument(), host = doc.createElement('div');
  renderer(host, doc).update(parse(nasty));
  const elements = all(host).filter(n => n.tag);
  const allowed = new Set('div p a figure figcaption span button pre code table colgroup col thead tbody tr th td math mrow mi mo mn mtext br'.split(' '));
  for (const e of elements) {
    assert.ok(allowed.has(e.tag), e.tag);
    for (const [k, x] of Object.entries(e.attrs)) {
      assert.doesNotMatch(k, /^on|^src/i, k);
      if (k === 'href') assert.match(x, /^https:\/\/evil\.example\/\?q=secret$|^https:\/\//, x);
    }
  }
  assert.equal(elements.filter(e => e.tag === 'img' || e.tag === 'script').length, 0);
  // the picture became a link a person may choose to follow; nothing loads by itself
  assert.deepEqual(elements.filter(e => e.tag === 'a').map(e => e.attrs.href), ['https://evil.example/?q=secret']);
  for (const bad of ['javascript:1', ' JAVASCRIPT:1', 'java\nscript:1', 'data:text/html,1', '/x', 'https://a b']) assert.equal(safeHref(bad), null, bad);
  for (const f of ['streaming-answer/render.js', 'streaming-answer/streaming-answer.js', 'message-box/message-box.js', 'judge-two/judge-two.js']) assert.doesNotMatch(readFileSync(DIR + f, 'utf8'), /innerHTML|insertAdjacentHTML|outerHTML|document\.write|\beval\(/, f);
});
test('changing the page piece by piece ends the same as drawing it once', () => {
  for (const doc_ of [TRICKY, ANSWER]) {
    const doc = fakeDocument(), host = doc.createElement('div'), r = renderer(host, doc), s = createStream();
    let i = 0;
    for (const c of chunks(doc_)) { const blocks = s.append(c); r.update(blocks, true); if (i++ % 25 === 0) {
      const fresh = doc.createElement('div'); renderer(fresh, doc).update(blocks, true); assert.equal(dump(host), dump(fresh)); } }
    r.update(s.end());
    const fresh = doc.createElement('div'); renderer(fresh, doc).update(parse(doc_));
    assert.equal(dump(host), dump(fresh));
  }
});
test('a finished element stays the same element while more arrives', () => {
  const doc = fakeDocument(), host = doc.createElement('div'), r = renderer(host, doc), s = createStream();
  r.update(s.append('```\nx\n```\n\nand'), true);
  const figure = host.childNodes[0];
  r.update(s.append(' more\n\nand more\n\n| a |\n|---|\n| 1 |'), true);
  assert.equal(host.childNodes[0], figure);
});
test('create and patch build MathML in its namespace', () => {
  const doc = fakeDocument();
  const a = view(parse('$$\nx^2\n$$')[0]), el = create(a, doc);
  assert.match(el.childNodes[0].ns, /MathML/);
  patch(el, a, view(parse('$$\n\\frac{1}{x}\n$$')[0]), doc);
  assert.ok(all(el).some(n => n.tag === 'mfrac'));
});
test('table columns are set by the headings and do not move as rows arrive', () => {
  const widths = text => JSON.stringify(view(parse(text, true)[0]).c[0].c[0]);
  assert.equal(widths('| Name | ms |\n|---|---|\n'), widths('| Name | ms |\n|---|---|\n| a very long value indeed | 123456789 |'));
});
test('highlighting keeps every character', () => {
  for (const [code, lang] of [['def f(a):  # hi\n  return "x" + 1.5', 'py'], ['const a = `x ${y}` // c', 'ts'], ['"unterminated', 'js'], ['x', 'brainfuck'], ['x', '__proto__']]) assert.equal(highlight(code, lang).map(p => p[1]).join(''), code);
});

/* ---------- what a screen reader hears ---------- */

test('announcements are whole sentences, once each; code and tables are named, not read', () => {
  const a = announcer(), s = createStream();
  const heard = [];
  const text = 'First one. Second, with 0.5 in it. Third\n\n```py\nsecret = 1\n```\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\nThe end';
  for (const c of text) { const w = a.next(s.append(c)); if (w) heard.push(w); }
  heard.push(a.next(s.end(), true));
  assert.deepEqual(heard, ['First one.', 'Second, with 0.5 in it.', 'Third', 'Code block, py, 1 line.', 'Table, 2 columns, 1 row.', 'The end']);
});

/* ---------- tokens, money and room ---------- */

test('estimates and prices', () => {
  assert.equal(budget.estimateTokens('abcdefgh'), 2);
  assert.equal(budget.estimateTokens('你好世界'), 4);
  assert.equal(budget.rough(28952), '29,000');
  assert.equal(budget.rough(18400), '18,400');
  assert.equal(budget.rough(93), '93');
  const c = budget.cost(29000, 4000, { inputPerMillion: 3, outputPerMillion: 15 });
  assert.equal(budget.money(c.input), '$0.09');
  assert.equal(budget.money(c.most), '$0.15');
  assert.equal(budget.money(0.0004), 'under $0.01');
  assert.equal(budget.cost(1, 1, {}), null, 'no price given, none shown');
});
test('the oldest messages are named when something has to go', () => {
  const history = [{ id: 1, tokens: 500 }, { id: 2, tokens: 300 }, { id: 3, tokens: 100 }];
  assert.deepEqual(budget.plan({ window: 2000, history, words: 100, reserve: 100 }).drop, []);
  assert.deepEqual(budget.plan({ window: 1000, history, words: 100, reserve: 100 }).drop.map(d => d.id), [1]);
  assert.deepEqual(budget.plan({ window: 1000, history, files: 700, words: 100, reserve: 100 }).drop.map(d => d.id), [1, 2]);
  const no = budget.plan({ window: 1000, history, files: 900, words: 100, reserve: 100 });
  assert.deepEqual([no.fits, no.drop.length], [false, 3]);
  assert.equal(budget.plan({ history, words: 1e9 }).fits, true, 'no window given');
});
test('files are sorted into what can be read', () => {
  assert.equal(budget.fileKind({ name: 'a.py' }), 'text');
  assert.equal(budget.fileKind({ name: 'x', type: 'image/png' }), 'image');
  assert.equal(budget.fileKind({ name: 'a.pdf' }), 'pdf');
  assert.equal(budget.fileKind({ name: 'a.mov', type: 'video/quicktime' }), 'other');
  assert.equal(budget.fileKind({ name: 'a.svg', type: 'image/svg+xml' }), 'other');
});

/* ---------- the blind comparison ---------- */

const near = (got, want) => got.forEach((x, i) => assert.ok(Math.abs(x - want[i]) < 0.0005, `${got} is not ${want}`));
test('the Wilson interval matches published values', () => {
  near(v.wilson(5, 10), [0.2366, 0.7634]);
  near(v.wilson(8, 10), [0.4902, 0.9433]);
  near(v.wilson(10, 10), [0.7225, 1]);
  near(v.wilson(0, 10), [0, 0.2775]);
  assert.deepEqual(v.wilson(0, 0), [0, 1]);
});
test('how many are enough', () => {
  assert.equal(v.needed(0.5), null);
  assert.equal(v.needed(1), v.FLOOR);
  const n = v.needed(0.6);
  assert.ok(v.wilson(0.6 * n, n)[0] > 0.5 && v.wilson(0.6 * (n - 1), n - 1)[0] <= 0.5, `${n}`);
});
const items = [1, 2, 3].map(i => ({ id: `q${i}`, prompt: 'p', answers: [{ model: 'new', text: 'n' }, { model: 'old', text: 'o' }] }));
test('sides are shuffled, verdicts name the model, and undo marks what was seen', () => {
  let turn = 0;
  const s = v.session({ items, random: () => [0.9, 0.1][turn++ % 2], now: () => 't' });
  assert.equal(s.current.a.model, 'old');
  assert.equal(s.save('nonsense'), null);
  assert.equal(s.save('a', ['Specific'], ' why ').winner, 'old');
  assert.equal(s.save('b'), null, 'one verdict an item');
  assert.equal(s.next().a.model, 'new');
  s.save('same');
  assert.equal(s.undo().item, 'q2');
  assert.equal(s.current.afterReveal, true);
  assert.equal(s.save('a').afterReveal, true);
  s.next(); s.save('poor'); s.next();
  assert.equal(s.current, null);
  const [t] = v.tally(s.records);
  assert.deepEqual([t.x, t.y, t.xWins, t.yWins, t.poor, t.afterReveal, t.decided, t.enough], ['new', 'old', 0, 1, 1, 1, 1, false]);
  const lines = v.toJSONL(s.records).trimEnd().split('\n').map(JSON.parse);
  assert.equal(lines.length, 3);
  assert.deepEqual(Object.keys(lines[0]), ['item', 'at', 'rater', 'verdict', 'winner', 'a', 'b', 'reasons', 'note', 'afterReveal']);
});
test('a lead is called only with enough verdicts and an interval clear of one half', () => {
  const rec = (n, winner) => Array.from({ length: n }, () => ({ a: 'new', b: 'old', verdict: 'a', winner }));
  assert.equal(v.tally(rec(10, 'new'))[0].enough, false);
  assert.equal(v.tally(rec(20, 'new'))[0].enough, true);
  assert.equal(v.tally([...rec(12, 'new'), ...rec(10, 'old')])[0].enough, false);
});
test('stored verdicts for other items are kept for export but not counted, and junk is dropped', () => {
  const s = v.session({ items, records: [null, {}, { item: 'old-item', a: 'new', b: 'old', verdict: 'a', winner: 'new' }] });
  assert.deepEqual([s.judged, s.total, s.records.length], [0, 3, 1]);
});
test('items that cannot be judged are left out', () => assert.equal(v.usable([null, {}, { id: 1, answers: [{ model: 'a', text: 'x' }] }, items[0]]).length, 1));

/* ---------- copies and the 20 lines that connect a provider ---------- */

test('the judge carries the same reader as the streaming answer', () => {
  for (const f of ['md.js', 'tex.js', 'hl.js', 'render.js']) assert.equal(readFileSync(`${DIR}judge-two/${f}`, 'utf8'), readFileSync(`${DIR}streaming-answer/${f}`, 'utf8'), f);
});
test('the connection code shown in the chat page works, and holds no key', { timeout: 20_000 }, async t => {
  const page = readFileSync(`${DIR}streaming-answer/chat.html`, 'utf8');
  const block = id => new RegExp(`<script type="text/plain" id="${id}">([\\s\\S]*?)</script>`).exec(page)[1];
  assert.doesNotMatch(block('client'), /key|authorization|bearer/i);
  const port = 20000 + (process.pid % 20000);
  const dir = mkdtempSync(join(tmpdir(), 'chat-'));
  writeFileSync(join(dir, 'server.mjs'), `${block('server').replace('.listen(3000)', `.listen(${port}, '127.0.0.1', () => console.log('up'))`)}
async function* askProvider(message, key) { yield 'you said '; yield message; yield key === 'test-only' ? ' ✓' : ' ✗'; }`);
  const child = spawn(process.execPath, [join(dir, 'server.mjs')], { env: { ...process.env, PROVIDER_KEY: 'test-only' } });
  t.after(() => { child.kill(); rmSync(dir, { recursive: true, force: true }); });
  await new Promise((up, down) => { child.stdout.once('data', up); child.once('exit', down); });
  const here = (path, init) => fetch(`http://127.0.0.1:${port}${path}`, init);
  const reply = new Function('fetch', `${block('client')}; return reply;`)(here);
  let got = '';
  for await (const part of reply('héllo')()) got += part;
  assert.equal(got, 'you said héllo ✓');
  assert.equal((await here('/elsewhere')).status, 404);
});
