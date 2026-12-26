# Colour

## In short

- Find colours in the subject first. Then tune them in OKLCH, which separates lightness, strength and hue.
- Lightness does most of the work. If the page fails in grey, new hues will not save it.
- Build in this order: ground, text, muted text, main accent, supporting field, status, charts, dark theme.
- 60:30:10 is a decorating habit, not a law. Use it to ask "does one colour lead, and is the accent rare?" Tools often need 90:9:1. Posters can be 85% accent.
- Name colours by job (`--text-muted`), not by look (`--purple-600`).
- Standard limits (WCAG 2.2 AA): text 4.5:1, large text 3:1, control edges and chart marks 3:1. Never round up.
- Equal OKLCH lightness is not equal contrast. Always calculate the ratio.
- A dark theme is a second design: raised surfaces get lighter, and accents get lighter and less strong.
- Never let hue be the only signal. Around one man in twelve of northern European descent has some form of colour blindness.
- "Blue means trust" and "red buttons sell more" are not reliable rules.

## 1. The problem

The Pennock Seed Library, our made-up example, asks for a colour scheme. A quick answer is green, because of plants. A pale green page, a mid green button, a dark green heading. It is harmless and it could belong to a bank, a salad bar or a recycling firm.

Then the practical problems start. The mid green button with white text is hard to read. The "returned" status is also green, so it looks like a button. The dark theme is made by inverting everything, and now the greens glow.

These are three separate problems: **meaning** (is it ours?), **function** (does each colour have one job?) and **legibility** (can people read it?). We will solve them in that order. First you need a way to talk about colour with numbers.

## 2. What a colour is made of

Every colour on a screen can be described by three qualities.

- **Lightness**: how close it is to white or black.
- **Chroma**: how strong or colourful it is. Grey has none. A traffic light has a lot.
- **Hue**: the family, such as red, yellow or blue. It is an angle on a wheel.

Beginners choose by hue. Experienced designers think about lightness first, because lightness creates shape and legibility. The proof is any black and white film.

### Why hex and HSL are not enough

`#cb1e1c` tells a screen how much red, green and blue light to make. It tells you nothing about how light it looks.

HSL seems to help, since it has a lightness value. But that value is arithmetic, not perception:

| CSS | HSL lightness | Real lightness (OKLCH L) | Contrast with white |
|---|---|---|---|
| `hsl(60 100% 50%)` yellow | 50% | 0.968 | 1.07:1 |
| `hsl(240 100% 50%)` blue | 50% | 0.452 | 8.59:1 |

Same number, opposite results. Yellow text on white is invisible, and blue is very clear. If you build a palette with equal HSL lightness, some buttons will be readable and others will not.

### OKLCH from zero

OKLCH is a way to write colours that is closer to how we see. It was published by Björn Ottosson in 2020 and is part of CSS. You write:

```css
color: oklch(0.54 0.205 28);
/*           L    C     H
   L: 0 is black, 1 is white
   C: 0 is grey. Most screens stop somewhere between 0.05 and 0.3, depending on L and H
   H: angle. About 30 red, 60 orange, 90 yellow, 145 green, 200 cyan, 265 blue, 310 purple, 350 pink */
```

Now you can change one quality and leave the others alone. Want a hover colour? Lower L a little. Want a calm background from the same family? Raise L and cut C.

**The shape of the possible.** You cannot have every strength at every lightness. Screens run out at different places. These are the highest chroma values for normal (sRGB) screens, which we calculated:

| L | Red 29 | Yellow 90 | Green 145 | Cyan 200 | Blue 264 |
|---|---|---|---|---|---|
| 0.3 | 0.124 | 0.062 | 0.096 | 0.052 | 0.209 |
| 0.5 | 0.205 | 0.102 | 0.157 | 0.085 | 0.281 |
| 0.7 | 0.191 | 0.143 | 0.220 | 0.119 | 0.156 |
| 0.9 | 0.052 | 0.128 | 0.195 | 0.126 | 0.048 |

Read the columns. Yellow is strongest when light, blue when dark. That is why a "dark yellow" looks brown or olive, and a "bright light blue" looks washed out. You are not choosing badly. The colour does not exist.

If you ask for a colour outside the range, the browser gives a nearby one, and the result may surprise you. Keep C inside the range, or check the colour on a normal screen. Wide-gamut (P3) screens can show more. Treat this as an extra, never as something the design needs.

