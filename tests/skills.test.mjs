import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { ROOT, SKILLS } from './helpers.mjs';
import { rules } from '../scripts/rules.data.mjs';
import { outputs, renderMarkdown } from '../scripts/build-rules.mjs';

const ALLOWED = ['name', 'description', 'license', 'compatibility', 'metadata', 'allowed-tools'];

// Top-level keys of the front matter. Indented lines belong to the key above them.
function parse(text) {
  const [, front, body] = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(text) ?? [];
  assert.ok(front, 'no front matter');
  const fields = {};
  let key;
  for (const line of front.split(/\r?\n/)) {
    const m = /^([\w-]+):\s*(.*)$/.exec(line);
    if (m) { key = m[1]; fields[key] = m[2].replace(/^[>|][+-]?$/, ''); } else if (key) fields[key] += ` ${line.trim()}`;
  }
  return { fields, body };
}

for (const folder of readdirSync(SKILLS)) {
  test(`skill ${folder}: format`, () => {
    const text = readFileSync(join(SKILLS, folder, 'SKILL.md'), 'utf8');
    const { fields, body } = parse(text);
    assert.deepEqual(Object.keys(fields).filter((k) => !ALLOWED.includes(k)), []);
    assert.equal(fields.name, folder);
    assert.match(fields.name, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.ok(fields.name.length <= 64);
    const description = fields.description.trim();
    assert.ok(description.length > 0 && description.length <= 1024, `description is ${description.length} characters`);
    assert.doesNotMatch(description, /[<>]/);
    // An unquoted ": " or " #" would break the YAML.
    if (!/^["']/.test(description)) assert.doesNotMatch(description, /: | #/);
    assert.ok(body.split('\n').length < 500);
  });
  test(`skill ${folder}: every file it mentions exists`, () => {
    const text = readFileSync(join(SKILLS, folder, 'SKILL.md'), 'utf8');
    const paths = [...text.matchAll(/(?<![\w/.-])(?:references|assets|scripts)\/[\w./-]*/g)].map((m) => m[0].replace(/\.$/, ''));
    assert.ok(paths.length);
    assert.deepEqual([...new Set(paths)].filter((p) => !existsSync(join(SKILLS, folder, p))), []);
  });
}

test('rule ids are unique and every rule is complete', () => {
  assert.equal(new Set(rules.map((r) => r.id)).size, rules.length);
  for (const r of rules) {
    assert.match(r.id, /^[a-z]+\.[a-z0-9-]+$/);
    assert.ok(['standard', 'research', 'guideline', 'convention'].includes(r.evidence), r.id);
    assert.ok(['opened', 'derived', 'house', 'extract'].includes(r.access), r.id);
    assert.ok(['automated', 'rendered', 'human'].includes(r.check), r.id);
    assert.ok(r.rule && r.breakWhen && r.source[0], r.id);
    if (r.access !== 'house') assert.match(r.source[1], /^https:\/\//, r.id);
  }
});

test('every rule reaches the generated files', () => {
  const markdown = renderMarkdown();
  for (const r of rules) assert.ok(markdown.includes(`**\`${r.id}\`**`), `${r.id} is in no area`);
  const json = Object.entries(outputs()).find(([path]) => path.endsWith('.json'))[1];
  assert.deepEqual(JSON.parse(json).map((r) => r.id), rules.map((r) => r.id));
});

test('every rule id the scripts emit is a real rule', () => {
  const known = new Set(rules.map((r) => r.id));
  const areas = [...new Set(rules.map((r) => r.id.split('.')[0]))].join('|');
  const read = (name) => readFileSync(join(SKILLS, 'design-review/scripts', name), 'utf8');
  const check = [...read('check.mjs').matchAll(/add\('\w+', '([\w.-]+)'/g)].map((m) => m[1]);
  const capture = [...(read('capture.mjs') + read('visit.mjs')).matchAll(new RegExp(`\\(((?:${areas})\\.[\\w-]+)[;)]`, 'g'))].map((m) => m[1]);
  assert.ok(check.length > 10 && capture.length > 5);
  assert.deepEqual([...check, ...capture].filter((id) => !id.startsWith('cliche.') && !known.has(id)), []);
});

test('no shipped file or document contains an email address', () => {
  const list = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? list(join(dir, e.name)) : [join(dir, e.name)]));
  const files = [
    ...['plugins', 'research', '.claude-plugin'].map((d) => join(ROOT, d)).filter(existsSync).flatMap(list),
    ...readdirSync(ROOT).filter((n) => n.endsWith('.md')).map((n) => join(ROOT, n)),
  ];
  const email = /[\w.+-]+@(?!example\.(?:org|com|net)\b)[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}\b/i; // example.org and its siblings are reserved for samples
  assert.deepEqual(files.filter((f) => !/[\\/]licen[sc]es[\\/]|-OFL\.txt$/.test(f)).filter((f) => email.test(readFileSync(f, 'utf8'))), []);
});
