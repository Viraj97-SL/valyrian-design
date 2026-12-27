import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { SKILLS } from './helpers.mjs';

const CHARTS = join(SKILLS, 'design-charts');
const at = (path) => join(CHARTS, 'assets', path);
const json = (path) => JSON.parse(readFileSync(at(path), 'utf8'));
const load = (path) => import(at(path));

const heat = await load('latency-heatmap/latency-heatmap.js');
const sankey = await load('token-cost-sankey/token-cost-sankey.js');
const line = await load('scrubbable-line/scrubbable-line.js');
const { THEMES } = await load('_themes/themes.js');
const { contrast, separation } = await load('_themes/color.js');
const { number, money, millis } = await load('_themes/format.js');

test('the ECharts entries are the ones BUILD.json describes, licensed and light', () => {
  const build = json('_vendor/echarts/BUILD.json');
  assert.deepEqual(readdirSync(at('_vendor/echarts/dist')).sort(), Object.keys(build.files));
  for (const [file, sha] of Object.entries(build.files)) assert.equal(createHash('sha256').update(readFileSync(at(`_vendor/echarts/dist/${file}`))).digest('hex'), sha, file);
  for (const [name, size] of Object.entries(build.entries)) if (name !== 'all') assert.ok(size.gzipBytes < 215_000, `${name} is ${size.gzipBytes} bytes`);
  assert.match(readFileSync(at('_vendor/echarts/LICENSE'), 'utf8'), /Apache License/);
  assert.match(readFileSync(at('_vendor/echarts/NOTICE'), 'utf8'), /Apache ECharts/);
});

test('every theme reaches 4.5:1 for text and 3:1 for marks, and keeps series apart', () => {
  for (const [id, world] of Object.entries(THEMES)) {
    for (const mode of ['light', 'dark']) {
      const t = world[mode];
      if (!t) continue;
      const worst = (colour) => Math.min(...[t.base, ...t.surfaces].map((s) => contrast(colour, s)));
      for (const key of ['ink', 'muted', 'accent']) assert.ok(worst(t[key]) >= 4.5, `${id} ${mode} ${key} ${worst(t[key]).toFixed(2)}`);
      if (t.riso) assert.ok(contrast(t.riso.over, t.riso.pink) >= 4.5, 'ink on the pink tile');
      for (const c of [...t.series, ...t.ramp, ...(t.line ?? [])]) assert.ok(worst(c) >= 3, `${id} ${mode} ${c} ${worst(c).toFixed(2)}`);
      assert.ok(separation(t.series) >= 0.08, `${id} ${mode} series are too close for some readers`);
    }
  }
});

test('theme surfaces cover the tones measured in the textures', () => {
  const surfaces = json('_themes/textures/surfaces.json');
  const uses = { 'ink-paper': ['ink', 'light'], 'ink-paper-dark': ['ink', 'dark'], 'enamel-white': ['enamel', 'light'], 'enamel-blue': ['enamel', 'dark'], 'night-dial': ['observatory', 'dark'] };
  for (const [name, [id, mode]] of Object.entries(uses)) {
    const t = THEMES[id][mode];
    for (const tone of Object.values(surfaces[name])) {
      assert.ok(contrast(t.muted, tone) >= 4.5, `${name} ${tone} muted`);
      assert.ok(contrast(t.ramp[0], tone) >= 3, `${name} ${tone} ramp`);
    }
  }
});

test('numbers read plainly', () => {
  assert.equal(number(-1234), '\u22121,234');
  assert.equal(number(12_400_000), '12.4m');
  assert.equal(number(null), 'no reading');
  assert.equal(money(-5), '\u2212$5');
  assert.equal(millis(5940), '5.94\u2009s');
});

