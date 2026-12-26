---
description: "Review the rendered interface against the design files and the spec"
---

# Design review

## User input

$ARGUMENTS

## Steps

If the `design-review` skill from the valyrian-design plugin is available, follow it. Otherwise:

1. Read `design/brief.md`, `design/decision.md`, `DESIGN.md`, `design/storyboard.md` and the active spec.
2. Open the running interface at 390, 768 and 1440 px, and again with reduced motion. Take screenshots and look at them. If you cannot open it, say so and review the source, marking the verdict as provisional.
3. Check the hard limits: text contrast of 4.5:1, visible keyboard focus, a label on every field, no sideways scrolling at 320 px, targets of at least 24 px, a pause control for anything that moves by itself for more than five seconds, and nothing hidden without motion or scripts.
4. Go through each acceptance criterion and answer yes or no with evidence.
5. Ask the harder questions. What do you look at first? Would the design still work with a competitor's name on it? Did the chosen direction survive the build?
6. Write `design/review.md`: a verdict of ship, fix first or rethink, then at most ten findings with place, effect on the visitor, fix and basis. Mark opinions as judgement.

Do not change code in this step unless the user asked for fixes. Suggest new tasks for the findings instead.
