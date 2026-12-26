import assert from 'node:assert/strict';
import { readFileSync, readdirSync, rmSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { SKILLS, project, run, write } from './helpers.mjs';
import { inspect } from '../plugins/valyrian-design/skills/design-direction/scripts/gates.mjs';

const SCRIPT = join(SKILLS, 'design-direction/scripts/gates.mjs');
const ASSETS = join(SKILLS, 'design-direction/assets');
const templates = Object.fromEntries(readdirSync(ASSETS).map((n) => [n === 'DESIGN.md' ? n : `design/${n}`, readFileSync(join(ASSETS, n), 'utf8')]));
const samples = Object.fromEntries(['a', 'b', 'c'].map((n) => [`design/samples/${n}.html`, '<h1>Sample</h1>']));

// The shipped templates with every placeholder answered.
function filled() {
  const files = { ...templates, ...samples };
  files['design/brief.md'] = files['design/brief.md'].replace(/\{\{product \|[^}]*\}\}/, 'Editorial');
  const [intro, entry] = files['design/references.md'].split(/(?=^## )/m);
  files['design/references.md'] = intro + entry.repeat(5);
  for (const name of Object.keys(files)) files[name] = files[name].replace(/\{\{[^}]*\}\}/g, 'filled in');
  return files;
}
const open = (dir) => inspect(dir).filter((g) => !g.ok).map((g) => g.n);
const withFile = (t, name, change) => {
  const files = filled();
  files[name] = change(files[name]);
  return project(t, files);
};

test('an empty project has every gate open', (t) => assert.deepEqual(open(project(t)), [1, 2, 3, 4, 5, 6]));

test('untouched templates pass no gate, even with samples in place', (t) => {
  assert.deepEqual(open(project(t, templates)), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(open(project(t, { ...templates, ...samples })), [1, 2, 3, 4, 5, 6]);
});

test('a filled project passes, with LF or CRLF', (t) => {
  const files = filled();
  assert.deepEqual(inspect(project(t, files)).flatMap((g) => g.problems), []);
  const crlf = Object.fromEntries(Object.entries(files).map(([k, v]) => [k, v.replaceAll('\n', '\r\n')]));
  assert.deepEqual(inspect(project(t, crlf)).flatMap((g) => g.problems), []);
});

test('one leftover placeholder keeps a gate open', (t) => {
  assert.deepEqual(open(withFile(t, 'design/storyboard.md', (s) => `${s}\n{{later}}`)), [6]);
});

test('"Chosen by" does not satisfy "Chosen"', (t) => {
  const dir = withFile(t, 'design/decision.md', (s) => s.replace(/^- \*\*Chosen:.*\n/m, ''));
  assert.deepEqual(inspect(dir)[3].problems, ['Chosen is empty']);
});

test('an emptied field is empty', (t) => {
  for (const eol of ['\n', '\r\n']) {
    const dir = withFile(t, 'design/decision.md', () => ['# Decision', '- **Chosen:**', '- **Chosen by:** ', '- **Their words**:', ''].join(eol));
    assert.deepEqual(inspect(dir)[3].problems, ['Chosen is empty', 'Chosen by is empty', 'Their words is empty']);
  }
  assert.deepEqual(open(withFile(t, 'design/references.md', (s) => s.replace(/(\*\*Take:\*\*).*/g, '$1'))), [2]);
});

test('plain and bold values are both read', (t) => {
  assert.deepEqual(open(withFile(t, 'design/decision.md', () => 'Chosen: A\n* **Chosen by**: the owner\n- **Their words:** **"A, please"**\n')), []);
});

test('the mode must be a known one', (t) => {
  assert.deepEqual(open(withFile(t, 'design/brief.md', (s) => s.replace('Editorial', 'fancy'))), [1]);
});

test('directions need three samples that are real files inside the project', async (t) => {
  const outside = project(t, { 'x.html': '<h1>x</h1>' });
  const sample = (path) => withFile(t, 'design/directions.md', (s) => s.replace('samples/b.html', path));
  for (const path of ['../../../../../../etc/hosts', join(outside, 'x.html'), 'samples/none.html', '.', 'samples', 'https://example.com/b.html']) {
    await t.test(`rejects ${path.startsWith(outside) ? 'an absolute path' : path}`, () => assert.deepEqual(inspect(sample(path))[2].problems, ['direction 2 has no rendered sample file']));
  }
  await t.test('rejects a sibling folder reached by a relative path', () => {
    const dir = project(t, { 'secret.html': 'x' });
    const root = join(dir, 'site');
    for (const [name, text] of Object.entries(filled())) write(root, { [name]: text.replace('samples/b.html', '../../secret.html') });
    assert.deepEqual(open(root), [3]);
  });
  await t.test('rejects a symlink that leaves the project', () => {
    const dir = project(t, filled());
    rmSync(join(dir, 'design/samples/b.html'));
    symlinkSync(join(outside, 'x.html'), join(dir, 'design/samples/b.html'));
    assert.deepEqual(open(dir), [3]);
  });
  await t.test('accepts code and link formatting', () => {
    for (const path of ['`samples/b.html`', '[Sample B](samples/b.html)', '<samples/b.html>', './samples/b.html']) assert.deepEqual(open(sample(path)), [], path);
  });
  await t.test('needs three', () => assert.deepEqual(open(withFile(t, 'design/directions.md', (s) => s.replace(/^## Direction C[\s\S]*?(?=^## Rec)/m, ''))), [3]));
});

test('a technical DESIGN.md at the root is left alone', (t) => {
  const files = filled();
  const tokens = files['DESIGN.md'];
  files['DESIGN.md'] = '# Architecture\n\n---\n\ncolors:\n  - not front matter\n';
  assert.deepEqual(open(project(t, files)), [5]);
  assert.deepEqual(open(project(t, { ...files, 'design/DESIGN.md': tokens })), []);
  assert.deepEqual(open(project(t, { ...files, 'design/DESIGN.md': '---\ncolors:\nspacing:\n  md: 1rem\n---\n' })), [5]);
});

test('storyboard sections need purpose, phone and motion', (t) => {
  const dir = withFile(t, 'design/storyboard.md', (s) => s.replace(/^- \*\*Phone:.*\n/m, ''));
  assert.match(inspect(dir)[5].problems[0], /needs Purpose, Phone and Motion/);
});

test('command line: --require and exit codes', (t) => {
  const files = filled();
  delete files['design/decision.md'];
  const dir = project(t, files);
  const code = (...args) => run(SCRIPT, args).status;
  assert.equal(code(dir), 0);
  assert.equal(code(dir, '--require', '3'), 0);
  assert.equal(code(dir, '--require', '4'), 1);
  assert.equal(code('--require', '6', dir), 1);
  assert.match(run(SCRIPT, [dir, '--require', '6']).stdout, /Stop: gate 4/);
  // A mistyped requirement must never look like a pass.
  for (const args of [['--require'], ['--require', 'four'], ['--require', '0'], ['--require', '7'], ['--require=4']]) assert.equal(code(dir, ...args), 2, args.join(' '));
  assert.equal(run(SCRIPT, ['--require', '3'], { cwd: dir }).status, 0);
  symlinkSync(join(SKILLS, 'design-direction'), join(dir, 'skill'));
  assert.equal(run(join(dir, 'skill/scripts/gates.mjs'), [dir, '--require', '4']).status, 1);
});
