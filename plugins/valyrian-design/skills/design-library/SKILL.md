---
name: design-library
description: Ready design material for websites and apps, including 12 theme directions with their own layout, 30 palettes taken from real materials, 40 original colour themes with contrast already checked, 61 open themes such as Catppuccin and daisyUI, 60 palettes, chart ramps, 40 font systems, and open-licence font files with licences. Use this skill whenever the user needs colours, a theme, a palette, dark mode, fonts, typography or design tokens for a site or app, or asks for something more distinctive than default styling.
license: MIT
metadata:
  version: "0.10.0"
---

# Design library

| Need | File |
|---|---|
| A complete theme of our own (40, with 22 dark companions) | `references/themes.md` to choose, `assets/themes.css` or `assets/themes.json` to use |
| A known open theme (61, such as daisyUI, Catppuccin, Nord, Dracula) or a chart ramp (68) | `references/open-themes.md`, `assets/open-themes.css` or `.json`, licences in `licenses/` |
| Only colours (60 palettes) | `references/palettes.md` |
| A theme with its own layout and character (12 directions) | `references/directions.md` to choose, `assets/directions.css` with `assets/direction-tokens.css`, ready exports in `assets/exports/` |
| Colours named after a material (30, each pictured) | `references/material-palettes.md`, `assets/material-palettes.css` |
| Fonts (93 families) | `references/pairing-pieces.md` (25 pairings on real things) and `references/font-pairings.md` (40 systems) to choose, `fonts/` for files, `fonts/fonts.css` for the declarations |
| CSS variables, Tailwind v4, shadcn or design tokens | `node scripts/export-theme.mjs <id> --format shadcn` |
| To see them | `studio/theme-studio.html` (start from a material, change theme and type, copy the result), `assets/theme-explorer.html`, `assets/open-themes.html`, `assets/font-pairings.html` and its two sequels |

These files are long. Search them for a word from the subject, such as "garden" or "night", instead of reading them whole.

## Use

1. Start from the subject, not the list. Write one line on what the subject's materials, places or tools look like, then find the theme nearest to that.
2. Copy one theme's tokens into the project. Do not ship the whole file.
3. Change it. Take the accent from something the subject really owns, choose the display face for its actual headline, and set the radius and spacing to suit the content. A theme used unchanged is a template.
4. After changing any colour, check contrast again with the `design-review` script.
5. Our own themes pass contrast. Many open themes do not in their published form, so use the adjusted values where the file marks a failing pair.
6. Copy only the font files you use, with their `-OFL.txt` licence.

If the project already has a brand or a `DESIGN.md`, that wins.
