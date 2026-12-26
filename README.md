# valyrian-design

**Design knowledge, working examples and a process for building sites that do not look AI-made.**

**103 working pages, 298 React and Tailwind components, a 15-chapter handbook, 101 themes and 57 font families**, for you to read and for your AI agent to build from.

| [![Product stage](showcase/hero-product-stage.jpg)](plugins/valyrian-design/skills/design-patterns/assets/hero-product-stage.html) | [![Tidal island house](showcase/luxury-hotel.jpg)](plugins/valyrian-design/skills/design-templates/assets/luxury-hotel.html) | [![Pictured operations screen](showcase/app-dashboard.jpg)](plugins/valyrian-design/skills/design-templates/assets/app-dashboard.html) |
|---|---|---|
| [![Five machines, five songs](showcase/music-artist.jpg)](plugins/valyrian-design/skills/design-templates/assets/music-artist.html) | [![Scroll sequence](showcase/scroll-sequence.jpg)](plugins/valyrian-design/skills/design-patterns/assets/scroll-sequence.html) | [![Phone app shown working](showcase/mobile-app-landing.jpg)](plugins/valyrian-design/skills/design-templates/assets/mobile-app-landing.html) |
| [![Same yard, four years](showcase/hero-before-after.jpg)](plugins/valyrian-design/skills/design-patterns/assets/hero-before-after.html) | [![A valley you can light](showcase/webgl-globe-or-terrain.jpg)](plugins/valyrian-design/skills/design-patterns/assets/webgl-globe-or-terrain.html) | [![Data scientist who makes you guess](showcase/portfolio-data-scientist.jpg)](plugins/valyrian-design/skills/design-templates/assets/portfolio-data-scientist.html) |
| [![Lookbook you can lay flat](showcase/fashion-label.jpg)](plugins/valyrian-design/skills/design-templates/assets/fashion-label.html) | [![Scroll is the clock](showcase/data-story.jpg)](plugins/valyrian-design/skills/design-templates/assets/data-story.html) | [![A home sold by its daylight](showcase/property-listing.jpg)](plugins/valyrian-design/skills/design-templates/assets/property-listing.html) |

Every picture is one HTML file, drawn in code, with no libraries. To browse them all, clone the repo and open `index.html`.

## What is inside

| | |
|---|---|
| [**Handbook**](plugins/valyrian-design/skills/design-handbook/references) | Theory from zero, with worked examples, exercises and sources |
| [**Library**](plugins/valyrian-design/skills/design-library) | 40 original themes with 22 dark companions, 61 open themes such as Catppuccin and daisyUI, 60 palettes, 68 colour ramps, 40 font systems, 57 open-licence font families |
| [**Patterns**](plugins/valyrian-design/skills/design-patterns/SKILL.md) | 67 page parts: heroes, scrollytelling, WebGL, 3D, type, marquee, navigation, forms, pickers, kanban, chat, maps, charts, dashboards |
| [**Templates**](plugins/valyrian-design/skills/design-templates/SKILL.md) | 31 whole pages: portfolios, SaaS, AI and API products, apps, dashboards, shops, restaurant, hotel, fashion, law, clinic, property, museum, music, charity, course, blog, wedding, articles, docs, events |
| [**React kit**](plugins/valyrian-react-kit/README.md) | A separate plugin: 298 credited components from shadcn/ui, Magic UI, Motion Primitives, Cult UI, Kibo UI and HyperUI |
| [**Direction**](plugins/valyrian-design/skills/design-direction/SKILL.md) | A process: brief, three rendered directions, your choice, tokens, storyboard |
| [**Review**](plugins/valyrian-design/skills/design-review/SKILL.md) | Opens the finished page and checks what a visitor would notice |

### Handbook chapters

1. [How people see](plugins/valyrian-design/skills/design-handbook/references/01-how-people-see.md)
2. [Layout and space](plugins/valyrian-design/skills/design-handbook/references/02-layout-and-space.md)
3. [Colour and 60:30:10](plugins/valyrian-design/skills/design-handbook/references/03-colour.md)
4. [Typography](plugins/valyrian-design/skills/design-handbook/references/04-typography.md)
5. [UX principles](plugins/valyrian-design/skills/design-handbook/references/05-ux-principles.md)
6. [Navigation, forms and states](plugins/valyrian-design/skills/design-handbook/references/06-navigation-forms-and-states.md)
7. [Accessibility](plugins/valyrian-design/skills/design-handbook/references/07-accessibility.md)
8. [Responsive design and performance](plugins/valyrian-design/skills/design-handbook/references/08-responsive-and-performance.md)
9. [Words and content](plugins/valyrian-design/skills/design-handbook/references/09-words-and-content.md)
10. [Motion and scroll](plugins/valyrian-design/skills/design-handbook/references/10-motion-and-scroll.md)
11. [Charts and data](plugins/valyrian-design/skills/design-handbook/references/11-charts-and-data.md)
12. [Premium and luxury](plugins/valyrian-design/skills/design-handbook/references/12-premium-and-luxury.md)
13. [Case studies of real sites](plugins/valyrian-design/skills/design-handbook/references/13-case-studies.md)
14. [Trends](plugins/valyrian-design/skills/design-handbook/references/14-trends.md)
15. [Process and spec-driven work](plugins/valyrian-design/skills/design-handbook/references/15-process.md)

