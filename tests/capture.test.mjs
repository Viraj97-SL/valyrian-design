import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { test } from 'node:test';
import { FIXTURES, ROOT, SKILLS, project, run } from './helpers.mjs';

const SCRIPT = join(SKILLS, 'design-review/scripts/capture.mjs');
const NO_PLAYWRIGHT = 3;
// The visitor pass is tested in visit.test.mjs; here it only needs to run, briefly.
const FAST = ['--scroll', '0', '--wait', '0', '--timing', '0'];

test('capture: bad calls exit 2', () => {
  assert.equal(run(SCRIPT, []).status, 2);
  assert.equal(run(SCRIPT, ['no-such-file.html']).status, 2);
  assert.equal(run(SCRIPT, [join(FIXTURES, 'capture/good.html'), '--out']).status, 2);
});

test('capture: good, bad and clipped pages', (t) => {
  const out = project(t);
  const capture = (name) => {
    const result = run(SCRIPT, [join(FIXTURES, `capture/${name}.html`), '--out', join(out, name), ...FAST]);
    return { ...result, report: existsSync(join(out, name, 'report.json')) && JSON.parse(readFileSync(join(out, name, 'report.json'), 'utf8')) };
  };
  const good = capture('good');
  if (good.status === NO_PLAYWRIGHT) return t.skip('Playwright is not installed');
  assert.equal(good.status, 0, good.stdout + good.stderr);
  assert.deepEqual(good.report.errors, []);
  assert.ok(!good.report.warnings.some((w) => /target-size/.test(w)));
  for (const shot of ['phone-first-screen', 'phone-full', 'tablet-full', 'desktop-full', 'reduced-motion', 'no-script']) assert.ok(existsSync(join(out, 'good', `${shot}.png`)), shot);

  const bad = capture('bad');
  assert.equal(bad.status, 1, bad.stderr);
  const errors = bad.report.errors.join('\n');
  assert.match(errors, /^320px: page scrolls sideways, first cause <div class="wide">/m);
  assert.doesNotMatch(errors, /^390px/m);
  assert.match(errors, /^reduced-motion: 1 content element/m);
  assert.match(errors, /^no-script: 1 content element/m);
  assert.match(errors, /^1 endless animation/m);
  assert.match(bad.report.warnings.join('\n'), /target under 24px: "Close panel"/);

  // Decoration hidden by overflow-x: hidden does not make the page scroll.
  const clipped = capture('clipped');
  assert.equal(clipped.status, 0, clipped.stdout + clipped.stderr);
  assert.match(clipped.report.warnings.join('\n'), /^320px: content wider than the page is cut off/m);
});

test('capture: an error page or a closed port is not reviewed as if it were the site', async (t) => {
  const server = createServer((_, res) => { res.statusCode = 404; res.end('<h1>Not found</h1>'); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/`;
  const out = project(t);
  const capture = () => new Promise((done) => {
    const child = spawn(process.execPath, [SCRIPT, url, '--out', out, ...FAST], { cwd: ROOT });
    let err = '';
    child.stderr.on('data', (d) => { err += d; });
    child.on('close', (status) => done({ status, err }));
  });
  const missing = await capture();
  await new Promise((r) => { server.closeAllConnections(); server.close(r); });
  if (missing.status === NO_PLAYWRIGHT) return t.skip('Playwright is not installed');
  assert.equal(missing.status, 2);
  assert.match(missing.err, /HTTP 404/);
  const closed = await capture();
  assert.equal(closed.status, 2);
  assert.match(closed.err, /Could not open/);
});
