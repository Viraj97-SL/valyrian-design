// A long daily series with the whole of it in a strip below, pinned notes, and figures for the chosen range.
import * as echarts from '../_vendor/echarts/dist/scrubbable-line.js';
import { createChart } from '../_themes/kit.js';
import { number } from '../_themes/format.js';

const DAY = 864e5;
export const dateText = (ms, year = false) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', ...(year ? { year: 'numeric' } : {}), timeZone: 'UTC' }).format(ms);

export function clean(raw) {
  if (!Array.isArray(raw?.values) || Number.isNaN(Date.parse(raw.start))) throw new Error('Expected a start date and a list of daily values.');
  const values = raw.values.map((v) => (Number.isFinite(v) ? v : null));
  if (!values.some((v) => v !== null)) return null;
  const first = Date.parse(raw.start);
  const events = (raw.events ?? []).map((e) => ({ ...e, index: Math.round((Date.parse(e.date) - first) / DAY) })).filter((e) => e.index >= 0 && e.index < values.length);
  return { ...raw, values, events, first };
}

/** Count, mean, low and high of the readings from index a to b, both included. */
export function stats(values, a = 0, b = values.length - 1) {
  let n = 0;
  let sum = 0;
  let low = null;
  let high = null;
  for (let i = Math.max(0, a); i <= Math.min(values.length - 1, b); i += 1) {
    const v = values[i];
    if (v === null) continue;
    n += 1;
    sum += v;
    if (low === null || v < values[low]) low = i;
    if (high === null || v > values[high]) high = i;
  }
  return { n, mean: n ? sum / n : null, low, high };
}

export function split(data) {
  const event = data.events.find((e) => e.main);
  if (!event) return null;
  const before = stats(data.values, 0, event.index - 1);
  const after = stats(data.values, event.index);
  return before.n && after.n ? { event, before, after } : null;
}

export function finding(data) {
  const unit = data.unit ?? 'readings';
  const all = stats(data.values);
  if (all.n === 1) return `One reading so far: ${number(data.values[all.high])} ${unit}`;
  const s = split(data);
  if (!s) return `${unit[0].toUpperCase()}${unit.slice(1)} peaked at ${number(data.values[all.high])} on ${dateText(data.first + all.high * DAY)}`;
  const { before, after, event } = s;
  const change = after.mean - before.mean;
  const what = event.after ?? event.label.toLowerCase();
  const share = before.mean > 0 ? change / before.mean : null;
  if (share !== null ? Math.abs(share) < 0.05 : change === 0) return `Daily ${unit} held steady after ${what}`;
  const by = share !== null ? `${Math.round(Math.abs(share) * 100)}%` : `by ${number(Math.abs(change))}`;
  return `Daily ${unit} ${change > 0 ? 'rose' : 'fell'} ${by} after ${what}`;
}

function describe(data) {
  const unit = data.unit ?? 'readings';
  const s = split(data);
  const months = new Map();
  data.values.forEach((v, i) => {
    const key = new Date(data.first + i * DAY).toISOString().slice(0, 7);
    if (!months.has(key)) months.set(key, []);
    months.get(key).push(v);
  });
  return {
    finding: finding(data),
    subtitle: `${unit[0].toUpperCase()}${unit.slice(1)} a day, ${dateText(data.first)} to ${dateText(data.first + (data.values.length - 1) * DAY, true)}.${s ? ` The average went from ${number(s.before.mean)} to ${number(s.after.mean)}.` : ''} Drag the strip to look closer.`,
    table: {
      caption: `${unit} by month`,
      columns: ['Month', 'Days read', 'Average', 'Lowest', 'Highest'],
      rows: [...months].map(([key, values]) => {
        const m = stats(values);
        return [
          new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(Date.parse(`${key}-01`)),
          String(m.n), number(m.mean), number(values[m.low] ?? NaN), number(values[m.high] ?? NaN),
        ];
      }),
    },
  };
}

export function rangeText(data, a, b) {
  const r = stats(data.values, a, b);
  const span = `${dateText(data.first + a * DAY)} to ${dateText(data.first + b * DAY)}`;
  if (!r.n) return `${span}: no readings`;
  return `${span}: average ${number(r.mean)}, lowest ${number(data.values[r.low])}, highest ${number(data.values[r.high])} on ${dateText(data.first + r.high * DAY)}`;
}