OKLCH also has limits. It is a good model, not perfect vision. And it does not promise contrast. These five colours have the same L (0.62) and C (0.12), and their contrast with white still runs from 3.45 to 3.86. **All five fail for normal text.**

As a first guess for text on white, with moderate chroma, start at L 0.55 or lower. In our tests of five hues the limit for 4.5:1 lay between 0.55 and 0.58. Then calculate the real ratio.

## 3. Find the palette in the subject

People seem to like colours partly because of the things they connect with them. Palmer and Schloss call this the ecological valence theory: we like the blue of clear water and dislike the brown of rot. So a colour that comes from something good in the subject arrives with meaning attached.

Collect before you choose. For the seed library, ten minutes of looking gives:

| Source | Colour | Feeling |
|---|---|---|
| Runner bean seed, the most surprising object here | Lilac and pink with black speckles | Strange, precious |
| Runner bean flower | Scarlet | Urgent, summer |
| Bean leaf in shade | Deep blue-green | Steady |
| Beetroot juice | Dark purple | Rich |
| Brown paper packet | Tan | Expected, safe |
| Soil | Near black | Heavy |

Now reject the obvious. Green page and tan paper is what any garden brief would produce. The bean seed is the discovery. Hardly anyone expects a garden site to be lilac, and every member who has shelled a runner bean will recognise it.

A test: can you finish the sentence "it is this colour because..." without using "clean", "modern" or "premium"?

## 4. Build it, step by step

### Step 1: the ground

The *ground* is the colour behind everything. It covers the most area, so it sets the mood more than the accent does. Large areas also look stronger than small samples, so use very little chroma.

Seed lilac: `oklch(0.945 0.022 312)`, which is `#f2e9f8`. Chroma 0.022 is enough to notice beside white, and quiet enough to read on.

You need two or three *surfaces*. Move L in small steps and keep the hue.

### Step 2: text

Not black by default. Take the ground's hue family, and go very dark: `oklch(0.24 0.055 322)`, `#2b152f`. It is the beetroot. Contrast on the ground is 14.21:1. It reads as black, but belongs to the page.

Then one muted text colour for less important words: `#654e6c`, 6.21:1. Aim for 5.5 or more, not 4.5, because this colour will also be used on darker surfaces, where the ratio falls.

### Step 3: the accent

The *accent* marks what people can do or must notice. Scarlet from the flower: `oklch(0.54 0.205 28)`, `#cb1e1c`. White on it gives 5.61:1.

Look at what happens in different places:

| Accent used as text on | Ratio | Result |
|---|---|---|
| Raised surface `#fcf9fe` | 5.37 | Passes |
| Ground `#f2e9f8` | 4.75 | Passes, just |
| Sunken surface `#e7daf0` | 4.19 | **Fails** |
| Green field `#184b31` | 1.79 | **Fails badly** |

So write a rule beside the colour: *scarlet text on ground and raised only; never on the green field*. A palette without rules for pairs is only half made.

### Step 4: the supporting field

A second colour for large blocks: the leaf, `oklch(0.37 0.07 158)`, `#184b31`, with its own pale text `#e4f8e7` at 9.03:1. On this field, buttons take the ground colour and dark text.

### Step 5: lines and controls

A decorative hairline can be faint: `#cec2d6`, 1.44:1. But the border that shows "this is an input" must reach 3:1 against its surroundings (WCAG 1.4.11). That needs a second, darker line: `#8b7893`, 3.41:1 on the ground. Many designs have only the faint one, so their form fields are nearly invisible to some people.

### Step 6: status

*Status colours* say success, warning or error. The accent here is red, and errors are usually red. Two ways out: move the error colour away in hue and depth (`#96233f`), or show errors with an icon, a clear sentence and a border. We do both. If your accent and your error look alike, people will read buttons as problems.

### Name by job

```css
:root {
  color-scheme: light dark;

  --ground:    light-dark(#f2e9f8, #18111a);
  --raised:    light-dark(#fcf9fe, #231a26);
  --text:      light-dark(#2b152f, #eee8f3);
  --text-muted:light-dark(#654e6c, #b3a5bb);
  --line:      light-dark(#cec2d6, #44384a);  /* decoration only */
  --edge:      light-dark(#8b7893, #85738d);  /* controls: at least 3:1 */
  --field:     light-dark(#184b31, #18412c);
  --on-field:  light-dark(#e4f8e7, #d8efdc);
  --accent:    light-dark(#cb1e1c, #f3715a);
  --on-accent: light-dark(#ffffff, #290c08);
}
```

