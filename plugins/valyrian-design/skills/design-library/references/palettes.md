# Palettes

## In short

- 60 palettes, each taken from a subject. They hold colour only: no fonts, radius or motion. For complete systems see [themes.md](themes.md).
- Eight roles: ground, raised, ink, muted, primary, on-primary, accent, on-accent.
- Every text pair was calculated and is at least 4.5:1, the WCAG 2.2 AA level for normal text. The ratios are printed and rounded down.
- Text on a filled colour must use its "on" partner. Nothing else was checked, so nothing else is promised. Ink on accent, or primary used as text, needs its own check.
- Choose by subject first and mood second. If nothing here fits your subject, use the method below. That is better than the nearest match.
- Add danger, success and chart colours when the product needs them. Take them from the closest theme, then measure again on your own ground.

## What a palette is

A palette is a set of colours with jobs. A row of five attractive swatches is not one yet, because it does not say which colour is the page, which is the text, and what happens when one sits on another.

Consider a page where you have picked teal, sand, coral and navy. You still have to decide: is the button coral or teal? What colour is its label? What colour is a date under a headline? Each answer made separately drifts from the others. Roles answer all of them once:

| Role | Its job |
|---|---|
| ground | The page. The colour people will remember most, since it covers most area. |
| raised | Panels, cards and form fields that sit on the ground. |
| ink | Main text. |
| muted | Dates, captions and hints. Still text, so it still needs 4.5:1. |
| primary | The main action. |
| on-primary | Text and icons on top of primary. |
| accent | The rare highlight: a badge, a mark, one important number. |
| on-accent | Text and icons on top of accent. |

## Why the values come in two notations

**Hex** is what tools exchange. **OKLCH** describes the same colour with three numbers a person can reason about: lightness (0% black to 100% white), chroma (how strong the colour is, 0 is grey) and hue (an angle, from about 25 for red through 145 for green to 260 for blue).

This makes changes predictable. To darken a hover state, lower the lightness and leave the rest. To calm an accent, lower the chroma. In HSL, the older notation, yellow and blue with the same lightness value look very different in brightness. OKLCH was built to reduce that problem. It does not remove the need to measure: equal OKLCH lightness is not a promise of equal contrast.

## Make your own from a subject

Worked example: a site for a piano tuner.

1. **List ten coloured things in the subject, with no judgement.** Red felt, green felt, brass pins, steel strings, spruce soundboard, black lacquer, ivory-coloured keys, a tuning lever, pencil marks, a dust sheet.
2. **Cross out what everyone would use.** Black and white keys go first.
3. **Pick the ground from something large and quiet.** The dust sheet: a grey-blue cotton, `#d9dfe3`.
4. **Pick the action from something the hand touches.** Red felt, `#9a1b2f`. White on it is 8.16:1.
5. **Pick the accent from something small and bright.** Brass pin, `#d9a62e`. White on brass is only 2.22:1, so its label must be dark: `#241a00` gives 7.72:1.
6. **Make ink and muted from the ground's opposite.** A dark blue-grey `#18222a` gives 12.00:1, and `#4d5b66` gives 5.19:1 for captions.
7. **Try it at real sizes with real words**, then adjust. Small text needs more contrast than you expect, and big areas need less chroma than the swatch had.

## Proportion

Start near 60% ground, 30% raised and ink, 10% primary and accent together. This is a convention from interior decorating. We found no study that tests it. It is a way to notice that three colours are fighting for the same job, not a target to hit.

## Common mistakes

- **Swatch thinking.** All colours get equal area, so nothing leads. Cover the screen with your hand: if you cannot name the main colour, choose one.
- **Muted text below 4.5:1.** This is the pair that fails most often. Measure it on the ground and on the raised colour, because it can pass on one and fail on the other.
- **White text on yellow or orange.** It nearly always fails. Use the dark partner.
- **Using primary for text without checking.** Several primaries here pass on their ground and several do not.
- **Borrowing the palette and nothing else.** The subject also has shapes, textures and words. A palette alone gives a recoloured template.

## Find one by temperament

| Looking for | Try |
|---|---|
| Quiet and pale | Beekeeper’s shed, Graph paper, Alpine hut, Sand yacht, Persimmon orchard, Railway enamel |
| Strong ground | Clay tennis court, Violin rosin, Quarry lake, Weather balloon, School satchel, Cork board |
| Dark | Wet slate roof, Moss garden, Night market awning, Harvest moon, Paper lantern river, Aurora hut, Fig and thyme, Newspaper kiosk |
| Work and tools | Rail ballast, Tailor’s chalk, Rope walk, Tram depot, Herring fleet, Boxing gym |
| Food | Fishmonger’s slab, Cheese cave, Marzipan fruit, Oyster bar, Chilli drying yard, Ice cream van |
| Playful | Carnival float, Kite field, Terrazzo stair, Lido café, Ice cream van |

## The palettes

### Beekeeper’s shed

**Warm, plain.** White paint on hive boxes, smoke, wax and propolis, the dark resin bees use as glue.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#eef0ea` | `oklch(95.2% 0.008 122)` |  |
| raised | `#ffffff` | `oklch(100.0% 0.000 0)` |  |
| ink | `#2a2015` | `oklch(25.2% 0.025 69)` | 13.89 on ground, 15.95 on raised |
| muted | `#63584a` | `oklch(46.7% 0.026 74)` | 6.04 on ground, 6.94 on raised |
| primary | `#7a4a00` | `oklch(45.4% 0.100 68)` |  |
| on-primary | `#fff8e8` | `oklch(98.0% 0.022 87)` | 7.06 on primary |
| accent | `#f0b429` | `oklch(80.4% 0.156 83)` |  |
| on-accent | `#2a1a00` | `oklch(23.3% 0.049 78)` | 9.03 on accent |

White does the work. Wax yellow marks one thing per screen, and propolis brown carries buttons.

### Copper roof

**Civic, weathered.** New copper is pink-brown and turns green over decades. Both stages sit on one roof.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#cfe3da` | `oklch(89.8% 0.025 167)` |  |
| raised | `#eef7f2` | `oklch(96.8% 0.012 162)` |  |
| ink | `#142b26` | `oklch(26.8% 0.031 178)` | 11.15 on ground, 13.69 on raised |
| muted | `#3f5b53` | `oklch(44.6% 0.036 175)` | 5.52 on ground, 6.78 on raised |
| primary | `#1c6656` | `oklch(46.1% 0.076 175)` |  |
| on-primary | `#f2fffa` | `oklch(98.9% 0.015 171)` | 6.63 on primary |
| accent | `#b4552d` | `oklch(56.1% 0.135 42)` |  |
| on-accent | `#ffffff` | `oklch(100.0% 0.000 0)` | 4.90 on accent |

Green is the field and old copper the action. Use new copper where something was changed recently.

### Rail ballast

**Industrial, quiet.** Crushed granite, rusted rail, sleeper oil and the white of a painted mark.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#d5d2d0` | `oklch(86.6% 0.004 56)` |  |
| raised | `#ecebea` | `oklch(94.1% 0.002 0)` |  |
| ink | `#231f1e` | `oklch(24.3% 0.006 34)` | 10.85 on ground, 13.71 on raised |
| muted | `#57504e` | `oklch(43.7% 0.010 37)` | 5.24 on ground, 6.62 on raised |
| primary | `#7b3a22` | `oklch(42.9% 0.098 40)` |  |
| on-primary | `#fff4ee` | `oklch(97.4% 0.014 51)` | 7.86 on primary |
| accent | `#2f4858` | `oklch(38.8% 0.041 237)` |  |
| on-accent | `#ffffff` | `oklch(100.0% 0.000 0)` | 9.59 on accent |

Keep it nearly grey. Rust is the only warm thing on the page.

### Snow survey

