/** The sums behind the message box. No page needed, so they can be tested. Token counts are estimates. */

/** About four Latin characters to a token; Chinese, Japanese and Korean characters count one each. */
export function estimateTokens(text) {
  const wide = (String(text).match(/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/g) ?? []).length;
  return Math.ceil(wide + (String(text).length - wide) / 4);
}

const TEXT = /^(text\/|application\/(json|xml|x-ndjson|x-yaml|javascript|x-python|sql|toml|csv))/;
const ENDINGS = /\.(txt|md|csv|tsv|json|jsonl|yaml|yml|toml|xml|html|css|js|mjs|ts|tsx|jsx|py|rb|go|rs|java|c|h|cpp|sh|sql|log|ini|env\.example|ipynb)$/i;
export function fileKind({ name = '', type = '' }) {
  if (/^image\/(png|jpe?g|gif|webp)$/.test(type)) return 'image';
  if (type === 'application/pdf' || /\.pdf$/i.test(name)) return 'pdf';
  return TEXT.test(type) || ENDINGS.test(name) ? 'text' : 'other';
}

export function fileSize(bytes) {
  return bytes < 1024 ? `${bytes} B` : bytes < 1048576 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1048576).toFixed(1)} MB`;
}

/** An estimate is shown to three figures: 28,952 is "29,000", 93 is "93". */
export function rough(n) {
  if (n < 1000) return Math.round(n).toLocaleString('en-GB');
  const step = 10 ** (Math.floor(Math.log10(n)) - 2);
  return (Math.round(n / step) * step).toLocaleString('en-GB');
}

/**
 * What fits. `history` is oldest first. When the message and the room kept for the answer do not fit beside it,
 * the oldest messages are named as the ones to go; `fits` is false when even dropping them all is not enough.
 */
export function plan({ window = Infinity, history = [], files = 0, words = 0, reserve = 0 }) {
  const past = history.reduce((sum, m) => sum + m.tokens, 0);
  const own = files + words + reserve;
  let over = past + own - window;
  const drop = [];
  for (const m of history) {
    if (over <= 0) break;
    drop.push(m); over -= m.tokens;
  }
  const total = past + own;
  return { past, total, used: total / window, over: Math.max(0, total - window), drop, fits: own <= window };
}

/** Money for what goes in, and the most it can come to with the answer. Prices are per million tokens, from you. */
export function cost(input, output, price) {
  if (!price || !(price.inputPerMillion >= 0)) return null;
  const into = input * price.inputPerMillion / 1e6;
  return { input: into, most: into + output * (price.outputPerMillion ?? 0) / 1e6 };
}

export function money(value, currency = 'USD') {
  const f = new Intl.NumberFormat('en-US', { style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return value > 0 && value < 0.01 ? `under ${f.format(0.01)}` : f.format(value);
}
