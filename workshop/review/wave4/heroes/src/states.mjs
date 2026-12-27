// Drives every hero through its states, checks what a still cannot show, and saves frames for the
// review strips.  Usage: node states.mjs <workDir>
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const { server } = await import(new URL('../../../../../scripts/serve.mjs', import.meta.url));
const out = process.argv[2], only = process.argv[3]?.split(',');
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = (id) => `http://127.0.0.1:${server.address().port}/plugins/valyrian-design/skills/design-pieces/assets/${id}/index.html`;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

const HEROES = {
  'hero-paint-room': { name: 'paint', states: ['Chalk', 'Butter', 'Clay', 'Sage', 'Harbour', 'Fig'], wait: 2600 },
  'hero-ferry-window': { name: 'sailing', states: ['07:10', '11:40', '15:20', '20:15'], wait: 3200 },
  'hero-cider-flight': { name: 'cider', states: ['0', '1', '2', '3'], wait: 900 },
  'hero-joiner-bench': { name: 'tool', states: ['plane', 'mallet', 'chisel', 'square', 'rule'], wait: 900 },
  'hero-move-sentence': { name: 'home', states: ['studio', 'one', 'two', 'three', 'four'], wait: 1200 },
};
const choose = (page, hero, value) => page.evaluate(([name, value]) => {
  const radio = document.querySelector(`input[name="${name}"][value="${value}"]`);
  if (radio) { radio.click(); return; }
  const select = document.querySelector(`select[name="${name}"]`);
  select.value = value; select.dispatchEvent(new Event('change', { bubbles: true }));
}, [hero.name, value]);

for (const [id, hero] of Object.entries(HEROES).filter(([id]) => !only || only.includes(id))) {
  const errors = [];
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    const page = await browser.newPage({ viewport: { width, height } });
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto(url(id));
    await page.waitForTimeout(1500);
    for (const [i, value] of hero.states.entries()) {
      await choose(page, hero, value);
      await page.waitForTimeout(hero.wait);
      await page.screenshot({ path: `${out}/${id}-${width}-s${i}.png` });
      if (id === 'hero-paint-room') {
        // contrast as seen: photograph the wall with the words hidden, then compare with their ink
        const parts = await page.evaluate(() => [...document.querySelectorAll('.nav b, .nav li:last-child a, h1, .copy p')].map((el) => {
          const r = el.getBoundingClientRect();
          return { el: el.tagName + ' ' + el.textContent.slice(0, 14), ink: getComputedStyle(el).color.match(/\d+/g).slice(0, 3).map(Number), box: [r.left, r.top, r.right, r.bottom].map(Math.round) };
        }).filter((p) => p.box[2] > p.box[0]));
        await page.addStyleTag({ content: '.hk .copy,.hk .nav{visibility:hidden}' });
        await page.screenshot({ path: `${out}/bare.png` });
        await page.evaluate(() => document.head.lastElementChild.remove());
        writeFileSync(`${out}/parts.json`, JSON.stringify(parts));
        console.log(value, width, execFileSync('/tmp/bpy/bin/python', ['-I', '-c', `
import json,sys
from PIL import Image
im=Image.open(sys.argv[1]+'/bare.png').convert('RGB'); parts=json.load(open(sys.argv[1]+'/parts.json'))
lin=lambda v:(v/255/12.92) if v/255<=.04045 else ((v/255+.055)/1.055)**2.4
L=lambda c:.2126*lin(c[0])+.7152*lin(c[1])+.0722*lin(c[2])
worst=[]
for p in parts:
    px=sorted(L(c) for c in im.crop(p['box']).getdata()); i=L(p['ink'])
    r=min((max(i,b)+.05)/(min(i,b)+.05) for b in (px[int(len(px)*.02)],px[int(len(px)*.98)]))
    worst.append((round(r,2),p['el']))
print(min(worst))`, out]).toString().trim());
      }
    }
    await page.close();
  }

  // keyboard, reduced motion, no script, and mounting twice over
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url(id));
  await page.waitForTimeout(1200);
  let tabs = 0, reached = false;
  while (tabs++ < 14 && !reached) {
    await page.keyboard.press('Tab');
    reached = await page.evaluate((n) => document.activeElement.name === n, hero.name);
  }
  const before = await page.evaluate(() => document.activeElement.value);
  await page.keyboard.press(id === 'hero-move-sentence' ? 'ArrowUp' : 'ArrowDown');
  await page.waitForTimeout(400);
  const after = await page.evaluate(() => document.activeElement.value);
  await page.screenshot({ path: `${out}/${id}-focus.png` });
  const moving = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect.getTiming().duration > 50).length);
  const left = await page.evaluate(async (id) => {
    const stage = document.getElementById('stage');
    stage.piece.destroy();
    const { mount } = await import(`./${id}.js`);
    const box = document.createElement('div');
    box.style.cssText = 'width:700px;height:600px';
    document.body.append(box);
    const piece = mount(box);
    const made = box.querySelectorAll('.hk').length;
    piece.destroy();
    return { made, leftOver: box.childElementCount, stillThere: stage.querySelectorAll('.hk').length };
  }, id);
  await page.close();
  const bare = await browser.newPage({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
  await bare.goto(url(id));
  await bare.waitForTimeout(800);
  await bare.screenshot({ path: `${out}/${id}-noscript.png` });
  await bare.close();
  console.log(id, JSON.stringify({ tabs: reached ? tabs - 1 : 'not reached', arrow: `${before} > ${after}`, movingWhenReduced: moving, remount: left, errors: [...new Set(errors)].slice(0, 4) }));
}
await browser.close();
server.close(); server.closeAllConnections();
