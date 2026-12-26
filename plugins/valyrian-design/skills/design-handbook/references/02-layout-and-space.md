# Layout and space

## In short

- Space shows relationships. Inside a group < between groups < between sections. Make each step at least 1.5 to 2 times the last.
- Use a short spacing scale. A good start in px: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128, 192.
- Pick the grid after you know the content. Four columns on phones and twelve on wide screens is a useful default, not a law.
- Use few alignment lines, and use them strongly. Two or three left edges per screen are enough.
- Unequal columns such as 7:5 or 8:4 look more deliberate than 6:6, if the larger side holds the more important thing.
- Break the grid once per page, for the most important element.
- Use bento only when the items differ in importance and people may read them in any order.
- Page layout reacts to the viewport. Components react to their container (`@container`).
- Write a real phone composition. No sideways scrolling at 320px (WCAG 1.4.10, standard).
- HTML order must make sense without CSS. Never use `order` or grid placement to repair meaning.

## 1. The problem

Here is a home page outline for the Pennock Seed Library, the made-up example from chapter 1.

```text
|      headline      |   80px padding
|--------------------|
|  card  card  card  |   80px padding
|--------------------|
|  text   |  image   |   80px padding
|--------------------|
|  image  |  text    |   80px padding
|--------------------|
|      sign up       |   80px padding
```

Each block is tidy. But the page has no shape. The gaps are equal, so nothing belongs to anything. The columns are equal, so nothing leads. Every section has the same height, so scrolling feels like walking down a corridor with identical doors.

*Layout* is the arrangement of things in space. It has two jobs: to show what belongs together, and to control pace. This page does neither.

## 2. Space is information

Chapter 1 explained *proximity*: we read close things as related. So every gap on your page makes a claim. Compare:

```text
 A                         B
 Sowing guide              Sowing guide
 (24px)                    (8px)
 When to start             When to start
 (24px)                    (4px)
 Wait until the soil...    Wait until the soil...
 (24px)                    (32px)
 How deep                  How deep
 (24px)                    (4px)
 Five centimetres...       Five centimetres...
```

A uses "consistent" spacing and says nothing. B needs no lines, boxes or numbers to be understood.

**The nesting rule.** Go from the inside out, and let each layer be clearly larger.

| Relationship | Example | Typical px |
|---|---|---|
| Same thing | Label and value, icon and word | 4 to 8 |
| Same group | Items in one list | 8 to 16 |
| Neighbouring groups | Two form sections | 24 to 48 |
| Different topics | Page sections | 64 to 192 |

The rule also applies to boxes. If a card has 16px of padding and its items are 24px apart, the content seems to push out through the walls. **Padding should be at least as large as the gaps inside.**

### A spacing scale

A *spacing scale* is a short list of allowed distances. It does not make design better by magic. We found no evidence that steps of 8px beat steps of 6px. Its value is that it stops you from choosing between 22, 23 and 25, and makes unrelated parts of a site feel related.

Notice how the steps grow. At small sizes you need fine control, because 4px and 8px look different. At large sizes 100px and 104px look the same.

```css
:root {
  --s1: .25rem;  --s2: .5rem;  --s3: .75rem;  --s4: 1rem;
  --s5: 1.5rem;  --s6: 2rem;   --s7: 3rem;    --s8: 4rem;
  --s9: 6rem;    --s10: 8rem;  --s11: 12rem;

  /* Name the jobs, so components do not choose raw numbers */
  --gap-tight: var(--s2);
  --gap-group: var(--s5);
  --gap-section: clamp(4rem, 2rem + 8vw, 10rem);
  --margin: clamp(1rem, 4vw, 4rem);
}
```

`rem` units grow when a person sets larger text in their browser, so the space keeps its proportion to the words.

### Put space on the parent

Let the container own the gaps with `gap`. A component that carries its own outside margin fights with every place you put it. For flowing text, where gaps depend on what comes next, one rule does most of the work:

