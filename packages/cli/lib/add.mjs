// Works out every file an "add" would write, before anything is written.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { chartFiles, worlds, worldsIn } from './charts.mjs';
import { LIBRARY, PIECES, read } from './catalog.mjs';
import { isInside, posix, safeTarget, UserError } from './project.mjs';
import { themeCss, themeFonts } from './themes.mjs';
import { chartSnippet, chartWrapper, flavour, snippet, wrapper } from './wrappers.mjs';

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

/** The worlds of a stylesheet that an earlier add wrote and nobody has edited since; otherwise null. */
function installedWorlds(chart, file) {
  if (!existsSync(file)) return null;
  const css = readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
  const held = worldsIn(css);
  if (!held) return null;
  const again = chartFiles(chart, { world: held[0], also: held }).get('_themes/worlds.css');
  return again?.toString() === css ? held : null;
}

export function planAdd(items, names, { project, cwd, to, flag, theme }) {
  const files = new Map(), notes = [], snippets = [];
  // Files we wrote ourselves and may widen without --force.
  const ours = new Set();
  const shown = new Set();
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
    if (!item) throw new UserError(`No piece, chart, site, template, pattern or theme called "${name}". Try: valyrian-design search <words>`);
    if (item.kind === 'chart') {
      const dir = path.join(at.served, 'charts');
      if (theme && !item.themed) notes.push(`${item.id} is drawn by hand in its own material, so --theme does not apply to it.`);
      if (theme && item.themed && !worlds(item.assets).includes(theme)) throw new UserError(`No world "${theme}". There are: ${worlds(item.assets).join(', ')}`);
      const css = path.join(dir, '_themes', 'worlds.css');
      const world = (item.themed && theme) || item.world;
      if (item.themed) shown.add(world);
      const held = item.themed ? installedWorlds(item, css) : null;
      if (held) ours.add(css);
      for (const [f, data] of chartFiles(item, { world, also: [...shown, ...(held ?? [])] })) put(path.join(dir, f), data);
      const own = { ...ctx, flavour: kindOfWrapper };
      if (kindOfWrapper.startsWith('react')) for (const [file, text] of Object.entries(chartWrapper(item, own))) put(path.join(project.root, at.components, file), text);
      else if (kindOfWrapper !== 'html') notes.push(`Charts have a React component only. In ${project.framework}, call mount() as in the plain HTML lines.`);
      const look = item.themed && world !== item.world ? `\nTo use the ${world} world, pass theme: '${world}' to mount.` : '';
      snippets.push({ id: item.id, text: chartSnippet(item, own, exists) + look });
    } else if (item.kind === 'piece') {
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
  return { files, notes, snippets, at, ours, flavour: kindOfWrapper };
}
