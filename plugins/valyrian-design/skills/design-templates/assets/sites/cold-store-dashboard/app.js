import { ROOMS, NOW, N, DEFAULT_MARGIN, FAULT, AJAR, GAP, simulate, alarms, status, limitOf, lastReading, minutesOver, energy, flows, hourly, clock, when, dayName, minutesBeforeNow } from './sim.js';
import MODEL from './model.js';

const $ = s => document.querySelector(s);
const data = simulate(), hours = hourly(data);
const byId = Object.fromEntries(data.rooms.map(r => [r.id, r]));
const PART = { compressor: 'Compressors', fans: 'Fans', defrost: 'Defrost', lights: 'Lights' };
const atBack = m => NOW - m / 5;
const WINDOWS = { all: [0, NOW], night: [atBack(575), atBack(95)], morning: [atBack(95), NOW] };   // 22:00 to 06:00, then on
const params = new URLSearchParams(location.search);
const store = (() => { try { return localStorage; } catch { return null; } })();
const saved = () => { try { return JSON.parse(store.getItem('hoarfrost')) || {}; } catch { return {}; } };

const state = { room: AJAR.room, t: NOW, margin: DEFAULT_MARGIN, win: WINDOWS.all.slice(), sort: ['id', 1], acks: saved().acks || {}, theme: params.get('theme') || saved().theme || 'dark' };
const save = () => { try { store.setItem('hoarfrost', JSON.stringify({ acks: state.acks, theme: state.theme })); } catch { /* private mode */ } };

