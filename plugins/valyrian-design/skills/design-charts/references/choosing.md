# Choosing a chart and a library

Write the finding as one sentence first. The sentence says which chart you need. If the data cannot prove the sentence, change the sentence.

## By question

| The reader asks | Use | Here | Not this |
|---|---|---|---|
| Which is biggest? | Sorted horizontal bars | `assets/broken-axis-bars/` when one dwarfs the rest | Radar, 3D bars |
| How did it change, and when? | A line with the event marked | `assets/scrubbable-line/` | Stacked area to compare parts |
| How slow is the slow end, over time? | Histogram cells with percentile lines | `assets/latency-heatmap/` | A line of averages |
| What does the spread look like? | Every dot, or a histogram | `assets/reply-beeswarm/` | An average alone |
| Which days? | Calendar grid | `assets/calendar-heatmap/` | 365 bars |
| Where does the quantity go? | Sankey | `assets/token-cost-sankey/` | A pie per stage |
| Who passes to whom, both ways? | Chord, few parties | `assets/handoff-chord/` | A network drawing for five nodes |
| What is the whole made of? | Treemap, or rings for depth | `assets/treemap-sunburst/` | A donut with many slices |
| Which options meet every limit? | Parallel coordinates | `assets/model-picker/` | A radar per option |
| Which classes are mixed up? | Confusion matrix, rows add to 100% | `assets/confusion-matrix/` | One accuracy figure |
| How did a price move? | Candlesticks with volume | `assets/candlestick-brush/` | Candlesticks for anything but open, high, low, close |
| What is the exact value? | A table | Every chart has one | Any chart |

Two or three numbers need a sentence, not a chart.

## By need

Sizes are gzip figures measured on 27 December 2026 for a small import of each package. They go out of date, so measure your own build.

| Need | Library | About, gzip KB | Watch for |
|---|---|---|---|
| A few bars or lines | HTML and SVG | 0 | Nothing |
| The charts in this skill, canvas for thousands of marks, linked zoom | ECharts 6 | 165 to 215 for one chart here | Default palette fails 3:1 in several colours, so theme it |
| Statistical charts in few lines | Observable Plot | 94 | Little animation, version below 1.0 |
| Something no library draws | D3 scales and shapes | 19 | You build axes, labels and keyboard support |
| Ordinary product charts in React | Recharts | 123 | SVG slows with many points |
| Hundreds of thousands of points in time | uPlot | 23 | Plain, little accessibility built in |
| A JSON spec an agent can write | Vega-Lite | 289 | Heavy |
| Simple canvas charts anywhere | Chart.js | 53 | Canvas needs its own text alternative |
| Financial series | lightweight-charts | 54 | Its licence requires visible attribution to TradingView |

Check each licence before shipping. ECharts is Apache-2.0, and `assets/_vendor/echarts/` keeps its LICENSE and NOTICE.

## Polish, with numbers

These are house conventions, not research results.

| Thing | Value |
|---|---|
| Hero line | 2 to 2.5 px, round joins. Context lines 1 to 1.25 px and quieter |
| Points | Only the hovered one, the last one, or a lone reading |
| Grid | One direction, 3 to 5 lines, 1 px. No y axis line |
| Text | Finding 22 to 35 px, axis labels 14 px, never below 13 px. Tabular figures where numbers line up |
| Numbers | 2 or 3 significant figures, true minus sign, unit once |
| Colour | Grey plus one. At most 4 series colours. Marks 3:1, text 4.5:1 |
| Second signal | Hollow or solid, dash, pattern or a direct label. Never colour alone |
| Bars | From zero. A broken axis must look broken and offer the true scale |
| Motion | Enter 600 ms, update 350 ms, `cubicOut`. None under `prefers-reduced-motion`. Never replay on resize |
| Phones | Redraw, do not shrink. Bigger cells, fewer ticks, or a ranked list. Labels never on ribbons |
| Gaps | A missing value is a gap, never zero |

## The headline

Compute it from the data with a pure function, and test that function with data that changes the answer. Say "after" when something followed something. Say "because" only if the data shows a cause, which a chart of one series never does. Give the function a plain fallback for data with no story.

## Before shipping

- [ ] The headline is computed and tested, including the dull case.
- [ ] Every value can be reached by pointer, touch and keyboard, and in a table.
- [ ] Loading, empty, error, one reading, missing and negative values are drawn.
- [ ] It works at 320 px with no sideways scroll, in light, dark and greyscale.
- [ ] Sample data says it is sample data.
