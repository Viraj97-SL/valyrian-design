# Typography

## In short

- Read the real words first. Then write one job per typeface. If you cannot write the job, remove the typeface.
- One family with real range, or two that are clearly different. A third only for a real need, such as code or another script.
- Body text: 16 to 18px, up to 20px for long reading. Line height 1.5 to 1.6. No tracking.
- Large type: line height 0.9 to 1.1, tracking -0.01 to -0.04em. The larger the type, the tighter both become.
- Lines hold 45 to 75 characters. `65ch` often gives 80 to 95, so use about `50ch` to `55ch` and count.
- Four to six sizes are enough. Make the top one brave.
- Fluid sizes: `clamp()` with `rem` in every part, and a maximum no more than 2.5 times the minimum.
- Numbers in columns: `tabular-nums`, right-aligned. Check that the font has them.
- One or two WOFF2 files on the first screen, a fallback with matched size, and the licence text beside the files.
- Never put tracking on Arabic. Give Indic and Arabic scripts more line height, and mark every language with `lang`.

## 1. The problem

The Pennock Seed Library, our made-up example, has this content:

- A promise: "Borrow a packet. Bring back a harvest."
- Plant names in English and in Latin: Runner bean, *Phaseolus coccineus*
- Tables: days to germination, seeds owed, dates
- Growing guides of 800 words, read on phones in the garden
- Seed names from members' families, in Tamil, Arabic and Sinhala

Someone types `font-family: Inter` and gives every heading `font-weight: 700`. It works. But the voice is the voice of any app. The Latin names look like shouting or like nothing. The 1s and 8s in the tables do not line up. The Tamil words fall back to a different font with clipped tops.

*Typography* is the design of written language: which letters, how large, how far apart. Most pages are mostly text, so most of a page's design is type. This chapter covers voice first, then reading, then engineering.

## 2. The parts of a letter

You need a few words to see what you are choosing.

```text
        ascender          cap height
          |                  |
   .......b..............H............ 
          b              H
   ....x..b..o...........H............  x-height
     x x  bbb  o         H
   ...x...bbb...o..p.....H............  baseline
                   p
   ................p..................  descender
```

- **Baseline**: the line letters stand on.
- **x-height**: the height of a lower-case x. It decides how large a font *looks*.
- **Ascender and descender**: the parts that rise above, as in b, and hang below, as in p.
- **Counter**: the space inside letters such as o and e. Open counters stay clear at small sizes.
- **Serif**: a small stroke at the end of a main stroke. A *sans* has none.
- **Stroke contrast**: the difference between thick and thin parts.
- **Weight**: how thick the strokes are. **Width**: how wide the letters are.

**Font size is not letter size.** `font-size` sets an invisible box. How much of it the letters fill differs. These x-heights were read from the shared font files in `design-library/fonts`:

| Typeface | x-height, share of font size | At 16px, an x is |
|---|---|---|
| Cormorant Garamond | 0.386 | 6.2px |
| Newsreader | 0.426 | 6.8px |
| Source Serif 4 | 0.475 | 7.6px |
| Hanken Grotesk | 0.493 | 7.9px |
| Schibsted Grotesk | 0.527 | 8.4px |
| Big Shoulders | 0.600 | 9.6px |

Cormorant at 16px looks as small as Schibsted at about 12px. So "body text is 16px" is not a rule about looks. Set a low x-height face larger. This also explains why two typefaces in one line can seem to be different sizes.

## 3. Choosing a typeface

### Start with jobs

Read the content list again and write jobs, not names:

| Job | Demands |
|---|---|
| Say the promise, very large | Character, tight spacing, heavy weight, few words |
| Guides, labels, tables | Open shapes, tabular numbers, bold, wide language support |
| Latin plant names inside sentences | A true italic |

Now each candidate can be tested. Without jobs, choosing is only "I like it".

The third job is a small one that belongs to this subject. Botanists write Latin names in italics. A *true italic* has its own letter shapes. Many sans faces have only a slanted version, or none. If a file is missing, the browser slants the letters itself, which looks poor. Setting plant names in a serif italic gives the site a detail that no other site needs.

### How to compare

1. Set your real headline and a real paragraph. Never "The quick brown fox".
2. Try at least four candidates for each job. The first one in your head is in everyone's head.
3. Look at letters that matter to you. For Pennock: B, a, k, t, and the pair "rv" in "harvest".
4. Test the awkward characters: `1 l I 0 O`, "£", "½", "é", "—", and quotation marks.
5. Look at body size on a real phone, not zoomed in on a laptop.

