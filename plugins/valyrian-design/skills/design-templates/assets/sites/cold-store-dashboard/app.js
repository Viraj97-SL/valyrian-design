import { ROOMS, NOW, N, DEFAULT_MARGIN, FAULT, AJAR, GAP, simulate, alarms, status, limitOf, lastReading, minutesOver, energy, flows, hourly, clock, when, dayName, minutesBeforeNow } from './sim.js';
import MODEL from './model.js';

const $ = s => document.querySelector(s);
const data = simulate(), hours = hourly(data);
const byId = Object.fromEntries(data.rooms.map(r => [r.id, r]));
const PART = { compressor: 'Compressors', fans: 'Fans', defrost: 'Defrost', lights: 'Lights' };
const atBack = m => NOW - m / 5;
const WINDOWS = { all: [0, NOW], night: [atBack(575), atBack(95)], morning: [atBack(95), NOW] };   // 22:00 to 06:00, then on
const params = new URLSearchParams(location.search);
const online = () => navigator.onLine && params.get('state') !== 'offline';
const store = (() => { try { return localStorage; } catch { return null; } })();
const saved = () => { try { return JSON.parse(store.getItem('hoarfrost')) || {}; } catch { return {}; } };

const state = { room: AJAR.room, t: NOW, pin: NOW, margin: DEFAULT_MARGIN, win: WINDOWS.all.slice(), sort: ['id', 1], acks: saved().acks || {}, theme: params.get('theme') || saved().theme || 'dark' };
const save = () => { try { store.setItem('hoarfrost', JSON.stringify({ acks: state.acks, theme: state.theme })); } catch { /* private mode */ } };

