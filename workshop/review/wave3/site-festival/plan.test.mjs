// node --test workshop/review/wave3/site-festival/plan.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import "../../../../plugins/valyrian-design/skills/design-templates/assets/sites/music-festival/plan.js";

const P = globalThis.Plan;
const id = name => P.ACTS.find(a => a.name === name).id;
const set = (...names) => new Set(names.map(id));

test("no stage is double booked", () => {
  for (const a of P.ACTS) for (const b of P.ACTS)
    if (a !== b && a.day === b.day && a.stage === b.stage) assert.ok(a.end <= b.start || b.end <= a.start, a.name + " / " + b.name);
});
test("24 acts with distinct names, 4 per stage per day", () => {
  assert.equal(new Set(P.ACTS.map(a => a.name)).size, 24);
  for (const d of [0, 1]) for (const s of [0, 1, 2]) assert.equal(P.ACTS.filter(a => a.day === d && a.stage === s).length, 4);
});
test("walking table is symmetrical and obeys the triangle rule", () => {
  for (const a of [0, 1, 2]) for (const b of [0, 1, 2]) {
    assert.equal(P.WALK[a][b], P.WALK[b][a]);
    for (const c of [0, 1, 2]) assert.ok(P.WALK[a][c] <= P.WALK[a][b] + P.WALK[b][c]);
  }
});
test("tide passes through its table and floods around the evening high water only", () => {
  P.TIDES.forEach((list, d) => {
    list.forEach(([t, h]) => assert.ok(Math.abs(P.tide(d, t) - h) < 1e-9));
    const [from, to] = P.floodWindow(d), high = list[3][0];
    assert.ok(from < high && high < to);
    assert.ok(!P.flooded(d, from - 1) && P.flooded(d, from) && !P.flooded(d, to));
  });
});
test("the sand path takes the long way when flooded, other paths do not change", () => {
  assert.equal(P.walk(0, 0, 2, 900), 4);
  assert.equal(P.walk(0, 0, 2, 1300), 15);
  assert.equal(P.walk(0, 0, 1, 1300), 6);
  assert.equal(P.walk(0, 1, 1, 1300), 0);
});
test("clash and tight walk are both found", () => {
  const p = P.problems(set("Gumboot Oracle", "Spoonbill Motorway", "Dyke Warden Disco"), 0);
  assert.deepEqual(p.map(x => x.type), ["clash", "tight"]);
  assert.equal(p[0].minutes, 30);
  assert.deepEqual([p[1].need, p[1].gap], [6, 5]);
});
test("suggestion removes a problem for every pair of acts on either day", () => {
  for (const a of P.ACTS) for (const b of P.ACTS) {
    if (a.id >= b.id || a.day !== b.day) continue;
    const picks = new Set([a.id, b.id]), before = P.problems(picks, a.day).length, s = P.suggest(picks, a.day);
    if (!before) { assert.equal(s, null); continue; }
    picks.delete(s.drop.id); if (s.add) picks.add(s.add.id);
    assert.equal(P.problems(picks, a.day).length, 0, a.name + " / " + b.name);
  }
});
test("picking everything never throws and suggestions converge", () => {
  const picks = new Set(P.ACTS.map(a => a.id));
  for (let i = 0; i < 40; i++) {
    const s = P.suggest(picks, 0); if (!s) break;
    picks.delete(s.drop.id); if (s.add) picks.add(s.add.id);
  }
  assert.equal(P.problems(picks, 0).length, 0);
});
test("share codes round trip and bad codes are refused", () => {
  for (const picks of [new Set(), set("Tin Whelk"), new Set(P.ACTS.map(a => a.id))]) assert.deepEqual(P.decode(P.encode(picks)), picks);
  for (const bad of ["", "zzzzzz", "-1", "a b", "1234567"]) assert.equal(P.decode(bad), null);
});
test("calendar file: UTC times, CRLF, one event per pick", () => {
  const out = P.ics(set("Half-Ebb Parade", "Mudflat Telegram"), "20270101T000000Z");
  assert.equal(out.match(/BEGIN:VEVENT/g).length, 2);
  assert.match(out, /DTSTART:20270814T200000Z\r\nDTEND:20270814T211500Z/);
  assert.ok(out.endsWith("END:VCALENDAR\r\n"));
  assert.ok(!/[^\r]\n/.test(out));
  assert.match(out, /LOCATION:The Creek\\, Saltmarsh Noise \(sample\)/);
});
