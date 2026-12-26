# 10. Motion and scroll

## In short

- Motion needs a job: **confirm** an action, show **where** something went, or **explain** a change. One signature moment per page may exist for its own sake. Nothing else moves.
- Durations: 100 ms for a press, about 180 ms for a tooltip or exit, 280 ms for a dialog, 450 ms for a large panel. Bigger distance, longer time. Exits are shorter than entrances.
- Easing: ease-out for things that arrive, ease-in-out for things that move across the screen, linear only for scroll-tied or endless movement.
- Animate `transform`, `translate`, `scale`, `rotate` and `opacity`. Avoid animating size, position and shadow.
- Write the finished, still page first. Add motion inside `@media (prefers-reduced-motion: no-preference)`.
- Anything that starts by itself, lasts more than five seconds and sits beside other content needs a pause control (WCAG 2.2.2, Level A).
- Never change the speed or direction of the reader's scroll.
- Start with CSS. Add a library only when several parts must be coordinated and interrupted.

## The problem

You press "Delete" on a row in a list of forty. The row vanishes and everything below jumps up. Did you delete the right one? You have to read the list again to find out.

Now imagine the row fades in 120 ms and the rows beneath slide up over 200 ms. You saw which one left and where the gap closed. Nothing was added to the information on the screen, but you no longer have to work it out.

Now imagine every section of the page also fades and slides as you scroll. The first time is pleasant. By the fifth, you are waiting for text to arrive. The same technique has gone from answering a question to asking for patience.

That is the whole subject. Motion is useful when it answers a question the change has just raised, and a cost when it does not.

## Why motion works

**We follow objects, not pictures.** In the physical world things do not jump between places. When an object travels along a path, we treat it as the same object. Designers call this *object constancy*. A cut between two screens breaks it, and the viewer has to compare before with after. A short movement keeps it.

