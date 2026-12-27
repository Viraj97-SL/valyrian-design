// What the model said against what it was: each row adds to 100%, with the totals alongside.
import * as echarts from '../_vendor/echarts/dist/confusion-matrix.js';
import { createChart } from '../_themes/kit.js';
import { contrast } from '../_themes/color.js';
import { number } from '../_themes/format.js';

export function clean(raw) {
  const { labels, counts } = raw ?? {};
  if (!Array.isArray(labels) || !Array.isArray(counts) || counts.length !== labels.length || counts.some((r) => r?.length !== labels.length)) throw new Error('Expected labels and a square table of counts.');
  if (new Set(labels).size !== labels.length) throw new Error('Labels must be different.');
  const safe = counts.map((row) => row.map((v) => (Number.isFinite(v) && v > 0 ? v : 0)));
  return safe.flat().some(Boolean) ? { ...raw, counts: safe } : null;
}

export function summary(counts) {
  const rows = counts.map((r) => r.reduce((s, v) => s + v, 0));
  const cols = counts.map((_, j) => counts.reduce((s, r) => s + r[j], 0));
  const total = rows.reduce((s, v) => s + v, 0);
  const right = counts.reduce((s, r, i) => s + r[i], 0);
  let worst = null;
  counts.forEach((row, i) => row.forEach((v, j) => {
    if (i !== j && v && (!worst || v / rows[i] > worst.share)) worst = { i, j, share: v / rows[i], count: v };
  }));
  return { rows, cols, total, right, accuracy: total ? right / total : null, worst };
}

const pct = (v) => `${Math.round(v * 100)}%`;
const plural = (name) => `${name.toLowerCase()}s`;

export function finding(data) {
  const s = summary(data.counts);
  if (!s.worst) return `Every one of the ${number(s.total)} ${data.item ?? 'items'} is labelled correctly`;
  const { i, j, share } = s.worst;
  const said = data.labels[j].toLowerCase();
  return `The model takes ${pct(share)} of ${plural(data.labels[i])} for ${/^[aeiou]/.test(said) ? 'an' : 'a'} ${said}`;
}

function describe(data) {
  const s = summary(data.counts);
  return {
    finding: finding(data),
    subtitle: `${number(s.total)} ${data.item ?? 'items'}, ${pct(s.accuracy)} correct. Read along a row: what it was, then what the model said. Each row adds to 100%.`,
    table: {
      caption: 'Counts, actual by predicted',
      columns: ['Actual', ...data.labels, 'Total'],
      rows: [...data.counts.map((row, i) => [data.labels[i], ...row.map(String), String(s.rows[i])]), ['Total', ...s.cols.map(String), String(s.total)]],
    },
  };
}

const mix = (a, b, share) => `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * share + parseInt(b.slice(i, i + 2), 16) * (1 - share)).toString(16).padStart(2, '0')).join('')}`;
/** Ink or paper, whichever reads better on this fill. */
export const textOn = (fill, t) => (contrast(t.ink, fill) >= contrast(t.base, fill) ? t.ink : t.base);
/** How strong a cell's colour is. It jumps at one half, past the mid tones no text can be read on. */
export const tint = (share) => (share < 0.5 ? 0.07 + share * 0.56 : 0.8 + (share - 0.5) * 0.4);
const TOTAL = 'Total';

