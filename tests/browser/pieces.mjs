// Use: npm install --no-save playwright && node tests/browser/pieces.mjs [piece ids] [--json] [--shots folder] (no ids: every piece; not part of npm test).
//
// Checks each piece for what makes a page heavy or broken: script errors, loops at once, frames drawn at rest,
// off screen and in a hidden tab, resolution, reaction to slow frames, a lost WebGL context, touch, and destroy.
// Drawing is switched off for the timing checks and each frame is made to cost time by the pixel instead,
// so the results do not depend on the graphics card. Colours and real speed still need a real machine.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { server } from '../../scripts/serve.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url)), home = process.env.PIECES || 'plugins/valyrian-design/skills/design-pieces/assets';
const args = process.argv.slice(2), shots = args.includes('--shots') ? args.splice(args.indexOf('--shots'), 2)[1] : null, ids = args.filter((a) => !a.startsWith('--'));
if (!ids.length) ids.push(...readdirSync(join(root, home)).filter((d) => existsSync(join(root, home, d, 'piece.json'))).sort());
const load = () => { const r = createRequire(import.meta.url); try { return r('playwright'); } catch { return r(join(execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim(), 'playwright')); } };

const ENDLESS = new Set(['mist-valley', 'night-sea', 'vinyl-player', 'clay-loader']); // water, mist, a playing record and a loader at work never come to rest: they keep their speed, and are sharp when paused

/** Runs in the page before anything else: counts loops and frames, and can switch drawing off or make it slow. */
function spy(draw) {
  const S = window.__spy = { draw, cost: 0, frames: 0, loops: 0, sizes: [], gl: [], watch: false }, real = requestAnimationFrame.bind(window); let queue = new Map(), id = 0, drew = false, asked = false;
  const run = (now) => { asked = false; const list = queue; queue = new Map(); drew = false; S.loops = Math.max(S.loops, list.size); now = performance.now(); for (const f of list.values()) f(now);
    if (drew) { S.frames++; const c = S.canvas(); if (c) { const px = c.width * c.height; if (S.watch && S.sizes.at(-1)?.px !== px) S.sizes.push({ px, at: performance.now() }); if (S.cost) for (const end = performance.now() + S.cost * px / 1e6; performance.now() < end;); } } };
  window.requestAnimationFrame = (f) => { queue.set(++id, f); if (!asked) { asked = true; real(run); } return id; };
  window.cancelAnimationFrame = (n) => { queue.delete(n); };
  S.canvas = () => [...document.querySelectorAll('canvas')].filter((c) => c.clientWidth).sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight || b.width - a.width)[0];
  S.pending = () => queue.size;
  for (const P of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) for (const n of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) { const f = P.prototype[n]; P.prototype[n] = function (...a) { drew = true; if (S.draw) return f.apply(this, a); }; }
  const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { const c = get.call(this, t, ...a); if (c && /webgl/.test(t) && !S.gl.some((g) => g.c === c)) S.gl.push({ c, x: c.getExtension('WEBGL_lose_context') }); return c; };
}
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });

/** The demo page without its own timers, so that loaders stay where they are, and with the piece's handle kept. */
async function open(browser, id, options, draw = false) {
  const context = await browser.newContext(options), page = await context.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' || (/THREE|WebGL|no longer|uniform/i.test(m.text()) && m.type() === 'warning' && !/GPU stall|does not belong to this context|too many errors|WEBGL_lose_context|Context Lost|Context Restored/i.test(m.text()))) errors.push(m.text().slice(0, 200)); });
  await page.addInitScript(spy, draw);
  await page.route(/index\.html(\?.*)?$/, async (route) => { const r = await route.fetch(), t = await r.text(); await route.fulfill({ response: r, body: t.replace(/import\s*\{\s*mount\s*\}\s*from\s*(['"][^'"]+['"]);?/, `import { mount as mount_ } from $1; const setTimeout = ${/progress|stand-in|speaks once/i.test(t)} ? () => 0 : window.setTimeout, mount = (e, o) => { window.__el = e; return window.__api = mount_(e, o); };`).replace(/stage\.piece\.start\(\)/, '0') }); });
  await page.goto(`http://127.0.0.1:${server.address().port}/${home}/${id}/index.html`);
  await page.waitForFunction(() => window.__api && window.__spy.frames > 1, null, { timeout: 25000, polling: 100 }).catch(() => errors.push('never drew a frame'));
  return { page, errors, close: () => context.close() };
}
const frames = async (page, ms) => { await page.evaluate(() => { __spy.frames = __spy.loops = 0; }); await wait(ms); return page.evaluate(() => ({ frames: __spy.frames, loops: __spy.loops })); };
const size = (page) => page.evaluate(() => { const c = __spy.canvas(); return c ? { px: c.width * c.height, ratio: +(c.width / c.clientWidth).toFixed(2) } : null; });
/** How much there is to see: the spread of brightness in a picture of the stage. */
async function look(page, name) {
  const png = await page.screenshot({ path: shots ? join(shots, `${name}.png`) : undefined, timeout: 20000 });
  return page.evaluate(async (b) => { const i = await createImageBitmap(await (await fetch(`data:image/png;base64,${b}`)).blob()), c = new OffscreenCanvas(48, 36), g = c.getContext('2d'); g.drawImage(i, 0, 0, 48, 36); const d = g.getImageData(0, 0, 48, 36).data, l = []; for (let k = 0; k < d.length; k += 4) l.push(d[k] * .3 + d[k + 1] * .6 + d[k + 2] * .1); const m = l.reduce((a, x) => a + x) / l.length; return +Math.sqrt(l.reduce((a, x) => a + (x - m) ** 2, 0) / l.length).toFixed(1); }, png.toString('base64'));
}

async function check(browser, id) {
  const out = { id }, desk = await open(browser, id, { viewport: { width: 900, height: 700 }, deviceScaleFactor: 2 }), { page, errors } = desk;
  await wait(2500); for (let i = 0; i < 16 && (await frames(page, 500)).frames > 17; i++); // a first second for shaders, then any entrance
  const rest = await frames(page, 2000); out.rest = rest.frames; out.ratio = (await size(page))?.ratio;
  // a slow graphics card, and a hand that drags for two seconds, then lets go
  await page.evaluate(() => { __spy.cost = 30; __spy.watch = true; __spy.sizes = []; __spy.loops = 0; }); const at = [450, 350]; await page.mouse.move(...at); const t0 = await page.evaluate(() => performance.now()); await page.mouse.down();
  for (let i = 0; i < 24; i++) { await page.mouse.move(at[0] + Math.sin(i / 3) * 90, at[1] + Math.sin(i / 4) * 40); await wait(70); }
  const held = await page.evaluate((t) => ({ low: __spy.canvas()?.width / __spy.canvas()?.clientWidth, changes: __spy.sizes.length - 1, first: __spy.sizes[1] ? __spy.sizes[1].at - t : 0, sizes: __spy.sizes.length }), t0);
  await page.mouse.up(); await page.mouse.move(5, 5); out.slow = +held.low?.toFixed(2); out.reactMs = Math.round(held.first); out.changes = held.changes;
  out.sharpMs = await page.evaluate(async ([want, want_]) => { const t = performance.now(); for (;;) { const c = __spy.canvas(), ms = Math.round(performance.now() - t); if (c && c.width / c.clientWidth >= want * .98) return ms; if (ms > want_) return -1; await new Promise((r) => { setTimeout(r, 50); }); } }, [out.ratio, ENDLESS.has(id) ? 500 : 9000]); await wait(500); out.after = (await size(page))?.ratio; out.changesAfter = await page.evaluate((n) => __spy.sizes.length - n, held.sizes); out.loops = await page.evaluate(() => __spy.loops); await page.evaluate(() => { __spy.cost = 0; __spy.watch = false; });
  // out of sight
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); }); await wait(150); out.hidden = (await frames(page, 500)).frames;
  await page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); __el.style.translate = '0 400vh'; }); await wait(400); out.away = (await frames(page, 500)).frames;
  await page.evaluate(() => { __el.style.translate = ''; }); await page.setViewportSize({ width: 2560, height: 1440 }); await wait(500); out.bigMP = +((await size(page))?.px / 1e6).toFixed(2);
  const stop = async (page) => { await page.evaluate(() => { try { __api.destroy(); } catch (e) { __spy.broke = e.message; } }); await wait(120); const end = await frames(page, 500), broke = await page.evaluate(() => __spy.broke); if (broke) errors.push(`destroy: ${broke}`); return end.frames + end.loops; };
  out.afterDestroy = await stop(page); await desk.close();
  // the context goes away, and comes back: this one really draws
  const real = await open(browser, id, { viewport: { width: 480, height: 360 } }, true); await lose(real.page); out.afterDestroy += await stop(real.page); await real.close();
  async function lose(page) { await wait(1200); const before = await look(page, `${id}-1`);
  const live = await page.evaluate(() => { const g = __spy.gl.filter((x) => !x.c.isContextLost()); g.forEach((x) => x.x?.loseContext()); __spy.lost = g; return g.length; }); await wait(700); const gone = await look(page, `${id}-2`);
  await page.evaluate(() => __spy.lost.forEach((x) => { try { if (x.c.isContextLost()) x.x?.restoreContext(); } catch { /* it was given up on purpose */ } })); await wait(2600); const back = await look(page, `${id}-3`);
  out.contexts = live; out.look = [before, gone, back]; const drawn = (x) => x > Math.min(6, before * .4); out.lost = drawn(gone) ? 'shows something' : 'BLANK'; out.restored = drawn(back) ? 'shows something' : 'BLANK'; }
  const phone = await open(browser, id, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true }); out.phone = (await size(phone.page))?.ratio;
  // the share of the stage where a finger cannot scroll the page up or down
  out.noScroll = await phone.page.evaluate(() => { let n = 0, bad = 0; const r = __el.getBoundingClientRect(); for (let y = .04; y < 1; y += .08) for (let x = .05; x < 1; x += .1) { let e = document.elementFromPoint(r.left + r.width * x, r.top + r.height * y); n++; for (; e && e !== document.body; e = e.parentElement) { const t = getComputedStyle(e).touchAction; if (t === 'none' || t === 'pan-x') { bad++; break; } } } return `${Math.round(bad / n * 100)}%`; });
  await phone.close(); out.errors = [...errors, ...real.errors, ...phone.errors.map((e) => `phone: ${e}`)];
  out.fails = [out.errors.length && 'errors', rest.loops > 1 && 'two loops at rest', out.loops > 1 && 'two loops while dragging', out.rest > (id === 'clay-loader' ? 130 : 62) && 'draws too often at rest', out.ratio > 2 && 'over 2x', !ENDLESS.has(id) && out.after < out.ratio * .98 && 'stays blurry', (out.changes > 2 || out.changesAfter > 2) && 'pumps', out.reactMs > 1700 && 'slow to react', out.hidden && 'draws in a hidden tab', out.away > 1 && 'draws off screen', out.bigMP > 2.65 && 'too many pixels', out.lost === 'BLANK' && 'blank when the context is lost', out.restored === 'BLANK' && 'blank after the context returns', out.afterDestroy && 'still running after destroy', out.phone > 2 && 'phone over 2x'].filter(Boolean);
  return out;
}

