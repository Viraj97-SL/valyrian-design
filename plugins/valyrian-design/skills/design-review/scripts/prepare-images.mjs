#!/usr/bin/env node
// Turns a folder of large photographs into responsive AVIF and WebP files, with a crop for desktop
// and one for phones, a tiny blurred placeholder and a <picture> snippet. Originals are only read.
// Usage: node prepare-images.mjs <folder> [options]
//   --out <folder>              default: <folder>-web
//   --focus name.jpg=0.3,0.6    the point to keep when cropping, from the left and from the top; repeat per file
//   --widths 640,960,1440,1920,2560      --phone-widths 390,780,1170
//   --ratio 16:9                --phone-ratio 4:5            --phone-max 700 (px, where the phone crop is used)
//   --sizes 100vw               --base images/               (prefix for addresses in the snippet)
//   --tool sharp|ffmpeg         default: sharp if the project has it, otherwise ffmpeg
// Exit code 1 if a file failed, 2 for a bad call, 3 if neither sharp nor ffmpeg can be used.
import { spawnSync } from 'node:child_process';
import { closeSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, readSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const INPUTS = /\.(jpe?g|png|webp|tiff?|avif)$/i;
const USAGE = 'Usage: node prepare-images.mjs <folder> [--out folder] [--focus file.jpg=0.3,0.6] [--widths list] [--phone-widths list] [--ratio 16:9] [--phone-ratio 4:5] [--phone-max 700] [--sizes 100vw] [--base path/] [--tool sharp|ffmpeg]';
const fail = (message, code = 2) => { console.error(code === 2 ? `${message}\n${USAGE}` : message); process.exit(code); };

const options = { '--out': '', '--widths': '640,960,1440,1920,2560', '--phone-widths': '390,780,1170', '--ratio': '16:9', '--phone-ratio': '4:5', '--phone-max': '700', '--sizes': '100vw', '--base': '', '--tool': '' };
const focus = new Map();
let input;
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i += 1) {
  const arg = args[i];
  if (arg === '--focus') {
    const value = args[i += 1] ?? '';
    const match = /^(.+)=([\d.]+),([\d.]+)$/.exec(value);
    const point = match && [Number(match[2]), Number(match[3])];
    if (!point || point.some((n) => !(n >= 0 && n <= 1))) fail(`Bad --focus "${value}". Write it as file.jpg=0.3,0.6 with numbers from 0 to 1.`);
    focus.set(match[1], point);
  } else if (Object.hasOwn(options, arg)) {
    const value = args[i += 1];
    if (value === undefined || value.startsWith('--')) fail(`${arg} needs a value`);
    options[arg] = value;
  } else if (arg.startsWith('--')) fail(`Unknown option ${arg}`);
  else if (input === undefined) input = arg;
  else fail(`Only one folder at a time: ${arg}`);
}
if (!input || !existsSync(input) || !statSync(input).isDirectory()) fail(input ? `Not a folder: ${input}` : 'No folder given');
const widthList = (name) => {
  const list = options[name].split(',').map(Number);
  if (list.some((n) => !Number.isInteger(n) || n < 16)) fail(`${name} takes whole numbers of 16 or more`);
  return list;
};
const ratio = (name) => {
  const [a, b] = options[name].split(':').map(Number);
  if (!(a > 0 && b > 0)) fail(`${name} takes a shape such as 16:9`);
  return a / b;
};
const crops = [
  { name: 'wide', ratio: ratio('--ratio'), widths: widthList('--widths') },
  { name: 'phone', ratio: ratio('--phone-ratio'), widths: widthList('--phone-widths') },
];
const phoneMax = Number(options['--phone-max']);
if (!(phoneMax > 0)) fail('--phone-max takes a width in px');

const source = realpathSync(input);
const out = resolve(options['--out'] || `${resolve(input)}-web`);
if (existsSync(out) && realpathSync(out) === source) fail('--out must not be the folder of originals');

