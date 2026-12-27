// Latency over time: every request as a cell of a histogram, with p50, p95 and p99 on top.
import { createChart } from '../_themes/kit.js';
import { millis, number } from '../_themes/format.js';

const total = (row) => row.reduce((s, v) => s + v, 0);

/** Percentile from histogram counts, interpolated on a log scale inside the bucket. */
export function percentile(counts, edges, p) {
  const n = total(counts);
  if (!n) return null;
  let seen = 0;
  for (let i = 0; i < counts.length; i += 1) {
    if (counts[i] && seen + counts[i] >= p * n) return edges[i] * (edges[i + 1] / edges[i]) ** ((p * n - seen) / counts[i]);
    seen += counts[i];
  }
  return edges[counts.length];
}

/** Adds neighbouring columns together. A group with no readings stays null. */
export function rebin(columns, size) {
  return Array.from({ length: Math.ceil(columns.length / size) }, (_, g) => {
    const live = columns.slice(g * size, (g + 1) * size).filter(Boolean);
    return live.length ? live[0].map((_, i) => live.reduce((s, c) => s + c[i], 0)) : null;
  });
}

export function clean(raw) {
  const { edges, counts, start, binMinutes } = raw ?? {};
  if (!Array.isArray(edges) || !Array.isArray(counts)) throw new Error('Expected edges and counts.');
  if (!(edges[0] > 0) || edges.some((e, i) => i && !(e > edges[i - 1]))) throw new Error('Edges must be positive and rising.');
  if (!(binMinutes > 0) || Number.isNaN(Date.parse(start))) throw new Error('Expected a start time and binMinutes.');
  const columns = counts.map((row) => {
    if (row === null) return null;
    if (row.length !== edges.length - 1) throw new Error('Each column needs one count per bucket.');
    const safe = row.map((v) => (Number.isFinite(v) && v > 0 ? v : 0));
    return total(safe) ? safe : null;
  });
  return columns.some(Boolean) ? { ...raw, counts: columns } : null;
}

const HOUR = 36e5;
export const clock = (ms) => new Date(ms).toISOString().slice(11, 16);
export const day = (ms) => new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(ms);
const timeOf = (data, i, size = 1) => Date.parse(data.start) + i * size * data.binMinutes * 6e4;
const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];

/** The clock hour whose p99 is highest, and whether that happens on every day. */
export function worstHour(data) {
  const days = new Map();
  data.counts.forEach((row, c) => {
    if (!row) return;
    const at = timeOf(data, c);
    const key = Math.floor(at / (24 * HOUR));
    const hour = new Date(at).getUTCHours();
    if (!days.has(key)) days.set(key, new Map());
    const hours = days.get(key);
    hours.set(hour, hours.has(hour) ? hours.get(hour).map((v, i) => v + row[i]) : row);
  });
  const pooled = new Map();
  for (const hours of days.values()) for (const [hour, row] of hours) pooled.set(hour, pooled.has(hour) ? pooled.get(hour).map((v, i) => v + row[i]) : row);
  const p99 = [...pooled].map(([hour, row]) => [hour, percentile(row, data.edges, 0.99)]);
  const [hour, value] = p99.reduce((a, b) => (b[1] > a[1] ? b : a));
  const usual = median(p99.map((x) => x[1]));
  let seen = 0;
  let high = 0;
  for (const hours of days.values()) {
    if (!hours.has(hour)) continue;
    seen += 1;
    const base = median([...hours.values()].map((row) => percentile(row, data.edges, 0.99)));
    if (percentile(hours.get(hour), data.edges, 0.99) >= 1.5 * base) high += 1;
  }
  return { hour, value, usual, ratio: value / usual, days: seen, everyDay: seen > 1 && high === seen };
}

