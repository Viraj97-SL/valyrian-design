// Ranked bars where one dwarfs the rest: the axis is visibly torn, and one press restores the true scale.
import * as echarts from '../_vendor/echarts/dist/broken-axis-bars.js';
import { createChart } from '../_themes/kit.js';
import { number } from '../_themes/format.js';

export function clean(raw) {
  if (!Array.isArray(raw?.rows)) throw new Error('Expected rows of name and value.');
  const rows = raw.rows.map((r) => ({ name: String(r.name), value: Number.isFinite(r.value) ? r.value : null }))
    .sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity));
  return rows.some((r) => r.value !== null) ? { ...raw, rows } : null;
}

/** Where to tear the axis, or null. Only when the leader is at least four times the next. */
export function breakFor(rows) {
  const [first, second] = rows.filter((r) => r.value !== null).map((r) => r.value);
  if (!(second > 0) || first < second * 4) return null;
  return { start: second * 1.7, end: first - second * 0.2 };
}

const second = (rows) => rows.filter((r) => r.value !== null)[1].value;

/** Breaks a name at spaces so that no line is longer than `max`, where the words allow. */
export function wrap(name, max) {
  return name.split(' ').reduce((lines, word) => {
    const last = lines.at(-1);
    if (last && `${last} ${word}`.length <= max) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
    return lines;
  }, []).join('\n');
}

/** A ratio no finer than a reader can check against two rounded labels: "about 40", or "2.5". */
export function about(ratio) {
  if (ratio < 10) return ratio.toFixed(1).replace(/\.0$/, '');
  return `about ${ratio < 20 ? Math.round(ratio) : number(5 * Math.round(ratio / 5))}`;
}

export function finding(data) {
  const unit = data.unit ?? 'units';
  const [a, b] = data.rows.filter((r) => r.value !== null);
  if (!b) return `${a.name}: ${number(a.value)} ${unit}`;
  if (a.value === b.value) return `${a.name} and ${b.name} lead with ${number(a.value)} ${unit} each`;
  if (b.value > 0 && a.value >= b.value * 1.5) {
    return `${a.name} uses ${about(a.value / b.value)} times as many ${unit} as the next customer`;
  }
  return `${a.name} is highest at ${number(a.value)} ${unit}, ahead of ${b.name} at ${number(b.value)}`;
}

function describe(data) {
  const unit = data.unit ?? 'units';
  const total = data.rows.reduce((s, r) => s + Math.max(0, r.value ?? 0), 0);
  return {
    finding: finding(data),
    subtitle: `${unit[0].toUpperCase()}${unit.slice(1)} by customer, ${number(total)} in all.${breakFor(data.rows) ? ' The axis is broken so that the smaller bars can be compared.' : ''}`,
    table: { caption: unit, columns: ['Customer', unit, 'Share'], rows: data.rows.map((r) => [r.name, number(r.value ?? NaN), r.value > 0 && total ? `${((r.value / total) * 100).toFixed(1)}%` : '']) },
  };
}

function option(data, { t, narrow, view }) {
  const names = narrow ? 134 : 206;
  const tear = view.whole ? null : breakFor(data.rows);
  const low = Math.min(0, ...data.rows.map((r) => r.value ?? 0));
  return {
    grid: { left: names, right: narrow ? 52 : 90, top: 8, bottom: 30 },
    xAxis: {
      type: 'value', min: low || 0, ...(tear ? { max: data.rows[0].value + second(data.rows) * 0.12 } : {}), splitNumber: narrow ? 3 : 6, axisLine: { show: false },
      // a phone has no room for a figure on the far side of the break
      axisLabel: { fontSize: 14, hideOverlap: true, formatter: (v) => (narrow && tear && v > tear.start * 0.9 ? '' : number(v)) },
      splitLine: { lineStyle: { color: t.rule } },
      ...(tear ? { breaks: [{ start: tear.start, end: tear.end, gap: '7%' }], breakArea: { zigzagAmplitude: 5, zigzagMinSpan: 6, zigzagMaxSpan: 14, itemStyle: { color: t.base, borderColor: t.ink, borderWidth: 1.25, opacity: 1 }, expandOnClick: false }, breakLabelLayout: { moveOverlap: true } } : { breaks: [] }),
    },
    yAxis: {
      type: 'category', inverse: true, data: data.rows.map((r) => r.name), axisLine: { show: true, lineStyle: { color: t.ink, width: 1.5 } },
      axisLabel: { fontSize: narrow ? 13 : 15, color: t.ink, lineHeight: 16, formatter: (name) => wrap(name, narrow ? 14 : 24) },
    },
    series: [{
      type: 'bar', id: 'bars', barWidth: '62%', z: 1,
      data: data.rows.map((r, i) => ({ value: r.value, itemStyle: { color: i ? t.ink : t.accent, borderRadius: r.value < 0 ? [3, 0, 0, 3] : [0, 3, 3, 0] } })),
      label: {
        show: true, position: 'right', distance: 8, color: t.ink, fontSize: 14, fontWeight: 700, fontFamily: t.fonts.text,
        formatter: (p) => number(data.rows[p.dataIndex].value ?? NaN),
      },
    }],
  };
}

export const spec = {
  id: 'broken-axis-bars', theme: 'blueprint', echarts, empty: 'The chart appears with the first customer.',
  keys: 'Left and right arrows step through the customers.', hint: 'Point, tap or use the arrow keys to read a bar.',
  clean, describe, option,
  height: ({ narrow }, data) => Math.max(240, data.rows.length * (narrow ? 44 : 52) + 40),
  controls(data, view) {
    if (!breakFor(data.rows)) return [];
    return [
      { label: 'Broken axis', pressed: !view.whole, press: () => { view.whole = false; } },
      { label: 'True scale', pressed: !!view.whole, press: () => { view.whole = true; } },
    ];
  },
  steps: (data) => data.rows.length,
  readout: (data, i) => `${data.rows[i].name}: ${data.rows[i].value === null ? 'no reading' : `${new Intl.NumberFormat('en-GB').format(data.rows[i].value)} ${data.unit ?? ''}`.trim()}`,
  locate(data, chart, pixel) {
    if (!chart.containPixel('grid', pixel)) return null;
    const i = chart.convertFromPixel({ yAxisIndex: 0 }, pixel[1]);
    return i >= 0 && i < data.rows.length ? i : null;
  },
  point(data, i, { chart }) {
    chart.dispatchAction({ type: 'downplay', seriesIndex: 0 });
    if (i >= 0) chart.dispatchAction({ type: 'highlight', seriesIndex: 0, dataIndex: i });
  },
};

export const mount = (element, options) => createChart(element, spec, options);
