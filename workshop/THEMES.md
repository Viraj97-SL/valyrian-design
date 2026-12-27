# Fonts, palettes and themes: the bar

Lives in `plugins/valyrian-design/skills/design-library/`. Read its SKILL.md, `references/` and `scripts/build-themes.mjs` first, then `workshop/research/type-and-colour.md` and `palettes-30.json`. Nobody has looked at those palettes or faces yet: look at every one before you add it, and drop the weak.

- **Typefaces**: about 40 new OFL families with character. Confirm the licence from the family's own OFL file; no Reserved Font Name; subset to Latin and convert to WOFF2 the way the present ones were; keep variable axes; licence file beside each. State the languages kept. Under 60 KB each where possible.
- **Pairings**: 25, each shown as a finished piece of real design (a menu, a ticket, a record sleeve, a spec sheet, a fare table), photographed or beautifully typeset, never as a specimen sheet.
- **Palettes**: 30 from the research, each named after a real material, shown on a rendered object made of that material, with roles, contrast computed by script for every text pair, and a colour-blind safe data ramp derived from it.
- **Themes**: 12 full directions with palette, pairing, corner shape, border, shadow, texture and motion character, clearly different from each other and from the 40 we have. Each shown on the same small page (header, headline, button set, form field, card, chart, table, quotation) in light and dark, so they can be compared.
- **Exports** we lack, generated from one source by script and tested: CSS variables, Tailwind v4 `@theme`, shadcn variables, W3C design tokens JSON.
- An explorer page where you change theme, palette and pairing on a real page and copy the result, good enough that people would visit it for its own sake.
- Two stages. Wait for the lead after the first: (1) contact sheets of all candidate faces, palettes and 4 themes, pushed to `workshop/review/wave3/themes/`, message with commit id; (2) the rest.
