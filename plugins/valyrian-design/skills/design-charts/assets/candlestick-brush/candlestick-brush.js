// Daily open, high, low and close with volume below. Drag across days, or hold Shift with the arrows,
// to sum up a stretch. A rising day is hollow and a falling one solid, so colour is not needed.
import * as echarts from '../_vendor/echarts/dist/candlestick-brush.js';
import { createChart } from '../_themes/kit.js';
import { number, money } from '../_themes/format.js';

const dateText = (iso, year = false) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', ...(year ? { year: 'numeric' } : {}), timeZone: 'UTC' }).format(Date.parse(iso));
const short = (iso) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(Date.parse(iso));
const price = (data, v) => `${data.currency ?? ''}${new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2 }).format(v)}`;

export function clean(raw) {
  if (!Array.isArray(raw?.days)) throw new Error('Expected days of [date, open, high, low, close, volume].');
  const days = raw.days.filter((d) => d?.slice(1, 5).every(Number.isFinite)).map((d) => {
    const [date, open, high, low, close, volume] = d;
    if (high < Math.max(open, close, low) || low > Math.min(open, close, high)) throw new Error(`High and low do not hold the day of ${date}.`);
    return [date, open, high, low, close, Number.isFinite(volume) && volume >= 0 ? volume : null];
  });
  return days.length ? { ...raw, days } : null;
}

/** The largest jump from one close to the next open, as a share of the close. */
export function largestGap(days) {
  let best = null;
  for (let i = 1; i < days.length; i += 1) {
    const before = days[i - 1][4];
    if (!(before > 0)) continue;
    const share = days[i][1] / before - 1;
    if (!best || Math.abs(share) > Math.abs(best.share)) best = { i, share };
  }
  return best;
}

export function summary(days, a = 0, b = days.length - 1) {
  const span = days.slice(Math.min(a, b), Math.max(a, b) + 1);
  return {
    from: span[0][0], to: span.at(-1)[0], open: span[0][1], close: span.at(-1)[4],
    high: Math.max(...span.map((d) => d[2])), low: Math.min(...span.map((d) => d[3])),
    volume: span.reduce((s, d) => s + (d[5] ?? 0), 0), days: span.length,
  };
}

export function finding(data) {
  const gap = largestGap(data.days);
  const all = summary(data.days);
  if (!gap) return `One day of trading, closing at ${price(data, all.close)}`;
  if (Math.abs(gap.share) >= 0.05) {
    const day = data.days[gap.i][0];
    const event = data.events?.find((e) => e.date === day);
    return `The price opened ${Math.round(Math.abs(gap.share) * 100)}% ${gap.share > 0 ? 'higher' : 'lower'} on ${dateText(day)}${event ? `, after ${event.label}` : ''}`;
  }
  const change = all.close / all.open - 1;
  return Math.abs(change) < 0.02 ? `The price ended close to where it began, at ${price(data, all.close)}` : `The price ${change > 0 ? 'rose' : 'fell'} ${Math.round(Math.abs(change) * 100)}% to ${price(data, all.close)}`;
}

export function rangeText(data, a, b) {
  const s = summary(data.days, a, b);
  const change = s.open ? (s.close / s.open - 1) * 100 : 0;
  return `${s.days} days, ${short(s.from)} to ${short(s.to)}: opened ${price(data, s.open)}, closed ${price(data, s.close)} (${change >= 0 ? '+' : '\u2212'}${Math.abs(change).toFixed(1)}%), low ${price(data, s.low)}, high ${price(data, s.high)}, ${number(s.volume)} lots`;
}

function describe(data) {
  return {
    finding: finding(data),
    subtitle: `${data.name ?? 'Price'}, ${data.unit ?? ''}, ${dateText(data.days[0][0])} to ${dateText(data.days.at(-1)[0], true)}. A hollow body closed up, a solid one closed down. Volume in lots below.`,
    table: { caption: 'Each day', columns: ['Day', 'Open', 'High', 'Low', 'Close', 'Volume'], rows: data.days.map((d) => [short(d[0]), ...d.slice(1, 5).map((v) => price(data, v)), number(d[5] ?? NaN)]) },
  };
}