```css
.prose > * { margin-block: 0; }
.prose > * + * { margin-block-start: 1em; }
/* Far from the text above, close to the text it introduces */
.prose > * + :is(h2, h3) { margin-block-start: 2.5em; }
.prose > :is(h2, h3) + * { margin-block-start: .5em; }
```

The `em` unit follows each element's own font size, so a large heading gets a larger gap above it.

## 3. Empty space and density

*White space* means any area without content, whatever its colour. It isolates, and isolation gives importance. In advertising research it is reported to carry a learned meaning of prestige. That does not make empty space good everywhere.

*Density* is how much useful information sits in a given area. Choose it by how often people do the task.

| Situation | Density | Row height | Section space |
|---|---|---|---|
| Used all day by experts, such as the returns desk | High | 32 to 40px | 16 to 32px |
| Used weekly, such as an account page | Medium | 44 to 56px | 32 to 64px |
| Visited once, such as a campaign | Low | Free | 96 to 192px |

Two mistakes mirror each other. A dashboard spread out like a perfume advert makes staff scroll for each answer. A home page packed like a dashboard gives newcomers no way in.

If a page feels cramped, do not add space everywhere. Add it *between* groups and take a little away *inside* them. The total may stay the same.

If a page feels empty, ask whether the space isolates something worth isolating. Space around a full-size seed is confidence. Space around a vague slogan is a gap.

## 4. Grids

A *grid* is a set of invisible lines that things align to. *Columns* are the tracks, *gutters* are the gaps between them, and *margins* are the space at the page edges.

Twelve columns are popular because twelve divides by 2, 3, 4 and 6. The number is not special. A page of text needs one column. An index of 900 seeds might need sixteen.

**Let content choose the grid.** Take the hardest real item, such as the longest variety name or the widest table, and work out from it.

### Few lines, used strongly

Draw a line down the left edge of every element in this header.

```text
 Weak: 5 edges                Strong: 2 edges
 |  Seeds                     |Seeds
 |     Borrow a packet        |Borrow a packet
 |   Up to six varieties      |Up to six varieties
 |        [ Choose ]          |[ Choose ]
 |    Open Sat 10 to 1        |          |Open Sat 10 to 1
```

Strong pages often look simple because many elements share few lines.

**Optical alignment.** Mathematical alignment can look wrong. Large letters carry a little empty space on their left side, so a 120px headline seems indented beside 17px text. Pull it back by about .03 to .06em with a negative margin, and judge by eye. Round and pointed shapes need to extend slightly past a line to look level with square ones. A play triangle in a circle must move a little to the right.

### Balance without symmetry

Symmetry is calm and formal. It also gives every side equal weight, so it cannot say what matters. *Asymmetry* means unequal parts that still feel stable.

Think of a see-saw. A heavy object near the middle balances a light one far out. Visual weight comes from size, darkness, strong colour, detail and isolation.

```text
+---------------------------------------+
|                                       |
|  Borrow a packet.          +--------+ |
|  Bring back                | dark   | |
|  a harvest.                | list   | |
|                            |        | |
|  short text                |        | |
|  [action]                  +--------+ |
+---------------------------------------+
   7 parts, large and light    5 parts, small and dark
```

Choose the ratio by content. 7:5 says "two partners, one leads". 9:3 says "main thing and note". 6:6 is right for a true comparison, such as before and after. The golden ratio has no special status here. Research on web pages is reported not to support it.

## 5. Recipes

All of these were run in Chromium at widths from 320px to 1600px. Subgrid and container queries work in current Chrome, Firefox and Safari.

### Recipe 1: a page with three widths

Text wants a narrow column. Pictures often want more. A few moments want the whole screen. Name the lines once, and any child can choose its width.