What to look for:

| For large display | For small text |
|---|---|
| A clear personality in two or three letters | Nothing calls attention |
| Tight fit without collisions | Generous spacing |
| Fine details are welcome | Fine details vanish or sparkle |
| Weight at the extremes | Regular, plus a clear bold |

Research on reading speed is humbling. One study is reported to have found large speed differences between typefaces for the *same person*, while the fastest typeface differed from person to person. There is no best font for everyone. That is a reason to respect browser zoom and user settings.

### Pairing

Use two typefaces when there are two jobs. The rule is **clearly different, or the same**. Two similar sans faces look like a loading error.

| Pair by | Example from the shared set | Why it works |
|---|---|---|
| Role | Bricolage Grotesque for display, Schibsted Grotesk for text | One loud with odd curves, one plain |
| Structure | Young Serif with Figtree | Heavy serif against clean sans |
| One family | Archivo at 125% width and 900 weight, with Archivo at 100% and 400 | Same bones, great distance |
| Size range | Newsreader large and small | Optical sizes make two faces from one |

Articles offer lists of pairs and rules about "matching mood". We found no research behind pairing formulas. Put the two together with your words and look.

For Pennock we choose Bricolage Grotesque for the promise and names, Schibsted Grotesk for everything read or counted, and Newsreader Italic for Latin names only. Three families is unusual. The third earns its place because its job is written down, and it needs one file, loaded only on pages with plant names.

### Default choices

Some good typefaces appear on so many generated pages that they no longer say anything: Inter, Space Grotesk, Instrument Serif, Fraunces. Use one if you can finish this sentence: "This one, and not a similar one, because..."

## 4. Scale

A *type scale* is a short list of sizes. As with spacing, its value is consistency.

You may meet *modular scales*, which multiply by a ratio such as 1.25 or 1.333. They are a convenient way to start. We found no study showing that a ratio makes pages better. They also have a flaw: they give a smooth staircase, and strong pages often need a jump.

```text
 Modular 1.25:   16   20   25   31   39   49      every step polite
 With a jump:    15   17   22   36   ......  112   two groups: reading, and speaking
```

Work from jobs:

| Token | Size | Line height | Tracking | Job |
|---|---|---|---|---|
| `--t-note` | .875rem | 1.45 | 0 | Captions, table heads |
| `--t-body` | 1.0625rem | 1.55 | 0 | Reading |
| `--t-lead` | 1.375rem | 1.4 | 0 | Introductions |
| `--t-h2` | 2 to 2.5rem | 1.1 | -.015em | Section names |
| `--t-display` | 3 to 7rem | .92 | -.03em | One per page |

Two modes need different scales. *Working* pages, such as a returns desk, use small fixed sizes, so that things stay where staff expect them. *Speaking* pages, such as a home page, use large fluid sizes. IBM's Carbon system makes the same split and calls them productive and expressive.

Weight is part of the scale. 400 beside 500 is hard to notice. Use 400 and 700, or 300 and 800. Avoid thin weights at small sizes, because strokes become pale and lose real contrast.

## 5. Measure, leading and tracking

These three depend on each other. Change one and check the others.

### Measure

*Measure* is line length, counted in characters. If lines are too long, the eye misses the start of the next line. If too short, it jumps constantly.

Research is mixed. Some studies are reported to find that people read quite long lines faster, while preferring shorter ones. Craft tradition says 45 to 75, GOV.UK advises no more than 75 in most cases, and WCAG's strictest level (AAA) uses 80.

The CSS trap: `ch` is the width of the character "0". Average letters are narrower. So `max-width: 65ch` holds many more than 65 characters. We measured one English paragraph:

| Typeface | Characters that fit in `65ch` | Width for about 68 characters |
|---|---|---|
| Source Serif 4 | 76 | 58ch |
| Hanken Grotesk | 82 | 54ch |
| Literata | 86 | 51ch |
| Schibsted Grotesk | 89 | 50ch |
| Figtree | 94 | 47ch |
| Instrument Sans | 99 | 45ch |

These are full lines. Real lines end a little early, because words do not split. The lesson holds: set the width per typeface and count.

