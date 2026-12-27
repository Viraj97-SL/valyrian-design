// Screenshot every first screen. Usage: node shoot.mjs RENDER_DIR WORK_DIR OUT_DIR
import fs from 'node:fs'; import path from 'node:path'; import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module'; const {chromium} = createRequire(import.meta.url)('playwright');
const here = path.dirname(new URL(import.meta.url).pathname), [R, W, O] = process.argv.slice(2).map(p => path.resolve(p));
const fonts = path.resolve(here, '../../../../../plugins/valyrian-design/skills/design-library/fonts');
fs.rmSync(W, {recursive: true, force: true}); fs.mkdirSync(W, {recursive: true}); fs.mkdirSync(O, {recursive: true});
fs.cpSync(path.join(here, 'mock'), W, {recursive: true});
for (const f of ['instrumentserif', 'figtree', 'archivo', 'gloock', 'hankengrotesk', 'bricolagegrotesque', 'familjengrotesk', 'literata']) fs.copyFileSync(`${fonts}/${f}.woff2`, `${W}/${f}.woff2`);
execFileSync('/tmp/bpy/bin/python', ['-I', '-c', `
import sys,glob,os
from PIL import Image
R,W=sys.argv[1:]
for f in glob.glob(R+'/*.png'):
    n=os.path.basename(f)[:-4]
    if n.endswith('-mask'):
        a=Image.open(f).convert('L'); m=Image.new('RGBA',a.size,(0,0,0,0)); m.putalpha(a); m.save(W+'/'+n+'.png')
    elif n.startswith('boxes'):
        im=Image.open(f).convert('RGBA'); im.putalpha(im.getchannel('A').point(lambda v:max(0,v-30)*255//225)); im.save(W+'/'+n+'.webp',quality=92)
    else: Image.open(f).save(W+'/'+n+'.webp',quality=90)
`, R, W]);
const spots = (n) => Object.fromEntries(['wide', 'tall'].map(m => [m, JSON.parse(fs.readFileSync(`${R}/${n}-${m}.json`))]));
for (const n of ['paint', 'cider', 'bench']) { const f = `${W}/${n}.html`; fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('<main', `<script>window.SPOTS=${JSON.stringify(spots(n))}</script><main`)); }
const b = await chromium.launch(); const only = process.argv[5]?.split(',');
for (const n of only || ['paint', 'ferry', 'cider', 'removals', 'bench']) for (const [w, h] of [[1440, 900], [390, 844]]) {
  const p = await b.newPage({viewport: {width: w, height: h}, deviceScaleFactor: 2});
  p.on('pageerror', e => console.log('PAGE ERROR', n, e.message));
  await p.goto(`file://${W}/${n}.html`); await p.waitForSelector('body[data-ready]'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(1500);
  console.log(n, w, 'overflow-x', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth));
  await p.screenshot({path: `${W}/${n}-${w}.png`}); await p.close();
  execFileSync('/tmp/bpy/bin/python', ['-I', '-c', `
import sys,io
from PIL import Image
im=Image.open(sys.argv[1]).convert('RGB'); q=88
while True:
    b=io.BytesIO(); im.save(b,'WEBP',quality=q,method=6)
    if b.tell()<198000: break
    q-=6
    if q<50: im=im.resize((int(im.width*.8),int(im.height*.8)),Image.LANCZOS); q=80
open(sys.argv[2],'wb').write(b.getvalue())
`, `${W}/${n}-${w}.png`, `${O}/${n}-${w}.webp`]);
}
if (!only || only.includes('ferry')) { const p = await b.newPage({viewport: {width: 1440, height: 900}, deviceScaleFactor: 1});
  await p.goto(`file://${W}/ferry.html#evening`); await p.waitForTimeout(2000); await p.screenshot({path: `${W}/ferry-evening.png`});
  execFileSync('/tmp/bpy/bin/python', ['-I', '-c', 'import sys;from PIL import Image;Image.open(sys.argv[1]).convert("RGB").save(sys.argv[2],"WEBP",quality=84)', `${W}/ferry-evening.png`, `${O}/ferry-1440-evening.webp`]); }
await b.close();
