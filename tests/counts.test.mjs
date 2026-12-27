import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { catalog, pieces } from '../scripts/build-showcase.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (p) => readFileSync(root + p, 'utf8');
const LIB = 'plugins/valyrian-design/skills/design-library';

test('the numbers in the README match the repository', () => {
  const readme = read('README.md');
  const items = catalog();
  const of = (skill) => items.filter((i) => i.skill === skill).length;
  const fonts = readdirSync(`${root}${LIB}/fonts`).filter((f) => f.endsWith('-OFL.txt')).length;
  const kit = JSON.parse(read('plugins/valyrian-react-kit/index.json')).components.length;
  for (const claim of [`${pieces().length} interactive pieces`, `${of('design-patterns')} flat page parts`, `${of('design-templates')} flat pages, for structure`, `${fonts} open-licence font families`, `${kit} React and Tailwind components`]) assert.ok(readme.includes(claim), `README should say "${claim}"`);
});

test('one version number everywhere', () => {
  const version = JSON.parse(read('plugins/valyrian-design/.claude-plugin/plugin.json')).version;
  const skills = 'plugins/valyrian-design/skills';
  for (const s of readdirSync(root + skills)) assert.ok(read(`${skills}/${s}/SKILL.md`).includes(`version: "${version}"`), `${s}/SKILL.md`);
  assert.equal(JSON.parse(read('packages/mcp-server/package.json')).version, version, 'mcp-server');
  assert.ok(read('packages/mcp-server/server.mjs').includes(`version: '${version}'`), 'server.mjs');
  assert.ok(read('integrations/spec-kit/extension.yml').includes(`version: "${version}"`), 'extension.yml');
  assert.ok(read('CHANGELOG.md').includes(`## ${version}\n`), 'CHANGELOG.md');
});

test('files shared by copying are the same in every piece that has them', () => {
  const dir = 'plugins/valyrian-design/skills/design-pieces/assets/';
  for (const name of ['stage-option.js', 'cta-kit.js', 'marquee.js', 'drive.js']) {
    const texts = readdirSync(root + dir).filter((d) => existsSync(`${root}${dir}${d}/${name}`)).map((d) => read(`${dir}${d}/${name}`));
    assert.ok(texts.length > 1, name);
    assert.equal(new Set(texts).size, 1, `${name} differs between pieces`);
  }
});