**Movement attracts the eye.** This is strongest at the edge of vision, where we are poor at detail and good at noticing change. NN/g reports that motion away from the point of focus pulls more attention than motion at it ([NN/g](https://www.nngroup.com/articles/animation-usability/), read as an extract). So a moving decoration beside a paragraph competes with the paragraph, and it usually wins.

**Delay has a feel.** An instant change can look like a glitch. A slow one makes the machine feel slow. Between those lies a narrow band, and most interface motion belongs in it.

This gives a test for any proposed animation. Finish the sentence: "Without this movement, the visitor would not know that ___." If you cannot finish it, the movement is decoration. You may have one of those, if you choose it.

## Timing from zero

A *duration* is how long the change takes. NN/g's advice is that most interface animation belongs somewhere from 100 to 500 ms, depending on size and distance ([NN/g](https://www.nngroup.com/articles/animation-duration/), read as an extract). The exact steps below are our house defaults, not a standard.

| Token | Time | Use |
|---|---|---|
| `--dur-1` | 100 ms | Press, toggle, colour change |
| `--dur-2` | 180 ms | Tooltip, hover, most exits |
| `--dur-3` | 280 ms | Dialog, popover, accordion |
| `--dur-4` | 450 ms | Full-height panel, page transition |

Three rules explain the table.

1. **Distance sets time.** A 12 px nudge and a 900 px slide with the same duration move at very different speeds. The first looks sleepy and the second looks violent.
2. **Leaving is faster than arriving.** The visitor has finished with the thing that leaves. They are waiting to see the thing that arrives.
3. **Frequency divides time.** A menu opened two hundred times a day should open almost at once, or at once. A welcome screen seen once can take longer.

## Easing from zero

*Easing* describes how speed changes during the movement. Draw time from left to right and progress from bottom to top:

```text
linear              ease-out            ease-in             ease-in-out
      ╱                 ╭────                   │                 ╭───
    ╱                 ╭─╯                       │                ╭╯
  ╱                  ╭╯                       ╭─╯              ╭─╯
╱                    │                   ─────╯            ────╯
same speed          fast, then slow     slow, then fast    slow, fast, slow
```

A steep line means fast. Real objects have mass, so they do not start or stop in an instant. That is why linear movement looks mechanical.

- **Ease-out** covers most of the distance early. The interface reacts at once, then settles. Use it for anything that appears in response to an action.
- **Ease-in** starts slowly. After a click, that slow start reads as lag. It suits only things leaving the screen, and even there many designers prefer ease-out.
- **Ease-in-out** suits an object that is visible the whole time and moves from A to B.
- **Linear** suits a progress bar tied to scroll, a spinner, or a marquee.

CSS writes a curve with four numbers: the x and y of two handles that bend the line.

```css
:root {
  --dur-1: 100ms;
  --dur-2: 180ms;
  --dur-3: 280ms;
  --dur-4: 450ms;
  --ease-out: cubic-bezier(.2, 0, 0, 1);      /* arrivals */
  --ease-in-out: cubic-bezier(.6, 0, .2, 1);  /* A to B on screen */
}
```

## Springs from zero

A duration and a curve assume that nothing happens until the movement ends. But people change their minds. They grab a sheet that is still closing, or tap twice.

A *spring* has no fixed duration. It has physics:

- **Stiffness**: how hard it pulls towards the target. Higher is quicker.
- **Damping**: how much friction resists it. Lower gives more bounce.
- **Mass**: how heavy the object is. Leave it at 1.

What matters is the ratio between them:

```text
damping ratio = damping / (2 × √(stiffness × mass))
```

At 1 the object arrives as fast as possible without passing its target. This is called *critical damping*. Below 1 it overshoots and comes back. Above 1 it crawls.

Work one out. Stiffness 400 and damping 40 give 40 / (2 × 20) = 1, so there is no overshoot. Stiffness 300 and damping 20 give 20 / (2 × 17.3) = 0.58, which passes the target by about 11%. That is lively in a children's game and wrong in a bank.

A spring's real advantage is interruption. If you grab the object halfway, a spring continues from its current position *and its current speed*. A curve restarts from rest, and you see the hitch.

CSS cannot run a live spring, but `linear()` can replay the shape of one. This function samples a spring at even steps:

```js
// Returns a CSS linear() easing and the time the spring needs to settle.
function spring({ stiffness = 170, damping = 26, mass = 1, points = 24 } = {}) {
  const w = Math.sqrt(stiffness / mass);                 // natural speed
  const z = damping / (2 * Math.sqrt(stiffness * mass)); // damping ratio
  const at = (t) => {
    if (z < 1) {                                         // overshoots
      const d = w * Math.sqrt(1 - z * z);
      return 1 - Math.exp(-z * w * t) * (Math.cos(d * t) + (z * w / d) * Math.sin(d * t));
    }
    return 1 - Math.exp(-w * t) * (1 + w * t);           // treated as critical
  };
  let end = 0;                                           // last moment outside 0.5%
  for (let t = 0; t < 5; t += 0.001) if (Math.abs(1 - at(t)) > 0.005) end = t;
  const steps = Array.from({ length: points + 1 }, (_, i) =>
    i === points ? 1 : +at((end * i) / points).toFixed(3));
  return { duration: Math.round(end * 1000), easing: `linear(${steps.join(', ')})` };
}
```

With stiffness 500, damping 28 and 16 points it gives:

```css
.badge {
  transition: scale 396ms linear(0, 0.12, 0.37, 0.63, 0.84, 0.98, 1.054, 1.079,
    1.075, 1.057, 1.035, 1.017, 1.004, 0.997, 0.994, 0.994, 1);
}
```

Use this for a small object that pops into place. For something the visitor drags or throws, use a library that keeps the speed when interrupted.

## Worked example: a drawer, before and after

Before:

```css
.drawer { left: -300px; transition: all 0.6s ease-in; }
.drawer.open { left: 0; }
```

There are four faults. `left` makes the browser recalculate layout on every frame. `all` also animates things you did not intend. The slow start of `ease-in` feels like lag. And 600 ms is long for something opened often.

After:

```css
.drawer {
  translate: -100% 0;
  transition: translate var(--dur-2) var(--ease-out); /* used when closing */
}
.drawer[data-open] {
  translate: 0 0;
  transition-duration: var(--dur-3);                  /* used when opening */
}
@media (prefers-reduced-motion: reduce) {
  .drawer { transition: none; }
}
```

The browser uses the transition of the state it is going *to*. That is how one element gets a slower entrance and a quicker exit.

A closed drawer must also leave the keyboard order. Set `inert` on it while it is shut, and move focus into it when it opens. Moving it off screen hides it from the eye only.

Prefer transitions to keyframe animations for anything the user controls. A transition reversed halfway starts from where the object is. A keyframe animation starts again from its first frame, so the object jumps.

### Entrances for things that did not exist

An element that goes from `display: none` to visible has no earlier state to move from. `@starting-style` supplies one, and `allow-discrete` keeps the element displayed until its exit has finished:

```css
dialog {
  opacity: 0;
  translate: 0 12px;
  transition: opacity var(--dur-2), translate var(--dur-2),
    display var(--dur-2) allow-discrete, overlay var(--dur-2) allow-discrete;
}
dialog[open] {
  opacity: 1;
  translate: 0 0;
  transition-duration: var(--dur-3);
  transition-timing-function: var(--ease-out);
}
@starting-style {
  dialog[open] { opacity: 0; translate: 0 12px; }
}
@media (prefers-reduced-motion: reduce) {
  dialog, dialog[open] { translate: 0 0; } /* keep the fade, drop the travel */
  @starting-style { dialog[open] { translate: 0 0; } }
}
```

## Choreography

*Choreography* is the order in which several things move. The problem it solves is simple: the eye can follow one thing at a time.

- **One lead.** Decide which element matters and let it move first or furthest. Others support it or stay still.
- **Move groups as groups.** Ten cards moving as one block read as one event. Ten cards moving separately read as noise.
- **Stagger with a limit.** A *stagger* is a small delay between neighbours, about 20 to 40 ms. Cap the total. Thirty rows at 40 ms each keep the last row waiting for 1.2 seconds.
- **Agree on direction.** If a panel opens from the right, it closes to the right. A popover should grow from the button that opened it, so set `transform-origin` to that side.
- **Never make people wait.** Input works during the movement. State changes at once and the picture catches up.

A useful way to plan is a small score:

```text
time      0      100     200     300     400 ms
sheet     ███████████████████████
title             ░░░░██████████
action                    ░░░░██████
backdrop  ███████████████
```

If you need more than four rows, simplify the scene.

## Movement tied to scroll

There are two kinds, and they behave differently.

- **Scroll-triggered**: reaching a point starts an ordinary timed animation. It then runs by itself.
- **Scroll-driven**: the scroll position *is* the clock. Scroll half way and the animation is half done. Scroll back and it runs backwards.

Scroll-driven motion feels better controlled because the visitor holds the handle. CSS does it without JavaScript.

### A picture that settles as it arrives

```css
.photo { /* complete and visible by default */ }

@media (prefers-reduced-motion: no-preference) {
  @supports ((animation-timeline: view()) and (animation-range: entry 0% cover 40%)) {
    .photo {
      animation: settle linear both;
      animation-timeline: view();
      animation-range: entry 0% cover 40%;
    }
  }
}
@keyframes settle { from { opacity: .2; scale: .96; } }
```

`view()` measures the element's own journey through the window. The range names parts of that journey:

```text
 entry        contain             exit
├──────┼────────────────────┼──────┤
bottom  fully inside          top edge
edge                          leaves
├──────────── cover ───────────────┤
```

There is no `to` in the keyframes, so the animation ends at the element's normal style. If the feature is missing, the element simply sits there, finished. That order matters: *visible first, motion second*. The opposite, `opacity: 0` in the base style and a script to reveal it, leaves a blank page when the script fails, in print, and in many screenshots.

### A pinned scene

A tall wrapper gives scroll distance. A sticky child holds still inside it.

```html
<section class="walk">
  <div class="scene">
    <div class="route"></div>
  </div>
</section>
```

```css
.scene { overflow: clip; }
.route { height: 4px; background: currentColor; }

@media (prefers-reduced-motion: no-preference) {
  @supports ((animation-timeline: view()) and (animation-range: contain 0% contain 100%)) {
    .walk { height: 300svh; view-timeline: --walk block; }
    .scene { position: sticky; top: 0; height: 100svh; }
    .route {
      transform-origin: left;
      animation: draw linear both;
      animation-timeline: --walk;
      animation-range: contain 0% contain 100%;
    }
  }
}
@keyframes draw { from { transform: scaleX(0); } }
```

The wrapper is three windows tall and one is the scene, so there are two windows of scroll to play with. The tall height sits inside the feature test. A browser that cannot animate would otherwise show two windows of nothing.

Two traps. An ancestor with `overflow: hidden`, `auto` or `scroll` stops `position: sticky` from working as expected; use `clip`. And `100vh` changes as phone browser bars come and go; `svh`, the *small* viewport height, does not.

## View transitions

A *view transition* takes a picture of the page before a change and another after it, then animates between them. The default is a crossfade. Give one element the same `view-transition-name` on both sides, and it travels.

Between two ordinary pages, on the same site:

```css
@media (prefers-reduced-motion: no-preference) {
  @view-transition { navigation: auto; }
}
.product-photo { view-transition-name: product; }
```

Within one page:

```js
function change(update) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!document.startViewTransition || still) return update();
  document.startViewTransition(update);
}
```

The animation is an extra around `update`, never part of the logic. A name must be unique among displayed elements, or the transition is skipped. Focus still has to be moved by you.

Use this when the same thing exists in both views, such as a photograph in a list and on its own page. For unrelated pages it adds only delay. The [transitions pattern](../../design-patterns/references/transitions.md) has a tested build with focus, Back button and filters.

**Support, December 2026.** From the [web-features 3.51.0](https://registry.npmjs.org/web-features/-/web-features-3.51.0.tgz) data: view transitions within a page reached all core browsers in October 2025, between pages on 8 December 2026, and scroll-driven animations in October 2026. "All core browsers" means current versions. Many people have older ones, so the still page must be a designed page.

## Scrollytelling

*Scrollytelling* keeps one graphic in place while short pieces of text scroll past and change it. It suits a **sequence**: how a figure is built up, how a machine works, how a coast moved.

Why might it work? The words and the picture stay together, so the reader does not look back and forth. Each scroll reveals one idea, so the reader sets the pace.

What does research say? Less than its fans claim. A 2026 preprint on privacy policies reported better engagement than plain text and similar comprehension, and described earlier studies as mixed ([Méndez and Such](https://arxiv.org/abs/2603.04367), read as an extract). So promise attention, not learning.

Test the story on paper. Write one sentence per step saying what the reader now knows. If two sentences could swap places, you have a list, and a list needs no pinned graphic. If one still picture makes the point, publish the picture.

On a phone, the graphic and the text fight for one small screen. Stack them: each step gets its own still graphic above its words. The Pudding describes the same choice in [its guide](https://pudding.cool/process/responsive-scrollytelling/) (read as an extract). The [scrollytelling pattern](../../design-patterns/references/scrollytelling.md) is a complete build.

## Scroll-jacking

*Scroll-jacking* means changing what scrolling does: its speed, its direction, or how far one gesture goes. A page that snaps a full screen for each flick is one example.

It hurts because scrolling is a skill people no longer think about. Take control of it, and they have to think again. NN/g's usability tests reported disorientation and least patience among people with a task to do ([NN/g](https://www.nngroup.com/articles/scrolljacking-101/), read as an extract).

A pinned scene is not automatically scroll-jacking, since the page still scrolls at the visitor's speed. It *feels* like it when the scene is too long. Keep a scene under about three windows, change something visible the whole way, and offer a skip link past it.

## Reduced motion

For some people, large movement on a screen causes nausea, dizziness or migraine. Operating systems have a setting for this, and CSS can read it as `prefers-reduced-motion`.

*Reduce* does not mean *remove*. Sort each movement:

| Movement | With reduced motion |
|---|---|
| Colour change, short fade | Keep |
| Slide, zoom, parallax, spin | Remove, or replace with a short fade |
| Scroll-driven scene | Show the finished state, or discrete steps |
| Endless movement | Still by default |
| Video background | Poster image |

Three facts to know:

- Movement triggered by interaction must be possible to switch off at Level AAA ([WCAG 2.3.3](https://github.com/w3c/wcag/blob/main/guidelines/sc/21/animation-from-interactions.html)). We treat it as a default at every level.
- Pausing on hover or focus does not meet 2.2.2. The visitor needs a control that keeps things stopped ([W3C explanation](https://github.com/w3c/wcag/blob/main/understanding/20/pause-stop-hide.html)).
- A script waiting for `transitionend` waits for ever when the transition never runs. Do not hang logic on it.

## Performance

At 60 frames a second the browser has about 16.7 ms per frame. For each frame it may do three jobs:

```text
layout  →  paint  →  composite
where?     pixels?    stack the layers
costly     medium     cheap
```

Changing `width` or `top` restarts at layout. Changing `transform` or `opacity` can usually skip to the last job, which often runs apart from your JavaScript. That is the reason for the short list of properties ([MDN](https://github.com/mdn/content/blob/main/files/en-us/web/performance/guides/animation_performance_and_frame_rate/index.md)).

- Do not scatter `will-change`. Each layer uses memory. Add it only to fix a stutter you have measured.
- Stop loops that are off screen or in a hidden tab.
- Do not animate the largest text or image as the page loads. It delays the moment the page feels ready.
- Test on a cheap phone, or slow the processor in browser tools.

## Choosing a library

Work down the list and stop at the first that does the job. Licences and versions were read from npm and repositories on 26 December 2026.

| Need | Use | Licence |
|---|---|---|
| Hover, press, open, close | CSS | None needed |
| Reveal, pinned scene, page change | CSS scroll timelines, view transitions | None needed |
| Know which step is in view | `IntersectionObserver` | None needed |
| Springs, gestures, layout in React or JS | [Motion](https://github.com/motiondivision/motion) | MIT |
| Long timelines with many parts | [GSAP](https://github.com/greensock/GSAP) | Free of charge under [Webflow's own terms](https://gsap.com/community/standard-license/), not open source. Install from npm; do not copy the files into a public repository |
| A timeline tool with an open licence | [anime.js](https://github.com/juliangarnier/anime) | MIT |
| Smooth scroll synced with WebGL | [Lenis](https://github.com/darkroomengineering/lenis) | MIT. Skip it for content sites and tools |
| Playing a designer's animation file | [lottie-web](https://github.com/airbnb/lottie-web) | MIT |
| An object people must turn or configure | [Three.js](https://github.com/mrdoob/three.js) | MIT. Load it late |

## Common mistakes

| You see | Cause | Do |
|---|---|---|
| Every section fades up | Motion used as polish | Keep one, delete the rest |
| The interface feels slow, yet loads fast | Long durations, ease-in | Ease-out, under 300 ms |
| Blank gaps in a full-page screenshot | Hidden by default | Visible first |
| Cards lift on hover on a touch screen, or nothing says they are links | Hover carries the meaning | Make the link visible at rest |
| Object jumps when reversed | Keyframes on something interactive | Use a transition |
| Numbers count up from zero | Drama for a fixed fact | Print the number |
| "Subtle animations" in a spec | No decision was made | Write trigger, change, time, still version |

## Exercises

1. A toast appears at the bottom right 400 ms after saving, with ease-in over 700 ms, and leaves in 700 ms. Improve it.
2. A spring has stiffness 200 and damping 20. Does it overshoot?
3. A shop wants its delivery-costs page pinned and revealed step by step. What do you say?
4. Specify the motion for deleting a row, including the still version.

**Answers**

1. Show it at once. Enter in about 200 ms with ease-out, travelling a few pixels. Leave in about 120 ms. If the message matters, do not remove it on a timer.
2. The ratio is 20 / (2 × √200) = 20 / 28.3 = 0.71. Yes, by about 4%.
3. No. Visitors have a task and want one figure. Give them a table.
4. Trigger: delete confirmed. The row fades over 120 ms, then the rows below move up by `transform` over 200 ms with ease-out. Focus moves to the next row and a status message says what was deleted, with Undo. Reduced motion: the row fades and the others move at once.

## Checklist

- [ ] Every movement has a one-line job. At most one exists only for delight.
- [ ] Nothing interactive is slower than 300 ms without a reason.
- [ ] Exits are quicker than entrances.
- [ ] The page is complete with scripts off, and with reduced motion on.
- [ ] Input works while things move, and reversing does not jump.
- [ ] Automatic motion over five seconds has a visible pause button.
- [ ] Only transform and opacity run every frame.
- [ ] Scroll speed and direction are untouched.
- [ ] You watched it on a real phone.

## Sources

Opened as source files: [WCAG 2.2.2](https://github.com/w3c/wcag/blob/main/guidelines/sc/20/pause-stop-hide.html), [WCAG 2.3.3](https://github.com/w3c/wcag/blob/main/understanding/21/animation-from-interactions.html), [MDN on performance](https://github.com/mdn/content/blob/main/files/en-us/web/performance/guides/animation_performance_and_frame_rate/index.md), [MDN on reduced motion](https://github.com/mdn/content/blob/main/files/en-us/web/css/reference/at-rules/@media/prefers-reduced-motion/index.md), web-features 3.51.0, [Vercel's interface guidelines](https://github.com/vercel-labs/web-interface-guidelines).

Read only as search extracts: the NN/g, Pudding and arXiv pages, [Chrome's scrollytelling guide](https://developer.chrome.com/docs/modern-web-guidance/guides/ui-behaviors/scrollytelling) and the GSAP licence page. Open them before quoting. The durations, stagger limits and scene lengths are our conventions.
