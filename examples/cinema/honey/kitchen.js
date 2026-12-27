'use strict';
/* The page's sums, kept apart so that they can be tested (node --test kitchen.test.mjs).
   Every honey, flower month and price here is sample data. */
(root => {
  const HONEYS = [
    { id: 'blossom', name: 'Spring Blossom', months: [4, 5], price: [5.5, 7.5, 13], colour: '#f2c14e',
      taste: 'Pale and gentle, with a fresh, green edge. It gives way to whatever it sits on.' },
    { id: 'lime', name: 'Lime Tree', months: [6, 7], price: [6, 8.5, 15], colour: '#e3a62c',
      taste: 'Bright and a little minty. It stays clear and tidy in a hot drink.' },
    { id: 'meadow', name: 'Summer Meadow', months: [6, 7, 8], price: [5.5, 8, 14], colour: '#cf8417',
      taste: 'Round and golden, many flowers at once. The one for toast.' },
    { id: 'heather', name: 'Heather', months: [8, 9], price: [7.5, 10.5, 19], colour: '#9a4f0c',
      taste: 'Deep, thick and slightly bitter. It holds its own in baking and on strong cheese.' }
  ];
  const PICK = {
    light: { bread: 'blossom', tea: 'lime', cook: 'blossom' },
    middle: { bread: 'meadow', tea: 'lime', cook: 'meadow' },
    deep: { bread: 'heather', tea: 'meadow', cook: 'heather' }
  };
  const SIZES = ['227 g', '340 g', '680 g'];
  const MAX_JARS = 12, MAX_SPOONS = 32;
  const whole = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.round(Number(v)) || lo));
  const recommend = (strength, use) => HONEYS.find(h => h.id === PICK[strength][use]);
  const total = (honey, size, jars) => honey.price[size] * whole(jars, 1, MAX_JARS);
  const money = v => '£' + v.toFixed(2);
  /* to the nearest quarter spoon, written as a kitchen would write it */
  const spoons = v => {
    const q = Math.round(v * 4), n = Math.floor(q / 4), part = ['', '¼', '½', '¾'][q % 4];
    return n ? `${n}${part}` : part || '0';
  };
  /* Kitchen rule of thumb, by volume: three parts honey for four of sugar; take out one spoon of
     liquid for every four of honey; a quarter teaspoon of bicarbonate for every 16 spoons of honey. */
  const convert = sugar => {
    const s = whole(sugar, 1, MAX_SPOONS), honey = s * .75;
    return { sugar: s, honey, less: honey / 4, soda: honey / 64 };
  };
  root.Kitchen = { HONEYS, SIZES, MAX_JARS, MAX_SPOONS, recommend, total, money, spoons, convert, whole };
})(globalThis);
