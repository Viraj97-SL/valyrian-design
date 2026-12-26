# Canvas, 3D, pointer and page transitions

Four pages for the moments when a flat, still page is not enough: a generative picture, an object you can turn, actions that respond to the hand, and movement between pages. For list filtering and dialogs, read `transitions.md`.

## In short

- Ask first what the visitor can do or understand that they could not before. "It looks modern" is not an answer.
- Use the cheapest tool that can do it: CSS → SVG → 2D canvas → CSS 3D → WebGL.
- **Generative canvas:** the rule that draws it must come from the subject. Stop when settled, off screen, hidden or paused.
- **CSS 3D:** good for boxes, cards and books with real HTML on the faces. Not for curved forms.
- **Pointer effects:** every one needs a button, slider or key that does the same. Hover is never the only way.
- Springs for things that a hand can catch or throw. Fixed durations for everything else.
- **Page transitions:** the motion should say how the two pages are related. 200 to 500 ms. Focus moves at once.
- Cap canvas resolution at a device pixel ratio of 2. One animation loop per page. No loop at rest.
- Keep text out of moving pictures, or give it plain ground of its own.

## The theory

### Three questions before any special effect

1. **What does it show?** An effect earns its place when it carries information (a pattern, a hidden side, a relation) or makes an action easier.
2. **What is left without it?** Someone has a touch screen, a keyboard, reduced motion, an old phone or no script. Design that version first.
3. **What does it cost when nobody is looking?** A loop that runs for ever uses battery on every visit, including the ones where the tab is in the background.

### Choosing the drawing tool

| Tool | What it is | Good for | Runs out at |
|---|---|---|---|
| CSS | Boxes, gradients, transforms | Simple shapes, cards, one box in 3D | Curved or free forms |
| SVG | Shapes that stay as elements | Drawings, icons, up to about a thousand marks | Many thousand moving parts |
| 2D canvas | A grid of pixels you paint | Particles, image sequences, dense data | Real light and depth |
| WebGL | Small programs on the graphics chip | Lit 3D models, millions of points, shaders | Your time, and older phones |

Two things follow. SVG and HTML can be read, focused and styled. A canvas is a picture, so its meaning must also exist as text. And a 3D library is a large download: the unminified Three.js modules come to roughly 430 KB compressed, less once bundled. Four hundred kilobytes for one spinning logo is hard to defend.

### Frame, loop, rest

A browser offers a new frame about 60 times a second, sometimes 120. `requestAnimationFrame` calls your function before each one. Move things by *time passed*, not by a fixed amount per call, or everything runs twice as fast on a 120 Hz screen.

```js
const tick = (t) => {
  const dt = Math.min(.032, (t - last) / 1000); last = t;   // seconds since the last frame, with a ceiling
  // move by speed * dt, then draw
  raf = busy ? requestAnimationFrame(tick) : 0;             // nothing left to do: stop asking
};
```

The ceiling matters. When a tab returns from the background, `dt` could be a minute, and everything would fly off the screen.

### What a spring is

A transition with a fixed time says: go from A to B in 300 ms. If the target changes half-way, it has to start again, and you see a kink. A **spring** has no end time. On each frame it asks two things: how far is the goal, and how fast am I already going?

```js
speed += ((goal - now) * pull - speed * drag) * dt;
now   += speed * dt;
```

`pull` is the stiffness of the spring. `drag` is friction. Because the speed is kept, you can grab the object, change the goal or throw it, and the movement stays smooth. The balance point is `drag = 2 × √pull`. Above it, the object slides in without overshooting. Well below it, it bounces.

| Feel | pull | drag | Balance point |
|---|---|---|---|
| Matchbox: heavy, slight overshoot | 110 | 17 | 21 |
| Stamp: quick, tidy | 220 | 20 | 29.7 |
| Thrown card: lively | 180 | 17 | 26.8 |

Do not use springs for menus, dialogs or colour. Nobody throws a menu.

## 1. Generative background

`assets/canvas-generative.html`: a concert page with a metal plate of sand. Each piece of music makes its own figure.

