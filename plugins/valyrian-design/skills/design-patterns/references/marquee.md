# Marquee

Working page: [`assets/marquee.html`](../assets/marquee.html)

## When to use

- The strip is a material or a mood: woven names, a texture, a row of motifs, very large type used as a shape.
- Nothing in it needs to be read, compared or clicked, and every word also exists in a normal list.
- The movement suits the subject. Ribbon leaves a loom, news crosses a ticker, luggage rides a belt.

## When not to

- Testimonials, prices, dates, navigation, or anything with a link. Moving targets are hard to read and to hit.
- A handful of logos. A still row is easier to read and does not look like every other landing page.
- Two or more on one page, unless they form a single picture, as in the demo.

If nobody can say why the thing moves, use the still version. It is already in the file.

## How it works

1. The markup is one plain wrapped list. That is the base state, so no script and reduced motion are covered before any motion exists.
2. The script measures the width of that list, which is one period.
3. It appends enough copies to cover the strip while one whole period slides out: `ceil(strip / list)`, never fewer than one. One fixed duplicate leaves a hole on wide screens.
4. It sets `--shift` to exactly one period and `--period` to width divided by speed, so the speed stays the same whatever the content.
5. CSS moves the row with `transform` only.
6. An IntersectionObserver pauses strips that are off screen. A ResizeObserver measures again when the window changes or a web font arrives.

The space between items is padding on the item, never flex `gap`. With `gap`, the distance to travel is list plus one gap, and forgetting that is the usual cause of a jump at the seam.

## What to change

| Where | What |
|---|---|
| `--speed` | Pixels per second. 30 to 60 is our starting range for words, slower for wide patterns |
| `--item-gap`, `--still-gap` | Spacing in the moving and wrapped versions |
| `data-reverse` | Runs the other way |
| `data-marquee-group` | Put it around everything one button should stop |
| Button text | Name the thing: "Stop the ribbons" says more than "Pause" |

The demo cloth uses only horizontal bands, because a vertical stripe or a gradient along the strip would show where copies meet. Redraw the motif and lettering for the subject; do not ship ribbons for a bank.

In React or Vue, render the copies from state rather than cloning nodes, and keep `inert` on them.

## Failure modes

| Symptom | Cause |
|---|---|
| Small jump once per loop | Gap missing from the distance, or a width rounded to whole pixels |
| Empty space on a wide monitor | A fixed number of copies |
| Long lists race, short lists crawl | Fixed duration instead of fixed speed |
| Names read out twice or more | Copies not `inert` |
| Everything stays still | The page has no button inside the group. This is deliberate |
| Letters fade into nothing at the edges | Gradient mask over text. Leave it out |
| Images make the seam drift | Images without width and height |

## Accessibility

- [WCAG 2.2.2](https://github.com/w3c/wcag/blob/main/guidelines/sc/20/pause-stop-hide.html) (Level A) covers movement that starts by itself, lasts more than five seconds and sits beside other content. It needs a way to pause, stop or hide it.
- Pausing only on hover or while focused is not enough, as [W3C explains](https://github.com/w3c/wcag/blob/main/understanding/20/pause-stop-hide.html). The demo pauses on hover as a courtesy and has a real button as well.
- One button may control several strips. Its text changes with the state, so it needs no `aria-pressed`.
- Copies carry `inert`, which removes them from focus and from assistive technology. `aria-hidden` alone must not contain focusable elements ([MDN](https://github.com/mdn/content/blob/main/files/en-us/web/accessibility/aria/reference/attributes/aria-hidden/index.md)).
- A purely decorative strip is `aria-hidden` as a whole.
- When motion is reduced, the button goes away because there is nothing to stop. The change is followed live, without a reload.

## Acceptance criteria

- [ ] No gap and no jump at 320, 1440, 2560 and 5120 pixels wide.
- [ ] Two lists of different length move at the same measured speed.
- [ ] The button is visible near the strip, reachable by Tab, and works with Enter and Space.
- [ ] A screen reader meets each item once.
- [ ] With reduced motion, all items are visible at once, wrapped, with nothing running.
- [ ] The same is true with scripts off.
- [ ] Scrolled out of view, the animation is paused.
- [ ] Everything in the strip can also be found in still text on the page.
