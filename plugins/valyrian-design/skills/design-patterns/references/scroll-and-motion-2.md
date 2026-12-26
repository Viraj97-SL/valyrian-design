# Scroll and motion, part 2

Eleven more patterns, each with a working page in `assets/`: five that use scrolling, two about feedback, and four living pictures. Read `scroll-effects.md` first for sticky scenes and scroll timelines, and `canvas-3d-and-pointer.md` for springs and pointer events. This chapter does not repeat them.

## In short

- Pick the pattern by the sentence you want people to say afterwards. No sentence, no effect.
- **Zoom:** equal scroll must give equal *ratio* of size. Interpolate the logarithm, not the metres.
- **Drawn line:** the shape of the path must be the story. The camera follows the tip, then pulls back once.
- **Split screen:** two sides may move apart only if they meet, exactly once, in one picture.
- **Timeline:** one century, one height, everywhere. Empty stretches are information.
- **Reveals:** text never hides. Four moves at most, one main one per page.
- **Loaders:** show only what the software knows: count, amount, place, step, rate, or time passed.
- **Small interactions:** answer in under 100 ms, in the place that was touched. Undo beats "Are you sure?".
- **Canvas and WebGL:** zero frames when nothing changes, off screen, or in a hidden tab.
- Any movement that starts by itself and lasts over 5 seconds beside other content needs a visible pause (WCAG 2.2.2, standard).
- Budgets here are house rules from building the demos, not standards, unless marked.

## The theory

### Three owners of time

Movement always has a clock. The useful question is who holds it.

```text
the reader's hand   scroll, drag, slider     zoom, line, split, timeline, silk close-up
the system's facts  bytes, answers, sun      loaders, valley
the scene itself    a loop                   laundrette, silk in the air
```

When the **hand** holds the clock, the reader can stop, go back and look again. Nothing needs a pause button, because lifting the finger is the pause. When **facts** hold it, movement may be uneven, and it should be: real work comes in lumps. When the **scene** holds it, the page takes attention that the reader did not offer. That is why only the third kind owes them an off switch.

Many bad effects have the wrong owner. A chart that plays by itself, once, while the reader is still on the heading, belongs to the hand. A progress bar on a fixed timer belongs to the facts.

### Pure functions of position

Write each scene as one function: give it a number, and it draws the whole picture for that number.

```js
function draw(p) { /* sets everything from p, reads nothing it wrote before */ }
```

The other way is to add a little on each event ("on scroll, move 4 px"). That goes wrong when somebody jumps to the end, reloads half-way, or scrolls back. A pure function cannot go wrong like that: position 0.4 always looks the same, however you got there. In `motion-loaders.html` this is taken to its end. All eight indicators are functions of time, so one slider winds the whole page back.

### One frame, only when asked

`requestAnimationFrame` runs your function before the next repaint. A loop that asks again every time runs for ever. All demos here use this shape instead:

```js
let asked = false;
function ask() { if (!asked) { asked = true; requestAnimationFrame(frame); } }
function frame() { asked = false; draw(); if (stillMoving) ask(); }
```

Every cause, such as a scroll, a key or a resize, calls `ask()`. Ten causes in one frame still give one drawing. When nothing is moving, nothing runs.

---

## 1. Zoom through scale

`assets/scroll-zoom-through.html`: from a city to a chloroplast in eight pictures.

**Use it when** something small explains something large, and every size between has a reason to be there. **Not when** you have only two sizes. A picture with an inset says that faster.

**The problem.** A city is 5 km wide and a chloroplast about 0.006 mm. Move in a straight line from one number to the other, and half-way down the page the view is still 2.5 km wide. The other seven pictures are squeezed into the last hair of scroll.

**How it works.** People feel zooming as *multiplying*. So each bit of scroll multiplies the width by the same factor:

```js
const view = from * (to / from) ** t;   // t runs from 0 to 1
```

From 500 m to 20 m, half-way is 100 m: five times smaller than the start, and five times larger than the end. The straight line would give 260 m.

Each scene is an SVG that knows its real width in metres. Its scale is `sceneWidth / view`. The next scene sits at the centre of its parent, and fades in while it is still a small detail there. The parent is dropped once it is about 18 times too large.

**What to change:** the scenes, `data-w` (real width), `data-bg` (the colour *around* the next scene), `--step`, and the focus point.

**Failure modes**

| What you see | Cause | Repair |
|---|---|---|
| A scene goes blurred | `will-change: transform` keeps a small bitmap and stretches it | Remove it; let the vectors be redrawn |
| Jump at a change of scene | The detail in the parent and the child differ in shape or size | Draw the child's outline once and reuse it in the parent |
| Edge of a square seen | The child has a background of its own | Transparent ground, or a soft circular mask |
| Nothing readable while moving | Text and zoom at the same time | Rest for the first quarter of each step |

