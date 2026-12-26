/**
 * The `stage` and `edge` options, the same file in every piece that has them.
 *   stage: any CSS colour. The surface round the object comes out that colour on screen, shadows falling on it.
 *   edge: 'fade'. The picture dissolves into the page behind it, so there is no rectangle.
 */
const clamp = x => Math.min(1, Math.max(0, x));

/** A CSS colour as [r, g, b] from 0 to 1 (sRGB), or null when there is none or it cannot be read. */
export function colour(css) {
  if (css == null || css === '') return null;
  const g = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
  const read = back => { g.fillStyle = back; g.fillStyle = css; return g.fillStyle; };
  if (read('#000000') !== read('#ffffff')) { console.warn(`stage: "${css}" is not a colour`); return null; }
  g.fillRect(0, 0, 1, 1);
  return Array.from(g.getImageData(0, 0, 1, 1).data.slice(0, 3), v => v / 255);
}
export const hex = c => '#' + c.map(v => Math.round(clamp(v) * 255).toString(16).padStart(2, '0')).join('');
const light = c => c.reduce((s, v, i) => s + [.2126, .7152, .0722][i] * (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4), 0);
export const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
/** Dark or light lettering, whichever reads better on `bg`; pure black or white when the soft ones fall under 4.5 to 1. */
export function ink(bg, dark = '#17141a', pale = '#f8f5ee') {
  const best = list => list.map(h => [h, contrast(bg, colour(h))]).sort((a, b) => b[1] - a[1])[0];
  const soft = best([dark, pale]);
  return soft[1] >= 5 ? soft[0] : best(['#000000', '#ffffff'])[0];
}
/**
 * The light a pixel needs before the piece's film curve for it to come out as `rgb`:
 * film(c) = mix(a, a*a*(3-2a), punch) ^ (1/2.2), where a = aces(c * gain).
 */
export function unfilm(rgb, gain, punch) {
  const film = c => { const x = c * gain; let a = (x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14); a += (a * a * (3 - 2 * a) - a) * punch; return clamp(a) ** (1 / 2.2); };
  return rgb.map(v => { let lo = 0, hi = 16; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (film(m) < v) lo = m; else hi = m; } return lo; });
}
/**
 * Masks `node` so it dissolves at its edges. An oval for one object in the middle; `wide` keeps the corners' reach
 * for long objects, fading `x` and `y` (fractions of the box) in from each side, and `bottom` where the foot needs less than the head. Returns a function that takes it off.
 */
export function fade(node, { wide = false, solid = .56, x = .12, y = .22, bottom = y } = {}) {
  const ramp = [[0, 0], [.2, .1], [.4, .35], [.6, .65], [.8, .9], [1, 1]];
  const side = (dir, a, b) => `linear-gradient(${dir},${[...ramp.map(([t, v]) => `rgb(0 0 0/${v}) ${(t * a * 100).toFixed(1)}%`),
    ...ramp.map(([t, v]) => `rgb(0 0 0/${v}) ${(100 - t * b * 100).toFixed(1)}%`).reverse()]})`;
  const image = wide ? `${side('90deg', x, x)},${side('180deg', y, bottom)}`
    : `radial-gradient(ellipse 50% 50% at 50% 50%,${[[0, 1], [.25, .9], [.5, .6], [.75, .22], [1, 0]].map(([t, a]) => `rgb(0 0 0/${a}) ${((solid + (1 - solid) * t) * 100).toFixed(1)}%`)})`;
  Object.assign(node.style, { maskImage: image, webkitMaskImage: image });
  if (wide) { node.style.maskComposite = 'intersect'; node.style.webkitMaskComposite = 'source-in'; }
  return () => { for (const k of ['maskImage', 'webkitMaskImage', 'maskComposite', 'webkitMaskComposite']) node.style[k] = ''; };
}
/**
 * `edge: 'fade'` for a piece: `picture(node)` masks the canvas, or the element itself when a photograph stands in
 * for it, and clears the element's own ground; `off()` puts both back. Does nothing when `on` is false.
 */
export function soft(element, on, shape) {
  const before = element.style.backgroundColor; let undo = () => {};
  if (!on) return { picture() {}, off() {} };
  return { picture(node) { undo(); element.style.backgroundColor = 'transparent'; if (node) undo = fade(node, shape); },
    off() { undo(); element.style.backgroundColor = before; } };
}
/**
 * The same, for a picture graded with the ACES "Hill fit" (three.js's ACESFilmicToneMapping, and the shaders that copy
 * it): the linear light that comes out as `rgb`. three.js also scales by exposure / 0.6 first, so pass that as `gain`.
 */
export function unfilmAces(rgb, gain = 1) {
  const lin = rgb.map(v => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)), mul = (m, v) => m.map(row => row[0] * v[0] + row[1] * v[1] + row[2] * v[2]);
  const back = mul([[.64304, .31119, .04578], [.05927, .93144, .00929], [.00596, .06393, .93012]], lin);
  const fit = x => (x * (x + .0245786) - .000090537) / (x * (.983729 * x + .432951) + .238081);
  const curve = back.map(v => { let lo = 0, hi = 40; for (let i = 0; i < 48; i++) { const m = (lo + hi) / 2; if (fit(m) < v) lo = m; else hi = m; } return lo; });
  return mul([[1.76474, -.67578, -.08896], [-.14703, 1.16025, -.01322], [-.03634, -.16244, 1.19877]], curve).map(v => Math.max(0, v) / gain);
}
