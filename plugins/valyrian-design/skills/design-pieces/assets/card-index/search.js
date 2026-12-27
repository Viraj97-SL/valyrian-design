/** Search over questions and answers. No DOM. */
export const fold = (s) => String(s).normalize('NFD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss').toLowerCase();

/** True when every word of the query is somewhere in the text, whatever its case or accents. */
export function matches(text, query) {
  const hay = fold(text);
  return fold(query).split(/\s+/).filter(Boolean).every((w) => hay.includes(w));
}

/** A safe id from a question, unique among `taken`. */
export function slug(text, taken = new Set()) {
  const base = fold(text).replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'card';
  let id = base;
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
  taken.add(id);
  return id;
}
