// What a model costs to run, one step at a time. No prices are built in: every number comes from the caller.
// Loaded by index.html as a plain script, and by estimate.test.mjs.
(function (root) {
  'use strict';
  const FIELDS = {
    perDay: { min: 0, max: 1e9 }, days: { min: 1, max: 31 }, retry: { min: 0, max: 100 },
    inTokens: { min: 0, max: 1e7 }, outTokens: { min: 0, max: 1e7 }, cached: { min: 0, max: 100 },
    priceIn: { min: 0, max: 10000 }, priceCached: { min: 0, max: 10000 }, priceOut: { min: 0, max: 10000 },
  };
  // Returns the names of the fields that are empty, not a number or out of range.
  function invalid(v) {
    return Object.keys(FIELDS).filter((k) => {
      const n = v[k], f = FIELDS[k];
      return typeof n !== 'number' || !Number.isFinite(n) || n < f.min || n > f.max;
    });
  }
  function estimate(v) {
    const bad = invalid(v);
    if (bad.length) throw new RangeError(`check: ${bad.join(', ')}`);
    const calls = v.perDay * v.days * (1 + v.retry / 100);
    const input = calls * v.inTokens;
    const cached = input * (v.cached / 100);
    const fresh = input - cached;
    const output = calls * v.outTokens;
    const costFresh = (fresh / 1e6) * v.priceIn;
    const costCached = (cached / 1e6) * v.priceCached;
    const costOutput = (output / 1e6) * v.priceOut;
    const month = costFresh + costCached + costOutput;
    const asked = v.perDay * v.days;
    return { calls, input, cached, fresh, output, costFresh, costCached, costOutput, month, year: month * 12, each: asked ? month / asked : 0 };
  }
  root.Estimate = { FIELDS, invalid, estimate };
})(globalThis);