const f1 = v => v === null ? 'no reading' : `${v > 0 ? '+' : ''}${v.toFixed(1)}`.replace('-', '−');
const deg = v => v === null ? 'no reading' : `${f1(v)}°`;
const kwh = v => `${Math.round(v).toLocaleString('en-GB')} kWh`;
const dur = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`;
const STATE = { ok: 'Within limit', rising: 'Warming, close to its limit', breach: 'Over its limit', offline: 'No reading' };
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

/* ---------- the miniature: a photograph plus one light pass per room ---------- */
const plan = $('#plan'), stage = $('#stage');
let base, lights = {};
const image = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(src)); i.src = src; });

function toAlpha(img, w, h) {                        // brightness of a light pass becomes its alpha
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h), p = d.data;
  for (let i = 0; i < p.length; i += 4) { p[i + 3] = p[i]; p[i] = p[i + 1] = p[i + 2] = 255; }
  x.putImageData(d, 0, 0); return c;
}

const TINT = { ok: { rgb: [88, 150, 205], a: .55 }, rising: { rgb: [255, 166, 30], a: .9 }, breach: { rgb: [255, 42, 42], a: 1 }, offline: { rgb: [128, 134, 142], a: .5 } };
const tint = (room, i) => TINT[status(room, i, state.margin)];

const scratch = document.createElement('canvas');
function paint() {
  if (!base) return;
  const W = plan.width, H = plan.height, x = plan.getContext('2d', { alpha: true });
  x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.clearRect(0, 0, W, H); x.drawImage(base, 0, 0, W, H);
  for (const r of data.rooms) {
    const l = lights[r.id]; if (!l) continue;
    const [bx, by, bw, bh] = MODEL.lights[r.id], { rgb, a } = tint(r, state.t);
    scratch.width = l.width; scratch.height = l.height;
    const s = scratch.getContext('2d');
    s.drawImage(l, 0, 0); s.globalCompositeOperation = 'source-in'; s.fillStyle = `rgb(${rgb})`; s.fillRect(0, 0, l.width, l.height);
    const dim = r.id === state.room ? 1 : .8;
    for (const [op, k] of [['color', .55], ['soft-light', .9], ['screen', .34]]) {
      x.globalCompositeOperation = op; x.globalAlpha = k * a * dim; x.drawImage(scratch, bx * W, by * H, bw * W, bh * H);
    }
  }
  x.globalAlpha = 1; x.globalCompositeOperation = 'destination-in'; x.drawImage(base, 0, 0, W, H);
  // outline of the chosen room
  x.globalCompositeOperation = 'source-over';
  const pts = MODEL.rooms[state.room].floor;
  x.beginPath(); pts.forEach(([u, v], i) => x[i ? 'lineTo' : 'moveTo'](u * W, v * H)); x.closePath();
  x.lineWidth = W / 320; x.strokeStyle = state.theme === 'light' ? '#0E1116' : '#E8EDF2'; x.stroke();
}

async function loadModel() {
  stage.dataset.state = 'loading'; $('#stagemsg').textContent = 'Loading the model';
  const small = innerWidth <= 700 ? '-s' : '';
  try {
    if (params.get('state') === 'loading') return;
    if (params.get('state') === 'error') throw new Error('asked for');
    base = await image(`images/model${small}.webp`);
    plan.width = base.naturalWidth; plan.height = base.naturalHeight;
    stage.dataset.state = 'ready'; paint(); placeTags();
    await Promise.all(Object.keys(MODEL.lights).map(async k => {
      const [, , bw, bh] = MODEL.lights[k];
      lights[k] = toAlpha(await image(`images/light-${k}.webp`), Math.round(bw * plan.width / 2), Math.round(bh * plan.height / 2));
    }));
    paint();
  } catch {
    base = null; stage.dataset.state = 'error';
    $('#stagemsg').innerHTML = 'The model did not load. The readings below are unaffected. <button type="button" class="key" id="retry">Try again</button>';
    $('#retry').onclick = () => { params.delete('state'); loadModel(); };
  }
}

const tags = {};
for (const r of data.rooms) {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'tag';
  b.onclick = () => select(r.id); $('#tags').append(b); tags[r.id] = b;
}
function placeTags() {
  const box = $('#tags');
  box.style.left = `${plan.offsetLeft}px`; box.style.top = `${plan.offsetTop}px`; box.style.width = `${plan.offsetWidth}px`; box.style.height = `${plan.offsetHeight}px`;
  for (const r of data.rooms) { const [u, v] = MODEL.rooms[r.id].label; tags[r.id].style.left = `${u * 100}%`; tags[r.id].style.top = `${v * 100}%`; }
}
plan.addEventListener('click', e => {
  const b = plan.getBoundingClientRect(), u = (e.clientX - b.left) / b.width, v = (e.clientY - b.top) / b.height;
  for (const [k, r] of Object.entries(MODEL.rooms)) {
    let inside = false;
    r.floor.forEach(([x1, y1], i) => { const [x2, y2] = r.floor[(i + 3) % 4]; if ((y1 > v) !== (y2 > v) && u < (x2 - x1) * (v - y1) / (y2 - y1) + x1) inside = !inside; });
    if (inside) return select(k);
  }
});

/* ---------- words ---------- */
function events(upTo = NOW) {
  const list = alarms(data, state.margin, upTo).map(a => {
    const r = byId[a.room], m = (a.end - a.start) * 5 + 5;
    const cause = a.room === FAULT.room && minutesBeforeNow(a.start) <= FAULT.from && minutesBeforeNow(a.start) >= FAULT.to - 40 ? 'Compressor stopped'
      : a.room === AJAR.room && a.ongoing ? 'Door held open' : null;
    return { ...a, key: `${a.id}-${state.margin}`, title: `${r.name} ${a.ongoing ? 'is' : 'was'} over ${deg(a.limit)}`,
      body: `${when(a.start)}${a.ongoing ? ', still going' : ` to ${clock(a.end)}`}. ${dur(m)}, peak ${deg(a.peak)}.${cause ? ` ${cause}.` : ''}` };
  });
  return list;
}

function headline() {
  const t = state.t, live = t === NOW, over = data.rooms.filter(r => status(r, t, state.margin) === 'breach');
  const is = live ? 'is' : 'was';
  let s;
  if (!over.length) s = `every room ${is} within its limit`;
  else if (over.length === 1) {
    const r = over[0];
    s = `${r.name} ${is} ${(r.temp[t] - limitOf(r, state.margin)).toFixed(1)}° over its limit`;
    if (r.id === AJAR.room && live) s += `. Its door has been open since ${clock(atBack(AJAR.from))}`;
    if (r.id === FAULT.room && minutesBeforeNow(t) <= FAULT.from && minutesBeforeNow(t) >= FAULT.to) s += ` with its compressor stopped`;
  } else s = `${over.length} rooms ${live ? 'are' : 'were'} over their limits: ${over.map(r => r.name).join(' and ')}`;
  if (!live) s = `${dayName(t)} at ${clock(t)}, ${s}`;
  $('#finding').textContent = s[0].toUpperCase() + s.slice(1);
}

function roomPanel() {
  const r = byId[state.room], i = state.t, v = r.temp[i], s = status(r, i, state.margin);
  $('#h-room').textContent = r.name;
  const last = lastReading(r, i);
  $('#r-temp').textContent = v === null ? '--' : f1(v);
  const st = $('#r-state'); st.dataset.s = s;
  st.textContent = v === null ? `No reading since ${clock(atBack(GAP.from))}. Last was ${deg(last.value)}.` : STATE[s];
  const comp = r.id === FAULT.room && minutesBeforeNow(i) <= FAULT.from && minutesBeforeNow(i) >= FAULT.to ? 'Stopped, fault' : r.defrost[i] ? 'Defrosting' : r.running[i] ? 'Running' : 'Resting';
  $('#r-facts').innerHTML = `<dt>Set point</dt><dd>${deg(r.set)}</dd><dt>Limit</dt><dd>${deg(limitOf(r, state.margin))}</dd><dt>Door</dt><dd>${r.door[i] ? 'Open' : 'Shut'}</dd><dt>Compressor</dt><dd>${comp}</dd><dt>Over limit, 48 h</dt><dd>${dur(minutesOver(r, state.margin))}</dd><dt>Energy, 48 h</dt><dd>${kwh(energy(r))}</dd>`;
  $('#walkname').textContent = r.name;
  action(r);
}

function tagText() {
  for (const r of data.rooms) {
    const v = r.temp[state.t], s = status(r, state.t, state.margin), b = tags[r.id];
    b.innerHTML = `${r.name}<b>${v === null ? 'no data' : deg(v)}</b>`;
    b.dataset.s = s; b.setAttribute('aria-pressed', r.id === state.room);
    b.setAttribute('aria-label', `${r.name}, ${deg(v)}, ${STATE[s]}`);
  }
}

const opened = new Set();
let allEarlier = false;
const noteOf = key => state.acks[key]?.note ?? state.acks[`n:${key}`] ?? '';
const say = t => { $('#say').textContent = t; };

function key(label, fn, cls = '') {
  const b = document.createElement('button'); b.type = 'button'; b.className = `key ${cls}`; b.textContent = label; b.onclick = () => fn(b); return b;
}
function acknowledge(a, b) {
  if (b.getAttribute('aria-busy')) return;
  b.setAttribute('aria-busy', 'true'); b.textContent = 'Saving';
  setTimeout(() => { state.acks[a.key] = { at: clock(NOW), note: noteOf(a.key) }; save(); queue(); roomPanel(); say('Alarm acknowledged. Undo is beside it.'); }, 450);
}
function unacknowledge(a) {
  state.acks[`n:${a.key}`] = noteOf(a.key); delete state.acks[a.key]; save(); queue(); roomPanel(); say('Acknowledgement removed');
}
function controls(a, host) {
  const acts = document.createElement('div'); acts.className = 'acts';
  const ack = state.acks[a.key];
  if (ack) {
    acts.insertAdjacentHTML('beforeend', `<span class="done">Acknowledged ${ack.at}</span>`);
    acts.append(key('Undo', () => unacknowledge(a)));
  } else acts.append(key('Acknowledge', b => acknowledge(a, b), 'primary'));
  const note = noteOf(a.key);
  const noteBtn = key(note ? 'Edit note' : 'Add note', () => {
    const ta = document.createElement('textarea'); ta.setAttribute('aria-label', `Note for ${a.title}`); ta.value = noteOf(a.key);
    ta.oninput = () => { if (state.acks[a.key]) state.acks[a.key].note = ta.value; else state.acks[`n:${a.key}`] = ta.value; save(); };
    host.querySelector('.note')?.remove(); host.append(ta); ta.focus(); noteBtn.disabled = true;
  });
  acts.append(noteBtn, key('Show', () => { select(a.room); setTime(a.ongoing ? NOW : a.end); }));
  host.append(acts);
  if (note) { const p = document.createElement('p'); p.className = 'note'; p.textContent = `Note: ${note}`; host.append(p); }
}

function queue() {
  const list = events(), open = list.filter(a => a.ongoing), past = list.filter(a => !a.ongoing);
  const gapFrom = atBack(GAP.from), gapTo = atBack(GAP.to);
  past.push({ key: 'gap', room: GAP.room, start: gapFrom, end: gapTo, title: `${byId[GAP.room].name} sensor silent`, body: `${when(gapFrom)} to ${clock(gapTo)}. No reading for ${dur(GAP.from - GAP.to)}.` });
  past.sort((a, b) => b.start - a.start);

  $('#queue').replaceChildren(...(open.length ? open.map(a => {
    const li = document.createElement('li'); li.dataset.k = 'live';
    li.innerHTML = `<h3>${a.title}</h3><p>${a.body}</p>`; controls(a, li); return li;
  }) : [Object.assign(document.createElement('li'), { innerHTML: `<h3>Nothing open</h3><p>No room has been more than ${state.margin.toFixed(1)}° above its set point for the last 15 minutes.</p>` })]));

  const shown = allEarlier ? past : past.slice(0, 3);
  const items = shown.map(a => {
    const li = document.createElement('li'), d = document.createElement('details');
    d.open = opened.has(a.key); d.ontoggle = () => { d.open ? opened.add(a.key) : opened.delete(a.key); };
    d.innerHTML = `<summary><span>${byId[a.room].name}${a.key === 'gap' ? ' sensor' : ''}</span><span>${clock(a.start)}${state.acks[a.key] ? ' ✓' : ''}</span></summary><p>${a.key === 'gap' ? '' : `${a.title}. `}${a.body}</p>`;
    if (a.key === 'gap') d.append(key('Show', () => { select(a.room); setTime((a.start + a.end) / 2); }));
    else controls(a, d);
    li.append(d); return li;
  });
  if (past.length > 3) { const li = document.createElement('li'); li.append(key(allEarlier ? 'Show fewer' : `Show ${past.length - 3} more`, () => { allEarlier = !allEarlier; queue(); }, 'quiet')); items.push(li); }
  $('#history').replaceChildren(...items);
}

/* what to do about the chosen room, for someone standing in front of it */
function action(r) {
  const host = $('#r-action'), s = status(r, state.t, state.margin);
  const open = events().find(a => a.room === r.id && a.ongoing);
  let text;
  if (r.temp[state.t] === null) text = 'Check the sensor and read the room by hand.';
  else if (state.t !== NOW) text = `This is ${when(state.t).toLowerCase()}, not now.`;
  else if (open) text = (r.id === AJAR.room && r.door[NOW] ? 'Close the door' : 'Check the cooler') + (state.acks[open.key] ? '.' : ', then acknowledge.');
  else if (s === 'rising') text = 'Look again in ten minutes. Check the door.';
  else text = 'Nothing to do here.';
  host.innerHTML = `<p class="todo">${text}</p>`;
  if (open && state.t === NOW) controls(open, host);
}

function limitPanel() {
  $('#marginv').textContent = `+${state.margin.toFixed(1)}°`;
  const rows = data.rooms.map(r => [r, minutesOver(r, state.margin, ...state.win)]).filter(x => x[1]).sort((a, b) => b[1] - a[1]);
  $('#breaches').innerHTML = rows.length ? rows.map(([r, m]) => `<li><span>${r.name}</span><span>${dur(m)} over</span></li>`).join('') : '<li>No room goes over this limit.</li>';
  $('#ticks').innerHTML = events().map(a => `<i style="left:${a.start / NOW * 100}%;width:${(a.end - a.start) / NOW * 100}%" title="${a.title}"></i>`).join('');
}

/* ---------- the rooms table ---------- */
const COLS = [['id', 'Room', r => r.name], ['now', 'Now', r => r.temp[state.t]], ['set', 'Set', r => r.set], ['peak', 'Highest', r => Math.max(...r.temp.slice(state.win[0], state.win[1] + 1).filter(v => v !== null))], ['over', 'Over limit', r => minutesOver(r, state.margin, ...state.win)], ['kwh', 'Energy', r => energy(r, null, ...state.win)]];
function table() {
  const [by, dir] = state.sort, col = COLS.find(c => c[0] === by);
  const rows = [...data.rooms].sort((a, b) => { const x = by === 'id' ? a.id : col[2](a) ?? -99, y = by === 'id' ? b.id : col[2](b) ?? -99; return (x > y ? 1 : x < y ? -1 : 0) * dir; });
  const focused = document.activeElement?.closest('#rooms') && (document.activeElement.dataset.col || document.activeElement.dataset.room);
  $('#rooms').innerHTML = `<thead><tr>${COLS.map(c => `<th aria-sort="${c[0] === by ? (dir > 0 ? 'ascending' : 'descending') : 'none'}"><button type="button" data-col="${c[0]}">${c[1]}</button></th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr aria-selected="${r.id === state.room}" data-id="${r.id}"><td><button type="button" data-room="${r.id}">${r.name}</button></td><td>${deg(r.temp[state.t])}</td><td>${deg(r.set)}</td><td>${deg(COLS[3][2](r))}</td><td>${dur(COLS[4][2](r))}</td><td>${kwh(COLS[5][2](r))}</td></tr>`).join('')}</tbody>`;
  if (focused) $(`#rooms [data-col="${focused}"],#rooms [data-room="${focused}"]`)?.focus();
}
$('#rooms').addEventListener('click', e => {
  const c = e.target.closest('[data-col]')?.dataset.col;
  if (c) { state.sort = [c, state.sort[0] === c ? -state.sort[1] : (c === 'id' ? 1 : -1)]; return table(); }
  const id = e.target.closest('tr[data-id]')?.dataset.id; if (id) select(id);
});

