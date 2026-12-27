// Sample data from a seeded generator. It describes no real training run.
import { rng } from '../_ml-shared/stats.js';

export function generate(seed = 11) {
  const random = rng(seed);
  const gauss = () => Math.sqrt(-2 * Math.log(random() || 1e-12)) * Math.cos(2 * Math.PI * random());
  const every = 100, end = 60000, restart = 42000;
  const steps = Array.from({ length: end / every + 1 }, (_, i) => i * every);

  const run = (name, role, curve, spikeSeed) => ({
    name,
    role,
    seeds: Array.from({ length: 5 }, (_, k) => {
      const offset = gauss() * 0.014;
      let drift = 0;
      return steps.map((s) => {
        drift = 0.93 * drift + gauss() * 0.006;
        let v = curve(s) + offset + drift + gauss() * 0.012 * (1 + 2 * Math.exp(-s / 8000));
        // One seed of one run hits a bad batch: a short, tall spike that smoothing can hide.
        if (k === spikeSeed && s >= 27300 && s <= 27500) v += s === 27400 ? 0.62 : 0.24;
        return Math.round(v * 1000) / 1000;
      });
    }),
  });

  const base = (s) => 2.0 + 2.25 * Math.exp(-s / 4200) + 0.55 * Math.exp(-s / 26000) - 0.12 * (s / end);
  const fast = (s) => {
    const before = 1.9 + 2.3 * Math.exp(-s / 3600) + 0.55 * Math.exp(-s / 24000) - 0.10 * (s / end);
    if (s < restart) return before;
    const t = s - restart;
    const jump = 0.52 * (1 - Math.exp(-t / 250)) * Math.exp(-t / 3600);
    return before + jump + 0.135 * (1 - Math.exp(-t / 900));
  };

  return {
    kicker: 'Validation loss · sample data',
    unit: 'loss',
    steps,
    events: [{ step: restart, label: 'Learning rate restarted' }],
    runs: [run('Kestrel', 'hero', fast, 2), run('Heron', 'baseline', base, -1)],
    note: 'Sample data from a seeded generator. Five seeds per run, logged every 100 steps. Bands run from the lowest seed to the highest.',
  };
}
