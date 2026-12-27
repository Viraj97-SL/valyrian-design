// Latency over time: every request as a cell of a histogram, with p50, p95 and p99 on top.
import * as echarts from '../_vendor/echarts/dist/latency-heatmap.js';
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
    subtitle: `Response time of ${number(n)} requests in ${data.binMinutes}-minute columns, ${day(timeOf(data, 0))} to ${day(timeOf(data, data.counts.length - 1))}. Lighter cells hold more requests; the chart draws them in half hours. Times are UTC.`,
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

/** Joins neighbouring latency buckets, so a cell is large enough to read. */
export function coarsen(edges, row, by) {
  return {
    edges: edges.filter((_, i) => i % by === 0 || i === edges.length - 1),
    row: row && Array.from({ length: Math.ceil(row.length / by) }, (_, i) => total(row.slice(i * by, (i + 1) * by))),
  };
}

// One drawn column covers half an hour, or two hours on a phone.
const columnSize = (data, narrow) => Math.max(1, Math.round((narrow ? 120 : 30) / data.binMinutes));

function option(data, { t, width, narrow }) {
  const size = columnSize(data, narrow);
  const columns = rebin(data.counts, size);
  const bands = columns.map((row) => coarsen(data.edges, row, 2).row);
  const { edges } = coarsen(data.edges, null, 2);
  const peak = Math.max(...bands.filter(Boolean).flat());
  const cells = [];
  bands.forEach((row, c) => row?.forEach((v, i) => {
    if (v) cells.push({ value: [c, i, v], itemStyle: { color: t.ramp[Math.min(t.ramp.length - 1, Math.floor(Math.sqrt(v / peak) * t.ramp.length))] } });
  }));
  const [c99, c95, c50] = t.line ?? [t.accent, t.ink, t.series[2]];
  const lines = [['p99', 0.99, c99, 1.75], ['p95', 0.95, c95, 1.25], ['p50', 0.5, c50, 1.25]];
  const perDay = (24 * 60) / data.binMinutes / size;
  const live = data.counts.flatMap((row) => (row ? [percentile(row, data.edges, 0.005), percentile(row, data.edges, 0.995)] : []));
  const from = edges.findLast((e) => e <= Math.min(...live)) ?? edges[0];
  const worst = worstHour(data);
  const spiky = worst.ratio >= 1.5;
  const to = Math.max(...live) * (spiky ? 2.1 : 1.15); // room for the bracket above the spikes
  const surface = t.base;
  // Where the worst hour falls on each day, in columns.
  const marks = [];
  data.counts.forEach((row, c) => {
    const at = new Date(timeOf(data, c));
    if (row && spiky && at.getUTCHours() === worst.hour && at.getUTCMinutes() < data.binMinutes) marks.push((c + 60 / data.binMinutes / 2) / size);
  });
  const hourText = `${String(worst.hour).padStart(2, '0')}:00`;
  const top = Math.max(0, ...columns.map((row, c) => (row && marks.some((m) => Math.abs(m - c - 0.5) <= 1) ? percentile(row, data.edges, 0.99) : 0)));
  const label = narrow ? `${hourText}: up to ${millis(top)}` : `${hourText}${worst.everyDay ? (worst.hour < 6 || worst.hour >= 22 ? ' every night' : ' every day') : ''}, p99 up to ${millis(top)}`;
  return {
    grid: { left: 4, right: 40, top: 8, bottom: 4, containLabel: true },
    xAxis: {
      type: 'value', min: 0, max: columns.length, interval: perDay / (narrow ? 1 : width < 1100 ? 2 : 4), splitLine: { show: false },
      axisTick: { show: true, length: 4 }, axisLine: { show: true },
      axisLabel: {
        fontSize: 14, showMinLabel: true, showMaxLabel: false, alignMinLabel: 'left',
        formatter: (v) => {
          const at = timeOf(data, v, size);
          return v % perDay ? clock(at) : narrow ? day(at).split(' ')[0].replace(',', '') : day(at).replace(',', '');
        },
      },
    },
    yAxis: {
      type: 'log', min: from, max: to, logBase: 10, axisLabel: { fontSize: 14, formatter: millis, showMaxLabel: false },
      splitLine: { show: false }, minorTick: { show: false },
    },
    series: [
      {
        type: 'custom', silent: true, clip: true, animation: false, data: cells, encode: { x: 0 },
        renderItem: (params, api) => {
          const c = api.value(0);
          const i = api.value(1);
          const a = api.coord([c, edges[i]]);
          const b = api.coord([c + 1, edges[i + 1]]);
          if (!a || !b) return null;
          return { type: 'rect', shape: { x: a[0], y: b[1], width: Math.max(1, b[0] - a[0] - 0.6), height: Math.max(1, a[1] - b[1] - 1.2) }, style: { fill: api.visual('color') } };
        },
      },
      ...lines.flatMap(([name, p, colour, lineWidth], n) => {
        const points = columns.map((row, c) => [c + 0.5, row ? percentile(row, data.edges, p) : null]);
        const shared = { type: 'line', data: points, symbol: points.filter((x) => x[1] !== null).length < 2 ? 'circle' : 'none', connectNulls: false, silent: true };
        return [
          { ...shared, z: 3 + n, lineStyle: { color: surface, width: lineWidth + 3 }, itemStyle: { color: surface } },
          {
            ...shared, name, id: name, z: 3.5 + n, lineStyle: { color: colour, width: lineWidth }, itemStyle: { color: colour },
            endLabel: { show: true, formatter: name, color: colour, fontSize: 14, fontWeight: 600, distance: 6, fontFamily: t.fonts.text },
          },
        ];
      }),
      {
        // one bracket over all the spikes, named once
        type: 'custom', silent: true, z: 9, animation: false, data: marks.length ? [[marks[0], to]] : [], encode: { x: 0 },
        renderItem: (params, api) => {
          const xs = marks.map((m) => api.coord([m, to])[0]);
          const y = api.coord([0, roundTop(top, to)])[1];
          const drop = 7;
          const stroke = { stroke: t.ink, lineWidth: 1.25, fill: 'none' };
          return {
            type: 'group',
            children: [
              { type: 'polyline', shape: { points: [[xs[0], y], [xs.at(-1), y]] }, style: stroke },
              ...xs.map((x) => ({ type: 'line', shape: { x1: x, y1: y, x2: x, y2: y + drop }, style: stroke })),
              {
                type: 'text',
                style: { text: label, x: narrow ? params.coordSys.x + params.coordSys.width / 2 : Math.min(params.coordSys.x + params.coordSys.width - 4, Math.max((xs[0] + xs.at(-1)) / 2, params.coordSys.x + 120)), y: y - 6, fill: t.ink, font: `600 14px "${t.fonts.text}"`, textAlign: 'center', textVerticalAlign: 'bottom' },
              },
            ],
          };
        },
      },
      { type: 'line', id: 'cursor', data: [], markLine: { silent: true, symbol: 'none', animation: false, label: { show: false }, lineStyle: { color: t.ink, width: 1, type: 'solid' }, data: [] } },
    ],
  };
}

// Halfway, on the log scale, between the highest spike and the top of the plot.
const roundTop = (spike, to) => Math.sqrt(spike * to) * 0.98;

export const spec = {
  id: 'latency-heatmap', echarts, theme: 'observatory', renderer: 'canvas', empty: 'The chart appears with the first request.',
  clean, describe, option,
  height: ({ narrow, width }) => (narrow ? 380 : Math.round(Math.min(620, width * 0.52))),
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
    
    const x = chart.convertFromPixel({ xAxisIndex: 0 }, pixel[0]);
    return Math.min(data.counts.length - 1, Math.max(0, Math.floor(x * columnSize(data, chart.getWidth() < 560))));
  },
  point(data, c, { chart, narrow }) {
    chart.setOption({ series: [{ id: 'cursor', markLine: { data: c < 0 ? [] : [{ xAxis: (c + 0.5) / columnSize(data, narrow) }] } }] });
  },
};

export const mount = (element, options) => createChart(element, spec, options);
