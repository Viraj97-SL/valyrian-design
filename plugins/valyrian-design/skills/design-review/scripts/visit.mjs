// The "as a visitor meets it" pass of capture.mjs: screenshots down the page and in the first second,
// contact sheets, weight, other hosts, layout shift, blank canvases, broken images, text contrast
// measured from pixels, and frame time while scrolling.
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const WIDTHS = [
  { name: 'desktop', viewport: { width: 1440, height: 900 }, thumb: 420, columns: 4 },
  { name: 'phone', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, thumb: 244, columns: 7 },
];
const FIRST_SECOND = [100, 500, 1000];
const pad = (n, size = 3) => String(n).padStart(size, '0');
const kb = (bytes) => Math.round(bytes / 1024);
// A busy machine sometimes answers "Unable to capture screenshot" once and works a moment later.
export async function snap(target, options) {
  for (let left = 3; ; left -= 1) {
    try { return await target.screenshot(options); } catch (e) {
      if (left === 1 || !/unable to capture/i.test(e.message)) throw e;
      await sleep(500);
    }
  }
}
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const contextOptions = ({ viewport, isMobile = false, hasTouch = false }) => ({ viewport, isMobile, hasTouch });

// ---------- functions that run inside the reviewed page ----------

const watchShifts = () => {
  window.__vcShifts = [];
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        const node = e.sources?.find((s) => s.node)?.node;
        const el = node?.nodeType === 1 ? node : node?.parentElement;
        window.__vcShifts.push({ value: e.value, start: e.startTime, input: e.hadRecentInput, source: el ? `<${el.tagName.toLowerCase()}${el.id ? ` id="${el.id}"` : ''}${el.classList[0] ? ` class="${el.classList[0]}"` : ''}>` : '' });
      }
    }).observe({ type: 'layout-shift', buffered: true });
  } catch { /* not supported */ }
};

// Moves down the page in steps, as a visitor would, so scroll effects and lazy loading run.
const travel = async (percent) => {
  const range = () => Math.max(0, document.documentElement.scrollHeight - innerHeight);
  const step = innerHeight / 2;
  for (let n = 0; n < 200; n += 1) {
    const goal = (range() * percent) / 100;
    if (Math.abs(goal - scrollY) <= step) break;
    scrollTo({ top: scrollY + Math.sign(goal - scrollY) * step, behavior: 'instant' });
    await new Promise((r) => setTimeout(r, 40));
  }
  scrollTo({ top: (range() * percent) / 100, behavior: 'instant' });
  return range();
};

// Waits the given time, and on a slow machine until enough frames have been drawn for eased scroll effects to arrive.
const settle = (ms) => new Promise((done) => {
  const start = performance.now();
  let frames = 0;
  setTimeout(done, ms * 4 + 100); // in case the browser stops drawing frames
  const tick = () => {
    frames += 1;
    const passed = performance.now() - start;
    if ((passed >= ms && (frames >= 40 || ms === 0)) || passed >= ms * 4) done();
    else requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
});

// Tags the canvases that are on screen and returns where each one is.
const findCanvases = () => [...document.querySelectorAll('canvas')].map((c, i) => {
  const box = c.getBoundingClientRect();
  const x = Math.max(0, box.left), y = Math.max(0, box.top);
  const width = Math.min(innerWidth, box.right) - x, height = Math.min(innerHeight, box.bottom) - y;
  if (width < 100 || height < 100) return null;
  for (let n = c; n; n = n.parentElement) { const s = getComputedStyle(n); if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) < 0.05) return null; }
  c.setAttribute('data-vc-canvas', i);
  return { id: i, x, y, width, height, decorative: Boolean(c.closest('[aria-hidden=true]')), name: c.id ? `#${c.id}` : c.className ? `.${String(c.className).split(' ')[0]}` : `canvas ${i + 1}` };
}).filter(Boolean);

const brokenImages = async () => {
  const found = await Promise.all([...document.images].filter((i) => (i.getAttribute('src') || i.getAttribute('srcset') || i.closest('picture')) && i.complete && !i.naturalWidth)
    .map((i) => i.decode().then(() => null, () => i.currentSrc || i.src || '(no address)')));
  return found.filter(Boolean);
};

