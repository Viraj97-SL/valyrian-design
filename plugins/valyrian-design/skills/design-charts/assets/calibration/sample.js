// Sample data from a seeded generator. It describes no real model.
import { rng } from '../_ml-shared/stats.js';

export function generate(seed = 3) {
  const random = rng(seed);
  const probs = [], labels = [];
  for (let i = 0; i < 3000; i++) {
    const p = Math.round(Math.min(0.999, 1 - 0.9 * random() ** 2.1) * 1000) / 1000;
    // The higher the claimed confidence, the more it overstates how often it is right.
    const truth = Math.max(0, p - 0.3 * p ** 4);
    probs.push(p);
    labels.push(random() < truth ? 1 : 0);
  }
  return {
    kicker: 'Question answering, confidence against correctness · sample data',
    words: { item: 'answer', right: 'right' },
    probs,
    labels,
    note: 'Sample data from a seeded generator. Each answer carries the model’s own confidence and whether it was correct. Whiskers are 95% Wilson intervals.',
  };
}
