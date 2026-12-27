# ai-kit A, stage 1: designed stills

## Stage 2: working pieces
`checked-sources`, `run-timeline`, `approval-gate`, `memory-drawer` in `design-pieces/assets/`. Input shapes are in each `piece.json` under `data`.
Pictures here: each at 1440 (`-desktop`), 390 (`-phone`) and in use (`-mid`).

**Joining them on one page:** each is `mount(element, data)`, returns `update`, and dispatches `<id>:<name>` events (bubbling) from that element. Each draws in a shadow root and takes a `stage` colour, so they do not restyle each other or the page.

**Checks:** `node --test tests/ai-kit-a.test.mjs`, and `node tests/browser/ai-kit-a.mjs` (needs a browser).

**Left for the lead:** `npm run build:showcase` and `build:registry`, the piece count in README (two tests fail until then).

**Not done or weak**
- PDF sources are not read. Text must be extracted first.
- A "close" passage is found by words, so a language written without spaces gets only exact or absent.
- How much a retry lengthened a run is inferred from timing; a trace does not record what waited for what.
- Built-in words are English; only `checked-sources` takes `labels`.
- Not tried with a screen reader, a real phone, Safari or Firefox. The React wrappers are type-checked, not run in a React app.

`mock/` holds the stage 1 pages and `sprites.py`, which renders the brass parts (then `clean.py`).
