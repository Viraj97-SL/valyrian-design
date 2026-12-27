import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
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

test('the ECharts bundle is the one BUILD.json describes, and it is licensed', () => {
  const info = json('_vendor/echarts/BUILD.json');
  const code = readFileSync(at('_vendor/echarts/echarts.min.js'));
  assert.equal(createHash('sha256').update(code).digest('hex'), info.sha256);
  assert.equal(code.length, info.bytes);
  assert.match(readFileSync(at('_vendor/echarts/LICENSE'), 'utf8'), /Apache License/);
  assert.match(readFileSync(at('_vendor/echarts/NOTICE'), 'utf8'), /Apache ECharts/);
});

test('every theme reaches 4.5:1 for text and 3:1 for marks, and keeps series apart', () => {
  for (const [id, world] of Object.entries(THEMES)) {
    for (const mode of ['light', 'dark']) {
      const t = world[mode];
      if (!t) continue;
      const worst = (colour) => Math.min(...t.surfaces.map((s) => contrast(colour, s)));
      for (const key of ['ink', 'muted', 'accent']) assert.ok(worst(t[key]) >= 4.5, `${id} ${mode} ${key} ${worst(t[key]).toFixed(2)}`);
      for (const c of [...t.series, ...t.ramp]) assert.ok(worst(c) >= 3, `${id} ${mode} ${c} ${worst(c).toFixed(2)}`);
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

test('long labels break at spaces', () => {
  assert.deepEqual(sankey.wrap('Cited in the answer', 13), ['Cited in the', 'answer']);
  assert.deepEqual(sankey.wrap('Never', 13), ['Never']);
});
