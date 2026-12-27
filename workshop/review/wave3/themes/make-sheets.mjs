// Stage 1 contact sheets. node make-sheets.mjs <dir with woff2/ and info.json> <dir of renders> [themes|faces|palettes]
import { createRequire } from 'node:module';
import { execSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { derive } from '../../../../plugins/valyrian-design/skills/design-library/scripts/build-materials.mjs';
import { contrast, floor2, labelOn, ramp } from '../../../../plugins/valyrian-design/skills/design-library/scripts/colour.mjs';

const { chromium } = createRequire('/')(`${execSync('npm root -g').toString().trim()}/playwright`);
const here = dirname(fileURLToPath(import.meta.url));
const lib = join(here, '../../../../plugins/valyrian-design/skills/design-library');
const [fontDir, renderDir, what = 'all'] = process.argv.slice(2);
const info = JSON.parse(readFileSync(join(fontDir, 'info.json')));
const { palettes } = JSON.parse(readFileSync(join(lib, 'assets/material-palettes.json')));
const pal = Object.fromEntries(palettes.map((p) => [p.id, { ...p, ...derive(p) }]));
const { directions } = JSON.parse(readFileSync(join(lib, 'assets/directions.json')));
const b64 = (f) => readFileSync(f).toString('base64');
const img = (id) => `data:image/webp;base64,${b64(join(renderDir, `${id}.webp`))}`;
const faces = (ids) => ids.flatMap((id) => info[id].out.map((o) => `@font-face{font-family:"${info[id].name}";src:url(data:font/woff2;base64,${b64(join(fontDir, 'woff2', o.file))});font-weight:${o.axes.wght ? o.axes.wght.join(' ') : o.weight};${o.axes.wdth ? `font-stretch:${o.axes.wdth[0]}% ${o.axes.wdth[1]}%;` : ''}}`)).join('');
const svg = (s) => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
const grain = (freq, alpha, sx = freq) => svg(`<svg xmlns='http://www.w3.org/2000/svg' width='300' height='300'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='${sx} ${freq}' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 ${alpha} 0'/></filter><rect width='300' height='300' filter='url(#n)'/></svg>`);
function crackle(colour) { // the edges of a jittered grid, as glaze cracks
  let s = 0; const r = () => (s = (s * 16807 + 11) % 2147483647) / 2147483647; s = 7;
  const N = 9, S = 46, P = [];
  for (let j = 0; j <= N; j++) { P.push([]); for (let i = 0; i <= N; i++) P[j].push([(i + (r() - 0.5) * 0.8) * S, (j + (r() - 0.5) * 0.8) * S]); }
  let d = '';
  const seg = (a, b) => { const m = [(a[0] + b[0]) / 2 + (r() - 0.5) * 12, (a[1] + b[1]) / 2 + (r() - 0.5) * 12]; d += `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${m[0].toFixed(1)} ${m[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}`; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { seg(P[j][i], P[j][i + 1]); seg(P[j][i], P[j + 1][i]); }
  return svg(`<svg xmlns='http://www.w3.org/2000/svg' width='414' height='414'><path d='${d}' fill='none' stroke='${colour}' stroke-width='.8' opacity='.28'/></svg>`);
}

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
async function shoot(html, width, out, quality = 82) {
  await page.setViewportSize({ width, height: 800 });
  await page.setContent(`<!doctype html><meta charset="utf-8">${html}`, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const png = join(tmpdir(), 'vd-sheet.png');
  await page.screenshot({ path: png, fullPage: true });
  // keep each picture under 200 KB
  const py = `import sys,io\nfrom PIL import Image\nim=Image.open(sys.argv[1]).convert('RGB')\nq=int(sys.argv[3])\nwhile True:\n    b=io.BytesIO(); im.save(b,'WEBP',quality=q,method=6)\n    if b.tell()<198000: break\n    q-=6\n    if q<55: im=im.resize((int(im.width*.9),int(im.height*.9)),Image.LANCZOS); q=72\nopen(sys.argv[2],'wb').write(b.getvalue())\nprint(sys.argv[2].split('/')[-1], im.size, b.tell()//1024,'KB', q)`;
  const r = spawnSync(process.env.PYTHON || 'python3', ['-I', '-c', py, png, out, String(quality)], { encoding: 'utf8' });
  process.stdout.write(r.stdout + r.stderr);
}

// ---------------- themes: one small page, the same content, light and dark ----------------
function themePage(d, mode) {
  const c = d[mode];
  const data = ramp(c.surface, c.accent, c.accent2);
  for (const [fg, bg] of [['text', 'ground'], ['text', 'surface'], ['muted', 'ground'], ['muted', 'surface'], ['accent', 'ground'], ['accent', 'surface'], ['on-primary', 'primary']]) {
    const r = contrast(c[fg], c[bg]); if (r < 4.5) console.log('LOW', d.id, mode, fg, bg, floor2(r));
  }
  const [dId, dName, dW, dS] = d.fonts.display, [tId, tName, tW] = d.fonts.text;
  const vars = Object.entries(c).map(([k, v]) => `--${k}:${v}`).join(';');
  const hours = [[9, 38], [10, 74], [11, 121], [12, 148], [13, 96], [14, 61]];
  const k = `.${d.id}.${mode}`;
  const dk = mode === 'dark';
  const special = {
    'signal-cabin': `
      ${k}{background:${grain(.012, dk ? 0.35 : 0.1)},radial-gradient(120% 60% at 20% 0,${dk ? '#8a1c15' : '#fff9ec'},var(--ground) 70%)}
      ${k} h1{text-transform:uppercase;font-size:50px;line-height:1.02;letter-spacing:0}
      ${k} .panel{border-radius:10px;border:3px solid var(--line);box-shadow:inset 0 0 0 3px var(--surface),inset 0 0 0 5px var(--line),0 4px 0 rgba(0,0,0,.35),0 14px 24px -14px rgba(0,0,0,.6);background:linear-gradient(168deg,rgba(255,255,255,${dk ? 0.14 : 0.7}),rgba(255,255,255,0) 30%),var(--surface)}
      ${k} .screw{display:block;position:absolute;width:11px;height:11px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff1c2,#b8862f 55%,#5a3a0c);box-shadow:0 1px 2px rgba(0,0,0,.5)}
      ${k} .screw::after{content:"";position:absolute;left:2px;right:2px;top:5px;height:1.5px;background:#3a2404;transform:rotate(34deg)}
      ${k} .b{border-radius:6px;text-transform:uppercase;font-family:"${dName}";font-weight:700;font-size:13px;letter-spacing:.04em;box-shadow:0 3px 0 rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.35)}
      ${k} th,${k} .cap{text-transform:uppercase;font-family:"${dName}";font-size:11px;letter-spacing:.08em}`,
    'antiquarian-case': `
      ${k}{background:${grain(.9, dk ? 0.5 : 0.09)},radial-gradient(90% 46% at 18% 4%,${dk ? '#3a342a' : '#fffaec'},var(--ground) 72%)}
      ${k} h1{font-size:64px;line-height:1;letter-spacing:-.025em}
      ${k} .panel{border-radius:2px;border:1px solid var(--line);outline:1px solid var(--line);outline-offset:4px;background:linear-gradient(128deg,${dk ? 'rgba(255,226,160,.11)' : 'rgba(255,255,255,.85)'},rgba(255,255,255,0) 46%),var(--surface);box-shadow:0 2px 2px rgba(0,0,0,.45),0 28px 34px -22px rgba(0,0,0,${dk ? 0.95 : 0.55})}
      ${k} .b{border-radius:1px;letter-spacing:.02em}
      ${k} .b.main{background:${dk ? 'linear-gradient(178deg,#f6e3a0,#d9b552 55%,#b8923a)' : 'var(--primary)'};box-shadow:0 10px 14px -10px rgba(0,0,0,.8)}
      ${k} .cap,${k} th{font-variant:small-caps;letter-spacing:.09em;font-size:15px}
      ${k} blockquote{font-style:normal}`,
    'orpiment-press': `
      ${k}{background:${grain(.75, dk ? 0.3 : 0.12)},var(--ground)}
      ${k} h1{font-size:60px;line-height:.98;letter-spacing:-.03em}
      ${k} header{border-bottom:8px solid var(--line)}
      ${k} .panel{border:4px solid var(--line);background:var(--surface);box-shadow:7px 7px 0 var(--line)}
      ${k} .b{border:4px solid var(--line);box-shadow:4px 4px 0 var(--line);font-family:"${dName}";font-weight:800}
      ${k} input{border:4px solid var(--line)!important}
      ${k} .photo::after{content:"";position:absolute;inset:0;background:radial-gradient(circle,rgba(20,14,0,.55) 1px,transparent 1.4px) 0 0/5px 5px;mix-blend-mode:multiply;opacity:.55}
      ${k} th{text-transform:uppercase;font-family:"${dName}";font-size:12px;border-bottom-width:4px!important}
      ${k} .bar i{border:3px solid var(--line)}`,
    'kiln-room': `
      ${k}{background:${grain(.5, dk ? 0.28 : 0.07)},radial-gradient(70% 40% at 85% 6%,${dk ? '#27463a' : '#e6f3e2'},transparent),var(--ground)}
      ${k} h1{font-size:54px;line-height:1.06;letter-spacing:-.015em}
      ${k} .panel{border-radius:34px 34px 10px 10px;background:linear-gradient(180deg,${dk ? '#24392e' : '#eef6ea'},var(--surface) 60%,${dk ? '#182a20' : '#d8e8d8'});box-shadow:inset 0 2px 1px rgba(255,255,255,${dk ? 0.14 : 0.9}),inset 0 -10px 18px -12px ${dk ? 'rgba(0,0,0,.8)' : 'rgba(46,96,70,.55)'},0 22px 34px -20px ${dk ? 'rgba(0,0,0,.9)' : 'rgba(30,80,54,.55)'}}
      ${k} .crack{background-image:${crackle(dk ? '#9fd0ae' : '#35563f')},linear-gradient(180deg,${dk ? '#2a4235' : '#dcebd9'},${dk ? '#1c3026' : '#cfe2ce'})}
      ${k} .b{border-radius:22px 22px 8px 8px;box-shadow:inset 0 2px 1px rgba(255,255,255,.28),0 8px 12px -8px rgba(20,50,30,.7)}
      ${k} input{border-radius:16px 16px 6px 6px!important;border:0!important;box-shadow:inset 0 3px 7px rgba(20,60,40,${dk ? 0.8 : 0.3})}
      ${k} .photo{border-radius:26px 26px 6px 6px}
      ${k} .bar i{border-radius:14px 14px 3px 3px}`,
  }[d.id];
  const screws = d.id === 'signal-cabin' ? '<b class="screw" style="left:9px;top:9px"></b><b class="screw" style="right:9px;top:9px"></b><b class="screw" style="left:9px;bottom:9px"></b><b class="screw" style="right:9px;bottom:9px"></b>' : '';
  const card = { 'signal-cabin': ['signal-enamel', 'House number, fired enamel', '£48'], 'antiquarian-case': ['whitby-jet', 'Jet brooch, cut by hand', '£210'], 'orpiment-press': ['orpiment-crystal', 'Mineral poster, two inks', '£18'], 'kiln-room': ['celadon-glaze', 'Tea bowl, celadon', '£32'] }[d.id];
  return { css: `${k}{${vars};color:var(--text);font:${tW} 16px/1.5 "${tName}"}
    ${k} h1,${k} h2,${k} .mark,${k} blockquote p,${k} .price{font-family:"${dName}";font-weight:${dW};font-stretch:${dS}%}
    ${special}`,
    html: `<article class="page ${d.id} ${mode}">
    <header><span class="mark">The Quay Rooms</span><nav><a>Market</a><a>Stalls</a><a>Visit</a></nav><button class="b main">Book a stall</button></header>
    <div class="hero"><div>
      <h1>Made by hand. Sold on Saturday.</h1>
      <p>Thirty stalls under one roof by the harbour. Come for the makers, stay for the bread.</p>
      <div class="row"><button class="b main">Plan a visit</button><button class="b second">See the stalls</button><a class="quiet">How it works</a></div>
      <label class="cap" for="x">Your email</label>
      <div class="row field"><input id="x" value="sam@example.org"><button class="b second">Join</button></div>
      <small>One note a week, on Fridays.</small>
    </div>
    <div class="panel card">${screws}<div class="photo"><img src="${img(card[0])}"></div><div class="meta"><h2>${card[1]}</h2><span class="price">${card[2]}</span></div><small>Stall 14 · six left this week</small></div></div>
    <div class="two">
      <section class="panel chart crack">${screws}<h2>Visitors by the hour</h2><div class="bars">${hours.map(([h, v], i) => `<span class="bar"><em>${v}</em><i style="height:${v}px;background:${data[[0, 1, 3, 4, 2, 1][i]]}"></i><u>${h}:00</u></span>`).join('')}</div></section>
      <section class="panel">${screws}<h2>This Saturday</h2><table><tr><th>Stall</th><th>Sells</th><th>From</th></tr><tr><td>Kettle &amp; Clay</td><td>Bowls</td><td>9:00</td></tr><tr><td>North Loaf</td><td>Rye bread</td><td>8:30</td></tr><tr><td>Tar and Twine</td><td>Rope work</td><td>10:00</td></tr><tr><td>Sloe Room</td><td>Cordials</td><td>9:30</td></tr></table></section>
    </div>
    <blockquote><p>“I had sold out of bowls before the kettle boiled.”</p><cite>A stallholder. Sample quotation.</cite></blockquote>
    <footer>${d.title}, ${mode}. All content is sample data.</footer>
  </article>` };
}
const BASE = `*{box-sizing:border-box;margin:0;padding:0}body{display:flex;align-items:stretch;background:#777;gap:8px;height:max-content}
.page{width:760px;padding:0 34px 26px;position:relative}header{display:flex;align-items:center;gap:24px;padding:20px 0 16px;border-bottom:1px solid var(--line)}
.mark{font-size:19px}nav{display:flex;gap:18px;margin-left:auto;color:var(--muted)}
.hero{display:grid;grid-template-columns:1.12fr 1fr;gap:34px;padding:34px 0 30px;align-items:start}h1{margin-bottom:16px}.hero p{color:var(--muted);margin-bottom:18px;max-width:34ch;font-size:17px}
.row{display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-bottom:22px}.b{font:inherit;font-weight:700;border:1.5px solid var(--line);background:transparent;color:var(--text);padding:10px 16px;cursor:pointer}
.b.main{background:var(--primary);color:var(--on-primary);border-color:transparent}.quiet{color:var(--accent);text-decoration:underline;text-underline-offset:4px}
.cap{display:block;color:var(--muted);margin-bottom:6px}.field{margin-bottom:6px;flex-wrap:nowrap}input{font:inherit;color:var(--text);background:var(--surface);border:1.5px solid var(--line);padding:9px 12px;width:100%;outline:3px solid var(--accent2);outline-offset:2px}small{color:var(--muted);font-size:13px;display:block}
.panel{position:relative;padding:22px}.card{padding:16px}.photo{position:relative;overflow:hidden;aspect-ratio:4/3}.photo img{width:100%;height:100%;object-fit:cover;display:block}
.meta{display:flex;justify-content:space-between;gap:12px;align-items:baseline;margin:14px 2px 2px}h2{font-size:19px;line-height:1.2}.price{font-size:24px}.card small{margin:0 2px}
.two{display:grid;grid-template-columns:1fr 1.08fr;gap:28px}.bars{display:flex;gap:10px;align-items:flex-end;margin-top:18px;height:190px}.bar{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:5px}.bar i{width:100%;display:block}.bar em,.bar u{font-style:normal;text-decoration:none;font-size:12px;color:var(--muted)}
table{width:100%;border-collapse:collapse;margin-top:12px;font-size:14.5px}th,td{text-align:left;padding:8px 6px 8px 0;border-bottom:1px solid color-mix(in srgb,var(--line) 45%,transparent)}th{color:var(--muted)}td:last-child,th:last-child{text-align:right;font-variant-numeric:tabular-nums}
blockquote{padding:40px 30px 18px;text-align:center}blockquote p{font-size:29px;line-height:1.2;max-width:22ch;margin:0 auto 12px;text-wrap:balance}cite{font-style:normal;color:var(--muted);font-size:14px}footer{font-size:12px;color:var(--muted);text-align:center}`;

if (what === 'all' || what === 'themes') {
  for (const d of directions) {
    const two = ['light', 'dark'].map((m) => themePage(d, m));
    await shoot(`<style>${faces([d.fonts.display[0], d.fonts.text[0]])}${BASE}${two.map((t) => t.css).join('')}</style>${two.map((t) => t.html).join('')}`, 1528, join(here, `theme-${d.id}.webp`), 88);
  }
}
if (what === 'all' || what === 'faces') await (await import('./sheet-faces.mjs')).default({ shoot, faces, info, pal, here, img, grain });
if (what === 'all' || what === 'palettes') await (await import('./sheet-palettes.mjs')).default({ shoot, faces, info, palettes, pal, here, img, floor2, contrast, labelOn });
await browser.close();
