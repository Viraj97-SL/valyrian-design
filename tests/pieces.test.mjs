import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { get } from 'node:http';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { films, pieces, sites } from '../scripts/build-showcase.mjs';
import { server } from '../scripts/serve.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (p) => readFileSync(root + p, 'utf8');
const OUTSIDE = /(?:src|href)=["']https?:|(?:from|import\(|fetch\()\s*["'`]https?:|url\(["']?https?:/i;

const SHARED_STAGE = 'plugins/valyrian-design/skills/design-pieces/assets/wax-seal/stage-option.js';
test('piece ids are unique', () => { const l = pieces(); assert.equal(new Set(l.map((p) => p.id)).size, l.length); });
for (const p of pieces()) {
  test(`piece ${p.id}: complete, self-contained, a sensible size`, () => {
    assert.ok(p.path.endsWith(`/${p.id}`));
    for (const k of ['title', 'category', 'job', 'what', 'touch', 'tech', 'tags']) assert.ok(p[k]?.length, k);
    assert.match(read(`${p.path}/${p.id}.tsx`), /^'use client';/, 'Next.js needs the directive on the first line');
    assert.ok(p.prompt.length > 600, 'the prompt must describe how to build it');
    for (const f of ['index.html', `${p.id}.js`, `${p.id}.tsx`, 'still.webp']) assert.ok(existsSync(`${root}${p.path}/${f}`), f);
    const files = readdirSync(root + p.path);
    assert.ok(files.reduce((n, f) => n + statSync(`${root}${p.path}/${f}`).size, 0) < 900_000, 'too large');
    for (const f of files.filter((f) => /\.(js|html)$/.test(f))) {
      const text = read(`${p.path}/${f}`);
      assert.doesNotMatch(text, OUTSIDE, f);
      for (const [, u] of text.matchAll(/(?:from\s*|import\(|new URL\()\s*["'](\.\.?\/[^"']+)["']/g)) assert.ok(existsSync(resolve(root, p.path, u)), `${f} needs ${u}`);
    }
    const source = files.filter((f) => f.endsWith('.js')).map((f) => read(`${p.path}/${f}`)).join('\n');
    assert.match(source, /export (?:async )?function mount|export \{[^}]*mount/);
    assert.doesNotMatch(source.replace(/^\s*\*.*$/gm, ''), /[:=]\s*'\.\/[\w-]+\.webp'/, 'resolve files against import.meta.url: a bare address is read from the page');
    assert.match(source, /prefers-reduced-motion/);
    assert.match(source, /destroy/);
    if (p.stage || p.edge) assert.ok(existsSync(`${root}${p.path}/stage-option.js`) && read(`${p.path}/stage-option.js`) === read(`${SHARED_STAGE}`), 'stage-option.js must be the same in every piece');
    if (/font\/woff2|\.woff2/.test(source)) assert.ok(files.some((f) => f.endsWith('-OFL.txt')), 'font licence missing');
  });
}
for (const f of films()) {
  test(`film ${f.id}: two full sets of frames, stills and a light download`, () => {
    for (const set of ['d', 'm']) {
      const frames = readdirSync(`${root}${f.path}/frames/${set}`);
      assert.ok(frames.length >= 100, `${set} has ${frames.length} frames`);
      assert.ok(frames.reduce((n, x) => n + statSync(`${root}${f.path}/frames/${set}/${x}`).size, 0) < 5_500_000, `${set} is too heavy`);
    }
    const page = read(`${f.path}/index.html`);
    assert.doesNotMatch(page, OUTSIDE);
    assert.match(page, /prefers-reduced-motion/);
    for (const [, u] of page.matchAll(/(?:src|href)="([^"#$:]+)"/g)) assert.ok(existsSync(resolve(root, f.path, u)), u);
  });
}
test('the front page points only at files that exist', () => {
  for (const [, u] of read('index.html').matchAll(/(?:src|href|data-prompt)="([^"#:]+)"|url\("([^"]+)"\)/g)) if (u) assert.ok(existsSync(resolve(dirname(`${root}index.html`), u)), u);
});
test('the local server stays inside the repository', async () => {
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
  const status = (path) => new Promise((ok, no) => { get({ host: '127.0.0.1', port: server.address().port, path }, (r) => { r.resume(); ok(r.statusCode); }).on('error', no); });
  try {
    assert.equal(await status('/'), 200);
    assert.equal(await status('/README.md'), 200);
    for (const p of ['/../../etc/passwd', '/%2e%2e/%2e%2e/etc/passwd', '/..%2f..%2fetc/passwd', '/.git/config', '/%00', '/%', '/nothing']) assert.equal(await status(p), 404, p);
  } finally { server.close(); server.closeAllConnections(); }
});
for (const s of sites()) {
  test(`site ${s.id}: complete, self-contained, a sensible size`, () => {
    assert.ok(s.path.endsWith(`/${s.id}`));
    for (const k of ['title', 'industry', 'idea', 'use', 'sections', 'adapt']) assert.ok(s[k]?.length, k);
    assert.ok(s.prompt.length > 1200, 'the prompt must describe how to build it');
    const files = readdirSync(root + s.path, { recursive: true }).filter((f) => statSync(`${root}${s.path}/${f}`).isFile());
    assert.ok(files.reduce((n, f) => n + statSync(`${root}${s.path}/${f}`).size, 0) < 3_300_000, 'too large');
    assert.ok(files.includes('scene.py'), 'the source of the pictures');
    assert.ok(files.filter((f) => f.endsWith('.woff2')).every((f) => files.includes(f.replace(/(-italic)?\.woff2$/, '-OFL.txt'))), 'font licence missing');
    const page = read(`${s.path}/index.html`);
    assert.doesNotMatch(page, OUTSIDE);
    assert.match(page, /prefers-reduced-motion/);
    assert.match(page, /<html lang="en/);
    for (const [, u] of page.matchAll(/(?:src|href)="([^"#$:{]+)"/g)) assert.ok(existsSync(resolve(root, s.path, u)), u);
    assert.ok(existsSync(`${root}showcase/sites/${s.id}.webp`), 'front page picture missing');
  });
}
