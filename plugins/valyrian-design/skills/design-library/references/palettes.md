# Palettes

## In short

- 24 palettes, each taken from a subject. They hold colour only: no fonts, radius or motion. For complete systems see [themes.md](themes.md).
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