```html
<article class="page">
  <h1>Saving runner bean seed</h1>
  <p>Leave a few pods on the vine until they turn brown and rattle.</p>
  <figure class="wide">A wide picture</figure>
  <p>Shell them indoors and dry the seeds on paper for two weeks.</p>
  <figure class="full">A full-width picture</figure>
  <p>Label the packet with the variety and the year.</p>
</article>
<style>
  .page {
    --margin: clamp(1rem, 4vw, 4rem);
    display: grid;
    grid-template-columns:
      [full-start] minmax(var(--margin), 1fr)
      [wide-start] minmax(0, 14rem)
      [text-start] min(100% - 2 * var(--margin), 36rem) [text-end]
      minmax(0, 14rem) [wide-end]
      minmax(var(--margin), 1fr) [full-end];
  }
  .page > * { grid-column: text; }
  .page > .wide { grid-column: wide; }
  .page > .full { grid-column: full; }
  .page figure { margin: 2rem 0; padding: 4rem 1rem; background: #e7daf0; }
</style>
```

Why `min(...)` for the text column? If it were `minmax(0, 36rem)`, the browser would share the width equally between the three flexible tracks on a phone. The text would shrink to a third of the screen. With `min()`, text takes the full width first, and the side tracks close to zero.

### Recipe 2: an unequal pair that knows its limits

```css
.lead { display: grid; gap: var(--gap-section) clamp(1.5rem, 5vw, 5rem); }
@media (min-width: 56rem) {
  .lead { grid-template-columns: minmax(0, 7fr) minmax(0, 5fr); align-items: end; }
}
```

`minmax(0, 7fr)` matters. A plain `7fr` cannot get narrower than its longest word or widest image, which is a common cause of sideways scrolling. `align-items: end` sets both columns on a shared base line, which looks calmer when one side is much taller.

### Recipe 3: cards whose parts line up

Cards in a row often have titles of different lengths, so the facts below them start at different heights. *Subgrid* lets the inside of each card use the rows of the parent.

```html
<ul class="shelf">
  <li><h3>Painted Lady</h3><p>Runner bean with red and white flowers.</p><p class="fact">Sow in May</p></li>
  <li><h3>Champion of England, an old tall garden pea</h3><p>Sweet.</p><p class="fact">Sow in March</p></li>
  <li><h3>Harbinger</h3><p>An early tomato that ripens well on a windowsill after picking.</p><p class="fact">Sow in February</p></li>
</ul>
<style>
  .shelf { list-style: none; margin: 0; padding: 0; display: grid; gap: 0 2rem;
           grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr)); }
  .shelf li { display: grid; grid-row: span 3; grid-template-rows: subgrid;
              row-gap: .5rem; border-top: 2px solid; padding: .75rem 0 3rem; }
  .shelf h3, .shelf p { margin: 0; }
  .shelf .fact { font-weight: 700; }
</style>
```

`grid-row: span 3` must match the number of parts in the card. The space between rows of cards is padding on the card, and the parent's row gap is 0. If the parent had a large row gap, the browser would keep that much room between the title and the text too. `min(100%, 15rem)` stops a 15rem minimum from overflowing a very narrow screen.

### Recipe 4: a component that reads its own space

A media query asks how wide the *screen* is. But the same packet card may sit in a wide main column or in a narrow sidebar. A *container query* asks how wide the *parent* is.

```html
<div class="slot">
  <article class="packet-card">
    <div class="seed" aria-hidden="true"></div>
    <div><h3>Painted Lady</h3><p>Climbs to 2.5 m. Red and white flowers from July.</p></div>
  </article>
</div>
<style>
  .slot { container: slot / inline-size; }
  .packet-card { display: grid; gap: 1rem; }
  .packet-card h3 { font-size: clamp(1.25rem, 1rem + 3cqi, 2.5rem); line-height: 1.05; margin: 0 0 .5rem; }
  .packet-card p { margin: 0; }
  .seed { aspect-ratio: 3 / 2; border-radius: 60% 40% 55% 45%; background: #ab7cc7; }
  @container slot (min-width: 30rem) {
    .packet-card { grid-template-columns: 2fr 3fr; align-items: center; gap: 2rem; }
  }
</style>
```

