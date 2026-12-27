// Where the money goes: a Sankey drawn as an engraving, with the finding's path in red ink.
import * as echarts from '../_vendor/echarts/dist/token-cost-sankey.js';
import { createChart, escapeHtml } from '../_themes/kit.js';
import { money } from '../_themes/format.js';

/** Share of each pattern tile that carries ink; the contrast test mixes colours by it. */
export const COVER = { plain: 5 / 7, marked: 6 / 7 };

export function clean(raw) {
  if (!Array.isArray(raw?.links)) throw new Error('Expected a list of links.');
  const links = raw.links.filter((l) => l && l.source && l.target && Number.isFinite(l.value) && l.value > 0);
  if (!links.length) return null;
  const next = new Map();
  for (const l of links) next.set(l.source, [...(next.get(l.source) ?? []), l.target]);
  const state = new Map();
  const walk = (node) => {
    if (state.get(node) === 1) throw new Error('Links must not loop back.');
    if (state.has(node)) return;
    state.set(node, 1);
    (next.get(node) ?? []).forEach(walk);
    state.set(node, 2);
  };
  [...next.keys()].forEach(walk);
  return { ...raw, links };
}

export function flows(links) {
  const into = new Map();
  const out = new Map();
  for (const l of links) {
    into.set(l.target, (into.get(l.target) ?? 0) + l.value);
    out.set(l.source, (out.get(l.source) ?? 0) + l.value);
  }
  const names = [...new Set(links.flatMap((l) => [l.source, l.target]))];
  const total = names.filter((n) => !into.has(n)).reduce((s, n) => s + out.get(n), 0);
  const leaves = names.filter((n) => !out.has(n)).map((name) => ({ name, value: into.get(name) })).sort((a, b) => b.value - a.value);
  return { names, total, leaves, value: (n) => Math.max(into.get(n) ?? 0, out.get(n) ?? 0) };
}

/** Indexes of the links that lead to `end`, however far back. */
export function pathTo(links, end) {
  const wanted = new Set([end]);
  const found = new Set();
  for (let grew = true; grew;) {
    grew = false;
    links.forEach((l, i) => {
      if (found.has(i) || !wanted.has(l.target)) return;
      found.add(i);
      wanted.add(l.source);
      grew = true;
    });
  }
  return found;
}

const percent = (v, total) => `${Math.round((v / total) * 100)}%`;

export function finding(data) {
  const { total, leaves } = flows(data.links);
  const [top, second] = leaves;
  const what = data.phrases?.[top.name] ?? top.name;
  if (leaves.length === 1) return `All ${money(total, data.currency)} of spend goes to ${what}`;
  if (second.value === top.value) return `${top.name} and ${second.name} cost the most, ${percent(top.value, total)} of spend each`;
  return `${percent(top.value, total)} of spend is ${what}`;
}

function describe(data) {
  const { total } = flows(data.links);
  return {
    finding: finding(data),
    subtitle: `${data.period ? `${data.period}: ` : ''}${money(total, data.currency)} of model spend, from the feature that asked for it to what the tokens were. The path named above is in red.`,
    table: {
      caption: 'Every flow',
      columns: ['From, to', 'Spend', 'Share of all'],
      rows: data.links.map((l) => [`${l.source} to ${l.target}`, money(l.value, data.currency), percent(l.value, total)]),
    },
  };
}

/** A tile of ruled lines, as an engraver would shade a ribbon. */
function engrave(colour, cover, doc) {
  const tile = doc.createElement('canvas');
  tile.width = 12;
  tile.height = 7;
  const g = tile.getContext('2d');
  g.fillStyle = colour;
  g.fillRect(0, 0, 12, Math.round(7 * cover));
  return { image: tile, repeat: 'repeat', scaleX: 0.5, scaleY: 0.5 };
}

