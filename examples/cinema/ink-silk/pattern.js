/* Madderwell's sample pattern maths. No page code here, so it can be tested: node --test pattern.test.mjs
   All lengths are in centimetres. Every figure is sample data invented for this demonstration. */
(function () {
  'use strict';
  const IN = 2.54;
  const LIMITS = { bust: [70, 160], waist: [55, 150], hips: [75, 170] };
  const NAMES = { bust: 'Bust', waist: 'Waist', hips: 'Hips' };
  const LENGTHS = { knee: ['Knee', 100, 1.25], midi: ['Midi', 120, 1.5], floor: ['Floor', 145, 2], train: ['Floor with train', 145, 2.3] };
  const LININGS = { none: ['No lining', 0], cotton: ['Cotton voile', 12], silk: ['Silk habotai', 22] };
  const EASE = { bust: 4, waist: 3, hips: 5 };
  const TRAIN = 60, CLOTH_WIDTH = 140, USE = 0.55, SILK_PRICE = 38, MAKING = 260, TRAIN_MAKING = 90;

  /* The range in the chosen unit, rounded inwards so that both ends are accepted. */
  function range(key, unit) {
    const [lo, hi] = LIMITS[key];
    return unit === 'in' ? [Math.ceil(lo / IN), Math.floor(hi / IN)] : [lo, hi];
  }
  /* What a visitor typed, as centimetres, or a message that says what to do. */
  function read(key, text, unit) {
    const s = String(text).trim().replace(',', '.');
    const [lo, hi] = range(key, unit), u = unit === 'in' ? 'inches' : 'cm';
    const ask = `${NAMES[key]}: enter a number from ${lo} to ${hi} ${u}.`;
    if (!s) return { error: ask };
    if (!/^(\d+(\.\d*)?|\.\d+)$/.test(s)) return { error: ask };
    const n = Number(s);
    if (n < lo || n > hi) return { error: ask };
    return { cm: unit === 'in' ? n * IN : n };
  }
  const show = (cm, unit) => String(Math.round((unit === 'in' ? cm / IN : cm) * 10) / 10);

  function curve(a, c, b, n = 12) {
    const out = [];
    for (let i = 1; i <= n; i++) {
      const t = i / n, u = 1 - t;
      out.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]);
    }
    return out;
  }
  /* One panel as a closed outline. x is across, y runs down from the shoulder. */
  function panel(m, length, back) {
    const [, len, flare] = LENGTHS[length];
    const b = (m.bust + EASE.bust) / 2, w = (m.waist + EASE.waist) / 2, h = (m.hips + EASE.hips) / 2, hem = h * flare;
    const tail = back && length === 'train' ? TRAIN : 0;
    const strap = [b * 0.22, 0], shoulder = [b * 0.22 + 6, 1], right = [b / 2, 27], left = [-b / 2, 23];
    const waistR = [w / 2, 40], hipR = [h / 2, 60], hemR = [hem / 2, len], hemL = [-hem / 2, len];
    const pts = [strap, shoulder,
      ...curve(shoulder, [b * 0.3, 20], right),
      ...curve(right, [w / 2, 32], waistR),
      ...curve(waistR, [h / 2, 47], hipR),
      ...curve(hipR, [h / 2 + (hem - h) * 0.12, 60 + (len - 60) * 0.55], hemR),
      ...curve(hemR, [0, len + 4 + tail * 2], hemL, 24),
      ...curve(hemL, [-h / 2 - (hem - h) * 0.12, 60 + (len - 60) * 0.55], [-h / 2, 60]),
      ...curve([-h / 2, 60], [-h / 2, 47], [-w / 2, 40]),
      ...curve([-w / 2, 40], [-w / 2, 32], left),
      ...curve(left, [-b * 0.02, back ? 24 : 21], strap)];
    return { points: pts, bust: b, waist: w, hips: h, hem, length: len + tail };
  }
  function area(points) {
    let s = 0;
    for (let i = 0; i < points.length; i++) {
      const [x1, y1] = points[i], [x2, y2] = points[(i + 1) % points.length];
      s += x1 * y2 - x2 * y1;
    }
    return Math.abs(s) / 2;
  }
  function metres(panels) {
    const cm2 = panels.reduce((s, p) => s + area(p.points), 0);
    return Math.round((cm2 / (CLOTH_WIDTH * USE) / 100 + 0.5) * 10) / 10;
  }
  /* The whole quote for one set of choices. */
  function quote(m, length, lining) {
    const front = panel(m, length, false), back = panel(m, length, true);
    const silk = metres([front, back]);
    const inner = length === 'train' ? 'floor' : length;            // the lining has no train
    const lined = lining === 'none' ? 0 : metres([panel(m, inner, false), panel(m, inner, true)]);
    const price = Math.round(MAKING + silk * SILK_PRICE + lined * LININGS[lining][1] + (length === 'train' ? TRAIN_MAKING : 0));
    return { front, back, silk, lined, price };
  }
  const api = { IN, LIMITS, NAMES, LENGTHS, LININGS, range, read, show, panel, area, metres, quote };
  globalThis.Pattern = api;
})();