/* ---------- state changes ---------- */
let charts = null;
function moment() {
  const live = state.t === NOW;
  document.body.classList.toggle('past', !live || !online());
  $('#nowtext').textContent = !online() ? `Last reading ${clock(NOW)}` : live ? `Live ${clock(NOW)}` : `Replaying ${when(state.t)}`;
  $('#time').value = state.t; $('#time').setAttribute('aria-valuetext', when(state.t)); $('#timeout').textContent = when(state.t);
  $('#golive').disabled = state.t === NOW;
  $('#plantcap').textContent = `Plant room. Frozen 2 lost its compressor from ${clock(atBack(FAULT.from))} to ${clock(atBack(FAULT.to))} and was back below its limit before ${clock(atBack(FAULT.to - 60))}.`;
  headline(); roomPanel(); tagText(); paint(); charts?.cursor();
}
const clamp = i => Math.max(0, Math.min(NOW, Math.round(i)));
const setTime = i => { state.t = state.pin = clamp(i); moment(); table(); };
let frame = 0;
function preview(i) {                                   // hover: look, without moving the pinned moment
  const t = i === null ? state.pin : clamp(i);
  if (t === state.t) return;
  state.t = t; cancelAnimationFrame(frame); frame = requestAnimationFrame(() => { moment(); table(); });
}
function select(id) { state.room = id; moment(); table(); charts?.update('room'); }
function setWindow(a, b, name) {
  state.win = [Math.round(a), Math.round(b)];
  document.querySelectorAll('[data-win]').forEach(n => n.setAttribute('aria-pressed', n.dataset.win === name));
  limitPanel(); table(); charts?.update('win');
}

