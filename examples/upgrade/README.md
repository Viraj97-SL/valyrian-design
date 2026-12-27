# Worked example: Hollin Yard Cycles

An invented bicycle repair shop, upgraded with the `design-upgrade` skill. All details are sample data. The pictures are renders made by `render/scene.py`.

- `before/` is a typical generated landing page: gradient opening, emoji cards, seven price cards.
- `after/` is the same site after the upgrade.

To look at both, from the repository root:

```bash
node plugins/valyrian-design/skills/design-upgrade/scripts/before-after.mjs examples/upgrade/before examples/upgrade/after --out /tmp/pairs
node plugins/valyrian-design/skills/design-upgrade/scripts/inventory.mjs --compare examples/upgrade/before examples/upgrade/after
node examples/upgrade/contract.mjs examples/upgrade/before examples/upgrade/after
```

To try the wheel, serve `after/` (for example `python3 -m http.server --directory examples/upgrade/after`). Opened as a file, the page shows the still picture.

## The idea

A bicycle is not handed back until its wheel runs true. It gave the headline, the opening picture, the one tactile piece (a wheel you can spin) and the booking tag.

## Moves made, in order

1. Real pictures: the truing stand, a spoke key on a nipple, tools on the bench, a drivetrain.
2. Filler removed: emoji, sparkle badge, gradient text, "seamless", the lifting cards.
3. A headline from the idea. Big Shoulders with Familjen Grotesk.
4. Colour from the pictures: plaster, enamel, brass, manila.
5. Prices as one list. Steps as a real ordered list.
6. One tactile piece, `after/spin.js`.
7. The booking form as a job tag, with the same fields.

## What must not change, and whether it did

| Kept | How it was checked |
|---|---|
| `/` and `/privacy.html`, all four anchors | inventory |
| Form name, action, method, seven fields, choices, required | inventory, and the request body compared |
| Analytics events and `data-track` values | `contract.mjs` |
| Title, description, canonical, Open Graph, structured data | inventory |
| Every price, the hours, phone, email, both questions | inventory |
| `app.js` | byte for byte the same |

## Lines to check by eye

The comparison reports eight headings as reworded. Each is deliberate:

| Before | After |
|---|---|
| Your Trusted Partner for Bike Repair | Not handed back until it runs true. |
| Why Choose Us | A quarter turn at a time |
| Expert Mechanics | Flat tyre to full strip-down |
| Fast Turnaround | Back the same day or the next |
| Fair Pricing | A price before a spanner moves |
| Simple, Transparent Pricing | Prices |
| How It Works | How it works |
| Ready to Get Started? | Put your name on a tag |

"Now booking for this week" moved from a badge into the opening sentence. "Bike Repair" stays in the title and the first paragraph. On a live site the owner should approve the wording, and someone should watch search traffic after the change.

One old fault is fixed: without scripts, the phone menu could not be opened. `contract.mjs` names it as the only allowed difference.

## What it costs

The old page was a few kilobytes. On a desktop the new one needs about 200 KB for its opening (picture, fonts, code), about 160 KB of pictures as you scroll, and then 1.05 MB of wheel frames after everything else (0.69 MB on phones). The frames are skipped when the browser asks to save data.

## Not tested

Real phones, screen readers, a real booking server, live analytics.

## Rendering again

`render/render.sh` needs Python 3.13 with `bpy==5.3.1`, `numpy` and `pillow`. It takes about an hour on four processor cores.
