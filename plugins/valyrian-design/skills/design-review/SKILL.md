---
name: design-review
description: Reviews a built website, page or UI by looking at the rendered result and running design, accessibility and responsive checks. Use this skill after building or changing a frontend, when the user asks for a design review, critique, polish or UX check, says a page looks generic, rough, basic, off or AI-generated, or wants to know whether a site is ready to ship. Works with or without a DESIGN.md.
license: MIT
compatibility: Scripts need Node 20 or later. Screenshots need Playwright with Chromium. Without them, review from source and say so.
metadata:
  version: "0.3.0"
---

# Design review

Judge the page a visitor sees, not the code or the intentions behind it. Code that names a "signature moment" does not prove there is one on the screen.

## 1. Know what it was meant to be

Read `design/brief.md`, `design/decision.md`, `DESIGN.md` and `design/storyboard.md` if they exist. If not, write one line each for audience, job and mode, and confirm them with the user when they matter to the verdict.

## 2. Run the checks

From this skill's folder:

```bash
node scripts/check.mjs /path/to/project/src /path/to/project/DESIGN.md
```

```bash
node scripts/capture.mjs http://localhost:3000 --out /path/to/project/design/shots
```

- `check.mjs` reads source. Levels are error, warning, hint and info. Hints are possible clichés, never failures.
- `capture.mjs` takes screenshots at four widths, with reduced motion and without scripts, and measures overflow, target size and line length. It runs axe if `axe-core` is installed. Run it from the project folder, so it finds the project's Playwright. If Playwright is missing, ask before installing it.

Treat results as leads. A static check cannot see everything, and it can be wrong. Confirm each one before reporting it.

## 3. Look at the screenshots

Open every one. Start with the phone. If the page animates on load, also capture it in the first second, since a half-finished animation can say something false. Read `references/rubric.md` and answer its questions from what you see.

If you built the page yourself, you will be too kind to it. When subagents are available, give the screenshots, brief and rubric to a fresh one, without your opinion of the work. Otherwise, list the three weakest things before anything good.

## 4. Report → `design/review.md`

Lead with a verdict: **ship**, **fix first** or **rethink**. Choose rethink when the idea is missing, because polishing will not add one.

Then list at most ten findings, most important first:

| | Where | What a visitor experiences | Fix | Basis |
|---|---|---|---|---|

**Basis** is a rule id from `references/rules.md`, a line in the brief or storyboard, or "judgement". Say when it is judgement. Do not present taste as a standard.

State what was not checked, for example real devices, screen readers or real-user speed.

## 5. Fix and learn

Fix only if asked, starting with errors, then hierarchy, then details. Capture again afterwards and compare with the earlier screenshots, because fixes in one place often break another.

When the user rejects something, add it to "Do's and Don'ts" in `DESIGN.md` as a rule with its reason. That is how the next page starts from their taste.
