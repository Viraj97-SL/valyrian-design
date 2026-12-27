// Sample data from a seeded generator. The tickets are invented; no real embedding model made this map.
import { rng } from '../_ml-shared/stats.js';

// name, covered by a help article, share, centre, spread, sentences
const GROUPS = [
  ['Password resets', true, 0.2, [20, 74], [7.5, 5.5], ['I cannot sign in after changing my phone', 'The reset link says it has expired', 'No password email has arrived', 'My account is locked after three tries']],
  ['Late deliveries', true, 0.17, [106, 80], [9.5, 5], ['My parcel has not moved since Monday', 'Tracking says delivered but nothing came', 'Can you tell me when it will arrive', 'The courier left no note']],
  ['Billing questions', true, 0.14, [26, 22], [8, 6], ['I was charged twice this month', 'Where can I download an invoice', 'Why did the price change', 'The card on file is old']],
  ['Damaged items', true, 0.09, [122, 30], [6.5, 6], ['The mug arrived cracked', 'One leg of the stool is missing', 'The box was wet through', 'The lid does not fit']],
  ['Gift card refunds', false, 0.27, [72, 49], [8.5, 7], ['Can the refund go to my card, not a gift card', 'I never asked for store credit', 'The gift card code does not work', 'How do I turn this credit back into money']],
  ['Other', true, 0.13, [70, 50], [34, 19], ['Do you sell spare parts', 'Can I change the address', 'Is this item coming back', 'Where is your shop']],
];

export function generate(seed = 12) {
  const random = rng(seed);
  const gauss = () => Math.sqrt(-2 * Math.log(random() || 1e-12)) * Math.cos(2 * Math.PI * random());
  const points = [];
  GROUPS.forEach(([, , share, [cx, cy], [sx, sy], texts], g) => {
    for (let i = 0; i < Math.round(share * 1500); i++) {
      points.push([Math.round((cx + sx * gauss()) * 10) / 10, Math.round((cy + sy * gauss()) * 10) / 10, g, Math.floor(random() * texts.length)]);
    }
  });
  return {
    kicker: 'New support tickets, mapped by meaning · sample data',
    item: 'ticket',
    items: 'tickets',
    gap: 'no help article',
    groups: GROUPS.map(([name, covered, , , , texts]) => ({ name, covered, texts, unnamed: name === 'Other' })),
    points,
    note: 'Sample data from a seeded generator. Nearby dots mean similar wording. Distances and island sizes on a map like this are rough: count the tickets, do not measure the land.',
  };
}
