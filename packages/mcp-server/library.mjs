// Loads the skill content once at startup. Everything served later is looked up in this
// map by id, so no request can reach a path or an address.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chartFiles } from '../cli/lib/charts.mjs';
import { loadCatalog } from '../cli/lib/catalog.mjs';
import { themeCss } from '../cli/lib/themes.mjs';

const repo = fileURLToPath(new URL('../../', import.meta.url));
const SKILLS = `${repo}plugins/valyrian-design/skills`;

const SOURCE = 'https://github.com/Viraj97-SL/valyrian-design/tree/main/plugins/valyrian-design/skills/design-pieces/assets';

export function loadLibrary() {
  const guides = new Map();
  const put = (id, kind, path) => {
    const text = readFileSync(path, 'utf8');
    const about = kind === 'example' ? JSON.parse(/<!--\s*valyrian:\s*(\{.*\})\s*-->/.exec(text)?.[1] ?? '{}') : null;
    const title = about?.title ? `${about.title}. ${about.use} (${about.tags.join(', ')})` : /^# (.+)$/m.exec(text)?.[1] ?? id;
    guides.set(id, { id, kind, title, text });
  };
  for (const skill of readdirSync(SKILLS).filter((d) => d.startsWith('design-')).sort()) {
    const short = skill.replace('design-', '');
    const list = (folder) => (existsSync(`${SKILLS}/${skill}/${folder}`) ? readdirSync(`${SKILLS}/${skill}/${folder}`) : []);
    put(short, 'process', `${SKILLS}/${skill}/SKILL.md`);
    for (const f of list('references')) {
      if (f.endsWith('.md') && f !== 'rules.md') put(`${short}/${f.slice(0, -3)}`, short === 'handbook' ? 'chapter' : short === 'patterns' ? 'pattern' : 'guide', `${SKILLS}/${skill}/references/${f}`);
    }
    for (const f of list('assets')) {
      const piece = `${SKILLS}/${skill}/assets/${f}/piece.json`;
      if (short === 'pieces' && existsSync(piece)) {
        const p = JSON.parse(readFileSync(piece, 'utf8'));
        guides.set(`piece/${f}`, { id: `piece/${f}`, kind: 'piece', title: `${p.title}. ${p.category}. ${p.job}. ${p.what} (${p.tags.join(', ')})`, text: `# ${p.title}\n\n${p.what}\n\nUse it for: ${p.job}\nTouch: ${p.touch}\nTechnique: ${p.tech}\nSource: ${SOURCE}/${f}\n\n## Add it to a project\n\nnpx github:Viraj97-SL/valyrian-design add ${f}\n\n## Prompt\n\n${p.prompt}` });
      } else if (f.endsWith('.html')) put(`example/${f.slice(0, -5)}`, 'example', `${SKILLS}/${skill}/assets/${f}`);
      else if (f === 'themes.css') put('library/themes-css', 'tokens', `${SKILLS}/${skill}/assets/${f}`);
      else if (f.endsWith('.md')) put(`template/${f.slice(0, -3)}`, 'template', `${SKILLS}/${skill}/assets/${f}`);
    }
  }
  const items = loadCatalog();
  for (const s of [...items.values()].filter((i) => i.kind === 'site')) {
    guides.set(`site/${s.id}`, { id: `site/${s.id}`, kind: 'site', title: `${s.title}. ${s.what}`, text: `# ${s.title}\n\n${s.what}\n\nUse it for: ${s.use}\nSource: ${SOURCE.replace('design-pieces/assets', 'design-templates/assets/sites')}/${s.id}\n\n## Add it to a project\n\nnpx github:Viraj97-SL/valyrian-design add ${s.id}\n\n## Make it yours\n\n${s.adapt.map((a) => `- ${a}`).join('\n')}\n\n## Prompt\n\n${s.prompt}` });
  }
  const charts = [...items.values()].filter((i) => i.kind === 'chart');
  for (const c of charts) {
    guides.set(`chart/${c.id}`, { id: `chart/${c.id}`, kind: 'chart', title: `${c.title}. ${c.job}`, text: `# ${c.title}\n\n${c.job}\n\nData: ${c.data}\nNot when: ${c.notWhen}\nCode size: ${c.sizeKb} kB gzip (${c.sizeNote})\nSource: ${SOURCE.replace('design-pieces', 'design-charts')}/${c.id}\n\n## Add it to a project\n\nnpx github:Viraj97-SL/valyrian-design add ${c.id}\n\n## Prompt\n\n${c.prompt}` });
  }
  for (const i of items.values()) {
    if (i.kind === 'theme') guides.set(`theme/${i.id}`, { id: `theme/${i.id}`, kind: 'theme', title: `${i.title}. ${i.use}`, text: themeCss(i.theme) });
  }
  const rules = new Map(JSON.parse(readFileSync(`${repo}research/rules.json`, 'utf8')).map((r) => [r.id, r]));
  // The only files get_piece_file can return: each name read from the piece's folder at startup.
  const files = new Map();
  for (const i of items.values()) {
    if (i.kind === 'piece') files.set(i.id, new Map([...i.files, `${i.id}.tsx`, 'index.html'].filter((f) => existsSync(i.dir + f)).map((f) => [f, i.dir + f])));
  }
  // The same for charts: everything `add` would copy, named by its path under the charts folder.
  const chartSources = new Map(charts.map((c) => [c.id, new Map([...chartFiles(c)].map(([name, data]) => [name, data]))]));
  return { guides, rules, items, files, chartSources };
}

// Rules are short and guides are long, so each group is ranked on its own.
export function search({ guides, rules }, query) {
  const words = query.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1);
  const score = (title, body) => words.reduce((n, w) => n + (title.toLowerCase().includes(w) ? 5 : 0) + Math.min(body.toLowerCase().split(w).length - 1, 4), 0);
  const best = (list, limit) => list.filter((x) => x.score > 0).sort((a, b) => b.score - a.score || a.id.localeCompare(b.id)).slice(0, limit).map(({ score: _, ...x }) => x);
  return [
    ...best([...guides.values()].map((g) => ({ id: g.id, kind: g.kind, title: g.title, score: score(`${g.id} ${g.title}`, ['example', 'piece', 'chart', 'theme', 'site'].includes(g.kind) ? '' : g.text) })), 10),
    ...best([...rules.values()].map((r) => ({ id: r.id, kind: 'rule', title: r.rule, score: score(`${r.id} ${r.rule}`, '') })), 4),
  ];
}