if (shots) mkdirSync(shots, { recursive: true });
await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
const browser = await load().chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); let bad = 0; const all = [];
try {
  for (const id of ids) {
    const r = await check(browser, id).catch((e) => ({ id, errors: [e.message], fails: ['the check itself failed'] })); all.push(r); if (r.fails.length) bad++;
    if (args.includes('--json')) console.log(JSON.stringify(r)); else console.log(`${r.fails.length ? 'FAIL' : 'ok  '} ${id.padEnd(16)} rest ${r.rest} frames in 2 s at ${r.ratio}x | slow ${r.slow}x after ${r.reactMs} ms, ${r.changes} changes, then ${r.after}x after ${r.sharpMs} ms and ${r.changesAfter} changes | hidden ${r.hidden}, off screen ${r.away} | 2560x1440 ${r.bigMP} MP, phone ${r.phone}x, no scroll ${r.noScroll} | lost: ${r.lost}, back: ${r.restored} (${r.look}) | loops ${r.loops}, after destroy ${r.afterDestroy}${r.fails.length ? `\n     ${r.fails.join('; ')}${r.errors.length ? `: ${[...new Set(r.errors)].slice(0, 4).join(' | ')}` : ''}` : ''}`);
  }
} finally { await browser.close(); server.close(); server.closeAllConnections(); }
if (shots) writeFileSync(join(shots, 'pieces.json'), JSON.stringify(all, null, 1));
process.exitCode = bad ? 1 : 0;
