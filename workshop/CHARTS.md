# Charts: the bar

New skill folder: `plugins/valyrian-design/skills/design-charts/`. The owner asked for charts and graphs with ECharts and newer libraries that look far better than usual. Read `workshop/research/charts.md` (ranked list in section 6, polish numbers in section 5; items marked [R] are recommendations and [S] unverified) and `plugins/valyrian-design/skills/design-handbook/references/11-charts-and-data.md`. Look at our present ones in `design-patterns/assets/charts*.html` and do not repeat them.

- Each chart is a folder `assets/<id>/`: `index.html` (standalone demo), `<id>.js` exporting `mount(element, {data, theme, ...})` with `update`, `destroy`; `<id>.tsx`; `data.json` (sample); `chart.json` {id, title, question it answers, data shape, library, size_kb, when not to use it, prompt}; `still.webp` 1200x900.
- **A chart starts with its finding**, one sentence computed from the data, not typed by hand. Change the data and the sentence must stay true.
- Looks expensive: one idea of colour per chart, direct labels in place of legends, hairline grids or none, tabular figures, generous margins, careful tick choice, type with character. Different charts may live in different worlds (ink on paper, enamel plate, night instrument, botanical plate) as long as the data stays exact. No default library look, no glow, no gradient fill for decoration.
- Interaction with a purpose: reading exact values by pointer, touch and keyboard, brushing, scrubbing, morphing between two views when the change explains something.
- Every chart: `role="img"` or a proper widget role with name, a table view, 3:1 for marks and 4.5:1 for text, readable in greyscale, light and dark theme, reduced motion, empty, loading, error, one point, missing values, very large and negative values, 320 px.
- Libraries are pinned and bundled locally in `design-charts/assets/_vendor/`, tree-shaken, with LICENSE and NOTICE. Never a CDN. State the real size.
- Tests: statistics and layout maths as pure functions with `node:test` in `tests/charts-*.test.mjs`.
- Sample data comes from a seeded generator, is believable, and is labelled as sample.
- **Two stages. Wait for the lead after the first**: (1) stills of three charts at 1440 and 390, pushed to `workshop/review/wave3/<branch>/`, message with commit id; (2) the rest.