**Accept it when** the scale bar is true at every point, links to each size work, and the page without script is eight plates with their real widths.

## 2. A route drawn by scrolling

`assets/scroll-draw-line.html`: an ant wanders out and walks straight home.

**Use it when** the *shape* of the path carries the meaning: a detour, a search, a delivery, a shipwreck. **Not when** the stops matter and the path between does not. Then a list with a small map is better.

**How it works.** An SVG line can be dashed. Make one dash as long as the whole line, then push it out of sight and let it slide back in:

```js
const L = path.getTotalLength();
path.style.strokeDasharray = L;
path.style.strokeDashoffset = L - drawn;     // drawn runs from 0 to L
const tip = path.getPointAtLength(drawn);    // where the ant stands
```

The angle of the ant comes from two points, one just behind the tip and one just ahead.

Three decisions make it a story. The camera starts close, so the reader is as lost as the ant. A dotted line shows the one thing the ant knows. At the end the camera pulls back, and the reader compares two lines at a glance. That comparison is the point, and it is seen once.

**What to change:** the path, `METRES` (what one unit is worth), and `data-at` on each note: 0 to 1 is the way out, 1 to 2 the way home.

**Failure modes.** A dot at the start of a line that has not begun: a round line end is drawn even at length zero, so hide the path until it has a length. Notes and line out of step on a phone: the map covers the upper half there, so the "reading line" sits lower. Numbers that jump about: use figures of equal width (`font-variant-numeric: tabular-nums`).

**Accept it when** the finished map is there without script, every distance shown is measured from the path itself, and scrolling back rubs the line out.

## 3. Split screen that meets

`assets/scroll-split-screen.html`: a lift car goes down while its weight goes up.

**Use it when** two things depend on each other and move against each other: supply and demand, two sides of a border, before and after that share a middle. **Not when** they are just two topics. Two columns that slide in opposite directions for no reason make people seasick and cannot be read.

**How it works.** One tall column goes up as usual. The other starts one full height higher and comes down:

```js
left.style.transform  = `translateY(${-floor * step}px)`;
right.style.transform = `translateY(${-(last - floor) * step}px)`;
```

Both are equal when `floor` is `last / 2`. So use an **odd** number of panels, and give the middle one a picture that crosses the seam. In the demo every room is one drawing, shown twice through two windows; only on the middle floor do the halves belong to the same room.

The movement also *rests*. For the first and last fifth of each step nothing moves, because nobody can read two texts that slide in opposite directions.

**What to change:** the rooms, `--floors`, `--ride`, `--room`. Keep each text under about 15 words.

**Failure modes.** A hairline at the seam: both pictures must be pinned to the seam, not to the outer edges. No room for the picture in a low window: size it from height as well as width. Screen readers meet the right column in story order, but the eye meets it from the ground up; say so in the still version, as the demo does.

**Accept it when** the meeting picture is exact at 320, 900 and 2560 px, and the still version is one complete house.

## 4. Timeline to scale

`assets/scroll-timeline.html`: 3,800 years of the letter A.

**Use it when** the gaps matter: how long something lasted, how fast things changed at the end. **Not when** ten of twelve events fall in the last twenty years. Then an even list, with the dates written large, is more honest than a scale nobody can read.

**The problem.** Most timelines put every event at the same distance. A gap of 863 years looks like a gap of 63. The reader is told one thing by the dates and another by the page.

**How it works.** One custom property sets the height of a century, and each era multiplies it:

```css
.era  { min-height: calc(var(--years) / 100 * var(--century)); }
.hold { position: sticky; top: 0; }
```

The sticky glyph solves the problem of empty space. It stays on screen exactly as long as that shape was in use, so waiting *is* the message. Everything is CSS and native scrolling. The script only adds a year that counts.

**Traps.** There is no year 0: 1 BC is followed by AD 1. The badge shows the year at its own height, so measure from the badge and not from the middle of the window. A sticky element is pushed out by the end of its parent, so a closing note needs a place outside that parent.

**What to change:** `--century`, the eras, and where the long tick falls. Write "about" wherever the date is an estimate.

**Accept it when** the distance between any two marks, divided by the years between them, is always the same number.

## 5. A reveal system

`assets/scroll-reveal-system.html`: four moves and a budget.

**The problem.** "Fade up on scroll" is usually given to every block. In the demo you can switch it on: 338 words then start invisible. Every one of them is a small wait, and none says anything. When everything moves, movement no longer points.