const files = readdirSync(source).filter((n) => INPUTS.test(n) && statSync(join(source, n)).isFile()).sort();
const skipped = readdirSync(source).filter((n) => /\.(heic|heif|gif|bmp|raw|dng|cr2|cr3|nef|arw)$/i.test(n));
if (!files.length) fail(`No JPEG, PNG, WebP, TIFF or AVIF files in ${input}`);
for (const name of focus.keys()) if (!files.includes(name)) fail(`--focus names a file that is not in the folder: ${name}`);
const slug = (name) => name.slice(0, -extname(name).length).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'image';
const slugs = files.map(slug);
const twice = slugs.find((s, i) => slugs.indexOf(s) !== i);
if (twice) fail(`Two files would both be written as "${twice}". Rename one of them.`);

// ---------- the two tools ----------

async function loadSharp() {
  for (const from of [join(process.cwd(), 'noop.js'), join(source, 'noop.js')]) {
    let found;
    try { found = createRequire(from).resolve('sharp'); } catch { continue; }
    try { return (await import(pathToFileURL(found).href)).default; } catch (e) { console.error(`sharp is installed but does not load: ${e.message.split('\n')[0]}`); }
  }
  return null;
}

const sharpTool = (sharp) => ({
  name: 'sharp',
  formats: ['avif', 'webp'],
  async size(file) {
    const { width, height, orientation = 1, hasAlpha } = await sharp(file).metadata();
    return orientation > 4 ? { width: height, height: width, alpha: hasAlpha } : { width, height, alpha: hasAlpha };
  },
  // sharp writes no metadata unless asked, and converts the colours to sRGB.
  async make(file, box, width, height, format, target) {
    const image = sharp(file).rotate().extract(box).resize(width, height, { fit: 'fill' });
    await (format === 'avif' ? image.avif({ quality: 55, effort: 4 }) : image.webp({ quality: 78 })).toFile(target);
  },
  async placeholder(file, box, width, height) {
    return sharp(file).rotate().extract(box).resize(width, height, { fit: 'fill' }).blur(1).webp({ quality: 40 }).toBuffer();
  },
});

// The orientation tag of a JPEG, read here so that every ffmpeg version turns photographs the same way.
function orientation(file) {
  const head = Buffer.alloc(256 * 1024);
  const handle = openSync(file, 'r');
  const length = readSync(handle, head, 0, head.length, 0);
  closeSync(handle);
  if (head.readUInt16BE(0) !== 0xffd8) return 1;
  for (let at = 2; at + 4 <= length && head[at] === 0xff;) {
    const size = head.readUInt16BE(at + 2);
    if (head[at + 1] === 0xe1 && head.toString('latin1', at + 4, at + 10) === 'Exif\0\0') {
      const tiff = at + 10;
      const little = head.toString('latin1', tiff, tiff + 2) === 'II';
      const u16 = (p) => (little ? head.readUInt16LE(p) : head.readUInt16BE(p));
      const u32 = (p) => (little ? head.readUInt32LE(p) : head.readUInt32BE(p));
      const ifd = tiff + u32(tiff + 4);
      if (ifd + 2 > length) return 1;
      for (let i = 0; i < u16(ifd) && ifd + 14 + i * 12 <= length; i += 1) {
        const entry = ifd + 2 + i * 12;
        if (u16(entry) === 0x0112) return u16(entry + 8);
      }
      return 1;
    }
    if (head[at + 1] === 0xda) break;
    at += 2 + size;
  }
  return 1;
}
const TURN = { 2: 'hflip', 3: 'hflip,vflip', 4: 'vflip', 5: 'transpose=0', 6: 'transpose=1', 7: 'transpose=3', 8: 'transpose=2' };

