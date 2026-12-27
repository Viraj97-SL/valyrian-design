// A year of days as pressed leaves: deeper green for more, a red berry where something was undone.
import * as echarts from '../_vendor/echarts/dist/calendar-heatmap.js';
import { createChart } from '../_themes/kit.js';
import { number } from '../_themes/format.js';

const DAY = 864e5;
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const dateText = (iso, year = false) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', ...(year ? { year: 'numeric' } : {}), timeZone: 'UTC' }).format(Date.parse(iso));

export function clean(raw) {
  if (!Array.isArray(raw?.days)) throw new Error('Expected a list of days, each [date, count, undone].');
  const days = raw.days.map(([date, count, undone]) => {
    if (Number.isNaN(Date.parse(date))) throw new Error(`Not a date: ${date}`);
    return [date, Number.isFinite(count) && count >= 0 ? count : null, Number.isFinite(undone) && undone > 0 ? undone : 0];
  }).sort((a, b) => a[0].localeCompare(b[0]));
  return days.some((d) => d[1] !== null) ? { ...raw, days } : null;
}

/** For each weekday: how many were read, how many had something, how many had something undone. */
export function byWeekday(days) {
  const out = WEEKDAYS.map((name) => ({ name, read: 0, busy: 0, undone: 0, total: 0 }));
  for (const [date, count, undone] of days) {
    if (count === null) continue;
    const row = out[new Date(date).getUTCDay()];
    row.read += 1;
    row.total += count;
    if (count) row.busy += 1;
    if (undone) row.undone += 1;
  }
  return out;
}

export function finding(data) {
  const unit = data.unit ?? 'events';
  const all = byWeekday(data.days);
  const total = all.reduce((s, d) => s + d.total, 0);
  if (!total) return `No ${unit} in this period`;
  // A weekend that is always empty says nothing, so compare the days that do see work.
  const working = all.filter((d, i) => d.read && ((i > 0 && i < 6) || d.busy));
  const quiet = working.reduce((a, b) => (b.busy / b.read < a.busy / a.read ? b : a));
  const usual = working.filter((d) => d !== quiet).reduce((s, d, _, list) => s + d.busy / d.read / list.length, 0);
  if (working.length > 2 && quiet.busy / quiet.read < usual / 2) {
    if (!quiet.busy) return `No ${quiet.name} saw any ${unit}`;
    const tail = quiet.undone !== quiet.busy ? '' : quiet.busy === 1 ? ', and it was rolled back' : `, and all ${quiet.busy} were rolled back`;
    return `Only ${quiet.busy} of ${quiet.read} ${quiet.name}s had ${unit}${tail}`;
  }
  const best = data.days.reduce((a, b) => ((b[1] ?? -1) > (a[1] ?? -1) ? b : a));
  return `${number(total)} ${unit}, the most on ${dateText(best[0])}`;
}

function describe(data) {
  const unit = data.unit ?? 'events';
  return {
    finding: finding(data),
    subtitle: `${unit[0].toUpperCase()}${unit.slice(1)} each day, ${dateText(data.days[0][0])} to ${dateText(data.days.at(-1)[0], true)}. A deeper leaf is a busier day. A red berry marks a day with a rollback.`,
    table: {
      caption: 'By weekday',
      columns: ['Weekday', 'Days', `Days with ${unit}`, `All ${unit}`, 'Days rolled back'],
      rows: byWeekday(data.days).map((d) => [d.name, String(d.read), String(d.busy), number(d.total), String(d.undone)]),
    },
  };
}

const LEAF = 'M1 19C0 9 7 1 19 1C19 12 12 20 1 19Z';