export function finding(data) {
  const live = data.counts.filter(Boolean);
  if (live.length === 1) return `p99 latency is ${millis(percentile(live[0], data.edges, 0.99))}, from a single reading`;
  const w = worstHour(data);
  const at = `${String(w.hour).padStart(2, '0')}:00`;
  const every = w.hour < 6 || w.hour >= 22 ? 'every night' : 'every day';
  if (w.ratio >= 1.5 && w.everyDay) return `p99 latency is ${w.ratio.toFixed(1)} times its usual level at ${at}, ${every}`;
  if (w.ratio >= 1.5) return `p99 latency reaches ${millis(w.value)} around ${at}, ${w.ratio.toFixed(1)} times its usual level`;
  return `p99 latency stays near ${millis(w.usual)} all day`;
}

function describe(data) {
  const hours = rebin(data.counts, Math.max(1, Math.round(60 / data.binMinutes)));
  const size = Math.max(1, Math.round(60 / data.binMinutes));
  const n = data.counts.reduce((s, row) => s + (row ? total(row) : 0), 0);
  return {
    finding: finding(data),
    subtitle: `Response time of ${number(n)} requests in ${data.binMinutes}-minute columns, ${day(timeOf(data, 0))} to ${day(timeOf(data, data.counts.length - 1))}. Lighter cells hold more requests. Times are UTC.`,
    table: {
      caption: 'Percentiles for each hour',
      columns: ['Hour', 'Requests', 'p50', 'p95', 'p99'],
      rows: hours.map((row, i) => [
        `${day(timeOf(data, i, size))} ${clock(timeOf(data, i, size))}`,
        row ? number(total(row)) : 'no reading',
        ...[0.5, 0.95, 0.99].map((p) => millis(row ? percentile(row, data.edges, p) : NaN)),
      ]),
    },
  };
}

const LINES = [['p99', 0.99, 'accent', 2.25], ['p95', 0.95, 'ink', 1.6], ['p50', 0.5, 'blue', 1.6]];

