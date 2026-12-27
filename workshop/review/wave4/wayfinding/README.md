# Wayfinding: five working pieces

`fold-menu`, `proof-search`, `time-rule`, `relief-map`, `stitch-contents`, in `design-pieces/assets/`.
Pictures here: desktop, phone and mid-action for each. `relief-map` is the second look at the map.

## Checked
- `tests/wayfinding.test.mjs`: 13 tests (search, dates and tag placement, reading progress, small helpers).
- In Chromium at 320, 390, 768, 1024 and 1440: no sideways scroll, no console errors, no outside requests,
  no frames at rest, one animation frame at most while used, `destroy()` leaves nothing behind.
- Menu: 7 panels with uneven lists, Tab order down then across, unfold 352 ms, Escape returns focus.
- `make-relief.py`: the sample island and a small contour file both render.

## Not checked
- No screen reader, real phone or touch device. No Safari or Firefox.
- The `.tsx` wrappers were not type-checked (React types are not installed here).

## Weak points
- Menu: the paper is two gradients and a grain tile measured off the first render, not a render at each size.
- Relief: the coast is a little ragged at full size; contour input gives faceted slopes unless the lines are detailed.
- Stitches are fine at desktop size and very small on a phone.
- Timeline on a phone cannot be dragged (the page must still scroll); it uses the buttons.
- The sample article is short, so the contents says "3 min".

## Dropped
- A separate phone menu (folded into the big menu).
- Stacked card layers for the map (read as moulded plastic).

## Waiting on the lead
`npm test` has two expected failures: the README piece count and the generated showcase files.
I was told not to edit either. `check:registry` passes.

`src/`: `bake.py` renders the sprites; `render.py`, `mock.html`, `shoot.cjs`, `finish.py` made the stage one looks.
