# valyrian-design command

Put a piece, theme or page into your own project. No dependencies, no network, nothing to publish. It needs Node 22.

From your project's folder:

```bash
npx github:Viraj97-SL/valyrian-design add wax-seal
```

| Command | Does |
|---|---|
| `list [--category <name>] [--json]` | Everything, or one category such as `Button`, `Loader`, `Chart`, `Theme` or `template` |
| `search <words...>` | Finds by name, tag or use |
| `info <id>` | What it is and which files it copies |
| `add <id...>` | Copies it in and prints what to paste |
| `prompt <id>` | The prompt that describes how a piece was made |
| `theme <id> [--format css\|tailwind4\|json\|figma-tokens]` | Prints one of our themes |
| `doctor` | Checks that files, fonts, chart imports and three.js paths resolve |

`add` takes `--to <dir>`, `--react`, `--vue`, `--svelte`, `--html`, `--dry-run` and `--force`.

## Charts

`add latency-heatmap` copies that chart and only what it reaches into `valyrian/charts/` (under `public/` where your project has one): its folder without the demo page and picture, the shared code it imports, the fonts with their licences, the textures of its world and, for ECharts charts, one entry file with the chunks it needs. Serve them as files; do not import them through a bundler, which would break their relative paths.

- React projects also get a component, such as `components/valyrian/LatencyHeatmap.tsx`. It loads the served chart.
- Other projects get plain HTML lines that call `mount()`.
- `--theme <world>` copies another look for an ECharts chart. Adding a second chart widens `_themes/worlds.css`; if you have edited that file, `add` stops unless you pass `--force`.

Tried in an empty Vite React TypeScript project (Vite 8.4, React 19.3) with `latency-heatmap` and `calibration`: build, development server and 390 px, no console errors. Other frameworks were not tried with charts.

## With the shadcn command

`registry.json` at the root lists the pieces that shadcn can carry, for a React project that already has `components.json`:

```bash
npx shadcn@latest add Viraj97-SL/valyrian-design/wax-seal
```

shadcn reads files from GitHub as text, so images and fonts would arrive broken. Only the pieces whose runtime is all text are listed, and their `still.webp` (the picture shown without WebGL) is left out. For every other piece, use `add` above. Its component is marked `'use client'` and loads the runtime from `/valyrian`.

**three.js.** A piece that uses it brings `public/valyrian/_shared/three.module.min.js` and its licence. It is not the npm package: the runtime imports that file by a relative path and your bundler never sees it. All pieces share the one copy, and adding a second piece leaves it as it is. If your project also uses `three` from npm, the two are separate and the browser loads both.

Tested with `shadcn@4.24.1`: `wax-seal` then `lantern` added from GitHub into a new Next.js 16 app. The build passed, both drew, the second add left the shared three.js alone, and the files matched the repository. `ui.shadcn.com` was not reachable, so `components.json` was written by hand with an empty `baseColor`, and the registry format was taken from the published `shadcn` package, not its documentation.

`registry.json` and `packages/cli/shadcn/` are generated. After changing a piece, run `npm run build:registry`; `npm test` fails when they are out of date.

## Where files go

| Project | Runtime files | Wrapper |
|---|---|---|
| Next.js, Vite React | `public/valyrian/` | `components/valyrian/` (under `src/` if you have one) |
| Vue, Svelte, Astro | `public/valyrian/` | the same |
| SvelteKit | `static/valyrian/` | `src/lib/valyrian/` |
| Vite without a framework | `public/valyrian/` | none, a snippet |
| Plain HTML | `valyrian/` | none, a snippet |

The pieces load their own images and fonts from the folder they sit in, so they are served as files, not bundled. All pieces share one copy of three.js in `valyrian/_shared/`. Licences are copied with fonts and three.js.

A TypeScript React project gets the piece's typed component behind a small loader. Other wrappers pass `options` straight to `mount()`; the options are documented at the top of each piece's `.js` file. Vue components emit the piece's events, Svelte ones call `onevent`. Astro options must be plain data.

## What it will not do

- Replace a file you changed, unless you pass `--force`. One conflict stops the whole `add`.
- Write outside the project, through `..`, `--to` or a link, with or without `--force`.
- Install packages. A React, Vue or Svelte wrapper expects that framework to be there already. Svelte wrappers need Svelte 5.

## Tested

Each project was created fresh, given `wax-seal` (three.js) and `espresso-pour` (no three.js), and its page was written from the printed snippets. The build was run, served and looked at in Chromium with software WebGL, on Linux.

| Project | Versions | Production build | Both pieces drawn | Errors in console |
|---|---|---|---|---|
| Next.js, TypeScript | Next 16.5, React 19.3 | passed | yes | none |
| Vite React, TypeScript | Vite 8.4, React 19.3 | passed | yes | none |
| Vite React, JavaScript | Vite 8, React 19 | passed | yes | none |
| Vue, TypeScript | Vite 8.4, Vue 3.5 | passed | yes | none |
| Svelte, TypeScript | Vite 8.4, Svelte 5.62 | passed | yes | none |
| Astro | Astro 7.5 | passed | yes | none |
| Plain HTML | none | no build step | yes | none |

Also checked:

- Development servers for Next, Vite React, Vue, Svelte and Astro, at 390 px: drawn, the seal presses, no sideways scroll.
- All 53 wrappers added to Next, React, Vue, Svelte and Astro, built and type-checked.
- All 53 pieces mounted one by one in plain HTML and through the React, Vue and Svelte wrappers: no errors.
- Vue under a Vite sub-path (`--base /sub/path/`).

Not tested: Windows and macOS (Windows path rules are unit tested), SvelteKit (unit tests only), Nuxt, React 18, and real phones.

## Notes

- A Next.js `basePath` or SvelteKit base path is not read. Pass `base="/your-path/valyrian"` to the component.
- The 61 open themes in the library are not offered here; only our own.
- Tests: `node --test tests/cli.test.mjs`.