**Use it when** the subject has a pattern, a rule or data of its own: sound, weather, tides, traffic, growth, a weave. **Do not use it when** the best description is "flowing gradient" or "floating dots joined by lines". Those belong to nobody, and readers have seen them.

**The method.** Write one sentence: *the picture is [this data or rule] drawn as [these marks]*. In the demo: *the picture is the vibration of a square plate, drawn as grains of sand*. The still lines of such a plate are where this value is zero, with `m` and `n` as whole numbers that belong to the note (a simplified formula):

```text
cos(n·π·x)·cos(m·π·y) − cos(m·π·x)·cos(n·π·y) = 0
```

No grain knows the pattern. Each jumps at random, by a distance that depends on how hard the plate shakes beneath it. Where nothing shakes, it stays. After a few seconds the figure has drawn itself. This is a useful model for generative work in general: a simple rule, many parts, a surprising whole.

**How it stays cheap**

- 26,000 grains, 11,000 on small windows, in `Float32Array`s. No object per grain, so nothing to clean up in memory.
- The force is worked out once per piece on a 512 × 512 grid and then looked up.
- One `putImageData` per frame, not 26,000 `fillRect` calls.
- The canvas is never wider than 1,400 real pixels.
- When few grains still move, the loop ends by itself.

**Control and fallback.** Motion that starts by itself, lasts more than five seconds and sits beside other content needs a way to pause, stop or hide it ([WCAG 2.2.2](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html), standard, level A). Pausing only while the pointer rests on it does not count. The demo has one visible button. With reduced motion, the finished figure appears at once. Without script or canvas, an SVG of the same figure is there.

**What to change:** the rule, not only the colours. The colours are read from `--plate` and `--sand`. Keep the text beside the picture. If it must lie on top, give it a plain area and test contrast over the brightest frame.

## 2. An object in CSS 3D

`assets/css-3d-object.html`: a matchbox with something printed on every side.

**Use it when** each side has something to read, and the thing is made of flat faces. **Do not use it when** two photographs would do. For curved or detailed objects use pre-rendered frames (see the sequence in `scroll-effects.md`) or a real 3D library.

**How it works.** Every face begins as a flat rectangle in the middle. It is turned to face outwards, then pushed out by half the size of the box in that direction.

```css
.stand { perspective: 1500px; }                          /* distance of the eye */
.box   { transform-style: preserve-3d; }                 /* children keep their own depth */
.front { transform: rotateY(0deg)  translateZ(calc(var(--d) / 2)); }
.right { transform: rotateY(90deg) translateZ(calc(var(--w) / 2)); }
.top   { transform: rotateX(90deg) translateZ(calc(var(--h) / 2)); }
```

The order matters. `rotateY(90deg) translateZ(50px)` turns first and then moves along the *new* forward direction. Written the other way round, all six faces pile up in front.

**Four details that make it look real**

1. **Light.** A box with the same colour on all sides looks like folded paper. The script compares the direction of each side with the direction of the lamp and darkens the ones that face away.
2. **Perspective suited to size.** For an object about 600 px wide, 400 px of perspective looks like a fisheye lens. 1,500 to 2,500 px looks like something on a table.
3. **An inside.** When the box opens, each side has a second rectangle that faces inwards, in bare cardboard.
4. **A shadow that stays on the ground.** It does not turn with the object. It tells the eye where the floor is.

**Input.** Drag, arrow keys, and a button for each side. Turning takes the short way round. On touch, `touch-action: pan-y` leaves up and down to the page, so nobody gets stuck on the object while scrolling. The buttons sit next to written notes, so all content is available without turning anything. With reduced motion, the same buttons switch the view at once.

**Common mistakes.** `overflow`, `filter` or `opacity` on the element with `preserve-3d` flattens it. Put them on the outside. Two faces in the same place flicker, so separate them by half a pixel. Small text on a turned face goes soft, so repeat anything that matters beside the object.

## 3. Pointer interactions

`assets/pointer-interactions.html`: a lost property office with four jobs. These effects are common on award sites and mostly do nothing there. Each one below has work to do.

