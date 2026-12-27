/**
 * What the picture galleries share, the same file in each of them: the list of pictures, and the full
 * view that grows out of a picture and goes back into it.
 *
 * A picture is { src, large?, alt?, caption?, width?, height? } or just its address. `large` is the bigger
 * file, used when one is looked at closely. `width` and `height` (any unit) reserve its shape before it loads.
 * Pictures are shown as they are: no filter, tint or blend is ever put on them.
 */
export function pictures(items = []) {
  return (Array.isArray(items) ? items : []).map((it, i) => {
    const o = typeof it === 'string' ? { src: it } : { ...it };
    o.caption = o.caption == null ? '' : String(o.caption);
    o.alt = o.alt ?? (o.caption || `Picture ${i + 1}`);
    o.large = o.large || o.src;
    o.aspect = o.width > 0 && o.height > 0 ? o.width / o.height : 0;
    return o;
  });
}

export const el = (tag, cls, parent, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  parent?.appendChild(node);
  return node;
};

export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A stylesheet put in once for each name, taken out when its last user goes. */
export function styles(name, css) {
  const doc = document, id = `${name}-css`;
  let node = doc.getElementById(id);
  if (!node) { node = el('style', '', doc.head, css); node.id = id; node.dataset.users = '0'; }
  node.dataset.users = String(+node.dataset.users + 1);
  return () => { node.dataset.users = String(+node.dataset.users - 1); if (node.dataset.users === '0') node.remove(); };
}

const VIEW_CSS = `
.gv{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;background:transparent;color:#f4f1ea;font:15px/1.4 system-ui,sans-serif;overflow:hidden;overscroll-behavior:contain;touch-action:pinch-zoom}
.gv::backdrop{background:transparent}
.gv-veil{position:absolute;inset:0;background:#0e0d0c}
.gv-pic{position:absolute;display:block;object-fit:contain;user-select:none;-webkit-user-drag:none}
.gv-foot{position:absolute;left:0;right:0;bottom:0;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px;padding:10px 12px max(12px,env(safe-area-inset-bottom))}
.gv-cap{flex:1 0 100%;margin:0;text-align:center;max-height:4.3em;overflow:auto;overflow-wrap:anywhere}
.gv button{min-width:48px;min-height:44px;padding:0 14px;border:1px solid #77726a;border-radius:8px;background:#1d1b19;color:inherit;font:inherit;cursor:pointer}
.gv button:hover{background:#34312d}
.gv button[aria-pressed=true]{background:#f4f1ea;color:#141210;border-color:#f4f1ea}
.gv button[aria-pressed=true]:hover{background:#fff}
.gv button:disabled{color:#8d877d;background:#171513;cursor:default}
.gv button:focus-visible{outline:3px solid #ffb347;outline-offset:2px}
.gv .gv-close{position:absolute;top:max(10px,env(safe-area-inset-top));right:12px}
`;

/**
 * The full view. `from(i)` gives the element picture `i` sits in on the page, so it can grow out of it and
 * return to it. `actions(i)` may add buttons: [{ label, pressed, run() }]. Returns { close() }.
 */