test('percentiles come from the histogram on a log scale', () => {
  const edges = [10, 100, 1000];
  assert.equal(heat.percentile([0, 0], edges, 0.5), null);
  assert.ok(Math.abs(heat.percentile([10, 0], edges, 0.5) - Math.sqrt(1000)) < 1e-9);
  assert.ok(Math.abs(heat.percentile([50, 50], edges, 0.75) - Math.sqrt(100_000)) < 1e-9);
  assert.equal(heat.percentile([1, 1], edges, 1), 1000);
  assert.deepEqual(heat.rebin([[1, 2], null, null, null, [3, 4]], 2), [[1, 2], null, [3, 4]]);
});

test('the latency finding follows the data', () => {
  const data = heat.clean(json('latency-heatmap/data.json'));
  assert.match(heat.finding(data), /times its usual level at 02:00, every night$/);
  const shifted = { ...data, counts: [...data.counts.slice(-12), ...data.counts.slice(0, -12)] };
  assert.match(heat.finding(shifted), /05:00/);
  const flat = { ...data, counts: data.counts.map(() => data.counts[40]) };
  assert.match(heat.finding(flat), /stays near .* all day/);
  assert.match(heat.finding({ ...data, counts: [data.counts[0], null] }), /single reading/);
});

test('latency input is checked', () => {
  const base = { start: '2026-12-14T00:00:00Z', binMinutes: 15, edges: [10, 100, 1000] };
  assert.equal(heat.clean({ ...base, counts: [] }), null);
  assert.equal(heat.clean({ ...base, counts: [null, [0, 0], [-4, NaN]] }), null);
  assert.throws(() => heat.clean({ ...base, counts: [[1]] }), /one count per bucket/);
  assert.throws(() => heat.clean({ ...base, edges: [0, 1, 2], counts: [] }), /positive/);
});

test('the Sankey finding follows the data', () => {
  const data = sankey.clean(json('token-cost-sankey/data.json'));
  assert.equal(sankey.finding(data), '62% of spend is retrieved context that is never cited');
  const { total, leaves } = sankey.flows(data.links);
  assert.equal(total, leaves.reduce((s, l) => s + l.value, 0), 'what goes in comes out');
  assert.equal(sankey.pathTo(data.links, 'Never cited').size, 4);
  const flipped = { ...data, links: data.links.map((l) => (l.target === 'Never cited' ? { ...l, value: 10 } : l)) };
  assert.doesNotMatch(sankey.finding(flipped), /never cited/);
  assert.equal(sankey.clean({ links: [{ source: 'a', target: 'b', value: -1 }] }), null);
  assert.throws(() => sankey.clean({ links: [{ source: 'a', target: 'b', value: 1 }, { source: 'b', target: 'a', value: 1 }] }), /loop/);
});

test('engraved ribbons still reach 3:1 once the gaps are mixed in', () => {
  const mix = (a, b, share) => `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * share + parseInt(b.slice(i, i + 2), 16) * (1 - share)).toString(16).padStart(2, '0')).join('')}`;
  for (const mode of ['light', 'dark']) {
    const t = THEMES.ink[mode];
    for (const surface of t.surfaces) {
      assert.ok(contrast(mix(t.ink, surface, sankey.COVER.plain), surface) >= 3, `${mode} plain`);
      assert.ok(contrast(mix(t.accent, surface, sankey.COVER.marked), surface) >= 3, `${mode} marked`);
    }
  }
});

test('the line finding and range figures follow the data', () => {
  const data = line.clean(json('scrubbable-line/data.json'));
  assert.equal(line.finding(data), 'Daily orders rose 47% after the menu moved to the first screen');
  assert.deepEqual(line.stats([1, null, 5]), { n: 2, mean: 3, low: 0, high: 2 });
  const small = (values, events) => line.clean({ start: '2026-01-01', unit: 'orders', values, events });
  const event = [{ date: '2026-01-03', label: 'New till', main: true }];
  assert.equal(line.finding(small([10, 10, 5, 5], event)), 'Daily orders fell 50% after new till');
  assert.equal(line.finding(small([10, 10, 10, 10], event)), 'Daily orders held steady after new till');
  assert.equal(line.finding(small([0, 0, 4, 4], event)), 'Daily orders rose by 4 after new till');
  assert.equal(line.finding(small([-4, null], [])), 'One reading so far: \u22124 orders');
  assert.equal(small([null, null], []), null);
  assert.match(line.rangeText(data, 58, 58), /no readings$/);
});

