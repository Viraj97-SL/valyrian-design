// Sample data from a seeded generator: a model server's response time and state. Not a real system.
import { rng } from '../_ml-shared/stats.js';

/** One reading a second. The same seed gives the same stream, so it can be replayed. */
export function stream(seed = 21, start = 14 * 3600) {
  const random = rng(seed);
  let i = 0, drift = 0;
  // `at` lets a live demo stamp a reading with the present, so a pause leaves a gap.
  return (at) => {
    drift = 0.9 * drift + (random() - 0.5) * 30;
    const k = i % 420;
    // Twice before it fails, the server slows and recovers; then it falls over and restarts.
    const slow = (k > 150 && k < 166) || (k > 212 && k < 232);
    const down = k > 262 && k < 290;
    const value = down ? null : Math.round(240 + drift + random() * 36 + (slow ? 330 : 0) + (k > 250 && k <= 262 ? (k - 250) * 55 : 0));
    const state = down ? 'down' : value > 500 ? 'slow' : 'ok';
    const t = at ?? start + i;
    i++;
    return { t, value, state };
  };
}

export function generate(seed = 21) {
  const next = stream(seed);
  return {
    kicker: 'Model server, 95th percentile reply time · sample data',
    name: 'Reply time',
    unit: 'ms',
    limit: 500,
    states: { ok: 'Serving', slow: 'Slow', down: 'No replies' },
    staleAfter: 5,
    points: Array.from({ length: 300 }, () => next()),
    note: 'Sample data from a seeded generator. One reading a second. A gap in the line means no reading, not zero.',
  };
}