`cqi` is one per cent of the container's width. Two traps:

- An element cannot style itself from its own container query. The query looks at an *ancestor*. That is why the extra `.slot` exists.
- `container-type: inline-size` means the content no longer decides the element's width. Inside a shrinking flex row it can collapse to nothing. Give the slot a width through its parent.

### Recipe 5: overlap without fragile numbers

Overlap creates depth and joins two things. Place both in the same grid instead of using negative margins or absolute positions. The rows still grow if the text gets longer.

```html
<section class="overlap">
  <div class="picture"></div>
  <h2>Every seed in this drawer was grown within ten miles</h2>
</section>
<style>
  .overlap { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); }
  .picture { grid-area: 1 / 1 / 3 / -1; min-height: 16rem; background: #184b31; }
  .overlap h2 { grid-area: 2 / 1 / 4 / 11; align-self: end; margin: 6rem 0 0;
                background: #f2e9f8; padding: 1.25rem 1.5rem 0 0;
                font-size: clamp(1.75rem, 1rem + 3.5vw, 4rem); line-height: 1; }
  @media (min-width: 56rem) {
    .picture { grid-column: 4 / -1; min-height: 28rem; }
    .overlap h2 { grid-column: 1 / 8; }
  }
</style>
```

The text sits on its own solid background, so its contrast never depends on the picture.

## 6. Bento done well

A *bento* layout is a board of boxes with different sizes, named after the Japanese lunch box. It became popular because it shows many features at once and looks rich. It fails when it is a decoration for features nobody ranked.

Use it if all three are true:

1. There are four to eight items.
2. They differ in importance or in natural shape: a list, a number, a picture.
3. People may read them in any order.

If the items form a sequence, use a sequence. If they are equal, use a list or a table.

**Method.** Start with content, not boxes.

| Item | Real content | Weight | Natural shape |
|---|---|---|---|
| Sow this week | List of four varieties | 5 | Tall |
| Soil temperature | One number and a sentence | 3 | Square |
| Next open day | Date, place, one action | 3 | Wide |
| Seeds returned | Small chart | 2 | Wide |
| Ask a grower | One sentence and a link | 1 | Small |

Now draw. The heaviest item goes first and takes the most area. Avoid a plan where all cells are the same size, because that is a card grid. Avoid a jagged edge, because it looks unfinished.

```html
<div class="board-slot">
<div class="board">
  <section class="sow"><h2>Sow this week</h2><p>Runner bean, beetroot, leaf beet, squash</p></section>
  <section class="soil"><h2>Soil today</h2><p class="big">12.5 °C</p></section>
  <section class="open"><h2>Open Saturday</h2><p>Ten until one, in the drill hall</p></section>
  <section class="back"><h2>Seeds returned</h2><p>Chart goes here</p></section>
  <section class="ask"><h2>Ask a grower</h2><p>Bring a leaf or a photo</p></section>
</div>
</div>
<style>
  .board-slot { container-type: inline-size; }
  .board { display: grid; gap: .75rem; }
  .board section { padding: clamp(1rem, 3cqi, 2rem); background: #e7daf0; color: #2b152f; min-width: 0; }
  .board h2 { font-size: 1.125rem; margin: 0; }
  .board p { margin: .5rem 0 0; }
  .board .sow { background: #184b31; color: #e4f8e7; }
  .board .sow p { font-size: clamp(1.5rem, 1rem + 2.5cqi, 2.75rem); line-height: 1.1; }
  .board .big { font-size: clamp(2.5rem, 1.5rem + 5cqi, 4.5rem); line-height: 1; font-weight: 700; }
  @container (min-width: 38rem) {
    .board { grid-template-columns: repeat(2, minmax(0, 1fr));
             grid-template-areas: "sow sow" "soil open" "back back" "ask ask"; }
  }
  @container (min-width: 60rem) {
    .board { grid-template-columns: 5fr 3fr 4fr; grid-template-rows: auto auto auto;
             grid-template-areas: "sow soil open" "sow back back" "sow ask ask"; }
  }
  @container (min-width: 38rem) {
    .sow { grid-area: sow; } .soil { grid-area: soil; } .open { grid-area: open; }
    .back { grid-area: back; } .ask { grid-area: ask; }
  }
</style>
```

