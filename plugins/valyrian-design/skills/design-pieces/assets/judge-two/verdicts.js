/**
 * The bookkeeping of a blind comparison, with no page: which side each answer is on, the verdicts, undo,
 * the running tally, how sure it is, and the export.
 */

/** 95% Wilson score interval for `wins` out of `n`. Sound for small n, where the usual plus-or-minus is not. */
export function wilson(wins, n, z = 1.959964) {
  if (!n) return [0, 1];
  const p = wins / n, k = z * z / n, mid = p + k / 2;
  const half = z * Math.sqrt(p * (1 - p) / n + k / (4 * n));
  return [Math.max(0, (mid - half) / (1 + k)), Math.min(1, (mid + half) / (1 + k))];
}

/** Below this many decided verdicts no lead is called, however lopsided: early runs of luck are common. */
export const FLOOR = 20;

/** How many decided verdicts it takes, if this share holds, for the interval to leave one half. null if never. */
export function needed(share) {
  const p = Math.max(share, 1 - share);
  for (let n = FLOOR; n <= 20000; n++) if (wilson(p * n, n)[0] > 0.5) return n;
  return null;
}

/** One line for each pair of models. Verdicts given after the names were seen are counted apart. */
export function tally(records) {
  const pairs = new Map();
  for (const r of records) {
    const [x, y] = [r.a, r.b].sort();
    const key = JSON.stringify([x, y]);
    let t = pairs.get(key);
    if (!t) pairs.set(key, t = { x, y, xWins: 0, yWins: 0, same: 0, poor: 0, afterReveal: 0 });
    if (r.afterReveal) t.afterReveal++;
    else if (r.winner === x) t.xWins++;
    else if (r.winner === y) t.yWins++;
    else t[r.verdict]++;
  }
  return [...pairs.values()].map(t => {
    const decided = t.xWins + t.yWins;
    const leader = t.yWins > t.xWins ? t.y : t.x;
    const share = decided ? Math.max(t.xWins, t.yWins) / decided : 0;
    const interval = wilson(Math.max(t.xWins, t.yWins), decided);
    return { ...t, decided, leader, share, interval, enough: decided >= FLOOR && interval[0] > 0.5, needed: decided && share > 0.5 ? needed(share) : null };
  });
}

/** One JSON object per line. The shape is described in piece.json under "data". */
export const toJSONL = records => records.map(r => JSON.stringify(r)).join('\n') + (records.length ? '\n' : '');

export const usable = items => (items ?? []).filter(i => i && i.id !== undefined && i.answers?.length === 2 && i.answers.every(a => a.model && typeof a.text === 'string'));

export function session({ items, random = Math.random, records = [], rater = '', now = () => new Date().toISOString() }) {
  const list = usable(items);
  // whatever was stored is only trusted as far as its shape goes
  const done = records.filter(r => r && r.item !== undefined && typeof r.a === 'string' && typeof r.b === 'string');
  const here = () => done.filter(r => list.some(i => i.id === r.item)).length;
  const revealed = new Set(done.map(r => r.item));   // names already seen
  let item = null, order = null;
  const load = next => {
    item = next ?? list.find(i => !done.some(r => r.item === i.id)) ?? null;
    order = item && (random() < 0.5 ? [0, 1] : [1, 0]);
  };
  load();
  return {
    get records() { return done.slice(); },
    get total() { return list.length; },
    /** How many of these items have a verdict. Older verdicts stay in `records` and in the export. */
    get judged() { return here(); },
    /** The item in hand: the answers in the order they are shown. */
    get current() { return item && { id: item.id, prompt: item.prompt, a: item.answers[order[0]], b: item.answers[order[1]], afterReveal: revealed.has(item.id) }; },
    get isJudged() { return !!item && done.some(r => r.item === item.id); },
    save(verdict, reasons = [], note = '') {
      if (!item || !['a', 'b', 'same', 'poor'].includes(verdict) || done.some(r => r.item === item.id)) return null;
      const now_ = this.current;
      const record = { item: item.id, at: now(), rater, verdict, winner: verdict === 'a' || verdict === 'b' ? now_[verdict].model : null,
        a: now_.a.model, b: now_.b.model, reasons: [...reasons], note: note.trim(), afterReveal: now_.afterReveal };
      done.push(record);
      revealed.add(item.id);
      return record;
    },
    next() { load(); return this.current; },
    /** Takes back the last verdict and returns to that item. It is marked as judged with the names known. */
    undo() {
      const record = done.pop();
      if (!record) return null;
      load(list.find(i => i.id === record.item));
      return record;
    },
  };
}