// Finds text on screen that has a picture, canvas, video or background image somewhere behind it.
const findTextOverPictures = () => {
  const overlaps = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2;
  const pictures = [...document.querySelectorAll('*')].filter((e) => /^(img|canvas|video|svg)$/i.test(e.tagName) || getComputedStyle(e).backgroundImage !== 'none')
    .map((e) => e.getBoundingClientRect()).filter((b) => b.width >= 40 && b.height >= 40);
  if (!pictures.length) return [];
  const paint = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  paint.canvas.width = paint.canvas.height = 1;
  const rgba = (colour) => { paint.clearRect(0, 0, 1, 1); paint.fillStyle = colour; paint.fillRect(0, 0, 1, 1); return [...paint.getImageData(0, 0, 1, 1).data]; };
  const found = new Map();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const el = node.parentElement;
    if (!node.textContent.trim() || !el || el.closest('svg,script,style,noscript,option,[disabled]')) continue;
    const style = getComputedStyle(el);
    if (style.visibility !== 'visible' || (style.backgroundClip || style.webkitBackgroundClip) === 'text') continue;
    let opacity = 1, clipped = false;
    for (let n = el; n; n = n.parentElement) {
      const s = getComputedStyle(n);
      opacity *= Number(s.opacity);
      // The usual "visually hidden" patterns: present for screen readers, painted nowhere.
      clipped ||= s.clipPath === 'inset(50%)' || s.clip === 'rect(0px, 0px, 0px, 0px)' || (s.overflow === 'hidden' && (n.clientWidth <= 1 || n.clientHeight <= 1));
    }
    if (clipped) continue;
    if (opacity < 0.35) continue; // fading in or out
    const range = document.createRange();
    range.selectNodeContents(node);
    const rects = [...range.getClientRects()].map((r) => ({ left: Math.max(0, r.left), top: Math.max(0, r.top), right: Math.min(innerWidth, r.right), bottom: Math.min(innerHeight, r.bottom) }))
      .filter((r) => r.right - r.left >= 4 && r.bottom - r.top >= 6 && pictures.some((p) => overlaps(r, p)));
    if (!rects.length) continue;
    const size = parseFloat(style.fontSize);
    const colour = rgba(style.webkitTextFillColor || style.color);
    const entry = found.get(el) ?? { decorative: Boolean(el.closest('[aria-hidden=true]')), text: el.textContent.trim().replace(/\s+/g, ' ').slice(0, 50), colour: [colour[0], colour[1], colour[2], (colour[3] / 255) * opacity], large: size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700), faded: opacity < 0.95, rects: [] };
    entry.rects.push(...rects);
    found.set(el, entry);
    el.setAttribute('data-vc-text', '');
  }
  return [...found.values()].map((e) => ({ ...e, viewport: innerWidth }));
};

const scrollFrames = (duration) => new Promise((done) => {
  const range = Math.max(0, document.documentElement.scrollHeight - innerHeight);
  const times = [];
  let start;
  const finish = () => done(times.slice(1).map((t, i) => t - times[i]));
  setTimeout(finish, duration * 5);
  const tick = (now) => {
    start ??= now;
    times.push(now);
    const progress = Math.min(1, (now - start) / duration);
    scrollTo({ top: range * progress, behavior: 'instant' });
    if (progress < 1) requestAnimationFrame(tick);
    else finish();
  };
  requestAnimationFrame(tick);
});

// ---------- pixel work, done in a blank page so that no image library is needed ----------