These are *semantic tokens*: names that describe a job. The word `on` means "text placed on this colour". A component says `background: var(--accent)`, and never learns which red it was. When the theme changes, everything follows. If components used `--red-600`, the dark theme would contain a lie, or need a rewrite.

`light-dark()` picks the first value in light mode and the second in dark mode. It works in current browsers.

## 5. 60:30:10, honestly

The rule says: 60% main colour, 30% second colour, 10% accent. It comes from interior decorating. Think walls, furniture, cushions. We found no experiment that tests it, for rooms or for screens. Claims that it comes from the golden ratio are stories.

It survives because it contains two good ideas:

1. **Unequal amounts.** One colour leads. Three equal thirds look like a flag.
2. **Rarity creates emphasis.** The accent works because it is scarce. That is the *popping out* from chapter 1.

### Three screens, measured

We built three screens for the seed library with the same palette and counted the pixels at 1280 by 800. Pixel counts put each soft text edge with its nearest colour, so read them as close estimates.

```text
A. Home page                 B. Returns desk            C. Swap day poster page
+-----------+--------+       +--------------------+     +--------------------+
| lilac     | green  |       | near white         |     | scarlet            |
| Big dark  | sow    |       | table, 12 rows     |     |                    |
| headline  | this   |       | [one lilac row]    |     |                    |
| [scarlet] | week   |       |        [scarlet]   |     | HUGE white words   |
+-----------+--------+       +--------------------+     +--------------------+
```

| Screen | Largest | Second | Accent | Dark text |
|---|---|---|---|---|
| A. Home | Lilac 60.5% | Green 31.6% | Scarlet 1.0% | 6.9% |
| B. Desk | Near white 90.3% | Lilac 7.7% | Scarlet 0.5% | 0.8% |
| C. Poster | Scarlet 84.2% | White and lilac 15.7% | None separate | 0.1% |

**A follows the rule for the large areas, yet the accent is 1%, not 10%.** One button is enough. If scarlet covered 10% of this screen, it would be a 320 by 320 block, and it would beat the headline.

**B breaks the rule, correctly.** Staff read this table for hours. A third of the screen in green would tire them and carry no information. One lilac row and one red date say "look here". (The remaining 0.6% was counted as green, but no green was used. It is the soft edges of letters.)

**C turns the rule upside down.** The accent becomes the room. It is a page for one event, seen once, with one message. The action must now be something other than scarlet, so the button is lilac with dark text.

So the numbers are not the rule. This is:

> Decide which colour is the room. Decide what is rare. Give the rare colour to the thing that matters most.

### When to leave 60:30:10

- **Work tools**: about 90% neutral. Colour is for state and exceptions.
- **Photography**: the pictures already hold many colours. Use a neutral frame and one accent, or none.
- **Campaigns, posters, covers**: one colour may take nearly everything.
- **Data screens**: count interface colours and chart colours separately.
- **Playful brands**: several strong colours can share the page if one background and one text colour stay fixed.

### Measure your own page

```js
// share.cjs   Usage: node share.cjs https://example.test/   (needs Playwright)
const { chromium } = require('playwright');
const TOKENS = { ground: '#f2e9f8', raised: '#fcf9fe', text: '#2b152f',
                 field: '#184b31', accent: '#cb1e1c' };
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(process.argv[2]);
  await page.evaluate(() => document.fonts.ready);
  const png = (await page.screenshot()).toString('base64');
  const canvasPage = await browser.newPage();      // a clean page, so no site policy can block us
  const shares = await canvasPage.evaluate(async ([png, tokens]) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + png;
    await img.decode();
    const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height });
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const px = ctx.getImageData(0, 0, c.width, c.height).data;
    const list = Object.entries(tokens).map(([name, hex]) =>
      [name, ...[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))]);
    const count = {};
    for (let i = 0; i < px.length; i += 4) {
      let best, min = Infinity;                    // nearest token wins this pixel
      for (const [name, r, g, b] of list) {
        const d = (px[i] - r) ** 2 + (px[i + 1] - g) ** 2 + (px[i + 2] - b) ** 2;
        if (d < min) { min = d; best = name; }
      }
      count[best] = (count[best] || 0) + 1;
    }
    for (const k in count) count[k] = (count[k] / (px.length / 4) * 100).toFixed(1) + '%';
    return count;
  }, [png, TOKENS]);
  console.log(shares);
  await browser.close();
})();
```

