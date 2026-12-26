# 11. Charts and data

## In short

- Write the finding as a sentence before choosing a chart. That sentence is the title.
- Put the most important comparison on **position** or **length**. Use colour for emphasis or groups, not for precise amounts.
- Defaults: sorted bars to compare, a line for time, small multiples for many series, a scatter for a relationship, a table for exact values, a sentence for one or two numbers.
- Bars start at zero. Lines need not, if the axis is labelled.
- One highlight colour, everything else grey. Label the marks directly instead of using a legend.
- Essential marks need 3:1 contrast, and colour is never the only signal (WCAG 1.4.11 and 1.4.1).
- Every chart shows its unit, period and source, and has the numbers as text or a table.
- A dashboard supports a named decision. If nobody can name it, do not build the dashboard yet.
- Design loading, empty, error, stale and "no reading" before the happy case is polished.

## The problem

A transport manager opens a report on six tram lines. It has a donut with six colours, a legend at the side, and the title "Late arrivals by line". To learn anything, the manager must match six colours to six names, guess six angles, and decide which matters. The title gives no help. It names the topic and keeps the finding secret.

The same data as six sorted bars, titled "Line 4 arrives late twice as often as any other", takes a glance.

No decoration was removed or added to make that difference. The second chart uses a better *encoding*, a better order, and a title that says something. This chapter teaches those three things and then builds outwards.

## How people read charts

A chart turns numbers into visible properties, and the reader turns them back. An *encoding* is the property you chose: position, length, angle, area, colour. Information is lost on the way back, and some encodings lose more than others.