**Cold, precise.** Orange poles pushed into snow so depth can be read from a helicopter.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#eaf1f6` | `oklch(95.4% 0.010 239)` |  |
| raised | `#ffffff` | `oklch(100.0% 0.000 0)` |  |
| ink | `#14202b` | `oklch(23.8% 0.027 247)` | 14.48 on ground, 16.51 on raised |
| muted | `#4c5f6e` | `oklch(47.6% 0.034 242)` | 5.80 on ground, 6.62 on raised |
| primary | `#24506f` | `oklch(41.5% 0.071 242)` |  |
| on-primary | `#ffffff` | `oklch(100.0% 0.000 0)` | 8.56 on primary |
| accent | `#f26a1b` | `oklch(68.2% 0.186 45)` |  |
| on-accent | `#1f0b00` | `oklch(17.8% 0.043 56)` | 6.19 on accent |

Large pale areas, one orange mark. If two orange marks are visible, remove one.

### Fishmonger’s slab

**Fresh, brisk.** Crushed ice, wet slate, mackerel backs and a lemon.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#dbe7ea` | `oklch(92.0% 0.013 214)` |  |
| raised | `#f8fcfc` | `oklch(98.8% 0.004 197)` |  |
| ink | `#12242c` | `oklch(24.9% 0.028 228)` | 12.65 on ground, 15.45 on raised |
| muted | `#465b64` | `oklch(45.7% 0.029 226)` | 5.65 on ground, 6.90 on raised |
| primary | `#1f4e5f` | `oklch(39.9% 0.058 225)` |  |
| on-primary | `#f1fbff` | `oklch(98.2% 0.012 224)` | 8.63 on primary |
| accent | `#f5dd3f` | `oklch(89.1% 0.168 100)` |  |
| on-accent | `#2a2500` | `oklch(26.2% 0.055 102)` | 11.22 on accent |

Slate headings on ice. Lemon belongs on price and nothing else.

### Tailor’s chalk

**Crafted, dark.** Navy worsted on the table with chalk lines and pins with coloured heads.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#1e2740` | `oklch(27.7% 0.048 268)` |  |
| raised | `#2a3556` | `oklch(33.6% 0.060 269)` |  |
| ink | `#eef0f4` | `oklch(95.5% 0.006 265)` | 12.96 on ground, 10.56 on raised |
| muted | `#aeb7cc` | `oklch(77.9% 0.032 267)` | 7.35 on ground, 5.99 on raised |
| primary | `#f2f4f8` | `oklch(96.7% 0.006 265)` |  |
| on-primary | `#1e2740` | `oklch(27.7% 0.048 268)` | 13.43 on primary |
| accent | `#ff8f7a` | `oklch(76.6% 0.140 32)` |  |
| on-accent | `#3a0a02` | `oklch(23.3% 0.077 34)` | 7.72 on accent |

Chalk white is the action colour. Pin red marks an adjustment.

### Peat bog

**Dark, earthy.** Cut peat, cotton grass, brown water and sphagnum moss.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#2a211b` | `oklch(25.6% 0.018 55)` |  |
| raised | `#3a2f27` | `oklch(31.5% 0.021 58)` |  |
| ink | `#f0ead9` | `oklch(93.7% 0.023 91)` | 13.12 on ground, 10.81 on raised |
| muted | `#bfb19c` | `oklch(76.6% 0.033 78)` | 7.49 on ground, 6.17 on raised |
| primary | `#c4cf6a` | `oklch(82.5% 0.126 114)` |  |
| on-primary | `#23270a` | `oklch(26.1% 0.047 116)` | 9.13 on primary |
| accent | `#e39a6b` | `oklch(74.8% 0.108 53)` |  |
| on-accent | `#2f1303` | `oklch(22.6% 0.053 50)` | 7.48 on accent |

Moss is bright because the ground is so low. Give it small areas.

### Post van

**Bold, civic.** Red panels, black tyres, white lettering and the pale blue of an air mail sticker.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#c8161d` | `oklch(53.1% 0.206 27)` |  |
| raised | `#ffffff` | `oklch(100.0% 0.000 0)` |  |
| ink | `#ffffff` | `oklch(100.0% 0.000 0)` | 5.85 on ground |
| muted | `#ffe3e0` | `oklch(93.8% 0.031 25)` | 4.82 on ground |
| ink on raised | `#3a0507` | `oklch(22.7% 0.082 25)` | 17.43 on raised |
| muted on raised | `#7a3336` | `oklch(42.0% 0.099 20)` | 8.91 on raised |
| primary | `#ffffff` | `oklch(100.0% 0.000 0)` |  |
| on-primary | `#8f0b11` | `oklch(41.4% 0.162 27)` | 9.44 on primary |
| accent | `#bfe0f7` | `oklch(89.0% 0.047 238)` |  |
| on-accent | `#0a2a40` | `oklch(27.4% 0.055 243)` | 10.73 on accent |

Full red ground with white panels. Read the pairing note: panel text must be dark.

### Desert observatory

**Night, scientific.** White domes before dawn, a pink band above the horizon, sodium lamps far away.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#1b2036` | `oklch(25.0% 0.042 273)` |  |
| raised | `#282f4d` | `oklch(31.4% 0.055 273)` |  |
| ink | `#f1eef6` | `oklch(95.4% 0.011 303)` | 14.00 on ground, 11.40 on raised |
| muted | `#b0b4cf` | `oklch(77.6% 0.039 279)` | 7.86 on ground, 6.40 on raised |
| primary | `#f3b7a6` | `oklch(83.0% 0.074 36)` |  |
| on-primary | `#3a1208` | `oklch(24.5% 0.066 35)` | 9.55 on primary |
| accent | `#ffd27a` | `oklch(88.5% 0.118 83)` |  |
| on-accent | `#2e1d00` | `oklch(24.6% 0.051 78)` | 11.41 on accent |

The pink is the horizon: use it as a thin band or one button, never a wash.

### Rhubarb shed

**Tender, odd.** Forced rhubarb grown in the dark: hot pink stems, acid yellow leaves, candlelight.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#f7d9e0` | `oklch(91.2% 0.034 2)` |  |
| raised | `#fff5f6` | `oklch(97.8% 0.011 10)` |  |
| ink | `#3b0f1c` | `oklch(24.7% 0.070 6)` | 12.55 on ground, 15.45 on raised |
| muted | `#74404e` | `oklch(43.9% 0.074 3)` | 6.17 on ground, 7.59 on raised |
| primary | `#a3123f` | `oklch(46.4% 0.175 12)` |  |
| on-primary | `#ffffff` | `oklch(100.0% 0.000 0)` | 7.73 on primary |
| accent | `#e9e06a` | `oklch(89.1% 0.140 105)` |  |
| on-accent | `#2e2a00` | `oklch(28.0% 0.059 104)` | 10.59 on accent |

Pink field, crimson action. The yellow leaf is for one badge or underline.

### Ferry deck

**Practical, marine.** Non-slip green deck paint, white rails, orange lifebuoys, rope.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#2f5d50` | `oklch(44.1% 0.056 173)` |  |
| raised | `#24493f` | `oklch(37.4% 0.046 174)` |  |
| ink | `#f3f7ef` | `oklch(97.1% 0.011 129)` | 6.90 on ground, 9.22 on raised |
| muted | `#c5d8cc` | `oklch(86.5% 0.026 158)` | 5.02 on ground, 6.69 on raised |
| primary | `#ffffff` | `oklch(100.0% 0.000 0)` |  |
| on-primary | `#1d3d34` | `oklch(33.2% 0.042 173)` | 11.86 on primary |
| accent | `#ff8a4c` | `oklch(75.1% 0.161 47)` |  |
| on-accent | `#351000` | `oklch(23.1% 0.066 45)` | 7.33 on accent |

Deck green all over. White is the action, because lifebuoy orange is kept for safety and warnings.

### Mineral bath