function option(data, { t, width, narrow }) {
  const counts = data.days.map((d) => d[1] ?? 0);
  const peak = Math.max(1, ...counts);
  const range = [data.days[0][0], data.days.at(-1)[0]];
  const weeks = Math.ceil((Date.parse(range[1]) - Date.parse(range[0])) / DAY / 7) + 1;
  const cell = narrow ? [Math.floor((width - 56) / 7), 17] : [Math.min(24, Math.floor((width - 70) / weeks)), Math.min(30, Math.max(18, Math.floor((width - 70) / weeks) * 1.35))];
  const label = { color: t.muted, fontFamily: t.fonts.text, fontSize: 14 };
  return {
    calendar: {
      orient: narrow ? 'vertical' : 'horizontal', range, cellSize: cell, left: narrow ? 46 : 46, top: 30,
      splitLine: { lineStyle: { color: t.ramp[0], width: 1 } }, itemStyle: { color: 'transparent', borderWidth: 0 },
      yearLabel: { show: false },
      monthLabel: { ...label, nameMap: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] },
      dayLabel: { ...label, firstDay: 1, nameMap: ['S', 'M', 'T', 'W', 'T', 'F', 'S'] },
    },
    series: [{
      type: 'custom', coordinateSystem: 'calendar', animation: false,
      data: data.days.map(([date, count, undone]) => [date, count ?? -1, undone]),
      renderItem: (params, api) => {
        const count = api.value(1);
        const at = api.coord([api.value(0), count]);
        const [w, h] = [params.coordSys.cellWidth, params.coordSys.cellHeight];
        const size = Math.min(w, h) * 1.02;
        const [x, y] = at;
        const children = [];
        if (count > 0) {
          const step = Math.min(t.ramp.length - 1, Math.floor((count / peak) * t.ramp.length));
          children.push({ type: 'path', shape: { pathData: LEAF, x: x - size / 2, y: y - size / 2, width: size, height: size }, style: { fill: t.ramp[step] } });
          children.push({ type: 'line', shape: { x1: x - size * 0.42, y1: y + size * 0.42, x2: x + size * 0.2, y2: y - size * 0.2 }, style: { stroke: t.base, lineWidth: 0.8, opacity: 0.6 } });
        } else if (count === 0) children.push({ type: 'circle', shape: { cx: x, cy: y, r: 1.4 }, style: { fill: t.muted } });
        else children.push({ type: 'line', shape: { x1: x - 3, y1: y, x2: x + 3, y2: y }, style: { stroke: t.muted, lineWidth: 1 } });
        if (api.value(2)) children.push({ type: 'circle', z2: 2, shape: { cx: x + size * 0.18, cy: y + size * 0.2, r: Math.max(4, size * 0.24) }, style: { fill: t.accent, stroke: t.base, lineWidth: 1.5 } });
        return { type: 'group', children };
      },
    }, { type: 'custom', coordinateSystem: 'calendar', id: 'cursor', silent: true, animation: false, data: [], renderItem: (params, api) => {
      const [x, y] = api.coord([api.value(0), 0]);
      const [w, h] = [params.coordSys.cellWidth, params.coordSys.cellHeight];
      return { type: 'rect', shape: { x: x - w / 2, y: y - h / 2, width: w, height: h }, style: { fill: 'none', stroke: t.accent, lineWidth: 2 } };
    } }],
  };
}

export const spec = {
  id: 'calendar-heatmap', theme: 'botanical', echarts, empty: 'The chart appears with the first day.',
  keys: 'Left and right arrows step through the days.', hint: 'Point, tap or use the arrow keys to read a day.',
  clean, describe, option,
  height({ narrow, width }, data) {
    const weeks = Math.ceil((Date.parse(data.days.at(-1)[0]) - Date.parse(data.days[0][0])) / DAY / 7) + 1;
    if (narrow) return weeks * 17 + 40;
    return Math.min(30, Math.max(18, Math.floor((width - 70) / weeks) * 1.35)) * 7 + 40;
  },
  steps: (data) => data.days.length,
  readout(data, i) {
    const [date, count, undone] = data.days[i];
    const unit = data.unit ?? 'events';
    const day = `${WEEKDAYS[new Date(date).getUTCDay()]} ${dateText(date, true)}`;
    return count === null ? `${day}: no reading` : `${day}: ${number(count)} ${unit}${undone ? `, ${undone} rolled back` : ''}`;
  },
  locate(data, chart, pixel) {
    // ECharts 6 gives back the time itself here, not a [time] pair
    const found = [chart.convertFromPixel({ calendarIndex: 0 }, pixel)].flat()[0];
    if (!Number.isFinite(found)) return null;
    const iso = new Date(found).toISOString().slice(0, 10);
    const i = data.days.findIndex((d) => d[0] === iso);
    return i < 0 ? null : i;
  },
  point(data, i, { chart }) {
    chart.setOption({ series: [{}, { id: 'cursor', data: i < 0 ? [] : [[data.days[i][0]]] }] });
  },
};

export const mount = (element, options) => createChart(element, spec, options);
