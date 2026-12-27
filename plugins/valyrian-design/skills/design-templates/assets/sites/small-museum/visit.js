/* Skerrow Lamp House: opening days, timed tickets and the turning lens. Sample data throughout. */
(function (root) {
  'use strict';
  const OPEN_DAYS = [0, 3, 4, 5, 6];              // Sunday, Wednesday to Saturday
  const SLOTS = ['10:00', '11:30', '13:00', '14:30', '16:00'];
  const PRICES = { adult: 9, concession: 6, child: 0, companion: 0 };
  const CAPACITY = 20, MAX_PARTY = 8, DAYS_AHEAD = 28, FRAMES = 12;

  // Dates are plain 'YYYY-MM-DD' strings, worked in UTC so summer time cannot move them.
  const utc = iso => new Date(iso + 'T00:00:00Z');
  const addDays = (iso, n) => new Date(utc(iso).getTime() + n * 864e5).toISOString().slice(0, 10);
  const isOpen = iso => OPEN_DAYS.includes(utc(iso).getUTCDay());
  /** A time today that has already started cannot be booked. `now` is 'HH:MM'. */
  const past = (date, slot, today, now) => date < today || (date === today && !!now && slot <= now);
  const openDates = (from, now) => Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(from, i))
    .filter(d => isOpen(d) && !past(d, SLOTS[SLOTS.length - 1], from, now));

  /** Sample availability: the same date and time always gives the same number. */
  function left(date, slot) {
    let h = 2166136261;
    for (const c of date + slot) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
    return h % 7 === 0 ? 0 : 1 + (h % CAPACITY);
  }
  const people = party => Object.keys(PRICES).reduce((n, k) => n + (party[k] || 0), 0);
  const total = party => Object.keys(PRICES).reduce((n, k) => n + (party[k] || 0) * PRICES[k], 0);

  /** Returns the first thing that stops a booking, or an empty string. */
  function problem({ date, slot, party }, today, now) {
    if (!date) return 'Choose a day.';
    if (!openDates(today, now).includes(date)) return 'We are closed that day. Choose Wednesday to Sunday, within four weeks.';
    if (!SLOTS.includes(slot)) return 'Choose a time.';
    if (past(date, slot, today, now)) return 'That time has passed. Choose a later one.';
    const n = people(party);
    if (!n) return 'Add at least one visitor.';
    if (n > MAX_PARTY) return `Up to ${MAX_PARTY} people in one booking. For a group, write to us.`;
    if ((party.child || 0) && !(party.adult || party.concession)) return 'Under 16s come with an adult.';
    if ((party.companion || 0) > n - party.companion) return 'One companion ticket for each visitor who needs one.';
    const free = left(date, slot);
    if (free === 0) return 'That time is full. Choose another.';
    if (n > free) return `Only ${free} ${free === 1 ? 'place' : 'places'} left at that time.`;
    return '';
  }
  const frameAt = i => ((Math.round(i) % FRAMES) + FRAMES) % FRAMES;

  const api = { OPEN_DAYS, SLOTS, PRICES, CAPACITY, MAX_PARTY, FRAMES, addDays, isOpen, past, openDates, left, people, total, problem, frameAt };
  if (typeof module !== 'undefined') module.exports = api; else root.Visit = api;
})(typeof window !== 'undefined' ? window : globalThis);
