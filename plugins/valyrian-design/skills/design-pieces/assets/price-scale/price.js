/**
 * Usage pricing in exact arithmetic. No DOM, no floating point money.
 *
 *   const bill = price({ base: '12.00', included: 10000, per: 1000, tiers: [{ price: '0.80' }] }, 40000);
 *   bill.total  // 3600, in minor units (pence)
 *
 * rules:
 *   currency  ISO code, 'GBP'. Its number of decimals comes from Intl.
 *   base      fixed charge, a decimal string.
 *   included  units that come with the base charge.
 *   per       the tiers' prices are for this many units.
 *   tiers     [{ upTo, price }] in rising order. upTo counts total units; the last tier has none.
 *             Prices are decimal strings with up to 6 places.
 *   mode      'graduated' (each band at its own price) or 'volume' (every chargeable unit at the
 *             price of the band the total falls in).
 *   blocks    'exact' (pro rata) or 'started' (every started block of `per` is charged in full).
 *   minimum   optional least total, a decimal string.
 *
 * Each line is rounded to the minor unit, half up, and the total is the sum of the rounded lines,
 * so the printed receipt always adds up.
 */
const SCALE = 6;

function micro(value, what) {
  const m = /^(\d+)(?:\.(\d{1,6}))?$/.exec(String(value));
  if (!m) throw new RangeError(`price: ${what} must be a decimal string such as '0.80', not ${JSON.stringify(value)}`);
  return BigInt(m[1]) * 10n ** BigInt(SCALE) + BigInt((m[2] || '').padEnd(SCALE, '0'));
}
const whole = (v, what, least = 0) => {
  if (!Number.isSafeInteger(v) || v < least) throw new RangeError(`price: ${what} must be a whole number of at least ${least}, not ${v}`);
  return v;
};
const halfUp = (num, den) => (num * 2n + den) / (den * 2n);

export const decimals = (currency) => new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits;

export function readRules(rules = {}) {
  const r = { currency: 'GBP', base: '0', included: 0, per: 1, tiers: [], mode: 'graduated', blocks: 'exact', minimum: '0', ...rules };
  if (!['graduated', 'volume'].includes(r.mode)) throw new RangeError(`price: unknown mode '${r.mode}'`);
  if (!['exact', 'started'].includes(r.blocks)) throw new RangeError(`price: unknown blocks '${r.blocks}'`);
  whole(r.included, 'included'); whole(r.per, 'per', 1);
  if (!Array.isArray(r.tiers) || !r.tiers.length) throw new RangeError('price: give at least one tier');
  let last = r.included;
  r.tiers.forEach((t, i) => {
    micro(t.price, `tiers[${i}].price`);
    if (i === r.tiers.length - 1) { if (t.upTo != null) throw new RangeError('price: the last tier must have no upTo, so that any amount has a price'); }
    else { whole(t.upTo, `tiers[${i}].upTo`, last + 1); last = t.upTo; }
  });
  micro(r.base, 'base'); micro(r.minimum, 'minimum');
  return r;
}

/** @returns {{units:number, total:number, decimals:number, currency:string, lines:object[]}} amounts in minor units */
export function price(rules, units) {
  const r = readRules(rules); whole(units, 'units');
  const dp = decimals(r.currency), toMinor = 10n ** BigInt(SCALE - dp);
  const fixed = (v) => halfUp(micro(v), toMinor);
  const lines = [{ kind: 'base', amount: Number(fixed(r.base)) }];
  const over = Math.max(0, units - r.included);
  const charge = (count, tier, from, to) => {
    const blocks = r.blocks === 'started' ? BigInt(Math.ceil(count / r.per)) * BigInt(r.per) : BigInt(count);
    const amount = halfUp(blocks * micro(tier.price), BigInt(r.per) * toMinor);
    lines.push({ kind: 'usage', units: count, billed: Number(blocks), price: tier.price, from, to, amount: Number(amount) });
  };
  if (over > 0) {
    if (r.mode === 'volume') {
      const tier = r.tiers.find((t) => t.upTo == null || units <= t.upTo);
      charge(over, tier, r.included, tier.upTo ?? null);
    } else {
      let from = r.included;
      for (const tier of r.tiers) {
        const to = tier.upTo ?? Infinity, count = Math.min(units, to) - from;
        if (count > 0) charge(count, tier, from, tier.upTo ?? null);
        from = Math.max(from, to);
        if (units <= to) break;
      }
    }
  }
  let total = lines.reduce((sum, l) => sum + l.amount, 0);
  const minimum = Number(fixed(r.minimum));
  if (total < minimum) { lines.push({ kind: 'minimum', amount: minimum - total }); total = minimum; }
  if (!Number.isSafeInteger(total)) throw new RangeError('price: the total is too large to print exactly');
  return { units, total, decimals: dp, currency: r.currency, lines };
}

/** Minor units to text, without going through a float. */
export function money(minor, currency = 'GBP', locale = 'en-GB') {
  const dp = decimals(currency), s = String(minor).padStart(dp + 1, '0');
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(dp ? `${s.slice(0, -dp)}.${s.slice(-dp)}` : s);
}

/** Splits an amount into the weights to show on the pan, largest first. What no weight covers is left over. */
export function weigh(units, sizes) {
  let left = units; const out = [];
  for (const size of [...sizes].sort((a, b) => b - a)) { const n = Math.floor(left / size); out.push([size, n]); left -= n * size; }
  return { counts: out, left };
}
