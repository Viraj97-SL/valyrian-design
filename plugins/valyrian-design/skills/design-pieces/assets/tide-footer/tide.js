/**
 * The height of the water between a given low and high. No page, no timers: `estimate(turns, now)`.
 *
 *   turns = [{ at: '2027-01-04T15:40Z', height: 1.1 }, { at: '2027-01-04T21:55Z', height: 4.4 }]
 *
 * Between two turns the height is taken to follow half a cosine: slow at the turns, fastest half way.
 * This is the usual rough method. Real water differs with wind, pressure and the shape of the coast,
 * so the result is an estimate and is always labelled as one. Outside the given turns there is no answer.
 */
export function estimate(turns, now = new Date()) {
  const list = (turns ?? []).map((t) => ({ at: new Date(t.at).getTime(), height: Number(t.height) }))
    .filter((t) => Number.isFinite(t.at) && Number.isFinite(t.height)).sort((a, b) => a.at - b.at);
  const time = new Date(now).getTime();
  for (let i = 0; i + 1 < list.length; i++) {
    const a = list[i], b = list[i + 1];
    if (time < a.at || time > b.at || a.at === b.at) continue;
    const part = (time - a.at) / (b.at - a.at);
    const height = a.height + (b.height - a.height) * (1 - Math.cos(Math.PI * part)) / 2;
    return { height, rising: b.height > a.height, from: { at: new Date(a.at), height: a.height }, to: { at: new Date(b.at), height: b.height } };
  }
  return null;
}
