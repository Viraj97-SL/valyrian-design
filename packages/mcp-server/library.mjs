// Loads the skill content once at startup. Everything served later is looked up in this
// map by id, so no request can reach a path or an address.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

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
        guides.set(`piece/${f}`, { id: `piece/${f}`, kind: 'piece', title: `${p.title}. ${p.category}. ${p.job}. ${p.what} (${p.tags.join(', ')})`, text: `# ${p.title}\n\n${p.what}\n\nUse it for: ${p.job}\nTouch: ${p.touch}\nTechnique: ${p.tech}\nSource: ${SOURCE}/${f}\n\n## Prompt\n\n${p.prompt}` });
      } else if (f.endsWith('.html')) put(`example/${f.slice(0, -5)}`, 'example', `${SKILLS}/${skill}/assets/${f}`);
      else if (f === 'themes.css') put('library/themes-css', 'tokens', `${SKILLS}/${skill}/assets/${f}`);
      else if (f.endsWith('.md')) put(`template/${f.slice(0, -3)}`, 'template', `${SKILLS}/${skill}/assets/${f}`);
    }
  }
  const rules = new Map(JSON.parse(readFileSync(`${repo}research/rules.json`, 'utf8')).map((r) => [r.id, r]));
  return { guides, rules };
}

// Rules are short and guides are long, so each group is ranked on its own.
export function search({ guides, rules }, query) {
  const words = query.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1);
  const score = (title, body) => words.reduce((n, w) => n + (title.toLowerCase().includes(w) ? 5 : 0) + Math.min(body.toLowerCase().split(w).length - 1, 4), 0);
  const best = (list, limit) => list.filter((x) => x.score > 0).sort((a, b) => b.score - a.score || a.id.localeCompare(b.id)).slice(0, limit).map(({ score: _, ...x }) => x);
  return [
    ...best([...guides.values()].map((g) => ({ id: g.id, kind: g.kind, title: g.title, score: score(`${g.id} ${g.title}`, ['example', 'piece'].includes(g.kind) ? '' : g.text) })), 10),
    ...best([...rules.values()].map((r) => ({ id: r.id, kind: 'rule', title: r.rule, score: score(`${r.id} ${r.rule}`, '') })), 4),
  ];
}
