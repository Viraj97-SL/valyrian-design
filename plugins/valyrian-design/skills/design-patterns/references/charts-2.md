# Charts, part two: time, connection and place

Working pages in `assets/`: `charts-time-series.html` (one invented lake, one year) and `charts-relationships-and-maps.html` (fourteen invented regions and their honey). Read `charts.md` first for lines, bars and small multiples, and `charts-and-dashboards.md` for eleven more forms and live data.

## In short

- Write the finding as a sentence. It is the title. Then choose the form that shows that sentence.
- Position is read best, then length, then area, then colour. Put the important measure in the best channel.
- Fill an area only when zero means something. Two or more series: draw lines.
- When dates matter use a calendar heat map. When spread matters use ridgelines or range bars.
- A forecast is a band, not a line. Say the chance in words as well.
- Up to about thirty nodes a network can work. For denser links use a matrix, and order its rows.
- A treemap is for parts of a whole on two levels. Label the large blocks with numbers.
- Scale bubbles by area, never by radius.
- Every real place has an unequal area. If that misleads, give each place the same cell.
- One ramp for amount, one accent for the finding or the choice. A colour keeps its meaning down the page.
- Every chart gets a table, and a way to read values without a mouse.

## The problem this chapter solves

You have a year of lake levels, temperatures and rain. You draw one line chart with three axes. It has all the data, and nobody learns that the path was flooded for fifteen days, that half the rain fell on 28 days, or that frost ended on 10 May.

The data did not have one story. It had several, and each needs its own form. Choosing the form is the work.

### Theory: channels

A *channel* is a property of a mark that carries a number: its position, length, area or colour. We judge them with different accuracy. This order is supported by experiments and widely taught:

```
position on one scale  >  length  >  angle, area  >  colour strength
     best                                              worst
```

So a chart type is a decision about who gets the good channel. In a bubble chart, rain and honey get position. The number of hives gets area, because it matters least. If hives were the question, you would draw bars.

**Example.** Two regions have 380 and 420 hives. As bars, the difference is plain. As circles, the diameters differ by only 5%. Nobody sees it. Now you know when not to use bubbles.

### Theory: proportional ink

If you fill a shape, its size makes a claim. Claus Wilke's [chapter on proportional ink](https://clauswilke.com/dataviz/proportional-ink.html), after Bergstrom and West, puts it this way: shaded areas must be proportional to the values they stand for. That gives three practical rules:

- Bars and filled areas start at zero.
- Bubble radius is the *square root* of the value.
- A bare line may start anywhere, because it fills nothing. Show the axis values.

```js
const r = Math.sqrt(value / largest) * maxRadius;   // four times the value, twice the radius
```

---

## Time

All six charts on `charts-time-series.html` read one number, the day of the year. The slider sets it. Pressing a chart sets it too. That gives keyboard and touch users the same view as a mouse, and lets the reader follow 4 April through every chart.

### Which form?

| The question | Form | Instead of |
|---|---|---|
| How much was there, all along? | Area, one series | Stacked areas for comparing series |
| On which days? Any streaks? | Calendar heat map | A line of 365 spikes |
| How did the whole spread change? | Ridgeline | Twelve averages |
| What was true when, and did things overlap? | Event timeline | A table of start and end dates |
| What may come next? | Forecast fan | One confident line |
| How far apart were the ends? | Range bars | Two lines that hide each other |

### Area

**Use** for one series whose zero is real: water above an outlet, money in an account.

**How it works.** The path runs along the data and closes at zero. Flooded days are drawn again on top in the accent colour, clipped at 200 cm. The finding is a shape and not only a note.

**Fails when** there are several series. In stacked areas only the bottom one has a flat base, so nobody can read the others. Draw lines. It also fails when the base is cut at 50 to look dramatic.

### Calendar heat map

**Use** when the date itself matters: weekday habits, seasons, gaps, streaks.

**How it works.** Rows are months and columns are days, so a phone gets 31 cells of about 10 px. The common layout with 53 weeks across would give cells of 6 px. If weekdays matter more than seasons, turn it round: weeks as rows.

**Bins, not a smooth ramp.** Values fall into five steps: dry, under 4, 4 to 10, 10 to 20, over 20 mm. People can match five colours to a key. They cannot match a gradient. Choose limits that mean something. Say what they are.

**Two kinds of empty.** Zero has a colour. Missing data must look different, for example hatched or blank. Otherwise a broken sensor looks like a dry month.

### Ridgeline