export function view({ items, index = 0, from, actions, onChange, onClose, label = 'Picture' }) {
  const drop = styles('gallery-view', VIEW_CSS), opener = document.activeElement;
  const dialog = el('dialog', 'gv', document.body);
  dialog.setAttribute('aria-label', label);
  const veil = el('div', 'gv-veil', dialog), img = el('img', 'gv-pic', dialog), foot = el('div', 'gv-foot', dialog);
  const cap = el('p', 'gv-cap', foot);
  cap.setAttribute('aria-live', 'polite');
  const button = (text, cls, parent, run) => { const b = el('button', cls, parent, text); b.type = 'button'; b.addEventListener('click', run); return b; };
  const prev = button('Previous', '', foot, () => step(-1)), extra = el('span', '', foot), next = button('Next', '', foot, () => step(1));
  extra.style.display = 'contents';
  const shut = button('Close', 'gv-close', dialog, () => close());
  let at = index, gone = false, token = 0;

  const fit = (aspect) => {
    const W = dialog.clientWidth, H = dialog.clientHeight, top = 62, bottom = foot.offsetHeight + 6, side = W < 600 ? 8 : 40;
    const bw = W - side * 2, bh = Math.max(80, H - top - bottom), w = Math.min(bw, bh * aspect), h = w / aspect;
    return { left: (W - w) / 2, top: top + (bh - h) / 2, width: w, height: h };
  };
  const box = (r) => ({ left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  const home = () => {
    const r = from?.(at)?.getBoundingClientRect();
    return r && r.width && r.bottom > 0 && r.top < innerHeight ? r : null;
  };
  // the file's own shape wins over a declared one, so nothing is ever cut off
  const aspectOf = () => (img.complete && img.naturalWidth ? img.naturalWidth / img.naturalHeight : items[at].aspect || 1.5);
  const place = () => Object.assign(img.style, box(fit(aspectOf())));
  const glide = (a, b, done) => {
    if (still() || !img.animate) { done?.(); return; }
    // only on the way is it cropped to the shape of where it came from
    img.style.objectFit = 'cover';
    const anim = img.animate([box(a), box(b)], { duration: 320, easing: 'cubic-bezier(.2,.7,.2,1)' });
    anim.onfinish = anim.oncancel = () => { img.style.objectFit = ''; done?.(); };
  };

  function extras() {
    const held = document.activeElement?.dataset.action;
    extra.replaceChildren();
    (actions?.(at) ?? []).forEach((a, k) => {
      const b = button(a.label, '', extra, () => { a.run(); extras(); });
      b.dataset.action = k;
      if (a.pressed != null) b.setAttribute('aria-pressed', String(!!a.pressed));
      if (held === String(k)) b.focus();
    });
  }
  function show() {
    const it = items[at], mine = ++token;
    // the small file first, which the page already has, then the large one over it
    img.src = it.src; img.alt = it.alt;
    if (it.large !== it.src) { const big = new Image(); big.onload = () => { if (mine === token && !gone) img.src = it.large; }; big.src = it.large; }
    cap.textContent = `${it.caption ? `${it.caption}. ` : ''}${at + 1} of ${items.length}`;
    prev.disabled = next.disabled = items.length < 2;
    extras(); place();
    img.addEventListener('load', () => mine === token && !gone && place(), { once: true });
  }
  function step(d) {
    if (items.length < 2) return;
    at = (at + d + items.length) % items.length;
    show(); onChange?.(at);
    if (!still() && img.animate) img.animate([{ opacity: 0, translate: `${d * 40}px 0` }, { opacity: 1, translate: '0 0' }], { duration: 220, easing: 'ease-out' });
  }
  function finish() {
    if (gone) return;
    gone = true;
    removeEventListener('resize', place);
    dialog.close?.(); dialog.remove(); drop();
    (from?.(at)?.closest('button, [tabindex]') ?? opener)?.focus?.();
    onClose?.(at);
  }
  let closing = false;
  function close() {
    if (closing || gone) return;
    closing = true;
    const r = home();
    foot.hidden = shut.hidden = true;
    if (still() || !veil.animate) return finish();
    veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 320, fill: 'forwards' });
    if (r) glide(img.getBoundingClientRect(), r, finish);
    else img.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }).onfinish = finish;
  }

  dialog.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  dialog.addEventListener('close', finish);
  dialog.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
  });
  let down = null;
  dialog.addEventListener('pointerdown', (e) => { down = e.isPrimary && !e.target.closest('button') ? { x: e.clientX, y: e.clientY, on: e.target } : null; });
  dialog.addEventListener('pointercancel', () => { down = null; });
  dialog.addEventListener('pointerup', (e) => {
    if (!down) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) step(dx < 0 ? 1 : -1);
    else if (dy > 90 && dy > Math.abs(dx) * 1.4) close();
    else if (down.on === veil && Math.hypot(dx, dy) < 6) close();
    down = null;
  });
  addEventListener('resize', place);

  dialog.showModal();
  show();
  const r = home();
  shut.focus();
  if (!still() && veil.animate) veil.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260 });
  if (r) glide(r, fit(aspectOf()));
  return { close, step, get index() { return at; }, destroy: finish };
}