```js
// Characters per line of the first real paragraph, in the console
(() => {
  const p = [...document.querySelectorAll('p')].find(e => e.textContent.trim().length > 200);
  const r = document.createRange(), tops = new Map();
  const walk = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) for (let i = 0; i < walk.currentNode.length; i++) {
    r.setStart(walk.currentNode, i); r.setEnd(walk.currentNode, i + 1);
    const b = r.getBoundingClientRect();
    if (b.width) { const y = Math.round(b.bottom / 4); tops.set(y, (tops.get(y) || 0) + 1); }
  }
  console.log([...tops.values()]);
})();
```

### Leading

*Leading* is the distance between lines, set by `line-height`. The word comes from strips of lead between rows of metal type. The gap must be clearly larger than the gaps between words, or the eye slips down instead of along.

- Longer lines need more. So do faces with a large x-height, and light text on dark.
- Larger type needs less. At 112px, a line height of 1.5 leaves holes, and a heading breaks into separate strips.
- Always write it without a unit, such as `1.55`. With `em` or `%`, children inherit a fixed length.

A common claim is that WCAG demands a line height of 1.5. At level AA it asks something else: nothing may break or disappear when a *user* applies that spacing (1.4.12). So never lock text into fixed heights.

### Tracking

*Tracking* is even spacing across all letters, or `letter-spacing`. Letters are spaced for reading sizes. Enlarged, those spaces look too wide, so tighten large type. Stop when letters touch by accident. At small sizes leave it at 0. Capitals and small caps are designed to begin words, so a whole word of them needs a little more, about .03 to .06em.

Use `em`, so the amount follows the size.

### Good breaks

```css
h1, h2, h3 { text-wrap: balance; }   /* evens the line lengths of short text */
p, li      { text-wrap: pretty; }    /* avoids a lonely last word, where supported */
```

`pretty` has no effect in Firefox at the time of writing, which does no harm. Do not justify text on the web. Without careful hyphenation it opens rivers of white. Read headline breaks aloud: "Bring back / a harvest" is better than "Bring back a / harvest". A `<br>` that helps on desktop often hurts on a phone, so balance first and check at 390px.

## 6. Fluid type

*Fluid type* grows smoothly with the screen. `clamp(minimum, preferred, maximum)` does it. Here is how to find the middle value.

Goal: 40px on a 360px screen, 96px on a 1280px screen.

1. Slope = (96 - 40) / (1280 - 360) = 0.0609. That is 6.09vw.
2. Start = 40 - 0.0609 × 360 = 18.1px. That is 1.13rem.

```css
h1 { font-size: clamp(2.5rem, 1.13rem + 6.09vw, 6rem); }
```

Check: at 360px, 18.1 + 21.9 = 40. At 1280px, 18.1 + 78 = 96.

**Why the `rem` part matters.** WCAG 1.4.4 says people must be able to enlarge text to 200%. Zooming makes the window narrower in CSS pixels, so a size made only of `vw` hardly grows. The `rem` part grows with zoom and with the user's own font setting. Keep the maximum within 2.5 times the minimum. Here it is 2.4. The limit comes from published calculations, and you should still test at 200%.

Body text needs little or no fluid sizing: `clamp(1rem, .95rem + .2vw, 1.125rem)` is plenty. Inside components use `cqi` in place of `vw`, so the type follows the box.

## 7. Variable fonts and optical size

An old font file holds one style. A *variable font* holds a range. Each range is an *axis* with a four-letter tag.

| Axis | Meaning | How to set it |
|---|---|---|
| `wght` | Weight | `font-weight: 650` |
| `wdth` | Width | `font-stretch: 85%` |
| `opsz` | Optical size | Automatic |
| `ital`, `slnt` | Italic, slant | `font-style` |

Use the normal CSS properties. `font-variation-settings` is a low-level tool, and setting one axis there resets the others you set the same way.

**Optical size** is the most valuable one and the least known. In metal type, each size was cut separately. Small sizes had thicker thin strokes, wider spacing and larger x-heights. Large sizes were finer and tighter. Digital fonts lost this, and `opsz` brings it back. With `font-optical-sizing: auto`, the default, the browser picks the right drawing for the size.

In the shared set, Bricolage Grotesque, Literata, Newsreader, Source Serif 4 and Big Shoulders have this axis. So one file of Newsreader can be sturdy at 17px and elegant at 90px. That makes a good one-family system.

**Width as a design tool.** With a width axis, a headline can fill any space without changing size. Anybody runs from 50% to 150%. A narrow cut lets a phone keep large type that would break at normal width:

