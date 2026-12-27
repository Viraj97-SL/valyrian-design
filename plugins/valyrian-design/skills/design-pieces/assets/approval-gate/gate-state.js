/**
 * The rules of the gate, with no DOM. The page is not the authority: the server must check the
 * request id, its version and the expiry again before it changes anything.
 */
export const toTime = (v) => (v === undefined || v === null ? undefined : typeof v === 'number' ? v : Date.parse(v));

export function expiry(request, now) {
  const at = toTime(request.expiresAt) ?? (Number.isFinite(request.expiresIn) ? now + request.expiresIn * 1000 : undefined);
  if (at === undefined) return null;
  if (Number.isNaN(at)) return { at: now, from: now - 1 }; // a date that cannot be read expires at once
  return { at, from: toTime(request.createdAt) ?? now };
}

export const clock = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return s >= 3600 ? `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Changes whose value now is not the value they were proposed against. `current` maps change id to value. */
export function staleChanges(changes = [], current = {}) {
  return changes.filter((c) => c.id !== undefined && Object.hasOwn(current, c.id) && String(current[c.id]) !== String(c.before)).map((c) => ({ ...c, now: current[c.id] }));
}

export const OPEN = new Set(['waiting', 'failed']);

/** What a press may do. Refusing is always safe while the question is open or the data has moved. */
export function may(state, decision) {
  if (decision === 'refuse') return OPEN.has(state) || state === 'stale';
  return OPEN.has(state);
}

export function payload(request, decision, now, reason) {
  return {
    id: request.id, version: request.version, decision, at: new Date(now).toISOString(),
    ...(decision === 'refuse' ? { reason } : {}),
    ...(decision === 'allow_always' ? { scope: request.always?.scope ?? request.always?.covers } : {}),
  };
}