| Effect | Empty version | Useful version | Same thing without a mouse |
|---|---|---|---|
| Spotlight | Glow that follows the cursor | See a second layer without losing your place: X-ray, before and after, map layers | Buttons that move the lens; "whole case" button; drag with a finger |
| Tilt | Every card leans | Check something that depends on angle: foil, gloss, relief | A slider |
| Magnetic | Buttons that chase the cursor | Show that the target is larger than it looks | The large target itself |
| Drag with spring | Things to fling about | Sort, order, dismiss, with a throw as a shortcut | Two buttons and an undo |

**The rule behind the last column.** Anything done by dragging must also work with a single pointer without dragging ([WCAG 2.5.7](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html), standard, level AA), and everything must work from a keyboard ([2.1.1](https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html), level A). A visible button covers both.

**Spotlight.** Two pictures lie exactly on top of each other. The upper one is cut with `clip-path: circle()`, and the script writes only two numbers, `--x` and `--y`. The follow has no delay. A lens that lags behind the hand feels broken.

**Tilt.** Pointer and slider set the same value, so neither is second best. Keep it under about 28 degrees. If nothing changes with the angle except the angle, leave it out.

**Magnetic.** The button is the large, still square. Only the drawing inside leans, by 35% of the distance to the pointer. If the button itself moved, it could slide away from under a trembling hand. The gain comes from the size: how long it takes to hit a target depends on its distance and its size, which is known as Fitts's law (well-supported research). WCAG asks for at least 24 × 24 CSS px, with some exceptions ([2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html), level AA). Aim for 44.

**Drag with a spring.** While held, the card follows the finger exactly, with no spring at all. On release, distance and throw are joined in one number:

```js
const land = x + speed * .15;                        // where it would drift to
Math.abs(land) > 110 ? send(Math.sign(land)) : back();
```

So a slow drag past the line and a short, quick flick both work. Measure speed over the last 80 ms only. If you measure from the start of the drag, a person who hesitates and then lets go is treated as if they had thrown.

Use pointer events, not separate mouse and touch code. Call `setPointerCapture` so that the drag continues when the finger leaves the element. Handle `pointercancel`, which arrives when the browser takes the gesture for scrolling: always spring back, never send.

## 4. Page transitions

`assets/page-transitions.html`: an ice cream shop with eight views in one file. A scoop grows until it is the page.

**Use it when** pages have a clear relation, and people go back and forth: gallery and picture, list and detail, next and previous. **Do not use it when** pages are unrelated, or people work fast. Someone who opens fifty records a day should not watch fifty flights.

**The motion is a sentence about structure.**

| Relation | Motion | Time in the demo |
|---|---|---|
| Into a thing | Its picture grows into the page | 520 ms |
| Out again | It shrinks back to its own place in the list | 520 ms |
| Along a row | Pages slide, forwards and backwards in opposite directions | 380 ms |
| Somewhere unrelated | A short cross-fade | 200 ms |

If "back" plays the same slide as "next", the reader's inner map is wrong. That is worse than no motion.

**How it works.** `document.startViewTransition(change)` takes a picture of the page, runs your change, takes a second picture and animates between them. An element with the same `view-transition-name` before and after is treated as one thing and travels.

```js
small.style.viewTransitionName = 'scoop';
const t = document.startViewTransition(() => {
  small.style.viewTransitionName = '';               // a name may exist only once in each picture
  show(nextView);
  big.style.viewTransitionName = 'scoop';
});
t.finished.finally(() => { big.style.viewTransitionName = ''; });
```

**What must be right besides the motion**

- **The address is the state.** Links are real links. Back, reload, bookmarks and opening in a new tab work.
- **Focus.** On the way in, it goes to the new heading. On the way out, it returns to the scoop you came from. It moves with the page, not after the animation.
- **Title, scroll position and current link** change in the same step. Going back restores where the list was.
- **Speed.** `::view-transition { pointer-events: none; }` lets clicks through while the picture moves. A new click interrupts the old transition.
- **Reduced motion.** Pages switch at once and the shared scoop is skipped.
- **No script.** All views stand under each other, and the links jump to them.

**On a site with separate pages** you need no router. Both pages opt in with CSS, and shared elements get the same name on each:

```css
@view-transition { navigation: auto; }
.product-photo { view-transition-name: product; }
@media (prefers-reduced-motion: reduce) { @view-transition { navigation: none; } }
```

This works between pages of the same origin. According to `web-features` 3.51.0, the current versions of all main browsers support it since December 2026. Older ones simply load the next page, which is a perfect fallback.

**A trap with very large elements.** The browser may photograph only the part of a huge element near the window. In an early version of the demo, the growing circle showed a straight cut edge. The repair is to keep the small scoop solid underneath and fade the large one in on top.

## Performance budget

House rules, not standards.

| Part | Budget |
|---|---|
| Script for one effect | 6 KB compressed, or a library that the project already uses |
| Work per frame | under 8 ms on a mid-range phone |
| Canvas size | device pixel ratio up to 2, and a fixed ceiling in pixels |
| Loops at rest, off screen, in a hidden tab | 0 |
| WebGL library and model | loaded only when near the window, after the main content; model under 1 MB |
| Shared elements in one transition | 1 to 3 |
| Page transition | 500 ms or so at most, never delaying the click |

## Failure modes

| What you see | Likely cause | Repair |
|---|---|---|
| Blurred canvas | CSS size and pixel size differ | Set `canvas.width` to CSS width × pixel ratio, again on resize |
| Animation twice as fast on some screens | Fixed step per frame | Multiply by `dt` |
| Fan starts, phone gets warm | Endless loop | Stop when settled, hidden or off screen |
| 3D object is flat | `preserve-3d` lost through `overflow`, `filter` or `opacity` | Move those to the parent |
| Page cannot be scrolled over the object | `touch-action: none` | `pan-y`, and use only sideways drag on touch |
| A card is sent by accident | Speed measured from old points, or `pointercancel` treated as release | Last 80 ms only; cancel always returns |
| Transition does not play at all | The same `view-transition-name` twice | Set names just before, remove them after |
| Screen reader stays on the old page | Focus never moved | Focus the new heading inside the change |
| Text disappears in the pattern | Contrast tested on one frame only | Separate text and picture |

## Exercises

1. A tide-forecast site wants "an animated background". Write the one-sentence rule for it.
2. A spring has `pull: 100` and `drag: 8`. Will it overshoot? What `drag` just prevents it?
3. A colleague builds a before-and-after picture that reveals on hover. Name two groups of people who cannot use it, and one repair for both.
4. From page 3, "next" slides to the left. The visitor presses Back. Which way should the page slide?

**Answers.** (1) For example: *the picture is the next twelve hours of water height at the chosen harbour, drawn as lines that rise and fall*. A different harbour gives a different picture. (2) Yes. The balance point is 2 × √100 = 20, and 8 is far below it. (3) Touch and keyboard users. Add a slider that moves the edge, and let the pointer move that same slider. (4) To the right. They return the way they came.

## Acceptance criteria

- [ ] One sentence says what the effect shows or makes easier.
- [ ] Everything can be done with a keyboard, with a finger, and without dragging.
- [ ] Focus is visible on every control, and moves sensibly after a page change.
- [ ] Moving pictures that last over five seconds have a visible pause control.
- [ ] With reduced motion, nothing flies, turns or grows, and all content is there.
- [ ] With script off, the page still makes sense. No dead buttons.
- [ ] A recording shows no frames requested at rest, off screen or in a hidden tab.
- [ ] Back, reload and a shared link show the right view.
- [ ] Pressing quickly during a transition never loses a click.
- [ ] Canvas pictures have a text equivalent, or are marked as decoration.
- [ ] The rule, the object and the palette come from this project, not from the demo.

## Sources

- W3C, [WCAG 2.2](https://www.w3.org/TR/WCAG22/): 2.1.1, 2.2.2, 2.5.7, 2.5.8. Standard.
- [web-features](https://www.npmjs.com/package/web-features) 3.51.0: browser support for view transitions. Data, opened.
- MDN, [View Transition API](https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API). Documentation; its notes on focus and reading position were opened in source form.
- [Three.js](https://github.com/mrdoob/three.js): MIT licence. The size above was measured from the published package, unminified and with gzip.
- Budgets, spring values and distances are our own judgement, tested in the demos.
