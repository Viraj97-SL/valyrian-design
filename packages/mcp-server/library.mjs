// Loads the skill content once at startup. Everything served later is looked up in this
// map by id, so no request can reach a path or an address.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../../', import.meta.url));
const SKILLS = `${repo}plugins/valyrian-design/skills`;

export function loadLibrary() {
  const guides = new Map();
  const put = (id, kind, path) => {
    const text = readFileSync(path, 'utf8');
    const title = kind === 'example' ? `Working page: ${id.split('/')[1]}` : /^# (.+)$/m.exec(text)?.[1] ?? id;
    guides.set(id, { id, kind, title, text });
  };
  for (const skill of ['design-direction', 'design-patterns', 'design-review']) {
    const short = skill.replace('design-', '');
    put(short, 'process', `${SKILLS}/${skill}/SKILL.md`);
    for (const f of readdirSync(`${SKILLS}/${skill}/references`)) {
      if (f.endsWith('.md') && f !== 'rules.md') put(`${short}/${f.slice(0, -3)}`, short === 'patterns' ? 'pattern' : 'guide', `${SKILLS}/${skill}/references/${f}`);
    }
  }
  for (const f of readdirSync(`${SKILLS}/design-patterns/assets`)) {
    if (f.endsWith('.html')) put(`example/${f.slice(0, -5)}`, 'example', `${SKILLS}/design-patterns/assets/${f}`);
  }
  for (const f of readdirSync(`${SKILLS}/design-direction/assets`)) {
    if (f.endsWith('.md')) put(`template/${f.slice(0, -3)}`, 'template', `${SKILLS}/design-direction/assets/${f}`);
  }
  const rules = new Map(JSON.parse(readFileSync(`${repo}research/rules.json`, 'utf8')).map((r) => [r.id, r]));
  return { guides, rules };
}

export function search({ guides, rules }, query, limit = 8) {
  const words = query.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1);
  const score = (title, body) => words.reduce((n, w) => n + (title.toLowerCase().includes(w) ? 5 : 0) + Math.min(body.toLowerCase().split(w).length - 1, 4), 0);
  return [
    ...[...guides.values()].map((g) => ({ id: g.id, kind: g.kind, title: g.title, score: score(`${g.id} ${g.title}`, g.kind === 'example' ? '' : g.text) })),
    ...[...rules.values()].map((r) => ({ id: r.id, kind: 'rule', title: r.rule, score: score(`${r.id} ${r.rule}`, '') })),
  ].filter((x) => x.score > 0).sort((a, b) => b.score - a.score || a.id.localeCompare(b.id)).slice(0, limit)
    .map(({ score: _, ...x }) => x);
}
