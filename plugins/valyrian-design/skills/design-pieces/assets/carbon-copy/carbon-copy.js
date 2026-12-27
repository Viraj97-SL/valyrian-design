// Copy a code: the carbon gives up its duplicate, which slides out with the sound of its own movement.
import { matrix, fit, still, control } from './player.js';
import { fade } from './stage-option.js';

const at = (name) => new URL(name, import.meta.url).href;
const W = 1200, H = 900;
const SPEC = {"quad":[[188.1,172.1],[811.0,138.2],[835.3,416.0],[191.8,452.1]],"copyQuad":[[313.4,649.8],[957.6,676.7],[957.3,811.9],[303.4,784.1]],"tuck":[-23.7,-197.9],"ground":"#515e51","label":[560,260],"copyLabel":[520,108]};
const load = (url) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });

/** Writes to the clipboard by either route, and says whether it worked. */
async function toClipboard(value) {
  try { await navigator.clipboard.writeText(value); return true; } catch { /* refused or missing: try the old way */ }
  const box = Object.assign(document.createElement('textarea'), { value, readOnly: true });
  box.style.cssText = 'position:fixed;opacity:0;inset:0 auto auto 0'; document.body.append(box); box.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch { ok = false; }
  box.remove(); return ok;
}

/** A sheet of paper dragged over another: filtered noise, as loud as the sheet is fast. */
function rustle() {
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return null;
  const ac = new A(), buf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = buf.getChannelData(0);
  for (let i = 0, n = 0; i < d.length; i++) { n = n * .55 + (Math.random() * 2 - 1) * .45; d[i] = n * (.55 + .45 * (Math.random() > .985 ? 2.4 : 1)); }
  const src = Object.assign(ac.createBufferSource(), { buffer: buf, loop: true }), band = ac.createBiquadFilter(), gain = ac.createGain();
  band.type = 'bandpass'; band.frequency.value = 3600; band.Q.value = .6; gain.gain.value = 0;
  src.connect(band).connect(gain).connect(ac.destination); src.start();
  return { speed(s) { gain.gain.setTargetAtTime(Math.min(.22, s * .12), ac.currentTime, .012); band.frequency.setTargetAtTime(2600 + Math.min(2, s) * 1300, ac.currentTime, .02); }, close() { ac.close(); } };
}

/**
 * mount(element, { code, hint, label, doneLabel, failedLabel, sound, stage, edge })
 * Events: carbon-copy:copy (detail.code), carbon-copy:fail.
 */
