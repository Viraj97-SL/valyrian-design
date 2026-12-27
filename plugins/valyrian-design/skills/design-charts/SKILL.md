---
name: design-charts
description: Finished charts that open with their own finding, built on a small bundled build of Apache ECharts and drawn as physical objects such as an engraved sheet, an enamel plate or a night instrument. Use this skill when the user wants a chart, graph or dashboard panel that looks far better than a library default, for latency, cost, token or time series data, or an ECharts theme with checked contrast.
license: MIT
compatibility: Browser components using ECharts 6, bundled locally. Framework-free modules. Demos need a local web server.
metadata:
  version: "0.7.0"
---

# Charts

Each chart is a folder in `assets/` with a demo page, a module exporting `mount(element, { data, theme, mode })`, and sample data.

| Folder in `assets/` | Question it answers | World |
|---|---|---|
| `latency-heatmap/` | When are requests slow, and how slow? | Night observatory |
| `token-cost-sankey/` | Where does the money go? | Engraved ink |
| `scrubbable-line/` | Did it change, and when? | Enamel plate |

The themes and the shared frame are in `assets/_themes/`. The library is in `assets/_vendor/echarts/`, with its licence and a build script.
