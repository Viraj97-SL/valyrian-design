/**
 * Slide drawer: your pictures as mounted slides in an oak drawer on a window sill. Choose one and it
 * rises to the window, where the light comes through it.
 *
 *   const drawer = mount(element, { title: 'Spring visits', items: [{ src: 'a.jpg', caption: 'The hall', group: 'Rooms' }] });
 *   element.addEventListener('slide-drawer:select', e => e.detail);   // { index, item }
 *   drawer.select(3); drawer.next(); drawer.previous(); drawer.find('hall'); drawer.open(); drawer.setItems([...]); drawer.destroy();
 *
 * `group` names the dividers; without it they count in tens. The label on the drawer is your title.
 * The parts that matter: the drawer is baked in two halves, back and front, so that live slides stand
 * between them. The held slide is lifted a little brighter (the `light` option, 1 for none) with a warm
 * edge; the full view shows the file untouched.
 */
import { pictures, view, el, still, styles } from './gallery.js';
import { colour } from './stage-option.js';

const url = (f) => new URL(f, import.meta.url).href;
const WINDOW = url('./window.webp'), BACK = url('./drawer-back.webp'), FRONT = url('./drawer-front.webp'), MOUNT = url('./mount.webp');
const PLATE = 680 / 1400;
// where the floor of the baked drawer is, as shares of its picture
const FLOOR = { front: { y: 0.733, x0: 0.05, x1: 0.95 }, back: { y: 0.47, x0: 0.104, x1: 0.896 } };
// the slide mount's window, as shares of the mount
const PANE = { x: 48 / 660, y: 36 / 480, w: 564 / 660, h: 360 / 480 };

const CSS = `
.sd{position:relative;box-sizing:border-box;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:10px;padding:clamp(8px,1.6vw,18px) clamp(4px,1.6vw,20px);background:#d9d5cb url("${WINDOW}") center bottom/cover;font:14px/1.4 system-ui,sans-serif;color:#2b241c;overflow:hidden;text-align:left}
.sd *{box-sizing:border-box}
.sd-scene{position:relative;margin:0 auto}
.sd-plate{position:absolute;left:0;bottom:0;width:100%;height:auto;pointer-events:none;user-select:none}
.sd-mount{position:absolute;display:block;margin:0;padding:0;border:0;background:none;font:inherit;color:inherit}
.sd-mount .sd-card{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.sd-pane{position:absolute;left:${PANE.x * 100}%;top:${PANE.y * 100}%;width:${PANE.w * 100}%;height:${PANE.h * 100}%;background:#15110e;overflow:hidden}
.sd-pane img{display:block;width:100%;height:100%;object-fit:contain;pointer-events:none}
.sd-slot .sd-pane img{object-fit:cover}
.sd-slot{cursor:pointer;touch-action:manipulation;filter:drop-shadow(0 -1px 2px rgb(40 24 8/.28));transition:translate .18s}
.sd-slot:hover{translate:0 -7px}
.sd-slot[aria-current=true]{visibility:hidden}
.sd-slot:focus-visible{outline:3px solid #14100c;outline-offset:2px}
.sd-held{z-index:5;cursor:zoom-in;transform-origin:0 0}
.sd-held .sd-card{filter:sepia(.14) brightness(1.04)}
.sd-held::before{content:"";position:absolute;inset:3%;border-radius:8px;box-shadow:0 0 26px 12px rgb(255 206 132/.72),0 0 70px 22px rgb(255 222 170/.4);pointer-events:none}
.sd-held .sd-pane img{filter:brightness(var(--light,1.14))}
.sd-held .sd-pane::after{content:"";position:absolute;inset:0;box-shadow:inset 0 0 14px 3px rgb(255 228 184/.5);pointer-events:none}
.sd-held.rising{transition:transform .55s cubic-bezier(.2,.75,.25,1)}
.sd-held.rising .sd-pane img{animation:sd-light .7s ease-out}
.sd-held.rising::before{animation:sd-glow .7s ease-out}
@keyframes sd-light{from{filter:brightness(.55)}}
@keyframes sd-glow{from{opacity:0}}
.sd-held:focus-visible{outline:none}
.sd-held:focus-visible .sd-pane{outline:4px solid #14100c;outline-offset:2px}
.sd-tape{position:absolute;left:8%;right:8%;bottom:3.5%;height:13%;display:flex;align-items:center;justify-content:center;padding:0 8px;background:#f2deae;color:#33260f;border-radius:2px;box-shadow:0 1px 2px rgb(60 40 10/.25);font:14px/1.2 Georgia,"Times New Roman",serif;white-space:nowrap;overflow:hidden}
.sd-tape span{overflow:hidden;text-overflow:ellipsis}
.sd-label{position:absolute;display:flex;align-items:center;justify-content:center;margin:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;color:#33260f;font-family:Georgia,"Times New Roman",serif;font-weight:700;z-index:3;pointer-events:none}
.sd-bar{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:8px;max-width:100%}
.sd-dividers{display:flex;flex-wrap:wrap;justify-content:center;gap:4px;margin:0;padding:0;border:0}
.sd button.sd-btn{min-height:44px;min-width:56px;padding:6px 14px;border:1px solid #7a5a33;border-radius:4px;background:#f6f1e6;color:#2b241c;font:inherit;cursor:pointer;box-shadow:0 2px 4px rgb(40 24 8/.22);overflow-wrap:anywhere}
.sd button.sd-btn:hover{background:#fff}
.sd button.sd-tab{border-radius:9px 9px 2px 2px;border-bottom-width:3px;background:#e9d8ae}
.sd button.sd-tab:hover{background:#f3e5c0}
.sd button.sd-btn[aria-pressed=true]{background:#4a3018;color:#fbf4e4;border-color:#4a3018}
.sd button.sd-btn[aria-pressed=true]:hover{background:#62421f}
.sd button.sd-btn:focus-visible,.sd input:focus-visible{outline:3px solid #14100c;outline-offset:2px;box-shadow:0 0 0 7px #ffb347}
.sd input{width:min(230px,60vw);min-height:44px;padding:6px 12px;border:1px solid #7a5a33;border-radius:4px;background:#fffdf8;color:#2b241c;font:inherit;font-size:16px}
.sd-count{margin:0;padding:8px 12px;background:#f6f1e6;border-radius:3px;min-width:7em;text-align:center}
.sd-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
@media (prefers-reduced-motion:reduce){.sd-slot,.sd-held.rising{transition:none}.sd-held.rising .sd-pane img,.sd-held.rising::before{animation:none}}
`;

