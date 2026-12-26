#!/usr/bin/env node
// Reports which design gates are complete. Read-only.
// Usage: node gates.mjs [project-folder] [--require <gate-number>]
// Exit code 1 if a required gate is open, 2 if it was called wrongly.
// It checks that the files are filled in. It cannot tell who wrote decision.md.
import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const MODES = ['product', 'marketing', 'editorial', 'luxury'];
// The (?!\*) stops an empty "**Name:**" from matching with its own asterisks as the value.
const field = (text, name) => new RegExp(`^[ \\t]*(?:[-*][ \\t]+)?\\**${name}\\**:\\**(?!\\*)[ \\t]*(\\S.*)$`, 'mi').exec(text)?.[1].trim();

export function inspect(root) {
  const read = (p) => (existsSync(join(root, p)) ? readFileSync(join(root, p), 'utf8') : null);
  const gate = (n, name, file, test) => {
    const text = read(file);
    const problems = text === null ? ['file is missing'] : test(text);
    if (text && /\{\{[^}]*\}\}/.test(text)) problems.push('template placeholders are left');
    return { n, name, file, ok: !problems.length, problems };
  };
  // Front matter at the very start, with at least one line under colors:
  const isIdentity = (t) => t !== null && /^\uFEFF?---\r?\n(?:(?!---).*\r?\n)*?colors:.*\r?\n[ \t]+\S/.test(t);
  const identity = isIdentity(read('DESIGN.md')) ? 'DESIGN.md' : 'design/DESIGN.md';
  return [
    gate(1, 'Brief', 'design/brief.md', (t) => {
      const mode = field(t, 'Mode')?.toLowerCase();
      return [!MODES.includes(mode) && `Mode must be one of ${MODES.join(', ')}`, !field(t, 'Audience') && 'Audience is empty', !field(t, 'One job') && 'One job is empty'].filter(Boolean);
    }),
    gate(2, 'References', 'design/references.md', (t) => {
      const takes = t.split('\n').filter((line) => field(line, 'Take')).length;
      return takes < 5 ? [`${takes} references with a filled "Take:" line, needs at least 5`] : [];
    }),
    gate(3, 'Directions', 'design/directions.md', (t) => {
      const problems = [];
      const parts = t.split(/^## Direction /m).slice(1);
      if (parts.length < 3) problems.push(`${parts.length} directions, needs 3`);
      parts.forEach((p, i) => {
        const value = field(p, 'Sample');
        const sample = /\]\(([^)\s]+)\)/.exec(value ?? '')?.[1] ?? value?.replace(/^[[`(<]+|[\]`)>]+$/g, '');
        const full = sample && resolve(root, dirname('design/directions.md'), sample);
        // Compare real paths, so a symlink cannot lead out of the project either.
        const path = full && existsSync(full) && relative(realpathSync(root), realpathSync(full));
        if (!path || /^\.\.(?:[\\/]|$)/.test(path) || isAbsolute(path) || !statSync(full).isFile()) problems.push(`direction ${i + 1} has no rendered sample file`);
      });
      return problems;
    }),
    gate(4, 'Human choice', 'design/decision.md', (t) => ['Chosen', 'Chosen by', 'Their words'].filter((k) => !field(t, k)).map((k) => `${k} is empty`)),
    gate(5, 'Visual system', identity, (t) => (isIdentity(t) ? [] : ['no design tokens in the front matter'])),
    gate(6, 'Storyboard', 'design/storyboard.md', (t) => {
      const parts = t.split(/^## /m).slice(1);
      const thin = parts.filter((p) => ['Purpose', 'Phone', 'Motion'].some((k) => !field(p, k)));
      return parts.length ? thin.map((p) => `section "${p.split('\n')[0].trim()}" needs Purpose, Phone and Motion`) : ['no sections'];
    }),
  ];
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const args = process.argv.slice(2);
  const at = args.indexOf('--require');
  const need = at >= 0 ? Number(args[at + 1]) : 0;
  if (args.some((a) => a.startsWith('--') && a !== '--require') || (at >= 0 && ![1, 2, 3, 4, 5, 6].includes(need))) {
    console.error('Usage: node gates.mjs [project-folder] [--require <gate-number 1-6>]');
    process.exit(2);
  }
  const root = resolve(args.find((a, i) => !a.startsWith('--') && (at < 0 || i !== at + 1)) ?? '.');
  const gates = inspect(root);
  for (const g of gates) console.log(`${g.ok ? 'done' : 'open'}  ${g.n}. ${g.name}  ${g.file}${g.ok ? '' : `\n      ${g.problems.join('\n      ')}`}`);
  const blocked = gates.find((g) => g.n <= need && !g.ok);
  if (blocked) console.log(`\nStop: gate ${blocked.n} (${blocked.name}) is not complete.`);
  process.exit(blocked ? 1 : 0);
}
