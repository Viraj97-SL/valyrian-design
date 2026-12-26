# Colour

## Find it before you pick it

Take the accent from something the subject owns: a material, a uniform, a tool, a place, a chemical, a printed form. Then the colour has a reason, and the reason helps with every later choice.

## Proportion

60:30:10 is a useful first sketch: a dominant colour, a supporting one, a small accent. It is a decorating convention, and we found no study that tests it. Use it to check that one thing leads, then trust your eye. A page that is 95% one colour, or 80% photograph, can be right.

A better test: at arm's length, is the main action the most colourful thing on the screen? If several things compete, the accent is being overspent.

## Build order

1. **Ground.** Decide whether it is truly white, truly black or tinted, and why. A tint should relate to the subject, not default to cream.
2. **Text.** One strong, one muted. Check the muted one, as it usually fails contrast first.
3. **Accent and `on-accent`.** One is usually enough.
4. **Status colours** if the product needs them, distinct from the accent.
5. **Chart colours**, separate from interface colours.

Work in OKLCH where you can, since equal lightness steps look more even than in HSL. Equal lightness does not guarantee contrast, so still measure it. Store hex in `DESIGN.md`, so the checker can read it.

Name tokens by role: `surface`, `text`, `text-muted`, `line`, `accent`. A name like `blue-500` cannot survive a theme change.

## Contrast

- 4.5:1 for text, 3:1 for large text and for the parts of controls and charts people need to see.
- Text over a photograph is measured against its worst patch, not its average.
- APCA can help with tuning, but WCAG 2.2 ratios decide pass or fail.

## Dark theme

Make it only if the use calls for it, or the user asks. It is a second design, not an inversion: raised surfaces get lighter, accents usually lose some saturation, and pure white text on pure black can glare. If you offer both themes, let people switch.