Details that separate a good bento from a common one:

- **The boxes do not all look alike.** Here one is dark and holds large type. The rest are quiet.
- **Content fills the box in its own way.** A list, a number and a chart each need a different inside.
- **The gap is small and even** (8 to 16px), so the board reads as one object.
- **Corners fit.** If a box has a radius of 20px and 8px of padding, an inner image looks right at about 12px (outer minus padding).
- **The HTML order is the order of importance**, so the phone version is already correct.
- **Real content is tested.** Put in the longest name, and an empty state.

## 7. Rhythm and breaking the grid

*Rhythm* is the pattern of loud and quiet, tight and open, as you scroll. Music needs a beat and also changes to it.

Write the page as a line of energy before you design sections:

```text
 energy
  5 |  X                              X
  4 |  X              X               X
  3 |  X              X               X
  2 |  X    X         X               X    X
  1 |  X    X    X    X    X     X    X    X
     opening how  list photo text  faq  act  foot
```

Then make the line visible. Vary at least two of these between neighbouring sections: height, number of columns, alignment, ground colour, scale of type. Put a quiet section after a loud one. Avoid the picture-left, picture-right zigzag repeated four times. It is a pattern without a beat.

**Breaking the grid** means placing one element outside the lines you set up: running off the edge, overlapping two sections, or at a scale that ignores the columns. It works through surprise, so:

- You need a clear grid first. If nothing is aligned, nothing can be out of line.
- Break it once per page. Use it for the most important thing.
- Break it by a lot. 20px outside the line looks like a bug. 200px looks like a choice.
- Text and controls must stay fully readable and reachable. Cut pictures, not words.

## 8. Responsive composition

"It stacks on mobile" is a description of what CSS does, not a design. A phone is a tall, narrow poster, held close, used with a thumb. For each section, answer four questions:

1. What comes first?
2. What is cut or removed?
3. What becomes *larger* in relation to the screen?
4. What changes form?

| Section | Wide | Phone |
|---|---|---|
| Opening | Headline left, sowing list right | Headline fills the width. Only the first two varieties, then a link |
| Catalogue | Table with six columns | List: name large, sowing month under it, the rest behind a tap |
| Photo | Landscape, full width | Different crop: tall, showing one hand and one pod |
| Facts | Four in a row | Two by two if short, or one sentence |

Set breakpoints where *your* content breaks, not at the sizes of known phones. Drag the window slowly from 320px to 1600px. Stop when a line gets too long, a word splits or a gap looks silly. That is where a breakpoint goes. Many layouts need fewer than you expect, because `auto-fit`, `minmax()` and `clamp()` handle the space between.

On very wide screens decide what grows. Usually the outer margins, pictures and headline can grow, and text columns must not.

Use `svh` units for full-height openings. With `100vh`, mobile browser bars may cover the bottom of the section, often where the button is.

### Order and access

CSS grid can put any item anywhere. The keyboard and screen readers still follow the HTML. If the picture shows A, B, C and the Tab key goes A, C, B, people get lost. WCAG requires a meaningful reading order (1.3.2) and focus order (2.4.3). Write the HTML in the order you would read it aloud, then place it.

## 9. Common mistakes

