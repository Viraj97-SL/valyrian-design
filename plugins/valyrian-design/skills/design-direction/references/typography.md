# Typography

## Give every typeface a job

Write the job in one line: "Carries names of ports and times in narrow columns." If you cannot, drop the typeface. One family used well beats a pairing without a reason. If you use two, make them clearly different and give them different work.

No research we found supports pairing formulas or a magic scale ratio. Choose by looking at the real words at the real size.

## Choosing

1. Set the actual headline and an actual paragraph, not a specimen sentence.
2. Check the characters the content needs: accents, currency, fractions, tabular figures, Sinhala, Tamil, Arabic or other scripts.
3. Compare at least four candidates. The first one that comes to mind is likely the default for every similar brief.
4. Check the licence before adding a file.

Open-licence families worth comparing, all in [google/fonts](https://github.com/google/fonts/tree/main/ofl) under the SIL Open Font License:

| Job | Candidates |
|---|---|
| Text and long reading | Newsreader, Source Serif 4, Literata |
| Display with character | Bricolage Grotesque, Fraunces, Gloock, Young Serif, Unbounded |
| Quiet interface text | Instrument Sans, Hanken Grotesk, Schibsted Grotesk, Figtree, Onest |
| Wide control over shape | Roboto Flex, Google Sans Flex |

Fraunces, Instrument Serif, Space Grotesk and Inter are good typefaces that generated pages overuse. Pick them for a reason you can write down.

**Never bundle:** Apple's San Francisco fonts (licensed only for mock-ups of Apple platform interfaces), or files from Fontshare without reading that font's licence.

## Setting

These are starting points from craft, not rules.

| | Size | Line height | Tracking |
|---|---|---|---|
| Body | 16 to 18px, up to 20 for long reading | 1.5 to 1.6 | 0 |
| Subheads | 1.25 to 2 times body | 1.2 to 1.3 | 0 to -0.01em |
| Display | As large as the idea needs | 0.95 to 1.1 | -0.01 to -0.03em |

- Keep body lines to about 75 characters. Start from `max-width: 52ch` and count the result. `ch` is the width of a zero, and most letters are narrower, so in the text fonts we measured `65ch` held 76 to 99 characters.
- Big contrast between sizes looks deliberate. Several sizes close together look like a mistake.
- Fluid sizes use `rem` in both ends of `clamp()`, with the maximum no more than 2.5 times the minimum.
- Use `text-wrap: balance` for headings, real quotation marks, and `font-variant-numeric: tabular-nums` where numbers line up.

## Loading

Self-host WOFF2 and subset it. Preload only the file used in the first screen. Set `font-display: swap` with a fallback adjusted by `size-adjust`, so text does not jump. Ship the licence text next to the font files. If the licence declares a Reserved Font Name, a subset or converted file counts as modified and needs another name.