**Use** for the *shape* of many groups over an order, such as twelve months. Wilke [recommends it](https://clauswilke.com/dataviz/boxplots-violins.html) for trends in distributions over time, and uses monthly temperatures as his example too.

**How it works.** Each hill is a *density estimate*: every value adds a small bump, and the bumps are summed. The width of the bump is a choice. Too narrow gives noise. Too wide hides two peaks. The page uses 0.95 degrees for about 30 days. All hills must use the same width and the same scale.

**Fails when** people read heights. Overlapping hills have no axis for height, by design. If exact counts matter, use a strip or a histogram. With fewer than about 15 values in a group, show the points.

### Event timeline

**Use** for things that last and things that happen: outages, seasons, deliveries.

**How it works.** A bar has a start and a length. An event is a dot. Rows are kinds of thing, ordered by when they first start. Labels take the first free line, so they never touch. On a phone the dates leave the drawing and become ordinary text below it.

**Define "true".** "Warm enough to swim" is a rule here: the average of seven days above 13.2 degrees. Write the rule down, because the finding depends on it. Gaps of one day are joined, and the caption says so.

### Forecast with uncertainty

**Use** whenever the line goes past today.

**How it works.** The program that made the lake runs 2,000 more times from the last day. At each day the results are sorted. The middle half is the darkest band, then 80%, then 95%. This is called *simulation*. Real forecasts may use a formula, but the drawing is the same.

**People misread bands.** Many readers take the edge for a limit. Wilke [suggests](https://clauswilke.com/dataviz/visualizing-uncertainty.html) several graded bands, so readers see degrees and not a wall. Add a sentence in frequencies: "The path floods in 25 of 100 runs."

**Before:** a single dashed line and "Projected level: 178 cm".
**After:** "Half the runs fall between 162 and 200, nearly all between 135 and 247."

**Fails when** the band only covers random weather and not the chance that the model is wrong. Say what is left out.

### Range bars and candlesticks

**Use** range bars when the spread is the point: coldest night to warmest afternoon.

**How it works.** One bar from low to high, a tick at the average, a second colour below freezing. The zero line is heavier than the grid, because zero is the threshold here.

**A candlestick** adds two values: first and last. The thick part joins them, and its fill says whether the last is higher. That matters for prices. For most other things, first and last are accidents of where you cut the week. Never rely on red and green alone: fill one and outline the other.

---

## Connection and place

On `charts-relationships-and-maps.html` anything that stands for a region carries `data-r`. A normal `<select>` marks one region in all six charts. This is called *linked selection*, and it is worth more than any tooltip.

### Which form?

| The question | Form | Instead of |
|---|---|---|
| Who is connected, and who is central? | Network | A list of pairs |
| Exactly how much from whom to whom? | Matrix | A chord diagram with 14 groups |
| What is the whole made of, on two levels? | Treemap | Six pies |
| Do two measures go together, and how big are they? | Bubble | Two axes on a line chart |
| Where, when places have unequal sizes? | Tile grid | A map shaded by region |
| Where, and how does it change? | Small maps | An animation |

### Network

**Use** to show structure: a hub, a bridge, a group with no link to the rest.

**How it works.** Every pair of nodes pushes apart, and every link pulls together. After 900 small steps the drawing settles. This is a *force layout*. The page computes it in advance, so it is the same each time and costs the reader nothing. Weak links are left out, and the caption says so.

**What position means.** Nothing exact. Say that. Readers assume that close means strongly tied.

**Fails when** it turns into wool, often past about thirty nodes, or fewer if most are linked. Filter, group, or change to a matrix.

### Matrix, and why not a chord diagram

A *matrix* has a row and a column for each group and a coloured cell where they meet. Nothing overlaps, direction is plain (rows sell, columns buy), and it works for a hundred groups. The page builds it as a real HTML table, so it needs no second copy.

**Order is the design.** In alphabetical order this grid is confetti. From north to south, neighbours come next to each other, and the trade gathers near the diagonal. Then you can *see* that two thirds goes next door. If your groups have no natural order, sort by similarity.

A *chord diagram* puts groups on a circle with ribbons between them. It is attractive, and fine for up to six or seven groups when the message is "it is all connected". Beyond that, ribbons cross and the widths cannot be compared.

### Treemap

**Use** when a whole splits into groups, and groups into parts, with too many parts for bars.

**How it works.** The page is divided into rectangles with area equal to weight. The *squarified* method fills the shorter side first and keeps shapes near square, because thin strips are hard to compare. Two layouts are stored, a wide one and a tall one, because a treemap squeezed into a phone turns into slivers.

**Labels appear by size.** Each block is a size container. The name shows only where it fits.

```css
.tile { container-type: size; }
@container (min-width: 5.75rem) and (min-height: 3rem) { .tile span { display: block; } }
```

**Fails when** the reader must compare. Nielsen Norman Group [reportedly](https://www.nngroup.com/articles/treemaps/) advises a sorted bar chart when values matter; we have not opened that article. It also cannot show negative values.

### Bubble

**Use** for two measures and a rough third. Name the points that matter and leave the rest quiet.

**How it works.** The HTML is a list, so a screen reader hears each region with its numbers. Large bubbles are drawn first, so small ones stay on top. The line is a least-squares fit to the fourteen points.

**A pattern is not a cause.** In this invented country rain really does lower the yield, because the program says so. In yours, both may follow from something else, such as height above the sea. Write "go together", unless you know why.

### Tile-grid map

**The problem.** On a normal shaded map, called a *choropleth*, the largest region draws the most attention, even if few people live there. Wilke [describes](https://clauswilke.com/dataviz/geospatial-data.html) the remedy of giving each area an equal square. It treats places equally. It does not correct for population.

**How it works.** Give every region a hexagon or a square near its real position. Check three things: neighbours still touch, north is still above south, and someone who lives there can find their home. Rows of hexagons are shifted by half a cell.

```js
const x = (col + (row % 2) / 2) * Math.sqrt(3) * r;   // r is the distance to a corner
const y = row * 1.5 * r;
```

**Rates, not totals.** The map shows kilograms *per hive*. Totals would only show where the hives are. This is the most common mistake on maps.

### Small-multiple maps

Six still maps beat one that plays. An animation asks people to remember the last frame. Still pictures let the eye go back. The one condition is a shared scale. If each map used its own, May would look as rich as June, though it made a sixth as much.

---

## What to change

1. **The data.** Both pages are built from numbers worked out ahead of time and saved as paths. Do the same on your server, and use one function for paths, labels and table so they cannot disagree.
2. **The titles.** They state findings. With live data, compute them, and check each claim in code. If the finding is no longer true, the title must change.
3. **The colours.** The ramp runs light to dark in one hue. Change the hue, keep the steps even, and check the text on every step.
4. **The marks.** SVG shapes stretch with `preserveAspectRatio="none"` and keep their line width with `vector-effect: non-scaling-stroke`. Words are HTML, placed in per cent, so they never stretch.

## Common mistakes

| You see | Cause | Remedy |
|---|---|---|
| Labels cut at the left or right edge | They are centred on their point | Shift by the same share as the position: at 90%, move left by 90% of the width |
| Two scales on one chart | Two measures wanted one picture | Two charts, one above the other, sharing the time axis |
| Colours need constant checking against the key | Too many steps, or a smooth ramp | Four to six bins |
| The largest bubble looks far too big | The radius was scaled | Scale the area |
| The bottom of the map is pale every time | A map of totals | Divide by people, hives or area |
| Values only appear under the mouse | The tooltip was the only way in | Slider, select, or the table |
| Sample data taken for real | No note | Say it on the page, where the chart is |

## Exercises

1. A shop has sales for each day of three years. The owner suspects that Fridays before a holiday are strong. Which form?
2. You must show money moving between 20 departments. A colleague wants a chord diagram. What do you suggest, and what decides whether it works?
3. A forecast gives 60, with a 95% band from 20 to 100. Write the sentence beside it.
4. Two bubbles stand for 100 and 900. The small one has a radius of 8 px. What is the radius of the large one?
5. A map shades countries by number of cyclists. What is wrong, and what is the remedy?

**Answers.** (1) A calendar heat map with weeks as rows, so Fridays form a column, and holidays marked. (2) A matrix. The order of the rows decides: put departments that work together side by side. (3) "Most likely between 20 and 100, with 60 in the middle. About one time in twenty it will fall outside." (4) 24 px. Nine times the value is three times the radius. (5) It shows population. Shade cyclists per thousand people, or use equal cells.

## Acceptance criteria

- [ ] Each title is a finding, and you have checked it against the data.
- [ ] Anything filled starts at zero. Bubbles are scaled by area.
- [ ] A colour means the same thing in every chart on the page.
- [ ] Uncertainty is shown wherever there is a forecast, and said in words.
- [ ] At 320 px no label touches another or leaves the chart.
- [ ] Every value that matters can be read with keys, with touch and from a table.
- [ ] Each chart has a text alternative that gives its shape and its finding.
- [ ] Invented or simulated data says so on the page.

## Sources

Opened for this chapter, in the author's source files: Claus O. Wilke, *Fundamentals of Data Visualization*, on [proportional ink](https://clauswilke.com/dataviz/proportional-ink.html), [many distributions at once](https://clauswilke.com/dataviz/boxplots-violins.html), [nested proportions](https://clauswilke.com/dataviz/nested-proportions.html), [geospatial data](https://clauswilke.com/dataviz/geospatial-data.html) and [uncertainty](https://clauswilke.com/dataviz/visualizing-uncertainty.html).

Known from general teaching and not reopened: the ranking of channels, from the experiments of Cleveland and McGill (1984), and the squarified treemap of Bruls, Huizing and van Wijk (2000).

Limits such as thirty nodes, seven chord groups, five bins and fifteen values are working conventions. Try your own data at its largest and smallest before you trust them.
