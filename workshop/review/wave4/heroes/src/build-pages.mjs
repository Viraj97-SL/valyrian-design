// Writes each hero's index.html from its own html(), so the page is complete before any script runs.
// tests/heroes.test.mjs fails if a page is out of date.  Usage: node build-pages.mjs [id ...]
import { existsSync, writeFileSync } from 'node:fs';
const assets = new URL('../../../../../plugins/valyrian-design/skills/design-pieces/assets/', import.meta.url);
export const HEROES = {
  'hero-paint-room': 'Limewell Paint', 'hero-ferry-window': 'Skerrow Ferries', 'hero-cider-flight': 'Hollin Yard Cider',
  'hero-move-sentence': 'Tallowby Removals', 'hero-joiner-bench': 'Orrin and Vale, joiners',
};
export async function page(id) {
  const piece = await import(new URL(`${id}/${id}.js`, assets));
  return `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${HEROES[id]}</title>
<link rel="stylesheet" href="./hero-kit.css">
<link rel="stylesheet" href="./${id}.css">
<style>html,body{margin:0}#stage{height:100vh;height:100svh}</style>
</head>
<body>
<main id="stage" data-piece>${piece.html()}</main>
<script type="module">
import { mount } from './${id}.js';
const stage = document.getElementById('stage');
stage.piece = mount(stage);
</script>
</body>
</html>
`;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  for (const id of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(HEROES)) {
    if (!existsSync(new URL(`${id}/${id}.js`, assets))) continue;
    writeFileSync(new URL(`${id}/index.html`, assets), await page(id));
    console.log('wrote', id);
  }
}
