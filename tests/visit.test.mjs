import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { test } from 'node:test';
import { FIXTURES, ROOT, SKILLS, project, run } from './helpers.mjs';

const SCRIPT = join(SKILLS, 'design-review/scripts/capture.mjs');
const NO_PLAYWRIGHT = 3;
// Short settling and two positions keep this file under a minute.
const FAST = ['--visit-only', '--scroll', '0,100', '--wait', '100', '--cpu', '1', '--timing', '500'];
const read = (out) => (existsSync(join(out, 'report.json')) ? JSON.parse(readFileSync(join(out, 'report.json'), 'utf8')) : null);

// Not spawnSync: the servers in this file must keep answering while the script runs.
const capture = (page, out, extra = []) => new Promise((done) => {
  const child = spawn(process.execPath, [SCRIPT, page, '--out', out, ...FAST, ...extra], { cwd: ROOT });
  let text = '';
  child.stdout.on('data', (d) => { text += d; });
  child.stderr.on('data', (d) => { text += d; });
  child.on('close', (status) => done({ status, text, report: read(out) }));
});
const fixture = (name) => join(FIXTURES, `visit/${name}.html`);
const listen = async (t, handler) => {
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => { server.closeAllConnections(); server.close(); });
  return `http://127.0.0.1:${server.address().port}`;
};

test('visit: bad options exit 2 before a browser starts', () => {
  for (const extra of [['--budget', 'speed=1'], ['--budget', 'weight=big'], ['--budget'], ['--scroll', '0,120'], ['--cpu', '0'], ['--buget', 'weight=1']]) {
    assert.equal(run(SCRIPT, [fixture('good'), ...extra]).status, 2, extra.join(' '));
  }
});

test('visit: every check', { concurrency: 4 }, async (t) => {
  const out = project(t);
  const first = await capture(fixture('good'), join(out, 'good'), ['--budget', 'weight=500,hosts=0,shift=0.1']);
  if (first.status === NO_PLAYWRIGHT) return t.skip('Playwright is not installed');

  const cases = [
    t.test('a good page passes and leaves its outputs', () => {
      assert.equal(first.status, 0, first.text);
      assert.deepEqual(first.report.errors, []);
      for (const file of ['contact-desktop.jpg', 'contact-phone.jpg', 'summary.md', 'phone-scroll-100.png', 'desktop-first-1000ms.png']) assert.ok(existsSync(join(out, 'good', file)), file);
      const { desktop, phone } = first.report.visit.widths;
      assert.ok(desktop.weight.totalKB > 0 && desktop.weight.heaviest.length > 0);
      assert.ok(phone.frameTime.frames > 0);
      if (first.report.visit.graphics.software) assert.match(readFileSync(join(out, 'good', 'summary.md'), 'utf8'), /Frame times are misleading/);
    }),
    ...[
      ['blank-canvas', [], /canvas #chart is blank or one colour everywhere/],
      ['unreadable', [], /text over a picture reads 1(\.\d+)?:1, needs 4\.5:1.*"High water at six"/],
      ['broken-image', [], /image failed to load: .*missing\.jpg/],
      ['heavy', ['--budget', 'weight=100'], /over budget: weight is \d+ KB, limit 100 KB/],
      ['shift', ['--budget', 'shift=0.1'], /over budget: shift is/],
    ].map(([name, extra, expected]) => t.test(`${name} fails`, async () => {
      const result = await capture(fixture(name), join(out, name), extra);
      assert.equal(result.status, 1, result.text);
      assert.match(result.report.errors.join('\n'), expected);
    })),
    t.test('something lying over part of a heading is not counted as its background', async () => {
      const result = await capture(fixture('covered'), join(out, 'covered'));
      assert.equal(result.status, 0, result.text);
    }),
    t.test('a request to a second server fails the hosts budget', async (st) => {
      const other = await listen(st, (_, res) => { res.setHeader('content-type', 'image/svg+xml'); res.end('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40"/></svg>'); });
      const html = readFileSync(fixture('cross-host'), 'utf8').replace('OTHER', other);
      const page = await listen(st, (_, res) => { res.setHeader('content-type', 'text/html'); res.end(html); });
      const result = await capture(`${page}/`, join(out, 'cross'), ['--budget', 'hosts=0']);
      assert.equal(result.status, 1, result.text);
      assert.match(result.report.errors.join('\n'), /over budget: hosts is 1, limit 0/);
      assert.deepEqual(result.report.visit.widths.desktop.otherHosts.map((h) => h.host), [new URL(other).host]);
    }),
  ];
  await Promise.all(cases);
});
