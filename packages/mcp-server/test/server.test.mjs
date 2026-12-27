import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

const client = new Client({ name: 'test', version: '0.0.0' });
const call = async (name, args) => { const r = await client.callTool({ name, arguments: args }); return { error: Boolean(r.isError), text: r.content[0].text }; };

before(() => client.connect(new StdioClientTransport({ command: process.execPath, args: [fileURLToPath(new URL('../server.mjs', import.meta.url))], stderr: 'ignore' })));
after(() => client.close());

test('lists eight read-only tools', async () => {
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((t) => t.name).sort(), ['get_chart_file', 'get_design', 'get_piece_file', 'get_rule', 'list_charts', 'list_pieces', 'search_design', 'suggest']);
  assert.ok(tools.every((t) => t.annotations.readOnlyHint));
});
test('search leads to an item that can be fetched', async () => {
  const hits = await call('search_design', { query: 'colour contrast' });
  assert.match(hits.text, /color\.text-contrast \[rule\]/);
  assert.match(hits.text, /direction\/colour \[guide\]/);
  assert.match((await call('get_design', { id: 'direction/colour' })).text, /^# Colour/);
});
test('rules come with evidence and source', async () => {
  const rule = JSON.parse((await call('get_rule', { id: 'motion.pause' })).text);
  assert.equal(rule.evidence, 'standard');
  assert.match(rule.source.url, /^https:\/\//);
});
test('paths, URLs and prototype keys are not items', async () => {
  for (const id of ['../../package.json', '/etc/passwd', 'direction/../../../LICENSE', 'https://example.com', '__proto__', 'constructor']) {
    assert.ok((await call('get_design', { id })).error, id);
    assert.ok((await call('get_rule', { id })).error, id);
  }
});
test('bad input is rejected', async () => {
  assert.ok((await call('search_design', { query: 'x' })).error);
  assert.ok((await call('get_design', { id: 'a'.repeat(200) })).error);
});
test('handbook, themes and whole pages can be found and fetched', async () => {
  assert.match((await call('search_design', { query: 'luxury hotel' })).text, /example\/luxury-hotel \[example\]/);
  assert.match((await call('get_design', { id: 'handbook/03-colour' })).text, /OKLCH/);
  assert.match((await call('get_design', { id: 'library/themes-css' })).text, /data-theme/);
});
test('pieces can be found, and come with their prompt', async () => {
  assert.match((await call('search_design', { query: 'wax seal button' })).text, /piece\/wax-seal \[piece\]/);
  assert.match((await call('get_design', { id: 'piece/wax-seal' })).text, /## Prompt\n\n.{200}/);
});
test('pieces are listed by category and tag', async () => {
  const buttons = JSON.parse((await call('list_pieces', { category: 'button' })).text);
  assert.ok(buttons.length > 3 && buttons.every((p) => p.category === 'Button'));
  const submit = JSON.parse((await call('list_pieces', { tag: 'submit' })).text);
  assert.ok(submit.some((p) => p.id === 'wax-seal' && p.files.includes('wax-seal.js') && !p.files.includes('piece.json')));
  assert.ok((await call('list_pieces', { category: 'nothing' })).error);
});
test('piece files come only from the exact list', async () => {
  assert.match((await call('get_piece_file', { id: 'wax-seal', file: 'wax-seal.js' })).text, /export function mount/);
  const binary = await client.callTool({ name: 'get_piece_file', arguments: { id: 'wax-seal', file: 'still.webp' } });
  assert.equal(binary.content[0].resource.mimeType, 'image/webp');
  assert.equal(Buffer.from(binary.content[0].resource.blob, 'base64').subarray(8, 12).toString(), 'WEBP');
  const bad = [['wax-seal', 'piece.json'], ['wax-seal', '../lantern/lantern.js'], ['wax-seal', '/etc/passwd'], ['wax-seal', 'WAX-SEAL.JS'], ['wax-seal', '__proto__'],
    ['../../..', 'package.json'], ['_shared', 'three.module.min.js'], ['constructor', 'name'], ['__proto__', 'size']];
  for (const [id, file] of bad) assert.ok((await call('get_piece_file', { id, file })).error, `${id} ${file}`);
});
test('suggestions can all be fetched, and give reasons', async () => {
  const found = JSON.parse((await call('suggest', { trade: 'restaurant', task: 'take a booking and show loading' })).text);
  assert.equal(found.templates[0].fetch, 'example/restaurant');
  for (const r of [...found.pieces, ...found.templates, ...found.themes]) {
    assert.ok(r.reasons.length, r.fetch);
    assert.ok(!(await call('get_design', { id: r.fetch })).error, r.fetch);
  }
});
test('charts can be listed, read file by file and suggested', async () => {
  const all = JSON.parse((await call('list_charts', {})).text);
  assert.ok(all.length >= 21);
  const [heat] = JSON.parse((await call('list_charts', { query: 'latency percentiles' })).text);
  assert.equal(heat.id, 'latency-heatmap');
  assert.ok(heat.files.includes('_themes/kit.js') && !heat.files.some((f) => f.endsWith('index.html')));
  assert.match((await call('get_chart_file', { id: 'latency-heatmap', file: '_themes/kit.js' })).text, /export function createChart/);
  for (const [id, file] of [['latency-heatmap', '../SKILL.md'], ['latency-heatmap', 'latency-heatmap/index.html'], ['__proto__', 'size'], ['bump-chart', '_themes/kit.js']]) assert.ok((await call('get_chart_file', { id, file })).error, `${id} ${file}`);
  assert.match((await call('get_design', { id: 'chart/calibration' })).text, /add calibration/);
  const found = JSON.parse((await call('suggest', { trade: 'software', task: 'a chart of latency percentiles' })).text);
  assert.equal(found.charts[0].fetch, 'chart/latency-heatmap');
  assert.ok(!(await call('get_design', { id: found.charts[0].fetch })).error);
});
test('prompts for common jobs', async () => {
  const { prompts } = await client.listPrompts();
  assert.deepEqual(prompts.map((p) => p.name).sort(), ['add_piece', 'apply_theme', 'build_page', 'review_page']);
  const got = await client.getPrompt({ name: 'add_piece', arguments: { id: 'lantern' } });
  assert.match(got.messages[0].content.text, /add lantern --dry-run/);
});
