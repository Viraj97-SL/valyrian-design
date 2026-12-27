# Wave 4: what we still lack

Read `README.md` first, then this page's general part, then your own section. `PARTS.md`, `SITES.md` and `FILMS.md` still hold for their kind of work.

Where we stand: 8 films, 12 whole sites, 96 pieces, 21 charts, live at https://viraj97-sl.github.io/valyrian-design/. Look at the live site before you design anything.

## Research, 27 December 2026
From search summaries, not opened pages, so do not quote it in public text.
- AI chat libraries cover messages, tool calls and approvals. Two things have no good answer anywhere we looked: **citations** a reader can check, and a **timeline of an agent's run**.
- The heroes praised in 2026 give the visitor something to do. The usual advice still holds: if the headline does not work as plain text, no picture will save it.
- 2026 gallery tutorials share depth, speed that answers the scroll, and a picture that opens into its own page.
- Skills for email design and for slide decks are among the most installed design skills. We have neither.
- `workshop/research/parts.md`, section 2, lists what is overused and what nobody does well. Start from the last column.

## Lessons from wave 3. The lead sent work back for these
1. **Pictures that fade into the page at their edges look smudged.** Fill the stage, or give the picture a clean edge.
2. **Plastic.** Silk, paper and wood need high roughness and a broad sheen, not small white highlights. Compare with a photograph in your mind, not with your last render.
3. **Bare lights mirrored** in water, glass or floors as white balls. Use light linking for the mirror, and leave the rest of the scene alone.
4. **Jumps.** Run `examples/cinema/ink-silk/steps.py` on any picture sequence, and also look at the joins by eye: it missed a change of light on a deck.
5. **States on top of each other:** a chosen button must stay readable while the pointer is on it. Test hover + chosen, focus + chosen, disabled + hover.
6. **The largest number.** Set every price, date and count to its longest value at 320, 1024 and 1440.
7. **Late fonts.** Look at the page again two seconds after loading: a wide display face made a phone headline run off the edge.
8. **Broken words.** `hyphenate-limit-chars: 14 6 6`, and `hyphens: manual` in headings.
9. Besley has a faulty bold tabular zero. Do not use `tabular-nums` with it.
10. Ask what the visitor does if they ignore the clever part. The page must still work.
11. If a commit or push waits for an approval, say so in your message to the lead at once.

## How to hand in
- Branch `wave4/<name>`, pictures in `workshop/review/wave4/<name>/`. Two stages: **look first, then wait for the lead**. For films three stages, as in `FILMS.md`.
- Message the lead (`send_message` to `@parent`) in under 100 words: commit, what to look at first, what is weak.
- Keep a list of what you dropped and why.

---

# Pieces
All in `plugins/valyrian-design/skills/design-pieces/assets/<id>/`, format as the existing ones (`piece.json`, `index.html`, `<id>.js` with `mount()`, `<id>.tsx`, `still.webp` 1200x900). New categories are welcome where named. Ideas below are starting points: a better one wins. Check that yours is not a cousin of a piece we have.

## ai-kit: parts for AI products
Category **AI**. The owner is an AI engineer; this set matters most. Real interfaces first, material second: calm, dense, fast, readable for hours, with one physical idea that explains something. No sparkles, orbs, gradients, or a robot's name.
1. **Sources you can check**: an answer whose claims are pinned to passages; choose a claim and the passage is shown in its document, with "not found in the sources" as an honest state.
2. **A run, step by step**: an agent's timeline to scale in time and cost, with parallel branches, a failed step that was tried again, and a scrubber to replay it.
3. **Approve before it acts**: a gate that shows exactly what will change, with allow once, always for this, refuse with a reason, and expiry.
4. **Message box**: files, stop, edit and send again, length and cost before sending, keyboard first.
5. **Streaming answer** that does not jump, with markdown, code, tables, maths, stop and carry on, and a screen reader that is not flooded.
6. **Two answers side by side** for judging, blind, with the reason recorded.
7. **What it remembers**: a memory drawer a person can read, correct and empty.
Each takes plain data (document the shape in `piece.json`) and works with any provider. Recorded sample data, labelled. Build at least five.

## heroes: first screens where you can do something
Category **Hero**. Full width, 100svh or less, headline as live text. Each has a task in the first screen. Ideas: a tray of paint chips that repaints the room behind the headline; a tasting flight where choosing a glass changes the notes; a ferry window whose view follows your departure time; a workbench where you pick up a tool and its service opens; a loaf cut to the number of people. Five, each for a different trade and light, two of them bright and quiet, one mostly type.

