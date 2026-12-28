// Collects the metadata comment of every demo and template into catalog.json, the patterns
// tables in the skills, and the two gallery pages. Use --check in CI.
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
const PIECE_ORDER = ['AI', 'Button', '3D', 'Navigation', 'Card', 'Input', 'Loader', 'Text', 'Background', 'Call to action', 'Marquee', 'Bento', 'Content', 'Feedback', 'Map', 'Scroll', 'Gallery', 'Hero', 'Form', 'Footer', 'Empty state'];
// Shown first on the front page; the rest wait behind "Show all". One good piece from each kind of job, strongest first.
export const FRONT = ['hero-paint-room', 'sounding-line', 'checked-sources', 'stay-diary', 'turning-slats', 'fold-menu', 'taken-apart', 'run-timeline', 'dragon-egg', 'proof-search', 'light-table', 'lost-signpost', 'wax-seal', 'relief-map', 'hero-ferry-window', 'vinyl-player', 'wet-paint', 'perfume-bottle'];
const pieceRank = (c) => (PIECE_ORDER.includes(c) ? PIECE_ORDER.indexOf(c) : PIECE_ORDER.length);
export function pieces() {
  const dir = `${SKILLS}/design-pieces/assets`;
  return readdirSync(root + dir).filter((d) => !d.startsWith('_')).map((d) => ({ ...JSON.parse(readFileSync(`${root}${dir}/${d}/piece.json`, 'utf8')), path: `${dir}/${d}` }))
    .sort((a, b) => pieceRank(a.category) - pieceRank(b.category) || a.title.localeCompare(b.title));
}
const usesThree = (p) => readdirSync(root + p.path).some((f) => f.endsWith('.js') && readFileSync(`${root}${p.path}/${f}`, 'utf8').includes('_shared/three'));
// Whole photographed websites. A folder counts once it has a site.json.
export function sites() {
  const dir = `${SKILLS}/design-templates/assets/sites`;
  if (!existsSync(root + dir)) return [];
  return readdirSync(root + dir).filter((d) => existsSync(`${root}${dir}/${d}/site.json`)).sort()
    .map((d) => ({ ...JSON.parse(readFileSync(`${root}${dir}/${d}/site.json`, 'utf8')), path: `${dir}/${d}` }));
}
// Finished charts. AI evaluation charts first, then the rest, by title.
export function charts() {
  const dir = `${SKILLS}/design-charts/assets`;
  return readdirSync(root + dir).filter((d) => !d.startsWith('_')).map((d) => ({ ...JSON.parse(readFileSync(`${root}${dir}/${d}/chart.json`, 'utf8')), path: `${dir}/${d}` }))
    .sort((a, b) => a.title.localeCompare(b.title));
}
export function films() {
  return readdirSync(`${root}examples/cinema`).map((d) => {
    const path = `examples/cinema/${d}`;
    const raw = /<!--\s*valyrian:\s*(\{.*\})\s*-->/.exec(readFileSync(`${root}${path}/index.html`, 'utf8'))?.[1];
    if (!raw) throw new Error(`${path} has no valyrian metadata comment`);
    return { id: d, path, ...JSON.parse(raw) };
  });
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

// What the search box on the front page looks through: [kind, title, address, picture, what it is for, words].
function finder(list, reels, whole, plots) {
  const words = (...w) => [...new Set(w.flat().filter(Boolean).join(' ').toLowerCase().match(/[a-z0-9]{2,}/g))].join(' ');
  return [
    ...reels.map((f) => ['Film', f.title, `${f.path}/index.html`, `${f.path}/${f.poster}`, f.use, words(f.title, f.use, 'film scroll cinema')]),
    ...whole.map((s) => ['Website', s.title, `${s.path}/index.html`, `showcase/sites/${s.id}.webp`, s.industry, words(s.title, s.industry, s.idea, s.use, s.sections, 'site website')]),
    ...list.map((p) => [p.category, p.title, `${p.path}/index.html`, `${p.path}/still.webp`, p.job, words(p.title, p.category, p.job, p.what, p.tags)]),
    ...plots.map((c) => ['Chart', c.title, `${c.path}/index.html`, `${c.path}/still.webp`, c.question, words(c.title, c.question, c.library, 'chart graph data')]),
  ];
}

function home(list, reels, whole, plots, pages) {
  const kinds = ['All', ...new Set(list.map((p) => p.category))];
  const front = FRONT.map((id) => list.find((p) => p.id === id)).filter(Boolean);
  const shown = [...front, ...list.filter((p) => !front.includes(p))];
  return readFileSync(`${root}showcase/home.html`, 'utf8')
    .replaceAll('{{reels}}', reels.length).replaceAll('{{whole}}', whole.length)
    .replaceAll('{{pieces}}', list.length).replaceAll('{{pages}}', pages)
    .replace('{{filter}}', kinds.map((k, i) => `<button type="button" aria-pressed="${i === 0}">${esc(k)}</button>`).join(''))
    .replace('{{films}}', reels.map((f) => `<a class="film" href="${f.path}/index.html"><span class="pic" data-film="${f.id}"><img src="${f.path}/${f.poster}" alt="" width="1280" height="720" loading="lazy"></span><b>${esc(f.title)}</b><span>${esc(f.use)}</span></a>`).join('\n'))
    .replace('{{sites}}', whole.map((s) => `<a class="site" href="${s.path}/index.html"><img src="showcase/sites/${s.id}.webp" alt="" width="1440" height="900" loading="lazy"><b>${esc(s.title)}</b><span>${esc(s.idea)}</span></a>`).join('\n'))
    .replaceAll('{{plots}}', plots.length)
    .replace('{{index}}', () => JSON.stringify(finder(list, reels, whole, plots)).replaceAll('<', '\\u003c'))
    .replace('{{charts}}', plots.map((c, i) => `<li${i < 6 ? '' : ' class="more"'}><a href="${c.path}/index.html"><img src="${c.path}/still.webp" alt="" width="1200" height="900" loading="lazy"><b>${esc(c.title)}</b></a><p>${esc(c.question)}</p></li>`).join('\n'))
    .replace('{{list}}', shown.map((p, i) => `<li${i < front.length ? '' : ' class="more"'} data-kind="${esc(p.category)}"><a href="${p.path}/index.html"><img src="${p.path}/still.webp" alt="" width="1200" height="900" loading="lazy"><b>${esc(p.title)}</b></a><p>${esc(p.what)}</p><p class="do">${esc(p.touch)}</p><div class="take"><button type="button" data-prompt="${p.path}/piece.json">Copy the prompt</button><button type="button" data-add="${p.id}">Copy the install command</button></div></li>`).join('\n'));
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
    'pages.html': html(items),
    'index.html': home(pieces(), films(), sites(), charts(), items.length),
    ...Object.fromEntries([
      between(`${SKILLS}/design-patterns/SKILL.md`, ['| Page in `assets/` | Kind | Use |', '|---|---|---|', ...of('design-patterns').map((i) => `| \`${i.id}.html\` | ${i.category} | ${cell(i.use)} |`)]),
      between(`${SKILLS}/design-templates/SKILL.md`, ['| File in `assets/` | Use | Guide |', '|---|---|---|', ...of('design-templates').map((i) => `| \`${i.id}.html\` | ${cell(i.use)} | \`references/${guideFor(i.id)}\` |`)]).map((x, i) => (i ? x.replace(/<!-- sites:start -->[\s\S]*?<!-- sites:end -->/, () => `<!-- sites:start -->\n| Folder in \`assets/sites/\` | Trade | Idea |\n|---|---|---|\n${sites().map((s) => `| \`${s.id}\` | ${cell(s.industry)} | ${cell(s.idea)} |`).join('\n')}\n<!-- sites:end -->`) : x)),
      [`${SKILLS}/design-templates/references/sites.md`, `# Whole sites\n\n${sites().map((s) => `## \`${s.id}\`\n\n**${s.title}** (${s.industry}). ${s.idea}\n\nUse it for: ${s.use}\n\nSections: ${s.sections.join('; ')}.\n\nTo make it yours:\n\n${s.adapt.map((a) => `- ${a}`).join('\n')}`).join('\n\n')}\n`],
      between(`${SKILLS}/design-pieces/SKILL.md`, ['| Folder in `assets/` | Kind | Use it for | KB | three.js | Your colour |', '|---|---|---|---|---|---|', ...pieces().map((p) => `| \`${p.id}\` | ${p.category} | ${cell(p.job)} | ${p.size_kb} | ${usesThree(p) ? 'yes' : ''} | ${p.stage ? 'yes' : ''} |`)]),
      between(`${SKILLS}/design-pieces/references/catalogue.md`, ['| Folder in `assets/` | What it looks and feels like |', '|---|---|', ...pieces().map((p) => `| \`${p.id}\` | ${cell(p.what)} |`)]),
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
