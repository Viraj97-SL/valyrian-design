// Sample data, written by hand and seeded noise. No model produced these probabilities or weights.
import { rng } from '../_ml-shared/stats.js';

// token, probability, other candidates
const SENTENCE = [
  ['The', 0.91], [' customer', 0.62, ['user', 0.2], ['buyer', 0.09]], [' did', 0.55, ['has', 0.22], ['was', 0.11]], [' not', 0.88, ['pay', 0.04]],
  [' ask', 0.47, ['want', 0.31], ['request', 0.12]], [' for', 0.97], [' a', 0.81, ['any', 0.09]], [' refund', 0.93, ['return', 0.03]], [',', 0.84, ['.', 0.1]],
  [' so', 0.51, ['but', 0.24], ['and', 0.14]], [' I', 0.58, ['we', 0.31]], [' have', 0.66, ['will', 0.19], ['am', 0.07]],
  [' refunded', 0.34, ['closed', 0.29], ['not', 0.21]], [' the', 0.9], [' order', 0.79, ['payment', 0.12]], [' in', 0.71, ['for', 0.12]], [' full', 0.96], ['.', 0.93],
];

export function generate(seed = 2) {
  const random = rng(seed);
  const tokens = SENTENCE.map(([text, p, ...alternatives]) => ({ text, p, alternatives: alternatives.map(([t, q]) => ({ text: t, p: q })) }));
  // Row i says how much token i looks back at each token up to itself; every row sums to 1.
  const head = (favour) => tokens.map((_, i) => {
    const raw = Array.from({ length: i + 1 }, (__, j) => 0.05 + random() * 0.1 + favour(i, j));
    const total = raw.reduce((a, b) => a + b, 0);
    return raw.map((v) => Math.round((v / total) * 1000) / 1000);
  });
  const refund = 7, not = 3;
  return {
    kicker: 'One reply, token by token · sample data',
    prompt: 'Summarise the ticket: “Please do not refund me, I want the replacement.”',
    tokens,
    heads: [
      { name: 'Head 3.1: previous token', weights: head((i, j) => (j === i - 1 ? 2 : 0)) },
      { name: 'Head 9.4: key words', weights: head((i, j) => (i >= 10 && j === refund ? 2.4 : i >= 10 && j === not ? 0.15 : 0)) },
    ],
    note: 'Sample data, made up for this demonstration. A probability says how expected a token was to the model, not whether it is true. Attention weights show where one head looked; they are not an explanation of the answer.',
  };
}
