# valyrian-design

**The design stage that comes before AI writes your frontend.**

Spec-driven development gives an AI agent a precise engineering brief and says little about how the thing should look. The agent fills the gap with the average of every site it has seen, which is why the code can be excellent and the page still looks generated.

These skills add the missing step. The agent studies your subject, renders three different directions, and waits. **You choose.** Your choice becomes a visual system and a storyboard that your spec can point to. After the build, a second skill opens the real page and reviews what a visitor would see.

[![Three designs for the same control screen: a dark timeline, a pale green diagram and a pink logbook beside a table](examples/pump-control/preview.webp)](examples/pump-control/README.md)

*One request, three directions: a deadline, a supply line, a logbook. [See the example](examples/pump-control/README.md).*

> Early version. The process, checks and tests work. Whether people prefer the results is not shown: the [first blind vote](evals/README.md) went to the version made without these skills. Every result is published there.

## Install

**Claude Code**

```text
/plugin install valyrian-design --marketplace Viraj97-SL/valyrian-design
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
Review the design of http://localhost:3000 and tell me what looks generic.
```

## What happens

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

## Patterns

Five common parts are solved as working pages with no dependencies: [scrollytelling, charts, openings, marquees and transitions](plugins/valyrian-design/skills/design-patterns/SKILL.md). Phones, keyboards, reduced motion and missing JavaScript are handled. The look is a placeholder for yours.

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

MIT licensed.
