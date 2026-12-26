#!/usr/bin/env node
// Writes registry.json and the React wrappers it points at, so `shadcn add owner/repo/<id>` works
// from GitHub. Use --check to fail when they are out of date.
//
// shadcn reads every file from GitHub as UTF-8 text, so images and fonts would arrive broken.
// Only pieces whose runtime is all text are listed. Their still.webp (the picture shown without
// WebGL) is left out; `valyrian-design add` brings it.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { usesShared } from './lib/add.mjs';
import { loadCatalog, PIECES } from './lib/catalog.mjs';
import { posix } from './lib/project.mjs';
import { componentName, wrapper } from './lib/wrappers.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const WRAPPERS = 'packages/cli/shadcn';

export const eligible = (piece) => piece.tsx !== null && piece.files.every((f) => f === 'still.webp' || /\.(js|txt)$/.test(f));

export function registry() {
  const files = new Map(), items = [];
  const inRepo = (file) => posix(path.relative(ROOT, file));
  const runtime = (from, to) => ({ path: inRepo(from), type: 'registry:file', target: `~/public/valyrian/${to}` });
  for (const piece of [...loadCatalog().values()].filter((i) => i.kind === 'piece' && eligible(i))) {
    const name = componentName(piece.id);
    for (const [file, text] of Object.entries(wrapper(piece, { framework: 'next', base: '/valyrian', flavour: 'react-ts' }))) files.set(`${WRAPPERS}/${file}`, text);
    items.push({
      name: piece.id,
      type: 'registry:component',
      title: piece.title,
      description: piece.what,
      categories: [piece.category, ...(piece.job ? [piece.job] : [])],
      docs: `Import { ${name} } from your components folder, under valyrian/${name}, and give it a box with a width and a height.${usesShared(piece) ? ' three.js arrives as public/valyrian/_shared/three.module.min.js, shared by all pieces; you do not need the npm package.' : ''} Without WebGL the piece has no picture to show: run "npx github:Viraj97-SL/valyrian-design add ${piece.id} --force" to get it.`,
      files: [
        ...[`${name}.tsx`, `${name}View.tsx`].map((f) => ({ path: `${WRAPPERS}/${f}`, type: 'registry:component', target: `@components/valyrian/${f}` })),
        ...piece.files.filter((f) => f !== 'still.webp').map((f) => runtime(piece.dir + f, `${piece.id}/${f}`)),
        // three.js goes beside the pieces, not through npm: the runtime imports it by a relative
        // path and no bundler touches it. Every item lists the same two targets, so a second
        // piece finds them there already.
        ...(usesShared(piece) ? readdirSync(`${PIECES}_shared`, { withFileTypes: true }).filter((d) => d.isFile()).map((d) => d.name).sort().map((f) => runtime(`${PIECES}_shared/${f}`, `_shared/${f}`)) : []),
      ],
    });
  }
  const json = { $schema: 'https://ui.shadcn.com/schema/registry.json', name: 'valyrian-design', homepage: 'https://github.com/Viraj97-SL/valyrian-design', items };
  files.set('registry.json', `${JSON.stringify(json, null, 2)}\n`);
  return files;
}

/** Names of files that are missing, out of date or no longer wanted. */
export function stale(files = registry()) {
  const old = existsSync(ROOT + WRAPPERS) ? readdirSync(ROOT + WRAPPERS).map((f) => `${WRAPPERS}/${f}`).filter((f) => !files.has(f)) : [];
  return [...old, ...[...files].filter(([f, text]) => !existsSync(ROOT + f) || readFileSync(ROOT + f, 'utf8').replaceAll('\r\n', '\n') !== text).map(([f]) => f)];
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const files = registry(), out = stale(files);
  if (process.argv.includes('--check')) {
    if (out.length) { console.error(`Out of date: ${out.join(', ')}\nRun: node packages/cli/build-registry.mjs`); process.exitCode = 1; }
  } else {
    mkdirSync(ROOT + WRAPPERS, { recursive: true });
    for (const f of out.filter((x) => !files.has(x))) rmSync(ROOT + f);
    for (const [f, text] of files) writeFileSync(ROOT + f, text);
    console.log(`registry.json: ${JSON.parse(files.get('registry.json')).items.length} pieces`);
  }
}
