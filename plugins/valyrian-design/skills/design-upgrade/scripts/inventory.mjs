#!/usr/bin/env node
// Records what a redesign must not lose, and reports what disappeared. Reads files only; needs no packages.
//   node inventory.mjs <site-folder> [--out before.json]
//   node inventory.mjs --compare before.json after.json [--json]     (folders work in place of files)
// Exit code: 0 nothing lost, 1 something a visitor, script or search engine relied on is gone, 2 bad call.
// It reads HTML, CSS and script files. For a framework site, give it the built or rendered HTML
// (before-after.mjs --dom saves that). Scripts are matched by pattern, so treat a clean result as
// "nothing obvious lost", then click through the site.
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, posix, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const SKIP = new Set(['node_modules', 'coverage', 'vendor']);
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.name.startsWith('.') || SKIP.has(e.name) ? [] : e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
const uniq = (list) => [...new Set(list.filter((v) => v !== undefined && v !== ''))].sort();
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', pound: '£', copy: '©', middot: '·' };
const decode = (s) => s.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (all, e) => (e[0] === '#' ? String.fromCodePoint(e[1] === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENTITIES[e.toLowerCase()] ?? all));
const clean = (s) => decode(s).replace(/\s+/g, ' ').trim();

const TOKEN = /<!--[\s\S]*?-->|<![^>]*>|<(\/?)([a-zA-Z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>|([^<]+|<)/g;
const attributes = (text) => Object.fromEntries([...text.matchAll(/([^\s"'<>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g)].map((m) => [m[1].toLowerCase(), decode(m[2] ?? m[3] ?? m[4] ?? '')]));

export function readPage(html) {
  const page = { lang: '', title: '', meta: {}, jsonld: [], headings: [], links: [], forms: [], ids: [], images: [], tracking: [], resources: [], facts: [] };
  const inline = { js: [], css: [] };
  const byId = {}; // a form field may name its form from outside it
  let form = null, heading = null, select = null, text = '', raw = null, rawText = '', inTitle = false;
  for (const m of html.matchAll(TOKEN)) {
    const [all, close, tagName, attrText, chunk] = m;
    const tag = tagName?.toLowerCase();
    if (raw) { // inside <script> or <style>, only the matching end tag counts
      if (close && tag === raw.tag) {
        if (raw.tag === 'style') inline.css.push(rawText);
        else if (raw.type === 'application/ld+json') {
          try { for (const item of [JSON.parse(rawText)].flat().flatMap((j) => j['@graph'] ?? j)) page.jsonld.push(`${item['@type']}: ${Object.keys(item).filter((k) => !k.startsWith('@')).sort().join(', ')}`); } catch { page.jsonld.push('unreadable'); }
        } else inline.js.push(rawText);
        raw = null;
      } else rawText += all;
      continue;
    }
    if (chunk !== undefined) { text += chunk; if (heading) heading.text += chunk; if (inTitle) page.title += chunk; continue; }
    if (!tag) continue;
    text += ' ';
    if (close) {
      if (/^h[1-6]$/.test(tag) && heading) { page.headings.push({ level: heading.level, text: clean(heading.text) }); heading = null; }
      if (tag === 'form') form = null;
      if (tag === 'select') select = null;
      if (tag === 'title') inTitle = false;
      continue;
    }
    const a = attributes(attrText);
    if (a.id) page.ids.push(a.id);
    for (const [k, v] of Object.entries(a)) {
      if (/^data-(track|analytics|event|gtm|ga|testid|test|cy)(-|$)/.test(k)) page.tracking.push(`${k}=${v}`);
      if (k.startsWith('on') && v) inline.js.push(v);
    }
    if (a.alt !== undefined && tag === 'img') page.images.push({ src: a.src ?? '', alt: clean(a.alt) });
    if (a['aria-label']) text += ` ${a['aria-label']} `;
    if (tag === 'script') { raw = { tag, type: a.type ?? '' }; rawText = ''; if (a.src) page.resources.push(a.src); continue; }
    if (tag === 'style') { raw = { tag }; rawText = ''; continue; }
    if (tag === 'html') page.lang = a.lang ?? '';
    if (tag === 'title') inTitle = true;
    if (tag === 'meta' && (a.name || a.property || a['http-equiv'])) page.meta[a.name ?? a.property ?? a['http-equiv']] = a.content ?? '';
    if (tag === 'link') { if (/canonical|alternate|manifest|icon/.test(a.rel ?? '')) page.meta[`link ${a.rel}${a.hreflang ? ` ${a.hreflang}` : ''}`] = a.href ?? ''; else if (a.href) page.resources.push(a.href); }
    if (/^h[1-6]$/.test(tag)) heading = { level: Number(tag[1]), text: '' };
    if ((tag === 'a' || tag === 'area') && a.href !== undefined) page.links.push(a.href);
    if (tag === 'form') { form = { id: a.id ?? '', name: a.name ?? '', action: a.action ?? '', method: (a.method ?? 'get').toLowerCase(), fields: [] }; page.forms.push(form); if (a.id) byId[a.id] = form; }
    const owner = (a.form && byId[a.form]) || form;
    if (owner && ['input', 'select', 'textarea', 'button'].includes(tag)) {
      const type = tag === 'input' ? (a.type ?? 'text').toLowerCase() : tag;
      if (a.name) {
        let field = owner.fields.find((f) => f.name === a.name && f.type === type);
        if (!field) owner.fields.push((field = { name: a.name, type, required: false, values: [] }));
        field.required ||= 'required' in a;
        if ((type === 'radio' || type === 'checkbox' || type === 'hidden' || type === 'button') && a.value) field.values.push(a.value);
        if (tag === 'select') select = field;
      }
    }
    if (tag === 'option' && select && a.value !== undefined) select.values.push(a.value);
  }
  page.title = clean(page.title);
  const visible = clean(text);
  // Facts a visitor acts on. A redesign that drops one has changed what the page says.
  page.facts = uniq([
    ...(visible.match(/[£$€]\s?\d[\d,.]*\d|[£$€]\s?\d/g) ?? []).map((v) => v.replace(/\s/g, '')),
    ...(visible.match(/\b\d{1,2}[:.]\d{2}\b/g) ?? []).map((v) => v.replace('.', ':')),
    ...(visible.match(/(?:\+\d{1,3}[\s-]?)?\b0?\d{3,5}[\s-]\d{3}[\s-]?\d{3,4}\b/g) ?? []),
    ...(visible.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g) ?? []),
    ...(visible.match(/\b(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)days?\b/g) ?? []),
  ]);
  page.links = uniq(page.links); page.ids = uniq(page.ids); page.tracking = uniq(page.tracking); page.resources = uniq(page.resources); page.jsonld.sort();
  return { page, inline };
}

const matches = (source, pattern) => [...source.matchAll(pattern)].map((m) => m[1]);
export function readScripts(source) {
  return {
    ids: uniq([...matches(source, /getElementById\(\s*['"`]([\w-]+)['"`]/g), ...matches(source, /(?:querySelector(?:All)?|closest|matches|\$)\(\s*['"`][^'"`]*?#([A-Za-z][\w-]*)/g)]),
    hooks: uniq([...matches(source, /(?:querySelector(?:All)?|closest|matches|\$)\(\s*['"`][^'"`]*?\[(data-[\w-]+)/g), ...matches(source, /\.dataset\.(\w+)/g).map((n) => `data-${n.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`)]),
    events: uniq([
      ...matches(source, /dataLayer\.push\(\s*\{[^}]*?\bevent\s*:\s*['"`]([^'"`]+)/g),
      ...matches(source, /gtag\(\s*['"`]event['"`]\s*,\s*['"`]([^'"`]+)/g),
      ...matches(source, /fbq\(\s*['"`]track(?:Custom)?['"`]\s*,\s*['"`]([^'"`]+)/g),
      ...matches(source, /(?:\bplausible|\btrack|\.track|\.capture|\blogEvent|\bsendEvent)\(\s*['"`]([^'"`]+)['"`]/g),
    ]),
    endpoints: uniq(matches(source, /(?:fetch|sendBeacon|axios(?:\.\w+)?)\(\s*['"`]([^'"`$]+)['"`]/g)),
    storage: uniq(matches(source, /(?:localStorage|sessionStorage)\.(?:set|get)Item\(\s*['"`]([^'"`]+)/g)),
  };
}

export function readStyle(css) {
  const source = css.replace(/\/\*[\s\S]*?\*\//g, '');
  return {
    fonts: uniq([
      ...matches(source, /font-family\s*:\s*([^;}{]+)/g),
      // shorthand: what follows the size, with clamp() and friends counted as a size
      ...matches(source, /(?<![-\w])font\s*:\s*([^;}{]+)/g).map((v) => /\d(?:px|rem|em|%|pt|v[wh])(?:\/[\d.]+[a-z%]*)?\s+(.+)$/.exec(v.replace(/(?:clamp|min|max|calc)\((?:[^()]|\([^()]*\))*\)/g, '1px'))?.[1] ?? ''),
    ].map((v) => v.split(',')[0].replace(/['"]|!important/g, '').trim()).filter((v) => v && !/^(inherit|initial|unset|var\()/.test(v))),
    colours: uniq((source.match(/#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{3,4})\b|(?:rgba?|hsla?|oklch|oklab|lab|lch)\([^)]*\)/gi) ?? []).map((v) => v.toLowerCase().replace(/\s+/g, ' '))),
    radii: uniq(matches(source, /border(?:-[a-z]+){0,2}-radius\s*:\s*([^;}{]+)/g).map((v) => v.replace('!important', '').trim())),
  };
}

export function inventory(root) {
  const dir = resolve(root);
  if (!existsSync(dir) || !statSync(dir).isDirectory()) throw new Error(`Not a folder: ${root}`);
  const files = walk(dir);
  const pages = {}, js = [], css = [];
  for (const file of files) {
    const rel = relative(dir, file).split(sep).join('/');
    if (/\.html?$/i.test(rel)) {
      const { page, inline } = readPage(readFileSync(file, 'utf8'));
      pages[`/${rel.replace(/(^|\/)index\.html?$/i, '$1')}`] = page;
      js.push(...inline.js); css.push(...inline.css);
    } else if (/\.(css|scss)$/i.test(rel)) css.push(readFileSync(file, 'utf8'));
    else if (/\.(m?js|jsx|tsx?|vue|svelte)$/i.test(rel) && !/\.min\.js$|\.(test|spec)\./.test(rel)) js.push(readFileSync(file, 'utf8'));
  }
  return {
    version: 1,
    routes: Object.keys(pages).sort(),
    pages,
    scripts: readScripts(js.join('\n;\n')),
    style: readStyle(css.join('\n')),
    tests: files.map((f) => relative(dir, f).split(sep).join('/')).filter((f) => /\.(test|spec)\.[a-z]+$|(^|\/)(tests?|e2e)\//i.test(f)).sort(),
  };
}

const missing = (a = [], b = []) => a.filter((v) => !b.includes(v));
const isLocal = (href) => !/^([a-z][\w+.-]*:|\/\/)/i.test(href);
// Where a local link goes: a route and an optional anchor.
function target(route, href) {
  const [path, hash = ''] = href.split('#');
  const clean_ = path.split('?')[0];
  if (!clean_) return { to: route, hash };
  const to = posix.join(clean_.startsWith('/') ? '/' : route.replace(/[^/]*$/, ''), clean_).replace(/(^|\/)index\.html?$/i, '$1');
  return { to, hash };
}

export function compare(before, after) {
  const broken = [], review = [], note = [];
  for (const t of missing(before.tests, after.tests)) broken.push(`test file gone: ${t}`);
  for (const route of before.routes) {
    const b = before.pages[route], a = after.pages[route];
    if (!a) { broken.push(`${route}: page is gone`); continue; }
    const at = (list, what, items) => { for (const i of items) list.push(`${route}: ${what}: ${i}`); };
    at(broken, 'link gone', missing(b.links, a.links));
    const anchors = before.routes.flatMap((r) => before.pages[r].links.filter(isLocal).map((h) => target(r, h)).filter((t) => t.to === route && t.hash).map((t) => t.hash));
    at(broken, 'anchor target gone', uniq(anchors.filter((h) => b.ids.includes(h) && !a.ids.includes(h))));
    at(broken, 'id used by a script is gone', missing(before.scripts.ids.filter((i) => b.ids.includes(i)), a.ids));
    at(broken, 'tracking or test attribute gone', missing(b.tracking, a.tracking));
    if (b.lang && a.lang !== b.lang) at(broken, 'lang changed', [`${b.lang} to ${a.lang || 'nothing'}`]);
    if (b.title && !a.title) at(broken, 'title gone', [b.title]); else if (a.title !== b.title) at(review, 'title changed', [`"${b.title}" to "${a.title}"`]);
    for (const [key, value] of Object.entries(b.meta)) {
      if (!(key in a.meta)) at(broken, 'meta gone', [key]);
      else if (a.meta[key] !== value) at(review, 'meta changed', [`${key}: "${value}" to "${a.meta[key]}"`]);
    }
    at(broken, 'structured data gone or thinner', b.jsonld.filter((entry) => {
      const [type, keys = ''] = entry.split(': ');
      return !a.jsonld.some((other) => { const [t, k = ''] = other.split(': '); return t === type && missing(keys.split(', '), k.split(', ')).length === 0; });
    }));
    for (const [n, form] of b.forms.entries()) {
      const label = form.name || form.id || form.action || `form ${n + 1}`;
      const now = a.forms.find((f) => (form.name && f.name === form.name) || (form.id && f.id === form.id)) ?? (form.name || form.id ? undefined : a.forms[n]);
      if (!now) { at(broken, 'form gone', [label]); continue; }
      for (const key of ['name', 'id', 'action', 'method']) if (form[key] !== now[key]) at(broken, `form ${label}: ${key} changed`, [`"${form[key]}" to "${now[key]}"`]);
      for (const field of form.fields) {
        const same = now.fields.find((f) => f.name === field.name);
        if (!same) { at(broken, `form ${label}: field gone`, [field.name]); continue; }
        if (same.type !== field.type) at(broken, `form ${label}: field type changed`, [`${field.name}: ${field.type} to ${same.type}`]);
        if (same.required && !field.required) at(broken, `form ${label}: field became required`, [field.name]);
        if (!same.required && field.required) at(review, `form ${label}: field no longer required`, [field.name]);
        at(broken, `form ${label}: choice gone from ${field.name}`, missing(field.values, same.values));
      }
      at(broken, `form ${label}: new required field`, now.fields.filter((f) => f.required && !form.fields.some((o) => o.name === f.name)).map((f) => f.name));
    }
    const texts = (p) => p.headings.map((h) => h.text);
    at(review, 'heading gone or reworded', missing(texts(b), texts(a)));
    if (a.headings.filter((h) => h.level === 1).length !== 1) at(broken, 'page needs exactly one h1', [`found ${a.headings.filter((h) => h.level === 1).length}`]);
    at(review, 'fact no longer on the page', missing(b.facts, a.facts));
    at(review, 'image description gone', missing(b.images.map((i) => i.alt).filter(Boolean), a.images.map((i) => i.alt)));
    at(broken, 'image without alt', a.images.length ? uniq(a.images.filter((i) => i.alt === '' && b.images.some((o) => o.src === i.src && o.alt)).map((i) => i.src)) : []);
  }
  for (const route of after.routes) {
    for (const href of after.pages[route].links.filter(isLocal)) {
      const { to, hash } = target(route, href);
      if (!/\.[a-z0-9]+$/i.test(to) || /\.html?$/i.test(to) || to.endsWith('/')) {
        if (hash && after.pages[to] && !after.pages[to].ids.includes(hash) && hash !== 'top') broken.push(`${route}: link to a missing anchor: ${href}`);
        if (/\.html?$/i.test(to) && !after.pages[to]) broken.push(`${route}: link to a missing page: ${href}`);
      }
    }
  }
  for (const key of ['events', 'endpoints', 'storage', 'hooks']) for (const v of missing(before.scripts[key], after.scripts[key])) broken.push(`scripts: ${{ events: 'analytics event', endpoints: 'request address', storage: 'stored key', hooks: 'data hook' }[key]} gone: ${v}`);
  for (const key of ['fonts', 'colours', 'radii']) note.push(`${key}: ${before.style[key].length} before, ${after.style[key].length} after`);
  return { broken: uniq(broken), review: uniq(review), note };
}

function main(args) {
  const usage = () => { console.error('Usage: node inventory.mjs <folder> [--out file.json]\n       node inventory.mjs --compare <before> <after> [--json]'); return 2; };
  const load = (p) => (statSync(p).isDirectory() ? inventory(p) : JSON.parse(readFileSync(p, 'utf8')));
  try {
    if (args[0] === '--compare') {
      const paths = args.slice(1).filter((a) => a !== '--json');
      if (paths.length !== 2) return usage();
      const result = compare(load(paths[0]), load(paths[1]));
      if (args.includes('--json')) console.log(JSON.stringify(result, null, 2));
      else {
        for (const b of result.broken) console.log(`broken  ${b}`);
        for (const r of result.review) console.log(`check   ${r}`);
        for (const n of result.note) console.log(`note    ${n}`);
        console.log(`\n${result.broken.length} broken, ${result.review.length} to check by eye.`);
      }
      return result.broken.length ? 1 : 0;
    }
    const at = args.indexOf('--out');
    const paths = args.filter((a, i) => !a.startsWith('--') && (at < 0 || i !== at + 1));
    if (paths.length !== 1 || (at >= 0 && !args[at + 1])) return usage();
    const result = inventory(paths[0]);
    if (!result.routes.length) { console.error(`No HTML files in ${paths[0]}. Point it at the built site.`); return 2; }
    const json = `${JSON.stringify(result, null, 2)}\n`;
    if (at >= 0) { writeFileSync(args[at + 1], json); console.log(`${result.routes.length} pages recorded in ${args[at + 1]}`); } else process.stdout.write(json);
    return 0;
  } catch (e) { console.error(e.message); return 2; }
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) process.exitCode = main(process.argv.slice(2));