| Mistake | How to spot it | Fix |
|---|---|---|
| Uniform gaps | All gaps in dev tools are 24px | Apply the nesting rule |
| Sideways scroll on phones | `document.documentElement.scrollWidth > innerWidth` is true | Look for fixed widths, long words and plain `1fr` tracks |
| Nested cards | A box in a box in a box | Keep the outer box and use space inside |
| Text as wide as the screen | More than about 75 characters per line | Limit the text, not the section |
| Orphan card | Four cards in a row of three | Change the count, the span or the layout |
| Everything is a bento | Boxes hold one icon and one sentence | Write a list |
| Height set in px | Text spills out at 200% zoom | Use `min-height` or no height |

## Exercises

**1.** A card has 12px padding, 16px between title and text, and 16px between cards. What will look wrong? Give new values from the scale.

**2.** You must show opening hours, a map, a phone number and directions. Someone asks for a bento. Is it right?

**3.** Recipe 1 uses `min(100% - 2 * var(--margin), 36rem)`. At a screen of 390px with `--margin` at 16px, how wide is the text column? And the side columns?

**4.** A desktop page has a filter panel on the left and results on the right. Write the phone composition.

**5.** Your page has five sections of about 700px each. Suggest a rhythm without adding content.

### Answers

**1.** The inside gap (16) is larger than the padding (12) and equal to the gap between cards. So the text seems loose and the cards seem to be one sheet. Try 24px padding, 8px between title and text, and 32px between cards.

**2.** No. All four answer one question: how do I get there and when. They belong in one group. Give the hours and address as text, with the map beside them.

**3.** 390 - 32 = 358px for the text. The outer tracks take 16px each. The 14rem side tracks get nothing, so "wide" equals "text" on a phone.

**4.** One possible answer: results first. Above them, a single row with the number of results and a "Filter" button, which stays at the top while scrolling. The button opens a full-height panel with an action that shows the count, such as "Show 14 varieties". Active filters appear as removable labels above the results.

**5.** For example: opening at full height; second section short and tight, about 250px; third full width with a dark ground; fourth narrow text only; fifth large type with one action. The same content now has two loud moments and two rests.

## Checklist

- [ ] Gaps grow from inside to outside, by 1.5 to 2 times or more.
- [ ] All distances come from the scale.
- [ ] Padding is at least as large as inner gaps.
- [ ] No more than three strong left edges per screen.
- [ ] Unequal content has unequal space.
- [ ] Neighbouring sections differ in at least two ways.
- [ ] The grid is broken once or not at all.
- [ ] Each section has a written phone composition.
- [ ] No sideways scroll at 320px. Nothing clipped at 200% zoom.
- [ ] Tab order follows visual order.
- [ ] Tested with the longest real content and with none.

## Sources

Opened, directly or during the project's research: [Carbon spacing](https://github.com/carbon-design-system/carbon-website/blob/main/src/pages/elements/spacing/overview.mdx) and [Carbon grid](https://github.com/carbon-design-system/carbon-website/blob/main/src/pages/elements/2x-grid/overview.mdx) (platform guidance); [GOV.UK layout](https://github.com/alphagov/govuk-design-system/blob/main/src/styles/layout/index.md) (platform guidance); [Apple HIG, layout](https://developer.apple.com/design/human-interface-guidelines/layout) (platform guidance); [WCAG 1.4.10 reflow](https://github.com/w3c/wcag/blob/main/guidelines/sc/21/reflow.html) (standard); [MDN browser data for subgrid](https://github.com/mdn/browser-compat-data/blob/main/css/properties/grid-template-columns.json) and [container queries](https://github.com/mdn/browser-compat-data/blob/main/css/properties/container-type.json).

Reported, not opened in full: [Pracejus, Olsen and O'Guinn 2006 on white space](https://ideas.repec.org/a/oup/jconrs/v33y2006i1p82-90.html) (research on print advertising); [Tractinsky and others 2013 on the golden ratio](https://aisel.aisnet.org/amcis2013/HumanComputerInteraction/GeneralPresentations/12) (research); [Palmer 1992 on common region](https://doi.org/10.1016/0010-0285(92)90014-s) (research).

Pixel values, column ratios, bento rules and the energy line are craft convention.
