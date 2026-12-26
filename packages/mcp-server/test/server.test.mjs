import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

const client = new Client({ name: 'test', version: '0.0.0' });
const call = async (name, args) => { const r = await client.callTool({ name, arguments: args }); return { error: Boolean(r.isError), text: r.content[0].text }; };

before(() => client.connect(new StdioClientTransport({ command: process.execPath, args: [fileURLToPath(new URL('../server.mjs', import.meta.url))], stderr: 'ignore' })));
after(() => client.close());

test('lists three read-only tools', async () => {
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((t) => t.name).sort(), ['get_design', 'get_rule', 'search_design']);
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
