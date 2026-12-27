// Sample data from a seeded generator. It describes no real support desk.
import { rng } from '../_ml-shared/stats.js';

export function generate(seed = 6) {
  const random = rng(seed);
  const gauss = () => Math.sqrt(-2 * Math.log(random() || 1e-12)) * Math.cos(2 * Math.PI * random());
  const values = Array.from({ length: 1200 }, () => {
    // Most are answered by the assistant in minutes; the rest wait for a person, often overnight.
    const fast = random() < 0.68;
    const v = fast ? Math.exp(Math.log(4) + 0.55 * gauss()) : Math.exp(Math.log(540) + 0.5 * gauss());
    return Math.round(v * 10) / 10;
  });
  return {
    kicker: 'Time to first reply, support desk · sample data',
    item: 'reply',
    items: 'replies',
    unit: 'minutes',
    limit: 240,
    limitLabel: '4 hour promise',
    values,
    note: 'Sample data from a seeded generator. One pin is one reply. The scale is logarithmic: each step to the right is a multiple, not an addition.',
  };
}