test('the phone list ranks both ends of the flows', () => {
  const { leaves, sources, total } = sankey.ranked(sankey.clean(json('token-cost-sankey/data.json')).links);
  assert.deepEqual(leaves.map((l) => l.name)[0], 'Never cited');
  assert.equal(sources.reduce((sum, row) => sum + row.value, 0), total);
});

test('latency buckets join in pairs', () => {
  assert.deepEqual(heat.coarsen([1, 2, 4, 8, 16], [1, 2, 3, 4], 2), { edges: [1, 4, 16], row: [3, 7] });
  assert.equal(heat.coarsen([1, 2], null, 2).row, null);
});

const calendar = await load('calendar-heatmap/calendar-heatmap.js');
const tree = await load('treemap-sunburst/treemap-sunburst.js');
const bars = await load('broken-axis-bars/broken-axis-bars.js');
const matrix = await load('confusion-matrix/confusion-matrix.js');

test('the calendar finding follows the data', () => {
  const data = calendar.clean(json('calendar-heatmap/data.json'));
  assert.equal(calendar.finding(data), 'Only 3 of 52 Fridays had deploys, and all 3 were rolled back');
  const quiet = { ...data, days: data.days.map(([d, c, u]) => (new Date(d).getUTCDay() === 5 ? [d, 0, 0] : [d, c, u])) };
  assert.equal(calendar.finding(quiet), 'No Friday saw any deploys');
  assert.equal(calendar.finding({ ...data, days: [['2026-01-05', 0, 0]] }), 'No deploys in this period');
  assert.equal(calendar.finding({ ...data, days: [['2026-01-05', 4, 0]] }), '4 deploys, the most on 5 January');
  assert.equal(calendar.clean({ days: [['2026-01-05', null, 0], ['2026-01-06', -2, 0]] }), null);
  assert.throws(() => calendar.clean({ days: [['not a day', 1, 0]] }), /Not a date/);
});

test('the tree sums its branches and drops what has no cost', () => {
  const data = tree.clean(json('treemap-sunburst/data.json'));
  assert.equal(tree.finding(data), '18% of the bill is a GPU cluster nobody has used since spring');
  assert.equal(data.tree.value, tree.leaves(data.tree).reduce((s, l) => s + l.value, 0));
  const odd = tree.clean({ name: 'Bill', currency: '$', children: [{ name: 'A', value: 3 }, { name: 'B', value: -9 }, { name: 'C', children: [] }] });
  assert.equal(tree.finding(odd), 'All $3 is A');
  assert.equal(tree.clean({ children: [{ name: 'A', value: 0 }] }), null);
  assert.equal(tree.at(data.tree, ['Cloud bill', 'Staging']).name, 'Staging');
  assert.equal(tree.at(data.tree, ['Cloud bill', 'Gone']).name, 'Cloud bill');
});

test('the axis breaks only when one bar dwarfs the rest', () => {
  const data = bars.clean(json('broken-axis-bars/data.json'));
  assert.equal(bars.finding(data), 'Harbour Freight Desk uses about 40 times as many requests as the next customer');
  const tear = bars.breakFor(data.rows);
  assert.ok(tear.start > data.rows[1].value && tear.end < data.rows[0].value);
  const rows = (...values) => bars.clean({ unit: 'requests', rows: values.map((value, i) => ({ name: `C${i}`, value })) });
  assert.equal(bars.breakFor(rows(30, 10).rows), null);
  assert.equal(bars.breakFor(rows(30, -10).rows), null);
  assert.equal(bars.finding(rows(5, 5)), 'C0 and C1 lead with 5 requests each');
  assert.equal(bars.finding(rows(null, 12)), 'C1: 12 requests');
  assert.equal(rows(null, NaN), null);
  assert.equal(bars.wrap('Harbour Freight Desk', 14), 'Harbour\nFreight Desk');
});

