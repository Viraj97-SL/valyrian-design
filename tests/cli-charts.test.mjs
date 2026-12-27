// Charts as installable items: what add copies, and that every copy is complete on its own.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { main } from '../packages/cli/bin.mjs';
import { planAdd } from '../packages/cli/lib/add.mjs';
import { findItem, loadCatalog, searchItems } from '../packages/cli/lib/catalog.mjs';
import { chartFiles, references, themeFonts, trimWorlds, worlds, worldsIn } from '../packages/cli/lib/charts.mjs';
import { detect } from '../packages/cli/lib/project.mjs';
import { suggest } from '../packages/cli/lib/suggest.mjs';
import { project } from './helpers.mjs';

const items = loadCatalog();
const charts = [...items.values()].filter((i) => i.kind === 'chart');
const cli = (cwd, ...args) => {
  let out = '', err = '';
  const code = main(args, { cwd, out: (s) => { out += `${s}\n`; }, err: (s) => { err += `${s}\n`; } });
  return { code, out, err };
};
const posix = path.posix;

test('every chart folder is in the catalogue', () => {
  const folders = readdirSync(charts[0].assets).filter((d) => existsSync(`${charts[0].assets}${d}/chart.json`));
  assert.deepEqual(charts.map((c) => c.id).sort(), folders.sort());
  for (const c of charts) assert.ok(c.title && c.job && c.data && c.notWhen && c.prompt && c.sizeKb, c.id);
});

