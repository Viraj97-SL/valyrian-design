---
name: design-upgrade
description: Upgrades a website that already exists and works but looks generic or AI-made, so that it looks expensive without breaking it. Use this skill when the user has a live or built site and asks to make it look better, premium, less like a template or less AI-generated, to give it a facelift or a visual refresh, or to improve the look while keeping the content, routes, forms, tracking, search ranking and tests. Changes the code in small reversible steps and checks that nothing was lost. Not for a new site or a full rethink of what the site does, and not for a report without changes.
license: MIT
compatibility: The inventory script needs Node 20 or later. Before and after pictures need Playwright with Chromium. Rendered pictures are optional and use Blender as a Python module.
metadata:
  version: "0.5.0"
---

# Design upgrade

The site works. People use it, search engines know it, and someone's inbox receives its forms. The job is to change how it looks and nothing that it does.

| Skill | Use it when |
|---|---|
| `design-upgrade` (this one) | There is a working site and you will change its code |
| `design-direction` | There is nothing yet, or the user wants a new idea, structure and content |
| `design-review` | The user wants findings, not changes |

If the page's job, audience or content must change, that is new work. Say so and use `design-direction`.

## 1. Capture it as it is

Commit or branch first, so every step can be undone. Keep an untouched copy or build of the old site: you will need it for comparison.

```bash
node scripts/inventory.mjs <built-site> --out design/upgrade/before.json
node scripts/before-after.mjs <old-site> --out design/upgrade/start --routes /,/prices
```

Paths are from this skill's folder. For a framework or server site, pass the running address and add `--dom`, then take the inventory from the saved `dom/` folder. Open every picture, phone first.

## 2. Write down what must not change → `design/upgrade/keep.md`

Read `before.json`, then add what a script cannot see:

- **Addresses:** every route and anchor other people may have linked.
- **Meaning of the copy:** prices, hours, contacts, legal text, promises. Wording may tighten; facts may not move or vanish.
- **Forms:** action, method, field names, choices, what is required, what happens after sending.
- **Analytics:** event names, their data, and the attributes that fire them.
- **Tests:** run them now and record the result. Note selectors they depend on.
- **Search and sharing:** title, description, canonical, structured data, `h1`, alt text.
- **Access:** keyboard order, focus, labels, contrast, reduced motion, no-script behaviour.

If there are no tests, write a small one for the main task before touching anything: fill the form, intercept the request, record what was sent and which events fired, and try the page without scripts and on a phone. Run it against both versions at the end. If you fix an old fault on the way, commit it on its own and list it in the check as a named exception.

Claims you cannot verify ("trusted by thousands", star ratings) are not yours to delete or to polish. List them and ask.

## 3. Find the one idea

Ask what this business does that could not be said of the next one: an object, a gesture, a standard they hold, something left on the bench. Write one sentence, for example "A bicycle is not handed back until the wheel runs true." The headline, the pictures and the one tactile piece all come from it. If you cannot write it, ask the owner one question. Do not invent facts about them.

If the user chose a direction already, follow it. Otherwise show the sentence and the first section, then carry on unless they object.

## 4. Choose the moves

Read `references/moves.md`. Pick by effect against risk, and stop when the page is good: five or six moves done well are enough.

| Order | Moves | Effect | Risk |
|---|---|---|---|
| 1 | Real pictures, clear the filler | Very high | Low |
| 2 | Type, colour from the subject | High | Low |
| 3 | Layout rhythm, lists instead of cards | High | Medium |
| 4 | One tactile piece or one film | High, if it belongs | Medium |
| 5 | Form, motion, details | Medium | Medium to high |

Pictures come first because no amount of styling rescues a page with nothing to look at. Use the owner's photographs if they are good. If not, render (`design-cinema` has the lighting notes) and say on the page or in the handover that the pictures are renders, not their premises. Never pass a render off as their shop or their work.

## 5. Change it in small steps

- One section first, usually the opening. Show it, or look at it hard, before doing the rest.
- One move per commit, each leaving the site working.
- Restyle existing markup before replacing it. Keep `id`, `name`, `data-*` and class names that scripts or tests use.
- Put new behaviour in new files, so removing it is one deleted line.
- Fonts from `design-library`, served locally, with their licences. Pictures with `width`, `height`, `alt` and a phone size.
- Check the header and the words against the picture at in-between widths too, around 768, 960 and 1200px. That is where a picture that suits a phone and a desktop collides with the menu.
- Anything animated works without scripts, respects `prefers-reduced-motion`, can be used by keyboard, and rests when off screen.

## 6. Compare and prove

```bash
node scripts/before-after.mjs <old-site> <new-site> --out design/upgrade/compare
node scripts/inventory.mjs --compare design/upgrade/before.json <new-built-site>
```

1. Open every pair at every width. For each section ask: is the new one clearly better, or only different? Put back or redo the ones that are only different.
2. Clear every `broken` line. Explain every `check` line, or restore what it names.
3. Run the existing tests and your behaviour check on both versions.
4. Run `design-review`'s `capture.mjs` on the new site: scroll shots, contact sheets, contrast measured on the pixels behind the words, overflow and page weight. `before-after.mjs` only makes the pairs.
5. Weigh the page before and after. Say what the pictures cost.

## 7. Hand over

Report: the idea, the moves made, what was deliberately left alone, each `check` line with its reason, what was not tested (real devices, screen readers, live analytics), and how to undo it.

A worked example, a bicycle repair shop before and after, is in the [repository](https://github.com/Viraj97-SL/valyrian-design/tree/main/examples/upgrade).
