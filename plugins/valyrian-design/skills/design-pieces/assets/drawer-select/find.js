// Matching, apart from the page so it can be tested. Accents and capitals never get in the way.
export const fold = (s) => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('en').trim();

/** Every typed word must appear somewhere in the label. */
export function matches(label, query) {
  const text = fold(label);
  return fold(query).split(/\s+/).every((word) => text.includes(word));
}

/** Type-ahead as in a native select: the next label starting with what was typed; one letter repeated steps on. */
export function typeahead(labels, typed, from = -1, skip = () => false) {
  const q = fold(typed);
  if (!q) return -1;
  const same = [...q].every((c) => c === q[0]), needle = same ? q[0] : q, start = same ? from + 1 : Math.max(from, 0);
  for (let k = 0; k < labels.length; k++) {
    const i = (start + k) % labels.length;
    if (!skip(i) && fold(labels[i]).startsWith(needle)) return i;
  }
  return -1;
}
