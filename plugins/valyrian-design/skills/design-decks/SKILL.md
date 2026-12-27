---
name: design-decks
description: Slide decks as one HTML file that also prints to PDF, with three finished decks to start from (an engineering case study, a product pitch and a data report with charts), twenty slide layouts, presenter view and a script that checks what a room cannot read. Use this skill when the user wants a presentation, pitch deck, project talk or report slides that look designed.
license: MIT
compatibility: A modern browser to show a deck. Node to build one. Playwright with Chromium to check it, write the PDF and draw charts.
metadata:
  version: "0.10.0"
---

# Decks

A deck is a folder of `deck.json`, `deck.html`, `theme.css` and `img/`. One script turns it into one HTML file with its pictures and fonts inside, which opens from disk and needs no network.

## Work in this order

1. Read `references/guide.md`. Write the ending and the headlines before any slide.
2. Start from the nearest finished deck, or from the layouts in `references/layouts.md`.
3. For a project talk, follow `references/your-project.md` slide by slide.
4. Build, check, then look at every slide.

## The three decks

| Folder in `assets/decks/` | For | Look |
|---|---|---|
| `case-study/` | An engineer showing a project | Cobalt, paper and a marked line |
| `pitch/` | A seed round for a product | Product photographs on blue, tomato and cream |
| `data-report/` | A year of figures for people who decide | Night blue, serif headlines, charts from design-charts |

Every company, building, person and figure in them is invented. Keep the sample labels until the content is real.

## Commands

Run these in this skill's folder.

```sh
node scripts/build.mjs                                  # all decks into assets/finished/
node scripts/check.mjs assets/finished/pitch.html       # text size, overflow, overlap, contrast, words
node scripts/pdf.mjs assets/finished/pitch.html out.pdf # one page a slide
node scripts/shots.mjs assets/finished/pitch.html out/  # a picture of each slide
node scripts/charts.mjs                                 # redraw the data report's charts
```

To start a deck of your own, copy a folder in `assets/decks/` and change it. It builds to `assets/finished/<folder>.html`. The build reads fonts from design-library, so keep the two skills beside each other.

## Keys

Arrows, Space, Page Up, Page Down, Home and End move. P opens presenter view. Escape closes it. Swipe works on touch screens.

## Not tested

Tested in Chromium only. Nothing was shown on a real projector or a real phone, and Firefox and Safari were not tried.
