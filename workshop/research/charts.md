# Charts research, 27 December 2026

Source marks: **[O]** opened (page fetched, file cloned or read). **[S]** search extract only, not opened. **[M]** measured or computed here. **[R]** my recommendation, not a sourced fact.
Blocked by this session's network (not opened): echarts.apache.org, bklit.com, docs.wandb.ai, docs.langchain.com, grafana.com, www.datawrapper.de, observablehq.com, pudding.cool, api.github.com, api.npmjs.org. So no download counts, and ECharts facts come from the package and the Apache GitHub repos.

## 0. What the repo already has (gaps only below)
[O] Local files: `design-patterns/assets/charts.html` (line, bar, small multiples), `charts-more.html` (probability set: heat grid, histogram, waffle-like 100 squares, ribbon flow), `charts-relationships-and-maps.html` (hex cartogram, flow lines, treemap-like blocks, scatter, month small multiples), `charts-time-series.html` (water line, rain grid, ridge-like monthly hills, fan forecast, range band); chapter `design-handbook/references/11-charts-and-data.md` (encoding, titles, colour with contrast figures, dashboards, a11y, library table); `design-patterns/references/charts*.md`.
Gaps found: no charting library is used by any chart page (no script imports) ; no ECharts option code, theme file or tree-shaking recipe; no AI/ML evaluation charts; no linked brushing, scrub-zoom, chart-type morphing or live streaming recipe (dashboard-live.html is a live dashboard, check before duplicating); no beeswarm, violin, chord, force network, candlestick, horizon, parallel coordinates, sunburst. The handbook's library table lacks G2/G6, lightweight-charts, TanStack Charts, deck.gl, LayerChart, Unovis, Bklit, and says nothing on size or SSR.

## 1. Apache ECharts
- Current **6.1.0, 19 May 2026**, Apache-2.0; 6.0.0 was 30 July 2025. npm https://www.npmjs.com/package/echarts [O via npm view]; releases https://github.com/apache/echarts/releases [O]. 68.1k stars https://github.com/apache/echarts [O]. Renderer zrender 6.1.0 (BSD-3).

### New in 6, verified
Source: https://github.com/apache/echarts-handbook/blob/master/contents/en/basics/release-note/v6-feature.md [O]; module list checked in the 6.1.0 package [O]; releases page [O].
| Feature | How / note |
|---|---|
| New default theme on design tokens | `theme/v5.js` restores old look; legend now at bottom by default |
| Runtime theme switching | `chart.setTheme(name)`; `registerTheme` |
| Dark mode | listen to `matchMedia('(prefers-color-scheme: dark)')`, call `setTheme` |
| Chord series | `series.type:'chord'`, `ChordChart`; gradient edges |
| Beeswarm | NOT a series: `xAxis.jitter` + `jitterOverlap:false`, feature `ScatterJitter` |
| Scatter jitter | `axis.jitter` |
| Broken axis | feature `AxisBreak`, torn-paper look, click to expand |
| Matrix coordinate system | `MatrixComponent`; table-like layout for charts in cells |
| Stock trading | `markPoint` `relativeTo`; example combines intraday, MACD, volume, order book, depth |
| Reusable custom series | `echarts.registerCustomSeries(name, renderItem)`; `compoundPath` |
| Axis label overflow/overlap prevention | on by default; `grid.outerBoundsMode:'none'` to disable |
| Also | graph thumbnail, sankey roam, reversible stacks, tooltip `displayTransition`, visualMap `unboundedRange` |
| 6.1.0 | `dataMin/dataMax`, `containShape`, matrix headless + `triggerEvent`, visualMap `seriesTargets`, pie `tangential-noflip`, gauge `progress.color:'auto'`, radar `clockwise` |

**Violin, contour, stage (sleep), segmented doughnut, bar range, line range, liquid fill, word cloud are separate packages** `@echarts-x/custom-*` (about 1.0 to 1.2, last publish 8 May 2026), not core: https://github.com/apache/echarts-custom-series [O]. Use: load `violin.auto.js`, or `echarts.use(installer)`, then `{type:'custom', renderItem:'violin'}` https://github.com/apache/echarts-custom-series/blob/main/custom-series/violin/README.md [O].
Upgrade trap: rich-text labels now inherit plain font styles (`richInheritPlainLabel:false`) https://github.com/apache/echarts-handbook/blob/master/contents/en/basics/release-note/v6-upgrade-guide.md [O].

