#!/usr/bin/env node
// node build.mjs [id ...] [--assets https://your.host/email/] [--out folder]
// Builds assets/templates/<id>.mjs into <out>/<id>/: email.html, email.txt, subject.txt and any .ics.
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { render } from './lib.mjs';

export const SKILL = fileURLToPath(new URL('../', import.meta.url));
export const TEMPLATES = join(SKILL, 'assets/templates');
// A reserved address: put your own host here. It must hold the pictures/ and fonts/ folders.
export const ASSETS = 'https://example.com/email/';

export const ids = () => readdirSync(TEMPLATES).filter((f) => f.endsWith('.mjs')).map((f) => f.slice(0, -4)).sort();
export const load = async (id) => (await import(pathToFileURL(join(TEMPLATES, `${id}.mjs`)))).default;

export async function build(id, { assets = ASSETS, out = join(SKILL, 'assets/built') } = {}) {
  const email = await load(id);
  const dir = join(out, id);
  mkdirSync(dir, { recursive: true });
  const files = render(email, assets);
  for (const [name, body] of Object.entries(files)) writeFileSync(join(dir, name), body);
  return { dir, files };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const take = (flag) => {
    const i = args.indexOf(flag);
    return i < 0 ? undefined : args.splice(i, 2)[1];
  };
  const assets = take('--assets');
  const out = take('--out');
  for (const id of args.length ? args : ids()) {
    const { dir, files } = await build(id, { assets, out });
    console.log(`${id}: ${(Buffer.byteLength(files['email.html']) / 1024).toFixed(1)} KB of HTML, in ${dir}`);
  }
}
