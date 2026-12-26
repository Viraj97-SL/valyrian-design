import assert from 'node:assert/strict';
import { readFileSync, readdirSync, symlinkSync } from 'node:fs';
import { basename, join } from 'node:path';
import { test } from 'node:test';
import { FIXTURES, SKILLS, project, run } from './helpers.mjs';
import { check, contrast, hexToRgb, readColors, walk } from '../plugins/valyrian-design/skills/design-review/scripts/check.mjs';

const SCRIPT = join(SKILLS, 'design-review/scripts/check.mjs');
const RULES = join(FIXTURES, 'rules');
const ids = (result) => result.findings.map((f) => f.rule);
const scan = (t, files) => check([project(t, files)]);

const LEVELS = {
  'color.text-contrast': 'error', 'content.lang': 'error', 'input.focus-visible': 'error', 'input.labels': 'error', 'input.zoom': 'error',
  'layout.reflow': 'error', 'media.alt': 'error', 'motion.reduced': 'error', 'motion.no-transition-all': 'warning', 'motion.pause': 'warning',
  'type.fluid-range': 'warning', 'cliche.copy': 'hint', 'cliche.default-purple': 'hint', 'cliche.gradient-text': 'hint', 'media.dimensions': 'info',
};

for (const rule of readdirSync(RULES)) {
  const sample = (kind) => join(RULES, rule, readdirSync(join(RULES, rule)).find((n) => n.startsWith(kind)));
  test(`${rule}: failing sample is reported`, () => {
    const found = check([sample('fail')]).findings.find((f) => f.rule === rule);
    assert.ok(found, 'not reported');
    assert.equal(found.level, LEVELS[rule]);
    assert.ok(found.line >= 1);
  });
  test(`${rule}: passing sample is not`, () => {
    const result = check([sample('pass')]);
    assert.equal(result.files, 1);
    assert.ok(!ids(result).includes(rule), JSON.stringify(result.findings));
  });
}

