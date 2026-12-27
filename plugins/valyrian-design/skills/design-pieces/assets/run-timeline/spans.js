/**
 * Turns recorded spans into rows. Two shapes are read:
 *   plain:          { id, parent?, name, start, end?, kind?, status?, attributes? }  (times in ms, or ISO strings)
 *   OpenTelemetry:  { spanId, parentSpanId?, name, startTimeUnixNano, endTimeUnixNano, status: { code }, attributes: [{ key, value }] }
 *                   or a whole OTLP/JSON export ({ resourceSpans: [...] }).
 * Cost has no agreed attribute name: it is read from cost_usd, gen_ai.usage.cost or llm.cost.total.
 */
const first = (o, ...keys) => { for (const k of keys) if (o[k] !== undefined && o[k] !== null && o[k] !== '') return o[k]; };

const otlpValue = (v = {}) => first(v, 'stringValue', 'doubleValue', 'boolValue') ?? (v.intValue !== undefined ? Number(v.intValue) : undefined)
  ?? v.arrayValue?.values?.map(otlpValue) ?? (v.kvlistValue ? attributesOf(v.kvlistValue.values) : undefined);
const attributesOf = (a) => (Array.isArray(a) ? Object.fromEntries(a.map((x) => [x.key, otlpValue(x.value)])) : (a ?? {}));

const nano = (v) => (v === undefined || v === null || v === '' || v === '0' || v === 0 ? undefined : Number(BigInt(v) / 1000n) / 1000);
const time = (v) => (typeof v === 'string' && !/^\d+(\.\d+)?$/.test(v) ? Date.parse(v) : v === undefined || v === null ? undefined : Number(v));

function kindOf(kind, a) {
  if (typeof kind === 'string' && ['model', 'tool', 'retrieval', 'agent', 'step'].includes(kind)) return kind;
  const k = String(a['openinference.span.kind'] ?? '').toUpperCase(), op = String(a['gen_ai.operation.name'] ?? '');
  if (k === 'LLM' || /^(chat|text_completion|generate_content)$/.test(op)) return 'model';
  if (k === 'TOOL' || op === 'execute_tool') return 'tool';
  if (k === 'RETRIEVER' || k === 'EMBEDDING' || /retriev|embedding/.test(op)) return 'retrieval';
  if (k === 'AGENT' || /agent|workflow/.test(op)) return 'agent';
  return 'step';
}

const number = (v) => (Number.isFinite(Number(v)) && v !== '' && v !== null ? Number(v) : undefined);
const text = (v) => (v === undefined || v === null ? undefined : typeof v === 'string' ? v : JSON.stringify(v, null, 1));

export function toSpans(input = []) {
  const raw = Array.isArray(input) ? input
    : (input.resourceSpans ?? []).flatMap((r) => (r.scopeSpans ?? r.instrumentationLibrarySpans ?? []).flatMap((s) => s.spans ?? []));
  const spans = raw.map((s, i) => {
    const attributes = attributesOf(s.attributes);
    const code = s.status?.code;
    const failed = s.status === 'error' || code === 2 || code === 'STATUS_CODE_ERROR' || code === 'ERROR';
    const start = 'startTimeUnixNano' in s ? nano(s.startTimeUnixNano) : time(s.start);
    const end = 'startTimeUnixNano' in s ? nano(s.endTimeUnixNano) : time(s.end);
    return {
      id: String(s.id ?? s.spanId ?? i), parent: first(s, 'parent', 'parentSpanId') !== undefined ? String(first(s, 'parent', 'parentSpanId')) : null,
      name: String(s.name ?? 'span'), start: start ?? 0, end, kind: kindOf(s.kind, attributes),
      status: failed ? 'error' : end === undefined || s.status === 'running' ? 'running' : 'ok',
      error: failed ? String(s.error ?? s.status?.message ?? attributes['error.message'] ?? attributes['error.type'] ?? 'Failed') : undefined,
      cost: number(first(attributes, 'cost_usd', 'gen_ai.usage.cost', 'llm.cost.total')),
      tokensIn: number(first(attributes, 'gen_ai.usage.input_tokens', 'llm.token_count.prompt', 'tokens_in')),
      tokensOut: number(first(attributes, 'gen_ai.usage.output_tokens', 'llm.token_count.completion', 'tokens_out')),
      input: text(first(attributes, 'input', 'input.value', 'gen_ai.input.messages', 'gen_ai.tool.call.arguments')),
      output: text(first(attributes, 'output', 'output.value', 'gen_ai.output.messages', 'gen_ai.tool.call.result')),
      retryOf: first(attributes, 'retry_of'),
    };
  });
  const t0 = spans.reduce((m, s) => Math.min(m, s.start), Infinity);
  const last = spans.reduce((m, s) => Math.max(m, s.end ?? s.start), t0);
  for (const s of spans) { s.start -= t0; s.end = Math.max(s.start, (s.end ?? last) - t0); }
  return spans;
}

