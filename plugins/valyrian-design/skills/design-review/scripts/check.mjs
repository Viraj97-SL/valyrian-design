#!/usr/bin/env node
// Static design check. No dependencies, no network, read-only.
// Usage: node check.mjs <file-or-folder> [more] [--json]
// Exit code 1 if any error is found or there was nothing to check, 2 if it was called wrongly. Suppress a finding with a comment on the same
// line or the line above: valyrian-ignore <rule-id>
import { readFileSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { extname, join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const EXT = new Set(['.html', '.htm', '.css', '.scss', '.jsx', '.tsx', '.vue', '.svelte', '.astro']);
// Read only to see whether a script handles reduced motion, pausing or focus. Never reported on.
const SCRIPT = new Set(['.js', '.mjs', '.ts']);
const SKIP = new Set(['node_modules', '.git', 'dist', 'build', '.next', 'out', 'coverage', 'vendor', '.nuxt', '.output', '.svelte-kit', '.astro', '.vercel', '.turbo']);
const CLICHE_COPY = /\b(supercharge|seamless(?:ly)?|unlock the|revolutioni[sz]e|game[- ]chang(?:er|ing)|next[- ]level|elevate your|unleash)\b/gi;

export function walk(path, exts = EXT) {
  if (statSync(path).isFile()) return exts.has(extname(path)) || (exts === EXT && /DESIGN\.md$/.test(path)) ? [path] : [];
  return readdirSync(path, { withFileTypes: true }).flatMap((e) => {
    if (e.isSymbolicLink() || (e.isDirectory() && SKIP.has(e.name))) return [];
    return e.isDirectory() || e.isFile() ? walk(join(path, e.name), exts) : [];
  });
}

// --- colour ---
export function hexToRgb(hex) {
  let h = hex.replace('#', '');
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  return /^[0-9a-f]{6}$/i.test(h) ? [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) : null;
}
const luminance = (rgb) => {
  const [r, g, b] = rgb.map((v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export function contrast(a, b) {
  const [x, y] = [hexToRgb(a), hexToRgb(b)];
  if (!x || !y) return null;
  const [hi, lo] = [luminance(x), luminance(y)].sort((p, q) => q - p);
  return (hi + 0.05) / (lo + 0.05);
}

// Reads the `colors:` block of a DESIGN.md front matter into { 'group.name': value }.
// Pass an object as `at` to also get the offset of each key.
export function readColors(text, at = {}) {
  const front = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---/.exec(text)?.[1];
  if (!front) return {};
  const colors = {};
  let inside = false;
  let group = null;
  let next = text.indexOf(front);
  for (const raw of front.split('\n')) {
    const line = raw.trimEnd();
    const start = next;
    next += raw.length + 1;
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const indent = line.length - line.trimStart().length;
    if (indent === 0) { inside = /^colors:\s*(?:#.*)?$/.test(line); group = null; continue; }
    if (!inside) continue;
    const m = /^\s+["']?([\w-]+)["']?:\s*(.*?)\s*$/.exec(line);
    if (!m) continue;
    const value = m[2].replace(/(?:^|\s+)#(?:\s.*)?$/, '').trim().replace(/^["']|["']$/g, '');
    if (!value) { group = { name: m[1], indent }; continue; }
    if (group && indent <= group.indent) group = null;
    const name = group ? `${group.name}.${m[1]}` : m[1];
    colors[name] = value;
    at[name] = start + indent;
  }
  return colors;
}

function checkTokens(text, add) {
  const offsets = {};
  const colors = readColors(text, offsets);
  for (const [name, value] of Object.entries(colors)) {
    const parts = name.split('.');
    const leaf = parts.pop();
    if (!leaf.startsWith('on-')) continue;
    const base = [...parts, leaf.slice(3)].join('.');
    if (!colors[base]) continue;
    const ratio = contrast(value, colors[base]);
    const at = offsets[name];
    if (ratio === null) add('info', 'color.text-contrast', at, `${name} on ${base} is not hex, so contrast was not checked`);
    else if (ratio < 4.5) add('error', 'color.text-contrast', at, `${name} on ${base} is ${(Math.floor(ratio * 100) / 100).toFixed(2)}:1, needs 4.5:1 (3:1 only for large text)`);
  }
}

const each = (re, text, fn) => { for (const m of text.matchAll(re)) fn(m); };
// Blank out comments but keep offsets, so line numbers stay right. The lookbehind keeps accept="image/*".
const blank = (c) => c.replace(/[^\n]/g, ' ');
const stripComments = (t, css) => t.replace(css ? /\/\*[\s\S]*?\*\//g : /(?<![\w*])\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g, blank).replace(/^[ \t]*\/\/.*$/gm, blank);
const isCss = (file) => ['.css', '.scss'].includes(extname(file));
// A JSX or Svelte {expression}, up to four braces deep, and a whole opening tag that may contain some.
const BRACES = [1, 2, 3].reduce((inner) => `\\{(?:[^{}]|${inner})*\\}`, '\\{[^{}]*\\}');
const tags = (names) => new RegExp(`<(?:${names})(?=[\\s/>])(?:[^>"'{]|"[^"]*"|'[^']*'|${BRACES})*>`, 'g');
const IMG = tags('img');
const FIELD = tags('input|textarea|select');
// Matches name=, :name=, v-bind:name= and the Svelte or Astro shorthand {name}.
const has = (tag, name) => new RegExp(`(?:\\s|\\s:|\\sv-bind:|\\s\\{)${name}(?=[\\s=/>}])`).test(tag);
const spreads = (tag) => /\s\{\s*\.\.\.|\sv-bind\s*=/.test(tag);

function checkSource(file, raw, add) {
  const markup = !isCss(file);
  const html = /\.html?$/.test(file);
  const text = stripComments(raw, !markup);

  each(/transition(?:-property|Property)?\s*:\s*["'`]?all\b|(?<![\w-])transition-all(?![\w-])/g, text, (m) => add('warning', 'motion.no-transition-all', m.index, 'transition: all animates everything; list the properties'));
  each(/clamp\(\s*([\d.]+)(px|rem|em)\s*,[^;{}]*?,\s*([\d.]+)(px|rem|em)\s*\)/g, text, (m) => {
    const before = text.slice(Math.max(0, m.index - 60), m.index);
    if (m[2] === m[4] && /(?:(?:font-size|fontSize|font|--[\w-]*(?:text|type|font|step|display|size)[\w-]*)\s*:[^;{}]*|(?<![\w-])text-\[(?:length:)?)$/.test(before) && m[3] / m[1] > 2.5) {
      add('warning', 'type.fluid-range', m.index, `clamp() grows ${(m[3] / m[1]).toFixed(1)} times; above 2.5 can fail 200% zoom, so test it`);
    }
  });
  each(/(?:user-scalable\s*=\s*(?:no|0)\b|maximum-scale\s*=\s*1(?:\.0)?(?![\d.])|userScalable\s*:\s*(?:false|["']no["'])|maximumScale\s*:\s*1(?:\.0)?(?![\d.]))/g, text, (m) => add('error', 'input.zoom', m.index, 'this viewport setting blocks zoom'));
  each(/(?:-webkit-)?background-clip\s*:\s*text|[bB]ackgroundClip\s*:\s*["']text|(?<![\w-])bg-clip-text(?![\w-])/g, text, (m) => add('hint', 'cliche.gradient-text', m.index, 'gradient text is a common generated look; keep it only with a reason in the brief'));
  each(/(?<![\w-])(?:from|via|to)-(?:indigo|violet|purple)-\d{2,3}/g, text, (m) => add('hint', 'cliche.default-purple', m.index, 'stock purple gradient; choose colour from the subject'));
  if (!markup) return;

  each(html ? /<marquee(?=[\s>])/gi : /<marquee(?=[\s>])/g, text, (m) => add('error', 'motion.pause', m.index, '<marquee> is obsolete and cannot be paused'));
  each(IMG, text, (m) => {
    if (spreads(m[0])) return;
    if (!has(m[0], 'alt')) add('error', 'media.alt', m.index, 'image has no alt attribute (use alt="" if decorative)');
    const sized = /(?<![\w-])(?:aspect-|size-\d|h-(?:\d|\[|full|screen))|aspectRatio/.test(m[0]);
    if (!sized && !(has(m[0], 'width') && has(m[0], 'height'))) add('info', 'media.dimensions', m.index, 'no width and height; confirm CSS reserves the space');
  });
  const labelled = new Set([...text.matchAll(/\s(?:for|htmlFor)\s*=\s*(?:\{?["'`]([^"'`]+)["'`]|([^\s"'`{>]+))/g)].map((m) => m[1] ?? m[2]));
  each(FIELD, text, (m) => {
    const tag = m[0];
    if (/\stype\s*=\s*\{?["']?(?:hidden|submit|button|reset|image)\b/.test(tag) || spreads(tag)) return;
    // Not displayed at all, like a file input opened from a button. "hidden md:block" is displayed.
    if (/(?<![\w:-])hidden(?![\w:-])/.test(tag) && !/:(?:block|flex|inline|grid)/.test(tag)) return;
    const [, quoted, bare] = /\sid\s*=\s*(?:\{?["'`]([^"'`]+)["'`]|([^\s"'`{>]+))/.exec(tag) ?? [];
    const id = quoted ?? bare;
    const before = text.slice(0, m.index);
    const wrapped = /<label(?=[\s>])(?![\s\S]*<\/label)/i.test(before);
    const dynamicId = /\s:?id\s*=\s*(?:\{(?!["'`])|"\{)|\s(?::|v-bind:)id=|\s\{id\}/.test(tag);
    if (wrapped || (id && labelled.has(id)) || dynamicId || /aria-label(?:ledby)?\s*=/.test(tag)) return;
    add('error', 'input.labels', m.index, /placeholder/.test(tag) ? 'a placeholder is not a label' : 'field has no label in this file');
  });
  // Outside plain HTML, a capital <Html> is some library's component.
  const root = (html ? /<html(?=[\s>])[^>]*>/i : /<html(?=[\s>])[^>]*>/).exec(text);
  if (root) {
    if (!has(root[0].toLowerCase(), 'lang') && !spreads(root[0])) add('error', 'content.lang', root.index, '<html> needs a lang attribute');
    if (html && !/name\s*=\s*["']?viewport\b/i.test(text)) add('error', 'layout.reflow', 0, 'no viewport meta tag, so phones will show the desktop layout');
  }
  const copy = text.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, blank);
  each(CLICHE_COPY, copy, (m) => add('hint', 'cliche.copy', m.index, `"${m[0]}" could describe any product; say what this one does`));
}

export function check(paths) {
  const roots = paths.map((p) => resolve(p));
  const files = [...new Set(roots.flatMap((p) => walk(p)))];
  const findings = [];
  const sources = [];
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    const lines = text.split('\n');
    const add = (level, rule, index, message) => {
      const line = text.slice(0, index).split('\n').length;
      const near = `${lines[line - 2] ?? ''}\n${lines[line - 1] ?? ''}`;
      if (new RegExp(`valyrian-ignore[^\\n]*\\b${rule.replace(/[.]/g, '\\.')}(?![\\w-])`).test(near)) return false;
      findings.push({ level, rule, file: relative(process.cwd(), file) || file, line, message });
      return true;
    };
    if (/DESIGN\.md$/.test(file)) checkTokens(text, add);
    else { sources.push({ text: stripComments(text, isCss(file)), add }); checkSource(file, text, add); }
  }
  // Project-wide questions: one good file answers for all of them.
  const scripts = [...new Set(roots.flatMap((p) => walk(p, SCRIPT)))].map((p) => stripComments(readFileSync(p, 'utf8')));
  const all = [...sources.map((s) => s.text), ...scripts].join('\n');
  // Focus is handled if a focus rule draws something, or if only mouse focus loses its outline.
  const draws = (re, wanted) => [...all.matchAll(re)].some((m) => wanted.test(m[1].replace(/outline[\w-]*\s*:\s*["']?(?:none|0(?:px)?|transparent)(?![\w.])/g, '')));
  const focusReplaced = /:not\(:focus-visible\)/.test(all)
    || draws(/:focus-visible[^{};]*\{([^{}]*)/g, /[:@]/)
    || draws(/:focus(?:-within)?(?![\w-])[^{};]*\{([^{}]*)/g, /outline|shadow|border|background|@apply|@include/i)
    || /focus(?:-visible|-within)?:!?(?:ring|outline|border|shadow|bg|underline)(?!-(?:none|0|hidden|transparent)(?![\w-]))/.test(all);
  const reduced = /prefers-reduced-motion|motion-(?:safe|reduce):|useReducedMotion|reducedMotion/.test(all);
  const pausable = /animation-play-state|animationPlayState|\.pause\(\)/.test(all) && /<button/i.test(all);
  let motionReported = false;
  for (const { text, add } of sources) {
    if (!focusReplaced) each(/outline\s*:\s*["']?(?:none|0(?:px)?)(?![\w.])|(?<![\w-])outline-(?:none|hidden)(?![\w-])/g, text, (m) => add('error', 'input.focus-visible', m.index, 'focus outline removed and no :focus-visible style found'));
    each(/(?:animation(?:-iteration-count|IterationCount)?|--animate-[\w-]+)\s*:[^;{}]*(?<![\w-])infinite(?![\w-])|animate-\[[^\]\s]*_infinite(?![a-zA-Z-])/g, text, (m) => {
      if (!pausable) add('warning', 'motion.pause', m.index, 'endless animation with no pause control found; needed if it runs beside other content');
    });
    const at = text.search(/@keyframes\b|animation\s*:[^;{}]*?\b[\d.]*\d+m?s\b|animation-timeline\s*:/);
    if (!reduced && !motionReported && at >= 0) motionReported = add('error', 'motion.reduced', at, 'animation found but nothing handles prefers-reduced-motion');
  }
  const order = { error: 0, warning: 1, hint: 2, info: 3 };
  findings.sort((a, b) => order[a.level] - order[b.level] || a.file.localeCompare(b.file) || a.line - b.line);
  return { files: files.length, findings };
}

// realpath: a skill folder is often a symlink, and import.meta.url is always the real path.
if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const args = process.argv.slice(2);
  const paths = args.filter((a) => !a.startsWith('--'));
  if (!paths.length) { console.error('Usage: node check.mjs <file-or-folder> [--json]'); process.exit(2); }
  let result;
  try { result = check(paths); } catch (e) { console.error(`Cannot read: ${e.message}`); process.exit(2); }
  const errors = result.findings.filter((f) => f.level === 'error').length;
  if (args.includes('--json')) console.log(JSON.stringify(result, null, 2));
  else {
    for (const f of result.findings) console.log(`${f.level.padEnd(7)} ${f.file}:${f.line}  ${f.rule}  ${f.message}`);
    console.log(`\n${result.files} files, ${errors} errors, ${result.findings.length - errors} other findings.`);
    if (!result.files) console.log('Nothing to check: no HTML, CSS, component or DESIGN.md files found.');
    else console.log('This reads source only. Run capture.mjs to check the rendered page.');
  }
  process.exitCode = errors || !result.files ? 1 : 0;
}
