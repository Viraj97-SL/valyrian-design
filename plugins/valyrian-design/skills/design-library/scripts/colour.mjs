// Colour arithmetic shared by the material and direction builds. No dependencies.
export const srgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
export const linear = (hex) => srgb(hex).map((s) => (s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4));
export const luminance = (hex) => { const [r, g, b] = linear(hex); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a, b) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
export const floor2 = (n) => (Math.floor(n * 100) / 100).toFixed(2); // never rounds a failure up to a pass

const gamma = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
const hexOf = (rgb) => `#${rgb.map((v) => Math.round(Math.min(1, Math.max(0, gamma(v))) * 255).toString(16).padStart(2, '0')).join('')}`;
const labOfLinear = ([r, g, b]) => {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
};
export const oklab = (hex) => labOfLinear(linear(hex));
const linearOfLab = ([L, a, b]) => {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
};
/** OKLab to hex, pulling chroma in until the colour exists in sRGB. */
export function fromOklab([L, a, b]) {
  for (let k = 1; k >= 0; k -= 0.02) {
    const rgb = linearOfLab([L, a * k, b * k]);
    if (rgb.every((v) => v > -0.0005 && v < 1.0005)) return hexOf(rgb);
  }
  return hexOf(linearOfLab([L, 0, 0]));
}
export const oklch = (hex) => {
  const [L, a, b] = oklab(hex);
  const C = Math.hypot(a, b);
  const H = C < 0.0005 ? 0 : (Math.atan2(b, a) * 180) / Math.PI;
  return `oklch(${(L * 100).toFixed(2)}% ${C.toFixed(4)} ${((H + 360) % 360).toFixed(2)})`;
};
export const mix = (a, b, t) => { const [x, y] = [oklab(a), oklab(b)]; return fromOklab(x.map((v, i) => v + (y[i] - v) * t)); };

/** The nearest lightness at which `fg` reaches `min` on every background. Hue is kept. */
export function readable(fg, backgrounds, min = 4.5) {
  const passes = (c) => backgrounds.every((bg) => contrast(c, bg) >= min);
  if (passes(fg)) return fg;
  const [L, a, b] = oklab(fg);
  for (let step = 0.004; step <= 1; step += 0.004) {
    for (const to of [L - step, L + step]) {
      if (to < 0 || to > 1) continue;
      const hex = fromOklab([to, a, b]);
      if (passes(hex)) return hex;
    }
  }
  const worst = (c) => Math.min(...backgrounds.map((bg) => contrast(c, bg)));
  return worst('#000000') > worst('#ffffff') ? '#000000' : '#ffffff';
}
export const labelOn = (fill) => (contrast('#000000', fill) >= contrast('#ffffff', fill) ? '#000000' : '#ffffff');

// Full-strength colour-vision deficiency, Machado, Oliveira and Fernandes (2009), applied to linear RGB.
const CVD = {
  protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  tritan: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
};
export const VISIONS = ['normal', 'protan', 'deutan', 'tritan'];
export function lightnessAs(hex, vision) {
  const rgb = linear(hex);
  const seen = vision === 'normal' ? rgb : CVD[vision].map((row) => Math.min(1, Math.max(0, row[0] * rgb[0] + row[1] * rgb[1] + row[2] * rgb[2])));
  return labOfLinear(seen)[0];
}

/**
 * A sequential data ramp. Lightness moves one way in equal steps, so the order survives any colour vision
 * and a grey print. Hue travels from accent2 to accent to keep the steps lively. The faintest step is 3:1 on `surface`.
 */
export function ramp(surface, accent, accent2, steps = 5) {
  const dark = luminance(surface) < 0.18;
  const [, a1, b1] = oklab(accent2);
  const [, a2, b2] = oklab(accent);
  let start = oklab(surface)[0];
  for (; start >= 0 && start <= 1; start += dark ? 0.004 : -0.004) if (contrast(fromOklab([start, a1, b1]), surface) >= 3.05) break;
  const end = dark ? 0.95 : 0.26;
  return Array.from({ length: steps }, (_, i) => {
    const t = i / (steps - 1);
    const fade = 1 - 0.35 * t; // very light and very dark colours cannot hold much chroma
    return fromOklab([start + (end - start) * t, (a1 + (a2 - a1) * t) * fade, (b1 + (b2 - b1) * t) * fade]);
  });
}
