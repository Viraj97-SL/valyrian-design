// One deterministic simulation of an invented cold store. Every number on the page comes from here.
// Sample data: none of it was measured anywhere.

export const STEP_MIN = 5;
export const N = 48 * 60 / STEP_MIN + 1;          // 48 hours, both ends included
export const NOW = N - 1;
export const END_MINUTE = 7 * 60 + 35;            // "now" is 07:35 local, sample time
export const DEFAULT_MARGIN = 3;                  // degrees above set point before a room is in breach
export const HOLD = 3;                            // samples above the limit before it counts (15 minutes)

export const ROOMS = [
  { id: 'A', name: 'Blast freezer', set: -30, leak: .0022, pull: .55, kw: 46, door: .9 },
  { id: 'B', name: 'Frozen 1', set: -22, leak: .0030, pull: .42, kw: 38, door: .7 },
  { id: 'C', name: 'Frozen 2', set: -22, leak: .0072, pull: .62, kw: 36, door: .7 },
  { id: 'D', name: 'Dairy', set: 3, leak: .0060, pull: .36, kw: 17, door: 1.1 },
  { id: 'E', name: 'Produce', set: 5, leak: .0060, pull: .34, kw: 15, door: 1.0 },
  { id: 'F', name: 'Fish', set: 1, leak: .0055, pull: .34, kw: 14, door: .8 },
  { id: 'G', name: 'Loading bay', set: 7, leak: .0130, pull: .42, kw: 12, door: 1.5 },
];

// Fixed incidents, in minutes before "now".
export const FAULT = { room: 'C', from: 325, to: 165 };      // Frozen 2 compressor stops 02:10, restarts 04:50
export const AJAR = { room: 'D', from: 40, to: 0 };          // Dairy door held open since 06:55, still open
export const GAP = { room: 'E', from: 1000, to: 950 };       // Produce sensor silent for 50 minutes

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const minutesBeforeNow = i => (NOW - i) * STEP_MIN;
export const clockMinute = i => (((END_MINUTE - minutesBeforeNow(i)) % 1440) + 1440) % 1440;
export const clock = i => {
  const m = clockMinute(i);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};
export const dayName = i => {
  const d = Math.floor((END_MINUTE - minutesBeforeNow(i)) / 1440);   // 0 today, -1 yesterday
  return d === 0 ? 'Today' : d === -1 ? 'Yesterday' : 'Two days ago';
};
export const when = i => `${dayName(i)} ${clock(i)}`;

const inWindow = (i, w) => { const m = minutesBeforeNow(i); return m <= w.from && m >= w.to; };
const round = (v, p = 2) => Math.round(v * 10 ** p) / 10 ** p;

export function outsideAt(i) {
  const h = clockMinute(i) / 60;
  const older = minutesBeforeNow(i) > 1440 ? 1.6 : 0;          // the first day was milder
  return round(6.2 + older + 4.4 * Math.cos((h - 14.5) / 24 * 2 * Math.PI), 1);
}

export function simulate(seed = 7) {
  const out = Array.from({ length: N }, (_, i) => outsideAt(i));
  const rooms = ROOMS.map((room, k) => {
    const rand = rng(seed * 101 + k * 7919);
    const temp = [], door = [], running = [], defrost = [];
    const parts = { compressor: [], fans: [], defrost: [], lights: [] };
    let t = room.set, on = true, open = 0;
    for (let i = 0; i < N; i++) {
      const hour = clockMinute(i) / 60;
      const busy = hour >= 6 && hour < 19 ? 1 : .12;
      if (open > 0) open--;
      else if (rand() < .055 * busy * room.door) open = 1 + Math.floor(rand() * 2);
      const ajar = room.id === AJAR.room && inWindow(i, AJAR);
      const isOpen = open > 0 || ajar;
      const failed = room.id === FAULT.room && inWindow(i, FAULT);
      const thaw = !failed && (clockMinute(i) + k * 55) % 480 < 20;
      const ambient = 11 + .45 * out[i];

      if (t > room.set + .5) on = true; else if (t < room.set - .5) on = false;
      const cooling = on && !failed && !thaw;

      t += room.leak * (ambient - t);
      if (isOpen) t += (ajar ? .11 : .019) * room.door * (ambient - t) * (.6 + .8 * rand());
      if (thaw) t += .12;
      if (cooling) t -= room.pull * Math.min(1, .35 + Math.max(0, t - room.set) * .5);
      t += (rand() - .5) * .14;

      // Power in kW. Compressors work harder when the air outside is warmer.
      const load = Math.min(1, .55 + Math.max(0, t - room.set) * .2);
      parts.compressor.push(cooling ? round(room.kw * load * (1 + .028 * (out[i] - 6))) : 0);
      parts.fans.push(round(room.kw * .08));
      parts.defrost.push(thaw ? round(room.kw * .5) : 0);
      parts.lights.push(isOpen || busy === 1 ? round(room.kw * .03 + .3) : .1);

      const silent = room.id === GAP.room && inWindow(i, GAP);
      temp.push(silent ? null : round(t, 1));
      door.push(isOpen ? 1 : 0);
      running.push(cooling ? 1 : 0);
      defrost.push(thaw ? 1 : 0);
    }
    const power = temp.map((_, i) => round(parts.compressor[i] + parts.fans[i] + parts.defrost[i] + parts.lights[i]));
    return { ...room, temp, door, running, defrost, parts, power };
  });
  return { rooms, out };
}

