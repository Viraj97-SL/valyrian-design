# Scrollytelling

One graphic stays in place while short pieces of text scroll past and change it. Working page: `assets/scrollytelling.html`, which explains the birthday problem in five steps.

## When to use

Each step must change what the reader understands, and the steps must share one picture. Good fits: how a number is built up, how a machine works, how a place changed.

Test it on paper. Write one sentence per step saying what the reader now knows. If two sentences could swap places, it is a list, not a story.

## When not to

- The reader came to do something: prices, docs, checkout, account pages.
- There is one point to make. One good still does that faster.
- The graphic only decorates. Fading pictures behind text is not a story.

Do not promise that it teaches better. The studies we found reports of are mixed: engagement tends to rise, understanding often does not ([Méndez and Such](https://arxiv.org/abs/2603.04367), read as a search extract).

## How it works

There are two layouts and one source of content.

1. **Stacked, the base.** Each `<li class="step">` holds its own still graphic and its words. Phones, print and pages without JavaScript get this.
2. **Live, the extra.** With a script and a window at least 60rem wide and 34rem tall, the stills leave the screen, one `.stage` sticks beside the text, and `data-step` on it selects the state. CSS does the drawing.

An `IntersectionObserver` with a margin of `-50% 0px -50% 0px` watches a line across the middle of the screen. Only one step can touch it, so states do not flicker, and scrolling back up works with no extra code.

The graphic keeps its objects. The 23 people in the ring are the same 23 dots that rise into the curve. That movement carries the meaning, so do not swap it for a crossfade.

Labels are HTML, placed in per cent over the SVG. They stay at reading size when the drawing shrinks. The stage copies them from the stills, so each label is written once.

## What to change

| Part | Where |
|---|---|
| Colours, type, movement time, distance per step | Custom properties at the top |
| Words and still graphics | Each `.step` in the HTML |
| States of the live graphic | `place()` and `hot` in the script, plus the `[data-step]` rules |
| Side of the graphic, column ratio | `.live` grid |

Move the composition too. A full-height split suits a square graphic. A map or timeline may want the full width, with text in clear space beside the marks.

Write three to seven steps. Give each a heading that states its point, then no more than about 50 words.

In React, Vue or Svelte, keep the active step as one state value set by the observer. Render the stills on the server. In any stack, load data and set up the drawing once, then only change state.

## Failure modes

- **The graphic will not stick.** An ancestor has `overflow: hidden`, `auto` or `scroll`. Use `overflow: clip` if you must cut something off.
- **It jumps on phones.** `100vh` changes with the browser bars. Use `svh`, and stack on phones anyway.
- **Fast scrolling shows a half-finished state.** Every state must set every property it needs, not add to the last one.
- **The text and picture disagree.** Text changes at mid-screen, so centre the words within each step.
- **The page feels stuck.** Steps are too tall or too many. Shorten `--step-height` or cut a step.
- **Scroll speed is altered.** Never do this. NN/g's testing links it to disorientation and loss of control ([Scrolljacking 101](https://www.nngroup.com/articles/scrolljacking-101/), read as a search extract).

## Accessibility

- Text is in reading order in the HTML and makes sense with the graphic removed.
- Each still has a text description. In the live layout the stills are hidden from sight but not from screen readers, and the stage itself is `aria-hidden`.
- With `prefers-reduced-motion: reduce` the same states switch at once, with no travel.
- A skip link passes the story and leads to the numbers.
- Nothing takes focus or traps it. Page Down, find in page and zoom keep working. At 200% zoom most laptops fall back to the stacked layout.
- Colour is not the only signal: the highlighted dots and lines are also labelled.

## Library choice

Start with none. The demo's script is short and has no dependencies.

| Need | Use | Licence |
|---|---|---|
| Step events in older codebases | [Scrollama](https://github.com/russellsamora/scrollama), last released in 2022 | MIT |
| Movement tied exactly to scroll distance | CSS scroll-driven animation, tested with `@supports` including `animation-range` | None |
| Many parts, pinned and interruptible | [GSAP](https://github.com/greensock/GSAP) from npm, never copied into a repository | Free, Webflow's own terms |
| Springs and layout in React | [Motion](https://github.com/motiondivision/motion) | MIT |

[Lenis](https://github.com/darkroomengineering/lenis) (MIT) smooths scrolling. This pattern does not need it.

## Acceptance criteria

- [ ] Each step has a sentence saying what the reader learns, and none can be removed.
- [ ] At 390px every step shows its own still above its words, with no sideways scroll at 320px.
- [ ] With scripts off, all steps and stills are visible.
- [ ] With reduced motion, every state appears and nothing travels.
- [ ] Scrolling up, jumping to the end and reloading mid-page all show the right state.
- [ ] Read with a screen reader, the story is complete once and not repeated.
- [ ] Labels are at least 16px in every layout and reach 4.5:1.
- [ ] The palette, type and layout come from this project, not from the demo.

More: The Pudding on [sticky graphics](https://pudding.cool/process/scrollytelling-sticky/) and [phones](https://pudding.cool/process/responsive-scrollytelling/), both read as search extracts.
