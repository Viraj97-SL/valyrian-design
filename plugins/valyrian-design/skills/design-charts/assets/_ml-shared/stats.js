// Statistics for the model-evaluation charts. Pure functions: no DOM, no dependencies.
// Every function returns null when the question has no answer, never a made-up 0.

const finite = (v) => typeof v === 'number' && Number.isFinite(v);

/** Seeded random numbers in [0, 1) (mulberry32). Same seed, same stream. */
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function mean(values) {
  const v = values.filter(finite);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

/** Sample standard deviation (n - 1). Needs two values. */
export function sd(values) {
  const v = values.filter(finite);
  if (v.length < 2) return null;
  const m = mean(v);
  return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length - 1));
}

/** Percentile with linear interpolation, q in [0, 1] (numpy's default, "type 7"). */
export function quantile(values, q) {
  const v = values.filter(finite).sort((a, b) => a - b);
  if (!v.length || !(q >= 0 && q <= 1)) return null;
  const h = (v.length - 1) * q;
  const lo = Math.floor(h);
  return lo + 1 < v.length ? v[lo] + (h - lo) * (v[lo + 1] - v[lo]) : v[lo];
}

/**
 * Wilson score interval for k successes in n trials. z = 1.959964 gives 95%.
 * Stays inside [0, 1] and is not zero-width at 0 or n successes.
 */
export function wilson(k, n, z = 1.959963984540054) {
  if (!(n > 0) || !(k >= 0) || k > n) return null;
  const p = k / n;
  const d = 1 + (z * z) / n;
  const centre = (p + (z * z) / (2 * n)) / d;
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return { p, lo: k === 0 ? 0 : Math.max(0, centre - half), hi: k === n ? 1 : Math.min(1, centre + half) };
}

/** Percentile bootstrap interval for any statistic of a sample. */
export function bootstrapCI(sample, stat = mean, { B = 2000, level = 0.95, seed = 1 } = {}) {
  const n = sample.length;
  if (n < 2) return null;
  const random = rng(seed);
  const draws = [];
  const pick = new Array(n);
  for (let b = 0; b < B; b++) {
    for (let i = 0; i < n; i++) pick[i] = sample[(random() * n) | 0];
    const s = stat(pick);
    if (finite(s)) draws.push(s);
  }
  if (!draws.length) return null;
  return { lo: quantile(draws, (1 - level) / 2), hi: quantile(draws, (1 + level) / 2) };
}

/**
 * Two systems scored right or wrong on the same items, as the counts of the 2x2 table.
 * The interval is a paired bootstrap of (new accuracy - old accuracy): items are resampled,
 * and each keeps both of its answers.
 */
export function pairedComparison({ both = 0, oldOnly = 0, newOnly = 0, neither = 0 }, { B = 2000, level = 0.95, seed = 1, minN = 20 } = {}) {
  const cells = [both, oldOnly, newOnly, neither];
  if (cells.some((c) => !Number.isInteger(c) || c < 0)) return null;
  const n = both + oldOnly + newOnly + neither;
  if (!n) return null;
  const oldAcc = (both + oldOnly) / n;
  const newAcc = (both + newOnly) / n;
  const diff = (newOnly - oldOnly) / n;
  const out = { n, oldAcc, newAcc, diff, oldCI: wilson(both + oldOnly, n), newCI: wilson(both + newOnly, n), lo: null, hi: null };
  // A bootstrap cannot see what a tiny sample never showed, so no interval and no verdict there.
  if (n < minN) return { ...out, verdict: 'too-few' };
  const random = rng(seed);
  const down = oldOnly / n;
  const up = down + newOnly / n;
  const draws = new Array(B);
  for (let b = 0; b < B; b++) {
    let d = 0;
    for (let i = 0; i < n; i++) {
      const u = random();
      if (u < down) d--;
      else if (u < up) d++;
    }
    draws[b] = d / n;
  }
  out.lo = quantile(draws, (1 - level) / 2);
  out.hi = quantile(draws, (1 + level) / 2);
  out.verdict = out.hi < 0 ? 'worse' : out.lo > 0 ? 'better' : 'unclear';
  return out;
}

// --- binary classifiers. Convention throughout: score >= threshold is called positive. ---

