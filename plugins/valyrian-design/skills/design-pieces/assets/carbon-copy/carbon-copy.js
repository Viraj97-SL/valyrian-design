// Copy a code: the carbon gives up its duplicate, which slides out with the sound of its own movement.
import { matrix, fit, still, stage, control } from './player.js';

const at = (name) => new URL(name, import.meta.url).href;
const SPEC = {"core":[150,20,1100,860],"quad":[[188.1,172.1],[811.0,138.2],[835.3,416.0],[191.8,452.1]],"copyQuad":[[313.4,669.8],[957.6,696.7],[957.3,831.9],[303.4,804.1]],"tuck":[-23.7,-197.9],"ground":"#374237","label":[560,260],"copyLabel":[520,108],"copy":[273,418,927,482],"stack":[139,27,1002,704]};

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
 * mount(element, { code, hint, label, doneLabel, failedLabel, sound })
 * The picture fills the element, so give it a width and a height.
 * Events: carbon-copy:copy (detail.code), carbon-copy:fail.
 */
export function mount(element, options = {}) {
  let o = { code: 'SAMPLE-20', hint: 'Your code', label: 'Copy code', doneLabel: 'Copied', failedLabel: 'Copy it by hand', sound: true, ...options };
  const make = (tag, css) => { const n = document.createElement(tag); n.style.cssText = css; return n; };
  // the duplicate starts tucked under the carbon and travels down the sheet's own length
  let out = 0, v = 0, goal = 0, state = 'rest', dead = false, noise = null, back = 0, dupBox = null, view = null;
  const offset = () => [SPEC.tuck[0] * (1 - out), SPEC.tuck[1] * (1 - out)];
  function layers(g, [copy, stack]) {
    const [dx, dy] = offset(), [cx, cy, cw, ch] = SPEC.copy;
    g.drawImage(copy, cx + dx, cy + dy, cw, ch);
    g.drawImage(stack, ...SPEC.stack);
    dupBox.style.transform = matrix(...SPEC.copyLabel, view.place(SPEC.copyQuad.map(([x, y]) => [x + dx, y + dy])));
    // only what has cleared the carbon shows its writing
    dupBox.style.opacity = String(Math.max(0, Math.min(1, (out - .55) * 2.6)));
  }
  view = stage(element, { base: at('./desk.webp'), wide: at('./wide.webp'), extra: [at('./copy.webp'), at('./stack.webp')], draw: layers, quad: SPEC.quad, hit: SPEC.quad, ground: SPEC.ground, label: SPEC.label, core: SPEC.core });
  view.area.remove();
  Object.assign(view.words.style, { flexDirection: 'column', color: '#1c1b1a', lineHeight: '1.15' });

  const hint = make('div', 'height:42px;font-size:28px;color:#4a463f;white-space:nowrap;'), code = make('div', 'width:100%;height:118px;display:flex;align-items:center;justify-content:center;'), codeText = make('span', 'font-weight:700;letter-spacing:.04em;user-select:all;pointer-events:auto;overflow-wrap:anywhere;');
  const slot = make('div', 'width:62%;height:74px;margin-top:8px;');
  code.append(codeText); view.words.append(hint, code, slot);
  dupBox = make('div', `position:absolute;left:0;top:0;transform-origin:0 0;width:${SPEC.copyLabel[0]}px;height:${SPEC.copyLabel[1]}px;display:flex;align-items:center;justify-content:center;pointer-events:none;`);
  const dup = make('span', 'font-weight:400;letter-spacing:.04em;color:#0b1850;filter:blur(.6px);overflow-wrap:anywhere;text-align:center;line-height:1.15;');
  dupBox.append(dup); dupBox.setAttribute('aria-hidden', 'true'); view.root.append(dupBox);
  const mono = 'var(--cc-mono, "Space Mono", ui-monospace, monospace)', sans = 'var(--cc-font, "Figtree", system-ui, sans-serif)';
  codeText.style.fontFamily = dup.style.fontFamily = mono; hint.style.fontFamily = sans;
  const { button, text, say } = control({ words: slot, root: view.root }, 'cc');
  Object.assign(button.style, { border: '4px solid #76200c', color: '#76200c', fontFamily: sans, fontWeight: '700' });
  const emit = (type, detail) => element.dispatchEvent(new CustomEvent(`carbon-copy:${type}`, { bubbles: true, detail }));

  function words() {
    codeText.textContent = dup.textContent = o.code; hint.textContent = o.hint;
    text.textContent = state === 'done' ? o.doneLabel : state === 'failed' ? o.failedLabel : o.label;
    fit(codeText, 92, 40); fit(dup, 82, 34); fit(text, 36);
  }
  function slide(to) {
    goal = to;
    if (still()) { out = to; v = 0; view.paint(); return; }
    view.play((dt) => {
      for (let t = 0; t < dt; t += 4) { v += ((goal - out) * 70 - v * 14) * .004; out += v * .004; }
      noise?.speed(Math.abs(v));
      if (Math.abs(goal - out) >= .002 || Math.abs(v) >= .02) return true;
      out = goal; noise?.speed(0); return false;
    });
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
  const quiet = () => { if (document.hidden) noise?.speed(0); };
  document.addEventListener('visibilitychange', quiet);
  view.onsize = words;
  words(); document.fonts?.ready.then(() => !dead && words());

  return {
    ready: view.ready, button, copy,
    get state() { return state; }, get out() { return out; },
    update(more) { o = { ...o, ...more }; words(); },
    reset() { clearTimeout(back); state = 'rest'; out = goal = v = 0; view.play(() => false); words(); view.paint(); },
    destroy() { dead = true; clearTimeout(back); document.removeEventListener('visibilitychange', quiet); noise?.close(); view.destroy(); },
  };
}