```css
.title { font-family: "Archivo", sans-serif; font-weight: 800; font-stretch: 75%; }
@media (min-width: 48rem) { .title { font-stretch: 115%; } }
```

## 8. Numerals and small details

| Kind | Looks like | Use |
|---|---|---|
| Proportional | 1 is narrow, 8 is wide | Text, large single figures |
| Tabular | All the same width | Columns, timers, prices that change |
| Lining | All as tall as capitals | Interfaces, tables |
| Old-style | Some hang below the line | Inside running text |

```css
td.num, time { font-variant-numeric: tabular-nums lining-nums; }
```

This works only if the font has the feature. In the shared set we measured ten 1s against ten 0s at 100px. Schibsted Grotesk gives 343 and 632 by default, and 635 for both with `tabular-nums`. Hanken Grotesk's figures are always equal, at 560. **Big Shoulders has no tabular figures**, so do not use it for tables or a live counter.

Align numbers right, or by the decimal point, so that size is visible as length. Put the unit in the column heading.

Details that show care:

- Real quotation marks and apostrophes: "…" and ’, not straight marks.
- A real minus sign (−) in tables, × for sizes, and an en dash or the word "to" for ranges.
- A non-breaking space between number and unit: `5&nbsp;cm`.
- Real small caps with `font-variant-caps: small-caps`, only where the font has them. Otherwise the browser shrinks capitals and they look thin.
- Set `font-synthesis: none` while testing. Missing bolds and italics then show themselves.

## 9. Display type as image

Very large type stops being only text. Its curves, holes and edges become shapes, so it can replace a photograph. This is useful when a project has no good pictures.

Ways to work with it:

- **Scale past comfort.** Two words across the full width.
- **Crop.** Let a letter run off an edge. Cut less than about a fifth, and keep the full words in HTML so they can be read by everyone.
- **Use the counters.** A small paragraph can sit in the space beside a tall letter.
- **Contrast in one line.** Very large against very small, with nothing in between.
- **Let meaning shape it.** For "Sow 5 cm deep", put the words 5 cm below a line that represents the soil.

Here is a poster line that always fits its container:

```html
<section class="poster">
  <h2><span>Swap day</span></h2>
  <p>Bring anything you saved this year. Sunday 12 October, ten until three.</p>
</section>
<style>
  .poster { container-type: inline-size; background: #cb1e1c; color: #fff; padding: 1rem; overflow: clip; }
  .poster h2 { margin: 0; font-family: "Bricolage Grotesque", system-ui, sans-serif; font-weight: 800;
               /* 100cqi is the content width. 24.5cqi was found by trying: 8 characters, tight */
               font-size: 24.5cqi; line-height: .85; letter-spacing: -.04em; white-space: nowrap; }
  /* Removes the font's built-in space above capitals and below the baseline */
  .poster h2 span { display: block; text-box: trim-both cap alphabetic; padding-bottom: .22em; }
  .poster p { max-width: 24ch; margin: 1.5rem 0 0; font: 500 clamp(1.0625rem, 3cqi, 1.75rem)/1.3 "Schibsted Grotesk", system-ui, sans-serif; }
</style>
```

Notes. The size is tied to *these words*. If an editor can change them, use a normal `clamp()` and allow wrapping. This heading uses only `cqi`, so it does not grow with a larger text setting. That is acceptable only when the smallest result is already very large, as here (over 60px on a 320px screen). Zoom does not enlarge it either, so give the same words in ordinary text too, for example in the event details. `text-box` is new. Where it is missing, there is only a little more space.

Test very large type at 320px, with descenders such as p and y, and with a fallback font.

## 10. Loading

A web font is a download, and text is waiting for it. Two problems follow. With *invisible text*, the space is blank until the font arrives. With *layout shift*, a fallback appears first and lines jump when it is replaced.

1. **Use WOFF2 only**, hosted on your own domain.
2. **Subset.** Remove characters you never use. Keep accents, currency and punctuation. Use `unicode-range` to split scripts.
3. **Preload one or two files**, only those in the first screen.
4. **`font-display: swap`** shows the fallback at once. `optional` avoids the jump, but some visitors never see your font.
5. **Match the fallback.** Make a local font take the same space.

```html
<link rel="preload" href="/fonts/schibstedgrotesk.woff2" as="font" type="font/woff2" crossorigin>
```

Three numbers match a fallback. `size-adjust` is the average letter width of your font divided by that of the fallback. The overrides are the font's own line metrics divided by `size-adjust`.

