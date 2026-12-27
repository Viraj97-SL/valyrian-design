/** What the drawer shows and sends, with no DOM. A note: { id, text, group?, source?, paused?, used?, conflictsWith?, tokens?, correctedFrom? } */
const fold = (s) => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').toLowerCase();

export function search(notes, query) {
  const terms = fold(query).split(/\s+/).filter(Boolean);
  if (!terms.length) return notes;
  return notes.filter((n) => { const hay = fold(`${n.text} ${n.source?.quote ?? ''} ${n.group ?? ''}`); return terms.every((t) => hay.includes(t)); });
}

/** What goes with each message. Tokens are the server's own count when given, else about one for four characters. */
export function sent(notes) {
  const live = notes.filter((n) => !n.paused);
  return { count: live.length, tokens: live.reduce((sum, n) => sum + (n.tokens ?? Math.ceil(n.text.length / 4)), 0), estimated: live.some((n) => n.tokens === undefined) };
}

export function correct(notes, id, text) {
  const next = String(text ?? '').trim();
  return notes.map((n) => (n.id === id && next && next !== n.text ? { ...n, text: next, correctedFrom: n.correctedFrom ?? n.text, tokens: undefined } : n));
}

/** The note this one says it disagrees with, if that one is still here. Only the note that says so is marked. */
export function clash(notes, note) {
  return note.conflictsWith === undefined ? undefined : notes.find((o) => o.id !== note.id && o.id === note.conflictsWith);
}

export function groups(notes, fallback = 'About you and your work') {
  const out = new Map();
  const put = (name, n) => { if (!out.has(name)) out.set(name, []); out.get(name).push(n); };
  for (const n of notes) if (n.used) put('Used in the last reply', n);
  for (const n of notes) if (!n.used) put(n.group ?? fallback, n);
  return [...out];
}