**Calm, warm.** Iron-stained tiles, milky blue water, steam and brass taps.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#cddfe2` | `oklch(89.1% 0.020 209)` |  |
| raised | `#f0f7f7` | `oklch(97.1% 0.007 197)` |  |
| ink | `#1f2c30` | `oklch(28.3% 0.019 219)` | 10.43 on ground, 13.24 on raised |
| muted | `#4d6166` | `oklch(47.8% 0.026 215)` | 4.73 on ground, 6.01 on raised |
| primary | `#8a3f22` | `oklch(46.1% 0.111 41)` |  |
| on-primary | `#fff6f0` | `oklch(97.8% 0.013 56)` | 6.99 on primary |
| accent | `#d8a94a` | `oklch(76.0% 0.124 82)` |  |
| on-accent | `#2a1c00` | `oklch(23.8% 0.049 82)` | 7.66 on accent |

Milk blue leads. Iron red is the tap you turn.

### Bookbinder

**Quiet, tactile.** Grey board, linen thread, dark green cloth and marbled endpapers.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#dcdad4` | `oklch(88.8% 0.008 91)` |  |
| raised | `#f3f2ee` | `oklch(96.1% 0.005 95)` |  |
| ink | `#20261f` | `oklch(26.0% 0.015 141)` | 11.05 on ground, 13.79 on raised |
| muted | `#565b52` | `oklch(46.4% 0.016 131)` | 4.98 on ground, 6.21 on raised |
| primary | `#234a36` | `oklch(37.4% 0.057 160)` |  |
| on-primary | `#f4faf4` | `oklch(97.9% 0.010 145)` | 9.42 on primary |
| accent | `#a63a50` | `oklch(50.7% 0.142 12)` |  |
| on-accent | `#ffffff` | `oklch(100.0% 0.000 0)` | 6.28 on accent |

Board grey on the outside, white pages inside. The endpaper pink appears only when something opens.

### Carnival float

**Loud, handmade.** Tissue paper, poster paint, chicken wire and gold card.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#ffc21a` | `oklch(84.6% 0.169 85)` |  |
| raised | `#fff6d6` | `oklch(97.2% 0.043 94)` |  |
| ink | `#2c0b33` | `oklch(22.7% 0.081 320)` | 10.79 on ground, 16.13 on raised |
| muted | `#5b3063` | `oklch(38.6% 0.097 321)` | 6.34 on ground, 9.47 on raised |
| primary | `#a4126b` | `oklch(48.0% 0.190 351)` |  |
| on-primary | `#ffffff` | `oklch(100.0% 0.000 0)` | 7.29 on primary |
| accent | `#0c6f6a` | `oklch(49.0% 0.082 189)` |  |
| on-accent | `#ffffff` | `oklch(100.0% 0.000 0)` | 6.00 on accent |

Yellow field. Magenta acts, teal supports. Keep shapes large, since small multicolour bits turn to noise.

### Pharmacy drawer

**Clinical, kind.** Brown glass, white labels, green cross and a paper bag.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#f2f6f1` | `oklch(96.9% 0.008 139)` |  |
| raised | `#ffffff` | `oklch(100.0% 0.000 0)` |  |
| ink | `#1c2620` | `oklch(25.7% 0.018 159)` | 14.26 on ground, 15.58 on raised |
| muted | `#526057` | `oklch(47.4% 0.022 157)` | 6.06 on ground, 6.62 on raised |
| primary | `#0f6b46` | `oklch(46.8% 0.101 160)` |  |
| on-primary | `#ffffff` | `oklch(100.0% 0.000 0)` | 6.53 on primary |
| accent | `#8a4b16` | `oklch(48.0% 0.106 55)` |  |
| on-accent | `#ffffff` | `oklch(100.0% 0.000 0)` | 6.77 on accent |

Mostly white. Green for the action, brown glass for anything that needs care.

### Volcanic allotment

**Dark, fertile.** Black sand, vines in stone rings, white walls and green shutters.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#26262a` | `oklch(27.0% 0.007 286)` |  |
| raised | `#343439` | `oklch(32.7% 0.009 286)` |  |
| ink | `#f4f1ea` | `oklch(95.9% 0.010 87)` | 13.36 on ground, 10.97 on raised |
| muted | `#b8b4ac` | `oklch(77.1% 0.012 85)` | 7.29 on ground, 5.99 on raised |
| primary | `#a8d18a` | `oklch(81.4% 0.105 133)` |  |
| on-primary | `#14280a` | `oklch(25.1% 0.057 137)` | 9.08 on primary |
| accent | `#f0a35e` | `oklch(77.7% 0.125 61)` |  |
| on-accent | `#2e1500` | `oklch(22.7% 0.054 60)` | 8.25 on accent |

Black that is a soil, not a screen. Vine green acts, and terracotta never appears.

### Kite field

**Open, light.** High cloud, long grass and nylon in two loud colours.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#d8ecfb` | `oklch(93.3% 0.029 240)` |  |
| raised | `#ffffff` | `oklch(100.0% 0.000 0)` |  |
| ink | `#0f2540` | `oklch(26.2% 0.058 255)` | 12.73 on ground, 15.45 on raised |
| muted | `#45607d` | `oklch(48.0% 0.057 251)` | 5.37 on ground, 6.51 on raised |
| primary | `#d02a5e` | `oklch(56.7% 0.201 9)` |  |
| on-primary | `#ffffff` | `oklch(100.0% 0.000 0)` | 5.03 on primary |
| accent | `#ffc93c` | `oklch(86.1% 0.159 86)` |  |
| on-accent | `#2b1f00` | `oklch(24.7% 0.050 88)` | 10.52 on accent |

Leave a very large empty area. The two nylon colours should never touch.

### Ink factory

**Sober, blue-black.** Iron gall ink goes on pale and darkens on the page over days.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#e4e6ec` | `oklch(92.5% 0.008 271)` |  |
| raised | `#f8f9fb` | `oklch(98.2% 0.003 265)` |  |
| ink | `#151a2e` | `oklch(22.4% 0.040 272)` | 13.80 on ground, 16.35 on raised |
| muted | `#535a72` | `oklch(47.1% 0.040 272)` | 5.47 on ground, 6.48 on raised |
| primary | `#2b3568` | `oklch(34.8% 0.089 273)` |  |
| on-primary | `#ffffff` | `oklch(100.0% 0.000 0)` | 11.59 on primary |
| accent | `#6b3fa0` | `oklch(46.9% 0.152 302)` |  |
| on-accent | `#ffffff` | `oklch(100.0% 0.000 0)` | 7.38 on accent |

Nearly one hue. Use the pale stage for draft states and the dark stage for final ones.

### Greenhouse at noon

**Bright, humid.** Whitewashed glass, wet concrete, tomato red and new leaves.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#e3f2d0` | `oklch(94.1% 0.048 127)` |  |
| raised | `#fafff2` | `oklch(99.3% 0.018 124)` |  |
| ink | `#18301b` | `oklch(28.3% 0.049 147)` | 12.10 on ground, 13.97 on raised |
| muted | `#4a6348` | `oklch(47.1% 0.052 143)` | 5.64 on ground, 6.51 on raised |
| primary | `#2d6b22` | `oklch(47.0% 0.124 141)` |  |
| on-primary | `#ffffff` | `oklch(100.0% 0.000 0)` | 6.48 on primary |
| accent | `#d9391e` | `oklch(58.5% 0.201 32)` |  |
| on-accent | `#ffffff` | `oklch(100.0% 0.000 0)` | 4.61 on accent |

Leaf green can cover a lot. Tomato is one ripe thing among many green ones.

### Velodrome

**Fast, warm.** Pine boards, the blue band at the foot of the track, black and red lines.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#e8c79a` | `oklch(84.7% 0.070 75)` |  |
| raised | `#fff4e2` | `oklch(97.1% 0.026 80)` |  |
| ink | `#221408` | `oklch(20.7% 0.031 61)` | 11.15 on ground, 16.46 on raised |
| muted | `#5f452a` | `oklch(41.2% 0.054 66)` | 5.51 on ground, 8.13 on raised |
| primary | `#0f4c97` | `oklch(42.5% 0.137 257)` |  |
| on-primary | `#ffffff` | `oklch(100.0% 0.000 0)` | 8.39 on primary |
| accent | `#c9201c` | `oklch(53.8% 0.203 28)` |  |
| on-accent | `#ffffff` | `oklch(100.0% 0.000 0)` | 5.66 on accent |