/** One row per distinct score, highest first, with cumulative true and false positives. */
export function cumulativeCounts(labels, scores) {
  const items = [];
  for (let i = 0; i < labels.length; i++) if (finite(scores[i]) && (labels[i] === 0 || labels[i] === 1)) items.push([scores[i], labels[i]]);
  items.sort((a, b) => b[0] - a[0]);
  const rows = [];
  let tp = 0, fp = 0;
  for (let i = 0; i < items.length; i++) {
    if (items[i][1]) tp++; else fp++;
    if (i + 1 === items.length || items[i + 1][0] !== items[i][0]) rows.push({ t: items[i][0], tp, fp });
  }
  return { rows, pos: tp, neg: fp };
}

export function confusion(labels, scores, threshold) {
  let tp = 0, fp = 0, tn = 0, fn = 0;
  for (let i = 0; i < labels.length; i++) {
    if (!finite(scores[i]) || (labels[i] !== 0 && labels[i] !== 1)) continue;
    if (scores[i] >= threshold) labels[i] ? tp++ : fp++;
    else labels[i] ? fn++ : tn++;
  }
  const div = (a, b) => (b ? a / b : null);
  return { tp, fp, tn, fn, tpr: div(tp, tp + fn), fpr: div(fp, fp + tn), precision: div(tp, tp + fp), recall: div(tp, tp + fn) };
}

/** ROC points from (0,0) to (1,1). Tied scores move together, giving a sloped segment. Null if a class is empty. */
export function rocCurve(labels, scores) {
  const { rows, pos, neg } = cumulativeCounts(labels, scores);
  if (!pos || !neg) return null;
  return [{ t: Infinity, fpr: 0, tpr: 0 }, ...rows.map((r) => ({ t: r.t, fpr: r.fp / neg, tpr: r.tp / pos }))];
}

/** Area under the ROC curve: the chance a random positive outscores a random negative, ties counting half. */
export function auc(labels, scores) {
  const c = rocCurve(labels, scores);
  if (!c) return null;
  let area = 0;
  for (let i = 1; i < c.length; i++) area += ((c[i].fpr - c[i - 1].fpr) * (c[i].tpr + c[i - 1].tpr)) / 2;
  return area;
}

/** Precision and recall at each distinct score. Null without a positive. */
export function prCurve(labels, scores) {
  const { rows, pos } = cumulativeCounts(labels, scores);
  if (!pos) return null;
  return rows.map((r) => ({ t: r.t, recall: r.tp / pos, precision: r.tp / (r.tp + r.fp) }));
}

/** Sum of precision times the gain in recall (scikit-learn's definition: steps, no interpolation). */
export function averagePrecision(labels, scores) {
  const c = prCurve(labels, scores);
  if (!c) return null;
  let ap = 0, last = 0;
  for (const p of c) {
    ap += (p.recall - last) * p.precision;
    last = p.recall;
  }
  return ap;
}

/** Bootstrap interval for AUC or average precision, resampling each class separately. Null for tiny classes. */
export function rankMetricCI(labels, scores, metric = auc, { B = 200, level = 0.95, seed = 1, minPerClass = 5 } = {}) {
  const pos = [], neg = [];
  for (let i = 0; i < labels.length; i++) if (finite(scores[i])) (labels[i] === 1 ? pos : labels[i] === 0 ? neg : []).push(scores[i]);
  if (pos.length < minPerClass || neg.length < minPerClass) return null;
  const random = rng(seed);
  const y = [...pos.map(() => 1), ...neg.map(() => 0)];
  const s = new Array(y.length);
  const draws = [];
  for (let b = 0; b < B; b++) {
    for (let i = 0; i < pos.length; i++) s[i] = pos[(random() * pos.length) | 0];
    for (let i = 0; i < neg.length; i++) s[pos.length + i] = neg[(random() * neg.length) | 0];
    draws.push(metric(y, s));
  }
  return { lo: quantile(draws, (1 - level) / 2), hi: quantile(draws, (1 + level) / 2) };
}

/**
 * The threshold with the lowest total cost on this data. Includes "flag nothing".
 * On a tie in cost the higher threshold wins (flag fewer).
 */
export function cheapestThreshold(labels, scores, { fp: costFP, fn: costFN }) {
  const { rows, pos, neg } = cumulativeCounts(labels, scores);
  if (!pos && !neg) return null;
  let best = { t: Infinity, cost: pos * costFN, tp: 0, fp: 0 };
  for (const r of rows) {
    const cost = r.fp * costFP + (pos - r.tp) * costFN;
    if (cost < best.cost) best = { t: r.t, cost, tp: r.tp, fp: r.fp };
  }
  return best;
}

