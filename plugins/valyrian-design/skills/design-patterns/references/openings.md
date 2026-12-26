# Openings

Working page: [`assets/openings.html`](../assets/openings.html)

An opening is chosen by the proof this visitor needs first, not by style. Ask: what can only this subject show, what will be doubted first, and does it survive as a still image in one column?

## Sixteen types

The list is our own grouping. We found no authoritative one, and no trustworthy test comparing which type converts better.

| Opening | Use when | Avoid when | Main failure |
|---|---|---|---|
| Working product | Its value is felt within seconds | It needs a login or an explanation | Heavy script; traps focus or scroll |
| Annotated real screenshot | A tool with a distinctive interface | The interface looks like any other | Unreadable on phones; crop, do not shrink |
| Typographic statement | There is a real point of view | The sentence would fit a competitor | A slogan set very large |
| Editorial front page | New content arrives often | There are three articles | Everything has the same weight |
| Full photograph | A place, food, a craft, a stay | Only stock pictures exist | Words over the busy part |
| Object on a plain ground | Something physical is sold | The product is a service | Fake gloss and floating shadows |
| Uneven split with overlap | Two ideas belong together | It is the default half and half | Falls apart into a dull stack |
| Live or computed data | A true number is the story | The number is vanity | Invented dashboards |
| Search or input first | People arrive knowing what they want | They do not know what to ask | Slow suggestions, empty results |
| Before and after, configurator | The change is visible | The change is subtle | No keyboard control |
| Person or letter | A studio, a founder, a personal site | Nobody will put their name to it | A stock face |
| Index of work | The work is strong and named | Fewer than four pieces | Previews that need hover on a phone |
| Sticky scene | One object deserves a sequence | The visitor came to do a task | Taking over the scroll |
| Generative canvas | The image comes from the brand's idea | It is only decoration | Battery drain; a generic gradient |
| Short video | Movement is the product | It fills a mood | No pause button; huge file before the poster |
| No opening | Docs, shops, returning visitors | Nobody knows the name yet | No sign of where you are |

Automatic carousels are missing on purpose. If something matters, show it.

## The four built examples

| Section | Idea to keep | Without scripts |
|---|---|---|
| `.framer`, working product | Controls change a drawing to scale and a price at once. On phones the picture stays in view while the controls scroll | Shows a finished default frame; the form can be sent for a quote |
| `.choir`, statement | One sentence whose size grows as its meaning does. Nothing else competes | Identical |
| `.atlas`, index of work | Titles are the interface. The large map follows hover and focus with `:has()` | Identical, there is no script |
| `.light`, live data | The headline is calculated from the date, and the chart is the year around it | A general sentence that is true every day |

They share no layout, type, colour or structure. That is the point: do not blend them, and do not reuse one because it is there.

## What to change

- Lift one `<section>`, its CSS block and its script. The `.demo` strips and the text in them are not part of any pattern.
- Replace the custom properties at the top of the block, then the drawing, then the proportions. If only the colours changed, it is still our demo.
- Demos use installed fonts, so they look different on each machine. Self-host the project's own faces and check the line breaks again, above all in the statement.
- Make the section's heading the page's `h1`. Here they are `h2` because four share a page.
- Framer: `WOODS` and the price line in `draw()` are the whole model.
- Lighthouse: set `LAT`, `LON` and redraw the year band, which is static SVG for 58.7° north. The formula is good to a minute or two and does not handle places where the sun never sets.

## Failure modes

- Centred headline, line of text, two buttons, glow. It means the first question was never answered.
- A first screen that says nothing until a script or a font arrives.
- `100vh` on phones, which hides the action behind browser bars. The demos use `svh` with a maximum height, so tall monitors are not filled with air.
- Text sized only in `vw`, which does not grow when people zoom. Mix in `rem`.
- Hover previews with no phone version. The index shows each map in its row instead.
- Live figures without a time or place. Say when and where they were worked out.

## Accessibility

- The statement is one heading. Spans change the size only, so it is read as one sentence.
- Each slider in the framer has a number field beside it, because dragging is not possible for everyone. Out-of-range numbers are corrected on leaving the field, not while typing.
- The framer's result is announced after a pause, not at every step of the slider.
- The lighthouse is worked out once per load. A ticking clock would be auto-updating content and need a pause or frequency control under [WCAG 2.2.2](https://github.com/w3c/wcag/blob/main/guidelines/sc/20/pause-stop-hide.html).
- Maps in the index are hidden from screen readers; the titles carry the meaning.

## Acceptance criteria

- [ ] Someone can say what this is, and for whom, from a screenshot of the first screen.
- [ ] The section would not work with a competitor's name on it.
- [ ] At 390 pixels, the subject and the way to act are visible without guessing.
- [ ] It is complete with scripts off and with motion reduced.
- [ ] It works at 200% zoom and at 320 pixels wide.
- [ ] There is one main action, and nothing louder than it except the idea itself.
- [ ] Every number, quote and name is real, or clearly marked as a placeholder.