Timber ground. The blue band runs along the bottom edge, as it does on a real track.

### Cheese cave

**Muted, old.** Grey rind, straw, ash line and a wax-red label.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#d6d0bf` | `oklch(85.8% 0.024 91)` |  |
| raised | `#efebdf` | `oklch(94.0% 0.017 92)` |  |
| ink | `#29241b` | `oklch(26.3% 0.018 82)` | 10.00 on ground, 12.93 on raised |
| muted | `#5d5646` | `oklch(45.5% 0.027 87)` | 4.72 on ground, 6.10 on raised |
| primary | `#8b1e2b` | `oklch(42.2% 0.143 20)` |  |
| on-primary | `#fff3f0` | `oklch(97.3% 0.014 34)` | 8.33 on primary |
| accent | `#4b5a66` | `oklch(45.9% 0.027 242)` |  |
| on-accent | `#ffffff` | `oklch(100.0% 0.000 0)` | 7.11 on accent |

Rind and straw share the page. Wax red is a stamp, so use it once.

### Theatre wings

**Dark, backstage.** Black drapes, blue working light, glow tape on the floor.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#14202c` | `oklch(23.8% 0.029 249)` |  |
| raised | `#203040` | `oklch(30.3% 0.036 249)` |  |
| ink | `#e6eef4` | `oklch(94.5% 0.012 240)` | 14.06 on ground, 11.48 on raised |
| muted | `#9fb3c2` | `oklch(75.6% 0.031 240)` | 7.62 on ground, 6.22 on raised |
| primary | `#8cc7f2` | `oklch(80.5% 0.086 241)` |  |
| on-primary | `#06243a` | `oklch(25.1% 0.054 245)` | 8.75 on primary |
| accent | `#d7f27a` | `oklch(91.7% 0.149 120)` |  |
| on-accent | `#222b00` | `oklch(27.1% 0.065 121)` | 11.93 on accent |

Blue light sets the mood. Tape green shows only where to stand next.

### Terrazzo stair

**Playful, solid.** Chips of marble in pale cement: green, oxide pink and black.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#e6e1df` | `oklch(91.3% 0.006 43)` |  |
| raised | `#f8f6f5` | `oklch(97.4% 0.003 49)` |  |
| ink | `#232021` | `oklch(24.7% 0.005 355)` | 12.46 on ground, 14.99 on raised |
| muted | `#5f585a` | `oklch(46.8% 0.010 358)` | 5.34 on ground, 6.43 on raised |
| primary | `#2f5f4f` | `oklch(44.6% 0.059 170)` |  |
| on-primary | `#ffffff` | `oklch(100.0% 0.000 0)` | 7.31 on primary |
| accent | `#d9768a` | `oklch(68.2% 0.125 8)` |  |
| on-accent | `#2b0610` | `oklch(19.8% 0.062 8)` | 6.08 on accent |

Cement leads. Scatter the chips in one place, then polish the rest flat.

### Alpine hut

**Snug, high.** Painted shutters, larch boards gone silver, enamel mugs.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#d3d7d6` | `oklch(87.6% 0.005 180)` |  |
| raised | `#f4f6f5` | `oklch(97.1% 0.002 165)` |  |
| ink | `#1e2726` | `oklch(26.4% 0.013 188)` | 10.52 on ground, 14.08 on raised |
| muted | `#515d5b` | `oklch(46.7% 0.015 185)` | 4.71 on ground, 6.30 on raised |
| primary | `#a11d2b` | `oklch(46.2% 0.166 22)` |  |
| on-primary | `#ffffff` | `oklch(100.0% 0.000 0)` | 7.70 on primary |
| accent | `#1f4f7a` | `oklch(41.7% 0.089 249)` |  |
| on-accent | `#ffffff` | `oklch(100.0% 0.000 0)` | 8.54 on accent |

Silver wood is the ground. Shutter red opens things. Mug blue is for information.

### Fire hydrant

**Civic, loud.** Cast iron on a grey pavement, painted red so often that the bolts have gone soft at the edges.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#c9cdd0` | `oklch(84.6% 0.006 240)` |  |
| raised | `#f3f5f6` | `oklch(96.9% 0.003 229)` |  |
| ink | `#1b2024` | `oklch(24.0% 0.011 242)` | 10.26 on ground, 15.01 on raised |
| muted | `#505559` | `oklch(44.6% 0.009 242)` | 4.71 on ground, 6.89 on raised |
| primary | `#b3201b` | `oklch(49.7% 0.183 28)` |  |
| on-primary | `#ffffff` | `oklch(100.0% 0.000 0)` | 6.68 on primary |
| accent | `#2a6f8f` | `oklch(51.3% 0.085 232)` |  |
| on-accent | `#ffffff` | `oklch(100.0% 0.000 0)` | 5.57 on accent |

Pavement grey does the waiting. Red is for the one action that matters, and water blue for information.

### Rope walk

**Coastal, plain.** A long shed where hemp is twisted into rope. Pale fibre, tarred ends, a green door at the far side.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#d8c9a3` | `oklch(83.9% 0.053 89)` |  |
| raised | `#f5eedb` | `oklch(95.0% 0.026 90)` |  |
| ink | `#2a2113` | `oklch(25.4% 0.028 78)` | 9.66 on ground, 13.68 on raised |
| muted | `#5c513c` | `oklch(44.0% 0.036 83)` | 4.74 on ground, 6.72 on raised |
| primary | `#2f5a48` | `oklch(43.1% 0.057 165)` |  |
| on-primary | `#ffffff` | `oklch(100.0% 0.000 0)` | 7.84 on primary |
| accent | `#6e3b1c` | `oklch(41.0% 0.084 50)` |  |
| on-accent | `#ffffff` | `oklch(100.0% 0.000 0)` | 9.10 on accent |

Hemp is the ground because there is so much of it. Tar brown is for labels, never for panels.

### Wet slate roof

**Cool, serious.** A roof in steady rain, blue where it reflects the sky, with a strip of new lead along the ridge.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#4a5866` | `oklch(45.4% 0.029 248)` |  |
| raised | `#394552` | `oklch(38.5% 0.027 251)` |  |
| ink | `#f0f4f7` | `oklch(96.5% 0.006 240)` | 6.59 on ground, 8.84 on raised |
| muted | `#cbd1d7` | `oklch(85.8% 0.011 248)` | 4.73 on ground, 6.35 on raised |
| primary | `#d5e3ee` | `oklch(90.9% 0.021 241)` |  |
| on-primary | `#1a2530` | `oklch(25.9% 0.026 249)` | 11.87 on primary |
| accent | `#f0c987` | `oklch(85.5% 0.095 80)` |  |
| on-accent | `#2a1c05` | `oklch(23.9% 0.042 77)` | 10.58 on accent |

The yellow is a lit attic window. One on a page is enough.

### Chilli drying yard

**Hot, rural.** Red fruit spread on a clay courtyard in strong light, with blue shutters behind.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#e6a57e` | `oklch(77.5% 0.093 52)` |  |
| raised | `#fbeadd` | `oklch(94.7% 0.025 60)` |  |
| ink | `#2e0f08` | `oklch(21.7% 0.053 34)` | 8.45 on ground, 15.07 on raised |
| muted | `#623928` | `oklch(39.0% 0.065 43)` | 4.70 on ground, 8.39 on raised |
| primary | `#9e1414` | `oklch(44.8% 0.171 28)` |  |
| on-primary | `#ffffff` | `oklch(100.0% 0.000 0)` | 8.19 on primary |
| accent | `#1f4f86` | `oklch(42.4% 0.105 254)` |  |
| on-accent | `#ffffff` | `oklch(100.0% 0.000 0)` | 8.33 on accent |