## galleries: ways to show pictures
Category **Gallery**. Prints on a light table with a loupe; a drawer of slides held up to the window; a contact sheet marked with grease pencil; a book of cloth samples you leaf through; before and after with a real shutter or a wiped window. Works with 3 and with 40 pictures, any shape, captions, keyboard, swipe, and a full view that opens from the picture and returns to it. Five. Use renders from our own library as sample pictures.

## forms: inputs people really need
Category **Input**. A date range (a diary, a hotel key rack: with prices, closed days and shortest stay), file upload with progress, failure and retry, a select and a multiple select that also work as native ones on phones, a two-ended range, a rating with half steps, sign in with a code by email, an address, a card number that never leaves the page (say so), checkbox and radio sets in the 15 materials of `button-set`. Reuse `button-set/core.js` for materials. Every one: label, help, error, disabled, read-only, form value, works with a password manager where it should. Six.

## endings: footers, lost pages and empty rooms
Categories **Footer**, **Empty state**. Three footers with a reason to exist (opening hours that are true now, the tide table, a colophon), two 404 pages that help (guess the page that was meant, search, a way back), three empty states that teach the first step, one maintenance page. All real HTML content first.

## wayfinding: big menus, search and maps
Category **Navigation**, **Map**. A menu for a site with 60 pages, a full-screen phone menu, a command search that finds typing mistakes, a timeline drawn to scale, a map of places with no outside tiles (own drawn relief, list beside it), a table of contents that shows how far you have read. Five.

## scroll-kit: movement between and within pages
Category **Scroll**. Page changes with the View Transitions API and a plain fallback (a shared picture that travels, a page that turns), a pinned story in chapters, cards that stack and can be read, a number line you travel along, a picture that opens to full width. No library. Everything works without the effect. Five, and one short page in `design-pieces/references/movement.md`: when to move, how long, when not.

# New skills
Folder `plugins/valyrian-design/skills/<name>/` with `SKILL.md` (front matter as the others, version 0.9.0), references, scripts, assets and tests in `tests/`.

## design-email
Emails that look as good as the sites and survive real mail programs. Eight finished templates for our invented businesses: order confirmed, booking with a calendar file, sign-in code, receipt, newsletter, invitation, delivery delayed, password changed. Table layout, 600 px, inlined styles, dark mode, pictures off, plain-text version, bulletproof buttons, under 100 KB. A script that builds from one source, a script that checks (size, alt text, contrast, unsupported CSS, missing text version, links). Gather what mail programs support from sources you open, with dates. Say plainly that nothing was opened in real Outlook, Gmail or Apple Mail.

## design-decks
Slide decks as one HTML file that also prints to PDF. Three finished decks with different ideas (a project case study for an engineer, a pitch, a data report using our charts), 12 slides each, plus a set of 20 slide layouts. Presenter view with notes and clock, keyboard, touch, print style, 16:9 and 4:3, readable from the back of a room. A guide: one idea a slide, how to show a chart, how to end. A script that checks text size, overflow, contrast and words per slide, and one that writes the PDF.

# Sites, batch 3
In `design-templates/assets/sites/<id>/`, as in `SITES.md`. Fonts, palette and light different from the twelve we have. Research the trade first: what does its visitor come to do?

## site-night-train
A sleeper train line. Idea: the night itself is the page: the route runs from dusk to dawn, and choosing a berth changes what you see from the window. Bookable cabins on a real carriage plan, prices, what is included, delays shown honestly.

## site-museum
A small science or craft museum with one exhibition. Idea: one object, turned, opened and read at three depths (a glance, a minute, ten minutes). Timed tickets, access information that is truly useful, a floor plan, what is on by date.

## site-clinic
A dental or physiotherapy practice. Idea: take the fear out: every step, price and minute of a visit is shown before booking. Bright, quiet, no stock-photo smiles, no medical claims. Find the right appointment by answering plain questions, with a clear line to urgent help.

## site-course
An online course that teaches how neural networks learn, from zero. Idea: the lesson is the hero: a small network that the visitor trains in the page, with weights and brass dials. A lesson page as well as the front page: theory first, then the experiment, then a question. The maths must be right and tested.

# Films
As in `FILMS.md`. Read all eight films first, look like none of them.

## film-paper-plane
A folded page with writing on it is thrown from a window and becomes an aeroplane above the clouds at sunrise. The crease becomes the wing's edge. Page: plan a trip, compare days by price and hours in the air.

## film-honey
A white blossom, a drop of nectar, wax cells building in light, honey falling from a spoon into a jar on a kitchen table. No insects close up. Page: choose a honey by taste, see what flowers were in season, order jars.

## film-circuit
A grain of sand becomes a crystal, a wafer, a circuit, and the circuit's lines become the streets of a city at night, seen from the air. For technology companies. Page: a small estimator of what a model costs to run, with every step of the sum shown.
