// Order-keeping split treemap: fills the box exactly, first cells go left or top.
export function layout(cells, width, { unit = 46000, minW = 150, minH = 130, maxH = Infinity, target = 1.35 } = {}) {
  const w = cells.map(c => Math.min(4, Math.max(1, c.weight || 1)) + .7);
  const total = w.reduce((a, b) => a + b, 0);
  const height = Math.round(Math.min(maxH, Math.max(minH, total * unit / Math.max(width, minW), cells.length * minH * minW / Math.max(width, minW))));
  const rects = [];
  const cost = (rw, rh, n) => {
    const fitW = n === 1 ? Math.max(0, minW - rw) / minW : 0, fitH = n === 1 ? Math.max(0, minH - rh) / minH : 0;
    return Math.abs(Math.log(rw / rh / target)) + 20 * (fitW + fitH);
  };
  (function split(a, b, x, y, rw, rh) {
    if (b - a === 1) { rects[a] = { x, y, w: rw, h: rh }; return; }
    let sum = 0; for (let i = a; i < b; i++) sum += w[i];
    let best, head = 0;
    for (let k = a + 1; k < b; k++) {
      head += w[k - 1];
      const f = head / sum, balance = Math.abs(f - .5) * 1.6;
      const cols = cost(rw * f, rh, k - a) + cost(rw * (1 - f), rh, b - k) + balance + (rw * Math.min(f, 1 - f) < minW ? 50 : 0);
      const rows = cost(rw, rh * f, k - a) + cost(rw, rh * (1 - f), b - k) + balance + (rh * Math.min(f, 1 - f) < minH ? 30 : 0);
      for (const [score, col] of [[cols, true], [rows, false]]) if (!best || score < best.score) best = { score, col, k, f };
    }
    const { col, k, f } = best;
    if (col) { const cut = Math.round(rw * f); split(a, k, x, y, cut, rh); split(k, b, x + cut, y, rw - cut, rh); }
    else { const cut = Math.round(rh * f); split(a, k, x, y, rw, cut); split(k, b, x, y + cut, rw, rh - cut); }
  })(0, cells.length, 0, 0, Math.round(width), height);
  return { height, rects };
}