**The theory.** A reveal can do one of three jobs: show where something *comes from*, show the *order* of its parts, or mark the *one* most important thing. If it does none, delete it.

| Move | For | Time | How often |
|---|---|---|---|
| Still | All text, controls, prices | 0 | Most of the page |
| Rise | One object with a ground to come from | 900 ms | Once a page |
| Open | A picture with a point worth seeing first | 750 ms | One picture in three |
| Follow | Up to 12 parts of *one* shape | 420 ms each, 45 ms apart | When order means something |
| Draw | A line with a direction | 1.5 s | Once a page |

**How it works.** The hidden state exists only while an element carries `data-wait`, and only the script sets that. If the script fails, everything is visible. Compare:

```css
/* Before: invisible until JavaScript rescues it */
.reveal { opacity: 0; } .reveal.in { opacity: 1; }

/* After: visible unless JavaScript has asked it to wait */
[data-reveal="rise"][data-wait] > * { transform: translateY(102%); transition: none; }
```

Two more guards. Only elements that start *below* the window may wait, so a reload half-way down does not blink. And the observer counts everything above the window as seen, by means of a very large top margin; without it, a jump to the end leaves hidden things behind.

**Common mistake:** watching the element that moves. If it is shifted out of its own box, it may never count as visible. Watch the still parent, and move the child.

**Accept it when** no text, link or control is ever hidden, nothing plays twice by itself, and `document.querySelectorAll('[data-wait]').length` is 0 after a jump to the end.

## 6. Loaders that tell the truth

`assets/motion-loaders.html`: eight waits on moving day.

**The theory.** People who wait ask three things: *is it working, how long, and can I do something else?* A spinner answers only the first, and badly, because it turns just as happily when the server has died. A commonly reported guide (Nielsen, response time limits; convention based on older research) is that 0.1 s feels instant, 1 s keeps the flow of thought, and about 10 s is the limit of attention.

Choose by what you know:

| You know | Show | Say |
|---|---|---|
| Under 1 s | Nothing | Nothing |
| The number of things | Count | "27 of 40 boxes" |
| The amount | Bar in that unit | "18 of 31 MB" |
| Parts that arrive alone | The parts | "3 of 5 have answered. You can choose now." |
| Your place | The line | "3 ahead of you", then a range |
| The steps | Name of the step | "Step 3 of 4: …", and "still …" when slow |
| A reading and its speed | Gauge | "about 6 seconds" |
| Only time passed | Clock | "14 seconds so far. You can close this page." |

**How it works.** In the demo `draw(t)` takes time. In your product it takes events: a chunk was sent, a firm answered, the connection closed. Use the native `<progress>` with `max` and `value` when there is a total. Announce to screen readers when something is *finished* or *wrong*, not at each per cent.

**Failure modes.** A bar that rushes to 90% and stays: it follows a timer and not the work. A bar that goes back: the total was not known, so count without a total. Text that changes sixty times a second cannot be read; the demo changes it ten times. After a lost connection, a loader that starts from zero throws away trust as well as bytes.

**Accept it when** you can name the event behind every change, and a wait over 10 seconds tells people what they may do.

## 7. Small interactions

`assets/motion-micro-interactions.html`: twelve answers at a sandwich counter.

**The theory.** Every press opens a question. The answer needs three things. *Speed:* something changes within about 100 ms. *Place:* where the finger is, because that is where the eye is. *Truth:* the state changed, not only the picture.

**How it works.** Start from the real control: `<button aria-pressed>`, `role="switch"`, radio buttons, `<input type="range">`. They bring keyboard, focus and names. Then add movement that shows what happened:

- **Leave faster than you arrive.** Liking takes 420 ms, unliking 260 ms.
- **Truth first, picture after.** The basket count is right before the egg lands. Two quick presses never lose one.
- **Reorder** uses the FLIP method: note the old places, change the real order, then play each item from old to new. Arrows and dragging call the same `move()`. WCAG 2.5.7 asks for a way without dragging.
- **Delete** happens at once, and *Undo* stands in the same spot with no time limit.
- **Hold to confirm** is only for things that cannot be undone, and always has a one-press way beside it.
- **Send** keeps its width in every state, uses `aria-disabled` so that focus is not lost, and says what to do after a failure.

**Failure modes.** A button that is disabled while it has focus drops keyboard users at the top of the page: move the focus first. Copying can be refused by the browser: select the text instead, and say so. The `click` that ends a long press counts as a new press unless you skip it.

**Accept it when** each of the twelve works with only a keyboard, with only a finger, and with reduced motion, and says its state in words.

