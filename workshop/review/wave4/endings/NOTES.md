# Endings

## Stage 2: seven pieces

`lost-signpost`, `returned-letter`, `wet-paint`, `tide-footer`, `hours-footer`, `order-rail`, `ink-colophon`, with `tests/endings.test.mjs`. Pictures: `stage2-<id>-1440.webp`, `-390.webp` and `-mid.webp` (no match, late, curve open, printing, copy refused, closed).

Checked in Chromium: 320, 390, 768, 1024 and 1440 with no sideways scroll; German-length words and 12 items at 320 with reduced motion; Tab reaches every control with a visible ring; wet paint read with JavaScript off. Contrast measured against the pixels behind each line of text: every visible line passes. The tide staff's 1 m label is under the water, so it reads as low and is meant to be hidden.

Not checked: a real phone, Safari, Firefox, a screen reader, the React wrappers against a TypeScript compiler.

For the lead: run `npm run build:showcase`, `build:registry` and `build:thumbs`, and change the README piece count (one test fails until then). `Footer` and `Empty state` are new categories and sort last.

## Weak spots
- lost-signpost: only the pages that match get a board, so a sample with two matches shows two. The far trees are very faint.
- returned-letter: the envelope paper is plainer than in stage 1, because it has to stretch.
- wet-paint: the dry ends are soft streaks, smoother than real bristle.
- tide-footer: the water is one still picture; it rises but does not ripple. The stones are still smooth close up.
- hours-footer: the walnut is generated, not scanned or path-traced.
- order-rail: the wall is bare between the ticket and the shelf.
- ink-colophon: tall on a phone.

## Dropped
- album and sheet (lead's choice at stage 1).
- A torn-out book page, a type forme and a shop window: too close to pieces we have.

## Stage 1
One still of each of nine ideas: `<name>-1440.webp` and `-390.webp`.

## Sources
`src/lib.py` and `src/scenes.py` (stage 1), `src/layers.py`, `src/walnut.py` and `src/export.py` (stage 2).