async function pixels(lab, shots, work, extra) {
  return lab.evaluate(async ({ data, work: kind, extra: info }) => {
    const contexts = await Promise.all(data.map(async (base64) => {
      const image = new Image();
      image.src = `data:image/png;base64,${base64}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      context.drawImage(image, 0, 0);
      return context;
    }));
    // For contrast: the text hidden, then painted magenta, then green.
    const [ctx, magenta, green] = contexts;
    const { canvas } = ctx;
    if (kind === 'uniform') {
      // Share of pixels within a small distance of the most common colour.
      const d = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      const counts = new Map();
      for (let i = 0; i < d.length; i += 4) { const key = ((d[i] >> 3) << 10) | ((d[i + 1] >> 3) << 5) | (d[i + 2] >> 3); const c = counts.get(key); if (c) c.n += 1; else counts.set(key, { n: 1, i }); }
      const top = [...counts.values()].reduce((a, b) => (b.n > a.n ? b : a)).i;
      let same = 0;
      for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - d[top]) <= 6 && Math.abs(d[i + 1] - d[top + 1]) <= 6 && Math.abs(d[i + 2] - d[top + 2]) <= 6) same += 1;
      return same / (d.length / 4);
    }
    const luminance = (r, g, b) => [r, g, b].reduce((sum, v, i) => { const s = v / 255; return sum + [0.2126, 0.7152, 0.0722][i] * (s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4); }, 0);
    return info.map((item) => {
      const scale = canvas.width / item.viewport;
      const [r, g, b, a] = item.colour;
      const ratios = [];
      for (const rect of item.rects) {
        const w = Math.floor((rect.right - rect.left) * scale), h = Math.floor((rect.bottom - rect.top) * scale);
        if (w < 1 || h < 1) continue;
        const [d, m, n] = [ctx, magenta, green].map((c) => c.getImageData(Math.floor(rect.left * scale), Math.floor(rect.top * scale), w, h).data);
        for (let i = 0; i < d.length; i += 4) {
          // Only pixels the letters themselves paint: whatever covers the text does not change with its colour.
          if (m[i] - n[i] < 80 || n[i + 1] - m[i + 1] < 80) continue;
          const back = luminance(d[i], d[i + 1], d[i + 2]);
          const front = luminance(r * a + d[i] * (1 - a), g * a + d[i + 1] * (1 - a), b * a + d[i + 2] * (1 - a));
          ratios.push((Math.max(front, back) + 0.05) / (Math.min(front, back) + 0.05));
        }
      }
      ratios.sort((x, y) => x - y);
      // The tenth percentile: one stray bright pixel does not count, a bright patch behind a word does.
      return ratios.length >= 20 ? ratios[Math.floor(ratios.length * 0.1)] : null;
    });
  }, { data: shots.map((png) => png.toString('base64')), work, extra });
}

async function contactSheet(lab, file, title, shots, { thumb, columns }) {
  const gap = 12;
  await lab.setViewportSize({ width: columns * thumb + (columns + 1) * gap, height: 200 });
  const figures = shots.map((s) => `<figure${s.newRow ? ' style="grid-column-start:1"' : ''}><img src="data:image/png;base64,${readFileSync(s.path).toString('base64')}"><figcaption>${s.label}</figcaption></figure>`).join('');
  await lab.setContent(`<style>body{margin:0;padding:${gap}px;background:#7d7d7d;font:600 15px/1.3 sans-serif}h1{font-size:17px;margin:0 0 ${gap}px;color:#fff}div{display:grid;grid-template-columns:repeat(${columns},${thumb}px);gap:${gap}px;align-items:start}figure{margin:0;background:#fff}img{display:block;width:100%}figcaption{padding:4px 8px;color:#111}</style><h1></h1><div>${figures}</div>`);
  await lab.evaluate((text) => { document.querySelector('h1').textContent = text; return Promise.all([...document.images].map((i) => i.decode())); }, title);
  await snap(lab, { path: file, fullPage: true, type: 'jpeg', quality: 85 });
}

// ---------- one width ----------

function shiftScore(entries) {
  let worst = 0, sum = 0, first = 0, last = 0;
  for (const e of entries.filter((x) => !x.input).sort((a, b) => a.start - b.start)) {
    if (sum && (e.start - last > 1000 || e.start - first > 5000)) sum = 0;
    if (!sum) first = e.start;
    sum += e.value;
    last = e.start;
    worst = Math.max(worst, sum);
  }
  return Math.round(worst * 1000) / 1000;
}

async function visitWidth({ browser, lab, url, out, width, positions, wait }) {
  const context = await browser.newContext(contextOptions(width));
  await context.addInitScript(watchShifts);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`script error: ${e.message}`));

  const pageHost = url.startsWith('file:') ? null : new URL(url).host;
  const hosts = new Map();
  const note = (address) => {
    const u = new URL(address);
    if (!/^(https?|wss?):$/.test(u.protocol) || u.host === pageHost) return;
    hosts.set(u.host, (hosts.get(u.host) ?? 0) + 1);
  };
  context.on('request', (r) => note(r.url()));
  page.on('websocket', (ws) => note(ws.url()));

  // Sizes come from the DevTools protocol, which also reports files read from disk.
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  const addresses = new Map(), types = new Map(), sizes = new Map(), failedImages = new Set();
  cdp.on('Network.requestWillBeSent', (e) => { addresses.set(e.requestId, e.request.url); types.set(e.requestId, e.type); });
  cdp.on('Network.responseReceived', (e) => { if (e.type === 'Image' && e.response.status >= 400) failedImages.add(e.response.url); });
  cdp.on('Network.loadingFailed', (e) => { if (types.get(e.requestId) === 'Image' && !e.canceled) failedImages.add(addresses.get(e.requestId)); });
  cdp.on('Network.loadingFinished', (e) => {
    const address = addresses.get(e.requestId);
    if (!address || /^(data|blob):/.test(address)) return;
    let size = e.encodedDataLength;
    if (!size && address.startsWith('file:')) { try { size = statSync(fileURLToPath(address)).size; } catch { size = 0; } }
    sizes.set(address, Math.max(size, sizes.get(address) ?? 0));
  });

  const shots = [];
  const shoot = async (file, label, newRow = false) => {
    const path = join(out, file);
    await snap(page, { path });
    shots.push({ file, path, label, newRow });
  };

  const started = Date.now();
  const response = await page.goto(url, { waitUntil: 'commit' });
  if (response?.status() >= 400) throw new Error(`HTTP ${response.status()}`);
  for (const at of FIRST_SECOND) {
    await sleep(Math.max(0, at - (Date.now() - started)));
    const actual = Date.now() - started;
    await shoot(`${width.name}-first-${pad(at, 4)}ms.png`, `first second: ${actual} ms`);
  }
  await page.waitForLoadState('load', { timeout: 15000 }).catch(() => errors.push('the load event did not fire within 15 s'));
  await page.evaluate(() => document.fonts.ready.then(() => true));

  const canvases = new Map();
  const broken = new Set();
  const contrast = new Map();
  let scrolls = 0;
  for (const percent of positions) {
    scrolls = await page.evaluate(travel, percent);
    await page.evaluate(settle, wait);
    await shoot(`${width.name}-scroll-${pad(percent)}.png`, `scrolled ${percent}%`, percent === positions[0]);

    for (const src of await page.evaluate(brokenImages)) broken.add(src);

    const visible = await page.evaluate(findCanvases);
    if (visible.length) {
      // Show one canvas at a time over an unlikely colour, so only what it drew can be seen.
      const style = await page.addStyleTag({ content: 'html *{visibility:hidden!important;transition:none!important}html,body{background:rgb(1,254,127)!important}[data-vc-solo]{visibility:visible!important;opacity:1!important;mix-blend-mode:normal!important;filter:none!important;background:none!important}' });
      for (const c of visible) {
        await page.evaluate((id) => document.querySelector(`[data-vc-canvas="${id}"]`)?.setAttribute('data-vc-solo', ''), c.id);
        const png = await snap(page, { clip: { x: c.x, y: c.y, width: c.width, height: c.height } });
        const share = await pixels(lab, [png], 'uniform');
        await page.evaluate((id) => document.querySelector(`[data-vc-canvas="${id}"]`)?.removeAttribute('data-vc-solo'), c.id);
        const seen = canvases.get(c.id) ?? { name: c.name, decorative: c.decorative, visibleAt: [], blankAt: [] };
        seen.visibleAt.push(percent);
        if (share >= 0.998) seen.blankAt.push(percent);
        canvases.set(c.id, seen);
      }
      await style.evaluate((node) => node.remove());
    }

    const texts = await page.evaluate(findTextOverPictures);
    if (texts.length) {
      const frames = [];
      for (const colour of ['transparent', 'rgb(255,0,255)', 'rgb(0,255,0)']) {
        const style = await page.addStyleTag({ content: `[data-vc-text]{color:${colour}!important;-webkit-text-fill-color:${colour}!important;text-decoration-color:transparent!important;caret-color:transparent!important;transition:none!important}` });
        frames.push(await snap(page));
        await style.evaluate((node) => node.remove());
      }
      await page.evaluate(() => document.querySelectorAll('[data-vc-text]').forEach((e) => e.removeAttribute('data-vc-text')));
      const ratios = await pixels(lab, frames, 'contrast', texts);
      texts.forEach((t, i) => {
        const needed = t.large ? 3 : 4.5;
        if (ratios[i] === null || ratios[i] >= needed) return;
        const worst = contrast.get(t.text);
        const found = { text: t.text, ratio: Math.floor(ratios[i] * 100) / 100, needed, scroll: percent, faded: t.faded, decorative: t.decorative };
        // A solid finding outranks one taken while the text was part faded.
        if (!worst || (worst.faded && !found.faded) || (worst.faded === found.faded && found.ratio < worst.ratio)) contrast.set(t.text, found);
      });
    }
  }

  const shifts = await page.evaluate(() => window.__vcShifts ?? []);
  await context.close();

  const files = [...sizes].map(([address, bytes]) => ({ url: address, kb: kb(bytes), bytes })).sort((a, b) => b.bytes - a.bytes);
  const sheet = `contact-${width.name}.jpg`;
  await contactSheet(lab, join(out, sheet), `${width.name} ${width.viewport.width}x${width.viewport.height}  |  ${url.split('/').slice(-2).join('/')}`, shots, width);
  return {
    contactSheet: sheet,
    shots: shots.map((s) => s.file),
    scrolls: scrolls > 0,
    weight: { totalKB: kb(files.reduce((sum, f) => sum + f.bytes, 0)), requests: files.length, heaviest: files.slice(0, 10).map(({ url: address, kb: size }) => ({ url: address, kb: size })) },
    otherHosts: [...hosts].map(([host, requests]) => ({ host, requests })),
    layoutShift: { score: shiftScore(shifts), sources: [...new Set(shifts.filter((s) => !s.input && s.value > 0.01 && s.source).map((s) => s.source))].slice(0, 5) },
    canvases: [...canvases.values()],
    brokenImages: [...new Set([...broken, ...failedImages])],
    contrast: [...contrast.values()].sort((a, b) => a.ratio - b.ratio),
    scriptErrors: [...new Set(errors)],
  };
}

async function frameTimes({ browser, url, width, cpu, timing }) {
  const context = await browser.newContext(contextOptions(width));
  const page = await context.newPage();
  await page.goto(url, { waitUntil: 'load' });
  await sleep(1000);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  const deltas = await page.evaluate(scrollFrames, timing);
  await context.close();
  if (!deltas.length) return null;
  const sorted = [...deltas].sort((a, b) => a - b);
  const at = (q) => Math.round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] * 10) / 10;
  return { cpuSlowdown: cpu, frames: sorted.length, medianMs: at(0.5), p95Ms: at(0.95), longestMs: at(1), over50ms: sorted.filter((d) => d > 50).length };
}

// A page that stops answering must end the run, not leave CI waiting for ever.
async function within(ms, what, work) {
  let timer;
  const late = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`the page stopped answering during ${what} (gave up after ${Math.round(ms / 1000)} s)`)), ms); });
  try { return await Promise.race([work, late]); } finally { clearTimeout(timer); }
}

