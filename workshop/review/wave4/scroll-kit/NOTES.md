# scroll-kit, stage 1: six ideas, rough builds

Strips are eight frames at 1440x900, in reading order. Stills are at 390x844. All copy is sample copy.

| Piece | Movement | Plain fallback |
|---|---|---|
| taken-apart | A pinned pen comes apart in four chapters. Own Blender renders. | Reduced motion: one still view, chapters as a list. |
| travelling-rule | A boxwood rule slides under a brass cursor. Dates to scale. Own renders. | Reduced motion: an ordered list. |
| reading-stack | Cards stack with CSS sticky, headings stay readable. | Without sticky or on short screens: a plain column. |
| opening-picture | A mounted print opens to full width. | Reduced motion: the print at rest. |
| travelling-print | A chosen picture travels into its page (View Transitions). | No support: the page just changes. |
| turning-leaf | A card lifts over two brass rings (View Transitions). | No support: the page just changes. |

Suggested drop, to get to five: turning-leaf. The leaf does not thread the rings and reads as a tilted card.

## Weak spots seen
- Cursor: its own shadow muddies the window, and the frame cuts through year labels.
- Rule: tone patches repeat along the wood.
- Pen: the hold between chapters is long, and the chapter words change slightly before the parts settle.
- Sample pictures come from our own sites library.

## Not yet done
piece.json, .tsx, still.webp, tests, movement.md, cross-document page change, checks at 320 and 768,
reduced motion, keyboard, contrast. `npm test` has 5 failures on this branch because the six folders
are unfinished (585 of 585 pass without them).

## Browser support
From MDN browser-compat-data (main branch), read 27 December 2026. The files carry no date of their own.
caniuse and MDN pages could not be reached from this machine.

| Feature | Chrome, Edge | Firefox | Safari |
|---|---|---|---|
| startViewTransition (same document) | 111 | 144 | 18 |
| @view-transition (cross document) | 126 | 162 | 18.2 |
| animation-timeline (not used yet) | 115 | 159 | 26 |
| position: sticky | 56, 16 | 32 | 13 |

Sources: https://raw.githubusercontent.com/mdn/browser-compat-data/main/ then api/Document.json,
css/at-rules/view-transition.json, css/properties/animation-timeline.json, css/properties/position.json.