function option(data, { t, narrow, cursor }) {
  const s = summary(data.counts);
  const n = data.labels.length;
  const short = (name) => name.replace(' ', '\n');
  const head = { fontSize: narrow ? 13 : 15, color: t.ink, fontFamily: t.fonts.text, lineHeight: narrow ? 15 : 19, formatter: (p) => { const v = String(p?.value ?? p?.name ?? p); return v === TOTAL ? TOTAL : short(v); } };
  const cells = [];
  data.counts.forEach((row, i) => row.forEach((v, j) => cells.push([data.labels[j], data.labels[i], v, i, j])));
  s.rows.forEach((v, i) => cells.push([TOTAL, data.labels[i], v, i, n]));
  s.cols.forEach((v, j) => cells.push([data.labels[j], TOTAL, v, n, j]));
  const biggest = Math.max(...s.rows, ...s.cols);
  const dim = (list) => list.map((value) => ({ value }));
  return {
    matrix: {
      left: 0, right: 0, top: 0, bottom: 0,
      x: { data: dim([...data.labels, TOTAL]), label: { ...head, rotate: narrow ? 90 : 0 }, itemStyle: { borderWidth: 0 }, levelSize: narrow ? 74 : 56 },
      y: { data: dim([...data.labels, TOTAL]), label: head, itemStyle: { borderWidth: 0 }, levelSize: narrow ? 64 : 110 },
      body: { itemStyle: { borderWidth: 0, color: 'transparent' } },
      corner: { itemStyle: { borderWidth: 0 } },
      backgroundStyle: { borderWidth: 0, color: 'transparent' },
    },
    series: [{
      type: 'custom', coordinateSystem: 'matrix', animation: false, data: cells, encode: { x: 0, y: 1 },
      renderItem: (params, api) => {
        const i = api.value(3);
        const j = api.value(4);
        const v = api.value(2);
        const rect = api.layout([api.value(0), api.value(1)]).rect;
        const box = { x: rect.x + 2, y: rect.y + 2, width: rect.width - 4, height: rect.height - 4 };
        const centre = [box.x + box.width / 2, box.y + box.height / 2];
        const words = (text, fill, size, weight, dy = 0) => ({ type: 'text', style: { text, x: centre[0], y: centre[1] + dy, fill, font: `${weight} ${size}px "${t.fonts.text}"`, textAlign: 'center', textVerticalAlign: 'middle' } });
        if (i === n || j === n) {
          // the margins: a short bar in proportion, with its count
          const length = (v / biggest) * box.width * 0.8;
          return { type: 'group', children: [
            { type: 'rect', shape: { x: centre[0] - length / 2, y: centre[1] + 5, width: length, height: 6 }, style: { fill: t.muted } },
            words(number(v), t.ink, 14, 600, -7),
          ] };
        }
        const share = s.rows[i] ? v / s.rows[i] : 0;
        const fill = v ? mix(i === j ? t.series[0] : t.accent, t.base, tint(share)) : t.base;
        const colour = textOn(fill, t);
        const worst = s.worst && s.worst.i === i && s.worst.j === j;
        const picked = cursor === i * n + j;
        const tall = box.height > 40;
        return { type: 'group', children: [
          { type: 'rect', shape: { ...box, r: 4 }, style: { fill, stroke: picked ? t.ink : worst ? t.accent : t.rule, lineWidth: picked ? 3 : worst ? 2.5 : 1 } },
          words(s.rows[i] ? pct(share) : '', colour, narrow ? 14 : worst || i === j ? 20 : 16, worst || i === j ? 700 : 500, tall ? -8 : 0),
          ...(tall ? [words(number(v), colour, 13, 400, 12)] : []),
        ] };
      },
    }],
  };
}

export const spec = {
  id: 'confusion-matrix', theme: 'clean', echarts, empty: 'The chart appears with the first labelled item.',
  keys: 'Left and right arrows step through the cells.', hint: 'Point, tap or use the arrow keys to read a cell.',
  clean, describe, option,
  height: ({ narrow, width }) => (narrow ? 360 : Math.round(Math.min(540, width * 0.48))),
  steps: (data) => data.labels.length ** 2,
  readout(data, k) {
    const n = data.labels.length;
    const [i, j] = [Math.floor(k / n), k % n];
    const rows = summary(data.counts).rows[i];
    return `Actual ${data.labels[i]}, predicted ${data.labels[j]}: ${data.counts[i][j]} of ${rows}${rows ? `, ${pct(data.counts[i][j] / rows)}` : ''}`;
  },
  locate(data, chart, pixel) {
    const found = chart.convertFromPixel({ matrixIndex: 0 }, pixel);
    if (!found) return null;
    const n = data.labels.length;
    const [j, i] = found.map((v) => (typeof v === 'number' ? v : data.labels.indexOf(v)));
    return i >= 0 && j >= 0 && i < n && j < n ? i * n + j : null;
  },
  point(data, k, context) {
    context.chart.setOption(option(data, { ...context, cursor: k }));
  },
};

export const mount = (element, options) => createChart(element, spec, options);