async function graphics(lab) {
  const renderer = await lab.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl');
    const info = gl?.getExtension('WEBGL_debug_renderer_info');
    return gl ? String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : 'none';
  });
  return { renderer, software: renderer === 'none' || /swiftshader|llvmpipe|softpipe|software|basic render/i.test(renderer) };
}

export async function visit({ browser, url, out, positions, wait, cpu, timing }) {
  const labContext = await browser.newContext({ viewport: { width: 800, height: 600 } });
  const lab = await labContext.newPage();
  const gpu = await graphics(lab);
  const widths = {};
  for (const width of WIDTHS) {
    const limit = 60000 + positions.length * (wait * 4 + 15000);
    widths[width.name] = await within(limit, `the ${width.name} screenshots`, visitWidth({ browser, lab, url, out, width, positions, wait }));
    widths[width.name].frameTime = timing ? await within(60000 + timing * 5, `the ${width.name} scroll timing`, frameTimes({ browser, url, width, cpu, timing })) : null;
  }
  await labContext.close();
  return { graphics: gpu, scrollPositions: positions, widths };
}

// ---------- turning measurements into findings ----------

export const BUDGETS = { weight: 'KB of total weight per width', hosts: 'other hosts contacted', shift: 'layout shift score', frame: 'ms, 95th percentile frame while scrolling' };

