# Charts

Working page: `assets/charts.html`. It holds an annotated line chart, a sorted bar chart and a set of small multiples, all computed from the tilt of the Earth.

## When to use

Use a chart when the shape is the message: a trend, a gap, a rank, a pattern that repeats. First write the finding as a sentence. That sentence becomes the title.

| Question | Start with | Avoid |
|---|---|---|
| How did it change? | Line, one series highlighted, the rest grey | Stacked areas for comparing series |
| Which is biggest? | Bars, sorted, with values | Radar, 3D |
| Does the pattern hold everywhere? | Small multiples on one shared scale | Many coloured lines on one plot |
| What share is it? | One stacked bar, or the number in words | A donut with many slices |
| Are we on target? | Bar with a target mark | Gauge |

## When not to

- There are one or two numbers. Write them in a sentence.
- People need to look up exact values. Give them a table.
- You have no finding yet. Four number cards, an area chart, a donut and a table is what gets built when nobody has chosen the question.
- The numbers are invented. Label sample data on the chart itself, not only in the code.

## How it works

**Marks stretch, words do not.** The SVG has `preserveAspectRatio="none"` and `vector-effect: non-scaling-stroke`, so it fills any box while lines keep their thickness. Labels are HTML, positioned by `--x` and `--y` in per cent. Type is the same size at 320px and 1440px, and nothing redraws on resize.

**Paths are in data units.** The `viewBox` is the range of the data, and one group flips the vertical axis. A path is therefore a list of `day,hours` pairs that any server can print.

**The bar chart is a table.** Each row has a heading and a value, and the bar is drawn in the cell. There is no second copy of the data to keep in step.

**A range input reads out values.** The slider under the line chart works with arrow keys, touch and screen readers. Pointing at the plot moves the slider. One slider drives all six small multiples, so panels are always compared on the same date.

**States keep the frame.** Loading, empty and error use the same height and axes as the finished chart, so the page does not jump. Loading keeps the grid. Empty and error say what happened and offer one action. When refreshing data already on screen, keep the old chart and mark it as updating.

## What to change

- Colours and type in the custom properties. Keep one `--finding` colour and one `--context` grey.
- `viewBox`, the flip in `<g transform>` and the label positions, for your own range. The page prints its paths ahead of time; use the same function for paths, labels and table so they cannot disagree. Bars start at zero; lines need not, but show the axis values.
- `hours()` in the script, which should become a lookup in your data.
- Notes on the chart: two or three at most, each explaining a moment.
- Remove the `.demo` switch. In a product the request sets `data-state`.

For a few points, print the HTML by hand or on the server. For live data, keep this markup and let your framework render it.

## Failure modes

- **Text shrinks on phones.** Someone put `<text>` in a scaled SVG. Move the words to HTML.
- **Dots turn into ovals.** Shapes stretch with the SVG. Draw markers in HTML too.
- **End labels collide.** Two series finish close together. Move one label, or label at another point on the line.
- **Notes cover lines.** Test at 320px with real words. Shorten the note before shrinking the type.
- **Panels cannot be compared.** Each one has its own scale. Fix the range across the set.
- **The colour changes meaning.** A highlight in one chart must not mean something else in the next.
- **The finding goes stale.** With live data, compute the title or use a neutral one.
- **There are thousands of points.** Group them first. Switch to canvas for dense interactive plots, and keep the table.

## Accessibility

- The title gives the finding, the SVG label describes the shape, and a table gives the values.
- The slider announces the date and every value through `aria-valuetext`. The visible readout is hidden from screen readers so it is not said twice.
- Essential marks need 3:1 against the background ([WCAG 1.4.11](https://github.com/w3c/wcag/blob/main/guidelines/sc/21/non-text-contrast.html)) and colour cannot be the only signal ([1.4.1](https://github.com/w3c/wcag/blob/main/guidelines/sc/20/use-of-color.html)). The highlighted line is also thicker and labelled.
- Loading, empty and error are announced in a status region. After a retry succeeds, focus moves to the slider, since the button has gone.
- Nothing depends on hover, and no chart animates.
- Wide tables scroll inside their own focusable region.

## Library choice

Plain SVG and HTML cover the three charts here. Use a library when you need many chart types, zooming or live streams.

| Library | Best for | Licence |
|---|---|---|
| [Observable Plot](https://github.com/observablehq/plot) | Quick, careful statistical charts | ISC |
| [D3](https://github.com/d3/d3) modules | Scales and shapes for custom work | ISC |
| [visx](https://github.com/airbnb/visx) | Custom charts in React | MIT |
| [Recharts](https://github.com/recharts/recharts) | Ordinary React product charts | MIT |
| [ECharts](https://github.com/apache/echarts) | Dense, zoomable, canvas | Apache-2.0 |

If the project already has one, keep it and bring over the title, direct labels, table and states. Restyle its defaults, because they are what make charts look alike.

## Acceptance criteria

- [ ] Each title is a sentence the data proves, and someone has checked it.
- [ ] Source, method and unit are on the page. Sample data is labelled.
- [ ] At 320px no label is cut, overlapped or smaller than 14px, and the page does not scroll sideways.
- [ ] Every value the finding rests on can be reached by keyboard, by tap and, in the table, without scripts.
- [ ] One highlight colour, with every series named beside its marks.
- [ ] Loading, empty and error have been seen, at the same height as the chart.
- [ ] Panels in a set share both scales.
- [ ] In greyscale the finding is still clear.

More on titles: [Borkin and colleagues, reported by MIT News](https://news.mit.edu/2015/how-make-better-infographic-visualizations-1105). On reading length and position: [NN/g](https://www.nngroup.com/articles/dashboards-preattentive/). Both read as search extracts.