$('#time').oninput = e => { stop(); setTime(+e.target.value); };
let timer = 0;
function stop() { clearInterval(timer); timer = 0; $('#play').textContent = 'Replay'; $('#play').setAttribute('aria-pressed', 'false'); }
$('#play').onclick = () => {
  if (timer) return stop();
  stop();
  if (state.t === NOW) setTime(0);
  $('#play').textContent = 'Pause'; $('#play').setAttribute('aria-pressed', 'true');
  timer = setInterval(() => { setTime(state.t + 3); if (state.t === NOW) stop(); }, 120);
};
$('#golive').onclick = () => { stop(); setTime(NOW); };
$('#margin').oninput = e => { state.margin = +e.target.value; limitPanel(); queue(); moment(); table(); charts?.update('margin'); };
document.querySelectorAll('[data-win]').forEach(b => b.onclick = () => setWindow(...WINDOWS[b.dataset.win], b.dataset.win));
const step = d => select(ROOMS[(ROOMS.findIndex(r => r.id === state.room) + d + ROOMS.length) % ROOMS.length].id);
$('#prev').onclick = () => step(-1); $('#next').onclick = () => step(1);

function theme() {
  document.documentElement.dataset.theme = state.theme;
  $('#theme').setAttribute('aria-checked', state.theme === 'light');
}
$('#theme').onclick = () => { state.theme = state.theme === 'light' ? 'dark' : 'light'; theme(); save(); paint(); charts?.retheme(); };

