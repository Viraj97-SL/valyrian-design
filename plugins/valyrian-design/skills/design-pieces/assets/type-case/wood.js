/** A walnut board drawn in the page: growth rings, fibres and pores. Grain runs along x and the tile wraps. */
import { valueNoise, paint } from './bento-core.js';
export function walnut() {
  const S = 768, n = (fx, fy, s) => valueNoise(S, fx, fy, s);
  const w1 = n(3, 5, 11), w2 = n(9, 11, 12), f1 = n(18, 384, 13), f2 = n(64, 768, 14), po = n(84, 512, 15), tone = n(4, 14, 16);
  const stops = [[0, 26, 17, 11], [.35, 62, 41, 26], [.6, 98, 67, 43], [1, 148, 110, 75]];
  return paint(S, i => {
    const y = (i / S | 0) / S + (w1[i] * .7 + w2[i] * .25) * .11;
    const ring = (Math.sin(y * Math.PI * 2 * 13) * .5 + .5) ** 3, fibre = f1[i] * .55 + f2[i] * .45, pore = Math.min(1, Math.max(0, (po[i] - .68) * 5));
    const t = Math.min(1, Math.max(0, .5 + .3 * tone[i] - .3 * ring + .34 * (fibre - .5) - .35 * pore));
    let j = 1; while (j < 3 && t > stops[j][0]) j++;
    const a = stops[j - 1], b = stops[j], k = (t - a[0]) / (b[0] - a[0]);
    return [1, 2, 3].map(c => a[c] + (b[c] - a[c]) * k);
  });
}
