# Whole sites

## `engineer-portfolio`

**The workbench: an engineer's portfolio** (Personal portfolio, AI and machine learning engineering). Each project is an instrument on a workbench in morning light, and one of them works: you move the gate on a sorting tray and the errors are counted again from the beads.

Use it for: An individual engineer or scientist who wants to be judged on how they reason about systems, not on a list of tools.

Sections: hero bench; bench index; sorting tray with live threshold; case study: classifier; case study: evaluation; case study: retrieval; cost counter; experience; writing; contact; print CV.

To make it yours:

- All words, jobs, writing, the sample tiles and the mistake reasons are in content.js. Edit only that file for a new person.
- Three places repeat the name or email outside content.js, for people without scripts and for search engines: the <title>, the meta description and the <noscript> block in index.html.
- Sample data: each row is [score from 0 to 1, 1 if truly positive]. The beads, counts, lists and cheapest gate all follow. A groove holds 12 beads; more are packed closer together.
- Change sorter.positive, sorter.title, sorter.intro, the reasons and the tally labels in index.html to suit another classifier.
- Keep the project ids sorter, scales and cards, which tie each case study to its picture. The counter caption is in index.html.
- After changing samples, render the hero again so its beads match: python scene.py --shot hero, then --shot hero_tall, then --pack. ENGRAVE can point to a TTF for the engraved numbers.
- The words on the brake card, drawer label and counter are set in scene.py.
- Remove every 'sample' label only when the content is real and yours to publish.