// --- calibration and drift ---

/** Equal-width probability bins on [0, 1]. The top bin includes 1. */
export function calibrationBins(labels, probs, bins = 10) {
  const out = Array.from({ length: bins }, (_, i) => ({ lo: i / bins, hi: (i + 1) / bins, n: 0, pos: 0, sum: 0 }));
  for (let i = 0; i < labels.length; i++) {
    const p = probs[i];
    if (!finite(p) || p < 0 || p > 1 || (labels[i] !== 0 && labels[i] !== 1)) continue;
    const b = out[Math.min(bins - 1, Math.floor(p * bins))];
    b.n++;
    b.pos += labels[i];
    b.sum += p;
  }
  return out.map(({ lo, hi, n, pos, sum }) => ({ lo, hi, n, pos, meanProb: n ? sum / n : null, rate: n ? pos / n : null, ci: n ? wilson(pos, n) : null }));
}

/** Expected calibration error for the positive-class probability: count-weighted |observed rate - mean prediction|. */
export function ece(labels, probs, bins = 10) {
  const b = calibrationBins(labels, probs, bins);
  const total = b.reduce((a, x) => a + x.n, 0);
  return total ? b.reduce((a, x) => a + (x.n ? (x.n / total) * Math.abs(x.rate - x.meanProb) : 0), 0) : null;
}

/**
 * Population stability index between two sets of bin counts. Half a count is added to every bin
 * only when some bin is empty in either set, because ln(0) has no value.
 */
export function psi(expected, actual) {
  if (expected.length !== actual.length || !expected.length) return null;
  const smooth = [...expected, ...actual].some((c) => c === 0) ? 0.5 : 0;
  const total = (a) => a.reduce((s, c) => s + c + smooth, 0);
  const sum = (a) => a.reduce((s, c) => s + c, 0);
  if (!sum(expected) || !sum(actual)) return null;
  const te = total(expected), ta = total(actual);
  return expected.reduce((s, e, i) => {
    const p = (e + smooth) / te;
    const q = (actual[i] + smooth) / ta;
    return s + (q - p) * Math.log(q / p);
  }, 0);
}

// --- training curves ---

/** Trailing moving average over `window` points that exist. Gaps stay gaps. */
export function movingAverage(values, window) {
  const out = new Array(values.length).fill(null);
  let sum = 0;
  const q = [];
  for (let i = 0; i < values.length; i++) {
    if (!finite(values[i])) { q.length = 0; sum = 0; continue; }
    q.push(values[i]);
    sum += values[i];
    if (q.length > window) sum -= q.shift();
    out[i] = sum / q.length;
  }
  return out;
}

/** Across seeds at each step: mean, lowest, highest and how many seeds reported. */
export function seedBand(seeds) {
  const len = Math.max(0, ...seeds.map((s) => s.length));
  return Array.from({ length: len }, (_, i) => {
    const v = seeds.map((s) => s[i]).filter(finite);
    return v.length ? { mean: mean(v), lo: Math.min(...v), hi: Math.max(...v), n: v.length } : { mean: null, lo: null, hi: null, n: 0 };
  });
}

/**
 * Lowest and highest value in each of `buckets` equal slices of the series, in the order they
 * occur, so a one-point spike survives being drawn in fewer pixels. Returns [index, value] pairs.
 */
export function minMaxDecimate(values, buckets) {
  const out = [];
  const n = values.length;
  const k = Math.max(1, Math.min(buckets, n));
  for (let b = 0; b < k; b++) {
    let lo = -1, hi = -1;
    for (let i = Math.floor((b * n) / k); i < Math.floor(((b + 1) * n) / k); i++) {
      if (!finite(values[i])) continue;
      if (lo < 0 || values[i] < values[lo]) lo = i;
      if (hi < 0 || values[i] > values[hi]) hi = i;
    }
    if (lo < 0) { out.push([Math.floor((b * n) / k), null]); continue; }
    for (const i of lo === hi ? [lo] : [Math.min(lo, hi), Math.max(lo, hi)]) out.push([i, values[i]]);
  }
  return out;
}
