# Scroll effects

Five ways to let scrolling do more than move text up the screen: stacked cards, a horizontal gallery, a turning object, a layered scene, and a long read in chapters. Each has a working page in `assets/`. For a graphic that changes in steps beside the text, read `scrollytelling.md`.

## In short

- Start from a plain page that is complete without the effect. Add the effect only when script, motion preference and window size allow it.
- Never change how fast or in which direction the page scrolls. Read the scroll position, do not take it over.
- One scroll effect per page is usually enough. Two only if they do different jobs.
- Choose by meaning: order laid over order → **stack**. Real sideways order → **gallery**. One object, several sides → **sequence**. Distance or scale → **parallax**. Long text in parts → **chapters**.
- Animate `transform` and `opacity`. Use CSS scroll timelines first, `IntersectionObserver` second, a `scroll` listener with `requestAnimationFrame` third.
- Pinned scenes: up to about 1.5 extra screens per idea (house rule).
- With reduced motion, show the same content as still states.
- Check at 320 and 390 px, at 900 px, in a short window, with script off, and after a reload half-way down.

## The theory

### Scrolling belongs to the reader

Scrolling is the one gesture on the web that everybody has practised thousands of times. The hand moves a little, the page moves a little, and the eye never loses its place. That link between hand and page is why it feels like nothing at all.

**Scroll-jacking** means breaking the link: the wheel turns once and the page jumps a full screen, or moves sideways, or waits for an animation. The reader's prediction fails, and they stop reading to work out what happened. Usability testing reported by NN/g found that this harms control and orientation, and that people who came to do a task were the least patient ([Scrolljacking 101](https://www.nngroup.com/articles/scrolljacking-101/), read as a search extract).

A scroll *effect* can keep the link. The page still moves exactly as the hand asks, and something on the page responds to where it is. Scroll back, and it goes back. All five patterns here work like that.

### Three kinds of link between scroll and change

```text
position -> frame     the change is tied to distance        sequence, parallax
position -> state     crossing a line switches a state      chapters, scrollytelling
position -> place     the browser holds an element still     stacked cards
```

- **Tied to distance** (often called *scrubbing*): half the distance gives half the change. It feels like holding the object. It needs a change that looks right at every point in between.
- **State**: nothing happens until a line is crossed, then a short transition runs. It suits changes with no meaningful middle, such as a page colour.
- **Place**: `position: sticky` lets an element scroll normally until it reaches an edge, then holds it while its parent is on screen. The browser does all of it.

Pick the kind before the tool. Most awkward scroll effects are a state change that somebody tied to distance, so that readers stop half-way and see a half-faded paragraph.

### Why some properties are cheap

To draw a frame, a browser may work out sizes (*layout*), colour in the pixels (*paint*), and then put finished layers together (*compositing*). At 60 frames a second it has about 16.7 ms for all of it. Changing `top` or `height` can restart the whole chain for many elements. Changing `transform` or `opacity` can often skip to the last step ([MDN on animation performance](https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/Animation_performance_and_frame_rate), standard documentation). That is why every moving thing in the demos moves by `transform`.

### Which browser features you can rely on

According to the `web-features` data set, version 3.51.0 (December 2026), CSS scroll-driven animations became available in the current versions of all main browsers in October 2026. `position: sticky` and `IntersectionObserver` are far older. Many people still have last year's browser, so the still version must be a finished design, not an apology.

Test for scroll timelines like this. The second half keeps out browsers with an incomplete version:

```css
@media (prefers-reduced-motion: no-preference) {
  @supports ((animation-timeline: view()) and (animation-range: contain 0% contain 100%)) {
    /* everything that moves goes here, and nowhere else */
  }
}
```

## 1. Stacked cards

`assets/scroll-stacked-cards.html`: a poster printed in four inks. Each card slides over the last and the print grows by one colour.

**Use it when** covering the old thing is part of the idea: layers, drafts, floors of a building, steps that build on each other. Three to six cards.

**Do not use it when** readers need to compare the cards. The effect hides exactly what they want to see. Three pricing plans belong side by side.

**How it works.** All cards share one parent and are `position: sticky`. Each stops a little lower than the one before, so a strip of every card stays visible.

```css
.card { position: sticky; top: calc(var(--i) * var(--tab)); min-height: calc(100svh - var(--i) * var(--tab)); }
```

