import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, readdirSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { main } from '../packages/cli/bin.mjs';
import { registry, stale } from '../packages/cli/build-registry.mjs';
import { planAdd, runtimeFile } from '../packages/cli/lib/add.mjs';
import { findItem, loadCatalog, searchItems } from '../packages/cli/lib/catalog.mjs';
import { detect, findRoot, isInside, safeTarget } from '../packages/cli/lib/project.mjs';
import { SAMPLES } from '../packages/cli/lib/samples.mjs';
import { suggest } from '../packages/cli/lib/suggest.mjs';
import { FORMATS, renderTheme, themeFonts } from '../packages/cli/lib/themes.mjs';
import { events, wrapper } from '../packages/cli/lib/wrappers.mjs';
import { ROOT, project, run } from './helpers.mjs';

const items = loadCatalog();
const all = (kind) => [...items.values()].filter((i) => i.kind === kind);
const cli = (cwd, ...args) => {
  let out = '', err = '';
  const code = main(args, { cwd, out: (s) => { out += `${s}\n`; }, err: (s) => { err += `${s}\n`; } });
  return { code, out, err };
};
const pkg = (deps, extra = {}) => ({ 'package.json': JSON.stringify({ dependencies: deps }), ...extra });
const has = (dir, f) => existsSync(path.join(dir, f));
const text = (dir, f) => readFileSync(path.join(dir, f), 'utf8');
// Windows needs a right for file links; folder links work as junctions.
const link = (t, target, at, type) => { try { symlinkSync(target, at, type); return true; } catch (e) { if (e.code !== 'EPERM') throw e; t.skip('links are not allowed here'); return false; } };

const FRAMEWORKS = {
  next: [{ next: '1', react: '1' }, 'public'], react: [{ react: '1', vite: '1' }, 'public'], vue: [{ vue: '3' }, 'public'],
  svelte: [{ svelte: '5' }, 'public'], sveltekit: [{ '@sveltejs/kit': '2', svelte: '5' }, 'static'], astro: [{ astro: '5' }, 'public'], vite: [{ vite: '7' }, 'public'],
};

test('every kind loads, and no id is used twice across kinds', () => {
  for (const kind of ['piece', 'template', 'pattern', 'theme']) assert.ok(all(kind).length > 20, kind);
  assert.equal(new Set([...items.values()].map((i) => i.id)).size, items.size);
  assert.equal(findItem(items, 'wax-seal'), items.get('piece/wax-seal'));
  assert.equal(findItem(items, 'theme/tide-table').kind, 'theme');
});

for (const [name, [deps, publicDir]] of Object.entries(FRAMEWORKS)) {
  test(`${name}: detected, and files land where it serves them`, (t) => {
    const dir = project(t, pkg(deps));
    assert.equal(detect(dir).framework, name);
    const r = cli(dir, 'add', 'wax-seal', 'espresso-pour');
    assert.equal(r.code, 0, r.err);
    for (const f of ['wax-seal/wax-seal.js', 'wax-seal/ebgaramond-OFL.txt', '_shared/three.module.min.js', '_shared/three-LICENSE.txt', 'espresso-pour/espresso-pour.js']) assert.ok(has(dir, `${publicDir}/valyrian/${f}`), f);
    for (const f of ['piece.json', 'index.html', 'wax-seal.tsx']) assert.ok(!has(dir, `${publicDir}/valyrian/wax-seal/${f}`), f);
    assert.equal(cli(dir, 'doctor').code, 0);
  });
}
test('plain HTML: files at the root and a snippet that points at them', (t) => {
  const dir = project(t, { 'index.html': '' });
  const r = cli(dir, 'add', 'wax-seal');
  assert.match(r.out, /from '\.\/valyrian\/wax-seal\/wax-seal\.js'/);
  assert.ok(has(dir, 'valyrian/wax-seal/wax-seal.js'));
  assert.match(cli(dir, 'add', 'wax-seal', '--to', '.').out, /from '\.\/wax-seal\/wax-seal\.js'/);
});

