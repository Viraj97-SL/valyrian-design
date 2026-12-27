// Charts as installable items: which files one chart needs, and nothing it does not.
// Pure functions over the design-charts folder. Paths are relative to its assets/ and use "/".
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const { posix } = path;
export const CHARTS = (skills) => `${skills}design-charts/assets/`;
const WORLDS = '_themes/worlds.css';
// The demo page, the picture, the typed original (add writes its own component) and tests stay behind.
const LEFT_BEHIND = /^(index\.html|still\.webp)$|\.tsx$|\.test\./;

/** Every relative path a script or stylesheet asks for: imports, new URL() and url(). */
export function references(file, text) {
  const found = [];
  if (file.endsWith('.js')) {
    for (const m of text.matchAll(/(?:\bfrom|\bimport)\s*\(?\s*["'](\.{1,2}\/[^"'`$]+)["']|\bnew URL\(\s*["'](\.{1,2}\/[^"'`$]+|[\w-]+\.(?:woff2|webp|css|js))["']\s*,\s*import\.meta\.url/g)) found.push(m[1] ?? m[2]);
    // The hand-drawn charts name their fonts through a helper: font('name.woff2').
    for (const m of text.matchAll(/\bfont\(\s*'([\w-]+\.woff2)'\s*\)/g)) found.push(m[1]);
  } else if (file.endsWith('.css')) {
    for (const m of text.matchAll(/url\(\s*["']?(?!data:|#)([^"')]+)["']?\s*\)/g)) found.push(m[1]);
  }
  return found;
}

/** Splits a stylesheet into its top-level rules: [prelude, body]. */
function rules(css) {
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const out = [];
  let depth = 0, start = 0, open = 0;
  for (let i = 0; i < bare.length; i++) {
    if (bare[i] === '{') { if (!depth++) open = i; }
    else if (bare[i] === '}' && !--depth) {
      out.push([bare.slice(start, open).trim(), bare.slice(open + 1, i)]);
      start = i + 1;
    }
  }
  return out;
}

const worldOf = (selector) => [...selector.matchAll(/\.vc--([a-z]+)/g)].map((m) => m[1]).filter((w) => w !== 'framed');

/**
 * worlds.css cut down to the given worlds: their rules, the shared rules and their fonts.
 * The first line records which worlds are in it, so a later add can widen it.
 */
export function trimWorlds(css, worlds, themeFonts) {
  const want = new Set(worlds);
  const families = new Set(worlds.flatMap((w) => themeFonts[w] ?? []));
  const keep = ([prelude, body]) => {
    if (prelude.startsWith('@font-face')) return null;
    if (prelude.startsWith('@')) {
      const inner = rules(body).map(keep).filter(Boolean);
      return inner.length ? `${prelude} {\n${inner.join('\n')}\n}` : null;
    }
    const selectors = prelude.split(',').map((s) => s.trim()).filter((s) => worldOf(s).every((w) => want.has(w)));
    if (!selectors.length) return null;
    for (const m of body.matchAll(/'(VC [\w ]+)'/g)) families.add(m[1]);
    return `${selectors.join(', ')} {${body}}`;
  };
  const all = rules(css);
  const kept = all.map(keep).filter(Boolean);
  const faces = all.filter(([p, body]) => p.startsWith('@font-face') && families.has(/font-family:\s*'([^']+)'/.exec(body)?.[1])).map(([p, body]) => `${p} {${body}}`);
  return `/* worlds: ${[...want].sort().join(', ')} */\n${[...faces, ...kept].join('\n')}\n`;
}

/** Which worlds a trimmed stylesheet holds, or null when it is not one of ours. */
export const worldsIn = (css) => /^\/\* worlds: ([a-z, ]+) \*\//.exec(css)?.[1].split(', ') ?? null;

/** { world: [font family, ...] } read from themes.js. */
export function themeFonts(source) {
  const out = {};
  for (const m of source.matchAll(/^ {2}(\w+): \{\s*\n\s*name:[^\n]*\n\s*fonts: \{ display: '([^']+)', text: '([^']+)' \}/gm)) out[m[1]] = [...new Set([m[2], m[3]])];
  return out;
}

export function loadCharts(assets) {
  if (!existsSync(assets)) return [];
  return readdirSync(assets).sort().filter((id) => existsSync(`${assets}${id}/chart.json`)).map((id) => {
    const meta = JSON.parse(readFileSync(`${assets}${id}/chart.json`, 'utf8'));
    const script = readFileSync(`${assets}${id}/${id}.js`, 'utf8');
    // ECharts charts draw through the shared themed frame and name their world; hand-drawn ones bring their own.
    const themed = script.includes('../_themes/kit.js');
    const world = themed ? /export const spec = \{[\s\S]*?\btheme: '(\w+)'/.exec(script)?.[1] ?? 'clean' : null;
    return {
      id, kind: 'chart', category: 'Chart', title: meta.title, job: meta.question, what: `${meta.question} Built with ${meta.library}.`,
      tags: ['chart', 'graph', ...id.split('-')], assets, themed, world,
      data: meta.data, notWhen: meta.when_not ?? meta.not_when, sizeKb: meta.size_kb, sizeNote: meta.size_note, prompt: meta.prompt,
      get files() { return [...chartFiles(this).keys()]; },
    };
  });
}

/**
 * Map of path (relative to assets/) to contents, for one chart and everything it reaches.
 * `world` picks another look for a themed chart; `also` keeps worlds that are already installed.
 */
export function chartFiles(chart, { world = chart.world, also = [] } = {}) {
  const { assets, id } = chart;
  const files = new Map();
  const fonts = chart.themed ? themeFonts(readFileSync(`${assets}_themes/themes.js`, 'utf8')) : {};
  const queue = readdirSync(assets + id).filter((f) => !LEFT_BEHIND.test(f)).map((f) => `${id}/${f}`);
  while (queue.length) {
    const file = queue.shift();
    if (files.has(file)) continue;
    let data = readFileSync(assets + file);
    if (file === WORLDS) data = Buffer.from(trimWorlds(data.toString(), [...new Set([world, ...also])], fonts));
    files.set(file, data);
    for (const ref of references(file, data.toString())) {
      const next = posix.join(posix.dirname(file), ref);
      if (next.startsWith('..')) throw new Error(`${file} reaches outside the charts: ${ref}`);
      queue.push(next);
    }
    // Licences travel with what they cover.
    if (file.endsWith('.woff2')) queue.push(file.replace(/(-italic|-latin-ext)?\.woff2$/, '-OFL.txt'));
    const vendor = /^_vendor\/[\w-]+\//.exec(file)?.[0];
    if (vendor) queue.push(...['LICENSE', 'NOTICE'].map((f) => vendor + f).filter((f) => existsSync(assets + f)));
  }
  return new Map([...files].sort(([a], [b]) => a.localeCompare(b)));
}

export const worlds = (assets) => Object.keys(themeFonts(readFileSync(`${assets}_themes/themes.js`, 'utf8')));
