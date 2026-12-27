// Checks that what was added can load: files, fonts, licences and three.js, in the served folder.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { places, runtimeFile, usesShared } from './add.mjs';
import { references } from './charts.mjs';
import { isInside, posix } from './project.mjs';

// Imports, new URL() and the url() helper the pieces share, as far as they are plain strings.
const REFS = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+|\bnew URL\(\s*)["'](\.{1,2}\/[^"'`$]+)["']|(?:\bnew URL\(|\burl\()\s*["'`]?((?:\.\/)?[\w-]+\.(?:webp|woff2|bin|js))["'`]?/g;

const dirs = (dir) => (existsSync(dir) ? readdirSync(dir).filter((d) => statSync(path.join(dir, d)).isDirectory()).sort() : []);
const same = (file, wanted) => readFileSync(file).toString('latin1').replaceAll('\r\n', '\n') === wanted.toString('latin1').replaceAll('\r\n', '\n');

export function doctor(items, { project, cwd, to }) {
  const at = places(project, { cwd, to });
  const problems = [], warnings = [], ok = [];
  const short = (f) => posix(path.relative(project.root, f));
  let found = 0;

  for (const id of dirs(at.served)) {
    const piece = items.get(`piece/${id}`);
    if (!piece) continue;
    found++;
    const dir = path.join(at.served, id), before = problems.length;
    for (const f of piece.files) {
      const file = path.join(dir, f);
      if (!existsSync(file)) problems.push(`${short(file)} is missing. Run: valyrian-design add ${id}`);
      else if (!same(file, runtimeFile(piece, f))) warnings.push(`${short(file)} differs from the library copy. That is fine if you changed it.`);
      if (!existsSync(file) || !f.endsWith('.js')) continue;
      for (const m of readFileSync(file, 'utf8').matchAll(REFS)) {
        const ref = path.resolve(dir, m[1] ?? m[2]);
        if (!isInside(at.served, ref) || !existsSync(ref)) problems.push(`${short(file)} needs ${m[1] ?? m[2]}, which does not resolve.`);
      }
    }
    if (usesShared(piece)) {
      for (const f of ['three.module.min.js', 'three-LICENSE.txt']) if (!existsSync(path.join(at.served, '_shared', f))) problems.push(`${short(path.join(at.served, '_shared', f))} is missing. ${id} needs it.`);
    }
    if (problems.length === before) ok.push(`${id}: files, fonts and imports resolve`);
  }

  const charts = path.join(at.served, 'charts');
  if (existsSync(charts)) {
    const before = problems.length;
    // Every script and stylesheet under charts/ must find what it asks for.
    for (const f of readdirSync(charts, { recursive: true }).map((x) => posix(String(x))).filter((x) => /\.(js|css)$/.test(x))) {
      const file = path.join(charts, f);
      for (const ref of references(f, readFileSync(file, 'utf8'))) {
        const target = path.resolve(path.dirname(file), ref);
        if (!isInside(charts, target) || !existsSync(target)) problems.push(`${short(file)} needs ${ref}, which does not resolve.`);
      }
    }
    for (const id of dirs(charts).filter((d) => items.has(`chart/${d}`))) {
      found++;
      if (problems.length === before) ok.push(`chart ${id}: files and imports resolve`);
    }
  }

  for (const id of dirs(path.join(at.served, 'pages'))) {
    const page = path.join(at.served, 'pages', id, 'index.html');
    if (!existsSync(page)) continue;
    found++;
    const before = problems.length;
    for (const [, font] of readFileSync(page, 'utf8').matchAll(/url\(["']?(fonts\/[\w-]+\.woff2)/g)) {
      if (!existsSync(path.resolve(path.dirname(page), font))) problems.push(`${short(page)} needs ${font}.`);
    }
    if (problems.length === before) ok.push(`page ${id}: fonts resolve`);
  }

  const themes = path.join(at.served, 'themes');
  for (const f of existsSync(themes) ? readdirSync(themes).filter((x) => x.endsWith('.css')) : []) {
    found++;
    const missing = [...readFileSync(path.join(themes, f), 'utf8').matchAll(/url\(["']?(fonts\/[\w-]+\.woff2)/g)].filter(([, u]) => !existsSync(path.join(themes, u)));
    if (missing.length) problems.push(...missing.map(([, u]) => `${short(path.join(themes, f))} needs ${u}.`));
    else ok.push(`theme ${f}: fonts resolve`);
  }

  for (const folder of [path.join(at.served, 'fonts'), ...dirs(at.served).map((d) => path.join(at.served, d))]) {
    if (existsSync(folder) && readdirSync(folder).some((f) => f.endsWith('.woff2')) && !readdirSync(folder).some((f) => f.endsWith('-OFL.txt'))) problems.push(`${short(folder)} has fonts but no licence file.`);
  }

  if (!found) {
    const stray = path.join(project.root, 'valyrian');
    if (project.publicDir && existsSync(stray)) problems.push(`Files are in valyrian/, but ${project.framework} serves ${project.publicDir}/. Move them to ${project.publicDir}/valyrian/.`);
    else warnings.push(`Nothing from valyrian-design found in ${short(at.served) || '.'}.`);
  }
  const config = ['next.config.js', 'next.config.mjs', 'next.config.ts', 'vite.config.js', 'vite.config.ts', 'astro.config.mjs', 'svelte.config.js'].map((f) => path.join(project.root, f)).filter(existsSync);
  for (const f of config) {
    const text = readFileSync(f, 'utf8');
    if ((path.basename(f).startsWith('next') && /\bbasePath\s*:/.test(text)) || (path.basename(f).startsWith('svelte') && /\bbase\s*:/.test(text))) warnings.push(`${short(f)} sets a base path. Pass base="<that path>${at.base}" to each component.`);
    if (/\bpublicDir\s*:/.test(text)) warnings.push(`${short(f)} changes publicDir. Check that ${short(at.served)} is still served.`);
  }
  return { problems, warnings, ok };
}
