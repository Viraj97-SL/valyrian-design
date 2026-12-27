/* Lampwick Line: the timetable, the carriage plan, fares and the arrival record.
   Every figure here is sample data. A classic script, so the page also works from a file. */
(function (root) {
  'use strict';

  const DEPART = 19 * 60 + 40; // 19:40
  const RUN = 11 * 60 + 55; // 11 h 55 min, arriving 07:35

  // at: minutes after departure. hour: which light the window shows.
  const STOPS = [
    { at: 0, name: 'Vennick Cross', hour: 'dusk', title: 'Lamps on', text: 'Board from 19:10. Your berth is made up and the kettle is on.' },
    { at: 135, name: 'Orle Valley', hour: 'dusk', title: 'Last call for supper', text: 'The pantry serves until 22:00. After that the corridor lights go low.' },
    { at: 280, name: 'Stannet Junction', hour: 'night', title: 'A long, quiet wait', text: 'The train stands for 25 minutes to change crews. Doors stay shut and nobody will wake you.' },
    { at: 425, name: 'Highmoor Summit', hour: 'night', title: 'The top of the line', text: 'The highest point of the route. On a clear night there is nothing but stars.' },
    { at: 590, name: 'Lennow Water', hour: 'dawn', title: 'First light', text: 'Tea comes to the door from 05:45, if you asked for it.' },
    { at: RUN, name: 'Port Ambry', hour: 'dawn', title: 'The sea, and breakfast', text: 'You may stay in your cabin until 08:05.' },
  ];

  const clock = (at) => {
    const m = (DEPART + Math.round(at)) % 1440;
    return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  };

  // At minute `at`, how much of each later picture lies over the one before it.
  // The window has dusk, night, dawn and morning. The cabin also dims to a reading light, then to moonlight.
  const ramp = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a)));
  const light = (at) => ({
    night: ramp(at, 150, 265),
    late: ramp(at, 140, 200), // after 22:00 only the reading light
    moon: ramp(at, 340, 420), // by 02:45 that is off too
    dawn: ramp(at, 500, 585),
    morning: ramp(at, 645, 712), // the sea and the sun
    rain: Math.min(ramp(at, 215, 265), 1 - ramp(at, 330, 385)),
  });

  const TYPES = {
    lower: { name: 'Lower berth', price: 68, sleeps: 1, note: 'Shared twin cabin. The window is beside your pillow.' },
    upper: { name: 'Upper berth', price: 56, sleeps: 1, note: 'Shared twin cabin. Up a ladder, and you see more sky.' },
    solo: { name: 'Solo cabin', price: 104, sleeps: 1, note: 'One bed and nobody else.' },
    double: { name: 'Double cabin', price: 176, sleeps: 2, note: 'A wide bed for two, with its own washbasin.' },
  };
  const WEEKEND = 14; // added on Friday and Saturday departures, per booking

  // Coach A's cabins face the water, coach B's face the hills.
  const COACHES = { A: { side: 'sea', faces: 'the water' }, B: { side: 'hills', faces: 'the hills' } };
  const LAYOUT = [
    { cabin: 1, kind: 'double' }, { cabin: 2, kind: 'twin' }, { cabin: 3, kind: 'twin' }, { cabin: 4, kind: 'twin' },
    { cabin: 5, kind: 'twin' }, { cabin: 6, kind: 'solo' }, { cabin: 7, kind: 'solo' },
  ];

  function berths(coach) {
    return LAYOUT.flatMap((c) => (c.kind === 'twin' ? ['upper', 'lower'] : [c.kind]).map((type) => ({
      id: coach + c.cabin + (c.kind === 'twin' ? type[0].toUpperCase() : ''), coach, cabin: c.cabin, type,
    })));
  }

  // The invented answer a booking system would give. Stable for a date and a berth.
  function taken(dateISO, id) {
    let h = 2166136261;
    for (const ch of dateISO + '|' + id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    return ((h >>> 0) % 100) < 34;
  }

  const day = (iso) => new Date(iso + 'T12:00:00Z').getUTCDay();
  const isWeekend = (iso) => day(iso) === 5 || day(iso) === 6;
  const fare = (type, iso) => TYPES[type].price + (isWeekend(iso) ? WEEKEND : 0);

  // Minutes late at Port Ambry on the last 60 nights, oldest first. Sample record.
  const LATE = [
    0, 3, 0, 6, 2, 0, 0, 9, 4, 0, 1, 0, 14, 5, 0, 2, 0, 7, 0, 0,
    38, 4, 0, 1, 8, 0, 3, 0, 0, 22, 6, 0, 2, 0, 5, 74, 0, 0, 3, 1,
    0, 10, 0, 4, 17, 0, 0, 2, 6, 0, 0, 51, 3, 0, 8, 0, 1, 0, 4, 0,
  ];
  const BANDS = [
    { from: 0, back: 0, label: 'Under 30 minutes late' },
    { from: 30, back: 25, label: '30 to 59 minutes late' },
    { from: 60, back: 50, label: '60 to 119 minutes late' },
    { from: 120, back: 100, label: '2 hours late or more' },
  ];
  const refund = (mins) => BANDS.filter((b) => mins >= b.from).pop().back;
  const record = (late = LATE) => ({
    nights: late.length,
    withinTen: late.filter((m) => m <= 10).length,
    refunded: late.filter((m) => refund(m) > 0).length,
    worst: Math.max(...late),
  });

  const STEP_FREE = 7; // the cabin that is level with the platform, in both coaches

  const api = { STEP_FREE, DEPART, RUN, STOPS, TYPES, WEEKEND, COACHES, LAYOUT, LATE, BANDS, clock, light, berths, taken, isWeekend, fare, refund, record };
  if (typeof module === 'object' && module && module.exports) module.exports = api;
  else root.Lampwick = api;
})(this);