## Why

Spec-driven development gives an AI agent a precise engineering brief and says little about how the thing should look. The agent fills the gap with the average of every site it has seen, which is why the code can be excellent and the page still looks generated.

The direction skill adds the missing step. The agent studies your subject, renders three different directions, and waits. **You choose.** Your choice becomes a visual system and a storyboard that your spec can point to. After the build, a second skill opens the real page and reviews what a visitor would see.

> **Does it make better pages?** Not shown yet. The first [two blind votes](evals/README.md) were one win and one loss, using an early version without the handbook, library or templates. Every result is published there.

## Install

**Claude Code**

```text
/plugin install valyrian-design --marketplace Viraj97-SL/valyrian-design
```

For React and Tailwind projects, add the [component kit](plugins/valyrian-react-kit/README.md): 298 components from shadcn/ui, Magic UI, Motion Primitives, Cult UI, Kibo UI and HyperUI, with credit and a search tool.

```text
/plugin install valyrian-react-kit --marketplace Viraj97-SL/valyrian-design
```

**Tools with MCP but no skills**: there is a small read-only [MCP server](packages/mcp-server/README.md).

**claude.ai**: under Customize, open Plugins, choose *Add marketplace* and enter `Viraj97-SL/valyrian-design`.

The skills use the open [Agent Skills](https://agentskills.io) format, so other agents should be able to read the folders in `plugins/valyrian-design/skills/`. That has not been tested yet.

## Use

Ask for what you want in ordinary words:

```text
Design a portfolio for a marine biologist. Show me directions before you build.
```

```text
Build a landing page for my pottery studio. Use the library and patterns, and make it feel like clay, not like a template.
```

```text
Teach me why my colours look muddy, using my own site as the example.
```

```text
Review the design of http://localhost:3000 and tell me what looks generic.
```

## How the direction process works

| Gate | You get |
|---|---|
| 1. Brief | `design/brief.md`: audience, one job, mode, real content |
| 2. References | `design/references.md`: what to take from each, and what to leave |
| 3. Directions | Three rendered HTML samples with different ideas, layouts and type |
| **4. Your choice** | `design/decision.md`, in your words. The agent stops until you answer |
| 5. Visual system | `DESIGN.md`: tokens and reasons, in [Google's open format](https://github.com/google-labs-code/design.md) |
| 6. Storyboard | `design/storyboard.md`: each section's purpose, phone layout, motion, and pass or fail criteria |
| Build | Your usual flow, starting with one section |
| Review | `design/review.md`: a verdict and at most ten findings, from the rendered page |

A dashboard and a hotel should not share a style, so every project starts by choosing a mode: product, marketing, editorial or luxury.

**With Spec Kit**, install the [extension](integrations/spec-kit/README.md), which offers the design stage before `/speckit.specify`. **With OpenSpec, Kiro or your own process**, run the gates first, then cite `design/` and `DESIGN.md` in your spec and tasks. Kiro and OpenSpec use a similar filename for technical design, so the skill checks before writing and never replaces theirs.

## Rules that show their evidence

Design advice often presents taste as fact. Here, each of the 34 rules states how strong its evidence is, how the source was read and when to break it. For example, 60:30:10 is listed as a convention, because we found no study testing it, while a pause button on moving content is a WCAG requirement.

See the [rules](plugins/valyrian-design/skills/design-review/references/rules.md) and the [claims that did not hold up](research/README.md).

## The checks

They need Node 20 or later and have no dependencies. Screenshots need Playwright.

```bash
node plugins/valyrian-design/skills/design-review/scripts/check.mjs path/to/src
```

```bash
node plugins/valyrian-design/skills/design-review/scripts/capture.mjs http://localhost:3000
```

They find missing labels, blocked zoom, weak contrast, sideways scrolling, motion that ignores reduced-motion settings, and similar faults. They cannot tell you whether a page is good. That takes looking at it.

## More

[Roadmap](ROADMAP.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Neighbouring projects worth using](research/README.md#neighbouring-projects)

Code is MIT licensed. Fonts keep their own open licences.