function option(data, { t, width, narrow }) {
  const size = narrow ? 4 : 1; // one column an hour on a phone
  const columns = rebin(data.counts, size);
  const colour = { accent: t.accent, ink: t.ink, blue: t.series[2] };
  const peak = Math.max(...columns.filter(Boolean).flat());
  const cells = [];
  columns.forEach((row, c) => row?.forEach((v, i) => {
    if (v) cells.push({ value: [c, i, v], itemStyle: { color: t.ramp[Math.min(t.ramp.length - 1, Math.floor(Math.sqrt(v / peak) * t.ramp.length))] } });
  }));
  const perDay = (24 * 60) / data.binMinutes / size;
  const live = data.counts.flatMap((row) => (row ? [percentile(row, data.edges, 0.005), percentile(row, data.edges, 0.995)] : []));
  const from = data.edges.findLast((e) => e <= Math.min(...live)) ?? data.edges[0];
  const to = 10 ** Math.ceil(Math.log10(Math.max(...live))); // a round top, so the ticks are round
  const worst = worstHour(data);
  const at = columns.map((row, c) => (row && new Date(timeOf(data, c, size)).getUTCHours() === worst.hour ? [c, percentile(row, data.edges, 0.99)] : null)).filter(Boolean);
  const peakAt = at.length && worst.ratio >= 1.5 ? at.reduce((a, b) => (b[1] > a[1] ? b : a)) : null;
  const surface = t.surfaces[0];
  return {
    grid: { left: 4, right: narrow ? 34 : 44, top: 14, bottom: 8, containLabel: true },
    xAxis: {
      type: 'value', min: 0, max: columns.length, interval: perDay / (narrow ? 1 : width < 1100 ? 2 : 4), splitLine: { show: false },
      axisTick: { show: true, length: 4 }, axisLine: { show: true },
      axisLabel: {
        fontSize: narrow ? 13 : 14, showMinLabel: true, showMaxLabel: false, alignMinLabel: 'left', lineHeight: 16,
        formatter: (v) => {
          const at = timeOf(data, v, size);
          return v % perDay ? clock(at) : narrow ? day(at).split(' ')[0].replace(',', '') : `${day(at).replace(',', '')}`;
        },
      },
    },
    yAxis: {
      type: 'log', min: from, max: to, logBase: 10, axisLabel: { fontSize: narrow ? 13 : 14, formatter: millis },
      splitLine: { show: false }, minorTick: { show: false },
    },
    series: [
      {
        type: 'custom', silent: true, clip: true, animation: false, data: cells, encode: { x: 0 },
        renderItem: (params, api) => {
          const c = api.value(0);
          const i = api.value(1);
          const a = api.coord([c, data.edges[i]]);
          const b = api.coord([c + 1, data.edges[i + 1]]);
          if (!a || !b) return null;
          return { type: 'rect', shape: { x: a[0], y: b[1], width: Math.max(1, b[0] - a[0] + 0.4), height: Math.max(1, a[1] - b[1] - 1) }, style: { fill: api.visual('color') } };
        },
      },
      ...LINES.flatMap(([name, p, key, lineWidth], n) => {
        const points = columns.map((row, c) => [c + 0.5, row ? percentile(row, data.edges, p) : null]);
        const shared = { type: 'line', data: points, symbol: points.filter((x) => x[1] !== null).length < 2 ? 'circle' : 'none', connectNulls: false, silent: true };
        return [
          { ...shared, z: 3 + n, lineStyle: { color: surface, width: lineWidth + 3.5 }, itemStyle: { color: surface } },
          {
            ...shared, name, id: name, z: 3.5 + n, lineStyle: { color: colour[key], width: lineWidth }, itemStyle: { color: colour[key] },
            endLabel: { show: true, formatter: name, color: colour[key], fontSize: 15, fontWeight: 600, distance: 6, fontFamily: t.fonts.text },
          },
        ];
      }),
      {
        type: 'scatter', silent: true, symbolSize: 0.1, z: 8, data: peakAt ? [[peakAt[0] + 0.5, peakAt[1]]] : [],
        label: { show: true, position: 'right', distance: 8, formatter: `${peakAt ? clock(timeOf(data, peakAt[0], size)) : ''}, p99 ${millis(peakAt?.[1])}`, color: t.accent, fontSize: narrow ? 14 : 16, fontWeight: 600, fontFamily: t.fonts.text, backgroundColor: surface, padding: [2, 6] },
      },
      { type: 'line', id: 'cursor', data: [], markLine: { silent: true, symbol: 'none', animation: false, label: { show: false }, lineStyle: { color: t.ink, width: 1, type: 'solid' }, data: [] } },
    ],
  };
}

export const spec = {
  id: 'latency-heatmap', theme: 'observatory', renderer: 'canvas', empty: 'The chart appears with the first request.',
  clean, describe, option,
  height: ({ narrow, width }) => (narrow ? 360 : Math.round(Math.min(520, width * 0.47))),
  steps: (data) => data.counts.length,
  readout(data, c) {
    const row = data.counts[c];
    const at = `${day(timeOf(data, c))} ${clock(timeOf(data, c))}`;
    if (!row) return `${at}: no reading`;
    const [a, b, d] = [0.5, 0.95, 0.99].map((p) => millis(percentile(row, data.edges, p)));
    return `${at}: p50 ${a}, p95 ${b}, p99 ${d}, from ${number(total(row))} requests`;
  },
  locate(data, chart, pixel) {
    if (!chart.containPixel('grid', pixel)) return null;
    const size = chart.getWidth() < 560 ? 4 : 1;
    const x = chart.convertFromPixel({ xAxisIndex: 0 }, pixel[0]);
    return Math.min(data.counts.length - 1, Math.max(0, Math.floor(x) * size));
  },
  point(data, c, { chart, narrow }) {
    const size = narrow ? 4 : 1;
    chart.setOption({ series: [{ id: 'cursor', markLine: { data: c < 0 ? [] : [{ xAxis: Math.floor(c / size) + 0.5 }] } }] });
  },
};

export const mount = (element, options) => createChart(element, spec, options);