function ffmpegTool() {
  const encoders = spawnSync('ffmpeg', ['-hide_banner', '-encoders'], { encoding: 'utf8' });
  if (encoders.status !== 0 || spawnSync('ffprobe', ['-version']).status !== 0) return null;
  const has = (name) => new RegExp(`^ V\\S* ${name} `, 'm').test(encoders.stdout);
  const av1 = [
    ['libaom-av1', ['-still-picture', '1', '-crf', '30', '-b:v', '0', '-cpu-used', '6']],
    ['libsvtav1', ['-crf', '32', '-preset', '6']],
    ['librav1e', ['-qp', '80', '-speed', '6']],
  ].find(([name]) => has(name));
  const formats = [...(av1 ? ['avif'] : []), ...(has('libwebp') ? ['webp'] : [])];
  if (!formats.length) return null;
  const run = (args) => {
    const result = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-nostdin', '-y', ...args], { encoding: 'utf8' });
    if (result.status !== 0) throw new Error(result.stderr.trim().split('\n').pop() || 'ffmpeg failed');
  };
  // AVIF is tagged as BT.709 with the sRGB curve; WebP expects BT.601. Both use limited range.
  const chain = (file, box, width, height, matrix, extra = []) => [TURN[orientation(file)], `crop=${box.width}:${box.height}:${box.left}:${box.top}:exact=1`, `scale=${width}:${height}:flags=lanczos:out_color_matrix=${matrix}:out_range=limited`, ...extra, 'format=yuv420p'].filter(Boolean).join(',');
  const read = (file) => ['-noautorotate', '-i', `file:${file}`, '-map', '0:v:0', '-frames:v', '1', '-map_metadata', '-1'];
  return {
    name: 'ffmpeg',
    formats,
    async size(file) {
      const probe = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,pix_fmt', '-of', 'json', `file:${file}`], { encoding: 'utf8' });
      const stream = probe.status === 0 && JSON.parse(probe.stdout).streams?.[0];
      if (!stream?.width) throw new Error('ffprobe cannot read it');
      const { width, height } = stream;
      const alpha = /^(rgba|bgra|argb|abgr|ya|yuva|pal8)/.test(stream.pix_fmt);
      return orientation(file) > 4 ? { width: height, height: width, alpha } : { width, height, alpha };
    },
    async make(file, box, width, height, format, target) {
      if (format === 'avif') run([...read(file), '-vf', chain(file, box, width, height, 'bt709'), '-c:v', av1[0], ...av1[1], '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'iec61966-2-1', '-color_range', 'tv', `file:${target}`]);
      else run([...read(file), '-vf', chain(file, box, width, height, 'bt601'), '-c:v', 'libwebp', '-quality', '78', `file:${target}`]);
    },
    async placeholder(file, box, width, height) {
      const target = join(out, '.placeholder.webp');
      run([...read(file), '-vf', chain(file, box, width, height, 'bt601', ['gblur=sigma=1']), '-c:v', 'libwebp', '-quality', '40', `file:${target}`]);
      const bytes = readFileSync(target);
      rmSync(target);
      return bytes;
    },
  };
}

let tool = null;
const wanted = options['--tool'];
if (wanted && !['sharp', 'ffmpeg'].includes(wanted)) fail('--tool is sharp or ffmpeg');
if (wanted !== 'ffmpeg') { const sharp = await loadSharp(); if (sharp) tool = sharpTool(sharp); }
if (!tool && wanted !== 'sharp') tool = ffmpegTool();
if (!tool) {
  fail(`No tool to resize images with${wanted ? ` (asked for ${wanted})` : ''}.
Either add sharp to the project (npm i -D sharp) and run this from the project folder,
or install ffmpeg with ffprobe and a WebP or AV1 encoder (apt install ffmpeg, brew install ffmpeg).
Nothing was written.`, 3);
}

// ---------- the work ----------

const even = (n) => Math.max(2, Math.round(n / 2) * 2);
function cropBox({ width, height }, shape, [fx, fy]) {
  const w = Math.min(width, Math.round(height * shape));
  const h = Math.min(height, Math.round(w / shape));
  const clamp = (v, max) => Math.round(Math.min(max, Math.max(0, v)));
  return { left: clamp(fx * width - w / 2, width - w), top: clamp(fy * height - h / 2, height - h), width: w, height: h };
}
// Never enlarge. If the crop is narrower than the largest width asked for, offer the crop's own width instead.
const widthsFor = (asked, available) => {
  const fit = asked.filter((w) => w <= available);
  if (fit.length < asked.length) fit.push(Math.floor(available / 2) * 2);
  return [...new Set(fit)].sort((a, b) => a - b);
};

mkdirSync(out, { recursive: true });
const notes = [];
if (tool.formats.length < 2) notes.push(`This ffmpeg has no ${tool.formats.includes('avif') ? 'WebP' : 'AV1 (AVIF)'} encoder, so only ${tool.formats[0]} files were made.`);
if (skipped.length) notes.push(`Skipped, export these as JPEG first: ${skipped.join(', ')}`);
const manifest = [];
const snippets = [];
let failed = 0;
const base = options['--base'] && !options['--base'].endsWith('/') ? `${options['--base']}/` : options['--base'];
const attr = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

for (const [index, name] of files.entries()) {
  const file = join(source, name);
  try {
    const size = await tool.size(file);
    if (size.alpha && tool.name === 'ffmpeg') notes.push(`${name} has transparency, which ffmpeg output does not keep. Use sharp for it.`);
    if (tool.name === 'ffmpeg' && /Display P3|Adobe RGB|ProPhoto/.test(readFileSync(file).subarray(0, 512 * 1024).toString('latin1'))) notes.push(`${name} has a wide colour profile that ffmpeg does not convert, so colours may shift. Use sharp, or export it as sRGB.`);
    const point = focus.get(name) ?? [0.5, 0.5];
    const entry = { file: name, width: size.width, height: size.height, focus: point, crops: {} };
    for (const crop of crops) {
      const box = cropBox(size, crop.ratio, point);
      const widths = widthsFor(crop.widths, box.width);
      const made = widths.map((width) => ({ width, height: even(width / crop.ratio) }));
      for (const m of made) {
        for (const format of tool.formats) {
          m[format] = `${slugs[index]}-${crop.name}-${m.width}.${format}`;
          await tool.make(file, box, m.width, m.height, format, join(out, m[format]));
        }
      }
      if (widths.at(-1) < Math.max(...crop.widths)) notes.push(`${name}: the ${crop.name} crop is only ${box.width}px wide, so no larger file was made.`);
      const tiny = await tool.placeholder(file, box, 24, even(24 / crop.ratio));
      entry.crops[crop.name] = { box, files: made, placeholder: `data:image/webp;base64,${tiny.toString('base64')}` };
    }
    manifest.push(entry);

    const { wide, phone } = entry.crops;
    const srcset = (crop, format) => crop.files.map((m) => `${attr(base + m[format])} ${m.width}w`).join(', ');
    const sources = [[phone, `media="(max-width: ${phoneMax}px)" `], [wide, '']].flatMap(([crop, media]) => tool.formats.map((format) => {
      const largest = crop.files.at(-1);
      return `  <source ${media}type="image/${format}" srcset="${srcset(crop, format)}" sizes="${attr(options['--sizes'])}" width="${largest.width}" height="${largest.height}">`;
    }));
    const fallback = wide.files.filter((m) => m.width <= 1440).at(-1) ?? wide.files[0];
    const format = tool.formats.at(-1);
    // The placeholder shows behind the picture until it arrives, one for each crop.
    const id = `ph-${slugs[index]}`;
    snippets.push(`<!-- ${name.replace(/--/g, '- -')}: describe it in alt, or leave alt empty if it is decoration.
     If it is the first picture on the page, replace loading="lazy" with fetchpriority="high". -->
<style>.${id}{display:block;width:100%;height:auto;background:url(${wide.placeholder}) center/cover}@media (max-width:${phoneMax}px){.${id}{background-image:url(${phone.placeholder})}}</style>
<picture>
${sources.join('\n')}
  <img class="${id}" src="${attr(base + fallback[format])}" width="${fallback.width}" height="${fallback.height}" alt="" loading="lazy" decoding="async">
</picture>`);
    console.log(`${name}: ${wide.files.length} wide and ${phone.files.length} phone widths`);
  } catch (e) {
    failed += 1;
    console.error(`error    ${name}: ${e.message}`);
  }
}

writeFileSync(join(out, 'pictures.html'), `${snippets.join('\n\n')}\n`);
writeFileSync(join(out, 'images.json'), `${JSON.stringify({ tool: tool.name, images: manifest }, null, 2)}\n`);
for (const note of notes) console.log(`note     ${note}`);
console.log(`\n${manifest.length} of ${files.length} images written to ${out} with ${tool.name}. Snippets are in pictures.html.`);
console.log('Open the crops and check that each one still shows the subject.');
process.exitCode = failed ? 1 : 0;
