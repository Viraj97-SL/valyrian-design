// Sample data from a seeded generator. The models and their scores are invented.
import { rng } from '../_ml-shared/stats.js';

export function generate(seed = 5) {
  const random = rng(seed);
  const periods = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  // name, starting score, change a month
  const models = [
    ['Osprey 70B', 82, 0.25], ['Heron 34B', 80, 0.45], ['Ibis 13B', 78, 0.2], ['Curlew 70B', 76.5, 0.55], ['Plover 8B', 74, 0.35],
    ['Egret 34B', 73, 0.3], ['Teal 13B', 71, 0.55], ['Avocet 8B', 69.5, 0.3], ['Wren 7B', 68, 1.5], ['Dunlin 3B', 64, 0.6],
  ];
  return {
    kicker: 'Model ranking on one test set, month by month · sample data',
    score: 'score',
    periods: periods.map((p) => `${p}`),
    entities: models.map(([name, start, slope]) => ({ name, values: periods.map((_, i) => Math.round((start + slope * i + (random() - 0.5) * 1.6) * 10) / 10) })),
    note: 'Sample data from a seeded generator. A rank hides the distance between scores: two places can be a hair apart. The table holds the scores.',
  };
}