### Import and size
`echarts/core` + `echarts/charts` + `echarts/components` + `echarts/features` + `echarts/renderers`, then `echarts.use([...])`; a renderer must be chosen https://github.com/apache/echarts-handbook/blob/master/contents/en/basics/import.md [O]. Every series (line, bar, pie, scatter, effectScatter, radar, map, tree, treemap, graph, chord, gauge, funnel, parallel, sankey, boxplot, candlestick, lines, heatmap, pictorialBar, themeRiver, sunburst, custom) and renderer (canvas, SVG) is separately importable (package exports [O]).
[M] esbuild minified, KB min / gzip; "one chart" = core + that series + grid + tooltip + renderer:
core+canvas 392/132; line canvas 516/176; line SVG 523/180; bar 511/174; pie 505/172; sankey 521/177; chord 504/171; graph 539/183; candlestick 496/169; heatmap 492/167; custom 509/173; treemap 526/179; **everything 1142/383**.
Takeaway: the floor is about 170 KB gzip; adding series is cheap. Not a choice for one sparkline.

### SSR, SVG, a11y, theming
- SSR: `echarts.init(null,null,{renderer:'svg',ssr:true,width,height})` then `renderToSVGString()`; zero-dependency; entry animation as CSS inside the SVG; optional client runtime under 4 KB for legend and highlight (no hover tooltips) https://github.com/apache/echarts-handbook/blob/master/contents/en/how-to/cross-platform/server.md [O].
- A11y: off by default. `AriaComponent` + `aria.show:true` writes an `aria-label` from title and data; `aria.decal.show:true` adds patterns; description overridable https://github.com/apache/echarts-handbook/blob/master/contents/en/best-practices/aria.md [O]. [R] the automatic label lists every point, so write our own finding sentence and keep a table.
- Theming: object with `color` palette etc., `registerTheme`, `init(dom,name)`, `setTheme`; per-series `itemStyle/lineStyle/areaStyle/label`, `visualMap` https://github.com/apache/echarts-handbook/blob/master/contents/en/concepts/style.md [O].
- Custom series: `renderItem(params, api)` returns shapes; registerable for reuse (above).
- Animation defaults [M, package source]: 1000 ms enter, 500 ms update, `cubicInOut`; line width 2, symbol 6, splitLine 1px `#dbdee4`, axis labels `#54555a`.
- **Default palette warning** [M]: on white, `#b6d634` is 1.66:1, `#ffd10a` 1.46, `#ff994d` 2.12, `#3fbe95` 2.33, `#0ca8df` 2.73, `#fb628b` 2.91. Six of nine fail the 3:1 needed for marks. Tokens: `echarts/lib/visual/tokens.js`. Ship our own themes.

### 20 strongest gallery examples
Source files [O] (repo cloned, 273 examples, updated Dec 2026): `https://github.com/apache/echarts-examples/blob/gh-pages/public/examples/ts/<id>.ts`. Live editor `https://echarts.apache.org/examples/en/editor.html?c=<id>` (not opened).
sankey-energy (gradient edges); chord-style; bar-race-country; line-race; scatter-jitter; bar-breaks-brush; intraday-breaks-2; matrix-stock; matrix-confusion; matrix-correlation-heatmap; matrix-mini-bar-geo; treemap-sunburst-transition; map-bar-morph; pie-parliament-transition; scatter-aggregate-bar; candlestick-brush; calendar-heatmap; bump-chart; line-fisheye-lens; themeRiver-lastfm. Also useful: confidence-band, graph-label-overlap, parallel-aqi, flame-graph, lines-ny, sunburst-borderRadius.

