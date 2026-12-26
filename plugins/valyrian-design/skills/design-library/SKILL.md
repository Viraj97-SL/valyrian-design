---
name: design-library
description: Ready design material for websites and apps, including complete colour themes with contrast already checked, extra palettes, font pairings, and open-licence font files with licences. Use this skill whenever the user needs colours, a theme, a palette, dark mode, fonts, typography or design tokens for a site or app, or asks for something more distinctive than default styling.
license: MIT
metadata:
  version: "0.2.0"
---

# Design library

| Need | File |
|---|---|
| A complete theme | `references/themes.md` to choose, `assets/themes.css` or `assets/themes.json` to use |
| Only colours | `references/palettes.md` |
| Fonts | `references/font-pairings.md` to choose, `fonts/` for files, `fonts/fonts.css` for the declarations |
| To see them | `assets/theme-explorer.html`, `assets/font-pairings.html` |

## Use

1. Start from the subject, not the list. Write one line on what the subject's materials, places or tools look like, then find the theme nearest to that.
2. Copy one theme's tokens into the project. Do not ship the whole file.
3. Change it. Take the accent from something the subject really owns, choose the display face for its actual headline, and set the radius and spacing to suit the content. A theme used unchanged is a template.
4. After changing any colour, check contrast again with the `design-review` script.
5. Copy only the font files you use, with their `-OFL.txt` licence.

If the project already has a brand or a `DESIGN.md`, that wins.