const sum = (list, key) => list.reduce((n, x) => (x[key] === undefined ? n : (n ?? 0) + x[key]), undefined);

/** One node per row: retries are one row with several attempts, long runs of the same call are folded. */
export function buildTree(spans, { fold = 8 } = {}) {
  const ids = new Set(spans.map((s) => s.id)), kids = new Map();
  for (const s of spans) {
    const p = s.parent !== null && ids.has(s.parent) && s.parent !== s.id ? s.parent : null;
    if (!kids.has(p)) kids.set(p, []);
    kids.get(p).push(s);
  }
  const seen = new Set();
  const make = (list, parent) => {
    const nodes = [], open = new Map();
    for (const s of [...list].sort((a, b) => a.start - b.start || a.end - b.end)) {
      if (seen.has(s.id)) continue;
      seen.add(s.id);
      const before = open.get(s.name);
      const retry = before && ((s.retryOf !== undefined && before.attempts.some((a) => a.id === String(s.retryOf))) || (before.status === 'error' && s.start >= before.end));
      if (retry) {
        before.attempts.push(s);
        before.end = s.end; before.status = s.status; before.id = s.id;
      } else {
        const node = { ...s, attempts: [s], parentNode: parent, sources: [] };
        nodes.push(node); open.set(s.name, node);
      }
    }
    for (const n of nodes) {
      n.children = make(n.attempts.flatMap((a) => kids.get(a.id) ?? []), n);
      for (const key of ['cost', 'tokensIn', 'tokensOut']) {
        const own = sum(n.attempts, key), below = sum(n.children, key);
        n[key] = own === undefined ? below : below === undefined ? own : Math.max(own, below); // never counted twice
      }
      n.failed = n.attempts.filter((a) => a.status === 'error').length;
    }
    return foldRuns(nodes, parent, fold);
  };
  // Spans whose parents point at each other would never be reached from the top: treat them as roots.
  const roots = make(kids.get(null) ?? [], null);
  const lost = spans.filter((s) => !seen.has(s.id));
  return lost.length ? [...roots, ...make(lost, null)] : roots;
}

function foldRuns(nodes, parent, fold) {
  const out = [];
  for (let i = 0; i < nodes.length;) {
    let j = i;
    const plain = (n) => !n.children.length && !n.failed && n.name === nodes[i].name;
    while (j < nodes.length && plain(nodes[j])) j++;
    if (j - i >= fold) {
      const run = nodes.slice(i, j);
      const group = { id: `fold:${run[0].id}`, name: run[0].name, kind: run[0].kind, start: run[0].start, end: run.reduce((m, n) => Math.max(m, n.end), 0), status: run.some((n) => n.status === 'running') ? 'running' : 'ok', attempts: [], failed: 0, many: run.length, children: run, parentNode: parent, cost: sum(run, 'cost'), tokensIn: sum(run, 'tokensIn'), tokensOut: sum(run, 'tokensOut') };
      for (const n of run) n.parentNode = group;
      out.push(group);
      i = j;
    } else out.push(nodes[i++]);
  }
  return out;
}