## 2. Alternatives
Version/date/licence from `npm view` (`https://www.npmjs.com/package/<name>`) [O]; stars from the GitHub page [O]. Size [M] = gzip KB of the import named (React, Svelte external).
| Library | Version, date | Licence | Stars | gzip KB | Best for | Weakness | Alive? |
|---|---|---|---|---|---|---|---|
| [Observable Plot](https://github.com/observablehq/plot) | 0.6.19, 5 Nov 2026 | ISC | 5.5k | 94 (plot+barY) / 131 all | statistical charts in few lines: dodge, stack, facet, tip, waffle | little animation; pre-1.0 | yes |
| [D3](https://github.com/d3/d3) | 7.9.2, Nov 2026 | ISC | 114.3k | 98 all / 19 (scale+shape) | bespoke, horizon, ridge, morphs | you build everything | yes |
| [visx](https://github.com/airbnb/visx) | 4.0.0, 11 Jun 2026 | MIT | 21.2k | 51 (xychart) | custom React; v4 React 18/19, 4.1 coming ([migration](https://github.com/airbnb/visx/blob/master/MIGRATION.md)) | low level | yes, revived |
| [Recharts](https://github.com/recharts/recharts) | 3.11.3, 29 Nov 2026 | MIT | 28.0k | 123 (line) | product charts in React; 3.11 adds patterns, label halo [S] https://newreleases.io/project/npm/recharts/release/3.11.0 | SVG, slows with many points | yes, very |
| [shadcn charts](https://ui.shadcn.com/docs/components/chart) [S] | copy-in, CLI 4.24.1 | MIT | n/a | Recharts | themeable defaults | everyone's look; registry JSON seen still pinning recharts 2.15 [S, maybe stale] | yes |
| [Nivo](https://github.com/plouc/nivo) | 0.99.0, May 2025 | MIT | 14.1k | 108 (line) | pretty presets, bump, chord, waffle | no npm release in 19 months; last commit Jul 2026 [O git log] | slowing |
| [LayerChart](https://github.com/techniq/layerchart) | 2.17.2, 26 Dec 2026 | MIT | 1.4k | not measured | Svelte | Svelte only | yes, very |
| [Unovis](https://github.com/f5/unovis) | 1.9.0, 18 Dec 2026 | Apache-2.0 | 2.9k | 48 (XY line) | framework-neutral, network and sankey | smaller community | yes |
| [uPlot](https://github.com/leeoniya/uPlot) | 1.6.32, Mar 2025 | MIT | 10.8k | 23 | huge time series; README: 166,650 points in 25 ms | plain, little a11y, no release for 21 months | stable/quiet |
| [Vega-Lite](https://github.com/vega/vega-lite) | 6.5.0, 8 Oct 2026 | BSD-3 | 5.6k | 289 (with vega) | declarative JSON, agents generate it well, built-in selections | heavy, default look academic | yes |
| [Chart.js](https://github.com/chartjs/Chart.js) | 4.6.4, 24 Dec 2026 | MIT | 67.9k | 53 (line) / 76 auto | simple canvas | canvas a11y, template look | yes |
| [lightweight-charts](https://github.com/tradingview/lightweight-charts) | 5.4.0, 9 Dec 2026 | Apache-2.0 + **required TradingView attribution** | 18.5k | 54 | financial time series | finance shapes only | yes |
| [AntV G2](https://github.com/antvis/G2) | 5.4.9, 1 Dec 2026 | MIT | 12.7k | 411 | grammar of graphics | big; docs largely Chinese-first [R] | yes |
| [AntV G6](https://github.com/antvis/G6) | 5.1.1, May 2026 | MIT | 12.4k | 427 | graph analysis | big | yes, slower |
| [AntV S2](https://github.com/antvis/S2) | 2.7.2, Jun 2026 | MIT | 1.7k | not measured | pivot tables | niche | yes, slower |
| [deck.gl](https://github.com/visgl/deck.gl) | 10.0.0, 25 Dec 2026 | MIT | 14.9k | not measured | millions of geo points; v10 WebGPU default, Arrow and SQL inputs ([whats-new](https://github.com/visgl/deck.gl/blob/master/docs/whats-new.md)) | some v10 APIs experimental, two days old | yes |
| [Perspective](https://github.com/perspective-dev/perspective) | @perspective-dev/client 5.13.1, 16 Dec 2026 (@finos one deprecated) | Apache-2.0 | 12.2k | wasm, not measured | streaming pivot grids | look is a BI tool | yes |
| [Tremor](https://github.com/tremorlabs/tremor) | @tremor/react 3.18.7, Jan 2025 | Apache-2.0 | 3.8k | Recharts | ready dashboard blocks | npm package stale 23 months | **no** (package) |
| [Bklit UI](https://github.com/bklit/bklit-ui) | @bklit/ui 0.1.0-beta.1, 23 Dec 2026 | MIT (Studio proprietary) | 2.3k | not measured | 26 animated composable shadcn charts incl. live line, sankey, gantt, violin, globe | beta; docs not opened | yes, rising |
| [TanStack Charts](https://github.com/TanStack/charts) | 1.6.1, 22 Dec 2026 | MIT | 896 | 72 (all) | new D3-based grammar, SSR, many framework adapters | young | yes, new |
| [Sigma](https://www.npmjs.com/package/sigma) | 4.1.4, 22 Dec 2026 | MIT | not checked | 116 with graphology | large networks, WebGL | graphs only | yes |
| [MUI X Charts](https://www.npmjs.com/package/@mui/x-charts) | 9.20.0, 18 Dec 2026 | MIT core | not checked | 154 (line) | MUI apps | Material look | yes |
| [ChartGPU](https://github.com/ChartGPU/ChartGPU) | 0.4.0, 3 Aug 2026 | MIT | 3.3k | not measured | millions of points on WebGPU | **no fallback** | early |
Also alive on npm [O]: Plotly.js 4.4.0 (MIT, Dec 2026), Highcharts 13.1.1 and amCharts 5.26 (commercial licences), ApexCharts 8.10.2 (custom licence, check before use), billboard.js 4.2.1, Mosaic core 0.36.0 (database-backed linked views). Cosmograph is CC-BY-NC: not for commercial work. liveline 0.0.7 (Mar 2026) is small and early.

## 3. Chart types and interactions we lack
Examples: EC = echarts-examples path above; PL = `https://github.com/observablehq/plot/blob/main/test/plots/<f>.ts`; VL = `https://github.com/vega/vega-lite/blob/main/examples/specs/<f>.vl.json` (files listed by clone [O]).
| Type | Question | Data shape | Example |
|---|---|---|---|
| Sankey | where does quantity go? | links {source,target,value} | EC sankey-energy |
| Ridgeline | how does a distribution shift across groups? | {group,x,density} | PL metro-unemployment-ridgeline |
| Bump | who overtook whom? | {entity,period,rank} | EC bump-chart, VL line_bump |
| Beeswarm | every individual, and the spread | {value,group} | EC scatter-jitter, PL penguin-dodge |
| Streamgraph | changing composition | {t,series,value} | PL industry-unemployment-stream |
| Calendar heat map | which days? | {date,value} | EC calendar-heatmap |
| Horizon | 20+ series in little height | {series,t,value} | PL traffic-horizon, VL area_horizon |
| Treemap/sunburst | parts within parts | tree with values | EC treemap-sunburst-transition |
| Chord | two-way exchange among few groups | square matrix | EC chord-simple |
| Network | who connects to whom? | nodes + edges | EC graph-label-overlap |
| Candlestick + brush | price range and close over a window | {t,o,h,l,c,volume} | EC candlestick-brush |
| Slope | change between two dates | {entity,a,b} | PL metro-unemployment-slope, VL line_slope |
| Dumbbell | gap between two groups | {item,a,b} | VL layer_ranged_dot, PL arrow |
| Waffle | share as countable units | {category,n} | PL waffle |
| Radial | cyclic pattern | {hour/month,value} | EC bar-polar-stack-radial |
| Gauge alternative | on target? | value, target, bands (bullet bar) [R] | handbook table already says avoid gauge |
| Parallel coordinates | trade-offs over many measures | rows x numeric columns | EC parallel-aqi, VL parallel_coordinate |
| Annotated line | why did it change? | series + events | PL penguin-annotated |
| Live streaming | what is happening now? | append stream | EC dynamic-data2 |
| Linked brushing | is the selected subset different? | one table, many views | VL interactive_brush; Embedding Atlas cross-filter |
| Scrub / overview+detail | detail inside long history | long series | VL interactive_overview_detail, PL pointer-linked |
| Morphing | same items, another view | stable ids | EC map-bar-morph, pie-parliament-transition, scatter-aggregate-bar (universalTransition) |
Newsroom use, [S] only, third-party roundups, weak: beeswarm (Reuters on sleep need; Washington Post ambulance times), ridgeline (Carbon Brief emissions), bump (Reuters superhero films) https://www.anychart.com/blog/2026/12/25/ending-the-year-with-good-data-graphics/ and https://www.anychart.com/blog/category/data-visualization-weekly/ ; NYT arrow shift map https://fastcompany.com/91635531/this-map-shows-just-how-big-democrats-won-the-midterms . I could not open any newsroom piece, and have no evidence about usage by "top products".

## 4. AI and ML charts
| Chart | What good tools do |
|---|---|
| Loss curves | W&B: smoothing TWEMA (default), Gaussian, running average, EMA; **raw stays as a faint line**, toggle "Show Original" https://github.com/wandb/docs/blob/main/models/app/features/panels/line-plot/smoothing.mdx [O]. Group runs into one line with Min/Max, Std Dev or Std Err band; min/max per bucket so spikes survive downsampling https://docs.wandb.ai/models/app/features/panels/line-plot/sampling [S] |
| Evaluation comparison | LangSmith: **red = regressed, green = improved** against a source experiment, counts per feedback column, click to filter, text diff for two https://github.com/langchain-ai/docs/blob/main/src/langsmith/compare-experiment-results.mdx [O]. [R] add arrows or signs, red/green alone fails |
| Latency, tokens | LangSmith prebuilt: trace count, latency and errors, cost and tokens by type, p50/p99, time to first token https://docs.langchain.com/langsmith/dashboards [S] |
| Time series, percentiles | Grafana: "Fill below to" makes a band between two series https://github.com/grafana/grafana/blob/main/docs/sources/visualizations/panels-visualizations/visualizations/time-series/index.md [O]; heatmap of histograms over time with cell gap, symlog buckets, exemplar dots linking to a trace https://github.com/grafana/grafana/blob/main/docs/sources/visualizations/panels-visualizations/visualizations/heatmap/index.md [O]; state timeline merges equal values and breaks on gaps .../state-timeline/index.md [O] |
| Embeddings map | Apple Embedding Atlas (MIT): density contours, automatic cluster labels, cross-filtering https://github.com/apple/embedding-atlas [O README] |
| Attention | BertViz: head, model and neuron views https://github.com/jessevig/bertviz [O README] |
| Calibration | reliability diagram: mean predicted vs observed fraction per bin, with diagonal; set `n_bins` and `strategy` explicitly https://scikit-learn.org/stable/auto_examples/calibration/plot_calibration_curve.html [S]. [R] add a histogram of scores underneath |
| Drift | Arize: compare reference vs current distributions; PSI = sum (a-e) ln(a/e) https://arize.com/glossary/population-stability-index-psi/ [S] |
| Confusion matrix | EC matrix-confusion [O]. [R] row-normalise, show counts too, click a cell to list examples |
| ROC and PR | [R] one threshold slider moves a dot on both curves and updates the confusion matrix and cost in plain words; PR shows the base-rate line. No source opened for this |

## 5. What makes a chart look expensive
All numbers [R] unless marked. These are design conventions, not research results.
- Lines: hero 2.25 to 2.5 px, context 1 to 1.25 px grey, `round` joins; no point markers except last point (r 3.5 px with 2 px surface ring) and the hovered one.
- Grid: horizontal only, 3 to 5 lines, 1 px, about 1.15 to 1.35:1 against the surface (ECharts default `#dbdee4` is 1.35 [M]); no y axis line; zero line darker.
- Surface: off-white/near-black, not pure; separate dark values, not inverted. Fills: band opacity 0.10 to 0.18; area gradient 0.22 to 0 only under one hero line.
- Bars: 2 px gap between touching marks, 2 to 4 px radius on the data end only, baseline square.
- Text: title 20 to 24 px/600 finding sentence, subtitle 14 muted, axis 12 (14 on phones) tabular figures; unit once on the top tick; Datawrapper advises hand-placed direct labels checked on mobile [S] https://www.datawrapper.de/blog/line-charts
- Numbers: `Intl.NumberFormat` compact, 2 to 3 significant figures, true minus sign, thin space before units; K/M/B suffixes (Reuters newsroom guide [S] https://reuters-graphics.github.io/newsroom-datawrapper-guide/next-steps/dos-and-donts).
- Colour: grey plus one; at most 3 to 5 hues ([S] same Reuters guide); sequential in OKLCH with even lightness steps; keep 3:1 for marks.
- Motion: enter 500 to 700 ms `cubicOut`, update 300 to 400 ms `cubicInOut`, stagger at most 20 ms per item and 300 ms total; never replay on resize; live data scrolls linearly; respect `prefers-reduced-motion` (ECharts: `animation:false`). ECharts default 1000 ms is slow [M].
- Interaction: crosshair snapping to x, one tooltip with all series sorted by value, others dim to 25%; keyboard arrows step points.
- Honesty: straight or monotone lines only; gaps stay gaps.

## 6. 24 charts to build, ranked
All data stories are invented and must be labelled sample data.
| # | Chart | Design idea | Library and reason | Data story |
|---|---|---|---|---|
|1|Training loss with seed band|faint raw under smoothed, min/max envelope, restart marked|uPlot: 1M points at 23 KB|Run "Kestrel" loses its lead after a learning-rate restart at step 42k|
|2|Eval comparison dumbbell|old dot to new dot, sorted by change, regressions hatched|Plot: arrow and dot marks built in|New prompt wins 9 of 12 tasks but drops dates parsing from 91% to 74%|
|3|Threshold explorer: ROC + PR + confusion|one slider drives all three and a cost sentence|D3 (scale, shape) : full linkage at 19 KB|Fraud model: at 0.62 it misses 31 frauds but stops blocking 400 honest buyers|
|4|Latency heat map with p50/p95/p99|cells by time, percentile lines on top, click exemplar|ECharts heatmap + line: canvas density|p99 doubles every night at 02:00 during reindexing|
|5|Token and cost Sankey|gradient links, hover isolates a path|ECharts sankey|62% of spend is retrieved context that is never cited|
|6|Scrubbable annotated line|overview strip, pinned notes, range stats|ECharts dataZoom + markLine; SVG for SSR|A bakery's orders jump after moving the menu to the first screen|
|7|Beeswarm to histogram morph|same dots regroup on toggle|D3 force/dodge with keyed transitions|1,200 support replies: the average hides two clusters, 4 min and 9 h|
|8|Embedding map|density contours, cluster names on canvas, lasso lists texts|deck.gl for millions; regl/canvas for demo [R]|Half of new tickets form a cluster no category covers|
|9|Bump chart|one highlighted path, rank numbers at both ends|Plot or D3: few marks, custom labels|Model leaderboard over 12 months; the small model climbs from 9th to 2nd|
|10|Calibration with score histogram|diagonal, gap shaded|Plot: two facets, little code|"90% sure" answers are right 71% of the time|
|11|Drift ridgeline|weekly densities, reference ghost, PSI chip|Plot area with line (ridgeline in 0.6.18 [O CHANGELOG])|Input length drifts after a mobile release|
|12|Live stream with state timeline|smooth scroll, shared crosshair, stale state|uPlot or Bklit Live Line (beta)|Tide-gate pumps: one flaps before failing|
|13|Candlestick with brush and volume|brushed range summary in words|lightweight-charts (keep attribution)|Fictional cocoa future gaps after a port strike|
|14|Calendar heat map|week grid, streaks outlined, day drawer|ECharts calendar|A year of deploys: Fridays are empty except three bad ones|
|15|Treemap to sunburst drill|same nodes morph, breadcrumb|ECharts universalTransition|Cloud bill: one forgotten staging cluster is 18%|
|16|Confusion matrix with marginals|row-normalised, errors accented, examples on click|ECharts matrix (6.0)|Bird-call classifier confuses two warblers 34% of the time|
|17|Horizon wall|30 rows, 2 to 3 bands, shared cursor|D3 canvas [R]; PL traffic-horizon as reference|Forty greenhouse sensors: one bay runs hot at dawn|
|18|Linked brushing trio|brush scatter, histograms filter|Vega-Lite or Mosaic for big data|Longer prompts cost more but do not score higher|
|19|Parallel coordinates model picker|drag ranges on axes, survivors listed|ECharts parallel: brushing built in|Only 3 of 40 models meet latency, cost and accuracy limits|
|20|Streamgraph of topics|labels inside bands, one selected|Plot stack offset wiggle|What a helpdesk asks about, season by season|
|21|Broken-axis bars|torn break, click to restore true scale|ECharts 6 AxisBreak|One customer uses 40 times more than the next|
|22|Chord of handoffs|gradient ribbons, one arc focused|ECharts chord|Which agent passes work to which; two bounce in a loop|
|23|Attention and token inspector|tokens as text with weight underlines, head picker|plain canvas/DOM: no library needed [R]|A model reads "not" but attends to "refund"|
|24|Break-even matrix small multiples|mini bars in a table layout|ECharts matrix mini-bar|Twelve shops, one screen, two need help|

Build order advice [R]: first write two or three ECharts theme files (light, dark, one bold) with checked contrast, `aria`, reduced motion and a tree-shaken import; every ECharts chart then inherits them.