## 8. Particles that spell

`assets/canvas-particles-text.html`: umbrellas in a square.

**Use it when** the particles *are* something and there are many of them: people, seeds, votes, stars in a survey. **Not when** they are dots that happen to form your logo.

**How it works.** Draw the word on a canvas nobody sees. Lay a grid over it. Every grid point with ink becomes a place to stand. A short search finds the spacing at which three in four people have a place, so any word fills the square. Each place takes its nearest free person, and each person walks there with one rule: full speed when far, slower in proportion when near.

Drawing 1,100 umbrellas with eight panels each would be slow. So each colour is drawn once on a small canvas and then stamped with `drawImage`.

**Traps.** Load the font before sampling, or the crowd learns the letters of the fallback font. Ignore small height changes on phones, or the address bar restarts everything. Reading pixels is slow: do it once per word, at half size.

**What to change:** `PEOPLE`, `COLOURS`, `SPEED`, and above all the figure that is stamped.

**Accept it when** the words are also real text on the page, the first frame can be read, and the frame count is 0 once everybody has arrived.

## 9. A material in a shader

`assets/webgl-shader-surface.html`: silk woven from two colours.

A **shader** is a small program that runs once for every pixel and returns its colour.

**Use it when** the material answers light, and that answer is the reason to want it. **Not when** any moving gradient would do.

**How it works.** Three steps, in this order:

1. **Height.** One function gives the height of the cloth at each point: waves of two widths for folds, plus slow noise.
2. **Slope.** Read the height at two neighbours. The difference is the slope, and the slope gives the *normal*, the direction in which the surface faces.
3. **Light.** Combine the normal with the light. Here is where the material lives. In shot silk one colour runs down and the other across, so the side a fold faces decides which colour is seen.

Fold and weave are two different scales. Threads are drawn only when one is wider than a few pixels. Finer than that, they would turn into false patterns.

**What to change:** `REELS`, the widths in `height()`, and the lighting. For paper, take the gloss away. For water, let the height move and the light come from behind.

**Performance.** Cost is pixels times work per pixel. The demo caps the canvas at 1.6 million pixels and density at 1.5. Test on a real mid-range phone, not only on a laptop.

**Accept it when** there is a still picture without WebGL (here, CSS bands of the same two colours), a pause button, one frame only with reduced motion, and the page survives `webglcontextlost`.

## 10. A real 3D scene

`assets/webgl-globe-or-terrain.html`: where to plant in a valley. No library.

**Use it when** height, depth or direction *decides* something: sun, view, reach, fit. **Not when** a plan answers the question. A turning globe with arcs usually shows less than a sorted list.

**How it works.** The land is one function, `land(x, z)`. A mesh of 181 × 181 points samples it. To know whether a point has sun, walk from it towards the sun; if the land rises above that line, the point is in shade. This is worked out in JavaScript only when the hour changes. In our test it took about 3 ms on a desktop.

The same function draws the model, fills the four strips, and made the contour map that is shown without WebGL. So picture, figures and fallback cannot disagree.

Labels are HTML buttons, placed over the canvas by projecting their 3D points on to the screen. They stay sharp, can be translated, and work with Tab.

**Keyboard:** arrows turn and tilt, plus and minus zoom, and four visible buttons do the same. On touch, sideways drag turns the model and vertical drag still scrolls the page (`touch-action: pan-y`).

**Accept it when** the finding stands in a sentence, all values exist as text, the view cannot be lost under the ground, and no frame is drawn at rest.

## 11. A living scene

`assets/svg-illustration-motion.html`: a laundrette at night.

**Use it when** a place has a mood that a still cannot give. **Not when** people came to get something done; put the task first.

**The theory.** A scene feels alive through *different rhythms*, not through more movement. In the demo the drums take 2.8 s, the cat's tail 3.4 s, a blink 5.3 s, and a page of the book 9 s. They hardly ever fall together, so the eye does not find the loop. Most of each cycle is rest: the tail moves for less than half of its time.

And every movement needs a cause. Washing turns, rain falls, a foot taps. The lamp sways a little. The basket does nothing, because baskets do nothing.

**How it works.** Plain CSS keyframes on `transform`. They run only under a `.move` class that the script sets, so without script there is no loop that cannot be stopped. `transform-box: fill-box` lets a part turn around its own corner. The machines are toggle buttons with a role, a state, a name and both keys.

**Failure modes.** A part flies off when it turns: the origin is measured from the whole picture, so set `transform-origin` in SVG units or use `fill-box`. The spinning load moves when switched off: write the resting position as its own rule.

