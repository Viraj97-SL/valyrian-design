# Themes

## In short

- 40 themes and 22 dark companions. Values are in [assets/themes.json](../assets/themes.json). The CSS file is generated from it.
- See them on a working page in [assets/theme-explorer.html](../assets/theme-explorer.html). It has mood filters, a search box, a contrast readout and a copy button.
- Start from the **subject**, not from the adjective. "Which of these places is my product like?" is a better question than "which one is elegant?"
- Take one theme and change at least three things, one of which must be the signature detail. The recipe is below.
- All text pairs are at least 4.5:1. Control edges and chart colours are at least 3:1. Chart colours are measured on `--surface-raised`, so place charts there.
- Text on `--surface-raised` uses the `-raised` tokens. In Flag locker the wrong token gives white text on white. Mixing desk and Light box also have opposite surfaces.
- Colours by other people, such as Nord or the daisyUI themes, are kept apart in [open-themes.md](open-themes.md), with credit and measured results.
- If no theme fits, write your own origin first. A theme without one is only a set of colours.

## What a theme is

A **design token** is a named value, such as `--primary`. A **theme** is a full set of tokens that were chosen together. The page's CSS mentions only the names, so changing the theme changes the page without touching the layout.

```html
<html data-theme="tide-table" data-scheme="auto">
<link rel="stylesheet" href="fonts/fonts.css">
<link rel="stylesheet" href="themes.css">
```

```css
body   { background: var(--surface); color: var(--on-surface); font-family: var(--font-text); }
h1     { font-family: var(--font-display); font-weight: var(--display-weight);
         font-stretch: var(--display-stretch); letter-spacing: var(--display-tracking);
         line-height: var(--display-leading); }
.panel { background: var(--surface-raised); color: var(--on-surface-raised);
         border: var(--border-width) solid var(--line-raised);
         border-radius: var(--radius-m); padding: var(--space-5); box-shadow: var(--shadow); }
.panel small { color: var(--muted-raised); }
button { background: var(--primary); color: var(--on-primary); }
```