export function judge({ widths, graphics: gpu }, budgets) {
  const errors = [], warnings = [];
  const short = (address) => (address.length > 90 ? `...${address.slice(-87)}` : address);
  for (const [name, w] of Object.entries(widths)) {
    for (const e of w.scriptErrors) errors.push(`${name}: ${e}`);
    for (const src of w.brokenImages) errors.push(`${name}: image failed to load: ${short(src)}`);
    for (const c of w.canvases.filter((x) => x.blankAt.length)) {
      const always = c.blankAt.length === c.visibleAt.length;
      if (c.decorative && !always) continue; // an ember or grain layer is allowed to be empty at times
      (c.decorative ? warnings : always ? errors : warnings).push(`${name}: canvas ${c.name} is blank or one colour ${always ? 'everywhere it was seen' : `at ${c.blankAt.join(', ')}% scroll`}`);
    }
    for (const t of w.contrast) (t.faded || t.decorative ? warnings : errors).push(`${name}: text over a picture reads ${t.ratio}:1, needs ${t.needed}:1, at ${t.scroll}% scroll: "${t.text}"${t.faded ? ' (part faded at that moment)' : ''}${t.decorative ? ' (hidden from screen readers, so perhaps decoration)' : ''} (color.text-contrast)`);
    for (const h of w.otherHosts) warnings.push(`${name}: ${h.requests} request(s) to another host: ${h.host}`);
    if (w.layoutShift.score > 0.1) warnings.push(`${name}: layout shift ${w.layoutShift.score}, above 0.1${w.layoutShift.sources.length ? `, moved: ${w.layoutShift.sources.join(' ')}` : ''} (perf.vitals)`);

    const over = (key, value, unit) => { if (budgets[key] !== undefined && value > budgets[key]) errors.push(`${name}: over budget: ${key} is ${value}${unit}, limit ${budgets[key]}${unit}`); };
    over('weight', w.weight.totalKB, ' KB');
    over('hosts', w.otherHosts.length, '');
    over('shift', w.layoutShift.score, '');
    if (budgets.frame !== undefined && w.frameTime && w.frameTime.p95Ms > budgets.frame) {
      if (gpu.software) warnings.push(`${name}: frame budget NOT enforced without a real GPU: 95th percentile ${w.frameTime.p95Ms} ms, limit ${budgets.frame} ms`);
      else over('frame', w.frameTime.p95Ms, ' ms');
    }
  }
  return { errors, warnings };
}