Clay carries the heat so that the red can stay small. Shutter blue cools the second action.

### Billiard chalk

**Precise, dry.** A cube of blue chalk worn into a hollow, and the dust it leaves on the thumb.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#b9cfe0` | `oklch(84.3% 0.034 241)` |  |
| raised | `#eef4f9` | `oklch(96.4% 0.009 243)` |  |
| ink | `#0f2233` | `oklch(24.5% 0.041 247)` | 10.07 on ground, 14.60 on raised |
| muted | `#425668` | `oklch(44.4% 0.039 246)` | 4.72 on ground, 6.85 on raised |
| primary | `#155a8a` | `oklch(45.1% 0.102 245)` |  |
| on-primary | `#ffffff` | `oklch(100.0% 0.000 0)` | 7.33 on primary |
| accent | `#8a4a1f` | `oklch(47.9% 0.103 51)` |  |
| on-accent | `#ffffff` | `oklch(100.0% 0.000 0)` | 6.81 on accent |

One blue at three strengths. Cue brown marks the thing that moves.

### Apiary in clover

**Fresh, busy.** Hives standing in a flowering field: white boxes, green leaf, purple-pink heads.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#cfe0b8` | `oklch(88.4% 0.056 126)` |  |
| raised | `#f7fbf0` | `oklch(98.2% 0.015 123)` |  |
| ink | `#1b2c14` | `oklch(27.1% 0.048 137)` | 10.59 on ground, 14.12 on raised |
| muted | `#506245` | `oklch(47.3% 0.050 134)` | 4.72 on ground, 6.30 on raised |
| primary | `#7d2a63` | `oklch(42.8% 0.133 342)` |  |
| on-primary | `#ffffff` | `oklch(100.0% 0.000 0)` | 8.81 on primary |
| accent | `#f0c23a` | `oklch(83.3% 0.153 89)` |  |
| on-accent | `#2b2000` | `oklch(25.0% 0.051 90)` | 9.53 on accent |

Clover purple acts. Honey yellow only counts things.

### Tram depot

**Urban, sturdy.** Cream and green vehicles under a glass roof, oil on the floor and numbers in white enamel.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#aebfb4` | `oklch(78.8% 0.024 157)` |  |
| raised | `#eff4f0` | `oklch(96.2% 0.007 152)` |  |
| ink | `#14241c` | `oklch(24.3% 0.027 162)` | 8.40 on ground, 14.52 on raised |
| muted | `#3b4b42` | `oklch(39.6% 0.025 160)` | 4.80 on ground, 8.30 on raised |
| primary | `#0f5136` | `oklch(38.7% 0.079 161)` |  |
| on-primary | `#ffffff` | `oklch(100.0% 0.000 0)` | 9.33 on primary |
| accent | `#c8431f` | `oklch(56.7% 0.176 35)` |  |
| on-accent | `#ffffff` | `oklch(100.0% 0.000 0)` | 4.90 on accent |

Depot grey-green holds long lists well. Signal orange is for faults.

### Marzipan fruit

**Sweet, small.** Tiny painted pears and plums in paper cups. The colours are a little too strong, which is the charm.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#f3dfa8` | `oklch(90.7% 0.074 90)` |  |
| raised | `#fffaea` | `oklch(98.5% 0.022 93)` |  |
| ink | `#33240a` | `oklch(27.2% 0.045 78)` | 11.39 on ground, 14.39 on raised |
| muted | `#6f5d3b` | `oklch(48.8% 0.055 83)` | 4.82 on ground, 6.08 on raised |
| primary | `#8c2f52` | `oklch(45.2% 0.130 1)` |  |
| on-primary | `#ffffff` | `oklch(100.0% 0.000 0)` | 7.94 on primary |
| accent | `#6f9a3c` | `oklch(63.4% 0.133 130)` |  |
| on-accent | `#12200a` | `oklch(22.4% 0.044 135)` | 5.14 on accent |

Almond paste is the ground. Plum presses, pear green rewards.

### Night market awning

**Lively, dark.** Striped cloth lit from below by bare bulbs, with steam in front of it.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#3a1d3f` | `oklch(28.6% 0.070 322)` |  |
| raised | `#532b59` | `oklch(36.1% 0.090 322)` |  |
| ink | `#fbeef8` | `oklch(96.2% 0.019 333)` | 13.09 on ground, 10.05 on raised |
| muted | `#b7a3b7` | `oklch(73.9% 0.036 326)` | 6.26 on ground, 4.81 on raised |
| primary | `#ffc65c` | `oklch(85.8% 0.138 81)` |  |
| on-primary | `#331d00` | `oklch(25.4% 0.055 70)` | 10.24 on primary |
| accent | `#ff8ba0` | `oklch(76.8% 0.141 9)` |  |
| on-accent | `#3b0010` | `oklch(22.5% 0.090 12)` | 7.92 on accent |

Bulb yellow shows where to go. Pink is the cloth and stays decorative.

### Graph paper

**Technical, light.** Pale green lines on white, a hard pencil and one red correction.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#e3f0e8` | `oklch(94.3% 0.017 159)` |  |
| raised | `#ffffff` | `oklch(100.0% 0.000 0)` |  |
| ink | `#17261e` | `oklch(25.2% 0.026 161)` | 13.43 on ground, 15.76 on raised |
| muted | `#5d6c63` | `oklch(51.6% 0.023 159)` | 4.72 on ground, 5.53 on raised |
| primary | `#1c6b4a` | `oklch(47.2% 0.093 161)` |  |
| on-primary | `#ffffff` | `oklch(100.0% 0.000 0)` | 6.45 on primary |
| accent | `#c2273a` | `oklch(53.3% 0.189 21)` |  |
| on-accent | `#ffffff` | `oklch(100.0% 0.000 0)` | 5.76 on accent |

Keep the grid faint. The red belongs to the person who checks.

### Oyster bar

**Dry, elegant.** Crushed ice, grey shells with a violet edge, a cut lemon, zinc.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#c5c9cf` | `oklch(83.5% 0.009 258)` |  |
| raised | `#f2f3f6` | `oklch(96.4% 0.004 271)` |  |
| ink | `#1c1e27` | `oklch(23.7% 0.018 275)` | 9.98 on ground, 14.96 on raised |
| muted | `#4e5159` | `oklch(43.5% 0.014 269)` | 4.77 on ground, 7.15 on raised |
| primary | `#4b3a63` | `oklch(38.5% 0.071 302)` |  |
| on-primary | `#ffffff` | `oklch(100.0% 0.000 0)` | 10.07 on primary |
| accent | `#f2d94e` | `oklch(88.2% 0.156 99)` |  |
| on-accent | `#2a2300` | `oklch(25.6% 0.053 98)` | 11.06 on accent |

Shell violet is quiet enough for a menu. Lemon points at the price or the hour.

### Woodcut poster

**Bold, handmade.** Two blocks, one black and one orange, printed on brown wrapping paper with the grain showing.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#d8b48a` | `oklch(79.1% 0.070 71)` |  |
| raised | `#f4e4cf` | `oklch(92.6% 0.033 75)` |  |
| ink | `#1e130a` | `oklch(19.8% 0.025 60)` | 9.38 on ground, 14.61 on raised |
| muted | `#574431` | `oklch(40.2% 0.040 66)` | 4.75 on ground, 7.39 on raised |
| primary | `#1e130a` | `oklch(19.8% 0.025 60)` |  |
| on-primary | `#fff6ea` | `oklch(97.7% 0.019 75)` | 17.02 on primary |
| accent | `#c23c0a` | `oklch(54.8% 0.178 37)` |  |
| on-accent | `#ffffff` | `oklch(100.0% 0.000 0)` | 5.32 on accent |

Two inks only. If you need a third colour, use the paper.

### Swift nest tower

