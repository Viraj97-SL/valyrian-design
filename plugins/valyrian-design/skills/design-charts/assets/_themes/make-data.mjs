// Writes every data.json from a fixed seed. All of it is invented sample data.
//   node make-data.mjs
import { mkdirSync, writeFileSync } from 'node:fs';

export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const gauss = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());

export function latency(seed = 7) {
  const r = random(seed);
  const edges = Array.from({ length: 29 }, (_, i) => Number((50 * (20000 / 50) ** (i / 28)).toFixed(2)));
  const counts = Array.from({ length: 4 * 96 }, (_, c) => {
    const hour = (c % 96) / 4;
    const day = Math.max(0, Math.sin(((hour - 7) / 15) * Math.PI));
    const reindex = hour >= 2 && hour < 3;
    const n = Math.round(260 + 520 * day + 40 * gauss(r));
    const row = new Array(28).fill(0);
    for (let i = 0; i < n; i += 1) {
      let ms = Math.exp(Math.log(310 + 110 * day) + 0.46 * gauss(r));
      if (reindex && r() < 0.09) ms = Math.exp(Math.log(3600) + 0.28 * gauss(r));
      const bucket = Math.floor((Math.log(ms / 50) / Math.log(20000 / 50)) * 28);
      row[Math.min(27, Math.max(0, bucket))] += 1;
    }
    return row;
  });
  return { sample: true, source: 'Sample data, invented. Answer service, one region.', start: '2026-12-14T00:00:00Z', binMinutes: 15, edges, counts };
}

export function tokens() {
  const apps = { 'Support chat': [3420, 640, 400, 500], 'Search answers': [2500, 190, 290, 420], 'Report drafts': [1310, 210, 190, 610] };
  const kinds = ['Retrieved context', 'Chat history', 'System prompt', 'Answer text'];
  const links = [];
  for (const [app, row] of Object.entries(apps)) row.forEach((value, i) => links.push({ source: app, target: kinds[i], value }));
  const context = Object.values(apps).reduce((s, row) => s + row[0], 0);
  const total = links.reduce((s, l) => s + l.value, 0);
  const unused = Math.round(total * 0.62);
  links.push({ source: kinds[0], target: 'Never cited', value: unused }, { source: kinds[0], target: 'Cited in the answer', value: context - unused });
  return {
    sample: true, source: 'Sample data, invented. Model spend for one week.', currency: '$', period: 'One week',
    phrases: { 'Never cited': 'retrieved context that is never cited' }, links,
  };
}

export function orders(seed = 21) {
  const r = random(seed);
  const start = Date.UTC(2026, 2, 1);
  const values = Array.from({ length: 214 }, (_, i) => {
    const weekday = new Date(start + i * 864e5).getUTCDay();
    const week = [1.22, 0.86, 0.88, 0.92, 0.97, 1.1, 1.3][weekday];
    const moved = i >= 122 ? 1.36 + 0.05 * Math.min(1, (i - 122) / 40) : 1;
    return Math.round((96 + i * 0.05) * week * moved + 6 * gauss(r));
  });
  values[58] = null; // the till was offline
  return {
    sample: true, source: 'Sample data, invented. One bakery, online and counter orders.', unit: 'orders', start: '2026-03-01', values,
    events: [
      { date: '2026-04-05', label: 'Spring holiday' },
      { date: '2026-07-01', label: 'Menu moves to the first screen', after: 'the menu moved to the first screen', main: true },
    ],
  };
}

export function deploys(seed = 5) {
  const r = random(seed);
  const days = Array.from({ length: 365 }, (_, i) => {
    const date = new Date(Date.UTC(2026, 0, 1) + i * 864e5);
    const weekday = date.getUTCDay();
    const iso = date.toISOString().slice(0, 10);
    let count = weekday === 0 || weekday === 6 ? 0 : weekday === 5 ? 0 : Math.max(0, Math.round(2.4 + 1.6 * gauss(r)));
    if (iso >= '2026-12-19') count = 0; // change freeze
    let rolledBack = count > 0 && r() < 0.04 ? 1 : 0;
    if (['2026-03-13', '2026-07-24', '2026-10-30'].includes(iso)) [count, rolledBack] = [2, 1];
    return [iso, count, rolledBack];
  });
  return { sample: true, source: 'Sample data, invented. One team, production deploys.', unit: 'deploys', days };
}

export function bill() {
  const leaf = (name, value) => ({ name, value });
  return {
    sample: true, source: 'Sample data, invented. One month of cloud spend.', currency: '$', name: 'Cloud bill',
    children: [
      { name: 'Production', children: [leaf('Model serving', 9400), leaf('Databases', 4100), leaf('Storage', 2300), leaf('Network', 1500)] },
      { name: 'Staging', children: [{ ...leaf('Forgotten GPU cluster', 5600), note: 'a GPU cluster nobody has used since spring' }, leaf('Test services', 1400), leaf('Snapshots', 700)] },
      { name: 'Data', children: [leaf('Batch jobs', 2900), leaf('Warehouse', 2100), leaf('Logs', 900)] },
    ],
  };
}

