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