const f1 = v => v === null ? 'no reading' : `${v > 0 ? '+' : ''}${v.toFixed(1)}`.replace('-', '−');
const deg = v => v === null ? 'no reading' : `${f1(v)}°`;
const kwh = v => `${Math.round(v).toLocaleString('en-GB')} kWh`;
const dur = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`;
const STATE = { ok: 'Within limit', rising: 'Close to its limit', breach: 'Over its limit', offline: 'No reading' };
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

/* ---------- the miniature: a photograph plus one light pass per room ---------- */
const plan = $('#plan'), close = $('#close'), stage = $('#stage');
let base, lights = {};
const image = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(src)); i.src = src; });

function toAlpha(img, w, h) {                        // brightness of a light pass becomes its alpha
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h), p = d.data;
  for (let i = 0; i < p.length; i += 4) { p[i + 3] = p[i]; p[i] = p[i + 1] = p[i + 2] = 255; }
  x.putImageData(d, 0, 0); return c;
}

const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
const COLD = [40, 165, 255], WARM = [255, 190, 170], HOT = [255, 45, 45];
function tint(room, i) {
  const v = room.temp[i];
  if (v === null) return { rgb: [120, 130, 140], a: .25 };
  const f = (v - room.set) / state.margin;
  if (f > 1) return { rgb: HOT, a: 1 };
  if (f > .5) return { rgb: mix(COLD, WARM, (f - .5) * 2), a: .7 };
  return { rgb: COLD, a: .62 };
}

const scratch = document.createElement('canvas');
function paint() {
  if (!base) return;
  const W = plan.width, H = plan.height, x = plan.getContext('2d');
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
  x.lineWidth = W / 420; x.strokeStyle = '#E8EDF2'; x.stroke();
  paintClose();
}

function paintClose() {
  if (!close.offsetParent) return;
  const r = MODEL.rooms[state.room], pts = [...r.floor, ...r.top];
  const us = pts.map(p => p[0] * plan.width), vs = pts.map(p => p[1] * plan.height);
  let w = (Math.max(...us) - Math.min(...us)) * 1.08, h = w * .75;
  const tall = (Math.max(...vs) - Math.min(...vs)) * 1.04;
  if (tall > h) { h = tall; w = h / .75; }
  const cx = (Math.max(...us) + Math.min(...us)) / 2, cy = (Math.max(...vs) + Math.min(...vs)) / 2;
  close.width = 780; close.height = 585;
  const x = close.getContext('2d'); x.drawImage(plan, cx - w / 2, cy - h / 2, w, h, 0, 0, 780, 585);
}

async function loadModel() {
  stage.dataset.state = 'loading'; $('#stagemsg').textContent = 'Loading the model';
  const small = Math.min(innerWidth, 1800) * devicePixelRatio < 1000 ? '-s' : '';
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
  $('#walkname').textContent = `${r.name} ${v === null ? '' : deg(v)}`;
  close.setAttribute('aria-label', `Close view of ${r.name}, ${deg(v)}, ${STATE[s]}`);
}

function tagText() {
  for (const r of data.rooms) {
    const v = r.temp[state.t], s = status(r, state.t, state.margin), b = tags[r.id];
    b.innerHTML = `${r.name}<b>${v === null ? 'no data' : deg(v)}</b>`;
    b.dataset.s = s; b.setAttribute('aria-pressed', r.id === state.room);
    b.setAttribute('aria-label', `${r.name}, ${deg(v)}, ${STATE[s]}`);
  }
}

function queue() {
  const ol = $('#queue'), list = events();
  if (!list.length) { ol.innerHTML = `<li><h3>No alarms at this limit</h3><p>No room stayed more than ${state.margin.toFixed(1)}° above its set point for 15 minutes in the last 48 hours.</p></li>`; return; }
  ol.replaceChildren(...list.map(a => {
    const li = document.createElement('li'), ack = state.acks[a.key];
    li.dataset.k = a.ongoing ? 'live' : 'past';
    li.innerHTML = `<h3>${a.title}</h3><p>${a.body}</p><div class="acts"></div>`;
    const acts = li.querySelector('.acts');
    const key = (label, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'key'; b.textContent = label; b.onclick = () => fn(b); acts.append(b); return b; };
    if (ack) {
      acts.insertAdjacentHTML('beforeend', `<span class="done">Acknowledged ${ack.at}</span>`);
      key('Undo', () => { delete state.acks[a.key]; save(); queue(); $('#say').textContent = 'Acknowledgement removed'; });
    } else key('Acknowledge', b => {
      b.setAttribute('aria-busy', 'true'); b.textContent = 'Saving';
      setTimeout(() => { state.acks[a.key] = { at: clock(NOW), note: li.querySelector('textarea')?.value || '' }; save(); queue(); $('#say').textContent = 'Alarm acknowledged'; }, 450);
    });
    key('Show', () => { select(a.room); setTime(a.ongoing ? NOW : a.end); });
    const noteBtn = key(ack?.note ? 'Edit note' : 'Add note', () => {
      if (li.querySelector('textarea')) return;
      const ta = document.createElement('textarea'); ta.setAttribute('aria-label', `Note for ${a.title}`); ta.value = state.acks[a.key]?.note || state.acks[`n:${a.key}`] || '';
      ta.oninput = () => { if (state.acks[a.key]) state.acks[a.key].note = ta.value; else state.acks[`n:${a.key}`] = ta.value; save(); };
      li.append(ta); ta.focus(); noteBtn.disabled = true;
    });
    const note = ack?.note || state.acks[`n:${a.key}`];
    if (note) { const p = document.createElement('p'); p.textContent = `Note: ${note}`; li.append(p); }
    return li;
  }));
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
  document.body.classList.toggle('past', state.t !== NOW);
  $('#nowtext').textContent = state.t === NOW ? `Live ${clock(NOW)}` : `Replaying ${when(state.t)}`;
  $('#time').value = state.t; $('#time').setAttribute('aria-valuetext', when(state.t)); $('#timeout').textContent = when(state.t);
  $('#golive').disabled = state.t === NOW;
  $('#plantcap').textContent = `Plant room. Frozen 2 lost its compressor from ${clock(atBack(FAULT.from))} to ${clock(atBack(FAULT.to))} and was back below its limit before ${clock(atBack(FAULT.to - 60))}.`;
  headline(); roomPanel(); tagText(); paint(); charts?.cursor();
}
const setTime = i => { state.t = Math.max(0, Math.min(NOW, Math.round(i))); moment(); table(); };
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
$('#theme').onclick = () => { state.theme = state.theme === 'light' ? 'dark' : 'light'; theme(); save(); charts?.retheme(); };

const net = () => { $('#offline').hidden = navigator.onLine && params.get('state') !== 'offline'; };
addEventListener('online', net); addEventListener('offline', net);
addEventListener('resize', () => { placeTags(); paint(); charts?.resize(); });

theme(); net(); limitPanel(); queue(); table(); moment(); loadModel();

async function loadCharts() {
  try {
    const { mount } = await import('./charts.js');
    charts = mount({ data, hours, byId, state, setTime, select, setWindow, f1, deg, kwh, css, PART });
  } catch (e) {
    console.warn(e);
    document.querySelectorAll('.chart').forEach(c => { c.innerHTML = '<p>This chart did not load. The table below has the same figures. <button type="button" class="key">Try again</button></p>'; c.querySelector('button').onclick = () => location.reload(); });
  }
}
loadCharts();