export function usage() {
  return {
    sample: true, source: 'Sample data, invented. API requests in one month.', unit: 'requests',
    rows: [
      ['Harbour Freight Desk', 48_200_000], ['Quill Ledger', 1_190_000], ['Moorland Clinics', 940_000], ['Tandem Lessons', 610_000],
      ['Orchard Post', 480_000], ['Kiln Studio', 300_000], ['Ferry Timetables', 210_000], ['Allotment Club', 90_000],
    ].map(([name, value]) => ({ name, value })),
  };
}

export function birds() {
  return {
    sample: true, source: 'Sample data, invented. Test recordings, labelled by hand.', item: 'recordings',
    labels: ['Reed warbler', 'Sedge warbler', 'Blackcap', 'Robin', 'Wren'],
    // rows are what the bird was, columns are what the model said
    counts: [[118, 71, 9, 6, 5], [22, 176, 4, 3, 5], [3, 2, 231, 12, 2], [1, 2, 14, 262, 6], [2, 1, 3, 7, 197]],
  };
}

export function handoffs() {
  return {
    sample: true, source: 'Sample data, invented. One week of an agent pipeline.', unit: 'handoffs',
    agents: ['Triage', 'Research', 'Drafting', 'Review', 'Billing'],
    // from the row to the column
    counts: [[0, 420, 260, 30, 150], [40, 0, 510, 40, 10], [20, 90, 0, 1180, 5], [15, 30, 940, 0, 20], [60, 5, 25, 10, 0]],
  };
}

export function models(seed = 11) {
  const r = random(seed);
  const rows = Array.from({ length: 37 }, (_, i) => {
    const size = r();
    const latency = Math.round(250 + 2200 * size + 500 * r());
    const cost = Number((0.1 + 9 * size ** 2 + r()).toFixed(2));
    const accuracy = Number((62 + 30 * size ** 0.6 + 4 * gauss(r)).toFixed(1));
    const row = { name: `Model ${String(i + 1).padStart(2, '0')}`, latency, cost, accuracy: Math.min(96, accuracy) };
    // keep the field honest to the story: none of these meets all three limits
    if (row.latency <= 800 && row.cost <= 2 && row.accuracy >= 80) row.accuracy = 78.5;
    return row;
  });
  rows.splice(6, 0, { name: 'Wren small', latency: 420, cost: 0.6, accuracy: 82.4 });
  rows.splice(19, 0, { name: 'Heron mini', latency: 640, cost: 1.3, accuracy: 85.1 });
  rows.splice(31, 0, { name: 'Plover 2', latency: 760, cost: 1.8, accuracy: 87.9 });
  return {
    sample: true, source: 'Sample data, invented. Invented model names, one test set.',
    measures: [
      { key: 'latency', label: 'Latency, ms', limit: 800, better: 'low' },
      { key: 'cost', label: 'Cost, $ per 1k', limit: 2, better: 'low' },
      { key: 'accuracy', label: 'Accuracy, %', limit: 80, better: 'high' },
    ],
    rows,
  };
}

export function market(seed = 4) {
  const r = random(seed);
  const days = [];
  let close = 6200;
  for (let at = Date.UTC(2026, 2, 2); days.length < 110; at += 864e5) {
    const weekday = new Date(at).getUTCDay();
    if (weekday === 0 || weekday === 6) continue;
    const strike = days.length === 62;
    const open = Math.round(close * (strike ? 1.13 : 1 + 0.004 * gauss(r)));
    close = Math.round(open * (1 + 0.013 * gauss(r) + (strike ? 0.02 : 0)));
    const high = Math.round(Math.max(open, close) * (1 + Math.abs(0.006 * gauss(r))));
    const low = Math.round(Math.min(open, close) * (1 - Math.abs(0.006 * gauss(r))));
    const volume = Math.round((strike ? 41000 : 14000) * (1 + 0.25 * Math.abs(gauss(r))));
    days.push([new Date(at).toISOString().slice(0, 10), open, high, low, close, volume]);
  }
  return {
    sample: true, source: 'Sample data, invented. Not a real market or price.', name: 'Sample cocoa contract', currency: '$', unit: 'a tonne',
    events: [{ date: days[62][0], label: 'a port strike began' }], days,
  };
}

export function replies(seed = 9) {
  const r = random(seed);
  const values = Array.from({ length: 640 }, () => {
    const quick = r() < 0.64;
    return Number(Math.exp(Math.log(quick ? 4 : 540) + (quick ? 0.45 : 0.35) * gauss(r)).toFixed(1));
  });
  return { sample: true, source: 'Sample data, invented. One month of first replies from a support desk.', unit: 'minutes', item: 'replies', values };
}

for (const [folder, data] of [
  ['latency-heatmap', latency()], ['token-cost-sankey', tokens()], ['scrubbable-line', orders()],
  ['calendar-heatmap', deploys()], ['treemap-sunburst', bill()], ['broken-axis-bars', usage()], ['confusion-matrix', birds()],
  ['handoff-chord', handoffs()], ['model-picker', models()], ['candlestick-brush', market()], ['reply-beeswarm', replies()],
]) {
  mkdirSync(new URL(`../${folder}/`, import.meta.url), { recursive: true });
  writeFileSync(new URL(`../${folder}/data.json`, import.meta.url), `${JSON.stringify(data)}\n`);
}
