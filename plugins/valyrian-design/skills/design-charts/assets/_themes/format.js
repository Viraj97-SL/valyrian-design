// Numbers as they should read: compact, true minus sign, no false precision.
const MINUS = '\u2212';
const compact = new Intl.NumberFormat('en-GB', { notation: 'compact', maximumSignificantDigits: 3 });
const plain = new Intl.NumberFormat('en-GB', { maximumSignificantDigits: 3 });

export function number(value) {
  if (!Number.isFinite(value)) return 'no reading';
  const text = (Math.abs(value) >= 10000 ? compact : Math.abs(value) >= 1000 ? new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 }) : plain).format(Math.abs(value));
  return value < 0 && text !== '0' ? MINUS + text : text;
}

export const money = (value, symbol = '$') => (Number.isFinite(value) ? `${value < 0 ? MINUS : ''}${symbol}${number(Math.abs(value))}` : 'no reading');
export const millis = (ms) => (!Number.isFinite(ms) ? 'no reading' : ms >= 1000 ? `${plain.format(ms / 1000)}\u2009s` : `${plain.format(ms)}\u2009ms`);