With `--tab: 3.25rem`, the cards stop at 0, 52, 104 and 156 px. The demo then pads each card so that its picture stops at the *same* place on screen. The new print lands exactly on the old one, which is what makes the stack feel like printing and not like a pile of rectangles.

**Three traps, and what the demo does**

1. *A card taller than the window can never be read to the end*, because the next card covers it first. So the stack only switches on with `@media (min-height: 42rem)`. Below that, the cards simply follow each other. Keep text short enough for the smallest window you allow.
2. *Links to a sticky card do nothing.* A stuck card reports that it is already at the top. The demo puts an empty marker, `.stop`, in normal flow before each card and links to that.
3. *Sticky fails silently inside `overflow: hidden`, `auto` or `scroll`.* The card then sticks to that ancestor, which does not move. Use `overflow: clip` if you must cut something.

**What to change:** the card colours, `--tab`, `--cards` (must equal the number of cards), and the face of the card. Keep the same thing in the same place on every card, or there is no reason to stack.

## 2. Horizontal gallery

`assets/scroll-horizontal-gallery.html`: a street of eight houses you walk along.

**Use it when** the sideways order is real: a street, a timeline, a shelf, a keyboard, a panorama. Or when one row of equal things should not push the page down.

**Do not use it when** the items are important and unrelated. Things off to the side are seen by fewer people, so never hide the main action there.

**How it works.** The gallery is a list with `overflow-x: auto`. That one line brings touch, trackpad, Shift and wheel, arrow keys when focused, screen reader access and find in page. Everything else is added on top.

```css
.street { overflow-x: auto; scroll-snap-type: x proximity; scroll-padding-inline: var(--gutter); overscroll-behavior-x: contain; }
.plot   { flex: none; scroll-snap-align: start; }
```

- **Snap** means that the browser settles on an item's edge when you let go. `mandatory` always settles, and can make the middle of a wide item unreachable. `proximity` settles only when an edge is near. Prefer it unless every item is narrower than the window.
- **The cut-off neighbour** is the cue that there is more. Choose widths so that at least 10% of the next item shows at 390 px. Do not rely on an arrow alone.
- **Progress** in the demo is a plan of the street. Each link is as wide as its house, and a bar shows the part you can see. A row of dots would have told the reader less.
- **Buttons** move one item. At each end they get `aria-disabled` and not `disabled`, because a button that becomes `disabled` loses keyboard focus.

**The optional pin.** Many sites make the page scroll drive the gallery sideways. The demo offers it as a button, "Walk with the page scroll", off by default. The section becomes as tall as the street is long, the view sticks inside it, and the script copies the distance:

```js
street.scrollLeft = scrollY - walk.offsetTop;   // no wheel events are touched
```

If focus or find in page moves the street by itself, the script moves the page to match. Without that, the two disagree and the next wheel turn jumps. Offer the pin only on wide windows, and skip it when the row is longer than about three screens.

**What to change:** the items, `--street` (their height) and the plan. If the strip is a timeline, let widths carry time.

## 3. Scroll sequence

`assets/scroll-sequence.html`: a painted pot whose story runs round it, so you must turn it to read it.

**Use it when** the reader learns something from each side or stage of one object: a shoe, a camera opening, a building going up.

**Do not use it when** one photograph says it. A slowly spinning product with nothing new on the other side is waiting time.

**How it works.** It is a flick book. Scroll position gives a number from 0 to 1, that gives a frame number, and the frame is drawn on a sticky `<canvas>`. Three details matter:

1. **Hold, then turn.** The demo does not turn at a constant rate. Between two sides, the first 20% and the last 20% of the distance do nothing. The object rests while its text is read, and moves between texts.
2. **Draw only when the number changes.** If the frame is the same as before, return at once. There is no endless loop, so a page at rest costs nothing.
3. **Start with a still.** A real `<img>` of the first frame is in the HTML. It paints early, works without script and is replaced only when the canvas is ready.

**Frames from files.** The demo works its frames out in code: for every pixel it stores once which part of the pot it shows, and turning only shifts the lookup. Your project will more likely have rendered images. Replace `drawFrame()`:

```js
const cache = new Map();
async function frame(i) {                        // decode only near the current position
  if (!cache.has(i)) cache.set(i, createImageBitmap(await (await fetch(`/pot/${String(i).padStart(3, '0')}.avif`)).blob()));
  for (const [k, v] of cache) if (Math.abs(k - i) > 8) { cache.delete(k); v.then((b) => b.close()); }
  return cache.get(i);
}
```

