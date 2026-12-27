# Movement: when to move, how long, when not to

Movement should answer a question the visitor has: what changed, where did it come from, how far is it. If it answers none, leave the thing still.

## When to move
- **Something changed place or state.** Show the path, so nobody has to find it again (a chosen picture travelling into its page).
- **The order or the distance is the point.** Parts coming off in order, a depth going down to scale.
- **The visitor is doing it.** Scroll, drag or press sets the position. It stops when they stop.

## When not to move
- To decorate a page that is being read. Fade-up on every section delays the words and says nothing.
- When the same person will see it many times an hour: menus in an app, table rows, form steps.
- When the visitor asked for less (`prefers-reduced-motion: reduce`).

## What never to move
- Text someone is reading.
- The scroll position: no snapping a page, no changing the speed of the wheel, no capturing touch to scroll something else.
- The thing under the pointer or holding focus, especially a button about to be pressed.
- Layout after it has appeared. Give pictures a width and height so nothing jumps.
- Anything that flashes more than three times a second (WCAG, three flashes).

## How long
The last column says where a number comes from. "Ours" means our own choice, judged by eye, not a finding.

| Movement | Time | From |
|---|---|---|
| Press, hover, focus | 100 to 200 ms | Ours. Inside Material's "short" steps, 50 to 200 ms |
| A panel or card coming in | 250 to 350 ms | Ours. Material's container transform uses 300 ms in, 250 ms out |
| A picture crossing to a new page | 500 ms, `cubic-bezier(.65,0,.25,1)` | Ours |
| Old page out, new page in | 160 ms, then 280 ms | Ours |
| Scroll-tied movement | No time: the scroll sets it. About one screen of scroll a chapter | Ours |
| Anything that starts by itself and runs longer than 5 seconds | Needs pause, stop or hide | WCAG, pause, stop, hide |

Longer travel and larger things want more time. Material says the same: "duration should increase as the area/traversal of an animation increases".

For a pinned chapter: spend most of its stretch moving, start the next soon after the last settles, and change the words when the part has settled, not while it travels.

## Reduced motion, and no support
Build the still page first. Movement is added on top.
- Pinned stories become ordinary columns, with no tall empty section left behind.
- Page changes happen at once. Put `@view-transition` inside `@media (prefers-reduced-motion: no-preference)`, and check `matchMedia` before `startViewTransition`.
- Screen readers get the whole list in order, whatever the scroll position.

## Browser support
Read on 27 December 2026 from MDN browser-compat-data (main branch). The files carry no date of their own. Check again before relying on it.

| Feature | Chrome, Edge | Firefox | Safari | If missing |
|---|---|---|---|---|
| `startViewTransition` (one page) | 111 | 144 | 18 | Swap the content at once |
| `@view-transition` (two pages) | 126 | 162 | 18.2 | Two ordinary pages |
| `pagereveal` event | 123 | 162 | 18.2 | Same: no picture travels |
| `animation-timeline` (CSS scroll-driven) | 115 | 159 | 26 | Read the scroll in one `requestAnimationFrame`, as these pieces do |
| `position: sticky` | 56, 16 | 32 | 13 | Cards in a plain column |
| `clip-path` with basic shapes on HTML | 23 | 54 | 7 | The print stays mounted |

`pageswap` and `svh` units were not checked. Where the pieces use `svh`, a `vh` line comes first. `file://` pages do not get page transitions: the two pages must come from the same origin.

## Sources
- https://github.com/mdn/browser-compat-data : `api/Document.json`, `api/PageRevealEvent.json`, `css/at-rules/view-transition.json`, `css/properties/animation-timeline.json`, `css/properties/position.json`, `css/properties/clip-path.json`
- https://github.com/w3c/wcag : `understanding/20/pause-stop-hide.html`, `understanding/20/three-flashes-or-below-threshold.html`, `understanding/21/animation-from-interactions.html`
- https://github.com/material-components/material-components-android : `docs/theming/Motion.md` (front matter dated 23 January 2023)
