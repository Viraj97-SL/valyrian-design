// Works out every file an "add" would write, before anything is written.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { LIBRARY, PIECES, read } from './catalog.mjs';
import { isInside, posix, safeTarget, UserError } from './project.mjs';
import { themeCss, themeFonts } from './themes.mjs';
import { flavour, snippet, wrapper } from './wrappers.mjs';

export const runtimeFile = (piece, file) => readFileSync(piece.dir + file);

export const usesShared = (piece) => piece.files.filter((f) => f.endsWith('.js')).some((f) => read(piece.dir + f).includes('../_shared/'));

/** Where runtime files go, and the address the project serves that folder at. */
export function places(project, { cwd, to }) {
  const { root, publicDir, framework, src } = project;
  const served = to === undefined ? path.join(root, publicDir, 'valyrian') : path.dirname(safeTarget(root, path.resolve(cwd, to, "_")));
  const publicRoot = path.join(root, publicDir);
  const inPublic = served === publicRoot || isInside(publicRoot, served);
  const url = posix(path.relative(inPublic ? publicRoot : root, served));
  const components = framework === 'sveltekit' ? 'src/lib/valyrian' : `${src ? 'src/' : ''}components/valyrian`;
  return { served, base: url ? `/${url}` : '', components, inPublic };
}

const fontLicence = (file) => `${path.basename(file).replace(/(-italic|-latin-ext)?\.woff2$/, '')}-OFL.txt`;

export function planAdd(items, names, { project, cwd, to, flag }) {
  const files = new Map(), notes = [], snippets = [];
  const put = (file, data) => files.set(file, Buffer.isBuffer(data) ? data : Buffer.from(data));
  const copy = (from, file) => put(file, readFileSync(from));
  const at = places(project, { cwd, to });
  const kindOfWrapper = flavour(project, flag);
  if (kindOfWrapper.startsWith('react') && !project.react) notes.push('This project does not list react as a dependency. Install it before using the wrapper.');
  if (!at.inPublic) notes.push(`${posix(path.relative(project.root, at.served))} is outside ${project.publicDir}/, so ${project.framework} will not serve it. Snippets assume it is served at ${at.base || '/'}.`);
  const ctx = { ...project, ...at, flavour: kindOfWrapper };
  const exists = (f) => existsSync(path.join(project.root, f));
  const fonts = (list, dir) => {
    for (const font of list) {
      copy(`${LIBRARY}fonts/${font}`, path.join(dir, 'fonts', font));
      copy(`${LIBRARY}fonts/${fontLicence(font)}`, path.join(dir, 'fonts', fontLicence(font)));
    }
  };

  for (const name of names) {
    const item = typeof name === 'object' ? name : items(name);
    if (!item) throw new UserError(`No piece, site, template, pattern or theme called "${name}". Try: valyrian-design search <words>`);
    if (item.kind === 'piece') {
      for (const f of item.files) put(path.join(at.served, item.id, f), runtimeFile(item, f));
      if (usesShared(item)) for (const f of readdirSync(`${PIECES}_shared`, { withFileTypes: true }).filter((d) => d.isFile()).map((d) => d.name)) copy(`${PIECES}_shared/${f}`, path.join(at.served, '_shared', f));
      for (const [file, text] of Object.entries(wrapper(item, ctx))) put(path.join(project.root, at.components, file), text);
      snippets.push({ id: item.id, text: snippet(item, ctx, exists) });
    } else if (item.kind === 'site') {
      for (const f of item.files) copy(item.dir + f, path.join(at.served, 'sites', item.id, f));
      snippets.push({ id: item.id, text: `A whole site: ${at.base}/sites/${item.id}/index.html\nEvery word, price and person in it is a sample. To make it yours:\n${item.adapt.map((a) => `- ${a}`).join('\n')}\nThe pictures are made by https://github.com/Viraj97-SL/valyrian-design/blob/main/plugins/valyrian-design/skills/design-templates/assets/sites/${item.id}/scene.py` });
    } else if (item.kind === 'theme') {
      const dir = path.join(at.served, 'themes');
      const { css, files: used } = themeFonts(item.theme);
      put(path.join(dir, `${item.id}.css`), `${css}\n\n${themeCss(item.theme)}`);
      fonts(used, dir);
      snippets.push({ id: item.id, text: `<link rel="stylesheet" href="${at.base}/themes/${item.id}.css">\n<html data-theme="${item.id}">` });
    } else {
      const dir = path.join(at.served, 'pages', item.id);
      const used = new Set();
      const page = read(item.file).replace(/\.\.\/\.\.\/design-library\/fonts\/([\w-]+\.woff2)/g, (_, font) => { used.add(font); return `fonts/${font}`; });
      put(path.join(dir, 'index.html'), page);
      fonts(used, dir);
      snippets.push({ id: item.id, text: `A whole page, to open and then make your own: ${at.base}/pages/${item.id}/index.html\nIts words and figures are samples. Replace them.` });
    }
  }
  return { files, notes, snippets, at, flavour: kindOfWrapper };
}