`data-scheme` can be left out (base theme), `dark` (companion) or `auto` (follow the reader's system). It has no effect on themes without a companion.

### The tokens

| Group | Tokens | Rule |
|---|---|---|
| Surfaces | `surface`, `surface-raised` | Two levels are enough for most pages. |
| Text | `on-surface`, `muted`, `link`, and the same with `-raised` | Match the token to the surface under it. |
| Lines | `line`, `line-raised` | Decoration only. They are faint and not checked. |
| Controls | `control`, `control-raised` | Edges of fields and buttons. At least 3:1, as WCAG 2.2 asks for parts people need to see. |
| Fills | `primary`, `accent`, `danger`, `success`, each with an `on-` partner | Fills, not text colours. Text on them uses the partner. |
| Charts | `chart-1` to `chart-6` | Use in order. Neighbours were chosen to stay apart under simulated red-green colour blindness. Label bars directly as well. |
| Type | `font-display`, `font-text`, `display-weight`, `display-tracking`, `display-leading`, `display-stretch`, `text-weight` | Tracking is for headlines of 40px or more. Divide it by about 2.5 for small headings. |
| Shape | `radius-s`, `-m`, `-l`, `border-width`, `shadow` | |
| Space | `density`, and `space-1` to `space-8` made from it | One number makes the whole page tighter or looser. |
| Motion | `duration-fast`, `duration`, `ease` | Both durations become 0 when the reader asks for reduced motion. |

## Why the origin comes first

Suppose two people design a booking page. One starts from "premium, calm". The other starts from "the desk where a perfumer sits, with light coming through brown glass". The first must invent every decision, and the easiest inventions are the ones everybody has seen: cream, thin serif, gold. The second can look things up. What shape is the shelf? How full are the bottles? What colour is the light? The answers belong together, because they come from one place.

That is why each theme below has an origin, and why the origin is a thing and not a mood. When you hit a question the theme does not answer, such as what an empty state looks like, return to the origin and ask it.

We know of no research that proves this method. It is a working convention, and you can judge it by the result.

## How to adapt a theme so it does not look like a preset

A preset is recognisable when someone keeps everything and changes the logo. Work through these in order. The early ones matter most.

1. **Change the composition.** The explorer uses four hero arrangements for all 40 themes. Your page should have its own, built around your content. The same colours in a new structure look new. New colours in the same structure look like a template.
2. **Replace the signature detail.** Each theme has one. Keep its idea and make it from your own subject.
3. **Move the ground.** Shift its hue by 5 to 15 degrees, or its lightness by 2 to 4 points, towards a photograph you will actually use.
4. **Change one typeface**, if your words ask for it. See [font-pairings.md](font-pairings.md). Set your real headline before deciding.
5. **Set the density for the task.** 0.8 for lookup tools, 1 for most pages, 1.3 for a few objects with room round them.
6. **Remove something.** Most pages do not need both primary and accent.
7. **Measure again.** Every colour change can break a pair.

### Worked example: from Tide table to a bakery's oven times

The brief: a village bakery posts when each bread comes out of the oven. The job is a lookup, so Tide table is a good parent although the subject is not the sea.

| Token | Tide table | Oven times | Why |
|---|---|---|---|
| `surface` | `#dfeae9` | `#e9e4e6` | Flour on a steel bench: grey with a trace of pink, not cream. |
| `on-surface` | `#0e2742` | `#2b1a1e` | The dark of the oven door. 13.16:1 |
| `primary` | `#0e3a63` | `#7a2415` | Brick. White on it is 10.04:1 |
| `accent` | `#ffd22e` | `#f2a93b` | The lamp that says a batch is ready. Dark text `#2b1500` on it is 8.68:1 |
| Signature | Tide curve | Oven temperature through the night, 02:00 to 09:00 | Same idea: the biggest shape is real data. |
| Kept | Narrow figures, square corners, density 0.8 | | They serve the lookup. |

Nobody would name Tide table as the source, and the reasons can be explained to the baker.

## Choosing quickly

| If the page is mostly | Look first at |
|---|---|
| Looking things up | Tide table, Rock section, Polling station, Mussel shed |
| Checking and controlling | Instrument tray, Mixing desk |
| Pictures as evidence | Light box, Moth trap, Sun print |
| Reading | Press proof, Herbarium, Slate board, Moth trap |
| One object or booking | Glove counter, Perfume organ, Luthier, Lacquer room, Tempering slab |
| Fun with a deadline | Lido, Sweet counter, Night bus, Tin toy, Marigold market |
| Growing and eating | Orchard ledger, Tea terrace, Lemon grove, Saffron sorting, Olive press, Beetroot cellar |
| Making and building | Pattern shop, Brick kiln, Plaster wall, Flat pack |
| Clubs and contests | Snooker hall, Dahlia show, Flag locker |
| A quiet landscape | Salt pan, Wash-house |
| A short loud message | High-vis, Flag locker, Safelight, Forecourt |
| Daily work or care | Wash-house, Orchard ledger, Pattern shop |

## The themes

The 60:30:10 split is a starting sketch from interior decorating. No study we found tests it. Use it to see whether one thing leads.

### Safelight (`safelight`)

Dark, bold. Bricolage Grotesque with Familjen Grotesk. Density 1.1. No companion.

| surface | raised | text | primary | accent |
|---|---|---|---|---|
| `#5c0d0b` | `#390605` | `#ffe4d6`, 11.41:1 | `#ffd9c4`, label 12.84:1 | `#ffa51f`, label 8.70:1 |

- **Origin.** The lamp in a black-and-white darkroom. Photographic paper barely responds to deep red, so everything in the room is seen in one colour, and the only pale thing is the sheet in the tray.
- **Use it when.** The subject is seen in low light and pictures matter: a darkroom, a small cinema, a night event.
- **Not when.** Long reading, health or money. A full red field raises the pulse and hides error states, which are pink here for that reason.
- **Split.** 60 deep red, 30 near-black red for trays and panels, 10 paper white and amber. Amber is the lamp: one use per screen.
- **Signature detail.** A strip that goes from pale to dark in equal steps, like a test strip. It can be a progress bar, a set of image tiles or a time line.
- **Make it yours.** Tint your photographs to a red duotone so they share the room. For a cinema, move the hue from 27 towards 15 and swap the test strip for a row of seats.

### Tide table (`tide-table`)

Light, technical. Sofia Sans Condensed with Instrument Sans. Density 0.8. Dark companion: Night watch.

| surface | raised | text | primary | accent |
|---|---|---|---|---|
| `#dfeae9` | `#f7fbfa` | `#0e2742`, 12.31:1 | `#0e3a63`, label 11.11:1 | `#ffd22e`, label 10.72:1 |

- **Origin.** The small yearly booklet sold in harbour shops: times and heights of high and low water, set tight in narrow figures so a month fits a page that lives in a coat pocket.
- **Use it when.** People look something up, quickly, often outdoors or in a hurry.
- **Not when.** The page has only a few words. The narrow face and tight spacing need real data to hold.
- **Split.** 60 sea grey, 30 white sheet, 10 navy and buoy yellow. Yellow marks the one row that matters today.
- **Signature detail.** A curve that is also the data. Let the largest shape on the page be a real plot of the reader's own numbers.
- **Make it yours.** Replace the curve with the rhythm of your subject: train frequency, daylight, opening hours. For an inland subject, take the ground towards grey-green and yellow towards the colour of your own markers.

### Orchard ledger (`orchard-ledger`)

Light, quiet, craft. Besley with Literata. Density 1. Dark companion: Shed by lamplight.

| surface | raised | text | primary | accent |
|---|---|---|---|---|
| `#e4edd3` | `#f8fbef` | `#1d3320`, 11.21:1 | `#9c1f2b`, label 7.45:1 | `#e0a526`, label 7.54:1 |

- **Origin.** The tally book kept in a packing shed: green ruled paper, one line per tree row, the count of full crates in the right-hand column and apple red for anything that needs attention.
- **Use it when.** Records kept by a small group: harvests, stock, club accounts, community projects.
- **Not when.** High-pressure or luxury products. The ruled paper feels homely.
- **Split.** 60 ledger green, 30 page, 10 apple red. Russet gold only for "not yet".
- **Signature detail.** Tally marks drawn as five-bar gates, used as the actual count.
- **Make it yours.** Change what is counted and draw that instead of apples. Keep the double red rule on the right edge of tables, and choose the ruling colour from your own stationery.

### Pattern shop (`pattern-shop`)

Light, bold, industrial. Archivo alone. Density 1.05. Dark companion: Black sand.

| surface | raised | text | primary | accent |
|---|---|---|---|---|
| `#c6beb0` | `#e4dfd5` | `#191714`, 9.70:1 | `#8a2015`, label 8.45:1 | `#f2b705`, label 9.80:1 |

- **Origin.** Before iron is poured, a wooden pattern is pressed into sand. Pattern makers paint the wood in flat colours that tell the moulder which faces will be machined and where the cores sit, so the colour is an instruction.
- **Use it when.** The product is heavy, made or measured: castings, tools, building work.
- **Not when.** Delicate, medical or intimate subjects. The outlines and hard shadow are loud.
- **Split.** 60 sand, 30 pale sand panels, 10 oxide red and yellow. Black outlines count as ink.
- **Signature detail.** Colour as an instruction: each colour has a written meaning and a key on the page.
- **Make it yours.** Write your own three-line colour key first ("red: we cut this face"). Then remove any colour that has no line in the key. Halve the border width for denser screens.

### Night bus (`night-bus`)

Dark, playful. Big Shoulders with Figtree. Density 0.95. No companion.

| surface | raised | text | primary | accent |
|---|---|---|---|---|
| `#1c2160` | `#2a3080` | `#eef0ff`, 12.91:1 | `#ffd640`, label 11.88:1 | `#ff6b5e`, label 6.67:1 |

- **Origin.** The top deck after midnight: ink-blue windows, patterned seats, a red bell push on every pole and the route name glowing yellow on the blind at the front.
- **Use it when.** People are out late and need one answer: when, where, which way.
- **Not when.** Daytime work tools with hours of reading, or anything that wants to look sober.
- **Split.** 60 ink blue, 30 seat blue, 10 blind yellow and bell red. Yellow is only for the route or time you came for.
- **Signature detail.** The destination blind: a dark rounded bar with one line of yellow, large, at the top.
- **Make it yours.** Draw your own seat fabric. Pick two shapes from the place you serve and repeat them on a 40px grid. Change the blind to your vehicle, venue board or departure sign.

### Herbarium (`herbarium`)

Light, editorial, quiet. Cormorant Garamond with Source Serif 4. Density 1.25. Dark companion: Closed press.

| surface | raised | text | primary | accent |
|---|---|---|---|---|
| `#e8dcdd` | `#f6f0ef` | `#2a2130`, 11.56:1 | `#41562b`, label 7.72:1 | `#7d2a5e`, label 8.88:1 |

- **Origin.** A plant press opened after two weeks. The blotting paper has gone a soft grey pink, the leaves have kept a brownish green, and petals have bled a little purple into the sheet.
- **Use it when.** Essays, plant or nature subjects, slow collections with captions.
- **Not when.** Dashboards. Cormorant is fragile below 24px and the spacing is wide.
- **Split.** 60 blotter pink grey, 30 mounting sheet, 10 leaf green and petal purple.
- **Signature detail.** Paper tape: small pale strips, slightly rotated, that hold a picture down.
- **Make it yours.** Use your own specimens, photographed flat from above on white. For a museum of tools or insects, keep the tape and labels and take the primary from the oldest object.

### Lido (`lido`)

Light, bold, playful. Unbounded with Onest. Density 1.1. Dark companion: Night swim.

| surface | raised | text | primary | accent |
|---|---|---|---|---|
| `#5fd3dc` | `#ffffff` | `#04293a`, 8.55:1 | `#d11f3a`, label 5.29:1 | `#ffe14a`, label 12.04:1 |

- **Origin.** An open-air pool on the first warm Saturday. The blue is paint on concrete, not sky; the lane ropes are red and white; the towels on the wall are every other colour.
- **Use it when.** Physical fun, families, a short season, a clear price.
- **Not when.** Dense data on the ground itself. Turquoise carries headlines well and paragraphs badly, so put long text on white panels.
- **Split.** 60 pool blue, 30 white, 10 lane red and towel yellow.
- **Signature detail.** The lane rope: a line of round floats, red and white in pairs, used as a divider.
- **Make it yours.** Make the rope from your own object: beads, tennis balls, buttons. For an ice rink, lighten the ground and turn off the bounce in the easing.

### Polling station (`polling-station`)

Light, civic, quiet. Schibsted Grotesk alone. Density 1.1. Dark companion: Hall at dusk.

| surface | raised | text | primary | accent |
|---|---|---|---|---|
| `#ffffff` | `#fbe3ea` | `#141414`, 18.42:1 | `#141414`, label 18.42:1 | `#007a6c`, label 5.24:1 |

- **Origin.** A school hall used for voting. Black notices on white paper, a pencil on a string, and coloured ballot papers so that two votes on one day cannot be mixed up.
- **Use it when.** Everybody must be able to use it, on any device, at any age, possibly worried.
- **Not when.** You need to sell a mood. It refuses to.
- **Split.** 60 white, 30 ballot pink panels, 10 black and pencil green. Pink means "this is the form you fill in".
- **Signature detail.** One panel colour per task, so two processes on one site cannot be mixed up.
- **Make it yours.** Give each service its own paper colour and keep everything else fixed. Change the typeface to your organisation's own if it has one. Leave the 2px black panel edge.

### Glove counter (`glove-counter`)

Light, luxury, quiet. Gloock with Hanken Grotesk. Density 1.4. No companion.

| surface | raised | text | primary | accent |
|---|---|---|---|---|
| `#cfc9cd` | `#e6e2e4` | `#25141b`, 10.79:1 | `#5a1023`, label 12.20:1 | `#8a5a12`, label 5.91:1 |

- **Origin.** A glove shop with a wall of shallow drawers. Dove-grey kid leather, tissue paper, a dark red lining you see only when the cuff turns back, and a brass stud the size of a lentil.
- **Use it when.** One craft, few products, a price that needs trust.
- **Not when.** Big catalogues or discounts. The wide spacing wastes the reader's time there.
- **Split.** 60 dove grey, 30 tissue, 10 oxblood. Brass is for studs: small marks and one secondary button.
- **Signature detail.** A drawer: panels that open to show a dark red lining, with a single brass dot as the handle.
- **Make it yours.** Replace leather with your own material and photograph it so close that you see the grain. The lining colour should come from the inside of your real product.

### Perfume organ (`perfume-organ`)

Dark, luxury. Ysabeau alone. Density 1.35. No companion.

| surface | raised | text | primary | accent |
|---|---|---|---|---|
| `#17332c` | `#0f241f` | `#e6f0e4`, 11.60:1 | `#d3dc9a`, label 11.07:1 | `#e2a65a`, label 7.99:1 |

- **Origin.** The curved, tiered desk where a perfumer works, with hundreds of small brown and green bottles in reach. Light comes through the liquids, so the colour is always glass first and contents second.
- **Use it when.** Evening, senses, one booking at a time.
- **Not when.** You are using it only because the product is expensive. Without glass, liquid or low light the green has no reason.
- **Split.** 60 bottle green, 30 deeper green, 10 pale absinthe and amber.
- **Signature detail.** Shapes that are partly filled, each to a different level, with real stock or strength shown by the level.
- **Make it yours.** Fill the bottles with your own colours: wine, ink, honey. For a listening room, turn the curved shelf into rows of record spines and keep the very light type.

### Sweet counter (`sweet-counter`)

Light, playful, bold. Anybody with Figtree. Density 1.15. Dark companion: Liquorice.

| surface | raised | text | primary | accent |
|---|---|---|---|---|
| `#ffa9c8` | `#fff2f6` | `#3d0924`, 9.31:1 | `#6a1140`, label 10.91:1 | `#c6e84e`, label 9.72:1 |

- **Origin.** Glass jars behind a shop counter: pear drops, humbugs, lime chews. You point, they are weighed on a brass scale, and they leave in a striped paper bag.
- **Use it when.** Toys, parties, snacks and anything that should make someone grin.
- **Not when.** Bad news, long forms, or adults who came to complain.
- **Split.** 60 candy pink, 30 pale pink, 10 blackcurrant and lime.
- **Signature detail.** Things piled up in a container, slightly uneven, so a number becomes a heap.
- **Make it yours.** Pile up your own object. If the brand is not for children, drop the radius to 6px and the easing to a plain curve. The width of the type then does the work alone.

### Rock section (`rock-section`)

Light, technical. Instrument Sans alone. Density 0.85. Dark companion: Core store.

| surface | raised | text | primary | accent |
|---|---|---|---|---|
| `#e3e2ee` | `#f8f8fc` | `#211b3a`, 12.77:1 | `#7a2f80`, label 8.24:1 | `#57b8a4`, label 6.83:1 |

- **Origin.** A geological cross-section: a slice through the ground where every layer has an agreed colour and pattern, and a thin line labelled with a number is a fault.
- **Use it when.** Maps, layers, research tools, anything with depth and categories.
- **Not when.** There are fewer than three categories. The layers then become decoration.
- **Split.** 60 lilac grey, 30 white, 10 violet and mineral green. The six layer colours are data and sit outside the count.
- **Signature detail.** Stacked bands with one clean break where they no longer line up.
- **Make it yours.** Order the layers by something true in your data. Patterns (dots, dashes) must repeat what the colour says, so the figure works in greyscale.

### High-vis (`high-vis`)

Light, bold, civic. Archivo alone. Density 0.95. No companion.

| surface | raised | text | primary | accent |
|---|---|---|---|---|
| `#d8f01c` | `#ffffff` | `#10141f`, 14.36:1 | `#10141f`, label 16.40:1 | `#ff6a13`, label 6.64:1 |

- **Origin.** The jacket of a road crew: fabric dyed to be seen in rain and at dusk, a band of silver tape, and black print because nothing else reads on it.
- **Use it when.** A short, urgent, physical message: a closure, a crew call, a protest.
- **Not when.** Anything read for more than two minutes. The yellow is tiring by design.
- **Split.** 60 fluorescent yellow, 30 white, 10 black and cone orange. Silver is only for the tape.
- **Signature detail.** The reflective band: a grey gradient between two orange edges, crossing the full width.
- **Make it yours.** Use the local jacket colour, as crews differ in many places. For an events crew, print the job name across the band as it would be on the back of a jacket.

### Press proof (`press-proof`)

Light, editorial. Newsreader alone. Density 1.1. No companion.

| surface | raised | text | primary | accent |
|---|---|---|---|---|
| `#e7e8e6` | `#fbfbfa` | `#161618`, 14.70:1 | `#b00058`, label 7.03:1 | `#ffd800`, label 12.77:1 |

- **Origin.** The sheet a printer pulls to check colour before the run. Everything that matters sits outside the picture: crop marks, a strip of ink patches, and somebody’s correction in magenta.
- **Use it when.** Writing and pictures about making, culture or argument.
- **Not when.** The content is thin. Crop marks around three sentences look like fancy dress.
- **Split.** 60 machine grey, 30 proof paper, 10 magenta and yellow. Magenta is the editor speaking.
- **Signature detail.** A correction drawn by hand over the finished work: one loop, one crossed-out word.
- **Make it yours.** The marks must mean something. Show a real edit, a real colour bar for your own images, or leave them out. Swap magenta for your second ink colour.

### Wash-house (`wash-house`)

Light, quiet. Funnel Display with Onest. Density 1.25. Dark companion: Drying room.

| surface | raised | text | primary | accent |
|---|---|---|---|---|
| `#d9e3f7` | `#f4f7fe` | `#17204f`, 12.00:1 | `#2538a6`, label 9.56:1 | `#f3c6b4`, label 10.02:1 |

- **Origin.** Before optical brighteners, a small bag of blue pigment went into the last rinse to make white linen look whiter. This is that rinse: pale blue that reads as clean, with the full pigment kept for one thing.
- **Use it when.** Care, home, health admin, planning by tired people.
- **Not when.** You need excitement or authority. It is gentle all the way through.
- **Split.** 60 rinse blue, 30 linen white, 10 full pigment. Skin pink only for a gap that someone should fill.
- **Signature detail.** Cloth on a line: panels hung from pegs with a soft wavy lower edge.
- **Make it yours.** Hang up what your users recognise: rotas, prescriptions, bibs. If blue already belongs to a competitor, keep the method: a very pale rinse and the same pigment at full strength.

### Luthier (`luthier`)

Light, craft, bold. Young Serif with Red Hat Display. Density 1.1. Dark companion: Ebony.

| surface | raised | text | primary | accent |
|---|---|---|---|---|
| `#efc070` | `#fbe6bd` | `#2b1206`, 10.44:1 | `#6e2310`, label 10.01:1 | `#1f5a55`, label 7.91:1 |

- **Origin.** A violin maker’s bench. Fresh spruce is honey-coloured, the varnish turns it amber coat by coat, and the ebony fingerboard is the only true black in the room.
- **Use it when.** A workshop, a repair, a lesson, wood, coffee, anything warmed by hand.
- **Not when.** Precise software or cold storage. Honey colour makes interfaces look old if there is no material behind it.
- **Split.** 60 spruce, 30 pale shavings, 10 varnish red and bench green. Near-black is for ink only.
- **Signature detail.** One large, exact drawing of the object, cropped until the curves become the layout.
- **Make it yours.** Draw your own instrument or tool from a photograph you took, and let its curve set the picture crop. For coffee, move the hue five degrees towards red and lower the lightness.

### Slate board (`slate-board`)

Dark, civic, quiet. Familjen Grotesk with Literata. Density 1.1. No companion.

| surface | raised | text | primary | accent |
|---|---|---|---|---|
| `#38464a` | `#445458` | `#f1f3ee`, 8.77:1 | `#f4c9d6`, label 10.89:1 | `#bfe0f2`, label 10.51:1 |

- **Origin.** A roofing-slate writing board from a village school. The stone is grey-green, never black; chalk is soft and slightly dusty; the coloured sticks were rationed, so each one meant something.
- **Use it when.** Teaching and public learning, step by step, with diagrams.
- **Not when.** A product that wants to look new, or a page with no explaining to do.
- **Split.** 60 slate, 30 lighter slate, 10 chalk pink and blue. Coloured chalk marks parts of a diagram, never decoration.
- **Signature detail.** A drawing made in front of you: rough-edged lines, labelled by hand, built in order.
- **Make it yours.** Draw the first diagram your teacher would draw. Keep it to three chalks. The wooden frame is a shadow token, so remove it with one line if the page is not about a school.

### Flag locker (`flag-locker`)

Dark, bold, playful. Syne with Schibsted Grotesk. Density 1. No companion.

| surface | raised | text | primary | accent |
|---|---|---|---|---|
| `#0a44c2` | `#ffffff` | `#ffffff`, 8.01:1 | `#ffd500`, label 11.73:1 | `#e3122a`, label 4.78:1 |

- **Origin.** The rack of pigeonholes on a ship’s bridge where signal flags are kept rolled. Five colours only, chosen because they can be told apart at a distance, on cloth, in bad light.
- **Use it when.** A confident launch, a club, a course, a brand that can stand next to five strong colours.
- **Not when.** Long documents. Put long text on the white panels.
- **Split.** 60 cobalt, 30 white, 10 yellow and red. This is the theme where the two surfaces are opposites, so use the raised tokens.
- **Signature detail.** A code made of simple shapes, where each shape has a published meaning.
- **Make it yours.** Design your own set of nine signs with two colours each and give them real meanings. Do not reuse signal flags to spell something at random, because sailors can read them.

### Sun print (`sun-print`)

Dark, craft, quiet. Source Serif 4 with DM Sans. Density 1.2. No companion.

| surface | raised | text | primary | accent |
|---|---|---|---|---|
| `#14496e` | `#0c3350` | `#ebf5fb`, 8.59:1 | `#f3f9fd`, label 12.32:1 | `#f2d06b`, label 10.82:1 |

- **Origin.** A cyanotype left on a windowsill. Paper brushed with iron salts turns Prussian blue wherever sun reaches it, and stays white under the leaf that was lying there. The picture is made by what got in the way.
- **Use it when.** The subject leaves a trace: plants, tools, tides, handwriting.
- **Not when.** You need several status colours on one screen. Blue swallows green and grey.
- **Split.** 60 Prussian blue, 30 deeper blue, 10 paper white. Straw yellow is the sun: one use.
- **Signature detail.** A white silhouette with one soft edge, where the leaf lifted off the paper.
- **Make it yours.** Lay your own objects on a sheet and draw round them. For a coastal subject, use weed and rope in place of garden stems.

### Brick kiln (`brick-kiln`)

Light, bold, craft. Chivo alone. Density 1. Dark companion: Fired down.

| surface | raised | text | primary | accent |
|---|---|---|---|---|
| `#d9825a` | `#fbeae0` | `#2a0f06`, 6.23:1 | `#5a1a0c`, label 13.22:1 | `#10606a`, label 7.23:1 |

- **Origin.** The outside wall of a kiln while it cools. Every brick came from the same clay, yet the ones nearest the fire are dark and glassy and the ones by the door are pale, so the wall records its own heat.
- **Use it when.** Something is built up from many equal pieces, or gets better by being heated.
- **Not when.** A screen already full of food photographs. The ground competes with them.
- **Split.** 60 brick, 30 unfired clay, 10 burnt red. Copper glaze green only for the second action.
- **Signature detail.** A running bond: rows of blocks, each row shifted by half, with one missing where the reader should look.
- **Make it yours.** Photograph a wall near you and take the ground from its middle bricks. Change the bond too, because brick patterns differ by region.

### Saffron sorting (`saffron-sorting`)

Light, craft, editorial. Crimson Pro with Karla. Density 1.1. Dark companion: Before sunrise.

| surface | raised | text | primary | accent |
|---|---|---|---|---|
| `#c3aee0` | `#f6f1fc` | `#24123f`, 8.47:1 | `#a3180f`, label 7.79:1 | `#ffb81c`, label 9.99:1 |

- **Origin.** A long table on an October morning, heaped with crocuses picked before sunrise. Hands pull three red threads from each flower and let the violet petals fall. Most of the heap is waste, and the small red pile is the crop.
- **Use it when.** A little of something rare is separated from a lot of something ordinary.
- **Not when.** Technical products. Violet with software reads as an old gradient habit, even when it is flat.
- **Split.** 60 petal violet, 30 pale cloth, 10 thread red. Yellow is pollen: a dot, not a panel.
- **Signature detail.** Threes. Three red strokes mark a list item, a rating or a step.
- **Make it yours.** Swap the crocus for your own crop and take the ground from the part that is thrown away.

### Salt pan (`salt-pan`)

Light, quiet. Urbanist alone. Density 1.3. Dark companion: Pan at dusk.

| surface | raised | text | primary | accent |
|---|---|---|---|---|
| `#f4b09b` | `#fff5f0` | `#3a1420`, 8.86:1 | `#0d5a6e`, label 7.76:1 | `#8f1d4f`, label 8.54:1 |

- **Origin.** Shallow ponds beside the sea, seen from above. As water leaves, each pond turns a different pink because of the algae that like that much salt, until the last one is scraped into white heaps.
- **Use it when.** The subject changes slowly and is best seen from a distance.
- **Not when.** Forms with many errors. Red messages sit too close to the ground.
- **Split.** 60 pond pink, 30 salt white, 10 sea teal and algae red.
- **Signature detail.** Plots of unequal size in one family of colour, divided by thin pale banks.
- **Make it yours.** Trace the real plots from a map of your place. For a cold coast, move the ground towards grey pink and keep the teal.

### Tea terrace (`tea-terrace`)

Light, bold, craft. Gabarito with Karla. Density 1.1. Dark companion: Withering loft.

| surface | raised | text | primary | accent |
|---|---|---|---|---|
| `#8fbb5c` | `#f2f8e6` | `#14280c`, 7.04:1 | `#1d4a1c`, label 10.25:1 | `#f2683c`, label 5.99:1 |

- **Origin.** A hillside cut into steps and planted so closely that the bushes read as ribs. Only the top two leaves and a bud are picked, so the pickers leave a pale line behind them as they go.
- **Use it when.** Growing, picking, walking, or anything that comes in rows on a slope.
- **Not when.** Claims about being environmentally friendly without evidence. Strong green makes readers suspicious.
- **Split.** 60 leaf green, 30 pale bud, 10 deep leaf and a picker’s orange scarf.
- **Signature detail.** Contour ribs: parallel curves that hold the content on each step.
- **Make it yours.** Use the contour lines of your own ground from an open map. For vines, turn the curves into straight rows and shift the green towards yellow.

### Beetroot cellar (`beetroot-cellar`)

Dark, bold, craft. League Gothic with Work Sans. Density 1. No companion.

| surface | raised | text | primary | accent |
|---|---|---|---|---|
| `#4b1038` | `#330a26` | `#fde8ef`, 12.55:1 | `#cfe07f`, label 10.50:1 | `#ff9067`, label 7.90:1 |

- **Origin.** Winter roots packed in sand under the house. Cut one open and it has rings, light and dark, one for each spurt of growth, and the juice colours the board, the knife and both hands.
- **Use it when.** Strong flavours, late hours and people who do not mind stained fingers.
- **Not when.** Beauty, health or children’s products. The colour is close to blood in bad light.
- **Split.** 60 beet purple, 30 cellar dark, 10 dill green and carrot orange.
- **Signature detail.** Rings from a cut root, cropped so that only a quarter shows.
- **Make it yours.** Slice your own ingredient, photograph the cut face and use its rings. Red cabbage gives folds in place of circles.

### Forecourt (`forecourt`)

Dark, bold, civic. Wix Madefor Display alone. Density 1. No companion.

| surface | raised | text | primary | accent |
|---|---|---|---|---|
| `#0c5960` | `#083f45` | `#e9fbf8`, 7.50:1 | `#ffffff`, label 11.61:1 | `#ff6d5c`, label 6.77:1 |

- **Origin.** A filling station seen from an empty road at one in the morning. The canopy is a slab of white light held up by nothing you notice, the walls are petrol green, and one red hose hangs in its cradle.
- **Use it when.** People stop briefly, on the way to somewhere else, and need one thing.
- **Not when.** Slow reading or anything with a natural, handmade story.
- **Split.** 60 petrol green, 30 darker green, 10 white light. Red is the hose: the one thing to pick up.
- **Signature detail.** The canopy: one wide, bright bar at the top that everything else stands under.
- **Make it yours.** Draw the roof of your own stop: a kiosk, a ferry shelter, a charging bay. For electric charging, change the hose red to the colour of your real cable.

### Flat pack (`flat-pack`)

Light, industrial. Antonio with Work Sans. Density 0.95. Dark companion: Container at night.

| surface | raised | text | primary | accent |
|---|---|---|---|---|
| `#c99f72` | `#f3e2cc` | `#1f1408`, 7.47:1 | `#1f1408`, label 18.07:1 | `#c4201a`, label 5.88:1 |

- **Origin.** A brown carton leaning in a hallway. Everything you need to know is printed on the side in one ink: which way is up, how heavy it is, how many people should lift it.
- **Use it when.** Things are moved, stacked, counted or put together.
- **Not when.** Craft or eco products that only want to look natural. Cardboard has become a costume for that.
- **Split.** 60 board brown, 30 pale inner liner, 10 black print. Red is the tape.
- **Signature detail.** Handling marks: up, fragile, two people. Each one must be true for this page.
- **Make it yours.** Draw your own three marks for your own rules. If the boxes are white, take the ground from the tape instead.

### Instrument tray (`instrument-tray`)

Light, technical, quiet. Geist alone. Density 0.9. Dark companion: Night theatre.

| surface | raised | text | primary | accent |
|---|---|---|---|---|
| `#93cdbf` | `#eefaf6` | `#06302b`, 8.00:1 | `#07433c`, label 11.18:1 | `#9c4a00`, label 6.18:1 |

- **Origin.** Steel tools laid on a folded green cloth in the order they will be needed. The cloth is that green because it rests eyes that have been looking at red, and an empty place in the row is noticed at once.
- **Use it when.** Order matters and a missing item must be seen.
- **Not when.** You want warmth first. It is calm, and it is also clinical.
- **Split.** 60 cloth green, 30 pale steel, 10 dark green. Iodine brown marks what needs a check.
- **Signature detail.** A row of exact outlines with one left empty.
- **Make it yours.** Lay out your own tools: a baker’s, a tattooist’s, a diver’s. Draw the outline of each and let the outline be the empty state.

### Lemon grove (`lemon-grove`)

Light, playful. Fraunces with Plus Jakarta Sans. Density 1.15. Dark companion: Grove after dark.

| surface | raised | text | primary | accent |
|---|---|---|---|---|
| `#fbee86` | `#fffdee` | `#23300a`, 11.79:1 | `#1f5a2c`, label 8.21:1 | `#ff8261`, label 7.40:1 |

- **Origin.** Rows of trees under straw mats on a warm terrace. The fruit is ripe for months, so the same branch carries blossom, green lemons and yellow ones, and the crates below are lined with blue paper.
- **Use it when.** Something fresh, sharp and a bit silly is for sale.
- **Not when.** Long documents. Yellow behind a whole page tires the eye.
- **Split.** 60 lemon skin, 30 pith, 10 leaf green. Coral is blossom: small and rare.
- **Signature detail.** A cut slice, drawn exactly: eight or nine segments, never a smiley sun.
- **Make it yours.** Use a different fruit and count its segments. For limes, move the ground to green and the action to dark blue paper.

### Snooker hall (`snooker-hall`)

Dark, playful, civic. Bebas Neue with Manrope. Density 1. No companion.

| surface | raised | text | primary | accent |
|---|---|---|---|---|
| `#14683f` | `#0d4a2c` | `#effbf0`, 6.40:1 | `#ffd84a`, label 11.58:1 | `#ff8d8d`, label 8.26:1 |

- **Origin.** Twelve tables in a room with no windows. Each one is an island of lit green cloth under a long shade, and the balls are worth points by colour, so the score is on the table for anyone who can read it.
- **Use it when.** There is a score, a turn and a next player.
- **Not when.** Finance or gambling with real money. Green cloth promises a flutter.
- **Split.** 60 cloth, 30 cushion shadow, 10 yellow ball. Other ball colours carry their points and nothing else.
- **Signature detail.** Colour as score: a row of balls with the value of each written beside it.
- **Make it yours.** Take the counters from your own game. For darts, keep the lamp and swap cloth green for sisal and wire.

### Plaster wall (`plaster-wall`)

Light, quiet, craft. Epilogue alone. Density 1.25. Dark companion: Second coat.

| surface | raised | text | primary | accent |
|---|---|---|---|---|
| `#e2b9a6` | `#faeee8` | `#2c1a16`, 9.25:1 | `#1f3f9c`, label 9.33:1 | `#3d4a4f`, label 9.16:1 |

- **Origin.** A room on the day the plasterer leaves. The wall is pink while it is wet and pales from the edges, and somebody has snapped a line of blue chalk across it to show where the shelf will go.
- **Use it when.** Work in progress is worth showing: before, during, after.
- **Not when.** You need energy. The room is quiet because nobody lives in it yet.
- **Split.** 60 wet plaster, 30 dry plaster, 10 chalk blue. Trowel grey only for tools.
- **Signature detail.** The chalk line: one straight blue rule across the full page, slightly dusty, that everything aligns to.
- **Make it yours.** Choose the line your trade really draws: a mason’s string, a tailor’s wax, a surveyor’s spray. Let that set the action colour.

### Mussel shed (`mussel-shed`)

Light, technical. Host Grotesk alone. Density 0.95. Dark companion: Lamps on.

| surface | raised | text | primary | accent |
|---|---|---|---|---|
| `#a3b3cb` | `#eef2f8` | `#101c30`, 8.01:1 | `#15233f`, label 15.62:1 | `#ff8a3d`, label 7.63:1 |

- **Origin.** Ropes come up from the bay thick with shells and are stripped over a steel table. Outside, blue going to black. Inside, a pale lining and flesh of a loud orange, which is how you know it is good.
- **Use it when.** Weights, tides, batches and dates matter as much as looks.
- **Not when.** Beach holidays. This coast is a place of work.
- **Split.** 60 shell blue, 30 lining white, 10 blue-black. Orange is what you came for.
- **Signature detail.** A shell pair, closed or open. Closed is accepted, open is thrown out.
- **Make it yours.** Use your own catch and its inside colour. The uneven corner radius comes from the shell, so change it with the animal.

### Moth trap (`moth-trap`)

Dark, quiet, editorial. EB Garamond with Commissioner. Density 1.2. No companion.

| surface | raised | text | primary | accent |
|---|---|---|---|---|
| `#353029` | `#464036` | `#f4eddf`, 11.22:1 | `#d6c6ff`, label 10.38:1 | `#e9c46a`, label 9.86:1 |

- **Origin.** A white sheet, a lamp and a stack of egg boxes in a dark garden. By two in the morning the sheet is covered with wings the colours of bark, ash and lichen, and every one is counted and let go.
- **Use it when.** Patient looking is the point and most of the subject is brown.
- **Not when.** A shop. Nothing here says buy.
- **Split.** 60 bark, 30 lighter bark, 10 lamp violet. Straw yellow marks a rare find.
- **Signature detail.** Mirror symmetry: one half drawn, the other half reflected, with a small honest difference.
- **Make it yours.** Replace moths with the brown things you study: fungi, seeds, potsherds. Keep the lamp and move the ground to their own brown.

### Lacquer room (`lacquer-room`)

Dark, luxury, bold. Bodoni Moda with DM Sans. Density 1.35. No companion.

| surface | raised | text | primary | accent |
|---|---|---|---|---|
| `#b32815` | `#2b0c08` | `#fff3ea`, 5.96:1 | `#f6d9a8`, label 13.29:1 | `#bfe6dc`, label 11.36:1 |

- **Origin.** Bowls drying in a damp cupboard, because lacquer sets in moist air and not in dry. Thirty thin coats of red over black, sanded between each, until the rim wears through and shows the black again.
- **Use it when.** One set of objects, made slowly, for an occasion.
- **Not when.** Several warnings may appear. Red is taken, so messages must sit on the dark panels.
- **Split.** 60 lacquer red, 30 undercoat black, 10 pale gold. Shell green is inlay: tiny.
- **Signature detail.** The worn rim: a thin dark edge where hands have been, on the parts people touch.
- **Make it yours.** Pick your own coat and undercoat, one bright and one dark, and let the dark show only at edges.

### Dahlia show (`dahlia-show`)

Dark, bold, playful. Plus Jakarta Sans alone. Density 1.05. No companion.

| surface | raised | text | primary | accent |
|---|---|---|---|---|
| `#a3145c` | `#7a0c43` | `#fff0f6`, 6.77:1 | `#ffe15c`, label 10.90:1 | `#ffa27a`, label 8.56:1 |

- **Origin.** A village hall in September with dahlias in green metal cones. The judges measure across the bloom with a ring and look down into it, where the petals are packed in spirals too regular to be believed.
- **Use it when.** Pride, competition and abundance.
- **Not when.** Quiet services, or pages with product photos in mixed colours.
- **Split.** 60 magenta, 30 deeper magenta, 10 yellow. Apricot for a second prize.
- **Signature detail.** A bloom drawn by turning each petal 137.5 degrees from the last, as real flower heads do.
- **Make it yours.** Keep the spiral and change its petal to your object: a feather, a spoon, a sequin. Then take the ground from one real variety.

### Tin toy (`tin-toy`)

Light, playful, bold. Rubik alone. Density 1.05. Dark companion: Under the bed.

| surface | raised | text | primary | accent |
|---|---|---|---|---|
| `#8ccbf2` | `#f7fbff` | `#0b2140`, 9.14:1 | `#c01a1a`, label 6.16:1 | `#ffd21f`, label 11.10:1 |

- **Origin.** A wind-up car printed in four flat inks before the metal was folded. The driver is painted on the window, the bolts are drawn and not real, and the key in the side is the only part that moves.
- **Use it when.** Things wind up, roll, click or can be mended.
- **Not when.** Grown-up trust: money, medicine, law.
- **Split.** 60 toy-box blue, 30 white, 10 red and yellow ink.
- **Signature detail.** Printed detail: draw the bolts, seams and passengers flat, and let one real control move.
- **Make it yours.** Limit yourself to four inks from your own packaging. Print slightly out of register if your product is meant to feel old.

### Olive press (`olive-press`)

Dark, craft, quiet. Literata with Commissioner. Density 1.15. No companion.

| surface | raised | text | primary | accent |
|---|---|---|---|---|
| `#575b22` | `#3e4115` | `#f8f8e1`, 6.66:1 | `#e6ec66`, label 11.93:1 | `#e6bddc`, label 10.10:1 |

- **Origin.** A mill in November, open all night while the picking lasts. Paste is spread on round mats, the mats are stacked and squeezed, and the first oil is cloudy, green and so sharp it makes you cough.
- **Use it when.** A seasonal product with a place, a week and a process.
- **Not when.** Technology. Olive with yellow turns military very quickly.
- **Split.** 60 olive, 30 leaf shade, 10 new oil. Skin purple marks the odd one out.
- **Signature detail.** A stack of round mats, seen from the side, with one drop at the lowest edge.
- **Make it yours.** Draw the machine that makes your product. For cider or wine, keep the stack and change the colour of the drop.

### Mixing desk (`mixing-desk`)

Light, technical, bold. Caveat with Manrope. Density 0.85. No companion.

| surface | raised | text | primary | accent |
|---|---|---|---|---|
| `#b7bec3` | `#20252a` | `#14181b`, 9.49:1 | `#ff7f3a`, label 7.40:1 | `#63cdec`, label 8.82:1 |

- **Origin.** The desk at the back of a hall during a sound check. Grey metal, black strips, rows of sliders with coloured caps, and along the bottom a length of white tape with each singer’s name in marker pen.
- **Use it when.** Many controls, each with a name that changes every night.
- **Not when.** There is nothing to control. Knobs as decoration are a lie.
- **Split.** 60 metal grey, 30 black strips, 10 cap colours. This is a theme with opposite surfaces, so use the raised tokens on panels.
- **Signature detail.** Handwritten tape. The display face is a marker pen, so keep headlines as short as a strip of tape.
- **Make it yours.** Take the cap colours from your own equipment. If your headlines are long, set them in the text face and keep the marker for names that users type.

### Marigold market (`marigold-market`)

Light, bold, playful. Oswald with Karla. Density 1. Dark companion: Lamps lit.

| surface | raised | text | primary | accent |
|---|---|---|---|---|
| `#ffb21a` | `#fff6df` | `#2d1400`, 9.60:1 | `#7d0f3c`, label 10.47:1 | `#0d6b4f`, label 6.49:1 |

- **Origin.** Four in the morning beside a bridge. Marigolds arrive in sacks and leave as garlands sold by the arm’s length, orange and yellow against banana leaves, with the thread always the same dark red.
- **Use it when.** A crowd, an occasion, and things sold by the length or the handful.
- **Not when.** Calm is needed. Orange at this strength shouts from the first pixel.
- **Split.** 60 marigold, 30 pale rice, 10 thread red. Leaf green for the second action.
- **Signature detail.** A garland: one flower repeated along a hanging curve, used as the divider.
- **Make it yours.** String together the thing you sell. The colours of celebration differ by place and faith, so ask someone who celebrates there.

### Tempering slab (`tempering-slab`)

Dark, luxury, craft. Instrument Serif with Hanken Grotesk. Density 1.25. No companion.

| surface | raised | text | primary | accent |
|---|---|---|---|---|
| `#3c2118` | `#2a150e` | `#f9ebe2`, 12.65:1 | `#c8dc9c`, label 10.21:1 | `#f58aa2`, label 7.86:1 |

- **Origin.** Melted chocolate poured on cold marble and worked with a scraper until it thickens. Two degrees decide everything: right, it snaps and shines; wrong, it goes grey by morning.
- **Use it when.** A material changes state and the skill is in the timing.
- **Not when.** Coffee brands by default. Brown and a thin serif is the first idea everybody has there.
- **Split.** 60 chocolate, 30 darker mass, 10 pistachio. Raspberry marks one thing per screen.
- **Signature detail.** The snap: a bar divided into pieces, with one broken off along the line.
- **Make it yours.** Take the two small colours from your own fillings. Mould your own shape in place of the bar.

### Light box (`light-box`)

Light, technical, quiet. Sora alone. Density 1. Dark companion: Lights off.

| surface | raised | text | primary | accent |
|---|---|---|---|---|
| `#e6f3f9` | `#15212b` | `#0f1c26`, 15.27:1 | `#5cc6ee`, label 8.44:1 | `#ffc94d`, label 10.84:1 |

- **Origin.** A panel of cold white light on the wall of a reading room. Films are clipped to it, and what was hidden shows as pale lines on near-black. Nobody looks at the wall, only at the film.
- **Use it when.** The evidence is an image and the text explains one place in it.
- **Not when.** There are no images. Without a film to look at, the page is a white wall.
- **Split.** 60 cold white, 30 film black, 10 cyan. Yellow is the grease-pencil ring round a finding. The surfaces are opposites, so use the raised tokens on films.
- **Signature detail.** A finding: one yellow ring drawn on the film, joined by a thin line to a sentence.
- **Make it yours.** Clip up your own evidence: core scans, leaf veins, engine parts. Keep one ring for each image.

## Dark companions

A dark companion is a second design for the same subject, not an inversion. Three things were done in each:

- The ground keeps the subject's hue at low lightness, so Lido at night is still a pool.
- Raised surfaces are lighter than the ground, because shadows hardly show on dark colours.
- Fills became paler with dark labels, and the status and chart colours were chosen again.

Offer one when people use the product in the dark, or ask for it. The eighteen themes without a companion either are dark already or stop making sense without their light: a high-visibility jacket is a daylight object. If your product needs both modes, choose a theme that has both.

## Changing or adding a theme

1. Edit `assets/themes.json`. It is the only place where values are written.
2. Run `node scripts/build-themes.mjs` from the skill folder. It measures every pair, stops with an error if one fails, and then writes `themes.css` and the list inside the explorer. The same script measures `open-themes.json` and the numbers in `palettes.md`.
3. Run it with `--check` to confirm that nothing is out of date.
4. A new theme also needs sample words and a drawing in `assets/theme-samples.js`, and a section here.

The script checks contrast only. It does not check whether chart colours stay apart for colour-blind readers.

## Common mistakes

- **Using `--accent` for text.** It is a fill. In Tide table, accent on surface is 1.17:1.
- **Using `--muted` on a panel.** Use `--muted-raised`.
- **Theme by mood word.** Luxury does not mean Perfume organ. A luxury garden tool may be closer to Pattern shop.
- **Two themes on one page.** It works for a picker or a clear change of place. Otherwise it looks like two websites.
- **Copying the sample words.** Skerry Harbour and the others are made up to test the type. Remove them.

## Practice

1. A hospital wants an appointment page. Which theme, and which would be a mistake? *Polling station or Wash-house. Safelight would be a mistake: red covers the screen and errors stop standing out.*
2. You put a table straight on Flag locker's cobalt ground. Which text tokens do you use? *`on-surface` and `muted`. On a white panel you would switch to `on-surface-raised` and `muted-raised`.*
3. Write a one-sentence origin for a language school. *Example: "A phrasebook that has been in a back pocket all summer: rounded corners, one folded page, pencil in the margin." It works because you can now draw it.*

## Checklist

- You can say what thing the theme comes from in one sentence.
- The composition is yours and does not match the explorer.
- The signature detail is made from your subject and appears once.
- Each text token matches the surface under it.
- Contrast was measured after the last colour change.
- Only the font files you use are shipped, with their licence files.

## Sources

- [WCAG 2.2](https://www.w3.org/TR/WCAG22/): 4.5:1 for text and 3:1 for controls and graphics (standard).
- Origins describe each subject in general terms and in our own words. Practices differ between countries and periods, so check the details before you build a page about the subject itself. All colours were chosen by eye and then calculated.