Use the result to start a conversation, not to pass a test. "Our accent covers 14%" is a good reason to look again.

## 6. Ramps

A *ramp* is one hue in many lightness steps. You need one when a product has hover states, tints, borders and charts. A small site may never need it. Do not make eleven steps of five colours because systems you admire have them.

The naive way holds chroma still and lowers L. It fails at both ends, because the strength is not available there. Chroma must rise towards the middle and fall towards the ends. Here is scarlet, hue 28:

| Step | L | C | Hex | With white | Typical job |
|---|---|---|---|---|---|
| 1 | 0.97 | 0.013 | `#fef2f0` | 1.09 | Tinted area |
| 2 | 0.93 | 0.034 | `#fee0db` | 1.24 | Selected row |
| 3 | 0.87 | 0.066 | `#fdc5bc` | 1.51 | Soft border |
| 4 | 0.79 | 0.112 | `#fa9e92` | 2.02 | Decoration |
| 5 | 0.70 | 0.165 | `#f47062` | 2.86 | Accent in a dark theme |
| 6 | 0.62 | 0.210 | `#ea3d35` | 4.02 | Large shapes |
| 7 | 0.54 | 0.205 | `#cb1e1c` | 5.61 | Button, link |
| 8 | 0.46 | 0.172 | `#a21917` | 7.81 | Pressed |
| 9 | 0.38 | 0.135 | `#7a1713` | 10.71 | Text on step 1 |
| 10 | 0.30 | 0.095 | `#541410` | 14.14 | Strong text |

Step 6 looks like the natural button colour, and white text on it fails at 4.02. This is why so many vivid buttons are illegible: the most exciting step is often one step too light.

With real pigments, shadows shift hue. You can do the same by turning a yellow ramp towards orange as it darkens, from hue 95 to about 70, so it becomes amber instead of olive.

For small changes let CSS do the work:

```css
.button { background: var(--accent); color: var(--on-accent); }
.button:hover { background: oklch(from var(--accent) calc(l - .05) c h); }
```

Check the new pair too. Lowering L helps white text and hurts dark text.

## 7. Contrast in practice

The *contrast ratio* compares the light coming from two colours. It runs from 1:1 (identical) to 21:1 (black on white).

| What | Minimum | Rule |
|---|---|---|
| Text under 24px, or under about 18.5px bold | 4.5:1 | WCAG 1.4.3, AA |
| Larger text | 3:1 | WCAG 1.4.3, AA |
| Control edges, icons with meaning, chart marks | 3:1 | WCAG 1.4.11, AA |
| Long reading, older readers | 7:1 is a good target | WCAG 1.4.6, AAA |

Disabled controls, pure decoration and logos are exempt. 4.499 fails.

Newer methods such as APCA try to model reading better, especially on dark backgrounds. They can help you tune. They are not the current standard, and the next WCAG has not chosen a method.

**Text on pictures.** Measure the worst spot, not the average. The reliable options are, in order: put the text beside the picture; put it on a solid panel; or darken the picture under the text with a gradient strong enough to pass at its weakest point.

**Colour blindness.** The common forms make reds, greens and browns look alike. We simulated two colours of equal lightness, `#bd4238` red and `#38853e` green, for one common form. They became `#827634` and `#7d7343`, nearly the same. Two defences: make lightness differ, and add a second signal such as a word, icon, line style or position (WCAG 1.4.1 requires this).

## 8. Dark themes

Ask first if you need one. It suits dim rooms, long evening use, media and personal taste. For people with normal vision, dark text on light usually reads slightly better, especially when small. Some people with low vision do better with dark. If you offer both, let people choose.

A dark theme is not an inversion. Physical expectations change:

- **Raised means lighter.** In light themes a shadow lifts a card. On a dark ground shadows hardly show, so the surface itself gets lighter: 0.19, then 0.235, then 0.28.
- **Pure black is rarely right.** White on `#000` is 21:1, and many people see letters glow or smear. Our text on ground is 15.40:1.
- **Accents rise in lightness and drop in chroma.** Scarlet moves from L 0.54, C 0.205 to L 0.70, C 0.165. On the darkest ground it has 6.45:1.
- **The text on the accent may flip.** White on the lighter scarlet gives under 3:1. So `--on-accent` becomes very dark: 6.36:1. This is the most forgotten part.
- **Pictures** may need slightly less brightness, and logos may need a second version.

