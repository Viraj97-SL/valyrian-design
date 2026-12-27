// Everything that can be listed or added, read once from the skill folders. Ids are map keys,
// and file names come from reading those folders, so nothing a user types becomes a path.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CHARTS, loadCharts } from './charts.mjs';

export const SKILLS = fileURLToPath(new URL('../../../plugins/valyrian-design/skills/', import.meta.url));
export const PIECES = `${SKILLS}design-pieces/assets/`;
export const LIBRARY = `${SKILLS}design-library/`;

// Demo pages and notes about the piece, not part of what a project needs.
const DEMO = /\.(html|tsx)$|^piece\.json$/;

export const read = (path) => readFileSync(path, 'utf8');
const sorted = (dir) => readdirSync(dir).sort();

export function loadCatalog() {
  const items = new Map();
  const put = (item) => items.set(`${item.kind}/${item.id}`, item);
  for (const id of sorted(PIECES).filter((d) => !d.startsWith('_'))) {
    const dir = `${PIECES}${id}/`;
    const meta = JSON.parse(read(`${dir}piece.json`));
    put({ ...meta, id, kind: 'piece', dir, files: sorted(dir).filter((f) => !DEMO.test(f)), tsx: existsSync(`${dir}${id}.tsx`) ? `${dir}${id}.tsx` : null });
  }
  for (const [kind, skill] of [['template', 'design-templates'], ['pattern', 'design-patterns']]) {
    const dir = `${SKILLS}${skill}/assets/`;
    for (const file of sorted(dir).filter((f) => f.endsWith('.html'))) {
      const id = file.slice(0, -5);
      const meta = JSON.parse(/<!--\s*valyrian:\s*(\{.*\})\s*-->/.exec(read(dir + file))?.[1] ?? '{}');
      put({ ...meta, id, kind, category: meta.category ?? kind, title: meta.title ?? id, file: dir + file });
    }
  }
  // Whole photographed sites: a folder each, copied with their pictures. scene.py stays behind, as the source of the pictures.
  const whole = `${SKILLS}design-templates/assets/sites/`;
  for (const id of existsSync(whole) ? sorted(whole).filter((d) => existsSync(`${whole}${d}/site.json`)) : []) {
    const { sections: _, adapt, ...meta } = JSON.parse(read(`${whole}${id}/site.json`));
    const files = readdirSync(whole + id, { recursive: true, withFileTypes: true }).filter((f) => f.isFile())
      .map((f) => `${f.parentPath}/${f.name}`.replaceAll('\\', '/').split(`/sites/${id}/`)[1]).filter((f) => !/\.(py|json)$/.test(f)).sort();
    put({ ...meta, id, kind: 'site', category: 'Site', job: meta.use, what: `${meta.industry}. ${meta.idea}`, tags: [], dir: `${whole}${id}/`, files, adapt });
  }
  for (const chart of loadCharts(CHARTS(SKILLS))) put(chart);
  for (const t of JSON.parse(read(`${LIBRARY}assets/themes.json`)).themes) {
    put({ id: t.name, kind: 'theme', category: 'Theme', title: t.title, use: t.use, tags: t.mood, what: t.origin, theme: t });
  }
  return items;
}

export const PIECE_USE = 'Pieces share a world of myth and old instruments. That will not suit every client: take the object from their own world.';

/** `wax-seal` or `piece/wax-seal`. Ids do not clash between kinds (a test holds that). */
export function findItem(items, name) {
  if (items.has(name)) return items.get(name);
  return ['piece', 'chart', 'site', 'template', 'pattern', 'theme'].map((k) => items.get(`${k}/${name}`)).find(Boolean) ?? null;
}

export const summary = (i) => ({ id: i.id, kind: i.kind, category: i.category, title: i.title, job: i.job ?? '', about: i.what ?? i.use ?? '', tags: i.tags ?? [] });

const STOP = new Set('a an and are as at be by for from i in is it its my of on or our that the this to we with want need make page site website some'.split(' '));
/** Whole words, lower case, plural "s" dropped. */
export const words = (text) => String(text).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1 && !STOP.has(w)).map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w));

export function searchItems(items, query) {
  const wanted = words(query);
  return [...items.values()].map((item) => {
    const fields = [[words(`${item.id} ${item.title}`), 6], [words(item.job ?? ''), 5], [words((item.tags ?? []).join(' ')), 4], [words(item.category), 3], [words(`${item.use ?? ''} ${item.what ?? ''}`), 1]];
    const score = wanted.reduce((n, w) => n + fields.reduce((m, [list, weight]) => m + (list.includes(w) ? weight : 0), 0), 0);
    return { item, score };
  }).filter((h) => h.score > 0).sort((a, b) => b.score - a.score || a.item.id.localeCompare(b.item.id)).map((h) => h.item);
}
