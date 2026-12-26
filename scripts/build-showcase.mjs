// Collects the metadata comment of every demo and template into catalog.json, the patterns
// table in design-patterns/SKILL.md, and index.html. Use --check in CI.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const SKILLS = 'plugins/valyrian-design/skills';
const FOLDERS = ['design-templates', 'design-patterns', 'design-library'];
const ORDER = ['Templates', 'Heroes', 'Type', 'Images', 'Scroll', 'Motion', 'Canvas and 3D', 'Interaction', 'Components', 'Charts', 'Library'];
const SAME = { Template: 'Templates', Hero: 'Heroes', Image: 'Images', '3D': 'Canvas and 3D', Canvas: 'Canvas and 3D', Transitions: 'Interaction', Component: 'Components', Data: 'Charts' };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const slug = (s) => s.toLowerCase().replaceAll(' ', '-');

export function catalog() {
  return FOLDERS.flatMap((skill) => readdirSync(`${root}${SKILLS}/${skill}/assets`).filter((f) => f.endsWith('.html')).map((f) => {
    const path = `${SKILLS}/${skill}/assets/${f}`;
    const raw = /<!--\s*valyrian:\s*(\{.*\})\s*-->/.exec(readFileSync(root + path, 'utf8'))?.[1];
    if (!raw) throw new Error(`${path} has no valyrian metadata comment`);
    const meta = JSON.parse(raw);
    return { id: f.slice(0, -5), skill, path, ...meta, category: SAME[meta.category] ?? meta.category };
  })).sort((a, b) => rank(a.category) - rank(b.category) || a.title.localeCompare(b.title));
}
const rank = (c) => (ORDER.includes(c) ? ORDER.indexOf(c) : ORDER.length);

function html(items) {
  const groups = Map.groupBy(items, (i) => i.category);
  const card = (i) => {
    const thumb = `showcase/${i.id}.jpg`;
    return `<li><a href="${i.path}">${existsSync(root + thumb) ? `<img src="${thumb}" alt="" width="720" height="450" loading="lazy">` : '<span class="blank"></span>'}<b>${esc(i.title)}</b></a><p>${esc(i.use)}</p></li>`;
  };
  return readFileSync(`${root}showcase/template.html`, 'utf8')
    .replaceAll('{{count}}', items.length)
    .replace('{{nav}}', [...groups.keys()].map((g) => `<a href="#${slug(g)}">${esc(g)}</a>`).join(''))
    .replace('{{groups}}', [...groups].map(([g, list]) => `<section id="${slug(g)}"><h2>${esc(g)}</h2><ul>${list.map(card).join('\n')}</ul></section>`).join('\n'));
}

export function outputs() {
  const items = catalog();
  const between = (path, rows) => [path, readFileSync(root + path, 'utf8').replace(/<!-- table:start -->[\s\S]*?<!-- table:end -->/, () => `<!-- table:start -->\n${rows.join('\n')}\n<!-- table:end -->`)];
  const cell = (t) => t.replaceAll('|', '/');
  const of = (skill) => items.filter((i) => i.skill === skill);
  const guides = readdirSync(`${root}${SKILLS}/design-templates/references`).map((f) => [f, readFileSync(`${root}${SKILLS}/design-templates/references/${f}`, 'utf8')]);
  const guideFor = (id) => { const g = guides.find(([, text]) => text.includes(`${id}.html`)); if (!g) throw new Error(`no guide mentions ${id}.html`); return g[0]; };
  return {
    'showcase/catalog.json': `${JSON.stringify(items, null, 2)}\n`,
    'index.html': html(items),
    ...Object.fromEntries([
      between(`${SKILLS}/design-patterns/SKILL.md`, ['| Page in `assets/` | Kind | Use |', '|---|---|---|', ...of('design-patterns').map((i) => `| \`${i.id}.html\` | ${i.category} | ${cell(i.use)} |`)]),
      between(`${SKILLS}/design-templates/SKILL.md`, ['| File in `assets/` | Use | Guide |', '|---|---|---|', ...of('design-templates').map((i) => `| \`${i.id}.html\` | ${cell(i.use)} | \`references/${guideFor(i.id)}\` |`)]),
    ]),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check');
  for (const [path, text] of Object.entries(outputs())) {
    if (!check) writeFileSync(root + path, text);
    else if (!existsSync(root + path) || readFileSync(root + path, 'utf8') !== text) { console.error(`stale: ${path} (run npm run build:showcase)`); process.exitCode = 1; }
  }
}