for (const chart of charts) {
  test(`${chart.id}: every import inside the copy resolves inside the copy`, () => {
    const files = chartFiles(chart);
    assert.ok(files.has(`${chart.id}/${chart.id}.js`));
    for (const [file, data] of files) {
      for (const ref of references(file, data.toString())) assert.ok(files.has(posix.join(posix.dirname(file), ref)), `${file} asks for ${ref}`);
      // A second look that does not use the same scanner: any quoted relative path to a script.
      if (file.endsWith('.js') && !file.startsWith('_vendor/')) {
        for (const [, ref] of data.toString().matchAll(/^(?:import|export)[^\n'"]*from\s*['"](\.[^'"]+)['"]/gm)) assert.ok(files.has(posix.join(posix.dirname(file), ref)), `${file} imports ${ref}`);
      }
      if (file.endsWith('.woff2')) assert.ok(files.has(file.replace(/(-italic|-latin-ext)?\.woff2$/, '-OFL.txt')), `${file} has no licence`);
    }
    const names = [...files.keys()];
    assert.ok(!names.some((f) => /index\.html$|still\.webp$|\.tsx$|\.test\./.test(f)), 'demo, still and test files stay behind');
    for (const vendor of ['_vendor/d3/', '_vendor/echarts/']) if (names.some((f) => f.startsWith(vendor))) for (const f of ['LICENSE', 'NOTICE']) assert.ok(files.has(vendor + f), vendor + f);
  });
}

test('a chart brings only what it needs', () => {
  const names = (id) => [...chartFiles(items.get(`chart/${id}`)).keys()];
  const tokens = names('token-inspector');
  assert.ok(tokens.includes('_ml-shared/ui.js') && !tokens.some((f) => f.startsWith('_themes/') || f.startsWith('_vendor/echarts')));
  const heat = names('latency-heatmap');
  assert.ok(!heat.some((f) => f.startsWith('_ml-shared') || f.startsWith('_vendor/d3')));
  assert.ok(heat.includes('_themes/textures/night-dial.webp') && !heat.includes('_themes/textures/riso-stock.webp'), 'textures of its own world only');
  assert.deepEqual(heat.filter((f) => f.endsWith('.woff2')).sort(), ['_themes/fonts/archivo.woff2', '_themes/fonts/instrumentserif.woff2']);
  assert.equal(heat.filter((f) => /echarts\/dist\/(?!core-)/.test(f)).join(), '_vendor/echarts/dist/latency-heatmap.js', 'one entry and the chunks it reaches');
});

test('the stylesheet is cut to the worlds asked for', () => {
  const assets = charts[0].assets;
  const css = readFileSync(`${assets}_themes/worlds.css`, 'utf8');
  const fonts = themeFonts(readFileSync(`${assets}_themes/themes.js`, 'utf8'));
  assert.deepEqual(Object.keys(fonts).sort(), worlds(assets).sort());
  assert.ok(worlds(assets).length >= 7);
  const ink = trimWorlds(css, ['ink'], fonts);
  assert.deepEqual(worldsIn(ink), ['ink']);
  assert.match(ink, /\.vc--ink\.vc--framed/);
  assert.doesNotMatch(ink, /\.vc--(?!ink|framed)[a-z]+/);
  assert.doesNotMatch(ink, /riso-stock|'VC Geist'/);
  assert.match(ink, /\.vc-object \{/, 'shared rules stay');
  assert.equal(worldsIn('/* mine */ a{}'), null);
});

test('references finds imports, new URL, url() and the font helper', () => {
  assert.deepEqual(references('a.js', `import x from './b.js';import"./c.js";export*from '../d.js';const u = new URL('./e.css', import.meta.url);font('f.woff2');import('react')`).sort(), ['../d.js', './b.js', './c.js', './e.css', 'f.woff2']);
  assert.deepEqual(references('a.css', `a{background:url('textures/x.webp')}b{src:url(data:font/woff2;base64,AA)}`), ['textures/x.webp']);
});

test('add: one ECharts and one hand-drawn chart into plain HTML', (t) => {
  const dir = project(t, { 'index.html': '' });
  const r = cli(dir, 'add', 'latency-heatmap', 'calibration');
  assert.equal(r.code, 0, r.err);
  for (const f of ['latency-heatmap/latency-heatmap.js', '_themes/kit.js', 'calibration/calibration.js', '_ml-shared/ui.js', '_vendor/d3/d3.js']) assert.ok(existsSync(path.join(dir, 'valyrian/charts', f)), f);
  assert.match(r.out, /from '\.\/valyrian\/charts\/latency-heatmap\/latency-heatmap\.js'/);
  assert.match(r.out, /chart\.update\(sample\)/);
  assert.match(r.out, /chart\.update\(\{ data: sample \}\)/);
  assert.equal(cli(dir, 'doctor').code, 0);
  assert.match(cli(dir, 'add', 'latency-heatmap', 'calibration').out, /0 added, 0 replaced/);
});

test('a second themed chart widens the stylesheet without --force, unless it was edited', (t) => {
  const dir = project(t, { 'index.html': '' });
  const css = path.join(dir, 'valyrian/charts/_themes/worlds.css');
  cli(dir, 'add', 'latency-heatmap');
  const r = cli(dir, 'add', 'calendar-heatmap');
  assert.equal(r.code, 0, r.err);
  assert.deepEqual(worldsIn(readFileSync(css, 'utf8')), ['botanical', 'observatory']);
  assert.equal(cli(dir, 'doctor').code, 0);
  writeFileSync(css, `${readFileSync(css, 'utf8')}\n.mine{}\n`);
  const stopped = cli(dir, 'add', 'token-cost-sankey');
  assert.equal(stopped.code, 1);
  assert.match(stopped.err, /worlds\.css/);
});

test('--theme picks another world, and only a real one', (t) => {
  const dir = project(t, { 'index.html': '' });
  const r = cli(dir, 'add', 'latency-heatmap', '--theme', 'riso');
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /theme: 'riso'/);
  assert.ok(existsSync(path.join(dir, 'valyrian/charts/_themes/textures/riso-stock.webp')));
  assert.equal(cli(dir, 'add', 'latency-heatmap', '--theme', 'nope').code, 1);
  assert.match(cli(dir, 'add', 'calibration', '--theme', 'riso').out, /does not apply/);
});

test('React projects get a component that loads the served chart, in TypeScript or JavaScript', (t) => {
  for (const [extra, name] of [[{ 'tsconfig.json': '{}' }, 'LatencyHeatmap.tsx'], [{}, 'LatencyHeatmap.jsx']]) {
    const dir = project(t, { 'package.json': JSON.stringify({ dependencies: { react: '19', vite: '8' } }), 'src/App.jsx': '', ...extra });
    const r = cli(dir, 'add', 'latency-heatmap', 'bump-chart');
    assert.equal(r.code, 0, r.err);
    const code = readFileSync(path.join(dir, 'src/components/valyrian', name), 'utf8');
    assert.match(code, /@vite-ignore/);
    assert.ok(code.includes('`${base}/latency-heatmap/latency-heatmap.js`'), code);
    assert.ok(code.includes("BASE_URL"), 'a Vite sub-path still works');
    assert.doesNotMatch(code, /\\[`$]/);
    assert.match(r.out, /import \{ LatencyHeatmap \} from '\.\/components\/valyrian\/LatencyHeatmap'/);
    assert.ok(existsSync(path.join(dir, 'public/valyrian/charts/bump-chart/bump-chart.js')));
  }
});

test('every chart can be planned for every framework', (t) => {
  for (const flag of ['react', 'vue', 'html']) {
    const dir = project(t, { 'package.json': JSON.stringify({ dependencies: { react: '19' } }) });
    const made = planAdd((n) => findItem(items, n), charts.map((c) => c.id), { project: detect(dir), cwd: dir, flag });
    assert.equal(made.snippets.length, charts.length);
  }
});

test('list, search, info, prompt and suggest know charts', (t) => {
  const dir = project(t);
  assert.equal(JSON.parse(cli(dir, 'list', '--category', 'chart', '--json').out).filter((i) => i.kind === 'chart').length, charts.length);
  assert.equal(searchItems(items, 'latency percentiles')[0].id, 'latency-heatmap');
  const info = cli(dir, 'info', 'calibration').out;
  for (const want of [/data: \{labels/, /not when: /, /kB gzip/, /files: .*calibration\/calibration\.js/]) assert.match(info, want);
  assert.ok(cli(dir, 'prompt', 'bump-chart').out.length > 40);
  const found = suggest(items, { trade: 'software', task: 'show latency over time with percentiles' });
  assert.equal(found.charts[0].id, 'latency-heatmap');
  assert.ok(found.charts.every((c) => c.reasons.length));
  assert.deepEqual(suggest(items, { trade: 'zzzz', task: 'qqqq' }).charts, []);
});
