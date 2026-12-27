# Flagship sites: the bar

`design-templates` has 31 flat pages. They teach structure but look like drawings. You are making its new front row: a complete site that a paying client would accept, built around pictures that look photographed.

## What it is
- One complete page in `plugins/valyrian-design/skills/design-templates/assets/sites/<id>/`: `index.html`, `images/`, `fonts/`, `scene.py` (the Blender source), `site.json`.
- `site.json`: {"id","title","industry","idea","use","sections":[...],"adapt":[what to change for another client],"prompt": a 300 to 500 word prompt that would brief an AI to build a site of this quality for another business in the trade}.
- Under 1.2 MB in total. Pictures are WebP with `width`, `height`, `alt`, and a smaller phone version through `srcset` or `<picture>`.

## How to work
1. **Idea first, one sentence.** Something only this subject has, which the whole page is organised by. Not "elegant and minimal".
2. **Look development in Blender.** 5 to 8 different pictures: a hero, one macro where the material fills the frame, one in use or in place, one from above, one with a dramatic crop. Real lighting: big softbox, strip, window, falloff, contact shadow, bevels, roughness variation, imperfections, shallow depth of field. AgX, denoise. At least five look-and-fix rounds on the hero before you write HTML. If a stranger would say "3D render" at a glance, the light is wrong. Choose subjects you can model convincingly: hard objects, glass, stone, cloth folds, liquids, ceramics, architecture. No people, hands, faces or animals.
3. **Layout like a good magazine or a good product site.** Pictures are large and bleed. Type has real contrast in size. Neighbouring sections differ in layout and rhythm. Never a row of three equal cards, eyebrow labels over each heading, pill badges, gradient text, glass panels, fake testimonials, or a centred hero with two buttons.
4. **One thing the visitor can do** that is real and useful for this business, such as configure, compare, book or calculate, with all its states working in plain JavaScript. The picture answers it: pre-rendered variants that switch well beat a live 3D canvas that stutters.
5. **Motion with a reason:** one scroll moment (sticky picture sequence, a light change, a crop that opens) and quiet details. Nothing hidden if scripts or animation fail.
6. Navigation, a real footer, and the details a real visitor needs (hours, price, delivery, contact), clearly marked as sample.
7. Look at the full page at 1440 and 390 at each fifth of the scroll. List the three weakest things. Fix them. Do that three times.

# Second batch (additions)

Six sites are accepted: open `showcase/sites/*.webp`, then visit `restaurant-table`, `hardware-launch` and `independent-watchmaker` in a browser at 1440 and 390 before you start. They are the level. The brief for each new site is in `workshop/research/sites-2.md` (numbered list at the end). The market figures in that file are mostly unverified: do not repeat them in public text.

- **The owner asked for more kinds of features**: marquees, buttons, bento grids, calls to action, charts, graphs, different fonts, themes and palettes. Your site must show the ones named in its brief at their best, as parts of a real page and never as a parade.
  - Marquee: made of something real (tape, belt, printed strip, light sign), with a pause button, still under reduced motion, readable at rest, no gap in the loop.
  - Bento grid: cells differ in size because their content differs in importance. At least two cells hold a picture or a live instrument. No row of icon, title, two lines.
  - Buttons: one material idea for the site, with rest, hover, press, focus, busy, done and disabled states that suit it.
  - Call to action: says what happens next, and answers the last doubt (price, time, cancelling) beside the button.
  - Charts: Apache ECharts 6 when a library is worth its weight, imported by part, bundled locally with its licence and notice, SVG renderer; or hand-made SVG. Own palette, direct labels, a sentence that states the finding, a table or text equivalent, keyboard reading of values. Invented data must be internally consistent and labelled as sample.
- Limit: 3.3 MB for the folder. First view under 700 KB on a phone.
- Fonts only from the library. Already used by the six sites, so choose others: check their `fonts/` folders. Never Inter, Space Grotesk, Geist, Playfair, Instrument Serif, Fraunces, Cormorant or Poppins.
- Test every combination of the interactive part, not a few. Prices and boxes must not jump. Nothing wraps 3 + 1. Header must fit 320.
- Signs of AI-made pages to avoid: an italic or coloured word in a headline, small capitals labels over headings, pill badges, equal cards in a row, cream with an old-style serif, purple to blue, glow, invented testimonials and round statistics.
- **Two stages. Wait for the lead after the first.** (1) Look: hero still, two more finished pictures and a rough full page at 1440 and 390, pushed to `workshop/review/wave3/<site>/`, then message the lead with the commit id. (2) Finish after the answer, then report with `node plugins/valyrian-design/skills/design-review/scripts/capture.mjs` results.
