---
name: design-decks
description: Slide decks as one HTML file, with three finished decks to start from (an engineering case study, a product pitch and a data report with charts). Use this skill when the user wants a presentation or slides that look designed, with pictures and charts readable from the back of a room.
license: MIT
compatibility: A modern browser to show a deck. Node to build one, and Playwright with Chromium to draw charts and take pictures of slides.
metadata:
  version: "0.9.0"
---

# Decks

This skill is being built. The first six slides of three decks exist. Presenter view, print checks, the layout set and the guide are not written yet.

Each deck lives in a folder under `assets/decks/`. `scripts/build.mjs` turns it into one file in `assets/finished/`. `scripts/charts.mjs` draws the data report's charts with design-charts. `scripts/shots.mjs` saves a picture of each slide.

Every company, building and figure in these decks is invented. Keep them labelled as sample until they are replaced.
