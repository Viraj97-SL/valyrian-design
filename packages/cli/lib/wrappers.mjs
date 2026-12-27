// Framework wrappers and usage snippets, all built on one contract: mount(element, options)
// returns an object with destroy(), and the piece reports what happens as "<id>:<name>" events.
import path from 'node:path';
import { read } from './catalog.mjs';
import { posix } from './project.mjs';

export const componentName = (id) => id.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join('');

const jsFiles = (piece) => piece.files.filter((f) => f.endsWith('.js'));

export function events(piece) {
  const source = [...jsFiles(piece).map((f) => piece.dir + f), ...(piece.tsx ? [piece.tsx] : [])].map(read).join('\n');
  const found = [...source.matchAll(/\bemit\(\s*['"]([a-z][a-z-]*)['"]/g), ...source.matchAll(new RegExp(`['"\`]${piece.id}:([a-z][a-z-]*)`, 'g'))];
  return [...new Set(found.map((m) => m[1]))].sort();
}

/** The height the React original gives itself, or null when it fills its parent. */
export const ownHeight = (piece) => {
  const n = piece.tsx && /(?:minHeight|height): (\d+)/.exec(read(piece.tsx))?.[1];
  return n ? Number(n) : null;
};
const boxStyle = (piece) => (ownHeight(piece) ? `height:${ownHeight(piece)}px` : 'height:100%;min-height:480px');

// How a wrapper finds the runtime files at run time. The bundler must leave this import alone,
// because each piece loads its own images and fonts from the folder it sits in.
export const baseExpr = (ctx) => (ctx.vite && ctx.base.startsWith('/') && ctx.framework !== 'sveltekit' && ctx.framework !== 'next'
  ? `\`\${import.meta.env.BASE_URL.replace(/\\/?$/, '/')}${ctx.base.slice(1)}\`` : `'${ctx.base}'`);
const loadExpr = (piece, base) => `import(/* @vite-ignore */ /* webpackIgnore: true */ /* turbopackIgnore: true */ new URL(\`\${${base}}/${piece.id}/${piece.id}.js\`, window.location.href).href)`;
const NOTE = (piece) => `Added by valyrian-design: ${piece.title}. The piece itself is in the served valyrian/${piece.id}/ folder.`;

/** The piece's own typed React component, behind a small gate that loads the runtime first. */
function reactTs(piece, ctx) {
  const source = read(piece.tsx).replaceAll('\r\n', '\n').replace(/^'use client';\n/, '');
  const line = new RegExp(`(?:^//[^\\n]*\\n)?^import \\{ mount \\} from '\\./${piece.id}\\.js';?$`, 'm');
  if (!line.test(source)) throw new Error(`${piece.id}.tsx does not import mount the usual way`);
  const name = componentName(piece.id);
  const client = ctx.framework === 'next' ? "'use client';\n" : '';
  const view = `${client}// ${NOTE(piece)}\n// The component from the library, with only its import of the runtime changed.\n${source.replace(line, '// eslint-disable-next-line @typescript-eslint/no-explicit-any\nlet mount: any;\n/** Hands over the runtime once it has loaded. */\nexport const provide = (loaded: unknown) => { mount = loaded; };')}`;
  const forwards = /forwardRef/.test(source);
  const open = forwards
    ? `export const ${name} = forwardRef<unknown, Props>(function ${name}({ base = DEFAULT_BASE, ...props }, ref) {`
    : `export function ${name}({ base = DEFAULT_BASE, ...props }: Props) {`;
  const gate = `${client}// ${NOTE(piece)}
import { ${forwards ? 'forwardRef, ' : ''}useEffect, useState, type ComponentProps } from 'react';
import { ${name} as View, provide } from './${name}View';

const DEFAULT_BASE = ${baseExpr(ctx)};
type Props = ComponentProps<typeof View> & { /** Where the runtime files are served from. */ base?: string };

${open}
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    ${loadExpr(piece, 'base')}
      .then((m) => { provide(m.mount); if (live) setReady(true); })
      .catch((e) => console.error('${piece.id} did not load. Check that the valyrian folder is served.', e));
    return () => { live = false; };
  }, [base]);
  const shown = props as unknown as ComponentProps<typeof View>;
  if (!ready) return <div className={shown.className} style={{ ${ownHeight(piece) ? `height: ${ownHeight(piece)}` : "height: '100%'"}, ...shown.style }} />;
  return <View {...shown}${forwards ? ' ref={ref as never}' : ''} />;
${forwards ? '});' : '}'}
export default ${name};
`;
  return { [`${name}.tsx`]: gate, [`${name}View.tsx`]: view };
}

function reactJs(piece, ctx) {
  const name = componentName(piece.id);
  return { [`${name}.jsx`]: `${ctx.framework === 'next' ? "'use client';\n" : ''}// ${NOTE(piece)}
import { useEffect, useRef } from 'react';

const DEFAULT_BASE = ${baseExpr(ctx)};
const EVENTS = ${JSON.stringify(events(piece)).replaceAll('"', "'")};

/** options go to mount() and are documented at the top of ${piece.id}.js. */
export function ${name}({ options = {}, base = DEFAULT_BASE, onReady, onEvent, className, style }) {
  const host = useRef(null), latest = useRef({});
  latest.current = { options, onReady, onEvent };
  const key = JSON.stringify(options);
  useEffect(() => {
    const el = host.current;
    let live = true, api;
    const hear = (e) => latest.current.onEvent?.(e.type.slice(${piece.id.length + 1}), e.detail);
    EVENTS.forEach((n) => el.addEventListener(\`${piece.id}:\${n}\`, hear));
    ${loadExpr(piece, 'base')}
      .then((m) => { if (!live) return; api = m.mount(el, { ...latest.current.options }); latest.current.onReady?.(api); })
      .catch((e) => console.error('${piece.id} did not load.', e));
    return () => { live = false; api?.destroy(); EVENTS.forEach((n) => el.removeEventListener(\`${piece.id}:\${n}\`, hear)); };
  }, [key, base]);
  return <div ref={host} className={className} style={{ position: 'relative', ${ownHeight(piece) ? `height: ${ownHeight(piece)}` : "height: '100%', minHeight: 480"}, ...style }} />;
}
export default ${name};
` };
}

function vue(piece, ctx) {
  const t = (s) => (ctx.ts ? s : '');
  const names = events(piece);
  return { [`${componentName(piece.id)}.vue`]: `<!-- ${NOTE(piece)} -->
<script setup${t(' lang="ts"')}>
import { onBeforeUnmount, onMounted, ref, toRaw, watch } from 'vue';

// options go to mount() and are documented at the top of ${piece.id}.js.
const props = defineProps({ options: { type: Object, default: () => ({}) }, base: { type: String, default: undefined } });
const emit = defineEmits(${JSON.stringify(['ready', ...names]).replaceAll('"', "'")});
const BASE = ${baseExpr(ctx)};
const EVENTS${t(': string[]')} = ${JSON.stringify(names).replaceAll('"', "'")};
const host = ref${t('<HTMLDivElement | null>')}(null);
let api${t(': any')} = null;
let run = 0;

const hear = (e${t(': Event')}) => (emit${t(' as (name: string, value: unknown) => void')})(e.type.slice(${piece.id.length + 1}), (e${t(' as CustomEvent')}).detail);
function stop() { run++; api?.destroy(); api = null; }
async function start() {
  stop();
  const mine = run;
  const m = await ${loadExpr(piece, 'props.base ?? BASE')};
  if (mine !== run || !host.value) return;
  api = m.mount(host.value, { ...toRaw(props.options) });
  emit('ready', api);
}
onMounted(() => { EVENTS.forEach((n) => host.value!.addEventListener(\`${piece.id}:\${n}\`, hear)); start(); });
onBeforeUnmount(stop);
watch(() => JSON.stringify(props.options) + props.base, start);
defineExpose({ api: () => api });
</script>

<template>
  <div ref="host" style="position: relative; ${boxStyle(piece).replaceAll(':', ': ').replaceAll(';', '; ')}"></div>
</template>
`.replaceAll('host.value!.', ctx.ts ? 'host.value!.' : 'host.value.') };
}

function svelte(piece, ctx) {
  const t = (s) => (ctx.ts ? s : '');
  return { [`${componentName(piece.id)}.svelte`]: `<!-- ${NOTE(piece)} -->
<script${t(' lang="ts"')}>
  // options go to mount() and are documented at the top of ${piece.id}.js.
  let { options = {}, base = undefined, onready = undefined, onevent = undefined, class: className = '' }${t(`: {
    options?: Record<string, unknown>; base?: string; class?: string;
    onready?: (api: any) => void; onevent?: (name: string, detail: unknown) => void;
  }`)} = $props();
  const BASE = ${baseExpr(ctx)};
  const EVENTS${t(': string[]')} = ${JSON.stringify(events(piece)).replaceAll('"', "'")};
  let host${t(': HTMLDivElement | undefined')} = $state();
  const key = $derived(JSON.stringify(options));

  $effect(() => {
    key; // mount again when the options change
    const el = host!, from = base ?? BASE;
    let live = true;
    let api${t(': any')};
    const hear = (e${t(': Event')}) => onevent?.(e.type.slice(${piece.id.length + 1}), (e${t(' as CustomEvent')}).detail);
    EVENTS.forEach((n) => el.addEventListener(\`${piece.id}:\${n}\`, hear));
    ${loadExpr(piece, 'from')}
      .then((m) => { if (!live) return; api = m.mount(el, JSON.parse(key)); onready?.(api); })
      .catch((e) => console.error('${piece.id} did not load.', e));
    return () => { live = false; api?.destroy(); EVENTS.forEach((n) => el.removeEventListener(\`${piece.id}:\${n}\`, hear)); };
  });
</script>

<div bind:this={host} class={className} style="position: relative; ${boxStyle(piece).replaceAll(':', ': ').replaceAll(';', '; ')}"></div>
`.replace('const el = host!,', ctx.ts ? 'const el = host!,' : 'const el = host,') };
}

function astro(piece, ctx) {
  const name = componentName(piece.id);
  return { [`${name}.astro`]: `---
// ${NOTE(piece)}
// options must be plain data. They are documented at the top of ${piece.id}.js.
const { options = {}, base = ${baseExpr(ctx)} } = Astro.props;
---
<div data-valyrian="${piece.id}" data-src={\`\${base}/${piece.id}/${piece.id}.js\`} data-options={JSON.stringify(options)} style="position: relative; ${boxStyle(piece).replaceAll(':', ': ').replaceAll(';', '; ')}"></div>

<script>
  for (const el of document.querySelectorAll${ctx.ts ? '<HTMLElement>' : ''}('[data-valyrian="${piece.id}"]')) {
    import(/* @vite-ignore */ new URL(el.dataset.src${ctx.ts ? '!' : ''}, window.location.href).href)
      .then((m) => m.mount(el, JSON.parse(el.dataset.options${ctx.ts ? '!' : ''})))
      .catch((e) => console.error('${piece.id} did not load.', e));
  }
</script>
` };
}

/** react-ts needs TypeScript; without it React projects get the plain mount() wrapper. */
export function flavour(project, flag) {
  const kind = flag ?? { next: 'react', react: 'react', vue: 'vue', svelte: 'svelte', sveltekit: 'svelte', astro: 'astro', vite: 'module', html: 'html' }[project.framework];
  return kind === 'react' ? (project.ts ? 'react-ts' : 'react-js') : kind;
}

export function wrapper(piece, ctx) {
  const make = { 'react-ts': piece.tsx ? reactTs : reactJs, 'react-js': reactJs, vue, svelte, astro }[ctx.flavour];
  return make ? make(piece, ctx) : {};
}

const ENTRIES = {
  next: ['app/page.tsx', 'app/page.jsx', 'app/page.js', 'src/app/page.tsx', 'src/app/page.jsx', 'src/app/page.js', 'pages/index.tsx', 'src/pages/index.tsx'],
  react: ['src/App.tsx', 'src/App.jsx'], vue: ['src/App.vue'], svelte: ['src/App.svelte'], sveltekit: ['src/routes/+page.svelte'], astro: ['src/pages/index.astro'],
};

const jsx = (props) => Object.entries(props).map(([k, v]) => ` ${k}=${typeof v === 'string' ? `"${v}"` : `{${literal(v)}}`}`).join('');
const literal = (v) => JSON.stringify(v).replace(/"([A-Za-z_]\w*)":/g, '$1: ').replaceAll('"', "'").replaceAll(',', ', ').replaceAll('{', '{ ').replaceAll('}', ' }').replaceAll('{  }', '{}');

/** What to paste, with import paths relative to the file it most likely goes in. */
export function snippet(piece, ctx, exists) {
  const name = componentName(piece.id), sample = piece.sample ?? {}; // made-up values from piece.json, for props with no default
  const { children, ...props } = sample;
  const forMount = children ? { content: { title: 'Your title', text: 'What is inside' } } : props;
  const entry = (ENTRIES[ctx.framework] ?? []).find(exists);
  const from = entry ? path.posix.dirname(entry) : '.';
  const rel = (ext) => {
    if (ctx.framework === 'sveltekit' && ctx.components.startsWith('src/lib/')) return `$lib/${ctx.components.slice(8)}/${name}${ext}`;
    const r = posix(path.posix.relative(from, `${ctx.components}/${name}`));
    return `${r.startsWith('.') ? r : `./${r}`}${ext}`;
  };
  // A definite width: in a flex column that centres its children, a box with only a height is 0 wide.
  const height = ownHeight(piece) ?? 480;
  const css = `width: min(900px, 92vw); max-width: 100%; height: ${height}px`;
  const sized = (inner, open, close) => `${open}\n  ${inner}\n${close}`;
  const where = entry ? `In ${entry}:` : 'Where you want it:';
  const opts = Object.keys(forMount).length ? ` options={${literal(forMount)}}` : '';
  if (ctx.flavour === 'react-ts') {
    const tag = children ? `<${name}>${children}</${name}>` : `<${name}${jsx(props)} />`;
    return `${where}\nimport { ${name} } from '${rel('')}';\n\n${sized(tag, `<div style={{ width: 'min(900px, 92vw)', maxWidth: '100%', height: ${height} }}>`, '</div>')}`;
  }
  if (ctx.flavour === 'react-js') return `${where}\nimport { ${name} } from '${rel('.jsx')}';\n\n${sized(`<${name}${opts} />`, `<div style={{ width: 'min(900px, 92vw)', maxWidth: '100%', height: ${height} }}>`, '</div>')}`;
  if (ctx.flavour === 'vue') {
    const attr = opts ? ` :options="${literal(forMount)}"` : '';
    return `${where}\n<script setup>\nimport ${name} from '${rel('.vue')}';\n</script>\n\n<template>\n  ${sized(`<${name}${attr} />`, `<div style="${css}">`, '</div>')}\n</template>`;
  }
  if (ctx.flavour === 'svelte') return `${where}\n<script>\n  import ${name} from '${rel('.svelte')}';\n</script>\n\n${sized(`<${name}${opts} />`, `<div style="${css}">`, '</div>')}`;
  if (ctx.flavour === 'astro') return `${where}\n---\nimport ${name} from '${rel('.astro')}';\n---\n${sized(`<${name}${opts} />`, `<div style="${css}">`, '</div>')}`;
  const args = Object.keys(forMount).length ? `, ${literal(forMount)}` : '';
  const box = `<div id="${piece.id}" style="${css}"></div>`;
  if (ctx.flavour === 'module') {
    return `${box}\n\n// in your entry module\nconst base = import.meta.env.BASE_URL.replace(/\\/?$/, '/');\nimport(/* @vite-ignore */ new URL(\`\${base}${ctx.base ? `${ctx.base.slice(1)}/` : ''}${piece.id}/${piece.id}.js\`, location.href).href)\n  .then(({ mount }) => mount(document.getElementById('${piece.id}')${args}));`;
  }
  const import_ = ctx.framework === 'html' ? `.${ctx.base}` : ctx.base;
  return `${ctx.framework === 'html' ? 'In a page at the top of your project' : 'In any page'} (serve it over http; browsers block modules opened from disk):\n${box}\n<script type="module">\n  import { mount } from '${import_}/${piece.id}/${piece.id}.js';\n  mount(document.getElementById('${piece.id}')${args});\n</script>`;
}

// --- charts: one loader component for React, and the plain HTML lines ---

const chartNote = (chart) => `Added by valyrian-design: ${chart.title}. The chart itself is in the served valyrian/charts/ folder.`;

/** A React component that loads the served runtime, so no bundler rewrites the chart's own relative paths. */
export function chartWrapper(chart, ctx) {
  const name = componentName(chart.id);
  const ts = ctx.flavour === 'react-ts';
  const t = (s) => (ts ? s : '');
  // Themed charts take new data through update(data) and a new look by mounting again.
  const apply = chart.themed ? 'live.current?.update(latest.current.data);' : 'live.current?.update({ data: latest.current.data, ...latest.current.options });';
  const code = `'use client';
// ${chartNote(chart)}
import { useEffect, useRef${t(', type CSSProperties')} } from 'react';
${t(`
type Chart = { update(next: unknown): void; destroy(): void };
export type ${name}Props = {
  /** Leave undefined while it loads. The shape is in the chart's chart.json. */
  data?: unknown;
  /** Passed to mount(): theme${chart.themed ? ", mode: 'auto' | 'light' | 'dark', frame" : ', frame: false, background'} and the chart's own. */
  options?: Record<string, unknown>;
  /** Where the charts folder is served. */
  base?: string;
  className?: string;
  style?: CSSProperties;
};
`)}
export function ${name}({ data, options, base = ${baseExpr({ ...ctx, base: `${ctx.base}/charts` })}, className, style }${t(`: ${name}Props`)}) {
  const host = useRef${t('<HTMLDivElement>')}(null);
  const live = useRef${t('<Chart | null>')}(null);
  const latest = useRef({ data, options });
  latest.current = { data, options };
  const look = JSON.stringify(options ?? {});

  useEffect(() => {
    let gone = false;
    import(/* @vite-ignore */ /* webpackIgnore: true */ /* turbopackIgnore: true */ new URL(\`\${base}/${chart.id}/${chart.id}.js\`, window.location.href).href)
      .then(({ mount }) => {
        if (gone) return;
        live.current = mount(host.current${t('!')}, { ...latest.current.options });
        ${apply}
      })
      .catch((error) => console.error('${name} could not load from ' + base, error));
    return () => { gone = true; live.current?.destroy(); live.current = null; };
  }, [base${chart.themed ? ', look' : ''}]);

  useEffect(() => { ${apply} }, [data${chart.themed ? '' : ', look'}]);

  return <div ref={host} className={className} style={style} />;
}
`;
  return { [`${name}.${ts ? 'tsx' : 'jsx'}`]: code.replaceAll('\\`', '`').replaceAll('\\$', '$') };
}

export function chartSnippet(chart, ctx, exists) {
  const name = componentName(chart.id);
  const url = `${ctx.base}/charts/${chart.id}`;
  const rel = ctx.inPublic && ctx.base === '' ? '' : ctx.base.startsWith('/') && ctx.framework === 'html' ? '.' : '';
  const give = chart.themed ? 'chart.update(sample);' : 'chart.update({ data: sample });';
  const html = `Plain HTML, served over HTTP:
<div id="${chart.id}"></div>
<script type="module">
  import { mount } from '${rel}${url}/${chart.id}.js';
  const chart = mount(document.getElementById('${chart.id}')${chart.themed ? ", { mode: 'auto' }" : ''}); // shows loading
  const sample = await (await fetch('${rel}${url}/data.json')).json(); // sample data: send your own in this shape
  ${give}
</script>`;
  if (!ctx.flavour.startsWith('react')) return html;
  const file = path.join(ctx.root, ctx.components, name);
  const app = ['src/app/page.tsx', 'app/page.tsx', 'src/App.tsx', 'src/App.jsx', 'pages/index.tsx'].find(exists) ?? 'src/App.jsx';
  let from = posix(path.relative(path.dirname(path.join(ctx.root, app)), file));
  if (!from.startsWith('.')) from = `./${from}`;
  return `React (${app}):
${ctx.framework === 'next' ? "'use client';\n" : ''}import { useEffect, useState } from 'react';
import { ${name} } from '${from}';

export default function Demo() {
  const [data, setData] = useState();
  useEffect(() => { fetch('${url}/data.json').then((r) => r.json()).then(setData); }, []); // sample data
  return <${name} data={data} />;
}

${html}`;
}