function option(data, { t, narrow }) {
  const at = (i) => data.first + i * DAY;
  const points = data.values.map((v, i) => [at(i), v]);
  const s = split(data);
  const small = narrow ? 13 : 14;
  const average = s ? [[0, s.event.index - 1, s.before.mean, 'before'], [s.event.index, data.values.length - 1, s.after.mean, 'after']] : [];
  const single = data.values.filter((v) => v !== null).length === 1;
  return {
    grid: { left: 2, right: 10, top: 34, bottom: 78, containLabel: true },
    xAxis: {
      type: 'time', axisLine: { show: true, lineStyle: { color: t.ink, width: 1.5 } }, axisTick: { show: true, length: 5, lineStyle: { color: t.ink } },
      axisLabel: { fontSize: small, hideOverlap: true, formatter: { year: '{yyyy}', month: '{MMM}', day: '{d} {MMM}' } },
    },
    yAxis: { type: 'value', splitNumber: 4, scale: false, axisLabel: { fontSize: small, formatter: number } },
    dataZoom: [
      { type: 'inside', zoomOnMouseWheel: 'ctrl', moveOnMouseMove: true, preventDefaultMouseMove: false, filterMode: 'none' },
      {
        type: 'slider', height: 46, bottom: 6, left: 8, right: 8, showDetail: false, brushSelect: false, filterMode: 'none', realtime: true,
        borderColor: t.muted, borderRadius: 3, backgroundColor: 'transparent', fillerColor: `${t.ink}17`,
        dataBackground: { lineStyle: { color: t.muted, width: 1, opacity: 1 }, areaStyle: { opacity: 0 } },
        selectedDataBackground: { lineStyle: { color: t.ink, width: 1.25 }, areaStyle: { opacity: 0 } },
        handleIcon: 'path://M0,0h6a2,2 0 0 1 2,2v28a2,2 0 0 1 -2,2h-6a2,2 0 0 1 -2,-2v-28a2,2 0 0 1 2,-2z', handleSize: '74%',
        handleStyle: { color: t.ink, borderColor: t.surfaces[1], borderWidth: 1 }, moveHandleSize: 0,
      },
    ],
    series: [{
      // the strip draws the first series, and would draw a missing day as a drop to nothing
      type: 'line', data: points.filter((p) => p[1] !== null), silent: true, showSymbol: false, lineStyle: { opacity: 0 }, tooltip: { show: false },
    }, {
      type: 'line', id: 'main', data: points, showSymbol: single, symbolSize: 9, connectNulls: false,
      lineStyle: { color: t.ink, width: narrow ? 1.5 : 2 }, itemStyle: { color: t.ink }, emphasis: { disabled: true },
      markLine: {
        silent: true, symbol: 'none', animation: false,
        data: [
          ...data.events.map((e) => ({
            xAxis: at(e.index),
            lineStyle: { color: e.main ? t.accent : t.muted, width: e.main ? 2 : 1, type: e.main ? 'solid' : [3, 4] },
            label: {
              formatter: e.main && narrow ? 'Menu moves' : e.label, position: 'end', color: e.main ? t.accent : t.muted,
              fontSize: e.main ? small + 1 : small, fontWeight: e.main ? 700 : 500, fontFamily: t.fonts.text,
              show: !narrow || !!e.main,
            },
          })),
          ...average.map(([a, b, mean]) => [
            { coord: [at(a), mean], lineStyle: { color: t.accent, width: 2.5, type: [7, 4] }, label: { show: false } },
            { coord: [at(b), mean] },
          ]),
        ],
      },
      // each average is named above the highest day of its own stretch, clear of the line
      markPoint: {
        silent: true, symbol: 'circle', symbolSize: 0.1, animation: false,
        data: average.map(([a, b, mean, word]) => ({
          coord: [at(Math.round((a + b) / 2)), data.values[stats(data.values, a, b).high]],
          label: {
            show: true, position: 'top', distance: 8, formatter: narrow ? `${word} ${number(mean)}` : `average ${word}: ${number(mean)}`,
            color: t.accent, fontSize: small + 1, fontWeight: 700, fontFamily: t.fonts.text,
          },
        })),
      },
    }, {
      type: 'scatter', id: 'cursor', data: [], symbolSize: 13, z: 5, itemStyle: { color: t.surfaces[1], borderColor: t.accent, borderWidth: 3 },
    }],
  };
}

const view = (data, chart) => {
  const zoom = chart.getOption().dataZoom[0];
  const last = data.values.length - 1;
  return [Math.round((zoom.start / 100) * last), Math.round((zoom.end / 100) * last)];
};

export const spec = {
  id: 'scrubbable-line', echarts, theme: 'enamel', empty: 'The chart appears with the first day.',
  keys: 'Left and right arrows step through the days. Plus and minus zoom.', hint: 'Point or use the arrow keys for a day. Drag the strip below for a range.',
  clean, describe, option,
  height: ({ narrow, width }) => (narrow ? 380 : Math.round(Math.min(520, width * 0.46))),
  steps: (data) => data.values.length,
  readout: (data, i) => `${dateText(data.first + i * DAY, true)}: ${data.values[i] === null ? 'no reading' : `${number(data.values[i])} ${data.unit ?? ''}`.trim()}`,
  locate(data, chart, pixel) {
    if (!chart.containPixel('grid', pixel)) return null;
    const i = Math.round((chart.convertFromPixel({ xAxisIndex: 0 }, pixel[0]) - data.first) / DAY);
    return Math.min(data.values.length - 1, Math.max(0, i));
  },
  point(data, i, { chart }) {
    chart.setOption({ series: [{ id: 'cursor', data: i < 0 || data.values[i] === null ? [] : [[data.first + i * DAY, data.values[i]]] }] });
  },
  bind(chart, now) {
    chart.on('datazoom', () => {
      const { data, say } = now();
      say(rangeText(data, ...view(data, chart)));
    });
  },
  key(data, event, { chart }) {
    const factor = { '+': 0.7, '=': 0.7, '-': 1.45 }[event.key];
    if (!factor) return false;
    const { start, end } = chart.getOption().dataZoom[0];
    const mid = (start + end) / 2;
    const half = Math.min(50, Math.max(3, ((end - start) / 2) * factor));
    chart.dispatchAction({ type: 'dataZoom', start: Math.max(0, mid - half), end: Math.min(100, mid + half) });
    return true;
  },
};

export const mount = (element, options) => createChart(element, spec, options);