/** The dividers: the groups in the order they first appear, or tens. Returns [{ name, at }]. */
export function dividers(items) {
  const out = [];
  if (items.some((it) => it.group)) {
    items.forEach((it, i) => { const name = String(it.group ?? 'Others'); if (!out.some((d) => d.name === name)) out.push({ name, at: i }); });
  } else if (items.length > 10) {
    for (let i = 0; i < items.length; i += 10) out.push({ name: `${i + 1}–${Math.min(items.length, i + 10)}`, at: i });
  }
  return out;
}

/** Indices whose caption, description or divider holds every word typed. */
export function matches(items, text) {
  const words = String(text).toLocaleLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return items.flatMap((it, i) => { const hay = `${it.caption} ${it.alt} ${it.group ?? ''} ${i + 1}`.toLocaleLowerCase(); return words.every((w) => hay.includes(w)) ? [i] : []; });
}

/**
 * @param {HTMLElement} element  takes its height from its width and the window's height
 * @param {object} [options] items, title (the label on the drawer), start, light (1.14), stage (a CSS colour), onSelect, onOpen
 */
export function mount(element, { items = [], title = 'Slides', start = 0, light = 1.14, stage, onSelect, onOpen } = {}) {
  const drop = styles('slide-drawer', CSS);
  const root = el('div', 'sd', element);
  root.setAttribute('role', 'region'); root.setAttribute('aria-label', title);
  if (colour(stage)) Object.assign(root.style, { backgroundImage: 'none', backgroundColor: stage });
  root.style.setProperty('--light', light);
  const scene = el('div', 'sd-scene', root);
  const back = el('img', 'sd-plate', scene); back.src = BACK; back.alt = '';
  const slots = el('div', '', scene);
  const front = el('img', 'sd-plate', scene); front.src = FRONT; front.alt = ''; front.style.zIndex = 2;
  const plate = el('p', 'sd-label', scene, title);
  const heldB = el('button', 'sd-mount sd-held', scene); heldB.type = 'button';

  const tabs = el('fieldset', 'sd-dividers', root);
  el('legend', 'sd-sr', tabs, 'Dividers');
  const bar = el('div', 'sd-bar', root);
  const button = (parent, cls, text, run) => { const b = el('button', `sd-btn ${cls}`, parent, text); b.type = 'button'; b.addEventListener('click', run); return b; };
  const prevB = button(bar, '', 'Previous', () => select(at - 1));
  const count = el('p', 'sd-count', bar);
  const nextB = button(bar, '', 'Next', () => select(at + 1));
  const search = el('input', '', bar);
  search.type = 'search'; search.placeholder = 'Find a slide'; search.setAttribute('aria-label', 'Find a slide by its words. Enter goes to the next match.');
  const live = el('p', 'sd-sr', root); live.setAttribute('role', 'status');

  let list = pictures(items), at = 0, page = -1, cols = 3, W = 0, H = 0, DW = 0, viewer = null, found = [];
  const rows = 4, per = () => cols * rows;

  const card = (parent, i, large) => {
    const pane = el('span', 'sd-pane', parent), img = el('img', '', pane);
    img.alt = ''; img.decoding = 'async'; img.loading = 'lazy'; img.src = large ? list[i].large : list[i].src;
    const mount_ = el('img', 'sd-card', parent); mount_.src = MOUNT; mount_.alt = '';
    return img;
  };
  /** Where slot k of a page stands: front row first. */
  function slot(k) {
    const d = Math.floor(k / cols), c = k % cols, t = d / (rows - 1), mix = (a, b) => a + (b - a) * t;
    const x0 = mix(FLOOR.front.x0, FLOOR.back.x0) * DW, x1 = mix(FLOOR.front.x1, FLOOR.back.x1) * DW, col = (x1 - x0) / cols;
    const w = col * 0.88, h = (w * 480) / 660, bottom = H - DW * PLATE * (1 - mix(FLOOR.front.y, FLOOR.back.y));
    return { x: x0 + col * c + (col - w) / 2, y: bottom - h, w, h, z: 1 };
  }
  const heldBox = () => {
    const w = Math.round(Math.min(W * 0.9, 580, ((H - DW * PLATE * 0.66) * 660) / 480));
    return { x: Math.round((W - w) / 2), y: 4, w, h: Math.round((w * 480) / 660) };
  };
  const place = (node, r) => Object.assign(node.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });

  function deal() {
    slots.replaceChildren();
    const from = page * per();
    // back rows first, so that nearer slides stand in front of them
    for (let i = Math.min(list.length, from + per()) - 1; i >= from; i--) {
      const b = el('button', 'sd-mount sd-slot', slots); b.type = 'button'; b.dataset.i = i;
      card(b, i, false);
      b.setAttribute('aria-label', `Slide ${i + 1} of ${list.length}: ${list[i].alt}`);
      place(b, slot(i - from));
      b.addEventListener('click', () => select(i, true));
    }
  }
  function marks() {
    for (const b of slots.children) {
      const on = +b.dataset.i === at;
      b.setAttribute('aria-current', String(on)); b.tabIndex = -1;
    }
    const tabs_ = [...tabs.querySelectorAll('button')], cur = dividers(list).reduce((n, d, k) => (d.at <= at ? k : n), 0);
    tabs_.forEach((b, k) => b.setAttribute('aria-pressed', String(k === cur)));
    count.textContent = list.length ? `${at + 1} of ${list.length}` : 'No slides yet';
    prevB.disabled = at <= 0; nextB.disabled = at >= list.length - 1;
  }
  /** Puts the chosen slide in the hand. `rise` carries it up from its place in the drawer. */
  function lift(rise) {
    const it = list[at];
    heldB.hidden = !it;
    if (!it) return;
    heldB.classList.remove('rising');
    heldB.replaceChildren();
    card(heldB, at, true).loading = 'eager';
    const tape = el('span', 'sd-tape', heldB);
    el('span', '', tape, it.caption || it.alt);
    heldB.setAttribute('aria-label', `${it.alt}, slide ${at + 1} of ${list.length}. Left and right arrows change slide, Enter opens it.`);
    const to = heldBox();
    place(heldB, to);
    heldB.style.transform = '';
    const k = at - page * per();
    if (rise && !still() && k >= 0 && k < per()) {
      const from = slot(k);
      heldB.style.transform = `translate(${from.x - to.x}px,${from.y - to.y}px) scale(${from.w / to.w})`;
      void heldB.offsetWidth;   // the starting place is taken up before the way is opened
      heldB.classList.add('rising');
      heldB.style.transform = '';
    }
  }
  function select(i, rise = true, quiet) {
    if (!list.length) return;
    const next = Math.max(0, Math.min(list.length - 1, i | 0)), moved = next !== at;
    at = next;
    const want = Math.floor(at / per());
    if (want !== page) { page = want; deal(); }
    marks(); lift(rise && moved);
    if (!moved || quiet) return;
    live.textContent = `${list[at].alt}. ${at + 1} of ${list.length}`;
    const detail = { index: at, item: list[at] };
    element.dispatchEvent(new CustomEvent('slide-drawer:select', { detail, bubbles: true }));
    onSelect?.(detail);
  }
  function open() {
    if (!list[at] || viewer) return;
    const detail = { index: at, item: list[at] };
    element.dispatchEvent(new CustomEvent('slide-drawer:open', { detail, bubbles: true }));
    onOpen?.(detail);
    viewer = view({ items: list, index: at, label: title, from: () => heldB.querySelector('.sd-pane img'), onChange: (k) => select(k, false), onClose: () => { viewer = null; } });
  }
  function find(text, after) {
    found = matches(list, text);
    if (!String(text).trim()) { marks(); return found; }
    if (!found.length) { count.textContent = 'No match'; live.textContent = 'No slide matches.'; return found; }
    const i = after ? found.find((k) => k > at) ?? found[0] : found.includes(at) ? at : found[0];
    select(i, true, true);
    count.textContent = `${found.indexOf(i) + 1} of ${found.length} found`;
    live.textContent = `${count.textContent}: ${list[i].alt}`;
    return found;
  }

  function tabsUp() {
    for (const b of tabs.querySelectorAll('button')) b.remove();
    const d = dividers(list);
    tabs.hidden = d.length < 2;
    for (const one of d) button(tabs, 'sd-tab', one.name, () => select(one.at));
  }
  function layout() {
    const room = root.clientWidth;
    if (!room) return;
    W = Math.floor(Math.min(room - (room < 600 ? 8 : 40), 1100));
    const tall = Math.max(340, innerHeight - (room < 600 ? 260 : 160));
    DW = Math.floor(Math.min(W, 880, tall / 0.92));
    cols = DW < 560 ? 2 : 3;
    // room above the drawer for the slide in the hand, so that the others and the label stay in view
    const hand = (Math.min(W * 0.9, 580, (Math.max(200, tall - DW * PLATE * 0.66) * 660) / 480) * 480) / 660;
    H = Math.round(hand + DW * PLATE * 0.66);
    Object.assign(scene.style, { width: `${W}px`, height: `${H}px` });
    for (const node of [back, front]) Object.assign(node.style, { width: `${DW}px`, left: `${(W - DW) / 2}px` });
    // the slots are reckoned from the drawer's own left edge
    slots.style.cssText = `position:absolute;left:${(W - DW) / 2}px;top:0;width:${DW}px;height:${H}px`;
    const size = Math.max(12, Math.round(DW * 0.02));
    Object.assign(plate.style, { left: `${(W - DW) / 2 + DW * 0.392}px`, width: `${DW * 0.216}px`, bottom: `${DW * PLATE * (1 - 0.732)}px`, height: `${DW * PLATE * 0.062}px`, fontSize: `${size}px` });
    page = list.length ? Math.floor(at / per()) : 0;
    deal(); marks(); lift(false);
  }

  heldB.addEventListener('click', () => { if (!swiped) open(); });
  let down = null, swiped = false;
  heldB.style.touchAction = 'pan-y';
  heldB.addEventListener('pointerdown', (e) => { swiped = false; down = e.isPrimary ? { x: e.clientX, y: e.clientY } : null; });
  heldB.addEventListener('pointerup', (e) => {
    if (!down) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { swiped = true; select(at + (dx < 0 ? 1 : -1)); }
    down = null;
  });
  heldB.addEventListener('pointercancel', () => { down = null; });
  root.addEventListener('keydown', (e) => {
    if (e.target === search || e.ctrlKey || e.metaKey || e.altKey) return;
    const to = { ArrowLeft: at - 1, ArrowRight: at + 1, ArrowUp: at + cols, ArrowDown: at - cols, PageUp: at - per(), PageDown: at + per(), Home: 0, End: list.length - 1 }[e.key];
    if (to == null) return;
    e.preventDefault(); select(to);
    if (e.target.closest('.sd-scene')) heldB.focus({ preventScroll: true });
  });
  search.addEventListener('input', () => find(search.value));
  search.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); find(search.value, true); } });

  let width = 0, tallness = innerHeight;
  const watch = new ResizeObserver(() => { if (root.clientWidth !== width) { width = root.clientWidth; layout(); } });
  const resized = () => { if (Math.abs(innerHeight - tallness) > 120) { tallness = innerHeight; layout(); } };
  addEventListener('resize', resized);
  at = Math.max(0, Math.min(list.length - 1, start | 0));
  tabsUp(); width = root.clientWidth; layout(); watch.observe(root);

  return {
    select: (i) => select(i), next: () => select(at + 1), previous: () => select(at - 1), find: (t) => find(t), open,
    get index() { return at; },
    setItems(next) { viewer?.destroy(); list = pictures(next); at = 0; search.value = ''; tabsUp(); layout(); },
    destroy() { watch.disconnect(); removeEventListener('resize', resized); viewer?.destroy(); root.remove(); drop(); },
  };
}
