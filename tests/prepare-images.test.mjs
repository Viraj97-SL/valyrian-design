import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { SKILLS, project, run } from './helpers.mjs';

const SCRIPT = join(SKILLS, 'design-review/scripts/prepare-images.mjs');
const HAS_FFMPEG = spawnSync('ffmpeg', ['-version']).status === 0;
const ffmpeg = (...args) => {
  const result = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  return result;
};
// The average colour of a file as ffmpeg reads it back.
const colour = (file) => [...spawnSync('ffmpeg', ['-loglevel', 'error', '-i', file, '-vf', 'scale=1:1:flags=area', '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']).stdout];
const near = (actual, expected, label) => assert.ok(expected.every((v, i) => Math.abs(actual[i] - v) <= 30), `${label}: ${actual} is not near ${expected}`);
const size = (file) => spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', file], { encoding: 'utf8' }).stdout.trim();

// An EXIF block saying "turn me a quarter clockwise" and holding a GPS position.
function withExif(jpeg) {
  const tiff = Buffer.alloc(8 + 2 + 2 * 12 + 4 + 2 + 12 + 4);
  tiff.write('II*\0', 0, 'latin1');
  tiff.writeUInt32LE(8, 4);
  tiff.writeUInt16LE(2, 8);
  const entry = (at, tag, type, count, value) => { tiff.writeUInt16LE(tag, at); tiff.writeUInt16LE(type, at + 2); tiff.writeUInt32LE(count, at + 4); tiff.writeUInt32LE(value, at + 8); };
  entry(10, 0x0112, 3, 1, 6);
  entry(22, 0x8825, 4, 1, 38);
  tiff.writeUInt16LE(1, 38);
  entry(40, 0x0001, 2, 2, 0x4e);
  const body = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), tiff, Buffer.from('SECRET-PLACE')]);
  const head = Buffer.from([0xff, 0xe1, 0, 0]);
  head.writeUInt16BE(body.length + 2, 2);
  return Buffer.concat([jpeg.subarray(0, 2), head, body, jpeg.subarray(2)]);
}

test('prepare-images: bad calls exit 2', (t) => {
  const dir = project(t, { 'photos/a.jpg': 'x', 'photos/a.png': 'x', 'empty/notes.txt': 'x', 'one/a.jpg': 'x' });
  for (const args of [[], [join(dir, 'missing')], [join(dir, 'empty')], [join(dir, 'photos')], [join(dir, 'one'), '--focus', 'a.jpg=2,0'], [join(dir, 'one'), '--focus', 'b.jpg=0,0'], [join(dir, 'one'), '--out', join(dir, 'one')], [join(dir, 'one'), '--quality', '1']]) {
    assert.equal(run(SCRIPT, args).status, 2, args.join(' '));
  }
});

test('prepare-images: says what to install when there is no tool', (t) => {
  const dir = project(t, { 'photos/a.jpg': 'x' });
  const result = spawnSync(process.execPath, [SCRIPT, join(dir, 'photos')], { encoding: 'utf8', cwd: dir, env: { PATH: '' } });
  assert.equal(result.status, 3, result.stderr);
  assert.match(result.stderr, /npm i -D sharp[\s\S]*install ffmpeg/);
  assert.ok(!existsSync(join(dir, 'photos-web')));
});

test('prepare-images: crops, turns upright, strips location and leaves originals alone', (t) => {
  if (!HAS_FFMPEG) return t.skip('ffmpeg is not installed');
  const dir = project(t, { 'photos/.keep': '' });
  const photos = join(dir, 'photos');
  // Red on the left, blue on the right.
  ffmpeg('-f', 'lavfi', '-i', 'color=c=0xc02020:s=800x600', '-f', 'lavfi', '-i', 'color=c=0x2020c0:s=800x600', '-filter_complex', 'hstack', '-frames:v', '1', join(photos, 'Two Halves.jpg'));
  // Stored landscape (green over yellow) but tagged to be turned a quarter clockwise.
  ffmpeg('-f', 'lavfi', '-i', 'color=c=0x20a020:s=800x300', '-f', 'lavfi', '-i', 'color=c=0xd0d020:s=800x300', '-filter_complex', 'vstack', '-frames:v', '1', join(photos, 'phone.jpg'));
  writeFileSync(join(photos, 'phone.jpg'), withExif(readFileSync(join(photos, 'phone.jpg'))));
  const before = readdirSync(photos).map((n) => [n, readFileSync(join(photos, n)).toString('base64')]);

  const out = join(dir, 'out');
  const result = run(SCRIPT, [photos, '--out', out, '--tool', 'ffmpeg', '--widths', '320,640', '--phone-widths', '200,2000', '--focus', 'Two Halves.jpg=1,0.5', '--base', 'img']);
  if (result.status === 3) return t.skip('this ffmpeg has no usable encoder');
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.deepEqual(readdirSync(photos).map((n) => [n, readFileSync(join(photos, n)).toString('base64')]), before);

  const made = readdirSync(out);
  for (const file of made) assert.ok(!/SECRET-PLACE|Exif/.test(readFileSync(join(out, file)).toString('latin1')), `${file} kept metadata`);
  const manifest = JSON.parse(readFileSync(join(out, 'images.json'), 'utf8'));
  const [halves, turned] = manifest.images;
  // The phone crop follows the focal point to the blue side, and is never wider than the source allows.
  assert.equal(halves.crops.phone.box.left, 1600 - halves.crops.phone.box.width);
  assert.deepEqual(halves.crops.phone.files.map((f) => f.width), [200, 480]);
  const formats = ['avif', 'webp'].filter((f) => made.some((n) => n.endsWith(`.${f}`)));
  for (const format of formats) {
    assert.equal(size(join(out, `two-halves-wide-640.${format}`)), '640,360', format);
    near(colour(join(out, `two-halves-phone-200.${format}`)), [32, 32, 192], format);
  }
  // Turned upright, so 600 wide and 800 tall, with yellow on the left.
  assert.deepEqual([turned.width, turned.height], [600, 800]);
  const corner = spawnSync('ffmpeg', ['-loglevel', 'error', '-i', join(out, `phone-phone-200.${formats.at(-1)}`), '-vf', 'crop=20:20:0:0,scale=1:1', '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']).stdout;
  near([...corner], [208, 208, 32], 'orientation');

  const html = readFileSync(join(out, 'pictures.html'), 'utf8');
  assert.match(html, /<source media="\(max-width: 700px\)" type="image\/(avif|webp)" srcset="img\/two-halves-phone-200\.(avif|webp) 200w, /);
  assert.match(html, /<img class="ph-two-halves" src="img\/two-halves-wide-640\.webp" width="640" height="360" alt="" loading="lazy"/);
  assert.match(html, /url\(data:image\/webp;base64,/);
});
