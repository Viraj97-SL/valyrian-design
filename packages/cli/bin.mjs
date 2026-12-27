#!/usr/bin/env node
// valyrian-design: put a piece, chart, theme or page into a real project. No dependencies, no network.
import { realpathSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { planAdd } from './lib/add.mjs';
import { findItem, loadCatalog, searchItems, summary } from './lib/catalog.mjs';
import { doctor } from './lib/doctor.mjs';
import { apply, detect, findRoot, plan, posix, UserError } from './lib/project.mjs';
import { FORMATS, renderTheme } from './lib/themes.mjs';

export const HELP = `valyrian-design: pieces, charts, themes and pages for your project

  list [--category <name>] [--json]   everything, or one category (Button, Chart, Theme...)
  search <words...> [--json]          find by name, tag or use
  info <id> [--json]                  what it is, and what it will copy
  add <id...> [--to <dir>] [--react|--vue|--svelte|--html] [--dry-run] [--force]
      [--theme <world>]               another look for an ECharts chart
  prompt <id>                         the prompt that describes how a piece was made
  theme <id> [--format ${FORMATS.join('|')}]
  doctor [--to <dir>]                 check that added files, fonts and three.js resolve

Ids can be written plainly (wax-seal) or with their kind (theme/tide-table).
add never overwrites a file you changed without --force, and never writes outside your project.`;

const OPTIONS = {
  category: { type: 'string' }, theme: { type: 'string' }, json: { type: 'boolean' }, to: { type: 'string' }, format: { type: 'string' },
  react: { type: 'boolean' }, vue: { type: 'boolean' }, svelte: { type: 'boolean' }, html: { type: 'boolean' },
  'dry-run': { type: 'boolean' }, force: { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
};
const WORD = { new: 'add', same: 'keep', changed: 'replace' };

export function main(argv, { cwd = process.cwd(), out = (s) => process.stdout.write(`${s}\n`), err = (s) => process.stderr.write(`${s}\n`) } = {}) {
  try {
    const { values: opt, positionals: [command, ...args] } = parseArgs({ args: argv, options: OPTIONS, allowPositionals: true });
    if (!command || command === 'help' || opt.help) { out(HELP); return 0; }
    const items = loadCatalog();
    const one = (id) => {
      const item = id && findItem(items, id);
      if (!item) throw new UserError(id ? `Nothing called "${id}". Try: valyrian-design search <words>` : `${command} needs an id.`);
      return item;
    };
    const table = (list) => {
      if (opt.json) return out(JSON.stringify(list.map(summary), null, 2));
      const width = Math.max(0, ...list.map((i) => i.id.length));
      for (const i of list) out(`${i.id.padEnd(width)}  ${i.category.padEnd(13)}  ${i.title}${i.job ? `: ${i.job.toLowerCase()}` : ''}`);
    };

    if (command === 'list') {
      const want = opt.category?.toLowerCase();
      const list = [...items.values()].filter((i) => !want || [i.category, i.kind].some((c) => c.toLowerCase() === want || `${c.toLowerCase()}s` === want));
      if (!list.length) throw new UserError(`No category "${opt.category}". There are: ${[...new Set([...items.values()].map((i) => i.category))].join(', ')}`);
      table(list);
    } else if (command === 'search') {
      if (!args.length) throw new UserError('search needs some words.');
      const hits = searchItems(items, args.join(' ')).slice(0, 15);
      if (!hits.length) { out(opt.json ? '[]' : 'Nothing found. Try fewer or plainer words, or: valyrian-design list'); return 0; }
      table(hits);
    } else if (command === 'info') {
      const i = one(args[0]);
      const chart = i.kind === 'chart' && { data: i.data, 'code size': `${i.sizeKb} kB gzip (${i.sizeNote})`, 'not when': i.notWhen, ...(i.themed && { world: i.world }) };
      const info = { ...summary(i), ...(i.touch && { touch: i.touch, technique: i.tech }), ...chart, ...(i.files && { files: i.files }) };
      if (opt.json) out(JSON.stringify(info, null, 2));
      else out(Object.entries(info).filter(([, v]) => v.length).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`).join('\n'));
    } else if (command === 'prompt') {
      const i = one(args[0]);
      if (!i.prompt) throw new UserError(`Only pieces, sites and charts come with a prompt. "${i.id}" is a ${i.kind}.`);
      out(i.prompt);
    } else if (command === 'theme') {
      const i = args[0] && (items.get(`theme/${args[0].replace(/^theme\//, '')}`));
      if (!i) throw new UserError(args[0] ? `No theme called "${args[0]}". Try: valyrian-design list --category theme` : 'theme needs an id.');
      if (opt.format && !FORMATS.includes(opt.format)) throw new UserError(`Unknown format "${opt.format}". Use one of: ${FORMATS.join(', ')}`);
      out(renderTheme(i.theme, opt.format).trimEnd());
    } else if (command === 'add') {
      if (!args.length) throw new UserError('add needs at least one id.');
      const flags = ['react', 'vue', 'svelte', 'html'].filter((f) => opt[f]);
      if (flags.length > 1) throw new UserError('Pick one of --react, --vue, --svelte and --html.');
      const project = detect(findRoot(cwd));
      const made = planAdd((n) => findItem(items, n), args, { project, cwd, to: opt.to, flag: flags[0], theme: opt.theme });
      const steps = plan(project.root, made.files);
      const short = (s) => posix(path.relative(project.root, s.file));
      out(`Project: ${project.root} (${project.framework})`);
      const changed = steps.filter((s) => s.status === 'changed' && !made.ours.has(s.file));
      if (opt['dry-run']) {
        for (const s of steps) out(`  ${WORD[s.status].padEnd(8)}${short(s)}`);
        out(`Dry run: nothing was written.${changed.length && !opt.force ? ' Without --force the changed files would stop this.' : ''}`);
      } else {
        if (changed.length && !opt.force) throw new UserError(`These files exist and differ, so nothing was written:\n${changed.map((s) => `  ${short(s)}`).join('\n')}\nUse --force to replace them.`);
        apply(project.root, steps);
        const count = (w) => steps.filter((s) => s.status === w).length;
        for (const s of steps) if (s.status !== 'same') out(`  ${WORD[s.status].padEnd(8)}${short(s)}`);
        out(`Done: ${count('new')} added, ${count('changed')} replaced, ${count('same')} already there.`);
      }
      for (const n of made.notes) out(`Note: ${n}`);
      for (const s of made.snippets) out(`\n--- ${s.id} ---\n${s.text}`);
    } else if (command === 'doctor') {
      const project = detect(findRoot(cwd));
      const { problems, warnings, ok } = doctor(items, { project, cwd, to: opt.to });
      out(`Project: ${project.root} (${project.framework})`);
      for (const t of ok) out(`  ok      ${t}`);
      for (const t of warnings) out(`  note    ${t}`);
      for (const t of problems) out(`  PROBLEM ${t}`);
      return problems.length ? 1 : 0;
    } else throw new UserError(`Unknown command "${command}".\n\n${HELP}`);
    return 0;
  } catch (e) {
    if (e instanceof UserError || e.code?.startsWith('ERR_PARSE_ARGS')) err(e.message);
    else if (['EACCES', 'EPERM', 'EROFS', 'ENOSPC', 'EEXIST', 'ENOTDIR', 'EISDIR'].includes(e.code)) err(`Could not write: ${e.message}`);
    else throw e;
    return 1;
  }
}

// "list | head" closes our output early. That is not an error.
process.stdout.on('error', (e) => { if (e.code === 'EPIPE') process.exit(0); throw e; });

// npm runs this through a link (or a .cmd file on Windows), so compare real paths.
if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) process.exitCode = main(process.argv.slice(2));