test('every rule in the checker has samples', () => {
  const emitted = new Set([...readFileSync(SCRIPT, 'utf8').matchAll(/add\('\w+', '([\w.-]+)'/g)].map((m) => m[1]));
  assert.deepEqual([...emitted].sort(), readdirSync(RULES).sort());
  assert.deepEqual([...emitted].sort(), Object.keys(LEVELS).sort());
});

test('contrast matches known WCAG values', () => {
  const near = (a, b, want) => assert.ok(Math.abs(contrast(a, b) - want) < 0.01, `${a} on ${b}: ${contrast(a, b)}`);
  near('#000000', '#ffffff', 21);
  near('#fff', '#ffffff', 1);
  near('#767676', '#ffffff', 4.54);
  near('#777777', '#ffffff', 4.48);
  near('#ff0000', '#ffffff', 4.0);
  near('#0000ff', '#ffffff', 8.59);
  near('#ffffff', '#767676', 4.54);
  assert.equal(contrast('oklch(50% 0 0)', '#fff'), null);
});

test('hexToRgb', () => {
  assert.deepEqual(hexToRgb('#0f8'), [0, 255, 136]);
  assert.deepEqual(hexToRgb('102030'), [16, 32, 48]);
  assert.equal(hexToRgb('#12345'), null);
  assert.equal(hexToRgb('red'), null);
});

const GROUPED = `---
colors: # roles
  light: # day
    surface: "#ffffff"
    on-surface: "#111111" # ink
  dark:
    surface: '#111111'
    on-surface: '#444444'
  accent: #14532d
typography:
  body: x
---
colors:
  not-a-token: "#000000"
`;

test('readColors handles groups, quotes, comments and CRLF', () => {
  const want = { 'light.surface': '#ffffff', 'light.on-surface': '#111111', 'dark.surface': '#111111', 'dark.on-surface': '#444444', accent: '#14532d' };
  assert.deepEqual(readColors(GROUPED), want);
  assert.deepEqual(readColors(GROUPED.replaceAll('\n', '\r\n')), want);
  assert.deepEqual(readColors(`\uFEFF${GROUPED}`), want);
  assert.deepEqual(readColors('# No front matter'), {});
});

test('light and dark tokens are compared within their own group, at the right line', (t) => {
  for (const text of [GROUPED, GROUPED.replaceAll('\n', '\r\n')]) {
    const { findings } = scan(t, { 'DESIGN.md': text });
    assert.equal(findings.length, 1);
    assert.match(findings[0].message, /^dark\.on-surface on dark\.surface is 1\.\d\d:1/);
    assert.equal(findings[0].line, 8);
  }
});

test('non-hex tokens are reported as unchecked, not as passing', (t) => {
  const { findings } = scan(t, { 'DESIGN.md': '---\ncolors:\n  surface: oklch(98% 0 0)\n  on-surface: "#111111"\n---\n' });
  assert.deepEqual(findings.map((f) => f.level), ['info']);
});

test('suppression comments', async (t) => {
  const css = (comment, gap = '') => ({ 'a.css': `${comment}\n${gap}.a { transition: all 1s; }\n` });
  await t.test('line above', () => assert.deepEqual(ids(scan(t, css('/* valyrian-ignore motion.no-transition-all */'))), []));
  await t.test('same line', () => assert.deepEqual(ids(scan(t, { 'a.css': '.a { transition: all 1s; } /* valyrian-ignore motion.no-transition-all: demo */' })), []));
  await t.test('several rules', () => assert.deepEqual(ids(scan(t, css('/* valyrian-ignore motion.pause motion.no-transition-all */'))), []));
  await t.test('CRLF', () => assert.deepEqual(ids(scan(t, { 'a.css': '/* valyrian-ignore motion.no-transition-all */\r\n.a { transition: all 1s; }\r\n' })), []));
  await t.test('JSX comment', () => assert.deepEqual(ids(scan(t, { 'a.tsx': '<>\n{/* valyrian-ignore media.alt media.dimensions */}\n<img src="a.png" />\n</>' })), []));
  await t.test('YAML comment', () => assert.deepEqual(ids(scan(t, { 'DESIGN.md': '---\ncolors:\n  surface: "#fff"\n  on-surface: "#999" # valyrian-ignore color.text-contrast\n---\n' })), []));
  await t.test('another rule does not count', () => assert.deepEqual(ids(scan(t, css('/* valyrian-ignore motion.pause */'))), ['motion.no-transition-all']));
  await t.test('a longer id does not count', () => assert.deepEqual(ids(scan(t, css('/* valyrian-ignore motion.no-transition-all-ever */'))), ['motion.no-transition-all']));
  await t.test('two lines above does not count', () => assert.deepEqual(ids(scan(t, css('/* valyrian-ignore motion.no-transition-all */', '\n'))), ['motion.no-transition-all']));
  await t.test('suppressing motion in one file does not hide another', () => {
    const { findings } = scan(t, { 'a.css': '/* valyrian-ignore motion.reduced */\n.a { animation: x 1s; }', 'b.css': '.b { animation: y 1s; }' });
    assert.deepEqual(findings.map((f) => [f.rule, basename(f.file)]), [['motion.reduced', 'b.css']]);
  });
});

test('ordinary modern component code has no findings', () => {
  for (const name of readdirSync(join(FIXTURES, 'modern'))) assert.deepEqual(check([join(FIXTURES, 'modern', name)]).findings, [], name);
});

test('real problems are found in every kind of markup', (t) => {
  const cases = {
    'a.html': '<img src=a.png><input type=text placeholder=Name>',
    'a.jsx': 'export default () => <><img src={a} style={{ width: 10 }} /><input onChange={(e) => { if (e) { set({ a: 1 }); } }} placeholder="Name" /></>;',
    'a.vue': '<template><img :src="a" title="no alt"><input v-model="b" placeholder="Name"></template>',
    'a.svelte': '<img {src} title={alt}><input bind:value={b} placeholder="Name">',
    'a.astro': '---\nconst a = 1;\n---\n<img src={a} /><input placeholder="Name" />',
  };
  for (const [name, text] of Object.entries(cases)) {
    const found = ids(scan(t, { [name]: text }));
    assert.ok(found.includes('media.alt') && found.includes('input.labels'), `${name}: ${found}`);
  }
});

test('unquoted HTML attributes are understood', (t) => {
  assert.deepEqual(ids(scan(t, { 'a.html': '<label for=q>Search</label><input id=q type=search><input type=hidden name=t>' })), []);
});

test('accept="image/*" does not start a comment', (t) => {
  const found = scan(t, { 'a.tsx': '<label>File <input type="file" accept="image/*" /></label>\n<img src="a.png" />\n{/* end */}' });
  assert.deepEqual(found.findings.map((f) => [f.rule, f.line]), [['media.alt', 2], ['media.dimensions', 2]]);
});

test('commented-out code is ignored and line numbers survive comments and CRLF', (t) => {
  const { findings } = scan(t, { 'a.html': '<!--\r\n<img src="old.png">\r\n-->\r\n<p>\r\n<marquee>News</marquee>\r\n', 'b.scss': '// transition: all 1s;\n.b { color: red; }' });
  assert.deepEqual(findings.map((f) => [f.rule, f.line]), [['motion.pause', 5]]);
});

test('a responsive hidden field is still a field', (t) => {
  assert.deepEqual(ids(scan(t, { 'a.tsx': '<input className="hidden md:block" />' })), ['input.labels']);
});

test('viewport objects and Tailwind type are checked', (t) => {
  assert.deepEqual(ids(scan(t, { 'layout.tsx': 'export const viewport = { maximumScale: 1, userScalable: false };' })), ['input.zoom', 'input.zoom']);
  assert.deepEqual(ids(scan(t, { 'a.tsx': '<h1 className="text-[clamp(2rem,8vw,9rem)] p-[clamp(1rem,8vw,9rem)]">Tides</h1>' })), ['type.fluid-range']);
});

test('what counts as a focus style', (t) => {
  const reset = 'button { outline: 0; }\n';
  const bad = [':focus-visible { outline: none; }', ':focus-visible { outline: 0 }', ':focus { color: red; }', ''];
  const good = [':focus-visible { outline: 2px solid; }', 'button:focus { outline: none; box-shadow: 0 0 0 3px red; }', ':focus:not(:focus-visible) { outline: none; }', 'button { &:focus-visible { @apply ring-2; } }'];
  for (const css of bad) assert.ok(ids(scan(t, { 'a.css': reset + css })).includes('input.focus-visible'), css);
  for (const css of good) assert.deepEqual(ids(scan(t, { 'a.css': reset + css })), [], css);
  assert.deepEqual(ids(scan(t, { 'a.css': 'button { outline: 0.2rem solid; }' })), []);
  assert.ok(ids(scan(t, { 'a.tsx': '<button className="focus-visible:outline-none focus-visible:ring-0">Go</button>' })).includes('input.focus-visible'));
  assert.deepEqual(ids(scan(t, { 'a.tsx': '<button className="focus:outline-none focus:ring-2">Go</button>' })), []);
});

test('project-wide answers may come from another file, including a plain script', (t) => {
  const css = '@keyframes a { to { left: 0; } }\n.t { animation: a 9s infinite; }';
  assert.deepEqual(ids(scan(t, { 'a.css': css })), ['motion.reduced', 'motion.pause']);
  const files = { 'a.css': css, 'a.html': '<button>Pause</button>', 'main.js': 'if (matchMedia("(prefers-reduced-motion: reduce)").matches) el.style.animationPlayState = "paused";' };
  const result = scan(t, files);
  assert.deepEqual(ids(result), []);
  assert.equal(result.files, 2);
});

test('Tailwind endless animations need a pause control too', (t) => {
  assert.deepEqual(ids(scan(t, { 'a.tsx': '<div className="motion-safe:animate-[slide_20s_linear_infinite]" />' })), ['motion.pause']);
});

test('walk skips dependencies, build output, other files and symlinks', (t) => {
  const outside = project(t, { 'x.css': '' });
  const dir = project(t, { 'a.css': '', 'sub/b.html': '', 'node_modules/c.css': '', '.next/d.css': '', 'dist/e.css': '', 'notes.md': '', 'DESIGN.md': '', 'main.js': '' });
  symlinkSync(outside, join(dir, 'linked'));
  symlinkSync(join(outside, 'x.css'), join(dir, 'linked.css'));
  symlinkSync(join(dir, 'gone'), join(dir, 'broken.css'));
  assert.deepEqual(walk(dir).map((f) => f.slice(dir.length + 1)).sort(), ['DESIGN.md', 'a.css', 'sub/b.html']);
});

test('a file named twice is checked once', (t) => {
  const dir = project(t, { 'a.css': '.a { transition: all 1s; }' });
  assert.equal(check([dir, `${dir}/./a.css`]).findings.length, 1);
});

test('command line: exit codes and output', (t) => {
  const dir = project(t, { 'good.css': '.a { color: red; }', 'warn.css': '.a { transition: all 1s; }', 'bad.html': '<marquee>x</marquee>', 'empty/notes.txt': '' });
  const code = (...args) => run(SCRIPT, args).status;
  assert.equal(code(join(dir, 'good.css')), 0);
  assert.equal(code(join(dir, 'warn.css')), 0);
  assert.equal(code(join(dir, 'bad.html')), 1);
  assert.equal(code(join(dir, 'empty')), 1);
  assert.equal(code(), 2);
  assert.equal(code(join(dir, 'missing')), 2);
  const json = JSON.parse(run(SCRIPT, [dir, '--json']).stdout);
  assert.equal(json.files, 3);
  assert.deepEqual(json.findings.map((f) => f.level), ['error', 'warning']);
});

test('the script still runs when its skill folder is a symlink', (t) => {
  const dir = project(t, { 'bad.html': '<marquee>x</marquee>' });
  symlinkSync(join(SKILLS, 'design-review'), join(dir, 'skill'));
  assert.equal(run(join(dir, 'skill/scripts/check.mjs'), [join(dir, 'bad.html')]).status, 1);
});
