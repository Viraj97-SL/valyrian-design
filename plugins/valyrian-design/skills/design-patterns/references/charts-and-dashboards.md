# Charts and dashboards

Working pages: `assets/charts-more.html` (eleven chart types, all about dice, coins and cards) and `assets/dashboard-live.html` (wind on a cable car, live). `charts.md` with `assets/charts.html` covers the line chart, sorted bars and small multiples, and how loading, empty and error states keep their frame. Read that one too if you need those.

## In short

- Write the finding as a sentence first. That sentence is the title. No finding, no chart.
- Position and length are read best. Area and colour only give a rough idea.
- One colour for the finding, grey or black for the rest. The colour keeps its meaning on the whole page.
- Label the marks directly. Print the exact numbers in a table that everyone can open.
- Bars start at zero. Slopes and lines may not, so print their values.
- Say how the numbers were made. If they are simulated or sample data, say so on the page.
- A dashboard supports one decision. The largest thing on it is the advice, not a number.
- Live data needs four things: its age, a pause, a stale state and a rule for when advice changes.
- Normal is quiet. Only exceptions get colour, plus a word and a mark.

## The problem

Imagine this screen. Four boxes across the top: *Avg wind 32 km/h*, *Cabins 14*, *Passengers 1,204*, *Uptime 99.2%*. Below them an area chart with a gradient, a ring chart and a table.

It looks like a dashboard. Now a gust hits the fourth pylon, and the operator must choose between running, slowing and stopping. Where on the screen is that? The average hides the gust: four calm pylons and one dangerous one still average 32. The ring chart is about something else. The operator picks up the phone.

Nothing was drawn badly. The screen failed because nobody chose the question. That choice comes before any drawing, for a single chart and for a full dashboard.

## Theory 1: how a chart carries a number

A chart turns numbers into something the eye can measure. This is called **encoding**. Encodings are not equally good. Roughly, from exact to vague:

```
exact   position on a shared scale      dots, slope, strip, scatter
  │     length from a shared baseline   bars, bullet, histogram
  │     angle and slope                 pies, steep or flat lines
  │     area                            bubbles, waffle, treemap
vague   colour depth                    heatmap
```