**Airy, local.** White lime wash, a dark row of openings and a great deal of evening sky.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#bcd3ee` | `oklch(85.8% 0.045 253)` |  |
| raised | `#f5f9ff` | `oklch(98.1% 0.009 258)` |  |
| ink | `#14223a` | `oklch(25.3% 0.050 261)` | 10.37 on ground, 15.06 on raised |
| muted | `#455771` | `oklch(45.3% 0.048 258)` | 4.79 on ground, 6.96 on raised |
| primary | `#243a66` | `oklch(35.4% 0.082 263)` |  |
| on-primary | `#ffffff` | `oklch(100.0% 0.000 0)` | 11.21 on primary |
| accent | `#f3a78c` | `oklch(79.6% 0.098 40)` |  |
| on-accent | `#35100a` | `oklch(23.3% 0.061 31)` | 8.71 on accent |

Sky fills the page. The pink is the last light, so place it at the end.

### Moss garden

**Damp, slow.** Many greens under old trees and a path of grey stones, swept every morning.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#5a6b3a` | `oklch(50.1% 0.075 125)` |  |
| raised | `#46552b` | `oklch(42.6% 0.067 125)` |  |
| ink | `#f6f9ea` | `oklch(97.6% 0.020 116)` | 5.46 on ground, 7.57 on raised |
| muted | `#e4e9d5` | `oklch(92.5% 0.027 118)` | 4.70 on ground, 6.51 on raised |
| primary | `#dfe9a8` | `oklch(91.1% 0.085 115)` |  |
| on-primary | `#232d0c` | `oklch(27.9% 0.054 124)` | 11.26 on primary |
| accent | `#f2c4b0` | `oklch(85.5% 0.060 45)` |  |
| on-accent | `#361507` | `oklch(24.3% 0.058 43)` | 10.49 on accent |

All greens are close, so size and space must make the order. Petal pink is one fallen flower.

### Railway enamel

**Clear, old.** Station boards with a deep brown edge, thick white letters and chips where stones hit.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#f0ece2` | `oklch(94.3% 0.014 89)` |  |
| raised | `#ffffff` | `oklch(100.0% 0.000 0)` |  |
| ink | `#24140c` | `oklch(21.1% 0.030 47)` | 15.08 on ground, 17.79 on raised |
| muted | `#73665c` | `oklch(52.0% 0.023 60)` | 4.70 on ground, 5.54 on raised |
| primary | `#5b2a14` | `oklch(34.8% 0.079 43)` |  |
| on-primary | `#ffffff` | `oklch(100.0% 0.000 0)` | 11.75 on primary |
| accent | `#1d6a72` | `oklch(48.3% 0.073 205)` |  |
| on-accent | `#ffffff` | `oklch(100.0% 0.000 0)` | 6.25 on accent |

Brown and white carry names and times. Teal is for connections.

### Harvest moon

**Soft, dark.** A field at nine in the evening: straw gone blue-grey and a low orange moon.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#2b3350` | `oklch(32.8% 0.053 271)` |  |
| raised | `#3b4567` | `oklch(39.7% 0.059 271)` |  |
| ink | `#eff2fb` | `oklch(96.1% 0.012 271)` | 11.08 on ground, 8.40 on raised |
| muted | `#b3b8c8` | `oklch(78.4% 0.023 272)` | 6.26 on ground, 4.74 on raised |
| primary | `#ffb877` | `oklch(83.5% 0.116 63)` |  |
| on-primary | `#331500` | `oklch(23.6% 0.059 54)` | 9.91 on primary |
| accent | `#c7d3f5` | `oklch(86.9% 0.049 270)` |  |
| on-accent | `#17203c` | `oklch(25.1% 0.055 269)` | 10.75 on accent |

The moon is the only warm thing. Do not add a second.

### Cork board

**Domestic, busy.** Notes, tickets and a spare key, held by round pins in five colours.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#d3a877` | `oklch(75.9% 0.082 70)` |  |
| raised | `#fdf6ea` | `oklch(97.5% 0.018 81)` |  |
| ink | `#2b1a0a` | `oklch(23.6% 0.038 62)` | 7.67 on ground, 15.57 on raised |
| muted | `#543c24` | `oklch(37.7% 0.050 65)` | 4.70 on ground, 9.54 on raised |
| primary | `#1c4f8c` | `oklch(42.8% 0.115 255)` |  |
| on-primary | `#ffffff` | `oklch(100.0% 0.000 0)` | 8.24 on primary |
| accent | `#d1311f` | `oklch(56.5% 0.199 30)` |  |
| on-accent | `#ffffff` | `oklch(100.0% 0.000 0)` | 5.03 on accent |

Put content on white slips. Cork shows only between them.

### Lido café

**Bright, informal.** Formica tables, wet footprints, a menu in plastic letters and chips in a paper cone.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#ffd9cf` | `oklch(91.5% 0.045 35)` |  |
| raised | `#ffffff` | `oklch(100.0% 0.000 0)` |  |
| ink | `#3a1410` | `oklch(25.0% 0.061 28)` | 12.48 on ground, 16.31 on raised |
| muted | `#7f564f` | `oklch(49.6% 0.056 30)` | 4.80 on ground, 6.27 on raised |
| primary | `#0b6a74` | `oklch(48.0% 0.080 207)` |  |
| on-primary | `#ffffff` | `oklch(100.0% 0.000 0)` | 6.31 on primary |
| accent | `#ffcf33` | `oklch(87.2% 0.166 90)` |  |
| on-accent | `#2e2200` | `oklch(25.9% 0.053 89)` | 10.57 on accent |

Tabletop pink relaxes the page. Teal takes the orders.

### Copper still

**Warm, exact.** A swan-necked pot, hot at the base, with green edges where the joints weep.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#e2a98c` | `oklch(78.1% 0.078 48)` |  |
| raised | `#fbede5` | `oklch(95.5% 0.019 52)` |  |
| ink | `#33140a` | `oklch(23.6% 0.053 38)` | 8.26 on ground, 14.73 on raised |
| muted | `#623b2c` | `oklch(39.5% 0.061 42)` | 4.71 on ground, 8.41 on raised |
| primary | `#71301a` | `oklch(39.5% 0.098 39)` |  |
| on-primary | `#ffffff` | `oklch(100.0% 0.000 0)` | 9.81 on primary |
| accent | `#14584f` | `oklch(41.7% 0.067 182)` |  |
| on-accent | `#ffffff` | `oklch(100.0% 0.000 0)` | 8.27 on accent |

Metal is the ground, so give it a large plain area. Verdigris is a small mark.

### Herring fleet

**Working, cold.** Black hulls with a white line, silver fish, and floats of faded pink.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#9fb0b5` | `oklch(74.6% 0.020 217)` |  |
| raised | `#ecf1f2` | `oklch(95.5% 0.006 211)` |  |
| ink | `#0f1a1e` | `oklch(20.9% 0.018 223)` | 7.87 on ground, 15.52 on raised |
| muted | `#344145` | `oklch(36.5% 0.018 218)` | 4.70 on ground, 9.27 on raised |
| primary | `#0f1a1e` | `oklch(20.9% 0.018 223)` |  |
| on-primary | `#ffffff` | `oklch(100.0% 0.000 0)` | 17.69 on primary |
| accent | `#f0929a` | `oklch(75.9% 0.114 15)` |  |
| on-accent | `#33070c` | `oklch(21.5% 0.070 19)` | 7.89 on accent |

Black acts. Float pink shows what is still out there.

### Rice terrace flood

**Reflective, calm.** Steps of still water in spring, each one holding a different piece of sky.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#a9d3d0` | `oklch(83.6% 0.044 191)` |  |
| raised | `#f0f9f8` | `oklch(97.5% 0.010 189)` |  |
| ink | `#0d2b2d` | `oklch(26.8% 0.035 201)` | 9.22 on ground, 14.00 on raised |
| muted | `#385959` | `oklch(43.9% 0.039 196)` | 4.71 on ground, 7.15 on raised |
| primary | `#14545c` | `oklch(41.1% 0.063 207)` |  |
| on-primary | `#ffffff` | `oklch(100.0% 0.000 0)` | 8.56 on primary |
| accent | `#d9e36a` | `oklch(88.4% 0.145 113)` |  |
| on-accent | `#242a00` | `oklch(27.0% 0.063 118)` | 10.77 on accent |

