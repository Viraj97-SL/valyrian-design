// Who passes work to whom: ribbons round a circle, the busiest pair picked out.
import * as echarts from '../_vendor/echarts/dist/handoff-chord.js';
import { createChart, escapeHtml } from '../_themes/kit.js';
import { number } from '../_themes/format.js';

export function clean(raw) {
  const { agents, counts } = raw ?? {};
  if (!Array.isArray(agents) || !Array.isArray(counts) || counts.length !== agents.length || counts.some((r) => r?.length !== agents.length)) throw new Error('Expected agents and a square table of counts.');
  if (new Set(agents).size !== agents.length) throw new Error('Agent names must be different.');
  const safe = counts.map((row, i) => row.map((v, j) => (i !== j && Number.isFinite(v) && v > 0 ? v : 0)));
  return safe.flat().some(Boolean) ? { ...raw, counts: safe } : null;
}

export function flows(data) {
  return data.counts.flatMap((row, i) => row.map((value, j) => ({ source: data.agents[i], target: data.agents[j], value }))).filter((l) => l.value).sort((a, b) => b.value - a.value);
}

/** The two agents that exchange the most work, counting both directions. */
export function busiestPair(data) {
  let best = null;
  data.counts.forEach((row, i) => row.forEach((v, j) => {
    if (j <= i) return;
    const there = v;
    const back = data.counts[j][i];
    if (!best || there + back > best.both) best = { a: data.agents[i], b: data.agents[j], there, back, both: there + back };
  }));
  const total = data.counts.flat().reduce((s, v) => s + v, 0);
  return { ...best, total, share: best.both / total };
}

export function finding(data) {
  const unit = data.unit ?? 'handoffs';
  const p = busiestPair(data);
  const percent = `${Math.round(p.share * 100)}%`;
  // a loop needs real traffic each way
  if (Math.min(p.there, p.back) >= p.both * 0.3) return `${p.a} and ${p.b} pass work back and forth: ${percent} of all ${unit}`;
  const [top] = flows(data);
  return `${top.source} to ${top.target} is the busiest route, ${Math.round((top.value / p.total) * 100)}% of all ${unit}`;
}

function describe(data) {
  const unit = data.unit ?? 'handoffs';
  const total = data.counts.flat().reduce((s, v) => s + v, 0);
  return {
    finding: finding(data),
    subtitle: `${number(total)} ${unit} between ${data.agents.length} agents. A ribbon is as wide at each end as the work that agent sent along it.`,
    table: { caption: 'Every route', columns: ['From, to', unit, 'Share'], rows: flows(data).map((l) => [`${l.source} to ${l.target}`, number(l.value), `${((l.value / total) * 100).toFixed(1)}%`]) },
  };
}

function option(data, { t, narrow }) {
  const p = busiestPair(data);
  const hot = new Set([p.a, p.b]);
  const [first, second] = t.line ?? [t.accent, t.series[3]];
  return {
    series: [{
      type: 'chord', clockwise: true, radius: narrow ? ['40%', '46%'] : ['68%', '75%'], center: ['50%', '50%'], padAngle: 3, startAngle: 100,
      emphasis: { focus: 'adjacency' }, blur: { lineStyle: { opacity: 0.12 }, label: { opacity: 1 } },
      data: data.agents.map((name) => ({ name, itemStyle: { color: name === p.a ? first : name === p.b ? second : t.muted, borderWidth: 0 } })),
      links: flows(data).map((l) => {
        const loop = hot.has(l.source) && hot.has(l.target);
        // ECharts fills a ribbon only from 'source', 'target' or 'gradient', never from a colour given here
        return { ...l, lineStyle: { color: 'source', opacity: loop ? 0.85 : 0.22 } };
      }),
      label: {
        show: true, position: 'outside', distance: 8, color: t.ink, fontFamily: t.fonts.text, fontSize: narrow ? 14 : 17,
        formatter: (q) => {
          const i = data.agents.indexOf(q.name);
          return `${q.name}\n{v|${number(data.counts[i].reduce((s, v) => s + v, 0))} sent}`;
        },
        rich: { v: { color: t.muted, fontSize: narrow ? 13 : 14, fontFamily: t.fonts.text, lineHeight: 18 } },
      },
    }],
    tooltip: {
      trigger: 'item', confine: true, backgroundColor: t.base, borderColor: t.muted, textStyle: { color: t.ink, fontFamily: t.fonts.text, fontSize: 15 },
      formatter: (q) => escapeHtml(q.dataType === 'edge' ? `${q.data.source} to ${q.data.target}: ${number(q.data.value)}` : q.name),
    },
  };
}

export const spec = {
  id: 'handoff-chord', theme: 'observatory', echarts, empty: 'The chart appears with the first handoff.',
  keys: 'Left and right arrows step through the routes.', hint: 'Point, tap or use the arrow keys to follow one route.',
  clean, describe, option,
  height: ({ narrow, width }) => (narrow ? Math.max(300, width) : Math.round(Math.min(600, width * 0.52))),
  steps: (data) => flows(data).length,
  readout(data, i) {
    const l = flows(data)[i];
    return `${l.source} to ${l.target}: ${number(l.value)} ${data.unit ?? 'handoffs'}`;
  },
  bind(chart, now) {
    chart.on('mouseover', (q) => { if (q.dataType === 'edge') now().say(`${q.data.source} to ${q.data.target}: ${number(q.data.value)} ${now().data.unit ?? 'handoffs'}`); });
  },
  point(data, i, { chart }) {
    chart.dispatchAction({ type: 'downplay', seriesIndex: 0 });
    if (i >= 0) chart.dispatchAction({ type: 'highlight', seriesIndex: 0, dataType: 'edge', dataIndex: i });
  },
};

export const mount = (element, options) => createChart(element, spec, options);