## 9. Gradients done well

A *gradient* moves from one colour to another. The browser makes the in-between colours, and the method matters. Middle colour between `#2f5bd8` blue and `#f2c230` yellow, measured in Chromium:

| Method | Middle | What you see |
|---|---|---|
| `in srgb` (the default for hex colours) | `#908e84` | Grey mud |
| `in oklab` | `#8e98a3` | Cleaner, still grey |
| `in oklch` | `#00b895` | Strong green |

None is what a beginner expects. In sRGB and OKLab the path is a straight line, and a line between opposites crosses grey. OKLCH walks around the hue wheel, so blue reaches yellow through green.

So the real rule is about the journey:

- **Stay near.** Move 20 to 60 degrees in hue, and let lightness do the rest. Sunsets do this.
- **Going far? Name the stops.** Choose the colours you want to pass through, and do not leave it to the maths.

```css
.dusk {
  background: linear-gradient(in oklch 170deg,
    #2b152f 0%, #7a1f4e 45%, #cb1e1c 75%, #edb345 100%);
}
```

A good gradient describes something: light falling across a wall, depth of water, temperature on a scale. A bad one decorates an area because nobody decided what goes there. That is why purple to blue became the sign of an undirected page. Ask what the light source is. If there is no answer, use a flat colour.

If you see bands in a long dark gradient, shorten the distance, or increase the difference between the ends. Text on a gradient must pass at its weakest point.

## 10. Colour for charts

Charts need their own colours, because the job is different: tell things apart, or show an amount.

| Data | Use | Example |
|---|---|---|
| Separate groups | Different hues *and* different lightness, up to about six | Beans, peas, squash |
| Low to high | One hue, light to dark | Days to germination |
| Below and above a midpoint | Two hues, pale in the middle | Warmer or colder than average |
| One thing matters | Grey for all, accent for one | This year against ten others |

The last row is the most underused, and often the best.

**Brand colours are not automatically chart colours.** We tested ours. For one form of red-blindness, the scarlet and the dark green are almost the same (distance 0.057 in OKLab, where normal vision has 0.307). A chart with red and green lines would be unreadable for those people. So for three groups we use green `#184b31`, mauve `#ab7cc7` and ochre `#a68023`. All reach 3:1 on the raised surface, and every pair stays more than 0.2 apart in both simulations. Scarlet is kept for "look here", always with a label.

Write names directly beside lines where you can. A legend makes people match colours from memory. See chapter 11 for the charts themselves.

## 11. Myths and culture

**"Blue means trust."** Many banks are blue, so blue looks like a bank. That is familiarity, not a property of blue. Blue also means cold, sadness and default.

**"Red buttons convert better."** Famous tests changed a green button to red on a page that was already green. The button became the only thing of its colour. The likely lesson is contrast with the surroundings.

**"Warm colours advance, purple is royal, yellow makes people hungry."** Such lists treat colour as a dictionary. Meaning depends on the object, shade, setting and person.

What does research suggest? A study by Jonauskaite and colleagues with people from 30 countries is reported to show that many links between colour words and feelings are broadly shared, and that country and language still shift them. So there are common tendencies, plus local differences. Some that matter in practice:

- White is linked with weddings in many Western countries, and with mourning in parts of Asia.
- Red may signal danger, luck, celebration or a political party. In Chinese stock charts red commonly means a rise, and in many Western ones a fall.
- Green has religious meaning in many Muslim communities, and national meaning in several countries.
- Combinations carry more than single colours. Two innocent colours can be a football club, a party or a flag.

These are pointers, not rules. If you design for a place you do not know, show the palette to people who live there and ask what it reminds them of.

## 12. Common mistakes

| Mistake | How to spot it | Fix |
|---|---|---|
| Accent everywhere | Count scarlet items per screen. More than two or three | Keep it for the main action and one exception |
| Pretty pairs that fail | Accent on accent, muted on tinted | Table of allowed pairs with ratios |
| Tint too strong | The page looks pink after a minute | Halve the chroma of the ground |
| Everything mid-lightness | In grey, the page is one tone | Spread L: one very light, one very dark |
| Stock framework colours | The accent is a well-known default hex | Take a colour from the subject |
| Status by colour only | In grey you cannot tell late from fine | Add the word |

