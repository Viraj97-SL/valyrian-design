/* Calm clinic: the visit, the appointment finder and sample free times. No page code here, so it can be tested.
   The finder only sorts by what the person says they want. It never judges symptoms. All prices are samples. */
(function (root) {
  // A first visit, in order. `on` names the thing on the tray; optional steps can be switched off.
  const STEPS = [
    { id: 'talk', on: null, title: 'We talk, with you sitting up', min: 10, price: 0, optional: false },
    { id: 'look', on: 'mirror', title: 'A look with the small mirror', min: 5, price: 18, optional: false },
    { id: 'check', on: 'probe', title: 'Each tooth is checked and noted', min: 5, price: 30, optional: false },
    { id: 'clean', on: 'clean', title: 'A clean and polish', min: 15, price: 44, optional: true },
    { id: 'plan', on: 'card', title: 'Your plan and its price, on a card', min: 5, price: 0, optional: false },
  ];
  const total = (skip = []) => STEPS.filter((s) => !(s.optional && skip.includes(s.id)))
    .reduce((t, s) => ({ min: t.min + s.min, price: t.price + s.price }), { min: 0, price: 0 });

  const REASONS = {
    checkup: 'A check-up',
    clean: 'A clean',
    hurts: 'Something hurts',
    broken: 'Something is broken or has come out',
    talk: 'To talk first, nothing else',
    child: 'A check-up for a child',
  };
  const APPOINTMENTS = {
    first: { name: 'First visit', min: 25, price: 48 },
    checkup: { name: 'Check-up', min: 20, price: 34 },
    clean: { name: 'Clean and polish', min: 30, price: 58 },
    hurts: { name: 'Visit for pain', min: 20, price: 45 },
    broken: { name: 'Visit for a break', min: 30, price: 45 },
    talk: { name: 'A talk, no treatment', min: 20, price: 0 },
    child: { name: 'Child check-up', min: 20, price: 18 },
  };
  // answers: { reason, been: 'new' | 'back', nervous: boolean, stepFree: boolean }
  function find(answers) {
    const { reason, been = 'new', nervous = false, stepFree = false } = answers || {};
    if (!Object.hasOwn(REASONS, reason)) return null;
    const id = reason === 'checkup' && been === 'new' ? 'first' : reason;
    const a = APPOINTMENTS[id];
    const notes = [];
    let min = a.min;
    if (nervous) { min += 15; notes.push('15 extra minutes to go slowly, at no extra cost.'); }
    if (stepFree) notes.push('The ground-floor room, with no steps from the street.');
    if (been === 'new') notes.push('Arrive 5 minutes early, or fill in your details at home.');
    if (reason === 'broken') notes.push('The price is for looking. Any repair is priced and agreed first.');
    if (reason === 'hurts') notes.push('If it cannot wait, phone us rather than booking here.');
    return { id, name: a.name, min, price: a.price, urgentFirst: reason === 'hurts' || reason === 'broken', notes };
  }

  // Sample diary. The same date always gives the same times. Monday to Friday, and Saturday mornings.
  const pad = (n) => String(n).padStart(2, '0');
  function slots(from, minutes, days = 4) {
    const out = [];
    const d = new Date(Date.UTC(from.getFullYear(), from.getMonth(), from.getDate()));
    while (out.length < days) {
      d.setUTCDate(d.getUTCDate() + 1);
      const wd = d.getUTCDay();
      if (wd === 0) continue;
      const open = wd === 6 ? 9 * 60 : 8 * 60 + 30, close = wd === 6 ? 13 * 60 : 18 * 60;
      const seed = d.getUTCDate() * 7 + d.getUTCMonth() * 13;
      const times = [];
      for (let t = open + (seed % 4) * 30; t + minutes <= close && times.length < 3; t += 90 + (seed % 3) * 30) times.push(`${pad(Math.floor(t / 60))}:${pad(t % 60)}`);
      out.push({ date: d.toISOString().slice(0, 10), times: seed % 9 === 0 ? [] : times });
    }
    return out;
  }

  // The price card: tick what you want. One kind of check-up at a time; a clean done with a check-up is shorter.
  const CHECKUPS = ['first', 'checkup', 'child'];
  const CLEAN_ADDED = { min: 15, price: 44 };
  const tick = (ids, id, on) => {
    const next = ids.filter((x) => x !== id && !(on && CHECKUPS.includes(id) && CHECKUPS.includes(x)));
    return on ? [...next, id] : next;
  };
  function quote(ids) {
    const chosen = Object.keys(APPOINTMENTS).filter((id) => ids.includes(id));
    const withCheckup = chosen.some((id) => CHECKUPS.includes(id));
    const lines = chosen.map((id) => ({ id, ...APPOINTMENTS[id], ...(id === 'clean' && withCheckup ? CLEAN_ADDED : {}) }));
    return { lines, min: lines.reduce((t, l) => t + l.min, 0), price: lines.reduce((t, l) => t + l.price, 0) };
  }

  root.Clinic = { STEPS, total, REASONS, APPOINTMENTS, CHECKUPS, find, slots, tick, quote };
})(typeof window === 'undefined' ? globalThis : window);
