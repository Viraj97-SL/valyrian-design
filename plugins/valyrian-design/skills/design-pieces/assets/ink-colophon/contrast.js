/** WCAG contrast between two #rrggbb colours, and whether black or white words work on an ink. */
export function luminance(hex) {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(hex).trim());
  if (!m) throw new RangeError(`colophon: "${hex}" is not a colour like #22345c`);
  const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1];
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4));
  return .2126 * r + .7152 * g + .0722 * b;
}

export function ratio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + .05) / (lo + .05);
}

/** The better of black and white on this colour. One of the two always reaches 4.5 to 1. */
export function textOn(hex) {
  const black = ratio(hex, '#000000'), white = ratio(hex, '#ffffff');
  return black >= white ? { name: 'black', color: '#000000', ratio: black } : { name: 'white', color: '#ffffff', ratio: white };
}
