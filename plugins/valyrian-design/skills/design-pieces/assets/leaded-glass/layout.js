/**
 * The bento layout, the same file in every bento piece. Pure: no DOM.
 * A split treemap that keeps the order of the list. The box is cut in two between cell k-1 and cell k, side by side
 * or one above the other, and each half is cut again. So there are never holes, and reading order always runs
 * left to right, then top to bottom.
 */
export const weightOf = c => Math.min(4, Math.max(1, Math.round(Number(c?.weight) || 1)));
const AREA = .7; // added to every weight, so a weight of 1 still has room for words

export function split(cells, width, { unit = 56000, minW = 150, minH = 140, target = 1.3 } = {}) {
  const n = cells.length, W = Math.max(1, Math.round(width));
  if (!n) return { height: 0, rects: [] };
  const w = cells.map(c => weightOf(c) + AREA), total = w.reduce((a, b) => a + b, 0);
  const height = Math.round(Math.max(minH, total * unit / Math.max(W, minW)));
  const rects = [];
  const cost = (rw, rh, count) => Math.abs(Math.log(rw / rh / target))
    + (count === 1 ? 20 * (Math.max(0, minW - rw) / minW + Math.max(0, minH - rh) / minH) : 0);
  (function cut(a, b, x, y, rw, rh) {
    if (b - a === 1) { rects[a] = { x, y, w: rw, h: rh }; return; }
    let sum = 0; for (let i = a; i < b; i++) sum += w[i];
    let best = null, head = 0;
    for (let k = a + 1; k < b; k++) {
      head += w[k - 1];
      const f = head / sum, odd = Math.abs(f - .5) * 1.6;
      const beside = cost(rw * f, rh, k - a) + cost(rw * (1 - f), rh, b - k) + odd + (rw * Math.min(f, 1 - f) < minW ? 50 : 0);
      const above = cost(rw, rh * f, k - a) + cost(rw, rh * (1 - f), b - k) + odd + (rh * Math.min(f, 1 - f) < minH ? 8 : 0);
      for (const [score, cols] of [[beside, true], [above, false]]) if (!best || score < best.score) best = { score, cols, k, f };
    }
    const { cols, k, f } = best;
    if (cols) { const at = Math.round(rw * f); cut(a, k, x, y, at, rh); cut(k, b, x + at, y, rw - at, rh); }
    else { const at = Math.round(rh * f); cut(a, k, x, y, rw, at); cut(k, b, x, y + at, rw, rh - at); }
  })(0, n, 0, 0, W, height);
  return { height, rects };
}

/**
 * The phone layout. Big cells (weight 3 and 4) take the whole width. Small neighbours (1 and 2) sit side by side,
 * the heavier one wider. Each row is as tall as its weight and its content ask. Order and fill are the same promise.
 */
export function phone(cells, width, { minW = 140, minH = 140 } = {}, need = () => 0) {
  const W = Math.max(1, Math.round(width)), rects = [], tall = i => Math.max(Math.round(minH * (.7 + .25 * weightOf(cells[i]))), Math.ceil(need(i, rects[i].w)));
  let y = 0;
  for (let i = 0; i < cells.length;) {
    const pair = i + 1 < cells.length && weightOf(cells[i]) <= 2 && weightOf(cells[i + 1]) <= 2 && W >= minW * 2;
    const row = pair ? [i, i + 1] : [i];
    if (pair) {
      const a = weightOf(cells[i]) + AREA, b = weightOf(cells[i + 1]) + AREA, cut = Math.min(W - minW, Math.max(minW, Math.round(W * a / (a + b))));
      rects[i] = { x: 0, y, w: cut, h: 0 }; rects[i + 1] = { x: cut, y, w: W - cut, h: 0 };
    } else rects[i] = { x: 0, y, w: W, h: 0 };
    const h = Math.max(...row.map(tall));
    for (const j of row) rects[j].h = h;
    y += h; i += row.length;
  }
  return { height: y, rects };
}

/**
 * split(), then stretched downwards until every cell holds its content. `need(i, width)` is the least height cell i
 * can have at that width. Widths do not change when heights stretch, so one pass is enough.
 */
export function fit(cells, width, options = {}, need = () => 0) {
  if (width < (options.narrow ?? 560)) return phone(cells, width, options, need);
  const { height, rects } = split(cells, width, options);
  const k = rects.reduce((m, r, i) => Math.max(m, need(i, r.w) / Math.max(1, r.h)), 1);
  if (k <= 1) return { height, rects };
  const at = v => Math.ceil(v * k);
  return { height: at(height), rects: rects.map(r => ({ x: r.x, y: at(r.y), w: r.w, h: at(r.y + r.h) - at(r.y) })) };
}