test('the confusion finding names the worst row share', () => {
  const data = matrix.clean(json('confusion-matrix/data.json'));
  assert.equal(matrix.finding(data), 'The model takes 34% of reed warblers for a sedge warbler');
  const s = matrix.summary(data.counts);
  assert.equal(s.total, s.cols.reduce((a, b) => a + b, 0));
  assert.equal(matrix.finding({ ...data, counts: [[2, 0], [0, 3]], labels: ['A', 'B'] }), 'Every one of the 5 recordings is labelled correctly');
  assert.throws(() => matrix.clean({ labels: ['a', 'b'], counts: [[1]] }), /square/);
  assert.equal(matrix.clean({ labels: ['a'], counts: [[0]] }), null);
  for (const fill of ['#000000', '#ffffff', '#4f39d6', '#b9b1ee']) {
    assert.ok(contrast(matrix.textOn(fill, THEMES.clean.light), fill) >= 4.5, fill);
  }
});

test('every cell of the matrix can be read, in light and dark', () => {
  const mix = (a, b, share) => `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * share + parseInt(b.slice(i, i + 2), 16) * (1 - share)).toString(16).padStart(2, '0')).join('')}`;
  for (const mode of ['light', 'dark']) {
    const t = THEMES.clean[mode];
    for (let percent = 0; percent <= 100; percent += 1) {
      for (const colour of [t.series[0], t.accent]) {
        const fill = mix(colour, t.base, matrix.tint(percent / 100));
        assert.ok(contrast(matrix.textOn(fill, t), fill) >= 4.5, `${mode} ${colour} at ${percent}%`);
      }
    }
  }
});

test('each chart folder is complete and states its true size', () => {
  const { entries } = json('_vendor/echarts/BUILD.json');
  for (const id of Object.keys(entries).filter((name) => name !== 'all')) {
    const info = json(`${id}/chart.json`);
    assert.equal(info.id, id);
    assert.equal(info.size_kb, Math.round(entries[id].gzipBytes / 1000), id);
    for (const key of ['title', 'question', 'data', 'library', 'not_when', 'prompt']) assert.ok(info[key], `${id} ${key}`);
    for (const file of ['index.html', `${id}.js`, `${id}.tsx`, 'data.json', 'still.webp']) assert.ok(existsSync(at(`${id}/${file}`)), `${id} ${file}`);
  }
});

const chord = await load('handoff-chord/handoff-chord.js');
const picker = await load('model-picker/model-picker.js');
const candles = await load('candlestick-brush/candlestick-brush.js');
const swarm = await load('reply-beeswarm/reply-beeswarm.js');

test('the chord finding tells a loop from a one-way route', () => {
  const data = chord.clean(json('handoff-chord/data.json'));
  assert.equal(chord.finding(data), 'Drafting and Review pass work back and forth: 55% of all handoffs');
  const oneWay = chord.clean({ agents: ['A', 'B', 'C'], counts: [[9, 80, 0], [1, 0, 19], [0, 0, 0]] });
  assert.equal(chord.finding(oneWay), 'A to B is the busiest route, 80% of all handoffs');
  assert.equal(chord.clean({ agents: ['A'], counts: [[5]] }), null, 'work kept by one agent is not a handoff');
  assert.throws(() => chord.clean({ agents: ['A', 'A'], counts: [[0, 1], [1, 0]] }), /different/);
});

