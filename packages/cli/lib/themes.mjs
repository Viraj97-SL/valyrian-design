// One theme as CSS, Tailwind 4, JSON or design tokens, built from themes.json.
import { LIBRARY, read } from './catalog.mjs';

export const FORMATS = ['css', 'tailwind4', 'json', 'figma-tokens'];
const SPACE = [0.25, 0.5, 0.75, 1, 1.5, 2.5, 4, 6.5];

const lines = (values, pad = '  ') => Object.entries(values).map(([k, v]) => `${pad}--${k}: ${v};`);
const block = (selector, body, pad = '') => [`${pad}${selector} {`, ...body, `${pad}}`].join('\n');

export function themeCss(t) {
  const out = [
    `/* ${t.title}. ${t.origin}\n   For: ${t.use}. Use: <html data-theme="${t.name}">. A theme used unchanged is a template: change it. */`,
    block(`[data-theme="${t.name}"]`, [`  color-scheme: ${t.scheme};`, ...lines(t.colors), ...lines({ shadow: t.shadow }), ...lines(t.type), ...lines(t.shape), ...lines(t.motion),
      ...SPACE.map((r, i) => `  --space-${i + 1}: calc(${r}rem * var(--density));`)]),
  ];
  const c = t.companion;
  if (c) {
    const body = (pad) => [`${pad}  color-scheme: ${c.scheme};`, ...lines(c.colors, `${pad}  `), ...lines({ shadow: c.shadow }, `${pad}  `)];
    out.push(`/* ${c.title}: the ${c.scheme} companion. Add data-scheme="${c.scheme}", or "auto" to follow the reader's setting. */`);
    out.push(block(`[data-theme="${t.name}"][data-scheme="${c.scheme}"]`, body('')));
    out.push(`@media (prefers-color-scheme: ${c.scheme}) {\n${block(`[data-theme="${t.name}"][data-scheme="auto"]`, body('  '), '  ')}\n}`);
  }
  out.push('@media (prefers-reduced-motion: reduce) {\n  [data-theme][data-theme] { --duration-fast: 0ms; --duration: 0ms; }\n}');
  return `${out.join('\n\n')}\n`;
}

// Names that do not collide with the variables the theme itself sets, so nothing refers to itself.
function tailwind(t) {
  const map = [
    ...Object.keys(t.colors).map((k) => [`color-${k}`, k]),
    ['font-theme-display', 'font-display'], ['font-theme-text', 'font-text'],
    ...['s', 'm', 'l'].map((s) => [`radius-theme-${s}`, `radius-${s}`]),
    ['shadow-theme', 'shadow'], ['ease-theme', 'ease'],
  ];
  return `/* Import after @import "tailwindcss". Utilities: bg-surface, text-on-surface, font-theme-display, rounded-theme-m, shadow-theme. */\n\n${themeCss(t)}\n@theme inline {\n${map.map(([name, from]) => `  --${name}: var(--${from});`).join('\n')}\n}\n`;
}

// Design Tokens Community Group shape ($type, $value), which Figma token plugins can import.
function tokens(t) {
  const group = (type, values) => Object.fromEntries(Object.entries(values).map(([k, v]) => [k, { $type: type, $value: v }]));
  const bezier = /cubic-bezier\(([^)]+)\)/.exec(t.motion.ease)?.[1].split(',').map(Number);
  const set = (colors) => ({ color: group('color', colors) });
  return {
    [t.scheme]: set(t.colors),
    ...(t.companion && { [t.companion.scheme]: set(t.companion.colors) }),
    font: group('fontFamily', { display: t.type['font-display'], text: t.type['font-text'] }),
    radius: group('dimension', { s: t.shape['radius-s'], m: t.shape['radius-m'], l: t.shape['radius-l'] }),
    borderWidth: group('dimension', { default: t.shape['border-width'] }),
    space: group('dimension', Object.fromEntries(SPACE.map((r, i) => [i + 1, `${Math.round(r * t.shape.density * 1000) / 1000}rem`]))),
    duration: group('duration', { fast: t.motion['duration-fast'], default: t.motion.duration }),
    ...(bezier && { easing: group('cubicBezier', { default: bezier }) }),
  };
}

export function renderTheme(t, format = 'css') {
  if (format === 'css') return themeCss(t);
  if (format === 'tailwind4') return tailwind(t);
  if (format === 'json') return `${JSON.stringify(t, null, 2)}\n`;
  if (format === 'figma-tokens') return `${JSON.stringify(tokens(t), null, 2)}\n`;
  throw new Error(`Unknown format "${format}". Use one of: ${FORMATS.join(', ')}`);
}

/** The @font-face rules and files for the families a theme names first, with their licences. */
export function themeFonts(t) {
  const families = [t.type['font-display'], t.type['font-text'], t.companion?.type?.['font-text']].filter(Boolean).map((s) => s.split(',')[0].replaceAll('"', '').trim());
  const rules = read(`${LIBRARY}fonts/fonts.css`).split(/\r?\n/).filter((l) => l.startsWith('@font-face') && families.some((f) => l.includes(`font-family:"${f}"`)));
  return { css: rules.map((r) => r.replace('url("', 'url("fonts/')).join('\n'), files: rules.map((r) => /url\("([^"]+)"/.exec(r)[1]) };
}
