---
description: "Set the design direction before specifying: brief, references, three rendered samples, your choice, tokens, storyboard"
---

# Design direction

## User input

$ARGUMENTS

## Steps

If the `design-direction` skill from the valyrian-design plugin is available, follow it and then go to "Hand over". Otherwise follow the short version here.

If the feature has no user interface, say so and stop. If `design/decision.md` and a visual `DESIGN.md` already exist, keep that look, do only step 6 for the new screens, and hand over.

1. **Brief**, `design/brief.md`. Subject, audience, one job, and a mode: product, marketing, editorial or luxury. List what only this subject has: materials, tools, units, documents, habits. Gather real content. Mark gaps and invent nothing.
2. **References**, `design/references.md`. Five to eight, two or more from outside the web, each with one thing to take and one to leave. Say which you have not actually seen.
3. **Directions**, `design/directions.md` and `design/samples/a.html`, `b.html`, `c.html`. First describe the obvious page any similar brief would get. Then write three directions that differ in idea, layout and type, not only colour. Render each with the same real content and look at it at phone and desktop width.
4. **The user chooses**, `design/decision.md`. Show the samples, recommend one, and stop until the user answers. Record their words. If they have already told you to decide, choose, and record that they delegated it.
5. **Visual system**, `DESIGN.md` in [Google's format](https://github.com/google-labs-code/design.md): tokens in the front matter, reasons below. Name foregrounds after backgrounds, such as `primary` and `on-primary`, with at least 4.5:1 contrast for text. If a `DESIGN.md` for technical design exists, write `design/DESIGN.md` instead.
6. **Storyboard**, `design/storyboard.md`. For each section: purpose, content, layout, phone layout, motion with its still version, states, assets. End with criteria that can be answered yes or no.

## Hand over

Tell the user the design is ready for `/speckit.specify`, and carry these into the next steps:

- **Spec:** link `design/brief.md`, `design/storyboard.md` and `DESIGN.md`. Copy the acceptance criteria into the success criteria.
- **Plan:** treat `DESIGN.md` tokens as constraints.
- **Tasks:** the first interface task builds one section and reviews it in a browser before the rest begins. Each interface task names its storyboard section.