For Schibsted Grotesk on Arial: average widths are 46.0 and 44.0, so `size-adjust` is 104.5%. Its ascent is 2000 of 2048 units (97.66%) and its descent is 528 (25.78%). Divide both by 1.045:

```css
@font-face {
  font-family: "Schibsted fallback";
  src: local("Arial"), local("Liberation Sans");
  size-adjust: 104.5%;
  ascent-override: 93.5%;
  descent-override: 24.7%;
  line-gap-override: 0%;
}
body { font-family: "Schibsted Grotesk", "Schibsted fallback", sans-serif; }
```

In our test a paragraph kept the same height and number of lines with either font. Older Safari versions ignore the ascent and descent overrides, so keep an explicit `line-height`, which hides most of the difference. Tools such as Next.js can generate these values.

`crossorigin` on the preload is required even on your own domain. Without it, the file downloads twice.

## 11. Licences

A font file is software, and the licence says what you may do.

- **SIL Open Font License (OFL).** You may use, bundle and change the font. Keep the licence text beside the files, and do not sell the font alone. If the licence names a *Reserved Font Name*, a changed version needs another name, and subsetting may count as a change.
- **Free to use** is not the same as **free to redistribute**. Some free libraries allow use on your site but not a copy in a public repository.
- **Commercial licences** may be separate for desktop, web, app and page views.
- **System fonts.** `system-ui` uses the font already on a device, which is fine. Copying that font file to your server usually is not. Apple licenses San Francisco only for mock-ups of interfaces on its platforms.

Every font in `design-library/fonts` has its `-OFL.txt` file. Copy both. This is general guidance, not legal advice.

## 12. More than one language

Members add seed names in their own languages. In all three of these the word means "seed" or "seeds":

```html
<ul class="names">
  <li lang="ta">விதை</li>
  <li lang="ar" dir="rtl">بذور</li>
  <li lang="si">බීජ</li>
</ul>
<style>
  .names { font-size: 1.5rem; list-style: none; padding: 0; }
  .names :lang(ta) { font-family: "Noto Sans Tamil", sans-serif; line-height: 1.8; }
  .names :lang(si) { font-family: "Noto Sans Sinhala", sans-serif; line-height: 1.8; }
  .names :lang(ar) { font-family: "Noto Naskh Arabic", serif; line-height: 1.8; letter-spacing: 0; }
</style>
```

- **Mark the language.** `lang` chooses the right letter forms, voice for screen readers and hyphenation (WCAG 3.1.1 and 3.1.2). The page needs one, and so does each foreign phrase.
- **The shared fonts are Latin only.** Load a file for each script, with `unicode-range` so others do not download it.
- **More height.** Tamil, Sinhala, Devanagari, Thai and Arabic have marks above and below. A line height of 1.1 cuts them. Never clip headings with `overflow: hidden`.
- **No tracking on joined scripts.** Arabic letters connect. Letter spacing breaks words apart, like cutting a rope.
- **Capitals and italics are Latin ideas.** Most scripts have neither. If your hierarchy depends on capitals, it disappears in translation. Use size, weight and space.
- **Optical size differs.** Different scripts at the same `font-size` can look unequal. Adjust each until they look equal side by side.
- **Direction.** Use `margin-inline-start`, `text-align: start` and grid, so the page mirrors itself for Arabic and Hebrew. Numbers and Latin names inside still run left to right.
- **Length.** German or Tamil labels may be much longer than English, and Chinese much shorter. Leave room, and never set button widths in pixels.
- **Measure.** Chinese, Japanese and Korean lines hold about half as many characters. WCAG's strictest level uses 40 instead of 80.

Ask a reader of each language to look at the result. Broken shaping is invisible to those who cannot read it.

## 13. Common mistakes

| Mistake | How to spot it | Fix |
|---|---|---|
| Too many sizes | List computed sizes. More than seven | Merge neighbours |
| Large type with body spacing | Holes between headline lines | Line height under 1.1, tracking below 0 |
| Fake italic or bold | Letters only lean, or look smeared | Load the real file or change the design |
| Numbers dance | A counter changes width as it runs | `tabular-nums`, after checking the font |
| Pale thin text | Elegant on your screen, lost in sun | Weight 400 or more, 4.5:1 |
| Fonts chosen in a font menu | Specimen looks great, page does not | Test with the real words |
| Tracked capitals above every heading | Same small label on each section | Delete it, or make it say something |

