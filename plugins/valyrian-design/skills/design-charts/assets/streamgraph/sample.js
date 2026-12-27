// Sample data from a seeded generator. It describes no real helpdesk.
import { rng } from '../_ml-shared/stats.js';

export function generate(seed = 18) {
  const random = rng(seed);
  const periods = Array.from({ length: 24 }, (_, i) => `${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][i % 12]} ${25 + Math.floor(i / 12)}`);
  const make = (f) => periods.map((_, i) => Math.max(0, Math.round(f(i) * (0.92 + random() * 0.16))));
  const bump = (i, at, width) => Math.exp(-(((i - at) / width) ** 2));
  return {
    kicker: 'What people ask the assistant about, month by month · sample data',
    unit: 'questions',
    periods,
    series: [
      { name: 'Accounts', values: make((i) => 520 - 6 * i) },
      { name: 'Delivery', values: make((i) => 330 + 260 * bump(i, 11, 1.6) + 290 * bump(i, 23, 1.6)) },
      { name: 'Returns', values: make((i) => 190 + 220 * bump(i, 12.3, 1.5) + 90 * bump(i, 0, 1.5)) },
      { name: 'Writing help', values: make((i) => 40 + 760 / (1 + Math.exp(-(i - 14) / 3))) },
      { name: 'Billing', values: make(() => 210) },
      { name: 'Everything else', values: make((i) => 150 + 2 * i) },
    ],
    note: 'Sample data from a seeded generator. A stream shows the mix and the total, but a band’s height is hard to compare from month to month: switch to shares, or read the table.',
  };
}
