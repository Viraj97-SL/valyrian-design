// Sample data from a seeded generator. It describes no real traffic.
import { rng } from '../_ml-shared/stats.js';

export function generate(seed = 14) {
  const random = rng(seed);
  const gauss = () => Math.sqrt(-2 * Math.log(random() || 1e-12)) * Math.cos(2 * Math.PI * random());
  const sample = (n, shift) => Array.from({ length: n }, () => {
    const long = random() < shift;
    return Math.round(Math.max(3, long ? 260 + 60 * gauss() : Math.exp(Math.log(95) + 0.42 * gauss())));
  });
  // A mobile release in week 6 lets people paste whole emails into the box.
  const shifts = [0, 0, 0.01, 0, 0.01, 0.09, 0.19, 0.27, 0.33, 0.36];
  return {
    kicker: 'Length of user messages, week by week · sample data',
    what: 'message length',
    unit: 'tokens',
    reference: { label: 'Training set', values: sample(4000, 0) },
    periods: shifts.map((s, i) => ({ label: `Week ${i + 1}`, values: sample(1500, s) })),
    events: [{ period: 'Week 6', label: 'New mobile app' }],
    note: 'Sample data from a seeded generator. PSI compares each week with the training set in ten bins of equal training share. The colours change at 0.1 and 0.25: a convention, not a test.',
  };
}
