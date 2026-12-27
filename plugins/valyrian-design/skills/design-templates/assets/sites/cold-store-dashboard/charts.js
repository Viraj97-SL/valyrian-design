import * as echarts from './vendor/echarts.min.js';
import { NOW, limitOf, minutesOver, energy, flows, clock, when, clockMinute, FAULT, AJAR } from './sim.js';

export function mount(app) {
  const { data, hours, byId, state, setTime, preview, select, setWindow, f1, deg, kwh, dur, css, PART } = app;
  const ids = ['heat', 'swarm', 'range', 'energy', 'flow'];
  const el = Object.fromEntries(ids.map(k => [k, document.getElementById(`c-${k}`)]));
  const inst = {};
  const names = data.rooms.map(r => r.name);
  let C = {};
  const phone = () => innerWidth <= 700;

  function colours() {
    C = { ink: css('--ink'), dim: css('--dim'), line: css('--line'), slab: css('--slab'), slab2: css('--slab2'), set: css('--set'), warm: css('--warm'), hot: css('--hot'), live: '#C9F31D', light: state.theme === 'light' };
  }
  function theme() {
    const axis = { axisLine: { lineStyle: { color: C.line } }, axisTick: { show: false }, axisLabel: { color: C.dim, fontSize: 14 }, splitLine: { lineStyle: { color: C.line, opacity: .6 } }, nameTextStyle: { color: C.dim, fontSize: 14 } };
    echarts.registerTheme('hoarfrost', { color: [C.set, C.ink, C.dim, C.warm], textStyle: { fontFamily: 'Sofia Sans Condensed, sans-serif', fontSize: 14, color: C.ink }, categoryAxis: axis, valueAxis: axis, timeAxis: axis,
      tooltip: { backgroundColor: C.slab2, borderColor: C.line, textStyle: { color: C.ink, fontSize: 15 } } });
  }
  function init() {
    colours(); theme();
    for (const k of ids) {
      inst[k]?.dispose(); el[k].replaceChildren();
      const holder = document.createElement('div'); holder.style.cssText = 'position:absolute;inset:0'; el[k].append(holder);
      inst[k] = echarts.init(holder, 'hoarfrost', { renderer: 'svg' });
    }
    wire();
  }
  const inWin = i => i >= state.win[0] && i <= state.win[1];
  const table = (id, head, rows) => { document.getElementById(id).innerHTML = `<table><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`; };
  const mean = h => h.rooms.map(r => r.mean);

  /* heat map: how far above set point, as a share of the allowed margin */
  function heat() {
    const cells = [];
    hours.forEach((h, x) => h.rooms.forEach((r, y) => {
      const room = data.rooms[y], seen = room.temp.slice(h.from, h.to).filter(v => v !== null);
      const max = seen.length ? Math.max(...seen) : null;
      const limit = limitOf(room, state.margin);
      const over = max !== null && max > limit;
      const v = r.mean === null ? 0 : over ? 4 : max > limit - 1 ? 3 : r.mean - room.set > .3 ? 2 : 1;
      cells.push({ value: [x, y, v], itemStyle: { opacity: inWin(h.from + 6) ? 1 : .25 }, label: { show: over && !phone(), formatter: '▲', color: '#0E1116', fontSize: 12.5 } });
    }));
    inst.heat.setOption({
      animation: false, grid: { left: phone() ? 78 : 96, right: 8, top: 8, bottom: 62 },
      xAxis: { type: 'category', data: hours.map(h => clock(h.from).slice(0, 2)), axisLabel: { interval: phone() ? 11 : 5 }, splitArea: { show: false } },
      yAxis: { type: 'category', data: names, inverse: true },
      visualMap: { type: 'piecewise', orient: 'horizontal', left: 0, bottom: 0, itemWidth: 14, itemHeight: 12, itemGap: phone() ? 6 : 12, textGap: 5, textStyle: { color: C.dim, fontSize: 13 }, pieces: [
        { value: 0, color: C.line, label: 'No data' }, { value: 1, color: C.light ? '#aebdcc' : '#2e4258', label: 'At set' },
        { value: 2, color: C.light ? '#7d93aa' : '#55718f', label: 'Drifting' }, { value: 3, color: '#F0A530', label: 'Warming' }, { value: 4, color: '#FF5D5D', label: 'Over ▲' }] },
      tooltip: { formatter: p => { const h = hours[p.value[0]], r = data.rooms[p.value[1]], m = h.rooms[p.value[1]].mean; return `${r.name}<br>${when(h.from)}<br><b>${m === null ? 'No reading' : deg(m) + ' average'}</b>`; } },
      series: [{ type: 'heatmap', data: cells, itemStyle: { borderColor: C.slab, borderWidth: 1 }, emphasis: { itemStyle: { borderColor: C.ink, borderWidth: 2 } } }],
    }, true);
    const bad = data.rooms.filter(r => minutesOver(r, state.margin, ...state.win)).map(r => r.name);
    document.getElementById('h-heat').textContent = !bad.length ? 'No room went over its limit in this window' : bad.length > 3 ? `${bad.length} rooms went over their limits` : `Only ${bad.join(' and ')} went over ${bad.length > 1 ? 'their limits' : 'its limit'}`;
    table('t-heat', ['Hour from', ...names], hours.map(h => [when(h.from), ...mean(h).map(v => v === null ? '–' : f1(v))]));
  }

  /* beeswarm: a reading every half hour, as degrees from set point; dots dodge each other */
  const SWARM = [-2, 8];
  function swarm() {
    const pts = [], peaks = [], left = phone() ? 78 : 96, width = el.swarm.clientWidth - left - 14, half = (el.swarm.clientHeight - 52) / 7 * .46;
    const rows = data.rooms.map((room, y) => {
      const vals = [];
      for (let i = state.win[0]; i <= state.win[1]; i += 6) if (room.temp[i] !== null) vals.push([room.temp[i] - room.set, i]);
      const placed = [];
      vals.sort((a, b) => a[0] - b[0] || a[1] - b[1]).forEach(([d, i], n) => {
        const px = (d - SWARM[0]) / (SWARM[1] - SWARM[0]) * width, near = placed.filter(p => Math.abs(p[0] - px) < 4.2);
        let dy = null;
        for (let k = 0; k <= half * 2 / 2.1 && dy === null; k++) {
          const c = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 2.1;
          if (Math.abs(c) <= half && near.every(p => (p[0] - px) ** 2 + (p[1] - c) ** 2 >= 17)) dy = c;
        }
        dy ??= ((n * 0.618) % 1 * 2 - 1) * half;
        placed.push([px, dy]); pts.push([+d.toFixed(2), y, dy, i]);
      });
      const q = k => vals[Math.round((vals.length - 1) * k)][0];
      peaks.push([room.name, q(1)]);
      return [room.name, f1(q(0)), f1(q(.5)), f1(q(.95)), f1(q(1))];
    });
    const [first, second] = [...peaks].sort((a, b) => b[1] - a[1]);
    document.getElementById('h-swarm').textContent = first[1] < 1.5 ? `Every room stayed within ${Math.max(.1, first[1]).toFixed(1)}° above its set point`
      : `${first[0]} strayed furthest, ${first[1].toFixed(1)}° above set. The rest stayed within ${second[1].toFixed(1)}°`;
    inst.swarm.setOption({
      animation: false, grid: { left, right: 14, top: 22, bottom: 44 },
      xAxis: { type: 'value', min: SWARM[0], max: SWARM[1], name: 'degrees from set point', nameLocation: 'middle', nameGap: 28 },
      yAxis: { type: 'category', data: names, inverse: true, splitLine: { show: true } },
      tooltip: { formatter: p => `${names[p.value[1]]}<br>${when(p.value[3])}<br><b>${deg(data.rooms[p.value[1]].temp[p.value[3]])}</b>` },
      series: [{ type: 'custom', data: pts, encode: { x: 0, y: 1 }, renderItem: (params, api) => {
        const [x, y] = api.coord([api.value(0), api.value(1)]);
        return { type: 'circle', shape: { cx: x, cy: y + api.value(2), r: 2.1 }, style: { fill: api.value(0) > state.margin ? C.hot : api.value(0) > state.margin - 1 ? C.warm : C.set } };
      }, markLine: { silent: true, symbol: 'none', data: [{ xAxis: state.margin }], lineStyle: { color: C.hot, type: 'dashed' }, label: { formatter: 'limit', color: C.ink, position: 'start', rotate: 0, fontSize: 13, distance: 4 } } }],
    }, true);
    table('t-swarm', ['Room', 'Lowest', 'Middle', '95 in 100 under', 'Highest'], rows);
  }

  /* one room's temperature, with the limit band and the events that explain it */
  function range() {
    const r = byId[state.room], limit = limitOf(r, state.margin);
    document.getElementById('h-range').textContent = `${r.name}: ${minutesOver(r, state.margin) ? `over its limit for ${dur(minutesOver(r, state.margin))} in 48 hours` : 'never over its limit in 48 hours'}`;
    const ev = [];
    if (r.id === FAULT.room) ev.push([NOW - FAULT.from / 5, 'Compressor stops'], [NOW - FAULT.to / 5, 'Restarts']);
    if (r.id === AJAR.room) ev.push([NOW - AJAR.from / 5, 'Door held open']);
    r.defrost.forEach((d, i) => { if (d && !r.defrost[i - 1] && i > 440 && !ev.length) ev.push([i, 'Defrost']); });
    const seen = r.temp.filter(v => v !== null);
    const lo = Math.floor(Math.min(r.set - 1.5, ...seen)), hi = Math.ceil(Math.max(limit + 1.5, ...seen));
    inst.range.setOption({
      animation: false, grid: { left: 44, right: 14, top: 44, bottom: 30 },
      visualMap: { show: false, type: 'piecewise', seriesIndex: 0, dimension: 1, pieces: [{ lte: limit - 1, color: C.set }, { gt: limit - 1, lte: limit, color: C.warm }, { gt: limit, color: C.hot }] },
      xAxis: { type: 'category', boundaryGap: false, data: r.temp.map((_, i) => i), axisLabel: { interval: i => clockMinute(i) % (phone() ? 720 : 240) === 0, formatter: i => clock(+i) } },
      yAxis: { type: 'value', min: lo, max: hi, axisLabel: { formatter: v => `${v}°` } },
      tooltip: { trigger: 'axis', confine: true, formatter: p => { const i = p[0].dataIndex; return `${when(i)}<br><b>${deg(r.temp[i])}</b><br>Door ${r.door[i] ? 'open' : 'shut'}`; } },
      brush: { xAxisIndex: 0, brushStyle: { color: 'rgba(127,155,181,.2)', borderColor: C.ink } }, toolbox: { show: false },
      series: [{ type: 'line', data: r.temp.map((v, i) => [i, v]), symbol: 'none', connectNulls: false, lineStyle: { width: 2 },
        markArea: { silent: true, data: [...(state.win[0] > 0 || state.win[1] < NOW ? [[{ xAxis: state.win[0], itemStyle: { color: 'rgba(232,237,242,.1)', borderColor: C.ink, borderWidth: 1 } }, { xAxis: state.win[1] }]] : []), [{ yAxis: limit, itemStyle: { color: 'rgba(255,93,93,.14)' } }, { yAxis: hi }], [{ yAxis: r.set - .6, itemStyle: { color: 'rgba(127,155,181,.16)' } }, { yAxis: r.set + .6 }]] },
        markLine: { silent: true, symbol: 'none', data: [{ yAxis: limit, lineStyle: { color: C.hot, type: 'solid' }, label: { formatter: `Limit ${deg(limit)}`, position: 'insideStartTop', color: C.ink, fontSize: 14 } },
          ...ev.map(([x, t], k) => ({ xAxis: Math.round(x), lineStyle: { color: C.dim, type: 'dashed' }, label: { formatter: t, color: C.ink, position: 'end', distance: [0, k % 2 ? 4 : 20], align: x > NOW * .85 ? 'right' : 'center', fontSize: 14 } }))] } },
        { type: 'scatter', silent: true, z: 5, symbolSize: 11, data: [[NOW, r.temp[NOW]]], itemStyle: { color: C.live, borderColor: '#0E1116', borderWidth: 2 } }],
    }, true);
    inst.range.dispatchAction({ type: 'takeGlobalCursor', key: 'brush', brushOption: { brushType: phone() ? false : 'lineX', brushMode: 'single' } });
    table('t-range', ['Time', 'Temperature', 'Door'], r.temp.map((v, i) => [when(i), deg(v), r.door[i] ? 'open' : 'shut']).filter((_, i) => i % 12 === 0));
  }

  function power() {
    const k = data.rooms.findIndex(r => r.id === state.room);
    const pts = hours.map(h => ({ value: [+h.out.toFixed(1), Math.round(h.kwh)], h, itemStyle: h === hours[47] ? { color: C.live, borderColor: '#0E1116', borderWidth: 2, opacity: 1 } : { color: inWin(h.from + 6) ? C.set : C.line, opacity: inWin(h.from + 6) ? .95 : .7 } }));
    const use = pts.filter(p => inWin(p.h.from + 6)), n = use.length || 1;
    const mx = use.reduce((a, p) => a + p.value[0], 0) / n, my = use.reduce((a, p) => a + p.value[1], 0) / n;
    const slope = use.reduce((a, p) => a + (p.value[0] - mx) * (p.value[1] - my), 0) / (use.reduce((a, p) => a + (p.value[0] - mx) ** 2, 0) || 1);
    document.getElementById('h-energy').textContent = n > 11 && slope > 1 ? `Each degree warmer outside went with about ${Math.round(slope)} kWh more an hour` : `The store used about ${Math.round(my)} kWh an hour in this window`;
    inst.energy.setOption({
      animation: false, grid: { left: 44, right: 14, top: 26, bottom: 44 },
      xAxis: { type: 'value', scale: true, name: 'outside °C', nameLocation: 'middle', nameGap: 28 },
      yAxis: { type: 'value', scale: true, name: 'kWh in the hour', nameTextStyle: { align: 'left' } },
      tooltip: { formatter: p => `${when(p.data.h.from)}<br><b>${kwh(p.value[1])}</b> at ${p.value[0]}° outside<br>${names[k]}: ${kwh(p.data.h.rooms[k].kwh)}` },
      series: [{ type: 'scatter', data: pts, symbolSize: 9 }],
    }, true);
    table('t-energy', ['Hour from', 'Outside', 'Whole store'], hours.map(h => [when(h.from), deg(h.out), kwh(h.kwh)]));
  }

  function flow() {
    const links = flows(data, ...state.win), label = n => n === 'grid' ? 'Grid' : PART[n] || byId[n].name;
    const total = links.filter(l => l.source === 'grid').reduce((a, l) => a + l.value, 0);
    document.getElementById('h-flow').textContent = `Compressors took ${Math.round((links.find(l => l.target === 'compressor')?.value || 0) / (total || 1) * 100)}% of ${kwh(total)}`;
    const nodes = [...new Set(links.flatMap(l => [l.source, l.target]))];
    inst.flow.setOption({
      animation: false, tooltip: { formatter: p => p.dataType === 'edge' ? `${label(p.data.source)} to ${label(p.data.target)}<br><b>${kwh(p.data.value)}</b>` : `${label(p.name)}<br><b>${kwh(p.value)}</b>` },
      series: [{ type: 'sankey', left: 4, right: phone() ? 92 : 116, top: 6, bottom: 6, nodeWidth: 10, nodeGap: 9, draggable: false,
        data: nodes.map(n => ({ name: n, itemStyle: { color: byId[n] && minutesOver(byId[n], state.margin, ...state.win) ? C.hot : n === state.room ? C.ink : C.set, borderWidth: 0 } })),
        links: links.map(l => ({ ...l, lineStyle: { color: l.target === state.room ? C.ink : C.set, opacity: l.target === state.room ? .4 : .22 } })),
        label: { color: C.ink, fontSize: 14, formatter: p => label(p.name) }, lineStyle: { curveness: .5 }, emphasis: { focus: 'adjacency' } }],
    }, true);
    table('t-flow', ['From', 'To', 'Energy'], links.map(l => [label(l.source), label(l.target), kwh(l.value)]));
  }

  function wire() {
    const at = p => hours[p.value[0]].from + 6;
    inst.heat.on('click', p => { select(data.rooms[p.value[1]].id); setTime(at(p)); });
    inst.heat.on('mouseover', p => p.value && preview(at(p)));
    inst.range.on('updateAxisPointer', e => { const i = e.axesInfo?.[0]?.value; if (i !== undefined) preview(i); });
    inst.range.getZr().on('click', e => { const x = inst.range.convertFromPixel({ xAxisIndex: 0 }, e.offsetX); if (x >= 0) setTime(x); });
    inst.range.on('brushEnd', e => { const r = e.areas?.[0]?.coordRange; if (r && r[1] > r[0]) setWindow(r[0], r[1]); });
    inst.swarm.on('mouseover', p => p.value && preview(p.value[3]));
    inst.swarm.on('click', p => { select(data.rooms[p.value[1]].id); setTime(p.value[3]); });
    inst.energy.on('mouseover', p => preview(p.data.h.from + 6));
    inst.energy.on('click', p => setTime(p.data.h.from + 6));
    inst.flow.on('click', p => byId[p.name] && select(p.name));
  }
  for (const k of ['heat', 'swarm', 'range', 'energy']) el[k].addEventListener('mouseleave', () => preview(null));

  /* the same moment marked on every chart that has time in it */
  const marks = {};
  function mark(chart, name, x, y, w, hgt, cls) {
    const id = `${chart}-${name}`;
    let m = marks[id];
    if (!m?.isConnected) { m = marks[id] = document.createElement('i'); el[chart].append(m); }
    m.className = cls; m.hidden = x === null || !Number.isFinite(x);
    if (!m.hidden) Object.assign(m.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${hgt}px` });
  }
  function cursor() {
    const past = state.t !== NOW;
    const h = Math.min(47, Math.floor(state.t / 12));
    mark('heat', 't', past ? inst.heat.convertToPixel({ xAxisIndex: 0 }, h) : null, 8, 1, el.heat.clientHeight - 70, 'cursor');
    mark('range', 't', past ? inst.range.convertToPixel({ xAxisIndex: 0 }, state.t) : null, 44, 1, el.range.clientHeight - 74, 'cursor');
    const p = past ? inst.energy.convertToPixel({ gridIndex: 0 }, [hours[h].out, hours[h].kwh]) : null;
    mark('energy', 't', p ? p[0] - 9 : null, p ? p[1] - 9 : 0, 18, 18, 'ring');
    data.rooms.forEach((r, y) => {
      const v = r.temp[state.t], q = past && v !== null ? inst.swarm.convertToPixel({ gridIndex: 0 }, [v - r.set, y]) : null;
      mark('swarm', r.id, q ? q[0] : null, q ? q[1] - 14 : 0, 2, 28, 'cursor');
    });
  }

  const all = () => { heat(); swarm(); range(); power(); flow(); cursor(); };
  for (const k of ids) el[k].addEventListener('keydown', e => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!d && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    setTime(e.key === 'Home' ? 0 : e.key === 'End' ? NOW : state.t + d * (e.shiftKey || k === 'heat' || k === 'energy' || k === 'flow' ? 12 : 1));
    const r = byId[state.room], h = hours[Math.min(47, Math.floor(state.t / 12))];
    document.getElementById('say').textContent = `${when(state.t)}. ${r.name} ${deg(r.temp[state.t])}. Outside ${deg(h.out)}, store used ${kwh(h.kwh)} that hour.`;
  });

  init(); all();
  return {
    cursor,
    update(what) { if (what === 'room') { range(); power(); flow(); } else all(); cursor(); },
    retheme() { init(); all(); },
    resize() { init(); all(); },
  };
}