function option(data, { t }) {
  const doc = globalThis.document;
  const { names, total, leaves, value } = flows(data.links);
  const marked = pathTo(data.links, leaves[0].name);
  const hot = new Set([...marked].flatMap((i) => [data.links[i].source, data.links[i].target]));
  const fill = { plain: engrave(t.ink, COVER.plain, doc), marked: engrave(t.accent, COVER.marked, doc) };
  const end = leaves[0].name;
  const sources = new Set(data.links.map((l) => l.source));
  const targets = new Set(data.links.map((l) => l.target));
  return {
    series: [{
      type: 'sankey', left: 132, right: 184, top: 8, bottom: 8, nodeWidth: 11, nodeGap: 24,
      nodeAlign: 'left', layoutIterations: 0, draggable: false,
      // the other ribbons step back; every name stays as it was
      emphasis: { focus: 'trajectory' }, blur: { lineStyle: { opacity: 0.35 }, itemStyle: { opacity: 0.35 }, label: { opacity: 1 } },
      data: names.map((name) => ({
        name,
        itemStyle: { color: hot.has(name) ? t.accent : t.ink, borderWidth: 0 },
        label: {
          // the first column is labelled in its own margin
          position: targets.has(name) ? 'right' : 'left', distance: 9, align: targets.has(name) ? 'left' : 'right',
          ...(targets.has(name) && sources.has(name) ? { backgroundColor: t.surfaces[1], borderColor: t.muted, borderWidth: 0.6, padding: [3, 8] } : {}),
          formatter: () => `{n|${name}}\n{v|${percent(value(name), total)}  ${money(value(name), data.currency)}}`,
          rich: {
            n: { fontFamily: t.fonts.display, fontSize: name === end ? 23 : 19, fontStyle: 'italic', color: name === end ? t.accent : t.ink, lineHeight: 24 },
            v: { fontFamily: t.fonts.text, fontSize: name === end ? 20 : 17, fontWeight: name === end ? 700 : 400, color: name === end ? t.accent : t.muted, lineHeight: 21 },
          },
        },
      })),
      links: data.links.map((l, i) => ({ ...l, lineStyle: { color: fill[marked.has(i) ? 'marked' : 'plain'], opacity: 1, curveness: 0.5 } })),
    }],
    tooltip: {
      trigger: 'item', confine: true, backgroundColor: t.surfaces[1], borderColor: t.muted, textStyle: { color: t.ink, fontFamily: t.fonts.text, fontSize: 16 },
      formatter: (p) => escapeHtml(p.dataType === 'edge'
        ? `${p.data.source} to ${p.data.target}: ${money(p.data.value, data.currency)}, ${percent(p.data.value, total)}`
        : `${p.name}: ${money(value(p.name), data.currency)}, ${percent(value(p.name), total)}`),
    },
  };
}

/** The two ends of the flows, each ranked: what the money bought, and which feature spent it. */
export function ranked(links) {
  const { leaves, total } = flows(links);
  const targets = new Set(links.map((l) => l.target));
  const spent = new Map();
  for (const l of links) if (!targets.has(l.source)) spent.set(l.source, (spent.get(l.source) ?? 0) + l.value);
  return { total, leaves, sources: [...spent].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value) };
}

// On a phone a ribbon has no room for its name, so the same figures become two ranked lists.
function list(data, { plot }) {
  const doc = plot.ownerDocument;
  const { total, leaves, sources } = ranked(data.links);
  const box = doc.createElement('div');
  for (const [title, rows, lead] of [['What the money bought', leaves, leaves[0].name], ['Which feature spent it', sources, null]]) {
    const heading = box.appendChild(doc.createElement('h3'));
    heading.textContent = title;
    heading.style.cssText = 'font-size:1.05rem;margin:.6rem 0 0;font-weight:600';
    const ul = box.appendChild(doc.createElement('ul'));
    ul.className = 'vc-list';
    for (const row of rows) {
      const li = ul.appendChild(doc.createElement('li'));
      li.dataset.name = row.name;
      if (row.name === lead) li.className = 'vc-lead';
      const line = li.appendChild(doc.createElement('span'));
      line.className = 'vc-row';
      line.appendChild(doc.createElement('span')).textContent = row.name;
      line.appendChild(doc.createElement('span')).textContent = `${percent(row.value, total)}  ${money(row.value, data.currency)}`;
      const bar = li.appendChild(doc.createElement('span'));
      bar.className = 'vc-bar';
      bar.style.setProperty('--v', `${(row.value / total) * 100}%`);
    }
  }
  return box;
}

export const spec = {
  id: 'token-cost-sankey', echarts, theme: 'ink', empty: 'The chart appears when there is spend to trace.',
  keys: 'Left and right arrows step through the flows.', hint: 'Point, tap or use the arrow keys to follow one flow.',
  clean, describe, option, list,
  height: ({ width }) => Math.round(Math.min(600, Math.max(420, width * 0.54))),
  steps: (data) => data.links.length,
  readout(data, i) {
    const l = data.links[i];
    const { total } = flows(data.links);
    return `${l.source} to ${l.target}: ${money(l.value, data.currency)}, ${percent(l.value, total)} of all spend`;
  },
  bind(chart, now) {
    chart.on('mouseover', (p) => {
      const { data, say } = now();
      if (p.dataType === 'edge') say(spec.readout(data, p.dataIndex));
    });
  },
  point(data, i, { chart, plot }) {
    if (!chart) {
      const ends = i < 0 ? [] : [data.links[i].source, data.links[i].target];
      for (const li of plot.querySelectorAll('li')) li.setAttribute('aria-current', String(ends.includes(li.dataset.name)));
      return;
    }
    chart.dispatchAction({ type: 'downplay', seriesIndex: 0 });
    if (i >= 0) chart.dispatchAction({ type: 'highlight', seriesIndex: 0, dataType: 'edge', dataIndex: i });
  },
};

export const mount = (element, options) => createChart(element, spec, options);
