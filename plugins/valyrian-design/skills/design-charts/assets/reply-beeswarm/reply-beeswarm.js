// Every reading as one dot, spread sideways so none hides another: two crowds that an average would merge.
import * as echarts from '../_vendor/echarts/dist/reply-beeswarm.js';
import { createChart } from '../_themes/kit.js';
import { number } from '../_themes/format.js';

export function clean(raw) {
  if (!Array.isArray(raw?.values)) throw new Error('Expected a list of values.');
  const values = raw.values.filter((v) => Number.isFinite(v) && v > 0).sort((a, b) => a - b);
  return values.length ? { ...raw, values, dropped: raw.values.length - values.length } : null;
}

// no break between a figure and its unit
export const duration = (minutes) => (minutes >= 60 ? `${Number((minutes / 60).toPrecision(2))}\u00a0h` : `${Number(minutes.toPrecision(2))}\u00a0min`);
const TICKS = [1, 2, 5, 10, 30, 60, 180, 600, 1440];
const median = (list) => list[Math.floor(list.length / 2)];
export const mean = (list) => list.reduce((s, v) => s + v, 0) / list.length;

/**
 * Two crowds on a log scale, or null. Splits where the spread inside the two parts is smallest,
 * then asks that they stand well apart and that few readings lie between them.
 */
export function crowds(values) {
  if (values.length < 20) return null;
  const logs = values.map(Math.log);
  let best = null;
  let sum = 0;
  const total = logs.reduce((s, v) => s + v, 0);
  for (let i = 1; i < logs.length; i += 1) {
    sum += logs[i - 1];
    const between = i * (logs.length - i) * (sum / i - (total - sum) / (logs.length - i)) ** 2;
    if (!best || between > best.between) best = { i, between };
  }
  const low = values.slice(0, best.i);
  const high = values.slice(best.i);
  const [a, b] = [median(low), median(high)];
  if (low.length < values.length * 0.15 || high.length < values.length * 0.15 || b / a < 8) return null;
  const middle = Math.sqrt(a * b);
  const inValley = values.filter((v) => v > middle / 2 && v < middle * 2).length / values.length;
  return inValley < 0.08 ? { low: a, high: b } : null;
}

export function finding(data) {
  const unit = data.item ?? 'readings';
  const two = crowds(data.values);
  const average = mean(data.values);
  if (two) return `${unit[0].toUpperCase()}${unit.slice(1)} come in two crowds, near ${duration(two.low)} and ${duration(two.high)}; the average of ${duration(average)} is neither`;
  return `Half of ${unit} take ${duration(median(data.values))} or less`;
}

function describe(data) {
  const near = data.values.filter((v) => v > mean(data.values) / 2 && v < mean(data.values) * 2).length;
  const at = (p) => data.values[Math.min(data.values.length - 1, Math.floor(p * data.values.length))];
  return {
    finding: finding(data),
    subtitle: `${number(data.values.length)} first replies, one dot each, on a scale where each step is ten times the last. ${number(near)} fall within half to double the average.`,
    table: {
      caption: 'Time to first reply', columns: ['Share of replies', 'Within'],
      rows: [[0.1, '10%'], [0.25, '25%'], [0.5, '50%'], [0.75, '75%'], [0.9, '90%'], [1, 'all']].map(([p, name]) => [name, duration(at(p))]),
    },
  };
}

function option(data, { t, narrow, width }) {
  // round times rather than powers of ten
  const ticks = TICKS.filter((v) => v >= data.values[0] / 2 && v <= data.values.at(-1) * 1.3 && (!narrow || [1, 10, 60, 600].includes(v)));
  const average = mean(data.values);
  const size = data.values.length > 1500 ? 3 : narrow ? 4.5 : Math.min(9, width / 130);
  return {
    grid: { left: 8, right: 8, top: 34, bottom: 34 },
    xAxis: {
      type: 'log', min: (v) => 10 ** Math.floor(Math.log10(v.min)), max: (v) => v.max * 1.3,
      axisLine: { show: true, lineStyle: { color: t.ink } }, axisTick: { show: true, customValues: ticks }, splitLine: { show: false },
      minorTick: { show: false }, axisLabel: { fontSize: 14, color: t.muted, formatter: duration, customValues: ticks },
    },
    yAxis: { type: 'category', data: ['replies'], show: false, jitter: narrow ? 300 : 340, jitterOverlap: false, jitterMargin: 0.6 },
    series: [{
      type: 'scatter', symbolSize: size, animation: false, itemStyle: { color: t.ink, opacity: 0.9 },
      data: data.values.map((v) => [v, 0]),
      markLine: {
        silent: true, symbol: 'none', animation: false,
        data: [{ xAxis: average, lineStyle: { color: t.accent, width: 2, type: [7, 4] }, label: { show: true, position: 'end', formatter: `average ${duration(average)}`, color: t.accent, fontSize: 15, fontWeight: 700, fontFamily: t.fonts.text } }],
      },
    }],
  };
}

export const spec = {
  id: 'reply-beeswarm', theme: 'botanical', echarts, renderer: 'canvas', empty: 'The chart appears with the first reply.',
  keys: 'Left and right arrows step from the quickest to the slowest.', hint: 'Point, tap or use the arrow keys to read one reply.',
  clean, describe, option,
  height: ({ narrow, width }) => (narrow ? 400 : Math.round(Math.min(500, width * 0.42))),
  steps: (data) => data.values.length,
  readout: (data, i) => `${duration(data.values[i])}: quicker than ${Math.round(((data.values.length - 1 - i) / Math.max(1, data.values.length - 1)) * 100)}% of the others`,
  locate(data, chart, pixel) {
    if (!chart.containPixel('grid', pixel)) return null;
    const x = chart.convertFromPixel({ xAxisIndex: 0 }, pixel[0]);
    return data.values.reduce((best, v, i) => (Math.abs(Math.log(v / x)) < Math.abs(Math.log(data.values[best] / x)) ? i : best), 0);
  },
  point(data, i, { chart }) {
    chart.dispatchAction({ type: 'downplay', seriesIndex: 0 });
    if (i >= 0) chart.dispatchAction({ type: 'highlight', seriesIndex: 0, dataIndex: i });
  },
};

export const mount = (element, options) => createChart(element, spec, options);