export function mount(element, options = {}) {
  let o = { code: 'SAMPLE-20', hint: 'Your code', label: 'Copy code', doneLabel: 'Copied', failedLabel: 'Copy it by hand', sound: true, ...options };
  const before = element.getAttribute('style');
  Object.assign(element.style, { display: 'grid', placeItems: 'center', overflow: 'hidden', background: o.stage || SPEC.ground, containerType: 'size' });
  const make = (tag, css) => { const n = document.createElement(tag); n.style.cssText = css; return n; };
  const root = make('div', 'position:relative;width:min(100cqw,133.333cqh);aspect-ratio:4/3;');
  const canvas = make('canvas', 'position:absolute;inset:0;width:100%;height:100%;'); canvas.setAttribute('aria-hidden', 'true');
  const sheetBox = ([w, h]) => make('div', `position:absolute;left:0;top:0;transform-origin:0 0;width:${w}px;height:${h}px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;color:#1c1b1a;line-height:1.15;`);
  const hint = make('div', 'height:42px;font-size:28px;color:#4a463f;white-space:nowrap;'), code = make('div', 'width:100%;height:118px;display:flex;align-items:center;justify-content:center;'), codeText = make('span', 'font-weight:700;letter-spacing:.04em;user-select:all;overflow-wrap:anywhere;');
  const slot = make('div', 'width:62%;height:74px;margin-top:8px;');
  code.append(codeText);
  const top = sheetBox(SPEC.label); top.append(hint, code, slot);
  const dupBox = sheetBox(SPEC.copyLabel), dup = make('span', 'font-weight:400;letter-spacing:.04em;color:#152a78;filter:blur(.6px);opacity:.9;overflow-wrap:anywhere;');
  dupBox.append(dup); dupBox.setAttribute('aria-hidden', 'true'); dupBox.style.pointerEvents = 'none';
  root.append(canvas, top, dupBox); element.append(root);
  if (o.edge !== 'hard') fade(canvas, { wide: true, x: .08, y: .06 });
  const mono = 'var(--cc-mono, "Space Mono", ui-monospace, monospace)', sans = 'var(--cc-font, "Figtree", system-ui, sans-serif)';
  codeText.style.fontFamily = dup.style.fontFamily = mono; hint.style.fontFamily = sans;
  const { button, text, say } = control({ words: slot, root }, 'cc');
  Object.assign(button.style, { border: '4px solid #8e2a14', color: '#8e2a14', fontFamily: sans, fontWeight: '700' });

  const g = canvas.getContext('2d'), emit = (type, detail) => element.dispatchEvent(new CustomEvent(`carbon-copy:${type}`, { bubbles: true, detail }));
  let pictures = null, out = 0, v = 0, goal = 0, raf = 0, last = 0, state = 'rest', dead = false, noise = null, back = 0, k = 1;

  // the duplicate starts tucked under the carbon and travels down the sheet's own length
  const offset = () => [SPEC.tuck[0] * (1 - out), SPEC.tuck[1] * (1 - out)];
  function paint() {
    if (!pictures) return;
    const [desk, copy, stack] = pictures, s = canvas.width / W, [dx, dy] = offset();
    g.drawImage(desk, 0, 0, canvas.width, canvas.height);
    g.drawImage(copy, dx * s, dy * s, canvas.width, canvas.height);
    g.drawImage(stack, 0, 0, canvas.width, canvas.height);
    dupBox.style.transform = matrix(...SPEC.copyLabel, SPEC.copyQuad.map(([x, y]) => [(x + dx) * k, (y + dy) * k]));
    // only what has cleared the carbon shows its writing
    dupBox.style.opacity = String(Math.max(0, Math.min(1, (out - .55) * 2.6)));
  }
  function size() {
    const w = root.clientWidth; if (!w) return;
    k = w / W; canvas.width = Math.round(Math.min(W, w * Math.min(2, devicePixelRatio || 1))); canvas.height = Math.round(canvas.width * .75);
    top.style.transform = matrix(...SPEC.label, SPEC.quad.map(([x, y]) => [x * k, y * k]));
    paint(); words();
  }
  function words() {
    codeText.textContent = dup.textContent = o.code; hint.textContent = o.hint;
    text.textContent = state === 'done' ? o.doneLabel : state === 'failed' ? o.failedLabel : o.label;
    fit(codeText, 92, 40); fit(dup, 82, 34); fit(text, 36);
  }
  function tick(now) {
    raf = 0; const dt = Math.min(40, last ? now - last : 16); last = now;
    for (let s = 0; s < dt; s += 4) { v += ((goal - out) * 70 - v * 14) * .004; out += v * .004; }
    noise?.speed(Math.abs(v));
    const rest = Math.abs(goal - out) < .002 && Math.abs(v) < .02;
    if (rest) { out = goal; noise?.speed(0); last = 0; }
    paint(); if (!rest && !raf && !document.hidden) raf = requestAnimationFrame(tick);
  }
  function slide(to) {
    goal = to;
    if (still()) { out = to; v = 0; paint(); return; }
    if (!raf) { last = 0; raf = requestAnimationFrame(tick); }
  }
  async function copy() {
    clearTimeout(back);
    if (o.sound && !still()) { try { noise ??= rustle(); } catch { noise = null; } }
    const ok = await toClipboard(o.code);
    if (dead) return ok;
    state = ok ? 'done' : 'failed'; words();
    if (ok) {
      // a second press tucks it back a little first, so there is always something to see
      if (out > .9) { out = .7; v = 0; }
      slide(1); say(`${o.doneLabel}: ${o.code}`); emit('copy', { code: o.code });
    } else {
      const range = document.createRange(); range.selectNodeContents(codeText); getSelection()?.removeAllRanges(); getSelection()?.addRange(range);
      slide(0); say(`${o.failedLabel}. The code is ${o.code}, now selected.`); emit('fail', { code: o.code });
    }
    back = setTimeout(() => { state = 'rest'; words(); }, ok ? 2600 : 8000);
    return ok;
  }
  button.addEventListener('click', copy);
  const hidden = () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; out = goal; v = 0; noise?.speed(0); } else paint(); };
  document.addEventListener('visibilitychange', hidden);
  const ro = new ResizeObserver(size); ro.observe(root);
  const ready = Promise.all([load(at('./desk.webp')), load(at('./copy.webp')), load(at('./stack.webp'))]).then((p) => { if (!dead) { pictures = p; size(); } }, () => { canvas.style.background = `url("${at('./still.webp')}") center/cover`; });
  words(); document.fonts?.ready.then(() => !dead && words());

  return {
    ready, button, copy,
    get state() { return state; }, get out() { return out; },
    update(more) { o = { ...o, ...more }; words(); },
    reset() { clearTimeout(back); state = 'rest'; out = goal = v = 0; words(); paint(); },
    destroy() {
      dead = true; clearTimeout(back); cancelAnimationFrame(raf); ro.disconnect(); document.removeEventListener('visibilitychange', hidden); noise?.close(); root.remove();
      if (before == null) element.removeAttribute('style'); else element.setAttribute('style', before);
    },
  };
}
