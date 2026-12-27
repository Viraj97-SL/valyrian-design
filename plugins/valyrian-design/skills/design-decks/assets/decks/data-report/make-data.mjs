// Sample data for the data report. Invented, seeded, so every run gives the same figures.
import { writeFileSync } from 'node:fs';
let seed = 42;
const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const FITTED = '2026-07-01';
const days = [], minutes = [];
for (let t = Date.UTC(2026, 0, 1); t < Date.UTC(2027, 0, 1); t += 864e5) {
  const d = new Date(t), date = d.toISOString().slice(0, 10), after = date >= FITTED;
  const busy = d.getUTCDay() === 0 ? 0.25 : d.getUTCDay() === 6 ? 0.6 : 1;
  const summer = d.getUTCMonth() >= 5 && d.getUTCMonth() <= 7 ? 1.15 : 1;
  const count = Math.round(busy * summer * (after ? 0.9 : 3.6) * (0.5 + rnd()));
  days.push([date, count, 0]);
  minutes.push(Math.round(busy * summer * (after ? 34 : 96) * (0.75 + rnd() * 0.5)));
}
// Where each pound of electricity ended up. A modelled split, so it is labelled as sample.
const flow = [
  ['Freezer rooms', [27400, 11800, 6400, 0]],
  ['Chill rooms', [15100, 8200, 1900, 0]],
  ['Blast freezer', [8300, 1900, 2400, 0]],
  ['Yard and office', [0, 0, 0, 11300]],
];
const uses = ['Keeping stock cold', 'Heat let in by doors', 'Defrost', 'Lights and charging'];
const links = flow.flatMap(([source, values]) => values.map((value, i) => ({ source, target: uses[i], value })).filter((l) => l.value));
const energy = { sample: true, source: 'Sample data, invented.', currency: '£', period: '2026', links };
const write = (name, value) => writeFileSync(new URL(`./charts/${name}.json`, import.meta.url), `${JSON.stringify(value)}\n`);
write('calendar', { sample: true, source: 'Sample data, invented.', unit: 'alarms', days });
write('minutes', { sample: true, source: 'Sample data, invented.', unit: 'minutes', start: '2026-01-01', values: minutes, events: [{ date: FITTED, label: 'Door closers fitted', after: true, main: true }] });
write('energy', energy);
const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const cut = days.findIndex((d) => d[0] === FITTED);
const sum = (a) => a.reduce((s, d) => s + d[1], 0);
console.log({
  alarms: sum(days), first: sum(days.slice(0, cut)), second: sum(days.slice(cut)),
  perDayBefore: sum(days.slice(0, cut)) / cut, perDayAfter: sum(days.slice(cut)) / (days.length - cut),
  minutesBefore: mean(minutes.slice(0, cut)), minutesAfter: mean(minutes.slice(cut)),
  cost: links.reduce((s, l) => s + l.value, 0),
  uses: uses.map((u) => [u, links.filter((l) => l.target === u).reduce((s, l) => s + l.value, 0)]),
});
