// Rebuilds dist/ from the pinned lock file, in a temporary folder.
//   node build.mjs          write the bundles, licences and BUILD.json
//   node build.mjs --check  rebuild and compare with what is committed
// Each entry in entries/ becomes dist/<name>.js. What they share becomes dist/core-*.js,
// so a page with one chart fetches that chart's parts and no others.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const here = fileURLToPath(new URL('.', import.meta.url));
const work = mkdtempSync(join(tmpdir(), 'echarts-build-'));
try {
  for (const f of ['package.json', 'package-lock.json', 'entries']) cpSync(join(here, f), join(work, f), { recursive: true });
  execFileSync('npm', ['ci', '--no-audit', '--no-fund', '--loglevel=error'], { cwd: work, stdio: 'inherit' });
  const names = readdirSync(join(work, 'entries')).filter((f) => f !== '_core.js').sort();
  execFileSync(join(work, 'node_modules/.bin/esbuild'), [
    ...names.map((f) => `entries/${f}`), '--bundle', '--splitting', '--minify', '--format=esm', '--target=es2020', '--legal-comments=none',
    '--define:process.env.NODE_ENV="production"', '--outdir=dist', '--chunk-names=core-[hash]', '--metafile=meta.json', '--log-level=warning',
    '--banner:js=/* Apache ECharts 6.1.0 (Apache-2.0) with zrender 6.1.0 (BSD-3-Clause), tree-shaken. See LICENSE and NOTICE. */',
  ], { cwd: work, stdio: 'inherit' });
  const { outputs } = JSON.parse(readFileSync(join(work, 'meta.json'), 'utf8'));
  const code = (name) => readFileSync(join(work, 'dist', name));
  const sha = (buffer) => createHash('sha256').update(buffer).digest('hex');
  const files = Object.fromEntries(readdirSync(join(work, 'dist')).sort().map((f) => [f, sha(code(f))]));
  // What a page fetches for one entry: the entry and every chunk it reaches.
  const reach = (path, seen = new Set()) => {
    if (seen.has(path)) return seen;
    seen.add(path);
    for (const i of outputs[path].imports) if (i.kind === 'import-statement') reach(i.path, seen);
    return seen;
  };
  const entries = Object.fromEntries(names.map((f) => {
    const got = [...reach(`dist/${f}`)].map((p) => code(basename(p)));
    return [f.replace(/\.js$/, ''), { bytes: got.reduce((s, b) => s + b.length, 0), gzipBytes: got.reduce((s, b) => s + gzipSync(b, { level: 9 }).length, 0) }];
  }));
  if (process.argv.includes('--check')) {
    const there = readdirSync(join(here, 'dist')).sort();
    if (there.join() !== Object.keys(files).join() || there.some((f) => sha(readFileSync(join(here, 'dist', f))) !== files[f])) throw new Error('dist/ differs from a fresh build');
    console.log('dist/ matches a fresh build');
  } else {
    const pkg = (name, file) => readFileSync(join(work, 'node_modules', name, file), 'utf8').trim();
    rmSync(join(here, 'dist'), { recursive: true, force: true });
    mkdirSync(join(here, 'dist'));
    cpSync(join(work, 'dist'), join(here, 'dist'), { recursive: true });
    writeFileSync(join(here, 'LICENSE'), [
      pkg('echarts', 'LICENSE'), '='.repeat(72), 'zrender', '='.repeat(72), pkg('zrender', 'LICENSE'),
      '='.repeat(72), 'tslib', '='.repeat(72), pkg('tslib', 'LICENSE.txt'), '',
    ].join('\n\n'));
    writeFileSync(join(here, 'NOTICE'), `${pkg('echarts', 'NOTICE')}\n`);
    writeFileSync(join(here, 'BUILD.json'), `${JSON.stringify({ echarts: '6.1.0', zrender: '6.1.0', esbuild: '0.25.12', entries, files }, null, 2)}\n`);
    for (const [name, size] of Object.entries(entries)) console.log(name.padEnd(20), Math.round(size.bytes / 1000), 'KB', Math.round(size.gzipBytes / 1000), 'KB gzip');
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
