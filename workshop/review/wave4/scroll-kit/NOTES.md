# scroll-kit, stage 2

Strips are eight frames at 1440x900, in reading order. Stills are at 390x844. All copy is sample copy.

| Piece | What changed since stage 1 |
|---|---|
| taken-apart | Camera goes to each part; close view of an engraved nib; words change when a part settles; Literata. |
| sounding-line | New, replaces the wooden rule. A lead sinks through water; depth, light and the bed answer. |
| reading-stack | Taller cards, picture above on phones, headings jump to their card. |
| opening-picture | Caption arrives by mid-opening; picture re-rendered at 2400 px and never drawn larger. |
| travelling-print | Two real pages with back button and kept scroll; small picture travels while the large one loads. |

travelling-print strip: 1 wall scrolled, 2 to 4 going, 5 large file held back (small one shown), 6 loaded,
7 coming back, 8 wall at the same scroll (439 px before and after).

## Checked
320, 390, 768, 1440: no page errors, outside requests, sideways scroll or clipped words; at most one frame
request pending, none at rest. Reduced motion: no sticky element, all words readable. Keyboard: card heading
jumps to its card; a print opens and comes back with Enter. Wrappers pass strict tsc with and without
allowJs. `npm test`: 596 pass, 2 fail (README numbers and generated showcase files, which the lead builds).

## Weak spots
- taken-apart: the converter's glass and its barrel thread look flatter than the lacquer and gold close up.
- sounding-line: open water between marks is plain; the chain hangs with no visible ends.
- travelling-print: the page transition was checked in Chromium only.
- Not tried on a real phone, in Firefox or in Safari, or with a screen reader.

## Dropped
- turning-leaf: the leaf did not thread the rings (lead agreed).
- travelling-rule: too close to the timeline another helper has.

## For the lead to run
`npm run build:showcase` and `npm run build:thumbs` for the five ids, category Scroll is new.
Browser support table and sources: design-pieces/references/movement.md.