test('each framework gets its own wrapper and a snippet that imports it from the right place', (t) => {
  const cases = [
    [FRAMEWORKS.next[0], { 'tsconfig.json': '{}', 'src/app/page.tsx': '' }, 'src/components/valyrian/WaxSeal.tsx', "from '../components/valyrian/WaxSeal'"],
    [FRAMEWORKS.react[0], { 'src/App.jsx': '' }, 'src/components/valyrian/WaxSeal.jsx', "from './components/valyrian/WaxSeal.jsx'"],
    [FRAMEWORKS.vue[0], { 'src/App.vue': '' }, 'src/components/valyrian/WaxSeal.vue', "from './components/valyrian/WaxSeal.vue'"],
    [FRAMEWORKS.sveltekit[0], { 'src/routes/+page.svelte': '' }, 'src/lib/valyrian/WaxSeal.svelte', "from '$lib/valyrian/WaxSeal.svelte'"],
    [FRAMEWORKS.astro[0], { 'src/pages/index.astro': '' }, 'src/components/valyrian/WaxSeal.astro', "from '../components/valyrian/WaxSeal.astro'"],
  ];
  for (const [deps, files, wrapper, line] of cases) {
    const dir = project(t, pkg(deps, files));
    const r = cli(dir, 'add', 'wax-seal');
    assert.ok(has(dir, wrapper), wrapper);
    assert.ok(r.out.includes(line), `${line}\n${r.out}`);
    assert.doesNotMatch(text(dir, wrapper), /from '\.\/wax-seal\.js'/, 'the runtime must not be bundled');
  }
});
test('the React gate keeps the typed component and marks itself for Next', (t) => {
  const dir = project(t, pkg(FRAMEWORKS.next[0], { 'tsconfig.json': '{}' }));
  cli(dir, 'add', 'crystal-ball');
  assert.match(text(dir, 'components/valyrian/CrystalBall.tsx'), /^'use client';[\s\S]*forwardRef[\s\S]*webpackIgnore/);
  assert.match(text(dir, 'components/valyrian/CrystalBallView.tsx'), /export const provide/);
});
test('flags choose the flavour, and only one at a time', (t) => {
  const dir = project(t, pkg({ astro: '5' }));
  cli(dir, 'add', 'potion', '--vue');
  assert.ok(has(dir, 'components/valyrian/Potion.vue'));
  cli(dir, 'add', 'lantern', '--html');
  assert.ok(!has(dir, 'components/valyrian/Lantern.astro'));
  assert.equal(cli(dir, 'add', 'potion', '--vue', '--react').code, 1);
});
test('every piece builds every wrapper, and every import it needs comes with it', (t) => {
  for (const flag of ['react', 'vue', 'svelte', 'astro']) {
    const dir = project(t, pkg({ react: '1' }, { 'tsconfig.json': '{}' }));
    const info = detect(dir);
    const made = planAdd((n) => findItem(items, n), all('piece').map((p) => p.id), { project: info, cwd: dir, flag });
    assert.ok([...made.files.keys()].filter((f) => f.includes('components')).length >= all('piece').length, flag);
  }
  const dir = project(t, { 'index.html': '' });
  assert.equal(cli(dir, 'add', ...all('piece').map((p) => p.id)).code, 0);
  const check = cli(dir, 'doctor');
  assert.equal(check.code, 0, check.out);
});
test('every piece that cannot start empty has sample values', () => {
  for (const p of all('piece')) {
    const body = /(?:type|interface)\s+\w*Props\w*[^{]*\{([\s\S]*?)\n\}/.exec(readFileSync(p.tsx, 'utf8'))?.[1] ?? '';
    for (const [, prop] of body.replaceAll('\r', '').matchAll(/^ {2}(\w+):/gm)) assert.ok(prop in (SAMPLES[p.id] ?? {}), `${p.id} needs a sample "${prop}"`);
  }
});
test('events are found for wrappers to pass on', () => {
  assert.ok(events(items.get('piece/wax-seal')).includes('sealed'));
  assert.ok(events(items.get('piece/gold-coin')).includes('settle'));
});
test('images a piece would look for beside the page point at its own folder', () => {
  const js = runtimeFile(items.get('piece/mist-valley'), 'mist-valley.js').toString();
  assert.match(js, /pines: new URL\('\.\/pines\.webp', import\.meta\.url\)\.href/);
  for (const p of all('piece')) assert.doesNotMatch(runtimeFile(p, `${p.id}.js`).toString(), /\b(?:fallback|pines): '\.\//, p.id);
});

test('a second add keeps what is there, and a changed file needs --force', (t) => {
  const dir = project(t, { 'index.html': '' });
  cli(dir, 'add', 'wax-seal');
  assert.match(cli(dir, 'add', 'wax-seal').out, /0 added, 0 replaced, 6 already there/);
  const mine = path.join(dir, 'valyrian/wax-seal/wax-seal.js');
  writeFileSync(mine, 'my own change');
  const stopped = cli(dir, 'add', 'wax-seal', 'lantern');
  assert.equal(stopped.code, 1);
  assert.match(stopped.err, /valyrian\/wax-seal\/wax-seal\.js/);
  assert.equal(readFileSync(mine, 'utf8'), 'my own change');
  assert.ok(!has(dir, 'valyrian/lantern'), 'a conflict writes nothing at all');
  assert.equal(cli(dir, 'add', 'wax-seal', '--force').code, 0);
  assert.notEqual(readFileSync(mine, 'utf8'), 'my own change');
});
test('line endings changed by git are not a conflict', (t) => {
  const dir = project(t, { 'index.html': '' });
  cli(dir, 'add', 'wax-seal');
  const file = path.join(dir, 'valyrian/wax-seal/ebgaramond-OFL.txt');
  writeFileSync(file, readFileSync(file, 'utf8').replace(/\r?\n/g, '\r\n'));
  assert.equal(cli(dir, 'add', 'wax-seal').code, 0);
});
test('--dry-run writes nothing', (t) => {
  const dir = project(t, { 'index.html': '' });
  const r = cli(dir, 'add', 'wax-seal', '--dry-run');
  assert.match(r.out, /add +valyrian\/wax-seal\/wax-seal\.js[\s\S]*nothing was written/);
  assert.deepEqual(readdirSync(dir), ['index.html']);
});

test('--to cannot leave the project', (t) => {
  const outer = project(t, { 'app/index.html': '' });
  const dir = path.join(outer, 'app');
  for (const to of ['..', '../elsewhere', 'a/../../elsewhere', outer, path.parse(outer).root]) {
    const r = cli(dir, 'add', 'wax-seal', '--to', to, '--force');
    assert.equal(r.code, 1, to);
    assert.match(r.err, /outside the project/);
  }
  assert.deepEqual(readdirSync(outer), ['app']);
});
test('a folder link that leads outside is refused, even with --force', (t) => {
  const outer = project(t, { 'app/index.html': '', 'other/keep': '' });
  const dir = path.join(outer, 'app');
  if (!link(t, path.join(outer, 'other'), path.join(dir, 'valyrian'), 'junction')) return;
  const r = cli(dir, 'add', 'wax-seal', '--force');
  assert.equal(r.code, 1);
  assert.match(r.err, /is a link to/);
  assert.deepEqual(readdirSync(path.join(outer, 'other')), ['keep']);
});
test('a file link is never written through', (t) => {
  const outer = project(t, { 'app/index.html': '', 'app/valyrian/wax-seal/keep': '', secret: 'untouched' });
  const dir = path.join(outer, 'app');
  if (!link(t, path.join(outer, 'secret'), path.join(dir, 'valyrian/wax-seal/wax-seal.js'), 'file')) return;
  assert.equal(cli(dir, 'add', 'wax-seal', '--force').code, 1);
  assert.equal(text(outer, 'secret'), 'untouched');
  if (!link(t, path.join(outer, 'nowhere'), path.join(dir, 'gone'), 'junction')) return;
  assert.throws(() => safeTarget(dir, 'gone/file'), /broken link/);
});
test('a link that stays inside the project is fine', (t) => {
  const dir = project(t, { 'index.html': '', 'real/keep': '' });
  if (!link(t, path.join(dir, 'real'), path.join(dir, 'valyrian'), 'junction')) return;
  assert.equal(cli(dir, 'add', 'wax-seal').code, 0);
  assert.ok(has(dir, 'real/wax-seal/wax-seal.js'));
});
test('a file where a folder should be is an error, not a crash', (t) => {
  const dir = project(t, { 'index.html': '', valyrian: 'a file' });
  const r = cli(dir, 'add', 'wax-seal', '--force');
  assert.equal(r.code, 1);
  assert.match(r.err, /is a file/);
});
test('inside and outside hold for Windows paths too', () => {
  const w = path.win32;
  assert.ok(isInside('C:\\site', 'C:\\site\\public\\a', w));
  assert.ok(isInside('C:\\site', 'c:\\SITE\\a', w));
  assert.ok(isInside('C:\\site', 'C:\\site\\..name', w));
  for (const p of ['C:\\', 'C:\\site', 'C:\\site-2\\a', 'D:\\site\\a', '\\\\server\\share\\a', w.resolve('C:\\site', '..\\a')]) assert.ok(!isInside('C:\\site', p, w), p);
});
test('the project is found from a folder inside it', (t) => {
  const dir = project(t, pkg({ vue: '3' }, { 'src/deep/keep': '' }));
  assert.equal(findRoot(path.join(dir, 'src/deep')), path.resolve(dir));
});

test('templates and patterns bring their fonts and licences', (t) => {
  const dir = project(t, pkg(FRAMEWORKS.react[0]));
  const ids = [...all('template'), ...all('pattern')].map((i) => i.id);
  assert.equal(cli(dir, 'add', ...ids).code, 0);
  for (const id of ids) {
    const at = `public/valyrian/pages/${id}`;
    const html = text(dir, `${at}/index.html`);
    assert.doesNotMatch(html, /design-library/, id);
    for (const [, font] of html.matchAll(/url\(["']?(fonts\/[\w-]+\.woff2)/g)) assert.ok(has(dir, `${at}/${font}`), `${id} ${font}`);
  }
  assert.equal(cli(dir, 'doctor').code, 0);
});
test('a theme comes as a stylesheet with its fonts, and prints in four formats', (t) => {
  const dir = project(t, { 'index.html': '' });
  cli(dir, 'add', 'tide-table');
  const css = text(dir, 'valyrian/themes/tide-table.css');
  for (const [, font] of css.matchAll(/url\("(fonts\/[^"]+)"/g)) assert.ok(has(dir, `valyrian/themes/${font}`), font);
  assert.ok(readdirSync(path.join(dir, 'valyrian/themes/fonts')).some((f) => f.endsWith('-OFL.txt')));
  const shipped = readFileSync(`${ROOT}plugins/valyrian-design/skills/design-library/assets/themes.css`, 'utf8');
  for (const { theme } of all('theme')) {
    for (const format of FORMATS) assert.ok(renderTheme(theme, format).length > 100);
    for (const line of renderTheme(theme).split('\n').filter((l) => /^\s+--(?!space)[\w-]+:/.test(l))) assert.ok(shipped.includes(line.trim()), `${theme.name}: ${line}`);
    assert.ok(themeFonts(theme).files.length, theme.name);
    JSON.parse(renderTheme(theme, 'figma-tokens'));
  }
  assert.match(cli(dir, 'theme', 'tide-table', '--format', 'tailwind4').out, /@theme inline \{\n {2}--color-surface: var\(--surface\);/);
  assert.doesNotMatch(renderTheme(all('theme')[0].theme, 'tailwind4'), /--([\w-]+): var\(--\1\)/, 'no variable refers to itself');
  assert.equal(cli(dir, 'theme', 'tide-table', '--format', 'scss').code, 1);
});

test('doctor reports what is missing and what is in the wrong place', (t) => {
  const dir = project(t, { 'index.html': '' });
  cli(dir, 'add', 'wax-seal');
  writeFileSync(path.join(dir, 'valyrian/wax-seal/wax-seal.js'), "import x from '../_shared/three.module.min.js';\nimport y from './gone.js';\n");
  const r = cli(dir, 'doctor');
  assert.equal(r.code, 1);
  assert.match(r.out, /PROBLEM .*gone\.js/);
  assert.match(r.out, /note .*differs/);
  const moved = project(t, pkg(FRAMEWORKS.react[0]));
  mkdirSync(path.join(moved, 'valyrian'));
  assert.match(cli(moved, 'doctor').out, /serves public\//);
});

test('list, search, info and prompt', (t) => {
  const dir = project(t);
  assert.ok(JSON.parse(cli(dir, 'list', '--category', 'button', '--json').out).every((i) => i.category === 'Button'));
  assert.ok(JSON.parse(cli(dir, 'list', '--category', 'themes', '--json').out).every((i) => i.kind === 'theme'));
  assert.equal(searchItems(items, 'wax seal')[0].id, 'wax-seal');
  assert.match(cli(dir, 'info', 'wax-seal').out, /files: .*wax-seal\.js/);
  assert.ok(cli(dir, 'prompt', 'wax-seal').out.length > 600);
  for (const args of [['info', 'nope'], ['add'], ['add', '../../package.json'], ['add', '__proto__'], ['prompt', 'tide-table'], ['list', '--category', 'x'], ['frob'], ['list', '--nope']]) assert.equal(cli(dir, ...args).code, 1, args.join(' '));
});
test('suggestions come with reasons from the metadata', () => {
  const r = suggest(items, { trade: 'restaurant', task: 'a booking form and a loading spinner' });
  assert.equal(r.templates[0].id, 'restaurant');
  assert.ok(r.pieces.length && r.pieces.every((p) => p.reasons.length));
  assert.ok(r.pieces.some((p) => p.category === 'Loader' || p.category === 'Input'));
  assert.deepEqual(suggest(items, { trade: 'zzzz', task: 'qqqq' }).pieces, []);
});
test('the command runs as a program', () => {
  const r = run(fileURLToPath(new URL('../packages/cli/bin.mjs', import.meta.url)), ['list', '--category', 'Loader']);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /espresso-pour/);
});

test("a piece's job is used when it has one, and missed quietly when not", (t) => {
  const some = new Map([['piece/a', { id: 'a', kind: 'piece', category: 'Card', title: 'A', what: '', tags: [], job: 'Line chart' }], ['piece/b', { id: 'b', kind: 'piece', category: 'Card', title: 'B', what: '', tags: [] }]]);
  assert.deepEqual(searchItems(some, 'line chart').map((i) => i.id), ['a']);
  assert.match(suggest(some, { trade: 'zz', task: 'a line chart' }).pieces[0].reasons.join(), /job/);
  assert.equal(cli(project(t), 'list', '--category', 'button').code, 0);
});
test("a source that starts with 'use client' ends with exactly one, and only for Next", (t) => {
  const own = project(t, { 'lantern.tsx': `'use client';\n${readFileSync(items.get('piece/lantern').tsx, 'utf8').replace(/^'use client';\r?\n/, '')}` });
  const piece = { ...items.get('piece/lantern'), tsx: path.join(own, 'lantern.tsx') };
  for (const [framework, wanted] of [['next', 1], ['react', 0]]) {
    const out = wrapper(piece, { framework, base: '/valyrian', flavour: 'react-ts' });
    for (const [file, code] of Object.entries(out)) assert.equal(code.match(/^'use client';$/gm)?.length ?? 0, wanted, `${framework} ${file}`);
  }
});
test('the shadcn registry is up to date and lists only files that survive as text', () => {
  assert.deepEqual(stale(), [], 'run node packages/cli/build-registry.mjs');
  const made = registry();
  const { items: listed } = JSON.parse(made.get('registry.json'));
  assert.ok(listed.some((i) => i.name === 'wax-seal'));
  for (const item of listed) {
    for (const f of item.files) {
      assert.ok(made.has(f.path) || existsSync(ROOT + f.path), f.path);
      assert.match(f.path, /\.(js|tsx|txt)$/, `${item.name}: ${f.path}`);
      assert.match(f.target, /^(~\/public\/valyrian\/|@components\/valyrian\/)[\w./-]+$/);
    }
  }
});
