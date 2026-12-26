import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('../', import.meta.url));
export const FIXTURES = join(ROOT, 'tests/fixtures');
export const SKILLS = join(ROOT, 'plugins/valyrian-design/skills');

export const write = (dir, files) => {
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, name)), { recursive: true });
    writeFileSync(join(dir, name), text);
  }
  return dir;
};
// A temporary folder holding the given files, removed when the test ends.
export const project = (t, files = {}) => {
  const dir = mkdtempSync(join(tmpdir(), 'valyrian-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return write(dir, files);
};
export const run = (script, args, options = {}) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8', cwd: ROOT, ...options });
