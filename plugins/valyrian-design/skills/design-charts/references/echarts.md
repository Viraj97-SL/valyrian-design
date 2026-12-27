# ECharts 6 recipes

Each `js` block below runs as written: `tests/charts-echarts.test.mjs` renders every one to SVG.

## Setup

Import one chart's entry from `assets/_vendor/echarts/dist/`, or `all.js` while exploring. For a new set of parts, add a file in `assets/_vendor/echarts/entries/` and run `node build.mjs` there. Import each part from its own module, as the existing entries do. Importing from `echarts/charts` with code splitting pulls every chart into every entry.

```text
import * as echarts from '../_vendor/echarts/dist/all.js';
import { echartsTheme, tokens } from '../_themes/themes.js';

echarts.registerTheme('ink', echartsTheme(tokens('ink', 'light')));
const chart = echarts.init(element, 'ink', { renderer: 'svg' });   // 'canvas' above about a thousand marks
chart.setOption(option);
new ResizeObserver(() => chart.resize()).observe(element);
```

On a server, `echarts.init(null, 'ink', { renderer: 'svg', ssr: true, width: 800, height: 450 })` then `chart.renderToSVGString()`.

The seven themes are `ink`, `enamel`, `observatory`, `botanical`, `blueprint`, `riso` and `clean`. `observatory` is dark only, and `botanical` and `riso` are light only.

## Line with an event and a gap

```js
const option = {
  xAxis: { type: 'time' },
  yAxis: { type: 'value' },
  series: [{
    type: 'line', showSymbol: false, connectNulls: false,
    data: [['2026-03-01', 96], ['2026-03-02', null], ['2026-03-03', 101], ['2026-03-04', 140]],
    markLine: { symbol: 'none', data: [{ xAxis: '2026-03-03', label: { formatter: 'New menu' } }] },
  }],
};
```

## Sankey that steps back without losing its names

```js
const option = {
  series: [{
    type: 'sankey', layoutIterations: 0, nodeAlign: 'left',
    emphasis: { focus: 'trajectory' },
    blur: { lineStyle: { opacity: 0.35 }, itemStyle: { opacity: 0.35 }, label: { opacity: 1 } },
    data: [{ name: 'Chat' }, { name: 'Context' }, { name: 'History' }],
    links: [{ source: 'Chat', target: 'Context', value: 6 }, { source: 'Chat', target: 'History', value: 2 }],
  }],
};
```

## Chord with your own ribbon colours

A ribbon is filled only when `lineStyle.color` is `'source'`, `'target'` or `'gradient'`. A colour string draws it black. Colour the nodes, then point the ribbon at one of them.

```js
const option = {
  series: [{
    type: 'chord',
    data: [{ name: 'Draft', itemStyle: { color: '#9c2b1a' } }, { name: 'Review', itemStyle: { color: '#2b2721' } }],
    links: [{ source: 'Draft', target: 'Review', value: 8, lineStyle: { color: 'source', opacity: 0.8 } }, { source: 'Review', target: 'Draft', value: 6, lineStyle: { color: 'source' } }],
  }],
};
```

## Beeswarm

There is no beeswarm series. Use a scatter and jitter the other axis.

```js
const option = {
  xAxis: { type: 'log' },
  yAxis: { type: 'category', data: ['replies'], jitter: 200, jitterOverlap: false },
  series: [{ type: 'scatter', symbolSize: 6, data: [[3, 0], [4, 0], [4, 0], [5, 0], [500, 0], [540, 0]] }],
};
```

## Broken axis

```js
const option = {
  xAxis: { type: 'value', max: 49, breaks: [{ start: 2, end: 47, gap: '7%' }] },
  yAxis: { type: 'category', inverse: true, data: ['Harbour', 'Quill', 'Moor'] },
  series: [{ type: 'bar', data: [48, 1.2, 0.9] }],
};
```

## Treemap to sunburst

Give both series the same `id`, give the nodes stable ids, and set `universalTransition`. Call `setOption` with the other series to morph.

```js
const data = [{ name: 'Prod', id: 'prod', value: 9 }, { name: 'Staging', id: 'staging', value: 4 }];
const tiles = { id: 'bill', type: 'treemap', universalTransition: true, data };
const rings = { id: 'bill', type: 'sunburst', universalTransition: true, data };
const option = { series: [rings] };
```

## Matrix layout

```js
const option = {
  matrix: { x: { data: [{ value: 'Yes' }, { value: 'No' }] }, y: { data: [{ value: 'Yes' }, { value: 'No' }] } },
  series: [{
    type: 'custom', coordinateSystem: 'matrix', data: [['Yes', 'Yes', 8], ['No', 'Yes', 2]],
    renderItem: (params, api) => ({ type: 'rect', shape: api.layout([api.value(0), api.value(1)]).rect, style: { fill: '#c6bba4' } }),
  }],
};
```

A header formatter receives an object, not a string: use `formatter: (p) => p.value`.

## Candlestick

Each value is `[open, close, low, high]`, which is not the usual order. Make rising days hollow so that colour is not the only signal.

```js
const option = {
  xAxis: { type: 'category', data: ['2 Mar', '3 Mar'] },
  yAxis: { scale: true },
  series: [{ type: 'candlestick', data: [[20, 34, 18, 36], [34, 30, 28, 35]], itemStyle: { color: '#fff', borderColor: '#222', color0: '#9c2b1a', borderColor0: '#9c2b1a' } }],
};
```

## Traps

- ECharts 6 moved the default legend to the bottom and changed its default theme. Set your own.
- A canvas chart is drawn once. Wait for `document.fonts.load` before the first draw.
- `dataZoom` draws its little overview from the first series, and draws a missing value as a drop. Give it a hidden first series without the gaps.
- `brush` needs no toolbox: dispatch `takeGlobalCursor` after each `setOption`.
- `setOption` with `notMerge` forgets dragged parallel axis ranges. Put them back with `axisAreaSelect`.
- `rich` labels and `overflow: 'break'` together can lay lines on top of each other. Break lines yourself.
- Never build tooltip HTML from data without escaping it.