William Cleveland and Robert McGill tested this in 1984. Heer and Bostock repeated and extended the work online in 2010 ([course replication notes](https://info3312.infosci.cornell.edu/ae/graphical-perception.html), read as an extract). The broad order, from more to less precise:

```text
more precise                                              less precise
position on     length     angle       area        shade of
a shared scale             and slope               a colour
     •  •         ▬▬        ∠           ● ⬤         ░ ▒ ▓
```

Try it. Which is larger, and by how much?

```text
A  ████████████████
B  █████████████
```

You can see the gap, because both bars start from the same line. Now picture two circles whose areas differ by the same share. You would know which is bigger, but not by how much.

**What about pie charts?** The usual explanation says we are bad at angles. Research reported by Skau and Kosara suggests angle is not even the main cue, and that donuts work about as well as pies ([paper page](https://www.tableau.com/research/publications/arcs-angles-or-areas-individual-data-encodings-pie-and-donut-charts), read as an extract). The practical advice hardly changes. Two or three clearly different shares are fine in a pie. For six similar ones, use bars.

**Things that differ stand out.** Some differences are seen before we search for them, such as one red mark among grey ones. This works only while the difference is rare. Give every bar its own colour and nothing stands out.

**Near and alike means together.** A label beside a line belongs to it. A legend across the chart breaks that link and makes the reader carry a colour in their head.

Three design rules follow: put the key comparison on a shared baseline, spend colour once, and put words where the marks are.

## Choosing a chart

Start from the question, never from a chart gallery.

| The reader asks | Start with | Consider | Avoid |
|---|---|---|---|
| Which is biggest? | Sorted horizontal bars | Dot plot | Radar, 3D bars |
| How did it change? | Line | Small multiples | Stacked area for comparing parts |
| What changed between two dates? | Slope chart | Dumbbell | Paired bars in two colours |
| What share is it? | One stacked bar, or a sentence | Pie with 2 to 3 slices | Donut with many slices |
| How is it spread? | Histogram or strip of dots | Box plot for expert readers | An average alone |
| Do two things move together? | Scatter | Connected scatter over time | Two y-axes |
| Are we on target? | Bar with a target mark | Line with a limit | Gauge |
| Where? | Map of *rates* | Tile grid | Map of raw counts |
| What is the exact value? | Table | Table with small bars | Any chart |

Two entries deserve a reason.

**Two y-axes.** Each scale is chosen separately, so you can make the lines cross wherever you like. The crossing looks meaningful and is an accident of the settings. Draw two charts, one above the other, sharing the time axis.

**Maps of raw counts.** Large populations produce large counts of almost everything. The map then shows where people live. Divide by population first.

### Zero or not?

A bar encodes a value by its *length*. Cut the bottom off and the length lies. Suppose two bars show 98 and 100 on an axis starting at 96. The second looks twice as tall, for a real difference of 2%.

A line encodes by position and slope, so it may start elsewhere. A body temperature chart that starts at 0 °C hides every fever. Label the axis so that the reader can see the range.

## Titles that state the finding

There are two kinds of title:

| Topic | Finding |
|---|---|
| Late arrivals by line | Line 4 arrives late twice as often as any other |
| Reservoir levels, June | Three reservoirs fell below the drought line in June |
| Website traffic | Visits doubled after the timetable moved to the home page |

An eye-tracking study by Borkin and colleagues reported that titles drew attention and were what people remembered most, and that titles giving the message helped most ([MIT News](https://news.mit.edu/2015/how-make-better-infographic-visualizations-1105), read as an extract).

Check two things. Does the data *prove* the sentence? "After" is safe in the third example. "Because" would need more evidence. And will the title stay true? On live data, compute it from the numbers or use a neutral one.

Put the topic, unit and period in a quieter line below: "Share of stops more than five minutes late, January to June". Put the source at the foot.

## Worked example: bars, before and after

*The figures are invented for this lesson.*

Before: a six-colour donut from a library default, a legend, the title "Late arrivals by line". Its slices do not even make sense, because six separate percentages do not add up to a whole.

After: a table that draws its own bars. There is one copy of the data, screen readers get rows and headers, and it needs no JavaScript.

```html
<table class="bars" style="--max: 38">
  <caption>Line 4 arrives late twice as often as any other</caption>
  <thead class="vh">
    <tr><th scope="col">Tram line</th><th scope="col">Late arrivals</th></tr>
  </thead>
  <tbody>
    <tr class="hot"><th scope="row">Line 4</th>
      <td><span class="bar" style="--v: 38">38%</span></td></tr>
    <tr><th scope="row">Line 2</th>
      <td><span class="bar" style="--v: 19">19%</span></td></tr>
    <!-- 16, 14, 11, 9 -->
  </tbody>
</table>
```

```css
.bars { width: 100%; max-width: 44rem; border-collapse: collapse; }
.bars caption { text-align: left; font-weight: 650; font-size: 1.25rem; padding-bottom: .75rem; }
.bars th { text-align: left; font-weight: 400; white-space: nowrap; padding: .3rem 1rem .3rem 0; }
.bars td { width: 100%; }
.bar { display: flex; align-items: center; gap: .5rem; font-variant-numeric: tabular-nums; }
.bar::before {
  content: ""; height: 1.1rem; background: #8b959e;
  /* 4.5rem is kept free for the number, so the longest bar never pushes it out */
  width: calc((100% - 4.5rem) * var(--v) / var(--max));
}
.hot, .hot th { font-weight: 650; }
.hot .bar::before { background: #b3400e; }
.vh { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
```

```text
Line 4 arrives late twice as often as any other
Line 4  ████████████████████████████████ 38%
Line 2  ▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒ 19%
Line 1  ▒▒▒▒▒▒▒▒▒▒▒▒▒ 16%
Line 6  ▒▒▒▒▒▒▒▒▒▒▒▒ 14%
Line 3  ▒▒▒▒▒▒▒▒▒ 11%
Line 5  ▒▒▒▒▒▒▒▒ 9%
```

What changed, in order of value: bars sorted by size, a title with the finding, one highlight, labels on the marks. Colour came last. On white, the grey reaches 3.05:1 and the orange 5.74:1, so both pass the 3:1 needed for marks. The highlighted row is also bold, so it survives greyscale printing.

## Lines, scales and SVG

A *scale* is a function from data to pixels. That is all a chart library's core does:

```js
function linePath(values, width, height, min, max) {
  const x = (i) => (i / (values.length - 1)) * width;
  const y = (v) => height - ((v - min) / (max - min)) * height; // SVG counts down from the top
  return values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
}
```

`linePath([18, 21, 24, 30, 35, 38], 120, 60, 0, 40)` returns the `d` of a `<path>`. Add `fill="none"`, a stroke, and `vector-effect="non-scaling-stroke"` so the line keeps its thickness when the drawing stretches.

Details that make a line chart feel finished:

- Label each line at its right-hand end, in the line's colour if that colour passes 4.5:1 as text.
- Use few grid lines, in a pale tone, with round values. Four is often enough.
- Break the line where data is missing. Drawing across a gap claims to know something you do not.
- Show a forecast differently, for example dashed, and state the assumption.
- Keep chart text at 14 px or more on phones. Text inside a scaled SVG shrinks with it, so place labels in HTML on top.

## Annotation

An *annotation* is a short note placed on the chart where something happened. It is often the difference between a chart that is looked at and one that is understood.

Good notes answer "why?" or "so what?" at one point:

- "2 March: signalling works begin at the depot" explains.
- "Peak: 38%" repeats what the reader can see.

Use two or three. Place each close to its point, with a thin line if needed. Align the text with other text in the chart, and leave it on for phones. A note that appears on hover does not exist for most visitors.

## Colour in charts

Colour has three jobs, and each needs a different palette.

| Job | Palette | Example |
|---|---|---|
| **Group**: unordered kinds | Clearly different hues, similar weight | Bus, tram, ferry |
| **Amount**: low to high | One hue, light to dark | People per square kilometre |
| **Two directions** from a middle | Two hues meeting at a neutral | Warmer or cooler than average |

A fourth option is often the best: **grey plus one**. Everything is context except the thing the title is about.

A rainbow is a poor scale for amounts, because nothing about green says "more" than blue. Lightness has a natural order, which is why it also works in greyscale.

For groups, the Okabe–Ito set is a common colour-blind-friendly start. But its colours are not all strong enough on white. Our calculation of WCAG contrast:

| Colour | Hex | On white | On #111111 |
|---|---|---|---|
| Blue | `#0072B2` | 5.19 | 3.64 |
| Vermilion | `#D55E00` | 3.87 | 4.88 |
| Green | `#009E73` | 3.42 | 5.52 |
| Purple | `#CC79A7` | 3.06 | 6.17 |
| Sky | `#56B4E9` | **2.31** | 8.18 |
| Orange | `#E69F00` | **2.25** | 8.38 |
| Yellow | `#F0E442` | **1.32** | 14.28 |

The bold ones miss 3:1. Give them a dark outline, or use a darker version. Do not use more than about seven groups. Beyond that, combine the small ones as "other", or use small multiples.

Keep meanings fixed across a page. If Line 4 is orange in one chart, orange is Line 4 everywhere.

## Small multiples

Ten coloured lines on one plot make a tangle, sometimes called a spaghetti chart. *Small multiples* give each series its own small panel and repeat the same axes.

```html
<div class="multiples">
  <figure>
    <figcaption>Line 4, now 38%</figcaption>
    <svg viewBox="0 0 120 60" role="img" aria-label="Line 4: 18% in January, 38% in June">…</svg>
  </figure>
  …
</div>
```

```css
.multiples { display: grid; grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr)); gap: 1.5rem; }
.multiples figure { margin: 0; }
.multiples svg { width: 100%; border-bottom: 1px solid #8b959e; overflow: visible; }
```

They work because you learn to read one panel, then reuse the skill. They fail in one common way: a separate scale in each panel, which many libraries choose by default. Every panel then fills its height and a small wobble looks like a crisis. Use one range for the set. If the sizes differ too much for that, show change as a percentage, and say so.

Order the panels by something useful, such as size or urgency. Alphabetical order helps only people looking for a name.

## Dashboards

A dashboard is a tool for repeated decisions. The template version has four number cards, a gradient area chart, a donut and a table. It is what gets built when nobody has asked what the screen is for.

Ask instead:

1. **Who looks, when, and what do they do next?** "The shift supervisor, at 07:00, assigns two repair teams."
2. **What must be compared to decide?** Put those things side by side, in the same units.
3. **What does normal look like?** Show it quietly. Give emphasis to exceptions only.
4. **What would make the screen misleading?** Old data, missing readings, a changed definition.

A number on its own is a trap. "94%" means nothing until you know what it is compared with. Always give:

```text
94%  of trams ran on time today        value and what it counts
     3 points below a usual Tuesday    comparison
     to 14:20                          freshness
```

Then rank by **time to act**. A small fault that becomes serious in twenty minutes belongs above a large one that can wait until Friday. The [pump-control example](https://github.com/Viraj97-SL/valyrian-design/tree/main/examples/pump-control) is built on this: each fault is shown as time left.

### The states nobody draws

| State | Show |
|---|---|
| Loading | The frame at its final size, so nothing jumps |
| Empty | Why it is empty and what fills it |
| Error | What failed, whether old data is still visible, how to retry |
| Stale | The last values, marked with their time |
| No reading | A clear "no reading". Not zero, and not the last value unmarked |
| Partial | What is included so far: "9 of 12 depots reported" |

## Charts that tell a story

In an article or a report, charts have an order. Mix three techniques:

- **Build up.** Show the axes and one series. Then add the second. The reader learns the frame before the surprise.
- **Let the reader guess.** Ask before you reveal. [Distill's review of interactive articles](https://distill.pub/2020/communicating-with-interactive-articles/) (read as an extract) links this and similar techniques to learning theory.
- **Move the same marks.** If dots become bars, animate those dots, in 400 to 800 ms. A crossfade between unrelated charts teaches nothing.

End each chart by answering "so what?" in the text. If it has no answer, cut the chart. See [chapter 10](10-motion-and-scroll.md) for scroll-based stories.

## Accessibility

A chart is a picture of an argument, so give the argument in words too.

1. State the finding in visible text.
2. Label the SVG with a short description: `role="img"` and `aria-label`. Describe the shape, not every point.
3. Offer the numbers in a real table, on the page or behind a `<details>`.
4. Use a second signal besides colour: a label, a dash, a shape, a thickness.
5. Keep essential marks at 3:1 against what touches them, and text at 4.5:1.
6. Make tooltips repeat information that is available elsewhere. They must work by tap and keyboard as well.
7. Announce live changes sparingly. A region that speaks every second is unusable.

[Chartability](https://dig.cmu.edu/publications/2022-chartability.html) (read as an extract) is a fuller audit for charts.

## Choosing a library

Licences and versions were read from npm and repositories on 26 December 2026.

| Situation | Use | Licence |
|---|---|---|
| A few bars or lines | HTML and SVG, no library | None needed |
| Exploring data quickly, careful defaults | [Observable Plot](https://github.com/observablehq/plot) | ISC |
| Custom graphics | [D3](https://github.com/d3/d3), only the modules you need | ISC |
| Custom charts in React | [visx](https://github.com/airbnb/visx) | MIT |
| Ordinary product charts in React | [Recharts](https://github.com/recharts/recharts) | MIT |
| Thousands of points, zoom, canvas | [ECharts](https://github.com/apache/echarts) | Apache-2.0 |
| Simple canvas charts anywhere | [Chart.js](https://github.com/chartjs/Chart.js) | MIT |

SVG is comfortable up to roughly a thousand marks. Beyond that use canvas, and keep the table. Whichever you choose, change the defaults: title, direct labels, grid, colours and tooltip. Default styling is why charts from the same library look alike.

A tested page with a line chart, bars and small multiples is in the [charts pattern](../../design-patterns/references/charts.md).

## Common mistakes

| You see | Problem | Fix |
|---|---|---|
| A title that could be printed before the data arrived | No finding | Rewrite as a sentence |
| Legend with five colours | Reader must match | Direct labels, or grey plus one |
| Slanted axis labels | Names do not fit | Turn the bars horizontal |
| Bars in alphabetical order | Rank is hidden | Sort by value |
| "+12%" in green | Compared with what? Is up good? | Name the period and the meaning |
| 47.3829% | False precision | Round to what the decision needs |
| Smooth curves between monthly points | Invented values | Straight lines |
| Panels with different scales | Cannot be compared | Share the range |

## Exercises

1. A chart titled "Revenue Q1 to Q4" shows 4.1, 4.2, 4.1 and 5.6 million. Write a better title.
2. Two bars show 50 and 55 on an axis starting at 45. How much larger does the second look? How much larger is it?
3. You must show daily water use for 24 buildings over a month. What do you draw?
4. A dashboard shows a sensor at 0 °C. The sensor went offline at 02:00. What is wrong?

**Answers**

1. "Revenue was flat until the fourth quarter, then rose by about a third." 5.6 / 4.1 is 1.37, so "more than a third" is also accurate.
2. The drawn lengths are 5 and 10, so it looks twice as large. It is 10% larger.
3. Small multiples: 24 panels on one scale if sizes are similar, otherwise each as a percentage of its own normal. Put the unusual ones first, and highlight only those.
4. Missing data is shown as a value. Someone may send a heating engineer. Show "No reading since 02:00" and, separately, the last known temperature.

## Checklist

- [ ] The title is a finding, and someone checked it against the data.
- [ ] The main comparison uses position or length.
- [ ] Bars start at zero, and unusual axis ranges are visible.
- [ ] One highlight, direct labels, no needless legend.
- [ ] Unit, period, source and freshness are shown.
- [ ] Panels in a set share a scale.
- [ ] The point survives in greyscale and at 320 px wide.
- [ ] The numbers can be reached without a mouse and without scripts.
- [ ] Loading, empty, error, stale and no-reading are designed.
- [ ] Sample data is labelled as sample data.

## Sources

Opened as source files: [WCAG 1.4.1](https://github.com/w3c/wcag/blob/main/guidelines/sc/20/use-of-color.html), [WCAG 1.4.11](https://github.com/w3c/wcag/blob/main/guidelines/sc/21/non-text-contrast.html), and the library licences.

Read only as search extracts: the Cornell, Tableau, MIT News, Distill and CMU pages, [NN/g on dashboards](https://www.nngroup.com/articles/dashboards-preattentive/) and the [EU guide on category colours](https://data.europa.eu/apps/data-visualisation-guide/colour-for-categories). The contrast figures are our own calculations. The chart table, note limits and timings are conventions.
