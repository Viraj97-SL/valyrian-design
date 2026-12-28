---
name: design-charts
description: Finished charts that open with their own finding, built on small per-chart builds of Apache ECharts 6 or drawn by hand for AI and machine learning work, and themed as materials such as engraved paper, enamel, a night instrument, a botanical plate, blueprint film, risograph or a clean product panel. Use this skill when the user wants a chart, graph or dashboard panel that looks far better than a library default, needs help choosing a chart or a chart library, or wants ECharts themes with checked contrast.
license: MIT
compatibility: Browser components using ECharts 6, bundled locally. Framework-free modules with React wrappers. Demos need a local web server.
metadata:
  version: "0.12.0"
---

# Charts

## Work in this order

1. Write the finding as a sentence. It picks the chart. See `references/choosing.md`.
2. Take the nearest folder below. Change its data first, its look second.
3. Keep the computed headline, the table of numbers and the states.
4. Check it at 320 px and 1440 px, with the keyboard, in greyscale.

## Charts drawn with ECharts

Each folder in `assets/` holds a demo page, a module exporting `mount(element, { data, theme, mode, frame })`, a React wrapper, sample data, `chart.json` and a still. The last column is the ECharts code a page loads for that chart, gzip KB. The chart's own code, the shared frame and fonts are extra.

| Folder in `assets/` | Question it answers | World | KB |
|---|---|---|---|
| `latency-heatmap/` | When are requests slow, and how slow? | Night observatory | 201 |
| `token-cost-sankey/` | Where does the money go? | Engraved ink | 185 |
| `scrubbable-line/` | Did it change, and when? | Enamel plate | 210 |
| `calendar-heatmap/` | Which days are busy or empty? | Botanical plate | 175 |
| `treemap-sunburst/` | What is the whole made of? | Risograph | 176 |
| `broken-axis-bars/` | How do the rest compare to a giant? | Blueprint film | 187 |
| `confusion-matrix/` | Which classes are mixed up? | Clean | 177 |
| `handoff-chord/` | Who passes work to whom? | Night observatory | 178 |
| `model-picker/` | Which options meet every limit? | Clean | 166 |
| `candlestick-brush/` | How did the price move? | Engraved ink | 207 |

## Charts for judging a model, drawn by hand

SVG and canvas with small parts of D3, so each script is under 25 KB. The statistics are tested. `references/ai-evaluation.md` explains in plain English which one to use and the traps.

| Folder in `assets/` | Question it answers | World | KB |
|---|---|---|---|
| `training-loss/` | Is the new run better, and by more than luck? | Engraved plate | 23 |
| `eval-dumbbell/` | Which tasks got better or worse? | Field notes | 22 |
| `threshold-explorer/` | Where should the cut-off be, and what does each mistake cost? | Brass instrument | 24 |
| `calibration/` | When the model is sure, is it right? | Steel plate | 22 |
| `beeswarm/` | Does the average describe anyone? | Pins on felt | 23 |
| `embedding-map/` | What are people asking about? | Sea chart | 24 |
| `bump-chart/` | Who overtook whom? | Transport map | 6 |
| `drift-ridgeline/` | Has the input moved since training? | Cut paper | 20 |
| `live-stream/` | What is happening right now? | Pen recorder | 21 |
| `streamgraph/` | How has the mix changed? | Woven silk | 22 |
| `token-inspector/` | Where did the model hesitate? | Type tray | 7 |

## Use one

Copy the chart's folder, `assets/_themes/` and `assets/_vendor/echarts/`, keeping their places beside each other. For the hand-drawn charts copy `assets/_ml-shared/` and `assets/_vendor/d3/` instead. Serve them over HTTP.

```text
import { mount } from './charts/latency-heatmap/latency-heatmap.js';

const chart = mount(document.querySelector('#slot'), { mode: 'auto' });   // shows loading
chart.update(await (await fetch('/api/latency')).json());                 // null means no data yet
chart.destroy();
```

| Option | Meaning |
|---|---|
| `data` | The shape in that chart's `chart.json`. Undefined shows loading, null shows empty |
| `theme` | Any world in `assets/_themes/themes.js` |
| `mode` | `light`, `dark` or `auto` |
| `frame` | `true` draws the material around the chart. Off by default, so the chart sits on any page |

Only copy the textures and fonts your theme uses. Keep each font's `-OFL.txt` with it.

## What every chart does

- Computes its headline from the data.
- Reads exact values by pointer, touch and arrow keys, in a live line under the plot, and in a table.
- Draws loading, empty and error. Treats a missing value as a gap.
- Stops animating under `prefers-reduced-motion`.
- Keeps 3:1 for marks and 4.5:1 for text. The tests check each theme against its darkest and lightest surface.

## Make a new one

Copy the closest folder. A chart is a `spec` with `clean`, `describe`, `option`, `height`, `steps` and `readout`, passed to `createChart` in `assets/_themes/kit.js`. Keep the data work in exported pure functions and test them. For ECharts recipes and traps see `references/echarts.md`.

## Rebuild and regenerate

| What | Command, run in that folder |
|---|---|
| ECharts bundles, in `assets/_vendor/echarts/` | `node build.mjs`, or `node build.mjs --check` |
| Sample data, in `assets/_themes/` | `node make-data.mjs` |
| Textures, in `assets/_themes/` | `python3 make-textures.py` (needs numpy and pillow) |
| `chart.json` and wrappers, in `assets/_themes/` | `python3 make-meta.py` |
