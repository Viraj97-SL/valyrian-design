---
name: design-direction
description: Decides how a website, landing page, portfolio, dashboard or app should look before any frontend code is written. Use this skill whenever the user asks to build, design, redesign or restyle a site, page, UI or frontend, or writes a spec or plan for a project that has a user interface, even if they only say "make it look good", "premium", "modern" or "not AI-generated". Produces a brief, references, three rendered directions for the user to choose from, a DESIGN.md with tokens, and a storyboard that spec-driven tools can use. Not for small fixes to an existing interface or for backend work.
license: MIT
compatibility: The optional gate checker needs Node 20 or later. Everything else works without tools.
metadata:
  version: "0.10.0"
---

# Design direction

An engineering spec says what to build. It rarely says what it should look like, so the look falls back to the average of every site the model has seen. This skill fills that gap: it turns taste into written decisions, made in order, with the user choosing the direction.

Work through the gates below. Each one writes a file, so the decisions survive into later sessions and into any spec-driven tool.

## Size the work first

| Request | Do |
|---|---|
| New site, product UI or full redesign | All gates |
| One page or screen, no brand yet | All gates, kept short: brief and references in half a page, samples showing only the first screen, storyboard as a list |
| One new page in an existing design | Read the existing `DESIGN.md` or styles, then gates 1 and 6. Keep the established look |
| An existing page "looks generic" or "needs to look better" | Use `design-upgrade`, which keeps the content, forms and addresses. Start the gates only if the user wants a new idea or structure |
| User already gave a firm visual direction | Follow it exactly. Record it as the decision at gate 4, skip 2 and 3 |
| User says to skip the process | Skip it. Write a five-line brief, in chat or as a comment if nobody is reading, name the direction you chose and why, and build |
| User says "decide for me" or "don't wait" | That is not skipping. Run every gate and make the choice at gate 4 yourself |

The user's own words always win over anything in this skill, including when they ask for a look listed as a cliché.

## The gates

Templates are in `assets/`. Copy them into a `design/` folder in the project.

### 1. Brief → `design/brief.md`

Find out what only this subject has. Ask at most four short questions, in one message, and only for what the project does not already tell you. Read the README, existing content and data first. In a code project, look past the README to changelogs, decision records, test results and failed experiments. That is where the unusual true facts are.

Pick a **mode**, because it sets density, type and motion limits: `product`, `marketing`, `editorial` or `luxury`. Read `references/modes.md`.

Gather real content now: words, names, numbers, images. Layouts designed around placeholder text fall apart when the real text arrives. Mark gaps as gaps, especially facts a visitor needs, such as how to book, reach or contact someone. List them for the user instead of leaving them out silently. Never invent metrics, clients or testimonials. If a sample needs data that does not exist yet, make up plausible values and label them as sample data on the screen.

If you cannot ask, write your assumptions and open questions in the brief and carry on.

### 2. References → `design/references.md`

Collect five to eight, at least two from outside the web: a book, a sign, a machine, a building, a print. For each, write one **Take** (a specific decision worth borrowing) and one **Leave**.

If you cannot open a page, say you are working from memory and mark it. Never describe a site as if you had looked at it when you have not.

### 3. Directions → `design/directions.md` and three rendered samples

Read `references/direction.md` and `references/cliches.md` first. They explain how to find ideas and how to test whether they are yours or the default. Use `references/layout.md`, `references/colour.md` and `references/typography.md` while building the samples. For product mode, read `references/product.md` too.

Write three directions that differ in **idea, layout and type**. Three palettes on one layout is one direction. Build each as a small standalone HTML page. For marketing, editorial and luxury, show the opening, one real content section and a control. For a product, show the densest real screen with one task in progress, including what it looks like after the user acts. Put them in `design/samples/`. Use the same facts and main message in all three, so the user is comparing design and not copy. A direction may arrange them differently, or show one extra item its idea depends on.

Look at each sample in a browser before showing it, at phone, desktop and in-between widths. Around 900px is where labels and columns most often collide. If you cannot render, say so.

### 4. The user chooses → `design/decision.md`

Stop here. Show the three samples, say in one sentence each what they are betting on, name the one you would pick and why, then ask.

Do not fill in `decision.md` as if the user had chosen when they have not. Quote their words in it. Choosing is the part of design that belongs to the person whose site it is. If they have already told you to decide or not to wait, choose, and record in `decision.md` that they delegated it, quoting them. Delegating the choice does not cancel the comparison: still render the three samples, because the first idea is usually the default one. If only one file was requested, keep the `design/` folder beside it. If you are running unattended without that, end your turn here with the samples ready. "Mix A's type with B's layout" is a fine answer. Render the mix once before gate 5, or treat the first built section as that check.

### 5. Visual system → `DESIGN.md`

Turn the chosen direction into tokens plus reasons, following `assets/DESIGN.md`. Read `references/colour.md` and `references/typography.md`.

The file uses [Google's DESIGN.md format](https://github.com/google-labs-code/design.md). Some spec tools, such as Kiro and OpenSpec, use a similar filename for *technical* design. If the project root already has a `DESIGN.md` that is not a visual one, write to `design/DESIGN.md` and leave theirs alone.

Name every foreground after its background (`accent` and `on-accent`), so contrast can be checked by script.

### 6. Storyboard → `design/storyboard.md`

Read `references/layout.md`, and `references/motion.md` if anything moves. For each section write its purpose, content, layout, phone layout, motion and needed assets. If two sections have the same purpose, merge them. If two neighbouring sections have the same layout, change one.

End with acceptance criteria that can be checked, taken from `references/rules.md`.

### Then hand over

- **Spec-driven project:** point the spec, plan and tasks at `design/` and `DESIGN.md`. Copy the acceptance criteria into the spec. Make the first UI task "build one section and review it".
- **No spec tool:** build the hardest section first, review it with the `design-review` skill, then build the rest.

Building one section first matters: a wrong radius or a weak heading costs one edit now and forty later.

## Checking progress

If Node is available, run this from the skill folder, giving the project path:

```bash
node scripts/gates.mjs /path/to/project --require 3
```

Use 3 before showing the samples and 4 before starting the visual system. It lists every gate and exits with an error if the one you name, or any before it, is incomplete. It reads files only, so it cannot tell whether a person really made the choice. That part is on you.

## Other skills in this plugin

**Do not settle for flat pictures.** For marketing and luxury work, at least one of the three directions should be built around something that looks real: the client's own photographs or footage, a rendered product picture (`design-studio`), a scroll film (`design-cinema`) or one tactile object (`design-pieces`). People read flat vector scenes as cheap, even when they are well drawn.

`design-library` has themes, palettes and fonts for gate 5. `design-patterns` has working page parts, and `design-templates` whole pages, for gate 6 and the build. `design-handbook` explains the theory. Use them as material after the idea exists, not as a substitute for it.

## Reference files

Read only what the current gate needs.

| File | When |
|---|---|
| `references/modes.md` | Gate 1 |
| `references/direction.md`, `references/cliches.md` | Gate 3 |
| `references/colour.md`, `references/typography.md`, `references/layout.md` | Gates 3, 5 and 6 |
| `references/product.md` | Product mode, gates 3 and 6 |
| `references/motion.md` | Gate 6, or earlier if a sample moves |
| `references/illustration.md` | When there are no photographs |
| `references/rules.md` | Acceptance criteria, or when asked why a rule exists |