Panels are pools: flat, close together and never quite the same width.

### Boxing gym

**Physical, honest.** Cracked red leather, grey rope, a clock and a smell nobody mentions.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#bdb7b2` | `oklch(78.3% 0.010 63)` |  |
| raised | `#f1eeec` | `oklch(95.1% 0.004 56)` |  |
| ink | `#211a18` | `oklch(22.5% 0.012 36)` | 8.63 on ground, 14.83 on raised |
| muted | `#4d4543` | `oklch(39.8% 0.011 34)` | 4.70 on ground, 8.08 on raised |
| primary | `#8a1a1f` | `oklch(41.5% 0.147 25)` |  |
| on-primary | `#ffffff` | `oklch(100.0% 0.000 0)` | 9.34 on primary |
| accent | `#1f4e8c` | `oklch(42.6% 0.115 257)` |  |
| on-accent | `#ffffff` | `oklch(100.0% 0.000 0)` | 8.31 on accent |

Red and blue are the two corners. Use them for two sides, two teams, two options.

### Paper lantern river

**Festive, dark.** Hundreds of small lights drifting, orange near you and pink further off.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#1e2a3d` | `oklch(28.3% 0.039 259)` |  |
| raised | `#2d3c54` | `oklch(35.4% 0.046 260)` |  |
| ink | `#f2f5fa` | `oklch(96.9% 0.007 261)` | 13.21 on ground, 10.18 on raised |
| muted | `#a3aab5` | `oklch(73.6% 0.018 259)` | 6.17 on ground, 4.75 on raised |
| primary | `#ffa94d` | `oklch(80.3% 0.146 65)` |  |
| on-primary | `#331500` | `oklch(23.6% 0.059 54)` | 8.84 on primary |
| accent | `#f7a8c4` | `oklch(81.6% 0.099 357)` |  |
| on-accent | `#3a0a20` | `oklch(24.1% 0.078 357)` | 9.12 on accent |

Many small points of colour look right here. One big block looks wrong.

### Wool dye garden

**Natural, gentle.** Skeins hung on a fence: weld yellow, madder red and woad blue, all slightly uneven.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#e9dfb4` | `oklch(90.1% 0.057 96)` |  |
| raised | `#fbf8e9` | `oklch(97.7% 0.020 98)` |  |
| ink | `#2c2712` | `oklch(27.2% 0.035 96)` | 11.15 on ground, 14.01 on raised |
| muted | `#666044` | `oklch(48.7% 0.043 97)` | 4.72 on ground, 5.93 on raised |
| primary | `#2f5577` | `oklch(43.7% 0.071 247)` |  |
| on-primary | `#ffffff` | `oklch(100.0% 0.000 0)` | 7.81 on primary |
| accent | `#a8412f` | `oklch(51.3% 0.140 32)` |  |
| on-accent | `#ffffff` | `oklch(100.0% 0.000 0)` | 6.06 on accent |

Three plants, three jobs: yellow ground, blue action, red alert.

### Greasepaint

**Theatrical, warm.** A mirror with bulbs, sticks of colour in a tin and a towel that will never be white again.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#e8b7a7` | `oklch(81.9% 0.061 39)` |  |
| raised | `#fdf1ec` | `oklch(96.6% 0.015 44)` |  |
| ink | `#34130f` | `oklch(23.7% 0.054 29)` | 9.43 on ground, 15.22 on raised |
| muted | `#69423a` | `oklch(42.2% 0.056 32)` | 4.81 on ground, 7.77 on raised |
| primary | `#a01233` | `oklch(45.5% 0.172 17)` |  |
| on-primary | `#ffffff` | `oklch(100.0% 0.000 0)` | 7.98 on primary |
| accent | `#1b2a55` | `oklch(29.8% 0.080 267)` |  |
| on-accent | `#ffffff` | `oklch(100.0% 0.000 0)` | 13.91 on accent |

Skin tone is the ground, so check photographs of faces against it before you decide.

### Ice cream van

**Loud, summery.** Hand-painted cones on a pale blue van, with a pink edge and a tune.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#b9e6f5` | `oklch(89.8% 0.051 220)` |  |
| raised | `#ffffff` | `oklch(100.0% 0.000 0)` |  |
| ink | `#10303d` | `oklch(29.2% 0.044 228)` | 10.38 on ground, 13.88 on raised |
| muted | `#406371` | `oklch(47.9% 0.046 225)` | 4.84 on ground, 6.47 on raised |
| primary | `#c2185b` | `oklch(53.1% 0.202 6)` |  |
| on-primary | `#ffffff` | `oklch(100.0% 0.000 0)` | 5.87 on primary |
| accent | `#ffd54a` | `oklch(88.6% 0.157 92)` |  |
| on-accent | `#2c2200` | `oklch(25.6% 0.052 93)` | 11.12 on accent |

Painted signs are the idea. Give prices a shape as well as a colour.

### Quarry lake

**Mineral, deep.** Turquoise water in a white limestone pit, with rust running down from the old machine.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#57b9b4` | `oklch(72.6% 0.092 191)` |  |
| raised | `#effaf9` | `oklch(97.7% 0.012 190)` |  |
| ink | `#052927` | `oklch(25.6% 0.040 190)` | 6.65 on ground, 14.57 on raised |
| muted | `#134340` | `oklch(35.0% 0.051 189)` | 4.72 on ground, 10.34 on raised |
| primary | `#0a3f46` | `oklch(33.8% 0.053 208)` |  |
| on-primary | `#ffffff` | `oklch(100.0% 0.000 0)` | 11.58 on primary |
| accent | `#a8400f` | `oklch(50.9% 0.148 41)` |  |
| on-accent | `#ffffff` | `oklch(100.0% 0.000 0)` | 6.16 on accent |

The water is strong, so long text goes on limestone.

### School satchel

**Warm, sturdy.** Tan leather, brass buckles, a blue exercise book and a forgotten apple.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#c98f56` | `oklch(69.5% 0.102 64)` |  |
| raised | `#f8eadb` | `oklch(94.4% 0.025 69)` |  |
| ink | `#26140a` | `oklch(21.4% 0.035 49)` | 6.35 on ground, 14.98 on raised |
| muted | `#442b18` | `oklch(31.5% 0.048 57)` | 4.70 on ground, 11.08 on raised |
| primary | `#1f3d73` | `oklch(36.8% 0.100 261)` |  |
| on-primary | `#ffffff` | `oklch(100.0% 0.000 0)` | 10.64 on primary |
| accent | `#a51c1c` | `oklch(46.7% 0.172 27)` |  |
| on-accent | `#ffffff` | `oklch(100.0% 0.000 0)` | 7.54 on accent |

Leather is the frame. The page inside is pale and plain.

### Aurora hut

**Remote, dark.** Green light over snow, seen through a small window with a candle in it.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#14323a` | `oklch(29.8% 0.038 218)` |  |
| raised | `#20464f` | `oklch(37.0% 0.046 215)` |  |
| ink | `#eaf7f5` | `oklch(96.6% 0.014 186)` | 12.35 on ground, 9.32 on raised |
| muted | `#a2b5b7` | `oklch(75.9% 0.021 204)` | 6.35 on ground, 4.79 on raised |
| primary | `#9af0c0` | `oklch(88.7% 0.107 159)` |  |
| on-primary | `#03271a` | `oklch(24.3% 0.048 165)` | 11.91 on primary |
| accent | `#ffcf8a` | `oklch(88.1% 0.102 76)` |  |
| on-accent | `#2e1a00` | `oklch(23.9% 0.051 71)` | 11.50 on accent |

