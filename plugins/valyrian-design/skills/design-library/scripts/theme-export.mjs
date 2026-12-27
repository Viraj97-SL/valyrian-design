// One theme model, four export formats. Also derives a light and a dark scheme from any material palette.
// Used by export-theme.mjs, build-exports.mjs and, inlined, by the explorer page.
import { contrast, labelOn, luminance, mix, oklab, oklch, fromOklab, ramp, readable, srgb } from './colour.mjs';

/** Light and dark schemes for a material palette. The palette's own values are kept in its own scheme. */
export function schemes(p) {
  const nativeDark = luminance(p.ground) < 0.18;
  const tint = (hex, L, k) => { const [, a, b] = oklab(hex); return fromOklab([L, a * k, b * k]); };
  const make = (ground, surface, text, muted) => {
    const both = [ground, surface];
    const accent = readable(p.accent, both);
    return { ground, surface, text: readable(text, both), muted: readable(muted, both), primary: accent, 'on-primary': labelOn(accent), accent,
      quiet: readable(mix(surface, text, 0.45), [surface], 3), line: mix(surface, text, 0.5) };
  };
  const own = make(p.ground, p.surface, p.text, p.muted);
  const other = nativeDark
    ? make(tint(p.ground, 0.94, 0.25), tint(p.ground, 0.985, 0.12), tint(p.ground, 0.23, 0.6), tint(p.ground, 0.43, 0.6))
    : make(tint(p.ground, 0.19, 0.3), tint(p.ground, 0.245, 0.34), tint(p.ground, 0.945, 0.2), tint(p.ground, 0.77, 0.25));
  return nativeDark ? { dark: own, light: other } : { light: own, dark: other };
}

/** The colours every export is written from. Names follow shadcn, where --accent is a hover surface. */
export function model(c) {
  const soft = mix(c.surface, c.text, 0.07);
  const onBoth = readable(c.muted, [c.ground, c.surface, soft]);
  const data = ramp(c.surface, c.accent, c.quiet);
  const destructive = readable('#c4232b', [c.ground, c.surface]);
  return {
    background: c.ground, foreground: c.text, card: c.surface, 'card-foreground': c.text, popover: c.surface, 'popover-foreground': c.text,
    primary: c.primary, 'primary-foreground': c['on-primary'], secondary: soft, 'secondary-foreground': readable(c.text, [soft]),
    muted: soft, 'muted-foreground': onBoth, accent: soft, 'accent-foreground': readable(c.text, [soft]),
    destructive, 'destructive-foreground': labelOn(destructive), border: c.line, input: readable(c.line, [c.ground, c.surface], 3), ring: c.accent,
    link: c.accent, ...Object.fromEntries(data.map((v, i) => [`chart-${i + 1}`, v])),
  };
}

export const MODEL_PAIRS = [
  ['foreground', 'background'], ['card-foreground', 'card'], ['popover-foreground', 'popover'], ['primary-foreground', 'primary'],
  ['secondary-foreground', 'secondary'], ['muted-foreground', 'muted'], ['muted-foreground', 'background'], ['muted-foreground', 'card'],
  ['accent-foreground', 'accent'], ['destructive-foreground', 'destructive'], ['link', 'background'], ['link', 'card'],
];

/** A spec is { id, title, light, dark, display: {family, weight}, text: {family, weight}, radius, duration }. */
const family = (f) => `"${f.family}", ${/Caslon|Faustina|Petrona|Serif|Wittgenstein|Castoro|Slab|Texturina|Kalnia|Garamond|Besley|Fraunces|Literata|Newsreader|Gloock|Imbue|Redaction|Unna/.test(f.family) ? 'serif' : /Mono/.test(f.family) ? 'monospace' : 'sans-serif'}`;
const decl = (entries, pad) => entries.map(([k, v]) => `${pad}--${k}: ${v};`).join('\n');
const colours = (m, prefix = '', as = (v) => v) => Object.entries(m).map(([k, v]) => [prefix + k, as(v)]);
const head = (s, what) => `/* ${s.title}: ${what}. Fonts: ${s.display.family} and ${s.text.family}, in the design library's fonts/ folder with their licences. */\n`;
const type = (s) => [['font-display', family(s.display)], ['font-sans', family(s.text)], ['font-display-weight', s.display.weight], ['radius', `${s.radius}px`], ['duration', `${s.duration}ms`]];

export function toCss(s) {
  const [light, dark] = [model(s.light), model(s.dark)];
  return `${head(s, 'CSS variables. Add data-scheme="dark" to <html> for the dark scheme')}:root {
  color-scheme: light;
${decl([...colours(light), ...type(s)], '  ')}
}
:root[data-scheme="dark"] {
  color-scheme: dark;
${decl(colours(dark), '  ')}
}
@media (prefers-reduced-motion: reduce) { :root { --duration: 0ms; } }
`;
}

