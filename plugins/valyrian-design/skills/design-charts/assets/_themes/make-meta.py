"""Writes each chart's chart.json and React wrapper from the table below and BUILD.json.

    python3 make-meta.py
"""
import json
from pathlib import Path

ASSETS = Path(__file__).parent.parent
SIZES = json.loads((ASSETS / '_vendor/echarts/BUILD.json').read_text())['entries']

CHARTS = {
    'latency-heatmap': ('LatencyHeatmap', 'Latency over time with percentiles', 'When are requests slow, and how slow?',
        '{ start: ISO time, binMinutes, edges: rising ms bucket edges, counts: one array of bucket counts (or null) per time column, source }',
        'Fewer than a few hundred requests per column, or when one percentile line would answer the question.'),
    'token-cost-sankey': ('TokenCostSankey', 'Token and cost Sankey', 'Where does the money go?',
        '{ links: [{ source, target, value }] with no loops, currency, period, phrases: { node: wording for the finding }, source }',
        'Flows that loop, more than about 20 nodes, or a single level of parts, where sorted bars are clearer.'),
    'scrubbable-line': ('ScrubbableLine', 'Annotated line with an overview strip', 'Did it change, and when?',
        '{ start: ISO date, values: one number or null a day, unit, events: [{ date, label, after, main }], source }',
        'Fewer than about 30 points, or several series that need comparing.'),
    'calendar-heatmap': ('CalendarHeatmap', 'A year of days', 'Which days are busy, which are empty, and what went wrong?',
        '{ days: [[ISO date, count or null, number undone]], unit, source }',
        'Periods under two months or over a year, or when exact counts matter more than the pattern.'),
    'treemap-sunburst': ('TreemapSunburst', 'Tree map that turns into rings', 'What is the whole made of, and which part is largest?',
        '{ name, children: [{ name, children | value, note }], currency, source }',
        'Precise comparison of similar parts, negative values, or a flat list, where sorted bars are clearer.'),
    'broken-axis-bars': ('BrokenAxisBars', 'Ranked bars with a broken axis', 'How do the rest compare when one item dwarfs them?',
        '{ rows: [{ name, value or null }], unit, source }',
        'When the size of the gap is the message: show the true scale. Never break an axis on a time series.'),
    'confusion-matrix': ('ConfusionMatrix', 'Confusion matrix with totals', 'Which classes does the model mix up?',
        '{ labels: class names, counts: square array, rows actual and columns predicted, item, source }',
        'More than about ten classes: list the worst pairs instead.'),
    'handoff-chord': ('HandoffChord', 'Chord of handoffs', 'Who passes work to whom, and where does it loop?',
        '{ agents: names, counts: square array from row to column, unit, source }',
        'More than about eight parties, or one-way flows with stages, where a Sankey is clearer.'),
    'model-picker': ('ModelPicker', 'Parallel coordinates picker', 'Which options meet every limit at once?',
        '{ measures: [{ key, label, limit, better: low | high }], rows: [{ name, one number per key }], source }',
        'One or two measures (use bars or a scatter), or readers who need exact values first.'),
    'candlestick-brush': ('CandlestickBrush', 'Candlesticks with volume and a brushed summary', 'How did the price move, and what happened in this stretch?',
        '{ days: [[ISO date, open, high, low, close, volume]], events: [{ date, label }], currency, unit, name, source }',
        'Data without an open, high and low, or readers who only need the closing trend.'),
    'reply-beeswarm': ('ReplyBeeswarm', 'Beeswarm of every reading', 'What does the spread really look like, behind the average?',
        '{ values: positive numbers in minutes, item, source }',
        'More than a few thousand readings (use a histogram), or zero and negative values.'),
}

for chart, (component, title, question, shape, avoid) in CHARTS.items():
    folder = ASSETS / chart
    info = {
        'id': chart, 'title': title, 'question': question, 'data': shape,
        'library': 'Apache ECharts 6.1.0, tree-shaken',
        'size_kb': round(SIZES[chart]['gzipBytes'] / 1000),
        'size_note': 'gzip size of the ECharts code this chart loads; its own code, the shared frame and fonts are extra',
        'not_when': avoid,
        'prompt': f'Add the {title.lower()} from design-charts to my page. It should answer: {question} '
                  f'Copy assets/{chart}, assets/_themes and assets/_vendor/echarts, keeping their places beside each other. '
                  f'Feed it my data in this shape: {shape}. Keep the computed headline and the table of numbers.',
    }
    (folder / 'chart.json').write_text(json.dumps(info, indent=2) + '\n')
    (folder / f'{chart}.tsx').write_text(f"""'use client';
import {{ useEffect, useRef }} from 'react';
import {{ mount }} from './{chart}.js';

type Props = {{ data?: unknown; theme?: string; mode?: 'light' | 'dark' | 'auto'; frame?: boolean; className?: string }};

/** {title}. Leave data undefined while it loads; pass null when there is none. */
export default function {component}({{ data, theme, mode = 'auto', frame = false, className }}: Props) {{
  const host = useRef<HTMLDivElement>(null);
  const chart = useRef<ReturnType<typeof mount> | null>(null);

  useEffect(() => {{
    chart.current = mount(host.current!, {{ theme, mode, frame }});
    return () => {{ chart.current?.destroy(); chart.current = null; }};
  }}, [theme, mode, frame]);

  useEffect(() => {{ chart.current?.update(data); }}, [data, theme, mode, frame]);

  return <div ref={{host}} className={{className}} />;
}}
""")
    print(chart, info['size_kb'], 'KB')
