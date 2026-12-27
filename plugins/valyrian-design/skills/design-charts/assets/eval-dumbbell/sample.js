// Sample data from a seeded generator. It describes no real model or evaluation.
import { rng } from '../_ml-shared/stats.js';

// name, items, old accuracy, chance an old miss is fixed, chance an old pass is broken
const TASKS = [
  ['Date parsing', 320, 0.91, 0.28, 0.21],
  ['Unit conversion', 280, 0.88, 0.25, 0.12],
  ['Refund policy', 240, 0.79, 0.22, 0.09],
  ['Table lookup', 260, 0.83, 0.40, 0.07],
  ['Summaries', 300, 0.72, 0.42, 0.06],
  ['Intent routing', 400, 0.86, 0.50, 0.03],
  ['SQL drafting', 220, 0.58, 0.40, 0.08],
  ['Entity extraction', 350, 0.81, 0.45, 0.04],
  ['Tone rewrite', 180, 0.90, 0.35, 0.04],
  ['Code comments', 200, 0.76, 0.20, 0.06],
  ['Translation check', 260, 0.84, 0.22, 0.04],
  ['Legal clauses', 14, 0.64, 0.45, 0.10],
];

export function generate(seed = 4) {
  const random = rng(seed);
  return {
    kicker: 'Evaluation run · sample data',
    from: 'Prompt A',
    to: 'Prompt B',
    tasks: TASKS.map(([name, n, acc, fix, breaks]) => {
      const t = { name, both: 0, oldOnly: 0, newOnly: 0, neither: 0 };
      for (let i = 0; i < n; i++) {
        const old = random() < acc;
        const now = old ? random() >= breaks : random() < fix;
        t[old ? (now ? 'both' : 'oldOnly') : (now ? 'newOnly' : 'neither')]++;
      }
      return t;
    }),
    note: 'Sample data from a seeded generator. Both prompts answered the same items. Dot whiskers are 95% Wilson intervals.',
  };
}