export function walk(nodes, visit, depth = 0) { for (const n of nodes) { visit(n, depth); walk(n.children, visit, depth + 1); } }

/** Which groups start open: all of a short run; in a long one only those that hold a failure or something running. */
export function startOpen(tree, limit = 40) {
  let count = 0;
  walk(tree, () => count++);
  const open = new Set();
  const visit = (n) => {
    const hot = n.children.map(visit).some(Boolean);
    if (n.children.length && (hot || (count <= limit && !n.many))) open.add(n.id);
    return hot || n.failed > 0 || n.status === 'running';
  };
  tree.forEach(visit);
  return open;
}

export function rows(tree, open) {
  const out = [];
  const add = (nodes, depth) => nodes.forEach((n, i) => {
    out.push({ node: n, depth, last: i === nodes.length - 1 });
    if (open.has(n.id)) add(n.children, depth + 1);
  });
  add(tree, 0);
  return out;
}

export function leaves(tree) { const out = []; walk(tree, (n) => { if (!n.children.length) out.push(n); }); return out; }
export const longest = (tree, n = 3) => leaves(tree).sort((a, b) => b.end - b.start - (a.end - a.start) || a.start - b.start).slice(0, n);

/**
 * How much earlier the run would have ended had a retried step worked first time. Steps running alongside still
 * have to finish; steps that began after it are assumed to have been waiting for it. That is an inference from
 * timing, not something the trace records.
 */
export function retryCost(tree, node) {
  if (node.attempts.length < 2) return 0;
  const final = node.attempts.at(-1);
  let cur = node, newEnd = node.start + (final.end - final.start), saved = 0;
  for (;;) {
    const level = cur.parentNode ? cur.parentNode.children : tree;
    const alongside = level.reduce((m, s) => (s !== cur && s.start < cur.end ? Math.max(m, s.end) : m), 0);
    saved = Math.max(0, cur.end - Math.max(newEnd, alongside));
    if (!cur.parentNode || !saved) return saved;
    cur = cur.parentNode; newEnd = cur.end - saved;
  }
}

/** The retried step that made the run longest, or null. */
export function finding(tree) {
  let best = null;
  walk(tree, (node) => { const saved = retryCost(tree, node); if (saved > (best?.saved ?? 0)) best = { node, saved }; });
  return best;
}

export function totals(tree) {
  let end = 0;
  walk(tree, (n) => { end = Math.max(end, n.end); });
  const cost = sum(tree, 'cost'), inT = sum(tree, 'tokensIn'), outT = sum(tree, 'tokensOut');
  return { duration: end, cost, tokens: inT === undefined && outT === undefined ? undefined : (inT ?? 0) + (outT ?? 0) };
}

/** Money is booked when a call ends. Returns [time, total] steps. */
export function spendCurve(tree) {
  let total = 0;
  const booked = [];
  // A parent can cost more than the calls inside it. The difference is booked when the parent ends.
  walk(tree, (n) => {
    const own = (n.cost ?? 0) - n.children.reduce((s, c) => s + (c.cost ?? 0), 0);
    if (own > 1e-12) booked.push([n.end, own]);
  });
  return booked.sort((a, b) => a[0] - b[0]).map(([end, cost]) => [end, (total += cost)]);
}

/** Where each row sits when width means money: calls laid end to end, in the order they began. */
export function costLayout(tree) {
  const at = new Map();
  let x = 0;
  const place = (n) => {
    const from = x;
    if (n.children.length) { [...n.children].sort((a, b) => a.start - b.start).forEach(place); x = Math.max(x, from + (n.cost ?? 0)); }
    else x += n.cost ?? 0;
    at.set(n.id, [from, x]);
  };
  tree.forEach(place);
  return { at, total: x };
}
