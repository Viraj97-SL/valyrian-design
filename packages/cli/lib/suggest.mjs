// Fits pieces, themes and templates to a trade and a task, using only what their metadata says.
import { PIECE_USE, words } from './catalog.mjs';

// Words people use for a trade, mapped to words our metadata uses.
const TRADES = {
  dentist: ['clinic', 'booking'], doctor: ['clinic', 'booking'], physio: ['clinic', 'booking'], salon: ['booking'], hairdresser: ['booking'],
  cafe: ['restaurant', 'menu', 'coffee'], coffee: ['restaurant', 'coffee'], bar: ['restaurant'], bakery: ['restaurant', 'shop'], chef: ['restaurant'],
  lawyer: ['law'], solicitor: ['law'], accountant: ['finance'], bank: ['finance'],
  hotel: ['hotel', 'booking'], estate: ['property'], realtor: ['property'], musician: ['music'], band: ['music'], photographer: ['portfolio', 'photography'],
  designer: ['portfolio', 'studio'], developer: ['developer', 'portfolio'], teacher: ['course', 'learning'], school: ['course', 'learning'],
  ngo: ['charity', 'campaign'], startup: ['saas', 'product'], software: ['saas', 'product'], store: ['shop'], retailer: ['shop'], boutique: ['fashion', 'shop'],
};
// Words in a task, mapped to the kind of piece that does that job.
const JOBS = {
  Button: ['button', 'submit', 'send', 'confirm', 'buy', 'checkout', 'basket', 'toggle', 'switch', 'contact', 'knock'],
  Navigation: ['navigation', 'navigate', 'nav', 'menu', 'tab', 'section'],
  Loader: ['loading', 'loader', 'wait', 'waiting', 'progress', 'upload'],
  Input: ['input', 'form', 'search', 'sign', 'signature', 'slider', 'timer', 'code', 'field'],
  Card: ['card', 'price', 'pricing', 'member', 'membership', 'letter', 'invitation'],
  Text: ['headline', 'heading', 'title', 'lettering', 'word', 'text'],
  Background: ['background', 'hero', 'ambient', 'backdrop'],
  '3D': ['chart', 'graph', 'data', 'audio', 'player', 'globe', 'map', 'object', 'showcase', 'product'],
};

export function suggest(items, { trade, task, limit = 5 }) {
  const taskWords = words(task);
  const trades = words(trade).flatMap((w) => [[w, w], ...(TRADES[w] ?? []).map((t) => [t, `${t} (from "${w}")`])]);
  const jobs = Object.entries(JOBS).map(([category, list]) => [category, taskWords.filter((w) => list.includes(w))]).filter(([, hit]) => hit.length);
  const ranked = [...items.values()].map((item) => {
    const fields = [['title', words(`${item.id} ${item.title}`), 3], ['tags', words((item.tags ?? []).join(' ')), 4], ['intended use', words(item.use ?? ''), 3], ['job', words(item.job ?? ''), 4], ['description', words(item.what ?? ''), 1]];
    let score = 0;
    const reasons = [];
    const match = (word, shown, boost) => {
      const hits = fields.filter(([, list]) => list.includes(word));
      if (!hits.length) return;
      score += boost * hits.reduce((n, [, , weight]) => n + weight, 0);
      reasons.push(`${shown} is in its ${hits.map(([name]) => name).join(', ')}`);
    };
    for (const [w, shown] of trades) match(w, shown, 2);
    for (const w of new Set(taskWords)) match(w, w, 1);
    if (item.kind === 'piece') for (const [category, hit] of jobs) if (item.category === category) { score += 8; reasons.push(`it is a ${category} piece, which suits "${hit.join(' ')}"`); }
    return { id: item.id, kind: item.kind, category: item.category, ...(item.job && { job: item.job }), title: item.title, about: item.use ?? item.what ?? '', score, reasons };
  }).filter((r) => r.score > 0).sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  const of = (kind) => ranked.filter((r) => r.kind === kind).slice(0, limit).map(({ score: _, ...r }) => r);
  return { pieces: of('piece'), templates: of('template'), themes: of('theme'), note: PIECE_USE };
}
