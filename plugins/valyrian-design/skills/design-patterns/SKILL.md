---
name: design-patterns
description: Tested, dependency-free starting points for scrollytelling, marquees and logo tickers, hero or opening sections, charts and data stories, and page or list transitions, with accessible, phone, reduced-motion and no-JavaScript behaviour already solved. Use this skill whenever a page needs one of these, or when an existing one is janky, breaks on phones, ignores reduced motion or looks like a template.
license: MIT
compatibility: Plain HTML, CSS and JavaScript that can be adapted to any framework.
metadata:
  version: "0.1.0"
---

# Design patterns

Each pattern has a guide in `references/` and a working page in `assets/`. The behaviour is finished; the look is a placeholder. Shipping the demo styling unchanged would turn it into the next template.

## Choose

| Need | Guide | Working page |
|---|---|---|
| Explain something step by step while scrolling | `references/scrollytelling.md` | `assets/scrollytelling.html` |
| Show numbers | `references/charts.md` | `assets/charts.html` |
| First screen of a page | `references/openings.md` | `assets/openings.html` |
| A moving strip | `references/marquee.md` | `assets/marquee.html` |
| List to detail, filtering, dialogs | `references/transitions.md` | `assets/transitions.html` |

## Use

1. Read only the guide you need, starting with "When not to". Often a still version is better, and saying so is a good answer.
2. Copy the relevant part of the working page into the project's stack. Keep the structure, focus handling and media queries, because that is where the hard problems are solved.
3. Restyle it from the project's `DESIGN.md`: type, spacing, shape and motion, not only the colour variables.
4. Replace all demo content with real content.
5. Check it against the guide's acceptance criteria at phone width, with reduced motion, and with scripts off.

If the project already uses a suitable library, use that and carry the behaviour over. Do not add a second animation or chart library for one effect.