export function summary({ url, errors, warnings, visit: v, budgets }, file) {
  const lines = ['# Capture summary', '', url, ''];
  lines.push(v.graphics.software
    ? `**Frame times are misleading here: no real GPU, the page is drawn in software (${v.graphics.renderer}).** Compare them only with other runs on this machine, and check speed on a real device.`
    : `Graphics: ${v.graphics.renderer}.`, '');
  lines.push('| | Weight | Requests | Other hosts | Layout shift | Frame median / 95th | Contact sheet |', '|---|---|---|---|---|---|---|');
  for (const [name, w] of Object.entries(v.widths)) {
    const f = w.frameTime;
    lines.push(`| ${name} | ${w.weight.totalKB} KB | ${w.weight.requests} | ${w.otherHosts.map((h) => h.host).join(', ') || 'none'} | ${w.layoutShift.score} | ${f ? `${f.medianMs} / ${f.p95Ms} ms (CPU x${f.cpuSlowdown})` : 'n/a'} | ${w.contactSheet} |`);
  }
  for (const [name, w] of Object.entries(v.widths)) {
    lines.push('', `## Heaviest files, ${name}`, '', ...w.weight.heaviest.map((h) => `- ${h.kb} KB ${h.url.split('/').slice(-3).join('/')}`));
    if (!w.scrolls) lines.push('', `The ${name} page does not scroll the document, so every position shows the same screen.`);
  }
  if (Object.keys(budgets).length) lines.push('', `Budgets: ${Object.entries(budgets).map(([k, n]) => `${k}=${n}`).join(', ')}`);
  for (const [title, list] of [['Errors', errors], ['Warnings', warnings]]) lines.push('', `## ${title} (${list.length})`, '', ...(list.length ? list.slice(0, 40).map((x) => `- ${x}`) : ['None.']), ...(list.length > 40 ? [`- ${list.length - 40} more in report.json`] : []));
  writeFileSync(file, `${lines.join('\n')}\n`);
}