## Exercises

**1.** A button is `oklch(0.62 0.21 28)` with white 16px text. Does it pass? Give two fixes.

**2.** A clinic wants "calm" and suggests pale blue. Suggest a better way to begin.

**3.** Your home page measures 45% white, 28% blue, 27% orange. What do you check first?

**4.** In a dark theme your cards have the same colour as the ground and a black shadow. Why do they disappear?

**5.** You need a gradient from deep green `#184b31` to scarlet. What is the danger, and what would you do?

### Answers

**1.** No. It is ramp step 6: 4.02:1. Lower L to 0.54 (5.61:1), or make the text at least 24px, or 18.5px bold, where 3:1 is enough. The first is better, because the rule survives smaller screens.

**2.** Ask what calm looks like in *this* place: the view from the waiting room, the wood of the desk, the uniform. Collect six real colours, then choose. Calm may come more from space and low chroma than from blue.

**3.** Which colour is the room, and which is rare. Orange and blue compete at nearly equal area. Decide whether orange marks actions. If so, reduce it to actions only.

**4.** On a dark ground there is little light for a shadow to remove. Raise the card's lightness by about 0.04 to 0.05 and drop the shadow.

**5.** The hues are far apart, so the middle becomes brown in sRGB (`#723527`) or runs through olive and orange in OKLCH. Avoid it: use a hard edge between two flat areas, or fade each to the dark text colour.

## Checklist

- [ ] Every main colour has a source in the subject, written down.
- [ ] The page works in grey.
- [ ] One colour is the room. The accent appears two or three times per screen at most.
- [ ] Tokens are named by job, and each surface has an `on` colour.
- [ ] Every allowed pair has a calculated ratio. Forbidden pairs are listed.
- [ ] Control edges reach 3:1.
- [ ] Error and accent cannot be confused.
- [ ] Dark theme: raised is lighter, `on-accent` checked again.
- [ ] Gradients describe something and avoid grey middles.
- [ ] Charts tested for colour blindness and labelled in words.

## Sources

Opened, directly or during the project's research: WCAG source texts for [1.4.3](https://github.com/w3c/wcag/blob/main/guidelines/sc/20/contrast-minimum.html), [1.4.11](https://github.com/w3c/wcag/blob/main/guidelines/sc/21/non-text-contrast.html), [1.4.1](https://github.com/w3c/wcag/blob/main/guidelines/sc/20/use-of-color.html) and [relative luminance](https://github.com/w3c/wcag/blob/main/guidelines/terms/20/relative-luminance.html) (standard); [CSS Color 4 source](https://github.com/w3c/csswg-drafts/blob/main/css-color-4/Overview.bs) (standard); [MDN browser data for colour](https://github.com/mdn/browser-compat-data/blob/main/css/types/color.json); [Radix, understanding the scale](https://github.com/radix-ui/website/blob/main/data/colors/docs/palette-composition/understanding-the-scale.mdx), [Carbon colour](https://github.com/carbon-design-system/carbon-website/blob/main/src/pages/elements/color/overview.mdx) and [Apple HIG, colour](https://developer.apple.com/design/human-interface-guidelines/color) (platform guidance).

Reported from abstracts, summaries or general knowledge, not opened in full: [Ottosson on OKLab](https://bottosson.github.io/posts/oklab/); [Palmer and Schloss 2010](https://pmc.ncbi.nlm.nih.gov/articles/PMC2889342); [Jonauskaite and others 2020](https://doi.org/10.1177/0956797620948810); [Livingetc on 60:30:10](https://www.livingetc.com/advice/is-the-60-30-10-rule-outdated) (convention); [NN/g on dark mode](https://www.nngroup.com/articles/dark-mode/); [Material dark theme](https://m2.material.io/design/color/dark-theme); [Roselli on WCAG 3 contrast, April 2026](https://adrianroselli.com/2026/04/wcag3-contrast-as-of-april-2026.html). The colour blindness share and the cultural examples are widely stated general knowledge, not checked against a source here.

Contrast ratios, chroma limits and pixel shares were calculated for this chapter. Colour blindness was simulated with the Machado, Oliveira and Fernandes 2009 matrices at full strength. A simulation is an estimate, not a person's experience.
