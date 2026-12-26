# Font pairings

## In short

- 14 systems made from the shared fonts. Eleven are pairs and three use one family. See each as a finished piece in [assets/font-pairings.html](../assets/font-pairings.html).
- Give each face one job and write it down. If you cannot, remove the face.
- Two faces should differ clearly or be the same family. Two similar sans-serifs look like a mistake.
- Set your real headline and one real paragraph before you decide. Compare at least four options.
- Body text: 16 to 20px, line height 1.45 to 1.6, tracking 0. Headlines: line height 0.85 to 1.05, tracking -0.01 to -0.06em, tighter as the size grows.
- Load only what you use, from [fonts/fonts.css](../fonts/fonts.css), and ship the matching `-OFL.txt` file.
- The files hold a Latin subset. For other scripts, choose a family that supports them.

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

## The systems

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
- **Literata.** Descriptions. Made for screens and long reading, with old-style figures that sit quietly in a sentence.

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

## Common mistakes

- **Choosing from the font's name set in itself.** You are reading a logo. Set your own words.
- **A third face for buttons or labels.** Use a weight of one you already have.
- **Faked bold or italic.** If a file has one weight, the browser smears it. Set `font-synthesis: none` while testing and you will see what is missing.
- **Tight tracking on small text.** It is for headlines. At 16px it should be 0.
- **Tracked capitals above every heading.** A habit of generated pages. Write a better heading.
- **A condensed face to fit more.** Edit the text first.

## Practice

1. A museum needs wall texts and an events table. Pick a system and write one job per face. *Example: Sofia Sans Condensed "carries dates, rooms and object numbers", Literata "carries the story at arm's length".*
2. Your title is "Internationalisation". Which systems will break on a phone? *Unbounded, Syne 800, expanded Archivo and wide Anybody. Big Shoulders or Sofia Sans Condensed will hold.*
3. You have Gloock for titles and need a small heading inside a card. What do you do? *Use Hanken Grotesk 650. Gloock has no small-size design.*

## Checklist

- Every face has a one-line job.
- The two faces are clearly different, or there is only one.
- Real words were tested at 320px and on a wide screen.
- Special characters were checked: accents, currency, fractions, figures.
- Only used files are loaded, and licence files are included.

## Sources

- [SIL Open Font License](https://openfontlicense.org/): the licence of every font here.
- [CSS Fonts Level 4](https://www.w3.org/TR/css-fonts-4/): `font-stretch`, optical sizing, figure styles (standard).
- [WCAG 2.2, resize text](https://www.w3.org/TR/WCAG22/#resize-text): text must reach 200% without loss (standard).
- The notes on each face come from setting it for the specimen page (convention).
