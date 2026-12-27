// Many options, several limits: each line is one option across every measure.
// Drag along an axis to set a range, or use the limit buttons.
import * as echarts from '../_vendor/echarts/dist/model-picker.js';
import { createChart } from '../_themes/kit.js';
import { number } from '../_themes/format.js';

export function clean(raw) {
  if (!Array.isArray(raw?.measures) || !Array.isArray(raw?.rows)) throw new Error('Expected measures and rows.');
  const rows = raw.rows.filter((r) => raw.measures.every((m) => Number.isFinite(r[m.key])));
  return rows.length && raw.measures.length > 1 ? { ...raw, rows, left: raw.rows.length - rows.length } : null;
}

export const meets = (row, m) => (m.better === 'high' ? row[m.key] >= m.limit : row[m.key] <= m.limit);
const limitText = (m) => `${m.label.split(',')[0]} ${m.better === 'high' ? 'at least' : 'at most'} ${number(m.limit)}`;

/** Rows that meet every limit that is on, and fall inside every dragged range. */
export function survivors(data, off = {}, ranges = {}) {
  return data.rows.filter((row) => data.measures.every((m) => {
    if (!off[m.key] && Number.isFinite(m.limit) && !meets(row, m)) return false;
    const range = ranges[m.key];
    return !range?.length || range.some(([lo, hi]) => row[m.key] >= lo && row[m.key] <= hi);
  }));
}

export function finding(data) {
  const n = survivors(data).length;
  const limits = data.measures.filter((m) => Number.isFinite(m.limit)).length;
  const all = limits === 1 ? 'the limit' : `all ${limits} limits`;
  if (!limits) return `${data.rows.length} options compared on ${data.measures.length} measures`;
  if (!n) return `None of ${data.rows.length} models meets ${all}`;
  return `${n === 1 ? 'Only 1' : n < data.rows.length / 2 ? `Only ${n}` : n} of ${data.rows.length} models ${n === 1 ? 'meets' : 'meet'} ${all}`;
}

function describe(data) {
  return {
    finding: finding(data),
    subtitle: `Each line is one model. Limits: ${data.measures.filter((m) => Number.isFinite(m.limit)).map(limitText).join('; ').toLowerCase()}.${data.left ? ` ${data.left} with a missing figure are left out.` : ''}`,
    table: {
      caption: 'Every model, those that meet the limits first',
      columns: ['Model', ...data.measures.map((m) => m.label), 'Meets all'],
      rows: [...data.rows].sort((a, b) => survivors({ ...data, rows: [b] }).length - survivors({ ...data, rows: [a] }).length)
        .map((r) => [r.name, ...data.measures.map((m) => number(r[m.key])), survivors({ ...data, rows: [r] }).length ? 'yes' : 'no']),
    },
  };
}

function option(data, { t, narrow, view }) {
  const kept = new Set(survivors(data, view.off, view.ranges));
  const line = (row, on) => ({ value: data.measures.map((m) => row[m.key]), name: row.name, lineStyle: { color: on ? t.accent : t.muted, width: on ? 2.5 : 1, opacity: on ? 1 : 0.28 } });
  return {
    parallel: { left: narrow ? 30 : 70, right: narrow ? 66 : 130, top: 44, bottom: 16, parallelAxisDefault: { nameGap: 18 } },
    parallelAxis: data.measures.map((m, dim) => ({
      id: m.key,
      // on an axis turned upside down the top is its start
      dim, name: narrow ? m.label.split(',')[0] : m.label, inverse: m.better === 'low', nameLocation: m.better === 'low' ? 'start' : 'end', scale: true,
      nameTextStyle: { color: t.ink, fontFamily: t.fonts.text, fontSize: narrow ? 14 : 16, fontWeight: 600 },
      axisLine: { show: true, lineStyle: { color: t.ink, width: 1.25 } }, axisTick: { show: true, lineStyle: { color: t.ink } },
      axisLabel: { color: t.muted, fontSize: 14, fontFamily: t.fonts.text, formatter: number, backgroundColor: t.base, padding: [0, 2] },
      areaSelectStyle: { width: 22, color: t.ink, opacity: 0.12, borderColor: t.ink, borderWidth: 1 },
    })),
    series: [{
      type: 'parallel', smooth: false, inactiveOpacity: 0.06, activeOpacity: 1, animation: false, emphasis: { disabled: true },
      data: [
        ...data.rows.filter((r) => !kept.has(r)).map((r) => line(r, false)),
        ...[...kept].map((r) => line(r, true)),
      ],
    }],
  };
}

export function leftText(data, view) {
  const kept = survivors(data, view.off, view.ranges);
  return kept.length ? `${kept.length} of ${data.rows.length} left: ${kept.slice(0, 6).map((r) => r.name).join(', ')}${kept.length > 6 ? ' and more' : ''}.` : 'Nothing is left. Loosen a limit.';
}

export const spec = {
  id: 'model-picker', theme: 'clean', echarts, empty: 'The chart appears with the first model.',
  keys: 'Left and right arrows step through the models that are left.', hint: 'Drag along an axis to narrow the field. Better is up on every axis.',
  clean, describe, option,
  height: ({ narrow, width }) => (narrow ? 380 : Math.round(Math.min(560, width * 0.46))),
  controls(data, view) {
    view.off ??= {};
    return data.measures.filter((m) => Number.isFinite(m.limit)).map((m) => ({ label: limitText(m), pressed: !view.off[m.key], press: () => { view.off[m.key] = !view.off[m.key]; } }));
  },
  after(data, { view, say, chart }) {
    // a redraw forgets the dragged ranges, so put them back where they were
    for (const [parallelAxisId, intervals] of Object.entries(view.ranges ?? {})) chart.dispatchAction({ type: 'axisAreaSelect', parallelAxisId, intervals });
    say(leftText(data, view));
  },
  steps: (data) => data.rows.length,
  readout(data, i) {
    const row = data.rows[i];
    return `${row.name}: ${data.measures.map((m) => `${m.label.split(',')[0].toLowerCase()} ${number(row[m.key])}`).join(', ')}`;
  },
  bind(chart, now) {
    chart.on('mouseover', (q) => {
      const { data, say } = now();
      const i = data.rows.findIndex((r) => r.name === q.name);
      if (i >= 0) say(spec.readout(data, i));
    });
    chart.on('axisareaselected', (event) => {
      const { data, view, say } = now();
      view.ranges ??= {};
      view.ranges[event.parallelAxisId] = event.intervals.map((r) => [...r].sort((a, b) => a - b));
      say(leftText(data, view));
    });
  },
  point() {},
};

export const mount = (element, options) => createChart(element, spec, options);
