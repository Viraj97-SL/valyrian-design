# Font pairings

## In short

- 40 systems made from the 57 shared families. See each as a finished piece: [1 to 14, a mixed set](../assets/font-pairings.html), [15 to 27, products, code and long reading](../assets/font-pairings-2.html), and [28 to 40, luxury, play, posters and three scripts](../assets/font-pairings-3.html).
- Use the [choose by job](#choose-by-job) table to find three candidates, then the [family table](#every-family) to check weights and figures.
- Give each face one job and write it down. If you cannot, remove the face.
- Two faces should differ clearly or be the same family. Two similar sans-serifs look like a mistake.
- Set your real headline and one real paragraph before you decide. Compare at least four options.
- Body text: 16 to 20px, line height 1.45 to 1.6, tracking 0. Headlines: line height 0.85 to 1.05, tracking -0.01 to -0.06em, tighter as the size grows.
- Load only what you use, from [fonts/fonts.css](../fonts/fonts.css), and ship the matching `-OFL.txt` file.
- The files hold a Latin subset, except Noto Sans Sinhala and Noto Sans Tamil. For any other script, choose a family that supports it.

## The problem

Take a recipe page set in one ordinary font at 16px with bold headings. Everything is readable. But the title, the quantities and the method all sound the same, so a cook with wet hands cannot find "40 g butter" at a glance.

Now give the title and the quantities to a heavy, slightly odd grotesque, and the method to a calm serif. The page has two voices: one that calls out and one that explains. The reader does not notice the fonts. They notice that they can find things.

That is what a pairing is for. It separates jobs. If two jobs do not need separating, one family is better.

## Words you need

- **Typeface or family**: a design, such as Archivo. **Font file**: the file that holds it.
- **Serif**: small feet at the ends of strokes. **Sans**: no feet. **Slab**: thick, square feet.
- **Weight**: how heavy the strokes are, from 100 to 900.
- **Width** (`font-stretch`): how wide the letters are. 100% is normal.
- **Variable font**: one file with a whole range of weights, and sometimes widths.
- **Optical size**: a design that changes with size. Small text gets sturdier strokes and looser spacing, and large text gets finer ones. With `font-optical-sizing: auto` the browser does it.
- **x-height**: the height of a lower-case x. Two fonts at 16px can look like different sizes because their x-heights differ.
- **Tabular figures**: digits of equal width, so columns line up.
- **Tracking** (`letter-spacing`): space added between all letters. **Line height**: distance between lines.

## Why some pairs work

There is no proven formula. We found no research that supports pairing rules or a magic size ratio. These are craft conventions that are easy to test by eye:

1. **Contrast of role.** One face speaks rarely and loudly, the other often and quietly. Gloock says the title, Hanken Grotesk says forty facts.
2. **One clear difference, one quiet link.** Young Serif and Red Hat Display differ in kind, but both have wide, round letters. Cormorant and Ysabeau differ in feet, but share old proportions.
3. **Matched size on the page, not in the code.** Cormorant at 24px looks about as big as Ysabeau at 18px. Adjust until the lower-case letters agree.
4. **Similar darkness in text.** If a bold word in one face makes a hole or a blot beside the other, change its weight by 50 and look again.

A single family with width or optical size axes can do the same. The Archivo label uses three widths and needs no second face.

## Worked example: fixing a weak pairing

**Before.** Headings: Figtree 700 at 28px. Text: Onest 400 at 16px. Both are friendly sans-serifs, so the change of font looks accidental. The heading is less than twice the text size.

**After, option A.** Remove Onest. Figtree 800 at 56px with tracking -0.03em, and Figtree 450 at 17px. One voice, clear order, one file fewer.

**After, option B.** Keep Figtree for text and give the headings a real job in Besley 800. Now there is a shopkeeper and an assistant.

Both are better than before. Choose by the words: A for an app, B for a shop.

## Copy and use

```css
/* Copy the two @font-face rules you need from fonts/fonts.css, then: */
h1 { font-family: "Gloock", "Bodoni 72", Didot, serif; font-weight: 400;
     font-size: clamp(3rem, 1.5rem + 6.4vw, 7.5rem); line-height: 1; letter-spacing: -0.02em; }
body { font-family: "Hanken Grotesk", "Helvetica Neue", Arial, sans-serif; font-size: 1.0625rem; }
```

The largest size in each `clamp()` is no more than 2.5 times the smallest. Bigger ratios can stop text from doubling when a reader zooms to 200%.

## Choose by job

| Job | Systems 1 to 14 | Systems 15 to 40 |
|---|---|---|
| Product interface | Schibsted Grotesk, Archivo | [Manrope](#manrope-alone), [Plus Jakarta Sans](#plus-jakarta-sans-alone), [Wix Madefor Display with Karla](#wix-madefor-display-with-karla), [Rethink Sans](#rethink-sans-alone), [DM Sans](#dm-sans-alone-using-its-optical-sizes) |
| Code or technical | Familjen Grotesk with JetBrains Mono | [Geist with Geist Mono](#geist-with-geist-mono), [Host Grotesk with DM Mono](#host-grotesk-with-dm-mono), [Space Grotesk with Space Mono](#space-grotesk-with-space-mono) |
| Long reading | Newsreader, Sofia Sans Condensed with Literata | [EB Garamond](#eb-garamond-alone-with-its-italic-and-small-capitals), [Crimson Pro with Work Sans](#crimson-pro-with-work-sans), [Fraunces](#fraunces-alone-using-softness), [Commissioner](#commissioner-alone-using-its-flare) |
| Draft or personal note | None | [Caveat with Chivo](#caveat-with-chivo) |
| Luxury | Cormorant Garamond with Ysabeau, Gloock with Hanken Grotesk | [Bodoni Moda with Epilogue](#bodoni-moda-with-epilogue), [Instrument Serif with Urbanist](#instrument-serif-with-urbanist), [Outfit](#outfit-alone-very-light), [Ysabeau](#ysabeau-alone-thin-to-heavy) |
| Playful | Unbounded with Onest, Young Serif with Red Hat Display | [Gabarito](#gabarito-alone), [Rubik](#rubik-alone), [Funnel Display with Onest](#funnel-display-with-onest) |
| Poster | Anybody, Big Shoulders with Figtree, Syne with Instrument Sans | [League Gothic with Epilogue](#league-gothic-with-epilogue), [Bebas Neue with DM Sans](#bebas-neue-with-dm-sans), [Antonio](#antonio-alone-thin-against-heavy) |
| Sinhala, Tamil and English | None | [Noto Sans Sinhala and Noto Sans Tamil with Sora](#noto-sans-sinhala-and-noto-sans-tamil-with-sora), [Noto Sans Sinhala and Noto Sans Tamil](#noto-sans-sinhala-and-noto-sans-tamil-condensed-with-oswald), [Noto Sans Sinhala and Noto Sans Tamil with Work Sans](#noto-sans-sinhala-and-noto-sans-tamil-with-work-sans) |

## Systems 1 to 14: a mixed set

### Gloock with Hanken Grotesk

For: concert programmes, exhibitions, small hotels, long invitations.

- **Gloock.** Titles only. It has one weight and very thin joins, so it needs size: 40px at least.
- **Hanken Grotesk.** Everything with facts in it: names, times, seat numbers, buttons.

```css
.display {
  font-family: "Gloock", "Bodoni 72", Didot, serif;
  font-weight: 400;
  font-size: clamp(3rem, 1.5rem + 6.4vw, 7.5rem);
  line-height: 1;
  letter-spacing: -0.02em;
}
.text {
  font-family: "Hanken Grotesk", "Helvetica Neue", Arial, sans-serif;
  font-weight: 420;
  font-size: 1.0625rem;
  line-height: 1.5;
}
```

- **Not when.** Text under 40px, or a product with many small headings. Gloock has only one weight.
- **Make it yours.** Break the title by hand where a voice would breathe. Keep tracking near zero below 60px.
- **Watch for.** The g hangs low. Leave the line height at 1 if a tall letter sits under it.

### Big Shoulders with Figtree

For: transport, sport, events, anything read from across a room.

- **Big Shoulders.** Times, places and orders. It is tall and narrow, so a long name still fits on one line at a huge size.
- **Figtree.** Conditions and small print. Its round shapes stop the page from shouting everywhere.

```css
.display {
  font-family: "Big Shoulders", Impact, "Arial Narrow", sans-serif;
  font-weight: 850;
  font-size: clamp(5.25rem, 2.5rem + 11vw, 13rem);
  line-height: 0.8;
  letter-spacing: 0;
}
.text {
  font-family: "Figtree", "Segoe UI", Arial, sans-serif;
  font-weight: 450;
  font-size: 1.0625rem;
  line-height: 1.5;
}
```

- **Not when.** Headlines longer than about six words. Tall narrow letters in long lines become a fence.
- **Make it yours.** Set the most useful fact, a time or a gate, in the same size as the name.
- **Watch for.** Digits are not equal width in every weight, so test a changing clock.

### Cormorant Garamond with Ysabeau

For: tea, wine, perfume, poetry, ceremonies with few words.

- **Cormorant Garamond.** Names and tasting notes. Its small x-height makes it look a size smaller, so set it a quarter larger than usual. The italic is the better voice.
- **Ysabeau.** Weights, water temperature, times. A sans with the same old-style proportions, so the two agree without matching.

```css
.display {
  font-family: "Cormorant Garamond", Garamond, "Times New Roman", serif;
  font-weight: 500;
  font-style: italic;
  font-size: clamp(3.5rem, 2rem + 6vw, 8rem);
  line-height: 0.86;
  letter-spacing: -0.03em;
}
.text {
  font-family: "Ysabeau", Optima, Candara, sans-serif;
  font-weight: 500;
  font-size: 1.125rem;
  line-height: 1.45;
}
```

- **Not when.** Small text and low-quality screens. The thin strokes break up below 20px.
- **Make it yours.** Use the roman for names and the italic for description, or the other way round, but choose once.
- **Watch for.** Ysabeau uses old-style figures by default. Set `font-variant-numeric: lining-nums` for measurements.

### Archivo alone, using its width

For: logistics, packaging, tools, signs, dense business screens.

- **Archivo expanded.** The instruction. Width 125 and heavy weight make a word fill the label without growing taller.
- **Archivo condensed.** Codes, addresses and tables. Width 62 to 75 saves about a third of the line.
- **Archivo normal.** Sentences. One family means one set of letter shapes, so the label reads as one voice.

```css
.display {
  font-family: "Archivo", "Arial Narrow", Arial, sans-serif;
  font-weight: 850;
  font-stretch: 125%;
  font-size: clamp(3rem, 1.2rem + 7.6vw, 7.5rem);
  line-height: 0.84;
  letter-spacing: -0.035em;
}
.text {
  font-family: "Archivo", "Arial Narrow", Arial, sans-serif;
  font-weight: 450;
  font-stretch: 100%;
  font-size: 1rem;
  line-height: 1.45;
  /* tables: font-stretch: 68% */
}
```

- **Not when.** A brand that needs warmth or a hand-made feel.
- **Make it yours.** Let the width follow the job: 125 for the instruction, 100 for sentences, 68 for tables.
- **Watch for.** Do not go condensed for paragraphs. It saves space and costs reading comfort.

### Newsreader alone, using its optical sizes

For: essays, criticism, newsletters, documentation with long pages.

- **Newsreader at 72 optical size.** The title. Thin strokes get thinner and the letters close up.
- **Newsreader at 14 to 18.** The essay. Sturdier strokes and wider letters hold up in long paragraphs. Browsers choose the optical size for you while font-optical-sizing is auto.
- **Newsreader italic.** Asides, captions and titles of works.

```css
.display {
  font-family: "Newsreader", Georgia, serif;
  font-weight: 380;
  font-size: clamp(3.25rem, 1.6rem + 6.6vw, 8rem);
  line-height: 0.88;
  letter-spacing: -0.045em;
  font-optical-sizing: auto;
}
.text {
  font-family: "Newsreader", Georgia, serif;
  font-weight: 400;
  font-size: 1.1875rem;
  line-height: 1.55;
}
```

- **Not when.** Interfaces with many small controls. It is a text face first.
- **Make it yours.** Change the size contrast before you change the font. A huge light title above 19px text already looks edited.
- **Watch for.** Leave `font-optical-sizing: auto` on. Turning it off gives display letters at text size.

### Bricolage Grotesque with Source Serif 4

For: food, crafts, local news, instructions with a personality.

- **Bricolage Grotesque.** Titles, quantities and step numbers. Its odd joints show at large sizes and calm down at small ones, because it also has an optical size axis.
- **Source Serif 4.** Method and story. Even colour and proper fractions.

```css
.display {
  font-family: "Bricolage Grotesque", "Trebuchet MS", sans-serif;
  font-weight: 800;
  font-stretch: 88%;
  font-size: clamp(3.5rem, 1.7rem + 7.6vw, 8.75rem);
  line-height: 0.88;
  letter-spacing: -0.02em;
}
.text {
  font-family: "Source Serif 4", Georgia, serif;
  font-weight: 400;
  font-size: 1.125rem;
  line-height: 1.5;
  font-variant-numeric: lining-nums;
}
```

- **Not when.** Formal or legal content.
- **Make it yours.** Use the widths: 75 for a long title, 100 for quantities.
- **Watch for.** Tracking tighter than -0.02em makes r and n join into m. "Burnt" becomes "Bumt".

### Unbounded with Onest

For: children, sport, games, bright consumer products.

- **Unbounded.** One short phrase. It is about half as wide again as a normal sans, so plan for two or three words a line.
- **Onest.** All other words. Plain, open and friendly at 16px, with matching round corners.

```css
.display {
  font-family: "Unbounded", "Arial Black", sans-serif;
  font-weight: 800;
  font-size: clamp(2.5rem, 1.1rem + 6vw, 6.25rem);
  line-height: 0.98;
  letter-spacing: -0.05em;
}
.text {
  font-family: "Onest", "Segoe UI", Arial, sans-serif;
  font-weight: 450;
  font-size: 1.125rem;
  line-height: 1.5;
}
```

- **Not when.** More than about four words, or narrow columns. The letters are very wide.
- **Make it yours.** Put the achievement in Unbounded and the sentence around it in Onest, so the title is part of the sentence.
- **Watch for.** At 320px a ten-letter word can overflow. Test your longest word.

### Sofia Sans Condensed with Literata

For: guides, timetables, catalogues, reference books.

- **Sofia Sans Condensed.** Headwords, figures and tables. Narrow letters with open shapes, so 15px still reads.
- **Literata.** Descriptions. Made for screens and long reading, with old-style figures available through `oldstyle-nums`, which sit quietly in a sentence.

```css
.display {
  font-family: "Sofia Sans Condensed", "Arial Narrow", Arial, sans-serif;
  font-weight: 850;
  font-size: clamp(4rem, 2rem + 8.4vw, 10rem);
  line-height: 0.82;
  letter-spacing: -0.015em;
}
.text {
  font-family: "Literata", Georgia, serif;
  font-weight: 400;
  font-size: 1.0625rem;
  line-height: 1.55;
  /* tables: Sofia Sans Condensed 500, tabular-nums */
}
```

- **Not when.** Slow, spacious pages with few words.
- **Make it yours.** Set headwords in the condensed face and let descriptions in Literata sit on the same baseline.
- **Watch for.** Use `tabular-nums` in tables, and proportional figures in sentences.

### Syne with Instrument Sans

For: galleries, architecture, studios, album pages.

- **Syne ExtraBold.** The title. At 800 the letters spread sideways and become shapes. At 400 it is a different, quiet face, so do not use the middle weights here.
- **Instrument Sans.** Dates, address, materials. Neutral enough to leave the title alone.

```css
.display {
  font-family: "Syne", "Arial Black", sans-serif;
  font-weight: 800;
  font-size: clamp(2.6rem, 1.1rem + 7.4vw, 6.5rem);
  line-height: 0.86;
  letter-spacing: -0.06em;
}
.text {
  font-family: "Instrument Sans", "Helvetica Neue", Arial, sans-serif;
  font-weight: 450;
  font-size: 1rem;
  line-height: 1.45;
}
```

- **Not when.** Body text, or titles over three words.
- **Make it yours.** Overlap the title with the picture. At this weight it survives most backgrounds, but measure the worst patch.
- **Watch for.** Tracking of -0.06em is for huge sizes. Use -0.02em at 32px.

### Besley with Figtree

For: shops, menus, price lists, makers with a counter.

- **Besley.** Shop names, goods and prices. A sturdy slab with ball ends that stays legible in colour and on poor paper.
- **Figtree.** Terms, directions and buttons.

```css
.display {
  font-family: "Besley", Rockwell, "Century Schoolbook", serif;
  font-weight: 800;
  font-size: clamp(2.75rem, 1.4rem + 5.4vw, 6.75rem);
  line-height: 0.94;
  letter-spacing: -0.035em;
}
.text {
  font-family: "Figtree", "Segoe UI", Arial, sans-serif;
  font-weight: 500;
  font-size: 1.0625rem;
  line-height: 1.5;
  /* prices: Besley 600. Leave tabular-nums off:
     this file draws those zeros too light */
}
```

- **Not when.** Cold, technical or very modern subjects.
- **Make it yours.** Use the leader dots only where the eye must travel from a name to a price.
- **Watch for.** The tabular zeros in this subset are drawn lighter than the other digits. Use the default figures and align right.

### Anybody alone, one width per line

For: festivals, records, sports days, posters.

- **Anybody, width 50 to 150.** Each name gets the width that makes it fill the line at the same height. Order comes from position, not from size.
- **Anybody, width 90, weight 450.** The practical line at the bottom. Keep it short: the face is lively, and more than two sentences tire the reader.

```css
.display {
  font-family: "Anybody", "Arial Black", sans-serif;
  font-weight: 900;
  font-stretch: 100%; /* 50% to 150%, set per line */
  font-size: 13.4cqw; /* the parent needs container-type: inline-size */;
  line-height: 0.86;
  letter-spacing: -0.02em;
}
.text {
  font-family: "Anybody", "Arial Black", sans-serif;
  font-weight: 450;
  font-stretch: 90%;
  font-size: 1.0625rem;
  line-height: 1.5;
}
```

- **Not when.** Anything longer than a poster.
- **Make it yours.** Find each width by measuring: change `font-stretch` until the line is as wide as its box.
- **Watch for.** A line fitted for one string breaks when the text changes. Fit it by script if the names come from data.

### Young Serif with Red Hat Display

For: gardens, bakeries, soap, small food brands.

- **Young Serif.** The product name. One heavy weight with soft corners, so it prints well small and looks warm large.
- **Red Hat Display.** Sowing months, instructions, weight. Its wide round letters echo the serif without copying it.

```css
.display {
  font-family: "Young Serif", Georgia, serif;
  font-weight: 400;
  font-size: clamp(3rem, 1.8rem + 5vw, 6.5rem);
  line-height: 0.92;
  letter-spacing: -0.035em;
}
.text {
  font-family: "Red Hat Display", "Segoe UI", sans-serif;
  font-weight: 550;
  font-size: 1.0625rem;
  line-height: 1.5;
}
```

- **Not when.** Corporate or technical pages.
- **Make it yours.** Use one drawing at the scale of the title. The pair is plain on its own.
- **Watch for.** Young Serif has one weight. Never ask for bold, because the browser will fake it.

### Familjen Grotesk with JetBrains Mono

For: developer guides, repair manuals, command references.

- **Familjen Grotesk.** Headings and explanation. A grotesque with small quirks, so the page has a voice before any code appears.
- **JetBrains Mono.** Only what you type or what the machine prints. If a word is not code, it does not get this face.

```css
.display {
  font-family: "Familjen Grotesk", "Helvetica Neue", Arial, sans-serif;
  font-weight: 700;
  font-size: clamp(2.5rem, 1.6rem + 4vw, 5.5rem);
  line-height: 0.96;
  letter-spacing: -0.035em;
}
.text {
  font-family: "Familjen Grotesk", "Helvetica Neue", Arial, sans-serif;
  font-weight: 400;
  font-size: 1.0625rem;
  line-height: 1.55;
  /* code: "JetBrains Mono" 450, 0.9375rem / 1.7 */
}
```

- **Not when.** Marketing pages with no code. Monospace used as decoration is a cliché.
- **Make it yours.** Give code its own ground, so the change of face also marks a change of voice.
- **Watch for.** Keep code at 15px or more. Let long lines scroll inside their box.

### Schibsted Grotesk alone, three weights

For: bills, forms, dashboards, public services.

- **Schibsted Grotesk 800.** The one sentence that answers the question.
- **Schibsted Grotesk 400.** Labels and explanation.
- **Schibsted Grotesk 600, tabular figures.** Amounts. Equal-width figures keep the decimal points in one column.

```css
.display {
  font-family: "Schibsted Grotesk", "Helvetica Neue", Arial, sans-serif;
  font-weight: 800;
  font-size: clamp(2.25rem, 1.4rem + 3.8vw, 5rem);
  line-height: 0.98;
  letter-spacing: -0.04em;
}
.text {
  font-family: "Schibsted Grotesk", "Helvetica Neue", Arial, sans-serif;
  font-weight: 400;
  font-size: 1.0625rem;
  line-height: 1.5;
  /* amounts: 600, tabular-nums */
}
```

- **Not when.** A page that needs a memorable voice from its type alone.
- **Make it yours.** Write the headline as the answer to the question the reader came with.
- **Watch for.** Tabular figures in this face are spaced widely. Use them in columns only.

## Systems 15 to 27: products, code and long reading

See them in [assets/font-pairings-2.html](../assets/font-pairings-2.html).

### Manrope alone

For: home controls, energy, health and other calm apps with one reading per screen.

- **Manrope 750.** The finding, as a sentence. Its round, slightly square letters close up well at large sizes.
- **Manrope 500.** Reasons and room names.
- **Manrope 650, tabular figures.** Temperatures. Equal widths stop a reading from jumping when it changes.

```css
.display {
  font-family: "Manrope", "Helvetica Neue", Arial, sans-serif;
  font-weight: 750;
  font-size: clamp(2.25rem, 1.4rem + 3.4vw, 4.5rem);
  line-height: 1;
  letter-spacing: -0.035em;
}
.text {
  font-family: "Manrope", "Helvetica Neue", Arial, sans-serif;
  font-weight: 500;
  font-size: 1.0625rem;
  line-height: 1.5;
  /* readings: 650, tabular-nums */
}
```

- **Not when.** A brand that must be recognised from its type. Manrope is common in apps.
- **Make it yours.** Put the reading inside the drawing, where the thing is, and keep the sentence for what it means.
- **Watch for.** Light weights look elegant in a mock-up and grey on a cheap phone. Stay at 500 or more for text.

### Plus Jakarta Sans alone

For: travel, parking, delivery and booking apps used while walking.

- **Plus Jakarta Sans 800.** The answer. The letters are wide and open, so the sentence can be read at arm’s length while moving.
- **Plus Jakarta Sans 750.** Buttons and floor names.
- **Plus Jakarta Sans 500.** Everything that can wait until the reader stops walking.

```css
.display {
  font-family: "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif;
  font-weight: 800;
  font-size: clamp(2.5rem, 1.4rem + 4.6vw, 5.75rem);
  line-height: 0.96;
  letter-spacing: -0.04em;
}
.text {
  font-family: "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif;
  font-weight: 500;
  font-size: 1.0625rem;
  line-height: 1.5;
  /* buttons and floor labels: 750 */
}
```

- **Not when.** Dense tables. It is wide, so it uses about a tenth more line than Archivo or Geist.
- **Make it yours.** Write directions the way a person gives them: two floors up, by the green door.
- **Watch for.** It is a frequent choice for start-up sites. Let the drawing or the wording carry the character.

### Wix Madefor Display with Karla

For: booking, tickets, memberships and local services.

- **Wix Madefor Display.** The offer and the button. Soft curves and a low contrast that stays friendly at 700.
- **Karla.** Conditions, prices and hints. It is narrower and a little irregular, so long explanations do not feel like a form.

```css
.display {
  font-family: "Wix Madefor Display", "Segoe UI", Arial, sans-serif;
  font-weight: 700;
  font-size: clamp(2.4rem, 1.5rem + 3.6vw, 4.75rem);
  line-height: 1;
  letter-spacing: -0.04em;
}
.text {
  font-family: "Karla", "Helvetica Neue", Arial, sans-serif;
  font-weight: 450;
  font-size: 1.125rem;
  line-height: 1.45;
  /* prices: Karla 700, tabular-nums */
}
```

- **Not when.** Columns of numbers in the display face. Wix Madefor Display has no equal-width figures here.
- **Make it yours.** Name the best choice for the reader first. The full seat map is there for people who disagree.
- **Watch for.** Karla looks small. Set it one step larger than you would set Manrope or Rubik.

### Rethink Sans alone

For: rotas, calendars, project tools and other screens made of names and times.

- **Rethink Sans 750.** What is wrong this week, in one sentence.
- **Rethink Sans 700.** Names on the bars, reversed out of colour.
- **Rethink Sans 450.** Hours and advice. Its figures share one width by default, so times line up without any setting.

```css
.display {
  font-family: "Rethink Sans", "Helvetica Neue", Arial, sans-serif;
  font-weight: 750;
  font-size: clamp(2.5rem, 1.4rem + 4.8vw, 6rem);
  line-height: 0.94;
  letter-spacing: -0.035em;
}
.text {
  font-family: "Rethink Sans", "Helvetica Neue", Arial, sans-serif;
  font-weight: 450;
  font-size: 1.0625rem;
  line-height: 1.45;
  /* names on bars: 700. Figures are equal width by default */
}
```

- **Not when.** Very small text. The range starts at 400, so there is no lighter step for quiet labels.
- **Make it yours.** Draw the gap, not the staff. The empty hour is the thing to look at.
- **Watch for.** The heaviest weight is 800. If you need more force, use size or colour.

### DM Sans alone, using its optical sizes

For: consumer apps, shopping, travel and onboarding.

- **DM Sans at 40 optical size.** The advice. Large letters get tighter joins and smaller gaps by themselves.
- **DM Sans at 9 to 14.** Labels and explanation. The same letters open up, so small words inside a drawing still read.

```css
.display {
  font-family: "DM Sans", "Segoe UI", Arial, sans-serif;
  font-weight: 850;
  font-size: clamp(2.6rem, 1.4rem + 5vw, 6.25rem);
  line-height: 0.92;
  letter-spacing: -0.04em;
  font-optical-sizing: auto;
}
.text {
  font-family: "DM Sans", "Segoe UI", Arial, sans-serif;
  font-weight: 450;
  font-size: 1.0625rem;
  line-height: 1.5;
}
```

- **Not when.** Prices or weights in columns. The file has no equal-width figures, so digits will not line up.
- **Make it yours.** Say what to do and what it achieves in the same sentence.
- **Watch for.** At 9 to 11px browsers use the sturdiest drawing. Do not add tracking on top of it.

### Geist with Geist Mono

For: test reports, pull requests, API pages and developer dashboards.

- **Geist.** The diagnosis and the advice. Plain and compact, so an exact sentence looks exact.
- **Geist Mono.** Code, dates and test names, because their characters must line up. It is drawn with Geist, so the two share height and weight.

```css
.display {
  font-family: "Geist", "Helvetica Neue", Arial, sans-serif;
  font-weight: 700;
  font-size: clamp(2.4rem, 1.4rem + 4vw, 5.25rem);
  line-height: 0.96;
  letter-spacing: -0.045em;
}
.text {
  font-family: "Geist", "Helvetica Neue", Arial, sans-serif;
  font-weight: 420;
  font-size: 1rem;
  line-height: 1.5;
  /* code: "Geist Mono" 450, 0.9375rem / 1.7 */
}
```

- **Not when.** Anything that should not look like a developer tool. This pair is the house style of a whole kind of site.
- **Make it yours.** Explain the failure in ordinary words before showing the code. Then draw the odd case.
- **Watch for.** Set the mono at about 94% of the text size. At the same size it looks larger.

### Host Grotesk with DM Mono

For: maintenance, sensors, field service and technical reports.

- **Host Grotesk.** The fault and what to do. Straight-sided, a little stiff, and clear on a phone in a dark plant room.
- **DM Mono.** Log lines and codes only. One weight and soft forms, calmer than most code faces.

```css
.display {
  font-family: "Host Grotesk", "Helvetica Neue", Arial, sans-serif;
  font-weight: 700;
  font-size: clamp(2.5rem, 1.5rem + 4.4vw, 5.75rem);
  line-height: 0.95;
  letter-spacing: -0.04em;
}
.text {
  font-family: "Host Grotesk", "Helvetica Neue", Arial, sans-serif;
  font-weight: 420;
  font-size: 1.0625rem;
  line-height: 1.5;
  /* logs: "DM Mono" 400, 0.9375rem / 1.7 */
}
```

- **Not when.** Pages with little data. Without a log or a code, DM Mono has no work to do.
- **Make it yours.** Give the measurement in the headline, in the unit the engineer will use.
- **Watch for.** DM Mono has one weight here. Mark the important line with colour or a rule, never bold.

### Space Grotesk with Space Mono

For: workshop drawings, kits, hardware projects and engineering notes.

- **Space Grotesk.** Title and steps. Its odd a, G and y come from its fixed-width parent, which gives the page a made-by-hand precision.
- **Space Mono.** Dimensions, because millimetres in a cut list should line up by place value.

```css
.display {
  font-family: "Space Grotesk", "Segoe UI", Arial, sans-serif;
  font-weight: 700;
  font-size: clamp(2.4rem, 1.4rem + 4.2vw, 5.5rem);
  line-height: 0.95;
  letter-spacing: -0.05em;
}
.text {
  font-family: "Space Grotesk", "Segoe UI", Arial, sans-serif;
  font-weight: 450;
  font-size: 1.0625rem;
  line-height: 1.5;
  /* dimensions: "Space Mono" 400, 0.9375rem / 1.6 */
}
```

- **Not when.** A technology brand looking for a voice. The pair has been the easy answer for years.
- **Make it yours.** Let the drawing carry the technical feeling, and use the mono only for real measurements.
- **Watch for.** Space Mono is wide. A 40-character line needs about 380px at 16px, so let the table scroll or cut words.

### EB Garamond alone, with its italic and small capitals

For: novels, stories, memoir and any text read for an hour.

- **EB Garamond italic.** The chapter title. The slant is narrow and lively, so a long title still feels like speech.
- **EB Garamond.** The story. Letters are small for their size, so set it at about 21px, not 17.
- **EB Garamond small capitals.** The first few words only. They are real drawn letters, not shrunken capitals.

```css
.display {
  font-family: "EB Garamond", Garamond, "Times New Roman", serif;
  font-weight: 400;
  font-style: italic;
  font-size: clamp(3rem, 1.8rem + 4.6vw, 6.5rem);
  line-height: 0.9;
  letter-spacing: -0.035em;
}
.text {
  font-family: "EB Garamond", Garamond, "Times New Roman", serif;
  font-weight: 430;
  font-size: 1.3125rem;
  line-height: 1.45;
  font-variant-numeric: oldstyle-nums;
  /* first words: font-variant-caps: all-small-caps */
}
```

- **Not when.** Buttons, forms and tables. It is a book face and looks lost at 14px.
- **Make it yours.** Indent paragraphs instead of spacing them, use old-style figures, and let the chapter title be long.
- **Watch for.** The body text must be bigger than you expect. Its x-height is only 0.40 of the font size.

### Crimson Pro with Work Sans

For: history, research explained, reports and essays with notes.

- **Crimson Pro 600.** The title. Sharp corners at large sizes and no fuss.
- **Crimson Pro 400.** The argument. Economical, so a line of 65 characters stays narrow enough for a margin beside it.
- **Work Sans.** Notes, sources and map labels. A different kind of voice, so nobody reads a note as part of the sentence.

```css
.display {
  font-family: "Crimson Pro", Georgia, serif;
  font-weight: 600;
  font-size: clamp(3.25rem, 1.7rem + 6vw, 8rem);
  line-height: 0.84;
  letter-spacing: -0.03em;
}
.text {
  font-family: "Crimson Pro", Georgia, serif;
  font-weight: 400;
  font-size: 1.3125rem;
  line-height: 1.5;
  /* notes: "Work Sans" 450, 0.9375rem / 1.45 */
}
```

- **Not when.** Short pages with one paragraph. The margin will look like a mistake.
- **Make it yours.** Put the note beside the line it explains. Nobody enjoys jumping to the foot of a web page.
- **Watch for.** Crimson Pro is small for its point size, like most book faces. Start at 20px.

### Fraunces alone, using softness

For: interviews, profiles, podcasts with transcripts and personal essays.

- **Fraunces, soft.** The opening question. The SOFT axis rounds the corners, and WONK 0 removes the leaning n and h.
- **Fraunces italic.** The interviewer. Slant and size say who is speaking, so no names are needed.
- **Fraunces at text size.** The answers. The optical size axis makes strokes sturdier by itself.

```css
.display {
  font-family: "Fraunces", Georgia, serif;
  font-weight: 420;
  font-size: clamp(3rem, 1.5rem + 6vw, 7.5rem);
  line-height: 0.92;
  letter-spacing: -0.03em;
  font-variation-settings: "SOFT" 100, "WONK" 0;
}
.text {
  font-family: "Fraunces", Georgia, serif;
  font-weight: 380;
  font-size: 1.1875rem;
  line-height: 1.6;
  /* questions: italic 500, 1.5rem / 1.2 */
}
```

- **Not when.** A brief that says premium or artisan and nothing else. That is where everybody already uses it.
- **Make it yours.** Decide the SOFT and WONK values on purpose. Untouched settings are what makes it look like every other page.
- **Watch for.** Setting font-variation-settings replaces the whole list, so repeat every axis you changed.

### Commissioner alone, using its flare

For: handbooks, policies, guides and long pages that must not look literary.

- **Commissioner with full flare.** Title and warnings. The FLAR axis widens the stroke ends, so a sans gains some of the grip of carved letters.
- **Commissioner without flare.** The long text. Open and even, comfortable for pages of instruction.
- **Commissioner, part flare.** The first words of each paragraph, so the eye can find a rule without a heading above it.

```css
.display {
  font-family: "Commissioner", "Segoe UI", Arial, sans-serif;
  font-weight: 800;
  font-size: clamp(2.9rem, 1.6rem + 5.4vw, 7rem);
  line-height: 0.9;
  letter-spacing: -0.025em;
  font-variation-settings: "FLAR" 100, "VOLM" 100;
}
.text {
  font-family: "Commissioner", "Segoe UI", Arial, sans-serif;
  font-weight: 420;
  font-size: 1.125rem;
  line-height: 1.6;
  /* run-in headings: 750, "FLAR" 60 */
}
```

- **Not when.** You need a true serif for a literary subject. Flare is a hint, not a serif.
- **Make it yours.** Move the flare with importance: full for the title, half for the rules, none for the text.
- **Watch for.** The axes work only through font-variation-settings. If the font fails to load, the fallback shows no flare, so weight must carry the order too.

### Caveat with Chivo

For: feedback on drafts, teaching, comments and notes added to a finished page.

- **Chivo.** The printed notice. A sturdy grotesque that looks as if it came from an office printer.
- **Caveat.** Only what somebody wrote by hand, after printing. It earns its place because the page has a second person in it.

```css
.display {
  font-family: "Chivo", "Helvetica Neue", Arial, sans-serif;
  font-weight: 800;
  font-size: clamp(2.4rem, 1.5rem + 3.6vw, 5rem);
  line-height: 1.02;
  letter-spacing: -0.035em;
}
.text {
  font-family: "Chivo", "Helvetica Neue", Arial, sans-serif;
  font-weight: 420;
  font-size: 1.0625rem;
  line-height: 1.5;
  /* pen notes: "Caveat" 700, 1.75rem / 1.05 */
}
```

- **Not when.** Decoration. Handwriting on a hero, with a curly arrow, is a generated-page habit.
- **Make it yours.** Write real corrections. Each note should change something in the printed text.
- **Watch for.** Caveat is small and has a low x-height. 28px of Caveat looks like 17px of Chivo.

## Systems 28 to 40: luxury, play, posters and three scripts

See them in [assets/font-pairings-3.html](../assets/font-pairings-3.html).

### Bodoni Moda with Epilogue

For: perfume, fashion, jewellery and launches with very few words.

- **Bodoni Moda.** The name. Thick and thin strokes are far apart, and the optical size axis makes the thin ones finer as it grows.
- **Epilogue.** Materials, volume and price. Quiet, square-shouldered and slightly wide, so it stands beside the name without decorating it.

```css
.display {
  font-family: "Bodoni Moda", "Bodoni 72", Didot, serif;
  font-weight: 450;
  font-size: clamp(3.75rem, 1.8rem + 8vw, 9.25rem);
  line-height: 0.86;
  letter-spacing: -0.045em;
}
.text {
  font-family: "Epilogue", "Helvetica Neue", Arial, sans-serif;
  font-weight: 420;
  font-size: 1rem;
  line-height: 1.55;
}
```

- **Not when.** Text below about 28px. The optical size axis helps, but the contrast still flickers on a phone.
- **Make it yours.** Describe the thing exactly. Precise words look more expensive than the word luxury.
- **Watch for.** Bodoni on a pale ground with a lot of space is the oldest fashion habit. Choose a colour that belongs to the product.

### Instrument Serif with Urbanist

For: accessories, textiles, boutiques and seasonal collections.

- **Instrument Serif.** The name of the piece. Narrow and tall, so it can be set very large and still leave room for the object.
- **Urbanist.** Size, cloth and price. Geometric and light on its feet. Keep it at 500 or more on colour.

```css
.display {
  font-family: "Instrument Serif", "Times New Roman", serif;
  font-weight: 400;
  font-size: clamp(4rem, 2rem + 7.6vw, 9.5rem);
  line-height: 0.82;
  letter-spacing: -0.035em;
}
.text {
  font-family: "Urbanist", "Century Gothic", Futura, sans-serif;
  font-weight: 500;
  font-size: 1.125rem;
  line-height: 1.45;
}
```

- **Not when.** You want bold. Instrument Serif has one weight, and the browser will fake the rest.
- **Make it yours.** Let the pattern and the title share the same width, so they read as one object.
- **Watch for.** One italic word inside a roman headline is now a cliché. Use the roman or the italic for the whole line.

### Outfit alone, very light

For: lighting, architecture, hotels and objects shown one at a time.

- **Outfit 200.** One large line. Circles and straight strokes, thin enough to look drawn with light.
- **Outfit 400.** The facts. Never use the light weight here, because thin small text on dark brown disappears.

```css
.display {
  font-family: "Outfit", "Century Gothic", Futura, sans-serif;
  font-weight: 200;
  font-size: clamp(3rem, 1.6rem + 5vw, 6.5rem);
  line-height: 0.98;
  letter-spacing: -0.05em;
}
.text {
  font-family: "Outfit", "Century Gothic", Futura, sans-serif;
  font-weight: 400;
  font-size: 1.0625rem;
  line-height: 1.55;
}
```

- **Not when.** A bright, busy page. Thin letters need a calm ground and at least 48px.
- **Make it yours.** Match the stroke of the title to something in the picture. Here it is the flex of the lamp.
- **Watch for.** The o, a and e are nearly the same circle. Long paragraphs tire the reader, so keep to a few lines.

### Ysabeau alone, thin to heavy

For: stationers, private clubs, ceremonies and houses with an old name.

- **Ysabeau 250.** The line people remember. Old Roman proportions without feet, so it feels engraved, not modern.
- **Ysabeau 500.** Instructions and address.
- **Ysabeau 750.** The one fact that matters, such as a date. The weight axis runs from 1 to 1000, so contrast can come from one family.

```css
.display {
  font-family: "Ysabeau", Optima, Candara, sans-serif;
  font-weight: 250;
  font-size: clamp(3.25rem, 1.7rem + 6.2vw, 7.75rem);
  line-height: 0.92;
  letter-spacing: -0.03em;
}
.text {
  font-family: "Ysabeau", Optima, Candara, sans-serif;
  font-weight: 500;
  font-size: 1.1875rem;
  line-height: 1.45;
  font-variant-numeric: oldstyle-nums;
}
```

- **Not when.** Interfaces with small grey labels. The letters are small for their size.
- **Make it yours.** Write as a person who has done this for a long time. Two short sentences are enough.
- **Watch for.** At weights under 300, check it on a low-resolution screen. The strokes are thinner than one pixel below about 40px.

### Gabarito alone

For: games, learning, clubs and children’s products with rules to explain.

- **Gabarito 900.** The rule everyone will shout. Fat, round and tight, but the letters stay easy to tell apart.
- **Gabarito 700.** Numbers on the board.
- **Gabarito 500.** The rules. The same warm shapes at a weight that can be read aloud across a table.

```css
.display {
  font-family: "Gabarito", "Trebuchet MS", sans-serif;
  font-weight: 900;
  font-size: clamp(3.5rem, 1.6rem + 8vw, 8.75rem);
  line-height: 0.84;
  letter-spacing: -0.04em;
}
.text {
  font-family: "Gabarito", "Trebuchet MS", sans-serif;
  font-weight: 500;
  font-size: 1.1875rem;
  line-height: 1.4;
}
```

- **Not when.** Serious money, health or law. The roundness makes everything sound cheerful.
- **Make it yours.** Build the board, badge or map from the same circles as the letters.
- **Watch for.** There is nothing lighter than 400. Make hierarchy with size and colour.

### Rubik alone

For: shops, apps and campaigns that are friendly but not childish.

- **Rubik 900.** The offer. Square letters with softened corners, heavy enough to stand beside loud patterns.
- **Rubik 450.** Everything practical. Large x-height, so 16px is comfortable on a phone.

```css
.display {
  font-family: "Rubik", "Segoe UI", Arial, sans-serif;
  font-weight: 900;
  font-size: clamp(3.25rem, 1.5rem + 7.4vw, 8rem);
  line-height: 0.88;
  letter-spacing: -0.035em;
}
.text {
  font-family: "Rubik", "Segoe UI", Arial, sans-serif;
  font-weight: 450;
  font-size: 1.125rem;
  line-height: 1.45;
}
```

- **Not when.** Elegant or quiet subjects. Rubik always sounds a little like a toy box.
- **Make it yours.** Use the heavy weight for a joke that is also the exact offer.
- **Watch for.** At 900 the holes in a and e nearly close. Do not use it under about 24px.

### Funnel Display with Onest

For: children’s books, events, quirky brands and friendly health services.

- **Funnel Display.** What the page shouts. Some strokes thin into the joins and others do not, which gives it a crooked grin.
- **Onest.** The story. Even and clear, so an adult can read it aloud without tripping.

```css
.display {
  font-family: "Funnel Display", "Trebuchet MS", sans-serif;
  font-weight: 800;
  font-size: clamp(3rem, 1.4rem + 7vw, 7.5rem);
  line-height: 0.9;
  letter-spacing: -0.035em;
}
.text {
  font-family: "Onest", "Segoe UI", Arial, sans-serif;
  font-weight: 450;
  font-size: 1.25rem;
  line-height: 1.5;
}
```

- **Not when.** Text under about 24px. The uneven joins start to look like faults.
- **Make it yours.** Give the title a place inside the picture, as if someone in it were speaking.
- **Watch for.** Its figures are all one width. Pretty in a table, slightly gappy in a headline such as 11.

### League Gothic with Epilogue

For: film, theatre, sport and book covers with a short title.

- **League Gothic.** The title, as large as the paper. A width axis from 75 to 100 lets each line be fitted without stretching.
- **Epilogue.** Credits, dates and place. Wide where the title is narrow, so they never compete.

```css
.display {
  font-family: "League Gothic", Impact, "Arial Narrow", sans-serif;
  font-weight: 400;
  font-stretch: 100%;
  font-size: 39cqw;
  line-height: 0.78;
  letter-spacing: -0.015em;
  /* size is a share of the box: the parent needs container-type: inline-size */
}
.text {
  font-family: "Epilogue", "Helvetica Neue", Arial, sans-serif;
  font-weight: 500;
  font-size: 1rem;
  line-height: 1.5;
}
```

- **Not when.** Sentences. At 20px a line of League Gothic is a row of railings.
- **Make it yours.** Fit each line to the full width, then let the picture pass behind or through it.
- **Watch for.** There is only one weight. Use width, colour and size.

### Bebas Neue with DM Sans

For: races, gyms, markets and notices with two or three strong words.

- **Bebas Neue.** The promise. Capitals only, all one height, so lines stack like bricks.
- **DM Sans.** Distances, meeting place and warnings, with proper lower-case letters.

```css
.display {
  font-family: "Bebas Neue", Impact, "Arial Narrow", sans-serif;
  font-weight: 400;
  font-size: clamp(4.75rem, 2.6rem + 9vw, 11.25rem);
  line-height: 0.82;
  letter-spacing: -0.01em;
}
.text {
  font-family: "DM Sans", "Segoe UI", Arial, sans-serif;
  font-weight: 500;
  font-size: 1.125rem;
  line-height: 1.45;
}
```

- **Not when.** Names and sentences where capitals matter, such as McKay or iPhone. It has no lower case.
- **Make it yours.** Stack two lines of nearly equal length. The block becomes the shape people remember.
- **Watch for.** It is one of the most used free poster faces. The words and the picture must do the original part.

### Antonio alone, thin against heavy

For: talks, lectures, exhibitions and posters that ask a question.

- **Antonio 700.** The words that matter in the question.
- **Antonio 100.** The words that only join them. The thin weight is the same width of voice, spoken quietly.
- **Antonio 400.** Time and place, kept to three lines and never smaller than 20px.

```css
.display {
  font-family: "Antonio", Impact, "Arial Narrow", sans-serif;
  font-weight: 700;
  font-size: clamp(4.25rem, 2rem + 10vw, 10.5rem);
  line-height: 1.02;
  letter-spacing: -0.045em;
  /* second voice: font-weight: 100 */
}
.text {
  font-family: "Antonio", Impact, "Arial Narrow", sans-serif;
  font-weight: 400;
  font-size: 1.375rem;
  line-height: 1.4;
  letter-spacing: 0.005em;
}
```

- **Not when.** More than about thirty words. Narrow letters are slow to read in lines.
- **Make it yours.** Mark the stress of the spoken sentence with weight, then read it aloud to check.
- **Watch for.** Antonio is tall: its capitals are 0.86 of the font size. Line height under 1 makes lines touch.

### Noto Sans Sinhala and Noto Sans Tamil with Sora

For: public services, libraries, clinics and civic sites in Sinhala, Tamil and English.

- **Noto Sans Sinhala.** The Sinhala text, at every level.
- **Noto Sans Tamil.** The Tamil text, at every level. Both Noto files share stroke weights, so 650 beside 650 looks equal.
- **Sora.** The English. Wide and open, with a large x-height that comes close to the size of the other two scripts.

```css
.display {
  font-family: "Sora", "Segoe UI", Arial, sans-serif;
  font-weight: 650;
  font-size: clamp(2rem, 1.2rem + 2.6vw, 4rem);
  line-height: 1.15;
  letter-spacing: -0.045em;
}
.text {
  font-family: "Sora", "Segoe UI", Arial, sans-serif;
  font-weight: 400;
  font-size: 1.0625rem;
  line-height: 1.55;
}
:lang(si) { font-family: "Noto Sans Sinhala", "Iskoola Pota", "Sinhala MN", sans-serif; }
:lang(ta) { font-family: "Noto Sans Tamil", "Nirmala UI", "Tamil MN", sans-serif; }
:lang(si), :lang(ta) {
  letter-spacing: 0; line-height: 1.45;
}
```

- **Not when.** One language is only a courtesy line. Then give it a proper page of its own instead.
- **Make it yours.** Give the three languages the same size, weight and width. Equal treatment is the design.
- **Watch for.** Never track, slant or capitalise Sinhala or Tamil. Signs above and below the letters need a line height of 1.4 or more.

Meaning of the sample text:

- <span lang="si">පුස්තකාලය අද විවෘතයි</span>: the library is open today
- <span lang="si">කරුණාකර ඇතුළට එන්න</span>: please come in
- <span lang="ta">நூலகம் இன்று திறந்திருக்கிறது</span>: the library is open today
- <span lang="ta">தயவுசெய்து உள்ளே வாருங்கள்</span>: please come in

**A native reader should check these sentences before you use them.** They were written without one.

### Noto Sans Sinhala and Noto Sans Tamil, condensed, with Oswald

For: health notices, posters and warnings that three groups must read at once.

- **Noto Sans Sinhala, width 70.** The Sinhala line. The file has a width axis, so it can be narrowed without distortion.
- **Noto Sans Tamil, width 70.** The Tamil line. Tamil words are long, and the narrow width keeps the phrase on one or two lines.
- **Oswald.** The English line. Narrow and upright, so its colour matches the two condensed scripts.

```css
.display {
  font-family: "Oswald", Impact, "Arial Narrow", sans-serif;
  font-weight: 600;
  font-size: clamp(3.25rem, 1.8rem + 6vw, 8rem);
  line-height: 1.1;
  letter-spacing: -0.02em;
}
.text {
  font-family: "Oswald", Impact, "Arial Narrow", sans-serif;
  font-weight: 400;
  font-size: 1.5rem;
  line-height: 1.4;
}
:lang(si) { font-family: "Noto Sans Sinhala", "Iskoola Pota", "Sinhala MN", sans-serif; }
:lang(ta) { font-family: "Noto Sans Tamil", "Nirmala UI", "Tamil MN", sans-serif; }
:lang(si), :lang(ta) {
  font-weight: 750; font-stretch: 70%;
  font-size: 0.86em; line-height: 1.4; letter-spacing: 0;
}
```

- **Not when.** Small text. Below about 20px the condensed Sinhala letters fill in, so return to width 100.
- **Make it yours.** Say one thing. Then repeat it in each script at the same strength, with a picture that needs no language.
- **Watch for.** Match the scripts by eye, not by number. Here Oswald at 100% needs Sinhala and Tamil at about 86%.

Meaning of the sample text:

- <span lang="si">වතුර බොන්න</span>: drink water
- <span lang="si">අද රස්නෙයි</span>: it is hot today, in everyday speech
- <span lang="ta">தண்ணீர் குடியுங்கள்</span>: drink water
- <span lang="ta">இன்று வெப்பமாக இருக்கிறது</span>: it is hot today

**A native reader should check these sentences before you use them.** They were written without one.

### Noto Sans Sinhala and Noto Sans Tamil with Work Sans

For: schoolbooks, language learning, children’s sites and bilingual homes.

- **Noto Sans Sinhala.** The sentence a learner copies first. Simple strokes, with loops kept open.
- **Noto Sans Tamil.** The same sentence in Tamil, at the same size.
- **Work Sans.** English, one step quieter. Its plain sans shapes are close to the Latin letters inside the Noto files.

```css
.display {
  font-family: "Work Sans", "Helvetica Neue", Arial, sans-serif;
  font-weight: 700;
  font-size: clamp(2.5rem, 1.5rem + 4vw, 5.5rem);
  line-height: 0.96;
  letter-spacing: -0.05em;
}
.text {
  font-family: "Work Sans", "Helvetica Neue", Arial, sans-serif;
  font-weight: 500;
  font-size: 1.25rem;
  line-height: 1.45;
}
:lang(si) { font-family: "Noto Sans Sinhala", "Iskoola Pota", "Sinhala MN", sans-serif; }
:lang(ta) { font-family: "Noto Sans Tamil", "Nirmala UI", "Tamil MN", sans-serif; }
:lang(si), :lang(ta) {
  font-weight: 600; font-size: 1.5rem;
  line-height: 1.6; letter-spacing: 0;
}
```

- **Not when.** A literary or historic page. These are modern, even strokes without the movement of a pen.
- **Make it yours.** Teach the pattern: here only one word changes on each card, so the reader finds it without a grammar table.
- **Watch for.** Mark every phrase with the right lang attribute. Screen readers need it to choose a voice, and CSS needs it to choose a font.

Meaning of the sample text:

- <span lang="si">මෙය ගසකි, මලකි, මාළුවෙකි, නිවසකි</span>: this is a tree, a flower, a fish, a house
- <span lang="ta">இது ஒரு மரம், பூ, மீன், வீடு</span>: this is a tree, a flower, a fish, a house

**A native reader should check these sentences before you use them.** They were written without one.

## Setting more than one script

Take a notice in Sinhala, Tamil and English. If the font stack holds only a Latin face, the browser borrows whatever Sinhala and Tamil fonts the device has. The two lines then change weight and size from phone to phone, and may look like an afterthought.

1. **Name a font for each script.** Mark each phrase with `lang="si"` or `lang="ta"`, then choose the font with `:lang()`. The same attribute tells a screen reader which voice to use (standard).
2. **Match by eye.** The number 32px does not make scripts look equal. In the water poster, Sinhala and Tamil at about 86% look level with Oswald.
3. **Give height.** Both scripts place signs above and below the letters. Start at a line height of 1.4 for headings and 1.6 for text (convention).
4. **Leave out Latin habits.** Set `letter-spacing: 0`. There are no capitals, and a slanted version is a browser fake.
5. **Do not break words by hand.** Let the browser wrap, and test the longest Tamil word at 320px.
6. **Ask a native reader.** A correct dictionary word can still be the wrong tone for a sign.

## Every family

93 families are in `fonts/`; the 36 newest are listed with their pairings in [pairing-pieces.md](pairing-pieces.md). This table covers the first 57. Weights, axes and figures were read from the files themselves. Best size, character and overuse are our judgement (convention).

"Equal-width figures" says whether columns of numbers will line up in the file we ship, tested at several weights between 400 and 900 where the family has them. "By default" needs no CSS. "No" means align some other way or use another family.

| Family | Weights | Other axes | Equal-width figures | Best size | Character | Overused for |
|---|---|---|---|---|---|---|
| Antonio | 100 to 700 | none | No. Equal at 400 only | 28px up | Tall, narrow, thin to bold | Fashion and food banners |
| Anybody | 100 to 900 | width `wdth` 50 to 150 | Yes, with `tabular-nums` | 32px up | Square and elastic, from squeezed to very wide | Little so far, mostly music posters |
| Archivo | 100 to 900 | width `wdth` 62 to 125 | Yes, with `tabular-nums` | 13px up | Tough grotesque with a real width range | Business dashboards |
| Bebas Neue | 400 only | none | Yes, by default | 48px up | Capitals only, narrow, even | Gyms, trailers, thumbnails |
| Besley | 400 to 900, italic | none | Yes, with `tabular-nums`, but bold zeros look light | 18px up | Sturdy slab with ball ends | Vintage shop labels |
| Big Shoulders | 100 to 900 | optical size `opsz` 10 to 72 | No | 40px up | Very tall signboard sans | Sport and event banners |
| Bodoni Moda | 400 to 900 | optical size `opsz` 6 to 96 | Yes, with `tabular-nums` | 40px up | Extreme thick and thin | Fashion titles |
| Bricolage Grotesque | 200 to 800 | optical size `opsz` 12 to 96, width `wdth` 75 to 100 | Yes, with `tabular-nums` | 16px up, best over 40px | Odd joints that show when large | Recent start-up headlines |
| Caveat | 400 to 700 | none | No. Equal at 400 only | 24px up | Quick, legible handwriting | Notes and arrows on sales pages |
| Chivo | 100 to 900 | none | Yes, by default | 15px up | Solid office grotesque | Little, often taken for Helvetica |
| Commissioner | 100 to 900 | slant `slnt` -12 to 0, flare `FLAR` 0 to 100, volume `VOLM` 0 to 100 | Yes, with `tabular-nums` | 15px up | Humanist sans that can grow flares | Rarely used, usually without its flare |
| Cormorant Garamond | 300 to 700, italic | none | Yes, with `tabular-nums`. Old-style unless `lining-nums` | 32px up | Delicate, small x-height, large ascenders | Weddings, wine, spas |
| Crimson Pro | 200 to 900 | none | Yes, with `tabular-nums` | 19px up | Quiet, economical book serif | Academic templates |
| DM Mono | 400 only | none | Yes, by default | 14px up | Soft, light mono | Labels on portfolios |
| DM Sans | 100 to 1000 | optical size `opsz` 9 to 40 | No | 15px up | Low-contrast geometric with optical sizes | App and shop templates |
| EB Garamond | 400 to 800, italic | none | Yes, by default | 20px up | Classic book Garamond with small capitals | Bookish branding, literary quotes |
| Epilogue | 100 to 900 | none | Yes, with `tabular-nums` | 15px up | Square-shouldered, slightly wide | Agency portfolios |
| Familjen Grotesk | 400 to 700 | none | Yes, by default | 16px up | Plain with small quirks | Little so far |
| Figtree | 300 to 900 | none | Yes, with `tabular-nums` | 15px up | Friendly and simple geometric | Software landing pages |
| Fraunces | 100 to 900, italic | optical size `opsz` 9 to 144, softness `SOFT` 0 to 100, wonky letters `WONK` 0 to 1 | No | 18px up, best over 48px | Soft old-style with a wink | Artisan food and wellness |
| Funnel Display | 300 to 800 | none | Yes, by default | 28px up | Uneven joins, a crooked smile | Little so far |
| Gabarito | 400 to 900 | none | Yes, with `tabular-nums` | 16px up | Rounded, heavy and cheerful | Learning apps |
| Geist | 100 to 900 | none | Yes, with `tabular-nums` | 14px up | Compact and exact | Developer tools |
| Geist Mono | 100 to 900 | none | Yes, by default | 13px up | Mono made to match Geist | Developer tools and AI pages |
| Gloock | 400 only | none | No | 40px up | Heavy high-contrast display serif | Editorial headlines |
| Hanken Grotesk | 100 to 900 | none | Yes, by default | 15px up | Neutral with a little warmth | Start-up body text |
| Host Grotesk | 300 to 800 | none | Yes, by default | 16px up | Straight-sided, slightly stiff | Little so far |
| Instrument Sans | 400 to 700 | width `wdth` 75 to 100 | Yes, with `tabular-nums` | 15px up | Crisp, with a narrow setting | Studio sites |
| Instrument Serif | 400 only, italic | none | No | 40px up | Condensed display serif | One italic word in a sans headline |
| JetBrains Mono | 100 to 800 | none | Yes, by default | 13px up | Tall x-height, easy to scan | Code editors, technical decoration |
| Karla | 200 to 800 | none | Yes, with `tabular-nums` | 16px up | Slightly irregular grotesque | Small shops and blogs |
| League Gothic | 400 only | width `wdth` 75 to 100 | No | 48px up | Dense, narrow poster face | Film and protest posters |
| Literata | 200 to 900 | optical size `opsz` 7 to 72 | Yes, with `tabular-nums` | 17px up | Made for long reading on screens | E-books |
| Manrope | 200 to 800 | none | Yes, with `tabular-nums` | 15px up | Round and square at once | Finance and crypto apps |
| Newsreader | 200 to 800, italic | optical size `opsz` 6 to 72 | Yes, by default | 17px up | News text face with fine display sizes | Newsletters |
| Noto Sans Sinhala | 100 to 900 | width `wdth` 62.5 to 100 | Yes, by default | 16px up | Even modern strokes, open loops | The default Sinhala web face |
| Noto Sans Tamil | 100 to 900 | width `wdth` 62.5 to 100 | Yes, by default | 16px up | Even modern strokes, clear signs | The default Tamil web face |
| Onest | 100 to 900 | none | Yes, with `tabular-nums` | 15px up | Plain, open, friendly | Little so far |
| Oswald | 200 to 700 | none | No | 24px up | Narrow gothic, upright | News sites and gyms |
| Outfit | 100 to 900 | none | Yes, with `tabular-nums` | 16px up, thin weights over 48px | Pure circles and lines | Logos and beauty brands |
| Plus Jakarta Sans | 200 to 800 | none | Yes, with `tabular-nums` | 15px up | Wide, open, modern | Start-up landing pages |
| Red Hat Display | 300 to 900 | none | No. `tabular-nums` comes close, not exact | 18px up | Wide and round with sharp ends | Technology companies |
| Rethink Sans | 400 to 800 | none | Yes, by default | 15px up | Geometric with firm ends | Little so far |
| Rubik | 300 to 900 | none | Yes, with `tabular-nums` | 15px up | Square with soft corners | Children, games, delivery apps |
| Schibsted Grotesk | 400 to 900 | none | Yes, with `tabular-nums` | 15px up | News interface sans | News products |
| Sofia Sans Condensed | 1 to 1000 | none | Yes, with `tabular-nums` | 15px up | Narrow but open | Timetables and tables |
| Sora | 100 to 800 | none | Yes, with `tabular-nums` | 16px up | Wide, technical, large x-height | Crypto and AI pages |
| Source Serif 4 | 200 to 900, italic | optical size `opsz` 8 to 60 | Yes, by default | 17px up | Calm, complete text serif | Documentation and reports |
| Space Grotesk | 300 to 700 | none | Yes, with `tabular-nums` | 16px up | Quirky, descended from a mono | Technology and AI pages, very often |
| Space Mono | 400 only | none | Yes, by default | 14px up | Odd, wide, retro mono | Technical labels as decoration |
| Syne | 400 to 800 | none | Yes, with `tabular-nums`. Old-style unless `lining-nums` | 32px up at 800 | Spreads sideways when heavy | Galleries and web art |
| Unbounded | 200 to 900 | none | Yes, with `tabular-nums` | 28px up | Very wide and rounded | Crypto and events |
| Urbanist | 100 to 900 | none | No | 16px up | Light geometric | Fitness and finance templates |
| Wix Madefor Display | 400 to 800 | none | No | 18px up | Soft curves, low contrast | Small business sites |
| Work Sans | 100 to 900 | none | Yes, with `tabular-nums` | 15px up | Open early grotesque | Non-profits and blogs |
| Young Serif | 400 only | none | Yes, with `tabular-nums`. Old-style unless `lining-nums` | 24px up | One heavy, soft weight | Bakeries and soap |
| Ysabeau | 1 to 1000 | none | Yes, with `tabular-nums`. Old-style unless `lining-nums` | 18px up | Garamond bones without feet | Little so far |

## Common mistakes

- **Choosing from the font's name set in itself.** You are reading a logo. Set your own words.
- **A third face for buttons or labels.** Use a weight of one you already have.
- **Faked bold or italic.** If a file has one weight, the browser smears it. Set `font-synthesis: none` while testing and you will see what is missing.
- **Tight tracking on small text.** It is for headlines. At 16px it should be 0.
- **Tracked capitals above every heading.** A habit of generated pages. Write a better heading.
- **A condensed face to fit more.** Edit the text first.

## Practice

1. A museum needs wall texts and an events table. Pick a system and write one job per face. *Example: Sofia Sans Condensed "carries dates, rooms and object numbers", Literata "carries the story at arm's length".*
2. Your title is "Internationalisation". Which systems will break on a phone? *Unbounded, Syne 800, expanded Archivo, wide Anybody, and Sora at heavy weights. Big Shoulders or Sofia Sans Condensed will hold.*
3. You have Gloock for titles and need a small heading inside a card. What do you do? *Use Hanken Grotesk 650. Gloock has no small-size design.*

4. A price table is set in DM Sans and the pounds do not line up, even with `tabular-nums`. Why? *The file has no equal-width figures. Use Rethink Sans or Geist for the table.*
5. A Tamil heading has `letter-spacing: -0.03em` copied from the English one. What do you change? *Set it to 0 and raise the line height to about 1.4.*

## Checklist

- Every face has a one-line job.
- The two faces are clearly different, or there is only one.
- Real words were tested at 320px and on a wide screen.
- Special characters were checked: accents, currency, fractions, figures.
- Every phrase in another language has a `lang` attribute, a named font and a native reader.
- Only used files are loaded, and licence files are included.

## Sources

- [SIL Open Font License](https://openfontlicense.org/): the licence of every font here.
- [CSS Fonts Level 4](https://www.w3.org/TR/css-fonts-4/): `font-stretch`, optical sizing, figure styles (standard).
- [WCAG 2.2, resize text](https://www.w3.org/TR/WCAG22/#resize-text): text must reach 200% without loss (standard).
- [Selectors Level 4, :lang()](https://www.w3.org/TR/selectors-4/#the-lang-pseudo): choosing styles by language (standard).
- The notes on each face come from setting it for the specimen page (convention).