Memory is the trap here, not download size. A decoded picture takes width × height × 4 bytes. At 1920 × 1080 that is 8.3 MB, so 100 decoded frames need about 830 MB, and a phone will close the tab. Keep a small window of frames and close the rest.

After an `await`, check that the reader is still at the frame you asked for. Fast scrolling can deliver frame 12 after frame 40.

**What to change:** the object, the number of sides, `--step` (distance for each side). Give every side one heading that states what is seen.

## 4. Parallax scene

`assets/scroll-parallax-scene.html`: a view from long grass to snow peaks. No script at all.

**Use it when** depth is the message: a place, a journey, near and far, small and large. Use it once, at the top.

**Do not use it when** it is only a background sliding behind text. That has become a default, and it makes text harder to read.

**The idea.** Look out of a train window. The fence flies past, the hills drift, the moon does not move. The angle an object sweeps through depends on its distance: at twice the distance it moves half as far. The brain reads these differences as depth, an effect called **motion parallax**. Painters add a second cue: air scatters light, so far things look paler and closer to the colour of the sky. Use both. Layers that move at different speeds but have the same contrast look like sliding cardboard.

**How it works.** Each layer has a number, `--k`, its share of the full travel. One set of keyframes serves them all:

```css
.scene { view-timeline: --scene; height: calc(100svh + var(--hold)); }
.layer { animation: climb linear both; animation-timeline: --scene; animation-range: contain 0% contain 100%; }
@keyframes climb { to { transform: translate3d(0, calc(var(--k) * var(--rise) * -1), 0); } }
```

True 1/distance speeds do not work on a page. If grass 2 m away moves 500 px, peaks 60 km away would move 0.02 px. The demo squeezes the range: 100%, 66%, 40%, 24%, 13% and 5%. Keep each step clearly different from its neighbour, by about 1.5 times or more, or two layers merge into one.

**Rules that keep it comfortable**

