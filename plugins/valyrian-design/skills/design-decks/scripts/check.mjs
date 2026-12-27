#!/usr/bin/env node
// Looks at every slide of a finished deck at 16:9 and 4:3 and lists what a room could not read.
// node scripts/check.mjs deck.html [...]      exits 1 when it finds something
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch } from './browser.mjs';

export const LIMITS = { text: 24, source: 18, words: 45, contrast: 4.5, large: 3 };

export const luminance = ([r, g, b]) => {
  const f = (v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
export const contrast = (a, b) => {
  const [lo, hi] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (hi + 0.05) / (lo + 0.05);
};
export const wordCount = (s) => (s.match(/[\p{L}\p{N}][\p{L}\p{N}'’.,:%-]*/gu) ?? []).length;

// Runs in the page: every piece of text on the slide that is showing.
function measure() {
  const slide = document.querySelector('body>.stage>.slide.on');
  const stage = slide.parentElement.getBoundingClientRect();
  const fit = stage.width / slide.offsetWidth;
  const walker = document.createTreeWalker(slide, NodeFilter.SHOW_TEXT);
  const items = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const el = node.parentElement;
    if (!node.textContent.trim() || el.closest('.notes,style,title,desc')) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const boxes = [...range.getClientRects()].filter((r) => r.width > 1);
    if (!boxes.length) continue;
    const style = getComputedStyle(el);
    const svg = el.closest('svg');
    const scale = svg ? Math.hypot(el.getScreenCTM().a, el.getScreenCTM().b) / fit : 1;
    const paint = svg ? style.fill : style.color;
    let opacity = 1;
    for (let e = el; e && e !== slide; e = e.parentElement) opacity *= Number(getComputedStyle(e).opacity);
    items.push({
      text: node.textContent.trim(),
      size: parseFloat(style.fontSize) * scale,
      weight: Number(style.fontWeight),
      colour: (paint.match(/[\d.]+/g) ?? [0, 0, 0]).slice(0, 3).map(Number),
      opacity,
      source: !!el.closest('.foot'),
      prose: !svg && !el.closest('.foot,table,.record,.bars,.name'),
      block: [...slide.querySelectorAll('*')].indexOf(el.closest('h1,h2,p,li,b,span,blockquote,cite,a,th,td,text,div') ?? el),
      boxes: boxes.map((r) => ({ x: r.x, y: r.y, w: r.width, h: r.height })),
    });
  }
  const clipped = [...slide.querySelectorAll('h1,h2,p,li,td,th,blockquote,.record,.foot')]
    .filter((e) => !e.closest('.notes') && e.scrollWidth > e.clientWidth + 1 && e.clientWidth)
    .map((e) => e.textContent.trim().slice(0, 40));
  return { items, clipped, stage: { x: stage.x, y: stage.y, w: stage.width, h: stage.height } };
}

// Colours behind a box, from a screenshot taken with all text made clear.
async function behind(page, png, boxes) {
  return page.evaluate(async ({ png, boxes }) => {
    const image = new Image();
    image.src = `data:image/png;base64,${png}`;
    await image.decode();
    const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
    const g = canvas.getContext('2d', { willReadFrequently: true });
    g.drawImage(image, 0, 0);
    return boxes.map(({ x, y, w, h }) => {
      // the middle of the line, where the letters are
      const d = g.getImageData(Math.max(0, x), Math.max(0, y + h * 0.2), Math.max(1, w), Math.max(1, h * 0.6)).data;
      const out = [];
      for (let i = 0; i < d.length; i += 4 * 7) out.push([d[i], d[i + 1], d[i + 2]]);
      return out;
    });
  }, { png, boxes });
}

export async function check(file, sizes = [[1600, 900], [1200, 900]]) {
  const browser = await launch();
  const found = [];
  try {
    for (const [width, height] of sizes) {
      const page = await browser.newPage({ viewport: { width, height } });
      page.on('pageerror', (e) => found.push({ slide: 0, width, what: `script error: ${e.message}` }));
      await page.goto(pathToFileURL(resolve(file)).href);
      await page.evaluate(() => document.fonts.ready);
      const total = await page.locator('body>.stage>.slide').count();
      for (let n = 1; n <= total; n += 1) {
        const add = (what) => found.push({ slide: n, width, what });
        await page.evaluate((i) => { location.hash = String(i); }, n);
        await page.waitForTimeout(80);
        const { items, clipped, stage } = await page.evaluate(measure);
        clipped.forEach((t) => add(`text runs out of its box: "${t}"`));
        // a line shown twice is read once
        const words = wordCount([...new Set(items.filter((i) => i.prose).map((i) => i.text))].join(' '));
        if (words > LIMITS.words) add(`${words} words, more than ${LIMITS.words}`);
        const hide = await page.addStyleTag({ content: '.slide *{color:transparent!important;text-shadow:none!important;text-decoration-color:transparent!important}.slide svg text,.slide svg tspan{fill:transparent!important}.rules li::before{color:transparent!important}' });
        const png = (await page.screenshot()).toString('base64');
        await hide.evaluate((e) => e.remove());
        const grounds = await behind(page, png, items.flatMap((i) => i.boxes));
        let k = 0;
        for (const item of items) {
          const name = `"${item.text.slice(0, 40)}"`;
          const least = item.source ? LIMITS.source : LIMITS.text;
          if (item.size < least - 0.5) add(`${name} is ${item.size.toFixed(1)} px, under ${least}`);
          const need = item.size >= 36 || (item.size >= 28 && item.weight >= 700) ? LIMITS.large : LIMITS.contrast;
          for (const box of item.boxes) {
            const pixels = grounds[k++];
            if (box.x < stage.x - 1 || box.y < stage.y - 1 || box.x + box.w > stage.x + stage.w + 1 || box.y + box.h > stage.y + stage.h + 1) add(`${name} leaves the slide`);
            const ratios = pixels.map((bg) => contrast(item.colour.map((c, j) => c * item.opacity + bg[j] * (1 - item.opacity)), bg)).sort((a, b) => a - b);
            const worst = ratios[Math.floor(ratios.length * 0.05)];
            if (worst < need) add(`${name} has contrast ${worst.toFixed(1)}, under ${need}`);
          }
        }
        // two different pieces of text on top of each other
        for (let a = 0; a < items.length; a += 1) {
          for (let b = a + 1; b < items.length; b += 1) {
            if (items[a].block === items[b].block) continue;
            const hit = items[a].boxes.some((p) => items[b].boxes.some((q) => Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x) > 3 && Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y) > Math.min(p.h, q.h) * 0.3));
            if (hit) add(`"${items[a].text.slice(0, 30)}" overlaps "${items[b].text.slice(0, 30)}"`);
          }
        }
      }
      await page.close();
    }
  } finally {
    await browser.close();
  }
  return found;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const files = process.argv.slice(2);
  if (!files.length) throw new Error('usage: check.mjs deck.html [...]');
  let bad = 0;
  for (const file of files) {
    const found = await check(file);
    bad += found.length;
    console.log(`${file}: ${found.length ? `${found.length} to fix` : 'nothing found'}`);
    for (const f of found) console.log(`  slide ${f.slide} at ${f.width}: ${f.what}`);
  }
  process.exitCode = bad ? 1 : 0;
}