export function toTailwind(s) {
  const [light, dark] = [model(s.light), model(s.dark)];
  return `${head(s, 'Tailwind CSS v4. Gives bg-background, text-foreground, font-display and so on')}@theme {
${decl([...colours(light, 'color-', oklch), ['font-display', family(s.display)], ['font-sans', family(s.text)], ['radius-md', `${s.radius}px`], ['default-transition-duration', `${s.duration}ms`]], '  ')}
}
@layer base {
  [data-scheme="dark"] {
    color-scheme: dark;
${decl(colours(dark, 'color-', oklch), '    ')}
  }
}
`;
}

export function toShadcn(s) {
  const only = (m) => Object.entries(m).filter(([k]) => k !== 'link').map(([k, v]) => [k, oklch(v)]);
  return `${head(s, 'shadcn/ui variables. Paste into your globals.css in place of its :root and .dark blocks')}:root {
${decl([...only(model(s.light)), ['radius', `${s.radius}px`]], '  ')}
}
.dark {
${decl(only(model(s.dark)), '  ')}
}
`;
}

/** W3C Design Tokens Community Group format, 2025.10. */
export function toTokens(s) {
  const colour = (hex) => ({ $value: { colorSpace: 'srgb', components: srgb(hex).map((v) => Math.round(v * 10000) / 10000), hex } });
  const group = (m) => ({ $type: 'color', ...Object.fromEntries(Object.entries(m).map(([k, v]) => [k, colour(v)])) });
  const font = (f) => ({ $type: 'typography', $value: { fontFamily: [f.family], fontWeight: f.weight, fontSize: { value: f.size ?? 1, unit: 'rem' }, letterSpacing: { value: 0, unit: 'px' }, lineHeight: f.leading ?? 1.5 } });
  return `${JSON.stringify({
    $description: `${s.title}. Colours in a light and a dark group.`,
    light: group(model(s.light)),
    dark: group(model(s.dark)),
    type: { display: font({ ...s.display, size: 3, leading: 1.05 }), text: font(s.text) },
    shape: { radius: { $type: 'dimension', $value: { value: s.radius, unit: 'px' } } },
    motion: { duration: { $type: 'duration', $value: { value: s.duration, unit: 'ms' } } },
  }, null, 2)}\n`;
}

export const FORMATS = { css: ['CSS variables', 'css', toCss], tailwind: ['Tailwind v4', 'tailwind.css', toTailwind], shadcn: ['shadcn/ui', 'shadcn.css', toShadcn], tokens: ['W3C tokens', 'tokens.json', toTokens] };

/** Corner radius in px and base duration in ms of each direction, matching assets/directions.css. */
export const SHAPES = {
  'spar-bench': [8, 120], 'stone-chambers': [0, 150], 'glacier-clinic': [18, 240], 'harbour-noticeboard': [0, 200], 'antiquarian-case': [2, 700], 'signal-cabin': [10, 120],
  'orpiment-press': [0, 80], 'kiln-room': [30, 600], 'dye-works': [0, 800], 'night-gig': [0, 0], 'trail-head': [16, 500], 'seed-merchant': [0, 260],
};

export const directionSpec = (d) => ({ id: d.id, title: d.title, light: d.light, dark: d.dark, display: d.fonts.display, text: d.fonts.text, radius: SHAPES[d.id][0], duration: SHAPES[d.id][1] });

/** An entry of assets/themes.json, mapped to the same roles. A theme with no companion is used for both schemes. */
export function themeSpec(t) {
  // Some themes pair opposite surfaces, which these formats cannot express: there the card is a tint of the page.
  const card = (c) => (contrast(c['on-surface'], c['surface-raised']) >= 4.5 ? c['surface-raised'] : mix(c.surface, c['on-surface'], 0.04));
  const roles = (c) => ({ ground: c.surface, surface: card(c), text: c['on-surface'], muted: c.muted, primary: c.primary, 'on-primary': c['on-primary'], accent: c.link, quiet: c.control, line: c.line });
  const own = roles(t.colors);
  const other = t.companion ? roles(t.companion.colors) : own;
  const name = (v) => /^\s*"?([^",]+)/.exec(v ?? '')?.[1] ?? 'system-ui';
  return { id: t.name, title: t.title, light: t.scheme === 'light' ? own : other, dark: t.scheme === 'dark' ? own : other,
    display: { family: name(t.type['font-display']), weight: Number(t.type['display-weight'] ?? 700) }, text: { family: name(t.type['font-text']), weight: 400 },
    radius: Math.round(parseFloat(t.shape['radius-m'] ?? '8') * (String(t.shape['radius-m']).includes('rem') ? 16 : 1)), duration: parseInt(t.motion.duration ?? '200', 10) };
}