- The heading and the paragraph never slide at an odd speed. They stand still in the sky, and hills rise in front.
- Keep total travel near half a screen. W3C names parallax as an example of motion that can make people ill, and lets the reader turn it off ([Understanding 2.3.3](https://www.w3.org/WAI/WCAG21/Understanding/animation-from-interactions.html), standard, level AAA).
- All layers share one `viewBox` and one crop, so they stay lined up in every window. Draw the lowest part of every layer deep enough to cover its own travel.
- The nearest layer ends in the colour of the next section. The scene then has no bottom edge.

## 5. Chapters

`assets/scroll-chapters.html`: an essay about bread in five parts, each with its own colour and picture.

**Use it when** a text takes more than about four minutes and has parts with real names. Readers want to know how much is left, and to go back.

**Do not use it when** the text is short, or is a reference that people search. A plain table of contents is better there.

**How it works.** An observer watches a line across the middle of the window. One chapter can touch that line, and its name goes on `<body data-chapter="salt">`. Everything visual follows from that one attribute through custom properties:

```css
[data-chapter="salt"] { --bg: #f8b9c4; --ink: #40091c; --pop: #ffffff; }
```

```js
new IntersectionObserver(setChapter, { rootMargin: '-50% 0px -50% 0px' });
```

- **Colour carries the subject.** Night is dark and fire is hot. Five random pastel shades would only decorate.
- **Check contrast for each pair** of text and background, at 4.5:1. A change from dark-on-light to light-on-dark passes through a moment of low contrast, so keep it to about half a second. If chapters are read across the join, keep the text colour constant.
- **Without script** each section paints its own background. The colours are all there from the start.
- **The list of chapters** is one piece of HTML with two shapes: a bar within reach of the thumb on phones, a list at the side on wide windows. The bars fill by `transform: scale`, so progress never causes layout.
- **On reload** half-way down, the script switches transitions off for the first frame. Otherwise the page would fade from the first colour to the current one.

## Performance budget

House rules, not standards. Measure on a mid-range phone.

| Part | Budget |
|---|---|
| Script for the effect | 5 KB compressed; stack and parallax need none |
| Work in one scroll frame | under 8 ms, so that half the frame is left for everything else |
| Layers moving at once | up to 8 |
| Image sequence | 60 to 90 frames, 3 MB on desktop, 1 MB on phones, loaded after the first screen |
| Decoded frames kept | about 16 |
| Pinned distance | up to 150svh per idea |
| Layout shift caused by the effect | 0 |

Read all positions first, then write all styles. Mixing the two inside a loop makes the browser recalculate layout again and again.

## Failure modes

| What you see | Likely cause | Repair |
|---|---|---|
| Sticky does not stick | An ancestor has `overflow` other than `visible` or `clip`, or the parent is no taller than the child | Move the overflow, or make the parent taller |
| The bottom of a card cannot be reached | Card taller than the window | Switch stacking off below a height |
| Page jumps when the phone's address bar hides | `100vh` | Use `svh` |
| Content missing in print or screenshots | Hidden by default, shown on scroll | Visible by default, moved only inside the motion query |
| States flicker | Several elements can match at once | Watch a line, not an area |
| Wrong state after reload | Only movement triggers the update | Calculate once at the start as well |
| Everything lags slightly | A smoothing library, or a CSS `transition` on something already tied to scroll | Remove one of them |

## Worked example: before and after

**Brief:** "Show how our coat is made. Something cool on scroll."

*Before.* Six sections fade up. A coat drifts slower than its background. Scrolling is smoothed. Each effect is nice for a second, and together they say nothing about the coat.

*After.* Ask what changes in the reader's mind. The coat has four layers, and each is useless without the next. That is order laid over order, so: stacked cards. The coat stands in the same place on every card and gains one layer each time. The drifting, fading and smoothing go. The page is shorter, uses 0 KB of script, and can be explained afterwards by someone who saw it once.

## Exercises

1. A museum wants twelve paintings from one year shown in order, January to December. Which pattern, and what should the progress control look like?
2. Your parallax hills move by 40, 36 and 32 px. Testers say it looks flat. Why?
3. A stacked card holds a 700 px form. On a laptop with a 650 px window, what happens?
4. A 120-frame sequence at 1600 × 900 works on your computer and crashes on phones. The files total 2 MB. What is wrong?

**Answers.** (1) Horizontal gallery, because time gives a real sideways order. Use a strip with twelve months, not dots. (2) The steps differ by only about 1.1 times. Use something like 60, 30 and 12, and make the far hills paler. (3) The last 50 px or more are covered before anyone can reach them. Remove the stack at that height, and reconsider putting a form there at all. (4) Decoded size: 1600 × 900 × 4 is 5.8 MB a frame, so about 690 MB. Decode a small window and close the rest.

## Acceptance criteria

- [ ] One sentence says what the effect helps the reader understand.
- [ ] With script off, all text and at least one still of every picture is visible and ordered.
- [ ] With reduced motion, nothing pans, turns or scales, and no content is lost.
- [ ] Wheel, trackpad, touch, Space, Page Down, Home, End and find in page behave as on any page.
- [ ] Every link to a part of the effect arrives there, forwards and backwards.
- [ ] Reloading half-way shows the right state at once.
- [ ] No sideways page scroll at 320 px. No card content out of reach at 1280 × 600.
- [ ] Text reaches 4.5:1 in every state, including over pictures.
- [ ] A performance recording of a fast scroll shows no long task over 50 ms.
- [ ] Palette, type, shapes and subject come from this project, not from the demo.

## Sources

- W3C, [WCAG 2.2](https://www.w3.org/TR/WCAG22/): contrast, reflow, motion from interaction. Standard.
- [web-features](https://www.npmjs.com/package/web-features) 3.51.0: browser support. Data, opened.
- MDN, [animation performance](https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/Animation_performance_and_frame_rate). Documentation, its source file was opened.
- NN/g, [Scrolljacking 101](https://www.nngroup.com/articles/scrolljacking-101/). Usability testing, read as a search extract.
- CSS-Tricks, [scrolling animations like those on Apple product pages](https://css-tricks.com/lets-make-one-of-those-fancy-scrolling-animations-used-on-apple-product-pages/). A third-party reconstruction, read as a search extract.
- Chrome, [scrollytelling guide](https://developer.chrome.com/docs/modern-web-guidance/guides/ui-behaviors/scrollytelling). Source of the `animation-range` test, read as a search extract.
- Budgets, speeds and distances marked as house rules are our own judgement.