test('the picker counts what meets every limit and every dragged range', () => {
  const data = picker.clean(json('model-picker/data.json'));
  assert.equal(picker.finding(data), 'Only 3 of 40 models meet all 3 limits');
  assert.deepEqual(picker.survivors(data).map((r) => r.name), ['Wren small', 'Heron mini', 'Plover 2']);
  assert.ok(picker.survivors(data, { latency: true, cost: true }).length > 3);
  assert.deepEqual(picker.survivors(data, {}, { latency: [[0, 500]] }).map((r) => r.name), ['Wren small']);
  assert.match(picker.leftText(data, { ranges: { cost: [[50, 60]] } }), /^Nothing is left/);
  const none = { ...data, measures: data.measures.map((m) => (m.key === 'accuracy' ? { ...m, limit: 99 } : m)) };
  assert.equal(picker.finding(none), 'None of 40 models meets all 3 limits');
});

test('the candlestick finding and summary follow the days', () => {
  const data = candles.clean(json('candlestick-brush/data.json'));
  assert.equal(candles.finding(data), 'The price opened 13% higher on 27 May, after a port strike began');
  const flat = candles.clean({ currency: '$', days: [['2026-01-05', 10, 11, 9, 10, 5], ['2026-01-06', 10, 12, 10, 12, null]] });
  assert.equal(candles.finding(flat), 'The price rose 20% to $12');
  assert.deepEqual(candles.summary(flat.days, 1, 0), { from: '2026-01-05', to: '2026-01-06', open: 10, close: 12, high: 12, low: 9, volume: 5, days: 2 });
  assert.throws(() => candles.clean({ days: [['2026-01-05', 10, 9, 8, 10, 1]] }), /do not hold/);
  assert.equal(candles.clean({ days: [['2026-01-05', null, 1, 1, 1, 1]] }), null);
});

test('two crowds are only claimed when the data has two', () => {
  const data = swarm.clean(json('reply-beeswarm/data.json'));
  assert.match(swarm.finding(data), /^Replies come in two crowds, near 4\.2\u00a0min and 8\.9\u00a0h/);
  const one = swarm.clean({ item: 'replies', values: Array.from({ length: 200 }, (_, i) => 10 + (i % 40)) });
  assert.equal(swarm.crowds(one.values), null);
  assert.match(swarm.finding(one), /^Half of replies take/);
  assert.equal(swarm.clean({ values: [0, -1, null] }), null);
});

test('every ECharts recipe in the reference renders', async () => {
  const echarts = await load('_vendor/echarts/dist/all.js');
  const blocks = [...readFileSync(join(CHARTS, 'references/echarts.md'), 'utf8').matchAll(/```js\n([\s\S]*?)```/g)].map((m) => m[1]);
  assert.ok(blocks.length >= 8);
  for (const block of blocks) {
    const chart = echarts.init(null, null, { renderer: 'svg', ssr: true, width: 640, height: 400 });
    chart.setOption(new Function(`${block}\nreturn option;`)());
    const svg = chart.renderToSVGString();
    chart.dispose();
    assert.ok((svg.match(/<(path|rect|circle)\b/g) ?? []).length > 1, block);
    assert.doesNotMatch(svg, /NaN/, block);
  }
});

test('a pointer on the calendar finds its day, however ECharts hands back the time', () => {
  const data = calendar.clean(json('calendar-heatmap/data.json'));
  const time = Date.parse('2026-03-13');
  for (const answer of [time, [time]]) assert.equal(data.days[calendar.spec.locate(data, { convertFromPixel: () => answer }, [0, 0])][0], '2026-03-13');
  assert.equal(calendar.spec.locate(data, { convertFromPixel: () => NaN }, [0, 0]), null);
});

test('ratios are no finer than the labels beside them', () => {
  assert.deepEqual([1.5, 2, 9.94, 12.4, 40.504, 1234].map(bars.about), ['1.5', '2', '9.9', 'about 12', 'about 40', 'about 1,235']);
});

test('a year is drawn as two halves that meet at a month', () => {
  const data = calendar.clean(json('calendar-heatmap/data.json'));
  assert.deepEqual(calendar.halves(data.days), [['2026-01-01', '2026-06-30'], ['2026-07-01', '2026-12-31']]);
  assert.equal(calendar.halves(data.days.slice(0, 60)).length, 1);
});
