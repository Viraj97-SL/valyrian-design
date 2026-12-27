# Heroes, stage 2: five working first screens

For each hero there is a desktop picture, a phone picture and a strip of its states.
Open the pieces with `npm start`, at `plugins/valyrian-design/skills/design-pieces/assets/hero-*/`.

## Checked with `src/states.mjs` and `src/check.mjs`
- 1440x900, 390x844 and 320x568: no sideways scroll. Joiner and cider also at 768x1024 and 1024x768.
- Keyboard reaches the choice and the arrow keys change it. Nothing moves under reduced motion.
- `destroy()` then `mount()` into an empty box leaves nothing behind.
- Paint: contrast measured against the rendered wall for all six colours, lowest 4.79 to 1 or better for Fig and Clay.
- Without script every hero shows its first state.

## Not checked
- Real phones, Safari, Firefox, a screen reader.
- Frame rate on a real graphics card. Rendering here is in software.

## Weak spots
- The cider drinks show the far base of the glass as a dark ellipse, and the slide forward is small.
- The pictures of the joiner's work are plain renders, plainer than the bench. A client would use photographs.
- Tablet shapes were looked at for two heroes only.
- With no script the removals selects are as wide as their longest option outside Chromium.

## For whoever merges
`npm test` fails in two places until the generated files are rebuilt: the piece count in README
(now 101) and the showcase files. Neither is inside the paths this branch may touch.