## Exercises

**1.** A designer sets Cormorant Garamond at 16px for body text to look elegant. Users say it is tiny. Use the x-height table to suggest a size that looks like Schibsted Grotesk at 16px.

**2.** Work out a `clamp()` for 32px at 400px wide and 72px at 1200px wide. Is the 2.5 rule respected?

**3.** An article in Figtree has `max-width: 70ch`. Roughly how many characters fit on a line, and what should the value be?

**4.** Give each typeface a job, or remove it: a museum site uses a serif for headings, a sans for text, a second sans for buttons, and a monospaced face for dates.

**5.** A headline has `line-height: 1` and `overflow: hidden` for a reveal effect. What breaks in Sinhala, and what would you change?

### Answers

**1.** 16 × 0.527 / 0.386 = 21.8px. At that size, lines hold a similar number of letters but look much lighter, so check stroke contrast. Better: keep Cormorant for display, and pick a text face.

**2.** Slope = 40 / 800 = 0.05, so 5vw. Start = 32 - 20 = 12px, or .75rem. `clamp(2rem, .75rem + 5vw, 4.5rem)`. The ratio is 2.25, so yes.

**3.** 94 / 65 = 1.45 characters per `ch`. 70 × 1.45 is about 101. For 68 characters use 47ch.

**4.** One answer: serif for headings, sans for text *and* buttons. Remove the second sans, because nobody can see its job. Dates are not code, so use tabular figures from the text sans. The mono face stays only if the museum shows object numbers that must align and be copied.

**5.** Marks above and below the letters are cut off. Give the clipping box padding (about .25em top and bottom) with a matching negative margin, raise the line height for `:lang(si)`, or reveal with opacity instead.

## Checklist

- [ ] Each typeface has a written job.
- [ ] Tested with real words, real names and awkward characters.
- [ ] Four to six sizes, with one brave jump.
- [ ] Body lines counted: 45 to 75 characters.
- [ ] Line height and tracking tighten as size grows.
- [ ] All `clamp()` values contain `rem` and stay within 2.5 times. Checked at 200% zoom.
- [ ] Numbers in columns align.
- [ ] No fake bold or italic.
- [ ] One or two preloaded files, matched fallback, no visible jump.
- [ ] Licence files are present.
- [ ] `lang` is set. Other scripts have a font, height and no tracking.

## Sources

Opened, directly or during the project's research: [WCAG 1.4.12 text spacing](https://github.com/w3c/wcag/blob/main/guidelines/sc/21/text-spacing.html) and [1.4.8 visual presentation](https://github.com/w3c/wcag/blob/main/guidelines/sc/20/visual-presentation.html) (standard); [GOV.UK layout](https://github.com/alphagov/govuk-design-system/blob/main/src/styles/layout/index.md), [Carbon typography](https://github.com/carbon-design-system/carbon-website/blob/main/src/pages/elements/typography/overview.mdx), [Apple HIG, typography](https://developer.apple.com/design/human-interface-guidelines/typography) and [web.dev font best practices](https://github.com/GoogleChrome/web.dev/blob/main/src/site/content/en/fast/font-best-practices/index.md) (platform guidance); [Apple fonts licence](https://developer.apple.com/fonts/); [MDN browser data for `@font-face`](https://github.com/mdn/browser-compat-data/blob/main/css/at-rules/font-face.json), [`text-wrap-style`](https://github.com/mdn/browser-compat-data/blob/main/css/properties/text-wrap-style.json) and [`text-box-trim`](https://github.com/mdn/browser-compat-data/blob/main/css/properties/text-box-trim.json).

Reported from abstracts or summaries, not opened in full: [Dyson's review of line length, 2004](https://gwern.net/doc/design/typography/2004-dyson.pdf); [Wallace and others 2022 on individual reading speed](https://jeffhuang.com/papers/Readability_TOCHI22.pdf); [WCAG 1.4.4 resize text](https://www.w3.org/WAI/WCAG21/Understanding/resize-text.html); [Barvian on fluid type and zoom](https://smashingmagazine.com/2023/11/addressing-accessibility-concerns-fluid-type); [OddBird on the 2.5 limit](https://oddbird.net/2025/08/26/type-visual); [OFL FAQ](https://openfontlicense.org/ofl-faq/).

x-heights, character counts, figure widths and fallback values were measured from the shared font files in Chromium for this chapter. Sizes, line heights, tracking and pairing advice are craft convention.
