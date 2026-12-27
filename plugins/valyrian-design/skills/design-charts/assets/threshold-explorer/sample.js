// Sample data from a seeded generator. It describes no real payments or model.
import { rng } from '../_ml-shared/stats.js';

export function generate(seed = 8) {
  const random = rng(seed);
  const gauss = () => Math.sqrt(-2 * Math.log(random() || 1e-12)) * Math.cos(2 * Math.PI * random());
  const squash = (z) => Math.round(1000 / (1 + Math.exp(-z))) / 1000;
  const labels = [], scores = [];
  for (let i = 0; i < 6000; i++) {
    const fraud = i % 33 === 5 ? 1 : 0;
    labels.push(fraud);
    scores.push(squash(fraud ? 0.9 + 1.55 * gauss() : -2.45 + 1.25 * gauss()));
  }
  return {
    kicker: 'Fraud model on held-out payments · sample data',
    words: { positive: 'fraud', negative: 'honest', item: 'payment', flagged: 'blocked', passed: 'let through' },
    currency: '£',
    costs: { fn: 120, fp: 6 },
    threshold: 0.5,
    labels,
    scores,
    note: 'Sample data from a seeded generator. A threshold picked on the same data it is judged on looks better than it will be: choose it on one set, report on another.',
  };
}
