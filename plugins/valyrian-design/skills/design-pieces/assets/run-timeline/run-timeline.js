/**
 * A run, step by step: an agent's calls drawn to scale in time (or in cost), with retries on one row,
 * a runner to replay it, and only the rows in view in the DOM.
 */
import { h, font, setup, reducedMotion } from './ai-kit.js';
import { toSpans, buildTree, startOpen, rows, walk, leaves, longest, finding, totals, spendCurve, costLayout } from './spans.js';
export * from './spans.js';

const url = (f) => new URL(f, import.meta.url).href;
const KIND = { model: 'Model', tool: 'Tool', retrieval: 'Retrieval', agent: 'Agent', step: 'Step' };
const secs = (ms) => (ms < 60000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.floor(ms / 60000)} m ${Math.round((ms % 60000) / 1000)} s`);
const money = (v) => (v === undefined ? 'n/a' : `$${v.toFixed(v !== 0 && v < 0.001 ? 5 : v < 10 ? 3 : 2)}`);
const count = (n) => n.toLocaleString('en-GB');

const CSS = `
:host{--ui:'AK Geist',system-ui,sans-serif;--mono:'AK Geist Mono',ui-monospace,monospace;--ink:#1b2224;--soft:#4f5e64;--stage:#bcc6c6;--paper:#f7f8f5;--line:#d9dedb;--model:#2d4a7c;--tool:#2e6b62;--retrieval:#7a6420;--agent:#5b4a6e;--step:#56636a;--bad:#a62d1f}
.stage{overflow-x:clip}
.sheet{padding:24px 30px 20px;--name:minmax(0,270px);--num:152px;--rh:38px;max-width:1240px;margin:0 auto;font-variant-numeric:tabular-nums}
header{display:flex;gap:14px 24px;align-items:flex-end;flex-wrap:wrap;justify-content:space-between;margin-bottom:16px}
h2{font-size:20px;font-weight:650;letter-spacing:-.01em;overflow-wrap:anywhere}
.totals{display:flex;gap:28px;font-size:22px;font-weight:550;letter-spacing:-.01em}
.totals small{display:block;font-size:12px;font-weight:500;color:var(--soft);letter-spacing:0}
.seg{display:flex;border:1px solid #c3cbc8;border-radius:8px;padding:2px;background:#e9ecea}
.seg button{padding:5px 14px;min-height:30px;border-radius:6px;font-weight:600;font-size:12.5px;color:var(--soft)}
.seg button[aria-pressed=true]{background:#fff;color:var(--ink);box-shadow:0 1px 3px rgba(20,30,30,.25)}
.note{background:#f6e4df;border-left:3px solid var(--bad);padding:9px 14px;border-radius:0 6px 6px 0;margin-bottom:14px;font-size:13.5px}
.chart{position:relative;margin-top:30px;--now:0%}
.grid{display:grid;grid-template-columns:var(--name) minmax(0,1fr) var(--num);align-items:center;column-gap:16px}
.ruler,.money{overflow:hidden;scrollbar-gutter:stable}
.ruler{height:40px;border-bottom:1px solid #aab5b2;font-size:11px;color:var(--soft);touch-action:none;cursor:ew-resize;overflow:visible}
.ticks{position:relative;height:100%}
.ticks span{position:absolute;bottom:9px;transform:translateX(-50%);white-space:nowrap}
.ticks i{position:absolute;bottom:0;height:6px;border-left:1px solid #8b9894}
.head{display:flex;justify-content:space-between;gap:8px;font-size:12px;font-weight:600;color:var(--soft)}
.head.num{justify-content:flex-end;gap:36px}
.scroll{max-height:var(--max,534px);overflow:auto;scrollbar-gutter:stable;position:relative;overscroll-behavior:contain}
.list{list-style:none;position:relative}
.row{position:absolute;left:0;right:0;height:var(--rh);border-bottom:1px solid var(--line);--c:var(--step)}
.row.on{background:#e8edf3}
.name{display:flex;gap:7px;align-items:center;min-width:0;padding-left:calc(var(--d) * 18px)}
.fold{width:18px;height:24px;flex:none;color:var(--soft);font-size:11px;text-align:center}
.fold.none{visibility:hidden}
.pick{display:flex;gap:8px;align-items:center;min-width:0;white-space:nowrap;font-weight:550;min-height:28px}
.pick span{overflow:hidden;text-overflow:ellipsis}
.pick i{width:9px;height:9px;border-radius:2px;flex:none;background:var(--c)}
.pick em{font-style:normal;font-size:11px;font-weight:450;color:var(--soft);flex:none}
.nums{display:grid;grid-template-columns:1fr 1fr;text-align:right;font:500 12.5px var(--mono)}
.track{position:relative;height:100%;cursor:ew-resize}
.bar{position:absolute;top:10px;height:18px;border-radius:3px;background:var(--c);box-shadow:inset 0 1px 0 rgba(255,255,255,.28),1px 2px 3px -1px rgba(20,30,40,.45);min-width:3px}
.bar.later{background:color-mix(in srgb,var(--c) 22%,#f7f8f5);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--c) 55%,#f7f8f5)}
.bar.fail{background:repeating-linear-gradient(45deg,#a62d1f 0 3px,#f1d5ce 3px 7px);box-shadow:inset 0 0 0 1px var(--bad)}
.bar.fail.later{opacity:.35}
.wait{position:absolute;top:18px;border-top:2px dotted var(--bad)}
.tag{position:absolute;top:11px;font-size:11px;font-weight:600;white-space:nowrap;line-height:16px;color:var(--bad);padding:0 6px}
.group .bar{top:16px;height:6px;border-radius:0;background:var(--ink);box-shadow:none;border-inline:2px solid var(--ink)}
.group .bar.later{background:#c5cccb;border-color:#8b9894}
.money{height:56px;border-bottom:1px solid #aab5b2}
.money .track{height:56px;cursor:default}
.money svg{display:block;width:100%;height:100%;overflow:hidden}
.money path{fill:none;stroke:var(--ink);stroke-width:2;vector-effect:non-scaling-stroke}
.money path.todo{stroke:#8a9793;stroke-width:1.5;stroke-dasharray:4 3}
.money .nums{display:block}
.cursor{position:absolute;top:2px;bottom:0;width:26px;margin-left:-13px;background:rgba(255,255,255,.14);border-inline:1px solid rgba(70,85,90,.35);box-shadow:2px 0 8px -2px rgba(20,30,30,.3),inset 1px 0 0 rgba(255,255,255,.9);z-index:3;pointer-events:none}
.cursor::after{content:"";position:absolute;left:11.5px;top:0;bottom:0;width:1.5px;background:#c03a22}
.knob{position:absolute;left:-12px;top:-30px;width:48px;height:48px;border-radius:50%;pointer-events:auto;cursor:grab;touch-action:none;z-index:2}
.knob img{width:100%;height:100%;display:block;pointer-events:none}
.when{position:absolute;left:36px;top:-20px;font-size:11.5px;font-weight:600;background:var(--ink);color:#fff;padding:2px 7px;border-radius:4px;white-space:nowrap}
.cursor.end .when{left:auto;right:36px}
.controls{display:flex;gap:6px;margin-top:16px;flex-wrap:wrap}
.now{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.2fr);gap:18px 32px;margin-top:14px;align-items:start}
.now h3{font-size:14px;margin-bottom:6px;overflow-wrap:anywhere}
dl{display:grid;grid-template-columns:auto minmax(0,1fr);gap:2px 14px;font-size:12.5px}
dt{color:var(--soft)}dd{overflow-wrap:anywhere}
pre{font:450 12px/1.6 var(--mono);white-space:pre-wrap;overflow-wrap:anywhere;background:#eceeec;padding:10px 12px;border-radius:6px;max-height:190px;overflow:auto}
.foot{display:flex;gap:10px 18px;flex-wrap:wrap;margin-top:14px;font-size:12px;color:var(--soft);justify-content:space-between}
.foot span span{display:inline-flex;align-items:center;gap:6px;margin-right:14px}
.foot i{width:10px;height:10px;border-radius:2px;background:var(--c)}
.only-narrow{display:none}
.empty{padding:40px 24px;text-align:center;color:var(--soft)}
.bycost .cursor,.bycost .controls,.bycost .money{display:none}
.bycost .ruler,.bycost .track{cursor:default}
@container (max-width:720px){
  .sheet{padding:16px 14px;--rh:60px}
  .totals{gap:22px;font-size:19px}
  .grid{grid-template-columns:minmax(0,1fr) auto;column-gap:8px}
  .ruler>.head{display:none}.ticks{grid-column:1/-1}
  .row{grid-template-areas:"n v" "t t";align-content:center;grid-template-rows:30px 26px}
  .name{grid-area:n;padding-left:calc(var(--d) * 12px)}.nums{grid-area:v;grid-template-columns:auto auto;gap:10px}.row .track{grid-area:t;height:26px}
  .row .track::after{content:"";position:absolute;left:var(--now);top:0;bottom:0;width:1.5px;background:#c03a22}
  .bycost .row .track::after{display:none}
  .bar{top:5px;height:14px}.wait{top:12px}.tag{display:none}.group .bar{top:9px}
  .money{height:auto;grid-template-areas:"n v" "t t";padding:6px 0 0}.money .head{grid-area:n}.money .nums{grid-area:v}.money .track{grid-area:t;height:40px}
  .cursor{width:16px;margin-left:-8px;bottom:auto;height:42px}.cursor::after{left:6.5px}.knob{left:-16px}.when{left:30px}.cursor.end .when{right:30px}
  .now{grid-template-columns:minmax(0,1fr)}
  .only-narrow{display:inline-flex}
}
`;

export function mount(element, options = {}) {
  font('AK Geist', url('./geist.woff2'), '100 900');
  font('AK Geist Mono', url('./geistmono.woff2'), '100 900');
  const ui = setup(element, 'run-timeline', CSS, options);

  let tree = [], total = { duration: 0 }, curve = [], costs = { at: new Map(), total: 0 }, open = new Set(), flat = [];
  let t = 0, mode = 'time', picked = null, brief = true, narrow = false, raf = 0, stamp = 0, playing = false, visible = true;

  const title = h('h2'), sub = h('p', { class: 'sample' }), sums = h('div', { class: 'totals' });
  const byTime = h('button', { 'aria-pressed': 'true', onclick: () => setMode('time') }, 'Width by time');
  const byCost = h('button', { 'aria-pressed': 'false', onclick: () => setMode('cost') }, 'by cost');
  const note = h('p', { class: 'note' });
  const ticks = h('div', { class: 'ticks' });
  const ruler = h('div', { class: 'ruler grid' }, h('div', { class: 'head' }, h('span', null, 'Step')), ticks, h('div', { class: 'head num' }, h('span', null, 'Time'), h('span', null, 'Cost')));
  const list = h('ol', { class: 'list', 'aria-label': 'Steps' });
  const scroll = h('div', { class: 'scroll', onscroll: () => renderRows() }, list);
  const done = h('svg:path'), todo = h('svg:path', { class: 'todo' });
  const curveBox = h('svg:svg', { preserveAspectRatio: 'none', 'aria-hidden': 'true' }, todo, done);
  const spent = h('div', { class: 'nums' });
  const moneyRow = h('div', { class: 'money grid' }, h('div', { class: 'head' }, 'Spent so far'), h('div', { class: 'track' }, curveBox), spent);
  const when = h('span', { class: 'when', 'aria-hidden': 'true' });
  const knob = h('button', { class: 'knob', role: 'slider', 'aria-label': 'Point in the run', 'aria-valuemin': 0, onkeydown: scrubKeys }, h('img', { src: url('./knob.webp'), alt: '' }));
  const cursor = h('div', { class: 'cursor' }, knob, when);
  const chart = h('div', { class: 'chart' }, ruler, scroll, moneyRow, cursor);
  const playButton = h('button', { class: 'btn solid', onclick: () => (playing ? pause() : play()) });
  const all = h('button', { class: 'btn only-narrow', onclick: () => { brief = !brief; scroll.scrollTop = 0; renderAll(); } });
  const controls = h('div', { class: 'controls' }, playButton,
    h('button', { class: 'btn', 'aria-label': 'Previous step', onclick: () => jump(-1) }, '←'), h('button', { class: 'btn', 'aria-label': 'Next step', onclick: () => jump(1) }, '→'),
    h('button', { class: 'btn quiet', onclick: () => { picked = null; renderDetail(); renderRows(); } }, 'Follow the replay'));
  const detail = h('div'), io = h('pre', { tabindex: 0, 'aria-label': 'Input and output' });
  const foot = h('div', { class: 'foot' }, h('span', null, ['model', 'tool', 'retrieval', 'agent', 'step'].map((k) => h('span', null, h('i', { style: `--c:var(--${k})` }), KIND[k]))), h('span', null, 'Pale bars have not happened yet at this point in the replay.'));
  const sheet = h('section', { class: 'sheet paper' }, h('header', null, h('div', null, sub, title), sums, h('div', { class: 'seg', role: 'group', 'aria-label': 'Bar width shows' }, byTime, byCost)), note, all, chart, controls, h('div', { class: 'now' }, detail, io), foot);
  const empty = h('p', { class: 'empty paper' }, 'No steps recorded yet.');
  ui.stage.append(sheet, empty);

  const scale = () => (mode === 'time' ? total.duration || 1 : costs.total || 1);
  const pc = (v) => `${(v / scale()) * 100}%`;

  function bar(n, from, to, cls = '') {
    const later = mode === 'time' && from >= t;
    return h('div', { class: `bar ${cls}${later ? ' later' : ''}`, style: `left:${pc(from)};width:${pc(to - from)}` });
  }
  function bars(n) {
    if (mode === 'cost') { const [a, b] = costs.at.get(n.id) ?? [0, 0]; return b > a ? [bar(n, a, b)] : []; }
    if (n.attempts.length > 1) {
      const out = [];
      n.attempts.forEach((a, i) => {
        out.push(bar(n, a.start, a.end, a.status === 'error' ? 'fail' : ''));
        const next = n.attempts[i + 1];
        if (next) out.push(h('div', { class: 'wait', style: `left:${pc(a.end)};width:${pc(next.start - a.end)}` }));
      });
      return out;
    }
    const cls = n.failed ? 'fail' : '';
    // A step the replay is inside is drawn pale for the whole, and solid up to now.
    return n.start < t && n.end > t ? [h('div', { class: `bar ${cls} later`, style: `left:${pc(n.start)};width:${pc(n.end - n.start)}` }), bar(n, n.start, t, cls)] : [bar(n, n.start, n.end, cls)];
  }

  function rowNode({ node: n, depth }, i, rh) {
    const isOpen = open.has(n.id), group = n.children.length > 0;
    const extra = n.many ? `× ${count(n.many)}` : n.attempts.length > 1 ? `${n.attempts.length} tries` : n.failed ? 'failed' : n.status === 'running' ? 'running' : group ? `${n.children.length} steps` : '';
    const failedTag = mode === 'time' && n.failed && !group ? h('span', { class: 'tag', style: `left:${pc(n.end)}` }, n.status === 'ok' ? `try ${n.attempts.length} worked` : 'failed') : null;
    return h('li', { class: `row grid${picked === n.id ? ' on' : ''}${group && !n.many ? ' group' : ''}`, 'data-id': n.id, style: `top:${i * rh}px;--c:var(--${n.kind});--d:${brief && narrow ? 0 : depth}`, 'aria-posinset': i + 1, 'aria-setsize': flat.length },
      h('div', { class: 'name' },
        h('button', { class: `fold${group && !(brief && narrow) ? '' : ' none'}`, tabindex: -1, 'aria-label': `${isOpen ? 'Close' : 'Open'} ${n.name}`, 'aria-expanded': group ? String(isOpen) : null, onclick: () => toggle(n.id) }, isOpen ? '▼' : '▶'),
        h('button', { class: 'pick', 'data-id': n.id, title: n.name, 'aria-expanded': group ? String(isOpen) : null, 'aria-current': picked === n.id ? 'true' : null, onclick: () => pick(n.id), onkeydown: rowKeys }, group && !n.many ? null : h('i'), h('span', null, n.name), extra ? h('em', null, extra) : null)),
      h('div', { class: 'track' }, bars(n), failedTag),
      h('div', { class: 'nums' }, h('span', null, secs(n.end - n.start)), h('span', null, money(n.cost))));
  }

  function renderRows() {
    const focused = ui.root.activeElement?.closest?.('.row')?.dataset.id, isFold = ui.root.activeElement?.classList.contains('fold');
    const rh = parseFloat(getComputedStyle(sheet).getPropertyValue('--rh')) || 38;
    list.style.height = `${flat.length * rh}px`;
    const first = Math.max(0, Math.floor(scroll.scrollTop / rh) - 4), last = Math.min(flat.length, first + Math.ceil((scroll.clientHeight || 540) / rh) + 10);
    list.replaceChildren(...flat.slice(first, last).map((r, k) => rowNode(r, first + k, rh)));
    if (focused) list.querySelector(`.row[data-id="${window.CSS.escape(focused)}"] .${isFold ? 'fold' : 'pick'}`)?.focus({ preventScroll: true });
  }
    function renderScale() {
    const max = scale(), room = narrow ? 4 : 8;
    const raw = max / room, pow = 10 ** Math.floor(Math.log10(raw || 1)), step = [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= raw) || 1;
    const marks = [];
    for (let v = 0; v <= max + step * 1e-6; v += step) {
      const label = mode === 'time' ? (step >= 60000 ? `${Math.round(v / 60000)} m` : step >= 1000 ? `${Math.round(v / 1000)} s` : `${(v / 1000).toFixed(step >= 100 ? 1 : 3)} s`) : `$${v.toFixed(Math.max(2, -Math.floor(Math.log10(step))))}`;
      if (v < max * 0.96 || v === 0) marks.push(h('span', { style: `left:${pc(v)}` }, label));
      for (let k = 0; k < 5 && v + (step * k) / 5 <= max; k++) marks.push(h('i', { style: `left:${pc(v + (step * k) / 5)}` }));
    }
    ticks.replaceChildren(...marks);
  }

  function renderCurve() {
    const end = total.duration || 1, top = total.cost || 1;
    let path = 'M0 52', soFar = 'M0 52', y = 52, spentNow = 0;
    for (const [at, sumTo] of curve) {
      const x = (at / end) * 1000, ny = 52 - (sumTo / top) * 46;
      path += `H${x}V${ny}`;
      if (at <= t) { soFar += `H${x}V${ny}`; y = ny; spentNow = sumTo; }
    }
    curveBox.setAttribute('viewBox', '0 0 1000 56');
    todo.setAttribute('d', `${path}H1000`);
    done.setAttribute('d', `${soFar}H${(t / end) * 1000}`);
    spent.replaceChildren(money(spentNow), ` of ${money(total.cost)}`);
  }

  /** The step the panel describes: the chosen one, else the latest begun of those running now. */
  function focusStep() {
    let chosen = null;
    if (picked !== null) walk(tree, (n) => { if (n.id === picked) chosen = n; });
    if (chosen) return chosen;
    const all = leaves(tree);
    // Width by cost has no replay, so the panel describes the call that cost most.
    if (mode === 'cost') return all.reduce((a, b) => ((b.cost ?? 0) > (a?.cost ?? 0) ? b : a), all[0]);
    const running = all.filter((n) => n.start <= t && t < n.end).sort((a, b) => b.start - a.start);
    return running[0] ?? all.filter((n) => n.end <= t).sort((a, b) => b.end - a.end)[0] ?? all[0];
  }

  function renderDetail() {
    const n = focusStep();
    if (!n) return;
    const state = mode === 'cost' ? (n.status === 'error' ? 'failed' : n.status === 'running' ? 'still running when recorded' : 'finished') : t < n.start ? 'not started' : t < n.end ? 'running' : n.status === 'error' ? 'failed' : n.status === 'running' ? 'still running when recorded' : 'finished';
    const waited = leaves(tree).filter((o) => o !== n && o.end <= n.start && o.end > n.start - Math.max(50, total.duration / 100)).sort((a, b) => b.end - a.end)[0];
    const errors = n.attempts.filter((a) => a.error).map((a) => a.error);
    const pairs = [['Kind', `${KIND[n.kind]}, ${state}`], ['Began', `at ${secs(n.start)}`], ['Time', mode === 'time' && t > n.start && t < n.end ? `${secs(t - n.start)} of ${secs(n.end - n.start)}` : secs(n.end - n.start)], ['Cost', money(n.cost)]];
    if (n.tokensIn !== undefined || n.tokensOut !== undefined) pairs.push(['Tokens', `${count(n.tokensIn ?? 0)} in · ${count(n.tokensOut ?? 0)} out`]);
    if (waited) pairs.push(['Began after', waited.name]);
    if (errors.length) pairs.push(['Error', errors.join('; ')]);
    detail.replaceChildren(h('h3', null, picked !== null ? n.name : mode === 'cost' ? `Cost most: ${n.name}` : `At ${secs(t)}: ${n.name}`), h('dl', null, pairs.flatMap(([k, v]) => [h('dt', null, k), h('dd', null, v)])));
    const last = n.attempts.at(-1) ?? n;
    const clip = (s) => (s.length > 4000 ? `${s.slice(0, 4000)}\n… ${count(s.length - 4000)} more characters` : s);
    const body = [last.input && `input\n${clip(last.input)}`, last.output && `output\n${clip(last.output)}`].filter(Boolean).join('\n\n');
    io.textContent = body; io.hidden = !body;
  }

  function place() {
    const share = total.duration ? t / total.duration : 0;
    chart.style.setProperty('--now', `${share * 100}%`);
    const track = ticks.getBoundingClientRect(), box = chart.getBoundingClientRect();
    cursor.style.left = `${track.left - box.left + track.width * share}px`;
    cursor.classList.toggle('end', share > 0.82);
    when.textContent = secs(t);
    knob.setAttribute('aria-valuemax', String(total.duration / 1000));
    knob.setAttribute('aria-valuenow', (t / 1000).toFixed(1));
    knob.setAttribute('aria-valuetext', `${secs(t)} of ${secs(total.duration)}, ${focusStep()?.name ?? ''}`);
    playButton.replaceChildren(playing ? 'Pause' : t >= total.duration ? 'Replay' : 'Play', h('kbd', null, 'space'));
  }

  function renderAll() {
    const short = narrow && brief;
    flat = short ? longest(tree, 3).map((node) => ({ node, depth: 0 })) : rows(tree, open);
    let n = 0;
    walk(tree, (x) => { if (!x.many) n++; });
    all.textContent = brief ? `Show all ${count(n)} steps` : 'Show only the longest three';
    all.style.marginBottom = '10px';
    all.hidden = n <= 3;
    renderScale(); renderRows(); renderCurve(); renderDetail(); place();
  }

  function seek(to, { quiet = false } = {}) {
    t = Math.max(0, Math.min(total.duration, to));
    renderRows(); renderCurve(); renderDetail(); place();
    if (!quiet) ui.emit('seek', { time: t });
  }
  function jump(dir) {
    pause();
    const stops = [...new Set([0, ...leaves(tree).flatMap((n) => [n.start, n.end])])].sort((a, b) => a - b);
    const next = dir > 0 ? stops.find((s) => s > t + 0.5) : stops.filter((s) => s < t - 0.5).at(-1);
    picked = null;
    seek(next ?? (dir > 0 ? total.duration : 0));
  }
  function frame(now) {
    raf = 0;
    if (!playing) return;
    const dt = Math.min(100, now - stamp); stamp = now;
    // The whole run replays in about ten seconds, or in its own time if it was shorter.
    seek(t + dt * Math.max(1, total.duration / 10000), { quiet: true });
    if (t >= total.duration) pause(); else if (!raf && visible) raf = requestAnimationFrame(frame);
  }
  let timer = 0;
  function play() {
    if (playing || mode !== 'time' || !total.duration) return;
    if (t >= total.duration) t = 0;
    playing = true; picked = null;
    if (reducedMotion()) return stepThrough();
    stamp = performance.now();
    raf = requestAnimationFrame(frame);
    place();
  }
  // With reduced motion the replay moves from one step boundary to the next instead of sliding.
  function stepThrough() {
    clearInterval(timer);
    timer = setInterval(() => {
      const stops = leaves(tree).flatMap((n) => [n.start, n.end]).sort((a, b) => a - b);
      seek(stops.find((s) => s > t + 0.5) ?? total.duration, { quiet: true });
      if (t >= total.duration) pause();
    }, 900);
    place();
  }
  function pause() {
    const was = playing;
    playing = false;
    clearInterval(timer); cancelAnimationFrame(raf); raf = 0;
    place();
    if (was) ui.emit('seek', { time: t });
  }

  function scrubKeys(e) {
    const small = total.duration / 200, big = total.duration / 20;
    const by = { ArrowRight: e.shiftKey ? big : small, ArrowUp: small, ArrowLeft: e.shiftKey ? -big : -small, ArrowDown: -small }[e.key];
    if (by !== undefined) { e.preventDefault(); pause(); picked = null; seek(t + by); }
    else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); pause(); picked = null; seek(e.key === 'Home' ? 0 : total.duration); }
    else if (e.key === 'PageUp' || e.key === 'PageDown') { e.preventDefault(); jump(e.key === 'PageDown' ? 1 : -1); }
    else if (e.key === ' ') { e.preventDefault(); if (!e.repeat) (playing ? pause : play)(); }
  }
  function rowKeys(e) {
    const id = e.currentTarget.dataset.id, i = flat.findIndex((r) => r.node.id === id), n = flat[i]?.node;
    const go = (k) => {
      const r = flat[Math.max(0, Math.min(flat.length - 1, k))];
      const rh = parseFloat(getComputedStyle(sheet).getPropertyValue('--rh'));
      const top = flat.indexOf(r) * rh;
      if (top < scroll.scrollTop || top + rh > scroll.scrollTop + scroll.clientHeight) { scroll.scrollTop = top - scroll.clientHeight / 2; renderRows(); }
      list.querySelector(`.row[data-id="${window.CSS.escape(r.node.id)}"] .pick`)?.focus({ preventScroll: true });
    };
    const to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: flat.length - 1 }[e.key];
    if (to !== undefined) { e.preventDefault(); go(to); }
    else if (e.key === 'ArrowRight' && n?.children.length && !open.has(id)) { e.preventDefault(); toggle(id); }
    else if (e.key === 'ArrowLeft' && open.has(id)) { e.preventDefault(); toggle(id); }
  }
  function toggle(id) { if (open.has(id)) open.delete(id); else open.add(id); renderAll(); }
  function pick(id) {
    picked = id;
    renderRows(); renderDetail();
    ui.emit('select', { id });
  }
  function setMode(next) {
    mode = next === 'cost' && costs.total ? 'cost' : 'time';
    if (mode === 'cost') pause();
    sheet.classList.toggle('bycost', mode === 'cost');
    byTime.setAttribute('aria-pressed', String(mode === 'time'));
    byCost.setAttribute('aria-pressed', String(mode === 'cost'));
    foot.lastChild.textContent = mode === 'time' ? 'Pale bars have not happened yet at this point in the replay.' : 'Calls laid end to end in the order they began. Width is what each one cost.';
    renderAll();
  }

  function drag(e) {
    if (mode !== 'time' || e.button > 0) return;
    const inTrack = e.target.closest?.('.ticks,.row .track,.knob,.ruler');
    if (!inTrack || (e.pointerType === 'touch' && !e.target.closest('.ruler,.knob'))) return;
    pause(); picked = null;
    const move = (ev) => { const r = ticks.getBoundingClientRect(); seek(((ev.clientX - r.left) / r.width) * total.duration); };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    move(e);
  }
  chart.addEventListener('pointerdown', drag);

  /** New or longer spans keep the reader's place and what they opened. */
  function update(data = {}) {
    const spans = toSpans(data.spans ?? data.trace ?? []);
    const atEnd = !tree.length || t >= total.duration;
    const before = new Set(); walk(tree, (n) => before.add(n.id));
    tree = buildTree(spans);
    total = totals(tree); curve = spendCurve(tree); costs = costLayout(tree);
    const fresh = startOpen(tree);
    if (!before.size) open = fresh; else for (const id of fresh) if (!before.has(id)) open.add(id);
    title.textContent = data.title ?? options.title ?? 'Run';
    sub.textContent = data.subtitle ?? options.subtitle ?? '';
    const cells = [['Took', secs(total.duration)]];
    if (total.cost !== undefined) cells.push(['Cost', money(total.cost)]);
    if (total.tokens !== undefined) cells.push(['Tokens', count(total.tokens)]);
    sums.replaceChildren(...cells.map(([k, v]) => h('div', null, h('small', null, k), v)));
    byCost.disabled = !costs.total;
    const f = finding(tree);
    note.hidden = !f;
    if (f) note.replaceChildren(h('b', null, `${f.node.name} failed and was tried again, which made this run about ${secs(f.saved)} longer`), ` (${Math.round((f.saved / total.duration) * 100)}%).`);
    sheet.hidden = !tree.length; empty.hidden = !!tree.length;
    const wanted = data.at ?? (atEnd ? total.duration : t);
    t = Math.max(0, Math.min(total.duration, wanted));
    renderAll();
  }

  const watch = new ResizeObserver(() => {
    const now = ui.stage.clientWidth <= 720;
    if (now !== narrow) { narrow = now; renderAll(); } else { renderRows(); place(); }
  });
  watch.observe(ui.stage);
  const seen = new IntersectionObserver((entries) => { visible = entries.at(-1).isIntersecting; if (visible && playing && !raf && !reducedMotion()) { stamp = performance.now(); raf = requestAnimationFrame(frame); } });
  seen.observe(ui.host);
  narrow = ui.stage.clientWidth <= 720;
  update(options);
  document.fonts?.ready.then(() => place());

  return {
    update, seek, play, pause, setMode,
    select: pick,
    destroy() { pause(); watch.disconnect(); seen.disconnect(); ui.remove(); },
  };
}