const net = () => { $('#offline').hidden = online(); moment(); };
addEventListener('online', net); addEventListener('offline', net);
let width = innerWidth;
addEventListener('resize', () => { placeTags(); paint(); if (innerWidth !== width) { width = innerWidth; charts?.resize(); } });

/* walking the rooms: a list, and a sideways swipe on the room card or the model */
$('#pick').onclick = () => {
  $('#sheetlist').replaceChildren(...data.rooms.map(r => {
    const li = document.createElement('li'), v = r.temp[NOW], s = status(r, NOW, state.margin);
    const b = key('', () => { select(r.id); $('#sheet').close(); });
    b.innerHTML = `<span>${r.name}</span><span data-s="${s}">${deg(v)}${s === 'breach' ? ' over' : s === 'rising' ? ' warming' : ''}</span>`;
    if (r.id === state.room) b.setAttribute('aria-current', 'true');
    li.append(b); return li;
  }));
  $('#sheet').showModal();
};
for (const el of [$('.room'), stage]) {
  let from = null;
  el.addEventListener('touchstart', e => { from = [e.touches[0].clientX, e.touches[0].clientY]; }, { passive: true });
  el.addEventListener('touchend', e => {
    if (!from) return;
    const dx = e.changedTouches[0].clientX - from[0], dy = e.changedTouches[0].clientY - from[1]; from = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.8) step(dx < 0 ? 1 : -1);
  });
}

/* states that can be asked for with ?state=, so each can be seen and tested */
if (params.get('state') === 'empty') { state.margin = 9; $('#margin').value = 9; }
if (params.get('state') === 'nodata') { state.room = GAP.room; state.t = state.pin = atBack((GAP.from + GAP.to) / 2); }
theme(); $('#offline').hidden = online(); limitPanel(); queue(); table(); moment(); loadModel();

async function loadCharts() {
  if (params.get('state') === 'loading') return;
  try {
    const { mount } = await import('./charts.js');
    charts = mount({ data, hours, byId, state, setTime, preview, select, setWindow, f1, deg, kwh, dur, css, PART });
  } catch (e) {
    console.warn(e);
    document.querySelectorAll('.chart').forEach(c => { c.innerHTML = '<p class="wait">This chart did not load. Try again, or read the rooms table. <button type="button" class="key">Try again</button></p>'; c.querySelector('button').onclick = () => location.reload(); });
  }
}
/* the chart library is large: fetch it when the charts are nearly in view */
const near = new IntersectionObserver((es) => { if (es.some(e => e.isIntersecting)) { near.disconnect(); loadCharts(); } }, { rootMargin: '300px' });
document.querySelectorAll('.chart').forEach(c => near.observe(c));
