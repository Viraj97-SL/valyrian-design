// Rebuilds echarts.min.js from the pinned lock file, in a temporary folder.
//   node build.mjs          write the bundle, licences and BUILD.json
//   node build.mjs --check  rebuild and compare with what is committed
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const here = fileURLToPath(new URL('.', import.meta.url));
const work = mkdtempSync(join(tmpdir(), 'echarts-build-'));
try {
  for (const f of ['package.json', 'package-lock.json', 'entry.js']) copyFileSync(join(here, f), join(work, f));
  execFileSync('npm', ['ci', '--no-audit', '--no-fund', '--loglevel=error'], { cwd: work, stdio: 'inherit' });
  execFileSync(join(work, 'node_modules/.bin/esbuild'), [
    'entry.js', '--bundle', '--minify', '--format=esm', '--target=es2020', '--legal-comments=none',
    '--define:process.env.NODE_ENV="production"', '--outfile=out.js', '--log-level=warning',
    '--banner:js=/* Apache ECharts 6.1.0 (Apache-2.0) with zrender 6.1.0 (BSD-3-Clause), tree-shaken. See LICENSE and NOTICE. */',
  ], { cwd: work, stdio: 'inherit' });
  const code = readFileSync(join(work, 'out.js'));
  const info = {
    echarts: '6.1.0', zrender: '6.1.0', esbuild: '0.25.12',
    bytes: code.length, gzipBytes: gzipSync(code, { level: 9 }).length,
    sha256: createHash('sha256').update(code).digest('hex'),
  };
  if (process.argv.includes('--check')) {
    if (!readFileSync(join(here, 'echarts.min.js')).equals(code)) throw new Error('echarts.min.js differs from a fresh build');
    console.log('echarts.min.js matches', info.sha256);
  } else {
    const pkg = (name, file) => readFileSync(join(work, 'node_modules', name, file), 'utf8').trim();
    writeFileSync(join(here, 'echarts.min.js'), code);
    writeFileSync(join(here, 'LICENSE'), [
      pkg('echarts', 'LICENSE'), '='.repeat(72), 'zrender', '='.repeat(72), pkg('zrender', 'LICENSE'),
      '='.repeat(72), 'tslib', '='.repeat(72), pkg('tslib', 'LICENSE.txt'), '',
    ].join('\n\n'));
    writeFileSync(join(here, 'NOTICE'), `${pkg('echarts', 'NOTICE')}\n`);
    writeFileSync(join(here, 'BUILD.json'), `${JSON.stringify(info, null, 2)}\n`);
    console.log(info);
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