export const limitOf = (room, margin = DEFAULT_MARGIN) => room.set + margin;

export function lastReading(room, i) {
  for (let k = i; k >= 0; k--) if (room.temp[k] !== null) return { i: k, value: room.temp[k] };
  return null;
}

export function episodes(room, margin = DEFAULT_MARGIN, upTo = NOW) {
  const limit = limitOf(room, margin), found = [];
  let start = -1, peak = -Infinity, run = 0;
  const close = (end, ongoing) => {
    if (run >= HOLD) found.push({ id: `${room.id}-${start}`, room: room.id, start, end, ongoing, peak, limit });
    start = -1; peak = -Infinity; run = 0;
  };
  for (let i = 0; i <= upTo; i++) {
    const v = room.temp[i];
    if (v !== null && v > limit) {
      if (start < 0) start = i;
      run++; peak = Math.max(peak, v);
    } else if (start >= 0) close(i - 1, false);
  }
  if (start >= 0) close(upTo, true);
  return found;
}

export function alarms(data, margin = DEFAULT_MARGIN, upTo = NOW) {
  return data.rooms.flatMap(r => episodes(r, margin, upTo))
    .sort((a, b) => (b.ongoing - a.ongoing) || (b.start - a.start));
}

// 'offline' | 'breach' | 'rising' (over the limit, not yet for 15 minutes, or within 1 degree of it) | 'ok'
export function status(room, i, margin = DEFAULT_MARGIN) {
  const v = room.temp[i];
  if (v === null) return 'offline';
  const limit = limitOf(room, margin);
  if (v > limit) {
    let run = 0;
    for (let k = i; k >= 0 && room.temp[k] !== null && room.temp[k] > limit; k--) run++;
    return run >= HOLD ? 'breach' : 'rising';
  }
  return v > limit - 1 ? 'rising' : 'ok';
}

export function minutesOver(room, margin = DEFAULT_MARGIN, from = 0, to = NOW) {
  const limit = limitOf(room, margin);
  let n = 0;
  for (let i = from; i <= to; i++) if (room.temp[i] !== null && room.temp[i] > limit) n++;
  return n * STEP_MIN;
}

// Energy. Each sample stands for the 5 minutes that follow it, so the last one is not counted.
export function energy(room, part, from = 0, to = NOW) {
  const list = part ? room.parts[part] : room.power;
  let sum = 0;
  for (let i = from; i < to; i++) sum += list[i];
  return sum * STEP_MIN / 60;
}

export const PARTS = ['compressor', 'fans', 'defrost', 'lights'];

export function flows(data, from = 0, to = NOW) {
  const links = [];
  for (const part of PARTS) {
    let total = 0;
    for (const r of data.rooms) {
      const v = energy(r, part, from, to);
      total += v;
      if (v > 0) links.push({ source: part, target: r.id, value: v });
    }
    if (total > 0) links.unshift({ source: 'grid', target: part, value: total });
  }
  return links;
}

export function hourly(data) {
  const hours = [];
  for (let h = 0; h < 48; h++) {
    const from = h * 12, to = from + 12;
    const rooms = data.rooms.map(r => {
      const seen = r.temp.slice(from, to).filter(v => v !== null);
      return {
        mean: seen.length ? seen.reduce((a, b) => a + b, 0) / seen.length : null,
        kwh: energy(r, null, from, to),
        doors: r.door.slice(from, to).filter((d, i, a) => d && !a[i - 1]).length,
      };
    });
    hours.push({
      from, to,
      out: data.out.slice(from, to).reduce((a, b) => a + b, 0) / 12,
      kwh: rooms.reduce((a, r) => a + r.kwh, 0),
      rooms,
    });
  }
  return hours;
}