Green moves and candle yellow stays still. Let only one of them animate.

### Clay tennis court

**Sporting, crisp.** Orange-red dust, white tape and a green canvas fence.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#c4623a` | `oklch(60.6% 0.137 42)` |  |
| raised | `#fbe9e0` | `oklch(94.6% 0.023 48)` |  |
| ink | `#210a03` | `oklch(18.1% 0.043 42)` | 4.64 on ground, 16.07 on raised |
| muted | `#210a03` | `oklch(18.1% 0.043 42)` | 4.64 on ground, 16.07 on raised |
| primary | `#0f3d2b` | `oklch(32.3% 0.059 163)` |  |
| on-primary | `#ffffff` | `oklch(100.0% 0.000 0)` | 12.19 on primary |
| accent | `#f4f06a` | `oklch(93.3% 0.155 107)` |  |
| on-accent | `#2a2900` | `oklch(27.3% 0.059 108)` | 12.37 on accent |

White lines divide the page. Fence green acts, and the ball is the accent.

### Fig and thyme

**Culinary, dark.** A split fig on a dark plate, grey-green leaves, a line of honey.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#44233a` | `oklch(30.9% 0.061 339)` |  |
| raised | `#5b3350` | `oklch(38.2% 0.071 338)` |  |
| ink | `#faeef6` | `oklch(96.1% 0.017 338)` | 12.03 on ground, 9.15 on raised |
| muted | `#beaab7` | `oklch(75.9% 0.029 339)` | 6.21 on ground, 4.73 on raised |
| primary | `#d3e0b5` | `oklch(88.6% 0.059 121)` |  |
| on-primary | `#222d10` | `oklch(27.9% 0.050 127)` | 10.40 on primary |
| accent | `#f2b84b` | `oklch(81.7% 0.140 80)` |  |
| on-accent | `#2c1a00` | `oklch(23.6% 0.050 74)` | 9.35 on accent |

Herb green on purple is unusual and easy to read. Honey is a line and not a panel.

### Newspaper kiosk

**Urban, compact.** A green metal box full of overlapping covers, open before anyone else is awake.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#2c4a3c` | `oklch(38.1% 0.043 163)` |  |
| raised | `#1f382d` | `oklch(31.6% 0.037 164)` |  |
| ink | `#eef6f1` | `oklch(96.6% 0.011 159)` | 8.87 on ground, 11.48 on raised |
| muted | `#a8b8af` | `oklch(76.8% 0.022 161)` | 4.71 on ground, 6.10 on raised |
| primary | `#ffffff` | `oklch(100.0% 0.000 0)` |  |
| on-primary | `#1f382d` | `oklch(31.6% 0.037 164)` | 12.63 on primary |
| accent | `#ff9b8a` | `oklch(78.8% 0.123 30)` |  |
| on-accent | `#3a0a02` | `oklch(23.3% 0.077 34)` | 8.41 on accent |

The kiosk is calm so that the covers can shout. Use it round colourful pictures.

### Sand yacht

**Fast, bare.** A flat beach at low water, one tight sail and two thin wheel marks.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#ddd0bd` | `oklch(86.3% 0.029 78)` |  |
| raised | `#faf6f0` | `oklch(97.5% 0.009 78)` |  |
| ink | `#27201a` | `oklch(25.0% 0.015 63)` | 10.57 on ground, 14.91 on raised |
| muted | `#5f564c` | `oklch(45.9% 0.020 70)` | 4.73 on ground, 6.67 on raised |
| primary | `#a3341b` | `oklch(48.6% 0.151 34)` |  |
| on-primary | `#ffffff` | `oklch(100.0% 0.000 0)` | 6.85 on primary |
| accent | `#235a78` | `oklch(44.5% 0.075 236)` |  |
| on-accent | `#ffffff` | `oklch(100.0% 0.000 0)` | 7.48 on accent |

Leave most of the beach empty. The sail is one large shape, never a pattern.

### Violin rosin

**Amber, close.** A block of translucent resin, scratched white on one side, in a square of green cloth.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#b96f1e` | `oklch(61.0% 0.129 62)` |  |
| raised | `#fbeeda` | `oklch(95.4% 0.030 79)` |  |
| ink | `#1a0c00` | `oklch(17.1% 0.037 69)` | 4.88 on ground, 16.72 on raised |
| muted | `#211000` | `oklch(19.3% 0.043 67)` | 4.70 on ground, 16.10 on raised |
| primary | `#123b2a` | `oklch(31.8% 0.055 163)` |  |
| on-primary | `#ffffff` | `oklch(100.0% 0.000 0)` | 12.46 on primary |
| accent | `#ffe7b0` | `oklch(93.4% 0.075 87)` |  |
| on-accent | `#2b1700` | `oklch(22.7% 0.050 68)` | 14.12 on accent |

Amber is heavy. Give it one edge of the page and let pale panels hold the words.

### Weather balloon

**Light, scientific.** A white skin, a red parachute, a small box and forty kilometres of blue.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#7fb2e5` | `oklch(74.7% 0.092 249)` |  |
| raised | `#f6faff` | `oklch(98.4% 0.008 254)` |  |
| ink | `#071f38` | `oklch(23.6% 0.057 252)` | 7.44 on ground, 15.87 on raised |
| muted | `#234161` | `oklch(36.8% 0.066 251)` | 4.70 on ground, 10.01 on raised |
| primary | `#0b3158` | `oklch(31.0% 0.082 253)` |  |
| on-primary | `#ffffff` | `oklch(100.0% 0.000 0)` | 13.17 on primary |
| accent | `#d2322d` | `oklch(56.8% 0.197 27)` |  |
| on-accent | `#ffffff` | `oklch(100.0% 0.000 0)` | 4.95 on accent |

Blue deepens towards the top in real life, so put the densest part of the page there.

### Persimmon orchard

**Autumnal, clear.** Orange fruit on bare grey branches after the leaves have gone, against a cold sky.

| Role | Hex | OKLCH | Contrast |
|---|---|---|---|
| ground | `#d5dde0` | `oklch(89.2% 0.010 222)` |  |
| raised | `#f8fafb` | `oklch(98.4% 0.003 229)` |  |
| ink | `#1d2427` | `oklch(25.5% 0.012 226)` | 11.43 on ground, 15.03 on raised |
| muted | `#575e62` | `oklch(47.7% 0.011 233)` | 4.79 on ground, 6.30 on raised |
| primary | `#b03e06` | `oklch(51.9% 0.159 40)` |  |
| on-primary | `#ffffff` | `oklch(100.0% 0.000 0)` | 5.93 on primary |
| accent | `#46606b` | `oklch(47.3% 0.036 226)` |  |
| on-accent | `#ffffff` | `oklch(100.0% 0.000 0)` | 6.67 on accent |

Bare branches mean few lines and lots of sky. The fruit is the action.

## Practice

1. Your brief is a bicycle repair club. Which palette would you start from, and what would you change? *One good answer: Velodrome, but swap the timber ground for the grey of a workshop floor, because the club repairs bicycles and does not race them. Then measure all pairs again.*
2. Put Snow survey's accent on its ground as 16px text. Does it pass? *2.68:1, so no. It is a fill for dark text, not a text colour.*
3. Take any palette and set its accent chroma to half. What happens? *The page becomes quieter and the action may lose its lead. This is useful for long working sessions and harmful on a poster.*

## Checklist

- The ground has a reason that names the subject.
- One colour leads. You can say which in one word.
- Each text pair is measured, including muted on raised.
- Accent appears once or twice per screen.
- Meaning never depends on colour alone.

## Sources

- [WCAG 2.2, contrast (minimum)](https://www.w3.org/TR/WCAG22/#contrast-minimum): the 4.5:1 and 3:1 levels (standard).
- [CSS Color 4, OKLCH](https://www.w3.org/TR/css-color-4/#ok-lab): the notation (standard).
- Origins describe the subject in our own words. Values were chosen by eye and then calculated. They are not measured from physical samples.
