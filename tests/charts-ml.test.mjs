// The model-evaluation charts: statistics against hand-worked and scikit-learn values, and the
// sentences the charts write about their data.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { SKILLS } from './helpers.mjs';

const ASSETS = join(SKILLS, 'design-charts', 'assets');
const load = (path) => import(new URL(`file://${join(ASSETS, path)}`));
const S = await load('_ml-shared/stats.js');
const close = (actual, expected, tolerance = 1e-9) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not ${expected}`);

// Ties on purpose: 0.8, 0.55 and 0.35 each appear twice. Reference values from scikit-learn 1.x
// (roc_auc_score, average_precision_score, confusion_matrix).
const y = [1, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 1];
const p = [0.9, 0.8, 0.8, 0.7, 0.6, 0.55, 0.55, 0.4, 0.35, 0.35, 0.1, 0.95];

test('AUC and average precision match scikit-learn, ties included', () => {
  close(S.auc(y, p), 0.763888888888889);
  close(S.averagePrecision(y, p), 0.7867424242424241);
});

test('ties and empty classes', () => {
  assert.equal(S.auc([1, 0, 1, 0], [0.5, 0.5, 0.5, 0.5]), 0.5);
  assert.equal(S.averagePrecision([1, 0, 0, 0], [0.5, 0.5, 0.5, 0.5]), 0.25);
  assert.equal(S.auc([1, 1], [0.2, 0.9]), null);
  assert.equal(S.auc([0, 0], [0.2, 0.9]), null);
  assert.equal(S.auc([], []), null);
  assert.equal(S.averagePrecision([0, 0], [0.2, 0.9]), null);
  assert.equal(S.averagePrecision([1, 1], [0.2, 0.9]), 1);
  assert.equal(S.rankMetricCI([1, 0, 1, 0], [0.9, 0.1, 0.8, 0.2]), null, 'too few for an interval');
});

test('confusion counts, with a score on the threshold counted as positive', () => {
  const c = S.confusion(y, p, 0.55);
  assert.deepEqual([c.tn, c.fp, c.fn, c.tp], [3, 3, 1, 5]);
  assert.equal(S.confusion(y, p, 2).precision, null);
  assert.equal(S.confusion([0], [0.5], 0.5).recall, null);
});

test('cheapest threshold, worked by hand', () => {
  // Scores 0.9(+) 0.7(-) 0.6(+) 0.2(-). A miss costs 10, a false alarm 1.
  // Flag none 20; from 0.9: 10; from 0.7: 11; from 0.6: 1; all: 2.
  const best = S.cheapestThreshold([1, 0, 1, 0], [0.9, 0.7, 0.6, 0.2], { fn: 10, fp: 1 });
  assert.deepEqual([best.t, best.cost], [0.6, 1]);
  assert.equal(S.cheapestThreshold([0, 0], [0.9, 0.2], { fn: 10, fp: 1 }).t, Infinity);
  assert.equal(S.cheapestThreshold([], [], { fn: 1, fp: 1 }), null);
});

test('percentiles, mean and standard deviation', () => {
  close(S.quantile([1, 2, 3, 4, 10], 0.5), 3);
  close(S.quantile([10, 4, 3, 2, 1], 0.95), 8.8); // numpy.percentile
  assert.equal(S.quantile([7], 0.99), 7);
  assert.equal(S.quantile([], 0.5), null);
  assert.equal(S.quantile([NaN, 2, null], 0.5), 2);
  assert.equal(S.mean([]), null);
  close(S.sd([2, 4, 4, 4, 5, 5, 7, 9]), Math.sqrt(32 / 7));
  assert.equal(S.sd([1]), null);
});

test('Wilson intervals match scipy', () => {
  close(S.wilson(7, 10).lo, 0.39677814746114526);
  close(S.wilson(7, 10).hi, 0.892208732593699);
  assert.equal(S.wilson(0, 10).lo, 0);
  close(S.wilson(0, 10).hi, 0.27753279986288926);
  close(S.wilson(1, 1).lo, 0.20654931437723745);
  assert.equal(S.wilson(1, 1).hi, 1);
  assert.equal(S.wilson(0, 0), null);
  assert.equal(S.wilson(3, 2), null);
});

test('bootstrap intervals: seeded, sensible width, nothing for one value', () => {
  const sample = Array.from({ length: 400 }, (_, i) => (i % 4 === 0 ? 1 : 0));
  const a = S.bootstrapCI(sample, S.mean, { seed: 3 });
  assert.deepEqual(a, S.bootstrapCI(sample, S.mean, { seed: 3 }));
  // Normal approximation: 0.25 +- 1.96 * sqrt(0.25 * 0.75 / 400) = 0.2076 to 0.2924.
  close(a.lo, 0.2076, 0.01);
  close(a.hi, 0.2924, 0.01);
  assert.equal(S.bootstrapCI([1]), null);
});

test('paired comparison', () => {
  const r = S.pairedComparison({ both: 60, oldOnly: 30, newOnly: 2, neither: 8 });
  close(r.oldAcc, 0.9);
  close(r.newAcc, 0.62);
  close(r.diff, -0.28);
  assert.equal(r.verdict, 'worse');
  assert.ok(r.lo < r.diff && r.diff < r.hi);
  // The same two accuracies with no item changing hands: the pairing says nothing moved.
  assert.deepEqual([S.pairedComparison({ both: 90, neither: 10 }).lo, S.pairedComparison({ both: 90, neither: 10 }).verdict], [0, 'unclear']);
  assert.equal(S.pairedComparison({ both: 40, oldOnly: 6, newOnly: 8, neither: 6 }).verdict, 'unclear');
  assert.equal(S.pairedComparison({ oldOnly: 3 }).verdict, 'too-few', 'three items are not a verdict');
  assert.equal(S.pairedComparison({}), null);
  assert.equal(S.pairedComparison({ both: -1, neither: 30 }), null);
});

test('calibration error, worked by hand', () => {
  // Bin [0.1, 0.2): four at 0.15, one positive: gap 0.10, weight 0.4.
  // Bin [0.9, 1]: six at 0.95 and 1.0, three positive: mean 0.9667, rate 0.5, weight 0.6.
  const labels = [1, 0, 0, 0, 1, 1, 1, 0, 0, 0];
  const probs = [0.15, 0.15, 0.15, 0.15, 0.95, 0.95, 0.95, 0.95, 1, 1];
  close(S.ece(labels, probs), 0.4 * 0.1 + 0.6 * ((0.95 * 4 + 2) / 6 - 0.5));
  const bins = S.calibrationBins(labels, probs);
  assert.equal(bins[9].n, 6, '1.0 belongs to the top bin');
  assert.equal(bins[5].rate, null);
  assert.equal(S.ece([], []), null);
});

test('population stability index, worked by hand', () => {
  assert.equal(S.psi([10, 10], [20, 20]), 0);
  // Shares 0.5/0.5 to 0.8/0.2: 0.3 * ln 1.6 - 0.3 * ln 0.4.
  close(S.psi([50, 50], [80, 20]), 0.3 * Math.log(1.6) - 0.3 * Math.log(0.4));
  assert.ok(Number.isFinite(S.psi([10, 0], [5, 5])), 'an empty bin is smoothed');
  assert.equal(S.psi([0, 0], [1, 1]), null);
  assert.equal(S.psi([1], [1, 2]), null);
});

test('curves: gaps stay gaps, spikes survive', () => {
  assert.deepEqual(S.movingAverage([1, 3, null, 5, 7], 2), [1, 2, null, 5, 6]);
  assert.deepEqual(S.seedBand([[1, null], [3, null]])[0], { mean: 2, lo: 1, hi: 3, n: 2 });
  assert.equal(S.seedBand([[1, null]])[1].mean, null);
  const long = Array.from({ length: 100000 }, () => 1);
  long[54321] = 9;
  const thin = S.minMaxDecimate(long, 300);
  assert.ok(thin.length <= 600);
  assert.ok(thin.some(([i, v]) => i === 54321 && v === 9));
  assert.deepEqual(S.minMaxDecimate([null, null], 1), [[0, null]]);
});

test('training loss: the sentence follows the data', async () => {
  const { lossSummary, lossFinding } = await load('training-loss/training-loss.js');
  const steps = Array.from({ length: 101 }, (_, i) => i * 100);
  const run = (name, role, f) => ({ name, role, seeds: [0, 0.001].map((o) => steps.map((s) => f(s) + o)) });
  const data = (hero, base) => ({ steps, events: [{ step: 5000 }], runs: [run('A', 'hero', hero), run('B', 'baseline', base)] });
  const flat = () => 2;
  assert.match(lossFinding(lossSummary(data((s) => (s < 5000 ? 1.8 : 2.2), flat))), /^A led until the restart at step 5,000\. It now ends 0\.20 behind B, in every seed\./);
  assert.equal(lossFinding(lossSummary(data((s) => (s < 5000 ? 2.2 : 1.8), flat))), 'A trailed until the restart at step 5,000. It now ends 0.20 ahead of B, in every seed.');
  assert.equal(lossFinding(lossSummary(data(flat, flat))), 'A and B end level.');
  assert.match(lossFinding(lossSummary(data((s) => 2.0005 + (s > 0 ? 0.0006 : 0), () => 1.9999))), /end level|behind/);
  const alone = { steps, runs: [run('A', 'hero', flat)] };
  assert.equal(lossFinding(lossSummary(alone)), 'A ends at a loss of 2.00, with no baseline to compare.');
});

test('evaluation comparison: order and sentence', async () => {
  const { compareTasks, comparisonFinding } = await load('eval-dumbbell/eval-dumbbell.js');
  const rows = compareTasks([
    { name: 'tiny', oldOnly: 4 },
    { name: 'up', both: 50, newOnly: 40, neither: 10 },
    { name: 'down', both: 50, oldOnly: 40, neither: 10 },
  ]);
  assert.deepEqual(rows.map((r) => r.name), ['down', 'up', 'tiny']);
  assert.equal(comparisonFinding(rows, 'A', 'B'), 'down fell from 90% to 50% with B. Of 3 tasks, 1 got clearly better and 1 clearly worse.');
  assert.equal(comparisonFinding(rows.slice(1), 'A', 'B'), 'B is clearly better than A on 1 of 2 tasks, and clearly worse on none.');
  assert.equal(comparisonFinding(rows.slice(2), 'A', 'B'), 'There are too few items to say whether anything changed.');
  assert.equal(comparisonFinding([], 'A', 'B'), 'No task has any scored items.');
});

test('threshold explorer: both sentences', async () => {
  const { thresholdFinding, costSentence } = await load('threshold-explorer/threshold-explorer.js');
  const words = { positive: 'fraud', negative: 'honest', item: 'payment', flagged: 'blocked' };
  const c = { tp: 6, fp: 14, fn: 2, tn: 78, recall: 0.75 };
  assert.equal(thresholdFinding(c, 0.5, words), 'At 0.50 the model catches 75% of fraud cases. About 7 in 10 of the payments blocked are honest.');
  assert.equal(thresholdFinding({ tp: 0, fp: 0, fn: 8 }, 1, words), 'At 1.00 nothing is blocked, so all 8 fraud cases get through.');
  const sentence = costSentence(c, 0.5, { fn: 100, fp: 5 }, { t: 0.4, cost: 200 }, words, '£');
  assert.equal(sentence, '2 fraud cases get through and 14 honest payments are blocked: £270 in all. At 0.400 it would cost £200, the least on this data.');
  assert.match(costSentence(c, 0.5, { fn: 100, fp: 5 }, { t: 0.5, cost: 270 }, words, '£'), /No threshold is cheaper on this data\.$/);
});

test('sample data is what the seeded generators make', async () => {
  for (const id of ['training-loss', 'eval-dumbbell', 'threshold-explorer', 'calibration', 'beeswarm', 'embedding-map', 'bump-chart', 'drift-ridgeline', 'live-stream', 'streamgraph', 'token-inspector']) {
    const { generate } = await load(`${id}/sample.js`);
    assert.deepEqual(JSON.parse(readFileSync(join(ASSETS, id, 'data.json'), 'utf8')), generate(), id);
    assert.match(generate().note, /[Ss]ample data/);
  }
});

test('text colours reach 4.5:1 on their surfaces', () => {
  const light = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a, b) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);
  const worlds = {
    'drift-ridgeline': [['#e9e4da', '#22201d', '#57514a'], ['#232220', '#efeae0', '#b9b2a6']],
    'live-stream': [['#cdd1cd', '#1d2426', '#4a5456'], ['#3c5966', '#f0f2ef', '#c0ced3'], ['#f2ead6', '#2a241a', '#5d5443']],
    streamgraph: [['#d3cac1', '#271d22', '#584a52'], ['#17111a', '#f1e8ee', '#bcaeb8']],
    'token-inspector': [['#cbcecd', '#17191b', '#41474b'], ['#26292b', '#eceeee', '#b4babd']],
    calibration: [['#c6cbce', '#14181b', '#343c42'], ['#2c3238', '#e9edf0', '#b6c0c7', '#ff8d7c']],
    beeswarm: [['#285341', '#f6f2e4', '#d2ddd4'], ['#132a22', '#e9e4d3', '#a9bbb0']],
    'embedding-map': [['#d3e0da', '#17303a', '#3f5860', '#9d2a17'], ['#0f222b', '#e6e2c9', '#a9bcbb', '#ff957c']],
    'bump-chart': [['#f3f2ec', '#14213a', '#4a5468', '#c4380f'], ['#14181f', '#eceef2', '#aeb6c4', '#ff8a3d']],
    'training-loss': [['#ede5d3', '#221c13', '#5b5140', '#97301a', '#2f4156'], ['#181510', '#ece3cd', '#aca18a', '#ff8c66', '#9fbbd6']],
    'eval-dumbbell': [['#e8e8da', '#17262b', '#4b5a5a', '#a11f14'], ['#131b1d', '#e4e9df', '#9fb0ac', '#ff8a73']],
    'threshold-explorer': [['#e4e0d4', '#1c1d1b', '#585850', '#74561a', '#a3410c', '#2b6076'], ['#17191a', '#eee7d6', '#a8a293', '#d9b26a', '#ff9d62', '#8fb9c9']],
  };
  for (const [id, themes] of Object.entries(worlds)) {
    const css = readFileSync(join(ASSETS, id, `${id}.js`), 'utf8');
    for (const [surface, ...inks] of themes) {
      for (const ink of inks) {
        assert.ok(css.includes(ink), `${id} no longer uses ${ink}`);
        assert.ok(ratio(ink, surface) >= 4.5, `${id}: ${ink} on ${surface} is ${ratio(ink, surface).toFixed(2)}`);
      }
    }
  }
});

test('500 scored cases: AUC, average precision and calibration match scikit-learn 1.10', () => {
  let a = 7;
  const r = () => (a = (a * 16807) % 2147483647) / 2147483647;
  const labels = [], scores = [];
  for (let i = 0; i < 500; i++) {
    const label = r() < 0.2 ? 1 : 0;
    let s = Math.round(Math.min(0.999, Math.max(0.001, r() * 0.8 + label * 0.25 * r())) * 100) / 100;
    // Kept off the bin edges, where libraries differ about which side a value falls.
    if (Math.abs(s * 10 - Math.round(s * 10)) < 1e-9) s -= 0.005;
    labels.push(label);
    scores.push(Math.min(0.999, Math.max(0.001, s)));
  }
  assert.equal(labels.filter(Boolean).length, 96);
  close(S.auc(labels, scores), 0.5963154909240924);
  close(S.averagePrecision(labels, scores), 0.44428691369537393);
  close(S.ece(labels, scores), 0.261368);
  const bins = S.calibrationBins(labels, scores);
  close(bins[0].rate, 0.06779661016949153);
  close(bins[0].meanProb, 0.0537457627118644);
  close(bins[4].rate, 0.17857142857142858);
  const ci = S.rankMetricCI(labels, scores);
  assert.ok(ci.lo < 0.596 && ci.hi > 0.596 && ci.hi - ci.lo < 0.2);
  const ap = S.rankMetricCI(labels, scores, S.averagePrecision);
  assert.ok(ap.lo < 0.444 && ap.hi > 0.444);
});

test('calibration: the sentence follows the data', async () => {
  const { calibrationFinding, eceWithInterval } = await load('calibration/calibration.js');
  const make = (right) => [Array.from({ length: 100 }, (_, i) => (i < right ? 1 : 0)), Array(100).fill(0.95)];
  assert.equal(calibrationFinding(...make(70)), 'When the model is 90% sure or more, it is right 70% of the time, not the 95% it claims.');
  assert.match(calibrationFinding(...make(95)), /in line with the 95% it claims\.$/);
  assert.match(calibrationFinding(...make(100)), /more often than the 95% it claims\.$/);
  assert.match(calibrationFinding([1, 0], [0.5, 0.5]), /^Only 0 answers claim 90% or more/);
  assert.equal(calibrationFinding([], []), 'There are no scored answers.');
  assert.equal(eceWithInterval([1], [0.5], 10).ci, null);
});

test('beeswarm: no two pins overlap, and the sentence follows the data', async () => {
  const { dodge, stacks, swarmFloor, swarmFinding, amount } = await load('beeswarm/beeswarm.js');
  const random = S.rng(9);
  const xs = Array.from({ length: 400 }, () => random() * 200).sort((a, b) => a - b);
  const ys = dodge(xs, 3);
  for (let i = 0; i < xs.length; i++) for (let j = 0; j < i; j++) assert.ok(Math.hypot(xs[i] - xs[j], ys[i] - ys[j]) >= 6 - 1e-4, `${i} overlaps ${j}`);
  assert.ok(swarmFloor(xs, 3) <= Math.max(...ys.map(Math.abs)));
  assert.equal(dodge([5, 5, 5], 1).reduce((a, v) => a + v, 0), 0, 'equal values sit either side of the line');
  const started = Date.now();
  dodge(Array(3000).fill(7), 2);
  assert.ok(Date.now() - started < 5000, 'thousands of equal values must not hang');
  assert.deepEqual(stacks([0, 0, 99], 0, 100, 2, 2, 100).counts, [2, 1]);
  assert.equal(amount(240), '4 h');
  assert.equal(amount(1), '1 min');
  assert.equal(amount(5.8), '5.8 min');
  assert.match(swarmFinding([...Array(70).fill(4), ...Array(30).fill(600)], { items: 'replies', limit: 240 }), /^The mean is 3\.0 h, but half of replies take 4 min or less and only 0% are anywhere near the mean\. 30% wait longer than 4 h\.$/);
  assert.equal(swarmFinding([4, 5, 6], { items: 'replies' }), 'Half of replies take 5 min or less; the mean is 5 min.');
  assert.equal(swarmFinding([], { items: 'replies' }), 'There are no replies to show.');
});

test('embedding map: counts, sentence and lasso', async () => {
  const { groupSummary, mapFinding, inLasso } = await load('embedding-map/embedding-map.js');
  const groups = [{ name: 'Alpha' }, { name: 'Beta', covered: false }, { name: 'Other', unnamed: true }];
  const points = [[0, 0, 0], [1, 1, 1], [2, 2, 1], [3, 3, 2], [null, 1, 0]];
  const summary = groupSummary(points, groups);
  assert.deepEqual([summary.total, summary.uncovered, summary.named.map((g) => g.name)], [4, 2, ['Beta', 'Alpha']]);
  assert.equal(mapFinding(summary, 'tickets', 'no article'), '50% of tickets are about beta, and no article covers them. No other group is as large.');
  assert.equal(mapFinding(groupSummary(points, [{ name: 'Alpha' }, { name: 'Beta' }, groups[2]]), 'tickets'), 'Beta is the largest group, with 2 of 4 tickets (50%).');
  assert.deepEqual(inLasso([[1, 1], [9, 9], null], [[0, 0], [4, 0], [4, 4], [0, 4]]), [0]);
  assert.deepEqual(inLasso([[1, 1]], [[0, 0], [4, 0]]), []);
});

test('bump chart: ties, gaps and the biggest climber', async () => {
  const { ranks, biggestClimber, bumpFinding } = await load('bump-chart/bump-chart.js');
  const r = ranks([{ name: 'a', values: [9, 1] }, { name: 'b', values: [5, 5] }, { name: 'c', values: [5, 7] }, { name: 'd', values: [1, null] }], 2);
  assert.deepEqual(r.map((e) => e.rank), [[1, 3], [2, 2], [2, 1], [4, null]]);
  assert.deepEqual(r.map((e) => e.slot[0]), [1, 2, 3, 4]);
  assert.deepEqual([biggestClimber(r).name, biggestClimber(r).gain], ['c', 1]);
  assert.equal(bumpFinding(r, ['Jan', 'Feb']), 'c climbed from 2nd to 1st between Jan and Feb, further than anyone else.');
  assert.equal(bumpFinding(ranks([{ name: 'a', values: [1] }], 1), ['Jan']), 'There is not enough history to compare ranks.');
});

test('no chart sets text below 12.5 px', () => {
  for (const id of ['training-loss', 'eval-dumbbell', 'threshold-explorer', 'calibration', 'beeswarm', 'embedding-map', 'bump-chart', 'drift-ridgeline', 'live-stream', 'streamgraph', 'token-inspector']) {
    const css = readFileSync(join(ASSETS, id, `${id}.js`), 'utf8');
    for (const [, px] of css.matchAll(/font-size:\s*([\d.]+)px/g)) assert.ok(Number(px) >= 12.5, `${id}: ${px}px`);
  }
});

test('drift: bins, PSI levels and the sentence', async () => {
  const { quantileEdges, binCounts, driftScores, driftFinding, density } = await load('drift-ridgeline/drift-ridgeline.js');
  const reference = Array.from({ length: 1000 }, (_, i) => i);
  assert.equal(quantileEdges(reference).length, 9);
  assert.deepEqual(binCounts(reference, quantileEdges(reference)), Array(10).fill(100));
  const scores = driftScores(reference, [{ label: 'same', values: reference }, { label: 'moved', values: reference.map((v) => v + 400) }, { label: 'thin', values: [1, 2] }]);
  close(scores[0].psi, 0);
  assert.deepEqual(scores.map((s) => s.level), ['small', 'large', 'unknown']);
  assert.equal(driftFinding(scores, 499.5, { what: 'length', unit: 'tokens' }), `Length has drifted since moved: by moved PSI is ${scores[1].psi.toFixed(2)} and the median is 900 tokens, against 500.`);
  assert.equal(driftFinding(scores.slice(0, 1), 499.5, { what: 'length' }), 'Length still looks like the reference: PSI is 0.00 in same.');
  assert.equal(driftFinding(scores.slice(2), 0), 'There is too little data to measure drift.');
  const constant = driftScores(Array(500).fill(5), [{ label: 'a', values: Array(500).fill(9) }, { label: 'b', values: Array(500).fill(5) }]);
  assert.equal(constant[0].level, 'large', 'a constant reference must still see a move upwards');
  close(constant[1].psi, 0);
  assert.equal(density([1, 2, 500], 0, 10, 5).reduce((a, v) => a + v, 0) < 1, true, 'values off the axis are not piled at its end');
});

test('live stream: state runs, spells and staleness', async () => {
  const { stateRuns, streamFinding, clock } = await load('live-stream/live-stream.js');
  const states = { ok: 'Serving', slow: 'Slow', down: 'No replies' };
  const points = ['ok', 'slow', 'down', 'ok', 'ok'].map((state, t) => ({ t, state, value: state === 'down' ? null : 100 }));
  assert.deepEqual(stateRuns(points).map((r) => r.state), ['ok', 'slow', 'down', 'ok']);
  assert.equal(streamFinding(points, { states, unit: 'ms' }), 'Serving again since 00:00:03, after 1 spell of trouble in this window.');
  assert.equal(streamFinding(points, { states, now: 30 }), 'No new reading for 26 seconds. The last was at 00:00:04.');
  assert.equal(streamFinding(points.slice(0, 2), { states, unit: 'ms' }), 'Slow since 00:00:01, now 100 ms.');
  assert.equal(streamFinding([], {}), 'Waiting for the first reading.');
  assert.equal(clock(50400), '14:00:00');
});

test('streamgraph: the biggest shift in shares', async () => {
  const { shareChange, streamMixFinding } = await load('streamgraph/streamgraph.js');
  const series = [{ name: 'A', values: [0, 90, 50] }, { name: 'B', values: [0, 10, 50] }];
  assert.deepEqual([shareChange(['x', 'y', 'z'], series).first, shareChange(['x', 'y', 'z'], series).last], [1, 2]);
  assert.equal(streamMixFinding(['x', 'y', 'z'], series), 'A went from 90% to 50% of the total between y and z, the biggest shift in the mix.');
  assert.equal(streamMixFinding(['x'], [{ name: 'A', values: [0] }]), 'There is nothing to show in any period.');
  assert.equal(streamMixFinding(['x', 'y'], [{ name: 'A', values: [5, 5] }]), 'The mix barely changed between x and y.');
});

test('token inspector: perplexity and the least likely token', async () => {
  const { sequenceStats, tokenFinding } = await load('token-inspector/token-inspector.js');
  const tokens = [{ text: 'a', p: 0.5 }, { text: ' b', p: 0.125, alternatives: [{ text: ' c', p: 0.6 }] }, { text: 'x', p: null }];
  const s = sequenceStats(tokens);
  close(s.perplexity, 4); // geometric mean of 1/0.5 and 1/0.125
  close(s.bits, 2);
  assert.deepEqual([s.n, s.least], [2, 1]);
  assert.equal(tokenFinding(tokens), 'The model was least sure at “b”: 13%, where “c” had 60%.');
  assert.equal(sequenceStats([{ text: 'x', p: 0 }]), null);
  const { generate } = await load('token-inspector/sample.js');
  for (const head of generate().heads) for (const row of head.weights) close(row.reduce((a, v) => a + v, 0), 1, 0.02);
});

test('plain mode: any colour is re-inked to reach the ratio on any ground', async () => {
  const { contrast, ensureContrast } = await load('_ml-shared/ui.js');
  const r = S.rng(5);
  const colour = () => [0, 1, 2].map(() => Math.floor(r() * 256));
  for (let i = 0; i < 500; i++) {
    const ink = colour(), ground = colour();
    assert.ok(contrast(ensureContrast(ink, ground), ground) >= 4.5, `${ink} on ${ground}`);
  }
  assert.deepEqual(ensureContrast([0, 0, 0], [255, 255, 255]), [0, 0, 0], 'a colour that already passes is left alone');
  close(contrast([255, 255, 255], [0, 0, 0]), 21);
});

test('every chart offers the unframed variant, in its script and its React wrapper', () => {
  for (const id of ['training-loss', 'eval-dumbbell', 'threshold-explorer', 'calibration', 'beeswarm', 'embedding-map', 'bump-chart', 'drift-ridgeline', 'live-stream', 'streamgraph', 'token-inspector']) {
    assert.match(readFileSync(join(ASSETS, id, `${id}.js`), 'utf8'), /\n {4}plain: \{ fg: \[/, id);
    assert.match(readFileSync(join(ASSETS, id, `${id}.tsx`), 'utf8'), /frame\?: boolean;/, id);
  }
});

test('bump chart says when a rank is shared', async () => {
  const { ranks, placing } = await load('bump-chart/bump-chart.js');
  const r = ranks([{ name: 'a', values: [9] }, { name: 'b', values: [5] }, { name: 'c', values: [5] }], 1);
  assert.deepEqual(r.map((e) => placing(r, e, 0)), ['1st', 'tied 2nd', 'tied 2nd']);
});

test('beeswarm: above the limit only the histogram is drawn', async () => {
  const { SWARM_LIMIT, dodge, stacks } = await load('beeswarm/beeswarm.js');
  assert.equal(SWARM_LIMIT, 5000);
  const xs = Array.from({ length: 200000 }, (_, i) => i % 300).sort((a, b) => a - b);
  let started = Date.now();
  stacks(xs, 0, 300, 36, 1.5, 400);
  assert.ok(Date.now() - started < 500);
  started = Date.now();
  dodge(Array.from({ length: SWARM_LIMIT }, (_, i) => (i * 7919) % 1100).sort((a, b) => a - b), 2);
  assert.ok(Date.now() - started < 1000, 'the largest swarm laid out one by one stays quick');
});
