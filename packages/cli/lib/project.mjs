// What kind of project this is, and writing into it without ever leaving it.
import { existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';

export class UserError extends Error {}

export const posix = (p) => p.split(path.sep).join('/');
export function isInside(root, target, p = path) {
  const rel = p.relative(root, target);
  return rel !== '' && rel !== '..' && !rel.startsWith(`..${p.sep}`) && !p.isAbsolute(rel);
}

/** The nearest folder that looks like a project, never above the home folder; otherwise where we are. */
export function findRoot(cwd) {
  let dir = path.resolve(cwd);
  for (;;) {
    if (['package.json', '.git', 'index.html'].some((f) => existsSync(path.join(dir, f)))) return dir;
    const up = path.dirname(dir);
    if (up === dir || dir === homedir() || up === homedir()) return path.resolve(cwd);
    dir = up;
  }
}

export function detect(root) {
  const has = (p) => existsSync(path.join(root, p));
  let pkg = {};
  if (has('package.json')) {
    try { pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8').replace(/^\uFEFF/, '')); }
    catch { throw new UserError(`${path.join(root, 'package.json')} is not valid JSON.`); }
  }
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  const framework = deps.next ? 'next' : deps.astro ? 'astro' : deps['@sveltejs/kit'] ? 'sveltekit' : deps.vue || deps.nuxt ? 'vue' : deps.svelte ? 'svelte'
    : deps.react ? 'react' : deps.vite ? 'vite' : 'html';
  const publicDir = framework === 'sveltekit' ? 'static' : framework === 'html' ? '' : 'public';
  const vite = Boolean(deps.vite) || ['astro', 'vue', 'svelte'].includes(framework) && !deps.nuxt;
  return { root, framework, publicDir, vite, react: Boolean(deps.react), ts: has('tsconfig.json'), src: has('src') };
}

/**
 * Turns a path into one that is safe to write: inside the project, not through a link that leads
 * out of it, and not itself a link. --force does not lift any of these.
 */
export function safeTarget(root, target) {
  const full = path.resolve(root, target);
  if (!isInside(root, full)) throw new UserError(`Refusing to write outside the project: ${full}`);
  const realRoot = realpathSync(root);
  const parts = path.relative(root, full).split(path.sep);
  let at = root;
  for (const [i, part] of parts.entries()) {
    at = path.join(at, part);
    let info;
    try { info = lstatSync(at); } catch (e) { if (e.code === 'ENOENT') break; throw e; }
    const last = i === parts.length - 1;
    if (info.isSymbolicLink()) {
      if (last) throw new UserError(`Refusing to write through a link: ${at}`);
      let real;
      try { real = realpathSync(at); } catch { throw new UserError(`Refusing to write through a broken link: ${at}`); }
      if (real !== realRoot && !isInside(realRoot, real)) throw new UserError(`Refusing to write outside the project: ${at} is a link to ${real}`);
      if (!statSync(at).isDirectory()) throw new UserError(`${at} is a file, so nothing can go inside it.`);
    } else if (!last && !info.isDirectory()) throw new UserError(`${at} is a file, so nothing can go inside it.`);
    else if (last && !info.isFile()) throw new UserError(`${at} exists and is not a file.`);
  }
  return full;
}

const TEXT = /\.(js|jsx|ts|tsx|vue|svelte|astro|css|html|txt|json)$/;
// Git on Windows may hand our files back with CRLF. That is not a change by the user.
const same = (file, a, b) => a.equals(b) || (TEXT.test(file) && a.toString().replaceAll('\r\n', '\n') === b.toString().replaceAll('\r\n', '\n'));

/** files: Map of absolute path to Buffer. Adds a status to each, after checking every path. */
export function plan(root, files) {
  return [...files].map(([file, data]) => {
    safeTarget(root, file);
    const status = !existsSync(file) ? 'new' : same(file, readFileSync(file), data) ? 'same' : 'changed';
    return { file, data, status };
  });
}

export function apply(root, steps) {
  for (const { file, data, status } of steps) {
    if (status === 'same') continue;
    safeTarget(root, file);
    mkdirSync(path.dirname(file), { recursive: true });
    safeTarget(root, file);
    if (status === 'new') writeFileSync(file, data, { flag: 'wx' });
    else {
      // Write beside it and rename, so a link put there in the meantime is replaced, not followed.
      const temp = `${file}.${process.pid}.tmp`;
      writeFileSync(temp, data, { flag: 'wx' });
      try { renameSync(temp, file); } catch (e) { rmSync(temp, { force: true }); throw e; }
    }
  }
}
