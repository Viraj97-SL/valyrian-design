// The festival's data and the rules of the planner. No DOM here, so it can be tested on its own.
(function (root) {
  "use strict";
  const STAGES = ["The Creek", "The Sluice", "Samphire Tent"];
  const DAYS = [{ name: "Saturday", date: "14 August", ymd: "20270814" }, { name: "Sunday", date: "15 August", ymd: "20270815" }];
  // name, day, stage, start, end, billing (1 is the top of the poster)
  const ACTS = [
    ["Tin Whelk", 0, 0, "15:00", "15:45", 3], ["Plover Arcade", 0, 0, "16:30", "17:15", 2], ["Spoonbill Motorway", 0, 0, "18:15", "19:15", 2], ["Half-Ebb Parade", 0, 0, "21:00", "22:15", 1],
    ["Cockle Static", 0, 1, "15:30", "16:15", 3], ["Gumboot Oracle", 0, 1, "17:10", "18:10", 3], ["Dyke Warden Disco", 0, 1, "18:45", "19:45", 2], ["Winkle Voltage", 0, 1, "20:30", "21:30", 2],
    ["Mrs Gannet’s Radio", 0, 2, "14:30", "15:15", 3], ["Sea Lavender Fax", 0, 2, "16:00", "16:45", 3], ["Kettle of Eels", 0, 2, "19:30", "20:30", 3], ["Curlew Modem", 0, 2, "21:45", "23:00", 2],
    ["Gutterwick Choir", 1, 0, "14:30", "15:15", 3], ["Borrow Pit Brass", 1, 0, "16:00", "17:00", 2], ["Ragworm Laundrette", 1, 0, "18:00", "19:00", 2], ["Mudflat Telegram", 1, 0, "20:45", "22:00", 1],
    ["Foghorn Lunch", 1, 1, "15:00", "15:45", 3], ["Neap Jumpers", 1, 1, "16:45", "17:45", 3], ["Glasswort Riot", 1, 1, "18:30", "19:30", 2], ["Pickled Satellite", 1, 1, "20:15", "21:15", 2],
    ["The Brine Pensioners", 1, 2, "14:00", "14:45", 3], ["Flotsam Dentist", 1, 2, "17:05", "17:55", 3], ["Sluice Aunties", 1, 2, "19:15", "20:00", 3], ["The Wet Signals", 1, 2, "21:30", "22:30", 2]
  ].map(([name, day, stage, start, end, billing], id) => ({ id, name, day, stage, start: mins(start), end: mins(end), billing }));

  // The one table of walking times, in minutes. The map, the signposts and the planner all use it.
  const WALK = [[0, 6, 4], [6, 0, 9], [4, 9, 0]];
  // The path between The Creek and Samphire Tent is bare sand and floods above this height.
  const FLOOD_AT = 4.2;
  // Sample tide tables: [minutes after midnight, metres]
  const TIDES = [
    [[180, 1.0], [555, 4.6], [927, 0.9], [1300, 4.8], [1675, 0.8]],
    [[235, 0.8], [602, 4.5], [972, 1.0], [1345, 4.7], [1720, 0.9]]
  ];

  function mins(t) { return Number(t.slice(0, 2)) * 60 + Number(t.slice(3)); }
  function clock(m) { m = ((m % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); }

  function tide(day, t) {
    const list = TIDES[day];
    for (let i = 1; i < list.length; i++) {
      const [t0, h0] = list[i - 1], [t1, h1] = list[i];
      if (t <= t1) { const f = Math.max(0, (t - t0) / (t1 - t0)); return h0 + (h1 - h0) * (1 - Math.cos(Math.PI * f)) / 2; }
    }
    return list[list.length - 1][1];
  }
  const flooded = (day, t) => tide(day, t) > FLOOD_AT;
  function floodWindow(day) {
    let from = null;
    for (let t = 720; t <= 1600; t++) {
      if (flooded(day, t)) { if (from === null) from = t; }
      else if (from !== null) return [from, t];
    }
    return null;
  }
  /** Minutes on foot between two stages for somebody leaving at time t. */
  function walk(day, from, to, t) {
    if (from === to) return 0;
    const lowPath = (from === 0 && to === 2) || (from === 2 && to === 0);
    if (lowPath && flooded(day, t)) return WALK[0][1] + WALK[1][2];
    return WALK[from][to];
  }

  const chosen = (picks, day) => ACTS.filter(a => a.day === day && picks.has(a.id)).sort((a, b) => a.start - b.start || a.id - b.id);

  /** Overlaps between any two picks, and gaps too short to walk between neighbours. */
  function problems(picks, day) {
    const mine = chosen(picks, day), out = [];
    mine.forEach((a, i) => {
      for (let j = i + 1; j < mine.length; j++) {
        const b = mine[j];
        if (b.start < a.end) { out.push({ type: "clash", a, b, minutes: Math.min(a.end, b.end) - b.start }); continue; }
        if (j === i + 1) { const need = walk(day, a.stage, b.stage, a.end), gap = b.start - a.end; if (need > gap) out.push({ type: "tight", a, b, need, gap }); }
        break;
      }
    });
    // an act can sit under a longer one, so look past the first non-overlap
    mine.forEach((a, i) => mine.slice(i + 1).forEach(b => {
      if (b.start < a.end && !out.some(p => p.a === a && p.b === b)) out.push({ type: "clash", a, b, minutes: Math.min(a.end, b.end) - b.start });
    }));
    return out.sort((x, y) => (x.type === y.type ? x.a.start - y.a.start : x.type === "clash" ? -1 : 1));
  }

  /** One change that removes the first problem: drop the smaller act, take another that fits. */
  function suggest(picks, day) {
    const p = problems(picks, day)[0];
    if (!p) return null;
    const drop = p.a.billing > p.b.billing ? p.a : p.b;
    const rest = new Set(picks); rest.delete(drop.id);
    const before = problems(rest, day).length;
    const overlap = a => Math.max(0, Math.min(a.end, drop.end) - Math.max(a.start, drop.start));
    const add = ACTS.filter(a => a.day === day && !picks.has(a.id) && problems(new Set(rest).add(a.id), day).length === before)
      .filter(a => overlap(a) > 0)
      .sort((a, b) => overlap(b) - overlap(a) || a.billing - b.billing || a.id - b.id)[0] || null;
    return { drop, add };
  }

  /** Picks that end at The Creek while the sand path is under water. */
  const boardwalkExits = (picks, day) => chosen(picks, day).filter(a => a.stage === 0 && flooded(day, a.end));

  const encode = picks => [...picks].reduce((n, id) => n + 2 ** id, 0).toString(36);
  function decode(code) {
    if (!/^[0-9a-z]{1,6}$/.test(code)) return null;
    const n = parseInt(code, 36);
    if (n >= 2 ** ACTS.length) return null;
    return new Set(ACTS.filter(a => Math.floor(n / 2 ** a.id) % 2).map(a => a.id));
  }

  /** A calendar file. Times are British Summer Time, written as UTC. */
  function ics(picks, stamp) {
    const utc = (ymd, m) => ymd + "T" + clock(m - 60).replace(":", "") + "00Z";
    const text = s => s.replace(/[\\;,]/g, "\\$&");
    const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Saltmarsh Noise sample//Planner//EN", "CALSCALE:GREGORIAN"];
    ACTS.filter(a => picks.has(a.id)).sort((a, b) => a.day - b.day || a.start - b.start).forEach(a => {
      lines.push("BEGIN:VEVENT", "UID:act-" + a.id + "@saltmarsh.example", "DTSTAMP:" + stamp,
        "DTSTART:" + utc(DAYS[a.day].ymd, a.start), "DTEND:" + utc(DAYS[a.day].ymd, a.end),
        "SUMMARY:" + text(a.name), "LOCATION:" + text(STAGES[a.stage] + ", Saltmarsh Noise (sample)"), "END:VEVENT");
    });
    lines.push("END:VCALENDAR");
    return lines.join("\r\n") + "\r\n";
  }

  root.Plan = { STAGES, DAYS, ACTS, WALK, FLOOD_AT, TIDES, mins, clock, tide, flooded, floodWindow, walk, chosen, problems, suggest, boardwalkExits, encode, decode, ics };
})(globalThis);