function option(data, { t, narrow, view }) {
  const gap = largestGap(data.days);
  const dates = data.days.map((d) => d[0]);
  const label = { fontSize: 14, color: t.muted, fontFamily: t.fonts.text };
  const x = { type: 'category', data: dates, boundaryGap: true, axisLine: { show: true, lineStyle: { color: t.ink } } };
  const chosen = view.range;
  const dim = (i) => (chosen && (i < chosen[0] || i > chosen[1]) ? 0.3 : 1);
  return {
    grid: [{ left: narrow ? 50 : 64, right: 8, top: 26, height: '64%' }, { left: narrow ? 50 : 64, right: 8, top: '76%', bottom: 28 }],
    xAxis: [
      { ...x, gridIndex: 0, axisLabel: { show: false }, axisTick: { show: false } },
      { ...x, gridIndex: 1, axisLabel: { ...label, formatter: short, hideOverlap: true } },
    ],
    yAxis: [
      { gridIndex: 0, scale: true, splitNumber: 4, axisLabel: { ...label, formatter: (v) => money(v, data.currency) } },
      { gridIndex: 1, splitNumber: 2, axisLabel: { ...label, formatter: number }, splitLine: { show: false } },
    ],
    brush: { xAxisIndex: [0, 1], brushLink: 'all', throttleType: 'debounce', throttleDelay: 60, brushStyle: { color: `${t.ink}14`, borderColor: t.ink, borderWidth: 1 }, outOfBrush: { colorAlpha: 0.35 } },
    series: [
      {
        type: 'candlestick', id: 'price', animation: false, barWidth: '62%',
        data: data.days.map((d, i) => ({ value: [d[1], d[4], d[3], d[2]], itemStyle: { opacity: dim(i) } })),
        itemStyle: { color: t.base, borderColor: t.ink, borderWidth: 1.25, color0: t.accent, borderColor0: t.accent },
        markPoint: gap && Math.abs(gap.share) >= 0.05 ? {
          silent: true, symbol: 'circle', symbolSize: 0.1, animation: false,
          data: [{ coord: [gap.i, data.days[gap.i][2]], label: { show: true, position: narrow ? 'left' : 'top', distance: narrow ? 10 : 6, color: t.accent, fontFamily: t.fonts.text, fontSize: 15, fontWeight: 700, formatter: `${gap.share > 0 ? '+' : '\u2212'}${Math.round(Math.abs(gap.share) * 100)}% overnight` } }],
        } : { data: [] },
      },
      {
        type: 'bar', id: 'volume', xAxisIndex: 1, yAxisIndex: 1, animation: false,
        data: data.days.map((d, i) => ({ value: d[5], itemStyle: { color: d[4] < d[1] ? t.accent : t.muted, opacity: dim(i) } })),
      },
    ],
  };
}

export const spec = {
  id: 'candlestick-brush', theme: 'ink', echarts, empty: 'The chart appears with the first day of trading.',
  keys: 'Left and right arrows read each day. Hold Shift to sum up a stretch.', hint: 'Drag across the days to sum up a stretch, or hold Shift and use the arrow keys.',
  clean, describe, option,
  height: ({ narrow, width }) => (narrow ? 400 : Math.round(Math.min(560, width * 0.48))),
  steps: (data) => data.days.length,
  readout(data, i) {
    const [date, open, high, low, close, volume] = data.days[i];
    return `${dateText(date)}: open ${price(data, open)}, high ${price(data, high)}, low ${price(data, low)}, close ${price(data, close)}, ${number(volume ?? NaN)} lots`;
  },
  controls: (data, view) => (view.range ? [{ label: 'Clear selection', press: () => { view.range = null; view.from = null; view.to = null; } }] : []),
  // a drag across either panel draws the brush
  after(data, { chart }) {
    chart.dispatchAction({ type: 'takeGlobalCursor', key: 'brush', brushOption: { brushType: 'lineX', brushMode: 'single' } });
  },
  key(data, event, { view, chart, say }) {
    if (!event.shiftKey || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return false;
    const last = data.days.length - 1;
    view.from ??= view.cursor ?? last;
    view.to = Math.min(last, Math.max(0, (view.to ?? view.from) + (event.key === 'ArrowRight' ? 1 : -1)));
    const range = [Math.min(view.from, view.to), Math.max(view.from, view.to)];
    chart.dispatchAction({ type: 'brush', areas: [{ brushType: 'lineX', xAxisIndex: 0, coordRange: range }] });
    say(rangeText(data, ...range));
    return true;
  },
  bind(chart, now) {
    chart.on('brushEnd', (event) => {
      const { data, say } = now();
      const range = event.areas?.[0]?.coordRange;
      if (range) say(rangeText(data, ...range.map((v) => Math.min(data.days.length - 1, Math.max(0, v)))));
    });
  },
  locate(data, chart, pixel) {
    if (!chart.containPixel({ gridIndex: 0 }, pixel)) return null;
    const i = chart.convertFromPixel({ xAxisIndex: 0 }, pixel[0]);
    return Math.min(data.days.length - 1, Math.max(0, i));
  },
  point(data, i, { chart, view }) {
    view.cursor = i < 0 ? null : i;
    view.from = null;
    view.to = null;
    chart.dispatchAction({ type: 'downplay', seriesIndex: 0 });
    if (i >= 0) chart.dispatchAction({ type: 'highlight', seriesIndex: 0, dataIndex: i });
  },
};

export const mount = (element, options) => createChart(element, spec, options);
