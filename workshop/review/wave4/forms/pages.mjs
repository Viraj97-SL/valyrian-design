// Writes each piece's index.html: the plain form is real markup in the page (from html(sample)), then
// the script enhances it. node workshop/review/wave4/forms/pages.mjs [ids]
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
const home = new URL('../../../../plugins/valyrian-design/skills/design-pieces/assets/', import.meta.url);
const ids = process.argv.slice(2);
for (const id of ids.length ? ids : ['stay-diary', 'upload-folder', 'drawer-select', 'choice-sets', 'code-tiles', 'card-counter']) {
  if (!existsSync(new URL(`${id}/demo.html`, new URL('demo/', import.meta.url))) && !existsSync(new URL(`demo/${id}.html`, import.meta.url))) continue;
  const { sample } = JSON.parse(readFileSync(new URL(`${id}/piece.json`, home), 'utf8'));
  const { html } = await import(new URL(`${id}/${id}.js`, home));
  const page = readFileSync(new URL(`demo/${id}.html`, import.meta.url), 'utf8').replace('<!--piece-->', () => `<!--piece-->${html(sample)}<!--/piece-->`);
  writeFileSync(new URL(`${id}/index.html`, home), page);
}