The order goes back to experiments by Cleveland and McGill in 1984, later [repeated online by Heer and Bostock](https://info3312.infosci.cornell.edu/ae/graphical-perception.html). We read about these through course notes, so treat the order as well supported and look up exact error rates before quoting any.

Two consequences:

1. Give the finding the best encoding. If people must see that 98 is close to 100, use length beside a mark, not colour.
2. Use a vague encoding only when a rough idea is the point, and print the number as well. The heatmap in the demo prints the total in each cell.

## Theory 2: the title does the work

Compare:

> **Before:** Match outcomes by first game result
> **After:** Win the first game and you win the match three times in four

The first names the topic and leaves the work to the reader. The second can be checked against the picture, and that is why the picture gets looked at. Eye-tracking research [reported by MIT News](https://news.mit.edu/2015/how-make-better-infographic-visualizations-1105) found titles among the parts people look at and remember most.

A test: could the title be false? "Match outcomes" cannot be false. "Three times in four" can, so it is a finding. Now prove it, before you draw:

```
Equal players, best of three.  Win game one: 0.5
Win game two as well:        0.5 × 0.5       = 0.25
Lose two, then win three:    0.5 × 0.5 × 0.5 = 0.125
Match won after winning one: (0.25 + 0.125) ÷ 0.5 = 0.75
```

## Choosing: eleven more types

| Question | Chart | In the demo |
|---|---|---|
| Which combinations are common? | **Heatmap** | Totals of two dice |
| How do values spread? | **Histogram** | Heads in 100 flips |
| How do they spread, and who is the odd one? | **Strip** | Throws until a six |
| Who rose, who fell, between two moments? | **Slope** | One game, best of seven |
| How big is the gap in each row? | **Dumbbell** | Stay or switch doors |
| Do two measures move together? | **Scatter with a note** | Flips and longest streak |
| How likely is it, in people? | **Waffle** | Shared birthdays |
| Is it on target, and is a miss normal? | **Bullet** | 600 throws of a die |
| What share of one whole? | **Single bar** | Poker hands |
| Where does it go, step by step? | **Flow (Sankey)** | A best-of-three match |
| When does it pass a limit? | **Line with a threshold** | Chance of a six |

Look first at the shape of the question, then at the shape of the data. The same numbers can answer several questions. Monthly sales for two years could be a line (how did it move?), a slope (which shops changed between the two years?) or a histogram (what is an ordinary month?).

## How each works, and what goes wrong

**Heatmap.** One hue from light to dark, never a rainbow, because a rainbow has no natural order. Few steps are enough: the demo has six. Print the values if there are under about a hundred cells. *Wrong when* people need exact comparison. Use bars.

**Histogram.** Values are sorted into **bins**, ranges of equal width, and bar height counts how many fell in each. Bars touch because the scale is continuous. That is what separates it from a bar chart of categories. *Wrong when* the bin width decides the story. Try half and double the width: if the finding vanishes, it was not there.

**Strip.** One dot per item, stacked when equal. It keeps what an average destroys: in the demo the average wait is about six throws, but one person waited 34. *Wrong when* there are thousands of items. Use a histogram and mark the extremes.

**Slope.** Two vertical scales with the same range, and one line per item. Steepness shows change. Highlight one line. *Wrong when* there are more than about ten lines or labels collide, or when what happened in between matters.

**Dumbbell.** Two dots and a bar between them, so the *gap* is what you see. Sort by the gap or by a natural order. *Wrong when* there are three or more values per row.

**Scatter with a note.** Dots alone say "cloud". One short note on one dot tells people how to read the rest. If many values are equal, dots hide each other, so the demo moves each a little up or down. This is **jitter**. The readout still gives the true value. *Wrong when* the reader will take "together" for "because". Say it if you do not know the cause.

**Waffle.** A hundred squares, some filled. It suits chances, because "51 rooms in 100" is easier to picture than 0.507. *Wrong when* you compare several shares. Counting squares is slow.

**Bullet.** A bar for the value, a line for the target and a band for the normal range. The band is the useful part: it separates a miss from noise. In 600 throws you expect 100 of each face, and 95 fair dice in 100 would land between 83 and 117. So 116 is no reason to accuse the die. *Wrong when* the band is a guess. Say where it comes from.

**Single bar.** One bar, cut into shares, with the numbers beside it. It is easier to read than a ring with many slices. *Wrong when* there are more than about five parts. Group the small ones.

**Flow.** Ribbon thickness is quantity, and what goes into a step must come out. Colour one path and leave the rest grey. *Wrong when* there are more than about four steps, or when ribbons cross so often that nobody can follow one. Use a table.

**Line with a threshold.** Draw the limit, then mark the point where the line passes it. The reader came for that point, not for the curve.

## How the working page is built

**Marks are HTML, placed in per cent.** Each mark holds its own data as custom properties, and CSS does the geometry.

```html
<div class="track" style="--v:70;--lo:59;--hi:84;--t:71">
  <i class="band"></i><i class="bar"></i><i class="goal"></i>
</div>
```

```css
.track { position: relative; height: 2.25rem; }
.track i { position: absolute; inset-block: 0; }
.band { left: calc(var(--lo) * 1%); width: calc((var(--hi) - var(--lo)) * 1%); background: #d2d3d9; }
.bar  { left: 0; width: calc(var(--v) * 1%); inset-block: .75rem; background: #d3151f; }
.goal { left: calc(var(--t) * 1%); width: 4px; margin-left: -2px; background: #15161c; }
```

Any server or framework can print this. It needs no chart library, works without scripts and resizes by itself. Curves and ribbons use a small stretched SVG, and all words stay in HTML so they keep their size.

**One readout serves all dense charts.** Point, tap, or focus the plot and press the arrow keys. It finds the *nearest* mark, so nobody has to hit a dot with a thumb. Its line of text has a fixed place under the plot, so a finger does not cover it.

**The table is the same data.** It sits in a `<details>` under every chart.

### What to change

Replace the numbers by printing your own values into the same properties, using one function for the chart and the table. Change the scale limits, then the title, then the colours. Keep one `--finding` colour. The page's method note must describe your method.

## Theory 3: a dashboard supports a decision

Before drawing, fill in one sentence:

> When **[something changes]**, **[this person]** decides whether to **[act or not]**, within **[this much time]**.

For the demo: when gusts rise, the operator decides whether to run, slow or stop, within a minute. Everything follows from that sentence:

| From the sentence | On the screen |
|---|---|
| Decides whether to run, slow or stop | The largest text is "Keep running", "Slow down" or "Stop loading" |
| Gusts | The strongest gust, not the average |
| At a pylon | Gauges stand under their own pylons, on the drawing of the line |
| Slow at 45, stop at 60 | Both limits are drawn on every gauge |
| Slowing has a cost | The queue, beside the speed control |
| Within a minute | Three minutes of history, not thirty days |

Something that does not help the decision goes on another page. This is why the number of cabins is not printed: it would only be decoration.

Place matters here because the operator can see the mountain through the window. If location does not change what people do, do not draw a map. A bakery might arrange its screen by oven, and a support team by who has waited longest.

## How the live page works

```
feed ──receive()──▶ state (3 minutes kept) ──paint()──▶ screen
                        ▲                        │
                   judge(): advice          pause stops only this
```

**One state object and one `paint()`.** Heading, gauges, table, line and advice are drawn from the same reading. If each part updated itself, a page could say "Keep running" above a red gauge.

**Age is always shown.** The status line says "Live, 10:42:07". Silence must not look like calm. After six seconds without a reading, the page becomes **stale**: numbers go thin, bars turn to stripes, cabins become outlines, and the heading changes to "Look outside". The time limit should be about three missed readings. The line in the detail chart breaks across the gap, because joining it would invent data.

**Pausing stops the view, not the collection.** Moving content that starts by itself needs [a way to pause it](https://github.com/w3c/wcag/blob/main/guidelines/sc/20/pause-stop-hide.html), and so does content that updates itself. While paused, the page says how many newer readings are waiting. A gust over the stop limit ends the pause, because here it is about safety. In an ordinary dashboard, leave the pause alone and show a message.

**Advice does not flicker.** If the limit is 45 and the wind moves between 44 and 46, a simple rule would shout and stop shouting every two seconds. So getting worse counts at once, and getting better must last for five readings. Engineers call this **hysteresis**: a different rule for going up and for going down.

```js
const rank = { run: 0, slow: 1, stop: 2 };
let advice = 'run', calm = 0;
function judge(now) {
  if (rank[now] >= rank[advice]) { advice = now; calm = 0; }   // worse or equal: at once
  else if (++calm >= 5) { advice = now; calm = 0; }            // better: only if it lasts
  return advice;
}
```

**Detail on demand.** Every gauge is a button. Pressing it changes the lower half of the page to that pylon: a heading worked out from the data, the last three minutes, and the limits. The overview stays in view, so nobody gets lost.

**The action is on the page**, beside its cost. The recommended speed has a ring, and the person still chooses. Each choice is written to a short log with its time.

**Screen readers hear changes, not ticks.** The live region speaks when the advice, the speed or the feed changes. If it read each number, it would never stop.

**Cabins move with `translate`** and container units, so nothing is measured in script and the layout does not shift. They stop while the tab is hidden, and with reduced motion the cabins step instead of gliding.

### What to change

1. Replace the block marked FEED. Whatever your source is, call `receive({ at, gusts })`.
2. Set `SLOW`, `STOP`, `EVERY` and `STALE` with the people who do the work. Never copy the demo's limits: they are invented.
3. Rewrite `words()`. This function is the heart of the page: it turns data into advice.
4. Replace the mountain with the thing your user worries about.

## Failure modes

| You see | Cause | Do |
|---|---|---|
| Four number boxes on top | No decision was chosen | Fill in the sentence above |
| Everything is coloured | Normal has a colour | Colour only exceptions |
| Two scales on one chart | Two measures of different size | Two charts, one time axis |
| The chart looks calm, and it is broken | No age, no stale state | Show the age and design the silence |
| A gap drawn as zero | Missing data stored as 0 | Store it as missing and break the line |
| The title says "rising" while the line falls | Title typed by hand on live data | Work it out, or use a neutral title |
| The scale jumps at each update | Axis fits the newest data | Fix the range to the limits that matter |
| Numbers shake from side to side | Digits of different width | `font-variant-numeric: tabular-nums` |
| Nobody acts on it | No action, or no limit shown | Put both beside the reading |

## Accessibility

- Essential marks need [3:1 contrast](https://github.com/w3c/wcag/blob/main/guidelines/sc/21/non-text-contrast.html), and [colour is never the only signal](https://github.com/w3c/wcag/blob/main/guidelines/sc/20/use-of-color.html). The gauges add the words "Slow" and "Stop", the dumbbell prints its values, and the highlighted slope is thicker.
- Give each drawing a one-sentence `aria-label` with its *shape*. The values belong in the table.
- Red with black still differs in lightness when colour is hard to see. Red with green may not. Check a greyscale screenshot.

## Exercises

1. Turn this into a finding: "Support tickets by weekday". Data: Mon 80, Tue 41, Wed 39, Thu 40, Fri 44.
2. You have the shares of eight products for this year and last year. Which chart, and what is highlighted?
3. A sensor sends a reading every 30 seconds. When is it stale, and what changes on the screen?
4. A manager wants "a dashboard of everything". What do you ask first?
5. A die shows a six 112 times in 600 throws. Is it loaded?

**Answers**

1. "Monday brings twice as many tickets as any other day" is nearly right, but check it: 80 against 44 on Friday is 1.8 times. Write "Monday brings nearly twice as many tickets as any other day". Five sorted bars are not needed, since weekdays have their own order.
2. A slope chart. Highlight the one product that the finding is about, and leave seven grey. If only the gaps matter, use a dumbbell.
3. After about 90 seconds, three missed readings. Show the age, change how the numbers look, stop giving advice based on them, and say what to do instead.
4. "What did you last change because of a number?" Then ask who, how fast, and what they looked at. Build that one first.
5. No evidence for it. 112 lies inside the usual range of 83 to 117.

## Acceptance criteria

Charts:

- [ ] The title is a finding, and someone has worked it out from the data.
- [ ] Method, unit and source are on the page. Sample or simulated data is labelled.
- [ ] Every number behind the finding is in the table, and works without scripts.
- [ ] At 320 px no label is cut or covers another.
- [ ] In greyscale the finding is still clear.
- [ ] Every value shown on hover can also be reached by tap and by keyboard.

Dashboards:

- [ ] The decision sentence is written down, and the largest text answers it.
- [ ] Cut the feed: within three missed readings the page looks and reads differently.
- [ ] Pause works, says since when, and catches up.
- [ ] Hold a value at the limit: the advice does not flicker.
- [ ] After an action, the heading, chart, table and log agree.
- [ ] Somebody who does the job can say within five seconds what to do.

## Sources

Opened: WCAG on [pausing](https://github.com/w3c/wcag/blob/main/guidelines/sc/20/pause-stop-hide.html), [contrast of graphics](https://github.com/w3c/wcag/blob/main/guidelines/sc/21/non-text-contrast.html) and [use of colour](https://github.com/w3c/wcag/blob/main/guidelines/sc/20/use-of-color.html). Known from extracts only: the perception studies, MIT News, and [NN/g on dashboards](https://www.nngroup.com/articles/dashboards-preattentive/). The probabilities were calculated for this page. Limits such as "about ten lines" are convention and our own judgement.
