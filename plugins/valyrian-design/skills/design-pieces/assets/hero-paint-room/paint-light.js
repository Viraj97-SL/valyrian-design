/** The colour sums behind the paint room. No DOM, so they can be tested on their own. */
export const ALBEDO = 0.8; // the white wall the pictures were rendered with
export const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
export const toSrgb = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

export function linearRgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) throw new TypeError(`A paint colour is six hex digits, such as #a9b59a. Got: ${hex}`);
  return [0, 2, 4].map((i) => toLinear(parseInt(m[1].slice(i, i + 2), 16) / 255));
}
/** How much of the wall's own light each channel keeps for this paint. */
export const tint = (hex) => linearRgb(hex).map((v) => v / ALBEDO);
/** One channel of one pixel: black-wall and white-wall renders (0..1, sRGB) in, painted pixel out. */
export const paintPixel = (black, white, k) =>
  toSrgb(Math.min(1, Math.max(0, toLinear(black) + (toLinear(white) - toLinear(black)) * k)));
/** The colour to lay over a card rendered white, with multiply, so that it shows this paint. */
export const cardTint = (hex) =>
  `#${tint(hex).map((v) => Math.round(toSrgb(Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('')}`;

export const luminance = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
export const contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
export const INKS = { dark: '#161a15', light: '#fffdf8' };
/** Dark or light lettering for a wall whose darkest and lightest patches behind it are these. */
export function inkFor(darkest, lightest) {
  const worst = (name) => {
    const ink = luminance(linearRgb(INKS[name]));
    return Math.min(contrast(ink, darkest), contrast(ink, lightest));
  };
  const name = worst('dark') >= worst('light') ? 'dark' : 'light';
  return { name, ratio: worst(name) };
}
