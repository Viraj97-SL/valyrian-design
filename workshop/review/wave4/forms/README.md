# Wave 4, forms: stage 1 stills

These are design mock-ups, not working pieces. Each has `-1440`, `-390` and `-states`.

| Piece | Object | Covers |
|---|---|---|
| stay-diary | linen diary on an oak desk | date range with prices, closed days, shortest stay |
| upload-folder | kraft folder | upload with progress, failure, retry |
| drawer-select | seed drawers | select and multiple select over native `<select>` |
| choice-sets | order card on flax | checkbox and radio in the 15 `button-set` materials |
| code-tiles | porcelain tiles in a walnut rail | sign in with an emailed code |
| card-counter | cotton card on slate | card number that stays in the page |

Dropped: two-ended range, half-star rating, address. The brief asks for six, and these three add least.

Source: `mock/`. Backplates: `python mock/scenes.py <dir> diary-d diary-m ...`, then `node mock/shoot.mjs <dir>`.

## Stage 2: the pieces are built

`built-*.webp` are screenshots of the working demos. `pages.mjs` writes each `index.html` from `html(sample)`, and `render.py` makes the materials.

Checks: `node --test tests/forms.test.mjs` (logic) and `node tests/browser/forms.mjs` (real form posts with and without JavaScript, keyboard, paste, time zones, touch, widths).

Not done here: README count and showcase files (they need `npm run build:showcase` and the README, outside these paths, so two tests in `npm test` fail until then). Nothing was tried with a real screen reader, a real phone or a password manager. `tests/browser/pieces.mjs` is for canvas pieces and does not apply.

The card test numbers come from the Braintree Node SDK's test values (3.41.1). The event shape follows `@stripe/stripe-js` 10.5.1 types. The provider's web docs could not be opened from here.