**Accept it when** one button stops everything, reduced motion starts still but may be started, and the scene is a finished picture when paused.

---

## Performance budget

| Part | Budget (house rule) |
|---|---|
| Whole demo page, uncompressed | under 90 KB, without fonts |
| Work per scroll event | one `draw()` per frame, under 8 ms on a mid-range phone |
| SVG scenes visible at the same moment | 2 or 3, about 1,500 shapes together |
| Reveals playing at once | 1 group |
| Canvas | density up to 2; shaders up to 1.5 and 1.6 million pixels |
| Particles | about 450 on phones, 1,100 on desktops |
| Loops off screen, in a hidden tab, at rest | 0 frames |

Large SVG scenes and `stroke-dashoffset` are repainted, not only moved. That is fine for one scene that fills the window. It is not fine for ten of them.

**How to count frames.** Run this in the console, wait until the page rests, and look at `frames` twice. The number must stay the same.

```js
let frames = 0; const real = requestAnimationFrame;
window.requestAnimationFrame = (f) => { frames++; return real(f); };
```

## Common mistakes, and how to spot them

1. **The effect is the content.** Cover the moving part. If no sentence is left, the page says nothing.
2. **Smooth but false.** Ask of each bar, scale and counter: which event or measurement is behind it?
3. **Movement and reading at the same time.** Scroll slowly. If you wait for it to stop, build in rests.
4. **The still version was forgotten.** Switch on reduced motion, then switch off script. Both must look designed.
5. **Only tried by scrolling down.** Reload in the middle, press End, press Home, and use every link.

## Exercises

1. You zoom from 1 km to 1 m. How wide should the view be half-way?
2. A split screen has six panels a side. What goes wrong?
3. An upload shows 100% for eight seconds while the server checks the file. Which truth is missing, and how do you show it?
4. A designer wants all twelve product cards to use "Follow". What do you answer?
5. Your silk page is quick on your laptop and slow on a large 4K screen. Why, and what do you change first?

**Answers.** (1) About 32 m: 1000 × (1/1000)^0.5. (2) With an even number there is no middle panel, so both sides are never on the same one at rest. Use five or seven. (3) There are two steps, and the second has no known length. Say "Sent. Checking the file, 4 seconds so far". (4) The cards are neighbours and do not make one shape. Their order is not a story, and people compare them. Show them at once. (5) Cost follows pixels, and 4K has about four times those of Full HD. Put a ceiling on the size of the canvas.

## Acceptance criteria for all eleven

- [ ] One sentence says what the movement explains.
- [ ] The page is complete with script off, and with reduced motion.
- [ ] Native scrolling: the wheel, keys, scroll bar and links all behave as usual.
- [ ] Works at 320, 390, 900 and 2560 px, and in a low window.
- [ ] Reload half-way, End, Home and Back show the right state.
- [ ] Everything works by keyboard, and focus is never lost or hidden.
- [ ] Self-starting movement over 5 seconds has a visible pause.
- [ ] No frames at rest, off screen, or in a hidden tab.
- [ ] Figures shown on screen are computed or sourced, never decoration.
- [ ] Subject, palette and drawing come from this project and not from the demo.

## Sources

Links are for further reading. Where a claim depends on one, the text says how strong it is.

- W3C, [WCAG 2.2](https://www.w3.org/TR/WCAG22/): 1.4.10 Reflow, 2.1.1 Keyboard, 2.2.2 Pause, Stop, Hide, 2.5.7 Dragging Movements, 4.1.3 Status Messages. Standard.
- NN/g, [Response Times: The 3 Important Limits](https://www.nngroup.com/articles/response-times-3-important-limits/). Reported here from general knowledge; not opened for this chapter.
- MDN: [stroke-dashoffset](https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/stroke-dashoffset), [getPointAtLength](https://developer.mozilla.org/en-US/docs/Web/API/SVGGeometryElement/getPointAtLength), [Intersection Observer](https://developer.mozilla.org/en-US/docs/Web/API/Intersection_Observer_API), [transform-box](https://developer.mozilla.org/en-US/docs/Web/CSS/transform-box), [webglcontextlost](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/webglcontextlost_event). Documentation, for further reading.
- The ant demo describes work by Wittlinger, Wehner and Wolf, [The Ant Odometer: Stepping on Stilts and Stumps](https://doi.org/10.1126/science.1126912), Science, 2006. Described from general knowledge; open the paper before you quote figures. The dates in the letter A demo are general knowledge too, with "about" where they are estimates.
- Times, budgets and counts are our own judgement or our own measurements in the demos, in desktop Chromium.
