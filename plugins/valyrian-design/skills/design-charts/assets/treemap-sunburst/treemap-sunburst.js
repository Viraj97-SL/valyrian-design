// One tree, two views: rectangles to compare sizes, rings to see what sits inside what.
import * as echarts from '../_vendor/echarts/dist/treemap-sunburst.js';
import { createChart, escapeHtml } from '../_themes/kit.js';
import { money } from '../_themes/format.js';

/** Sums every branch, drops empty and negative leaves, and gives each node an id. */
export function build(node, path = []) {
  const name = String(node?.name ?? 'Unnamed');
  const here = [...path, name];
  if (Array.isArray(node?.children)) {
    const children = node.children.map((child) => build(child, here)).filter(Boolean).sort((a, b) => b.value - a.value);
    return children.length ? { name, id: here.join('/'), path: here, children, value: children.reduce((s, c) => s + c.value, 0) } : null;
  }
  return Number.isFinite(node?.value) && node.value > 0 ? { name, id: here.join('/'), path: here, value: node.value, note: node.note } : null;
}

export function clean(raw) {
  if (!Array.isArray(raw?.children)) throw new Error('Expected a tree with children.');
  const tree = build(raw);
  return tree ? { ...raw, tree } : null;
}

export const leaves = (node) => (node.children ? node.children.flatMap(leaves) : [node]);
const percent = (v, total) => `${Math.round((v / total) * 100)}%`;

export function finding(data) {
  const all = leaves(data.tree).sort((a, b) => b.value - a.value);
  const total = data.tree.value;
  if (all.length === 1) return `All ${money(total, data.currency)} is ${all[0].name}`;
  // a leaf the data has a note about is the story if it is a sizeable share
  const noted = all.find((l) => l.note && l.value / total >= 0.1);
  if (noted) return `${percent(noted.value, total)} of the bill is ${noted.note}`;
  return `${all[0].name} is the largest cost, ${percent(all[0].value, total)} of ${money(total, data.currency)}`;
}

/** The node at a path of names, or the root when the path no longer exists. */
export function at(tree, path = []) {
  let node = tree;
  for (const name of path.slice(1)) {
    const next = node.children?.find((c) => c.name === name);
    if (!next?.children) break;
    node = next;
  }
  return node;
}

function describe(data) {
  const total = data.tree.value;
  return {
    finding: finding(data),
    subtitle: `${money(total, data.currency)} for the month. Area or angle shows cost. Choose a group to look inside it; the trail above the chart leads back.`,
    table: {
      caption: 'Every item',
      columns: ['Item', 'Cost', 'Share of the bill'],
      rows: leaves(data.tree).sort((a, b) => b.value - a.value).map((l) => [l.path.slice(1).join(', '), money(l.value, data.currency), percent(l.value, total)]),
    },
  };
}

/** A risograph screen: one ink as dots, rules or a cross of both, on bare paper. */
function screen(doc, ink, paper, kind) {
  const tile = doc.createElement('canvas');
  tile.width = 16;
  tile.height = 16;
  const g = tile.getContext('2d');
  g.fillStyle = paper;
  g.fillRect(0, 0, 16, 16);
  g.fillStyle = ink;
  if (kind === 'lines') g.fillRect(0, 0, 16, 3);
  else for (const [x, y] of [[4, 4], [12, 12]]) { g.beginPath(); g.arc(x, y, 2.6, 0, Math.PI * 2); g.fill(); }
  if (kind === 'overprint') {
    // a second screen in another ink, laid slightly off the first
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = '#ff48b0';
    for (const [x, y] of [[11, 5], [3, 13]]) { g.beginPath(); g.arc(x, y, 2.6, 0, Math.PI * 2); g.fill(); }
  }
  return { image: tile, repeat: 'repeat', scaleX: 0.5, scaleY: 0.5 };
}

function option(data, { t, narrow, view, width, plot }) {
  const node = at(data.tree, view.path);
  const total = data.tree.value;
  const star = leaves(data.tree).find((l) => l.note) ?? leaves(data.tree).sort((a, b) => b.value - a.value)[0];
  const inks = t.riso ?? { blue: t.series[2], pink: t.accent, over: t.ink };
  const doc = plot.ownerDocument;
  // one pattern per top-level group, so the groups stay apart without colour
  const screens = ['dots', 'lines', 'overprint'].map((kind) => screen(doc, inks.blue, t.base, kind));
  // on a screened tile the words sit on a knock-out of bare paper
  const knocked = { color: inks.over, backgroundColor: t.base, padding: [3, 10, 3, 6], fontFamily: t.fonts.text };
  const solid = { color: inks.over, fontFamily: t.fonts.text };
  const size = narrow || width < 700 ? 14 : 18;
  const rich = (text, small) => ({
    n: { ...text, fontSize: small ? 14 : size, fontWeight: 800, lineHeight: small ? 17 : size + 5 },
    v: { ...text, fontSize: small ? 13 : 14, fontWeight: 600, lineHeight: 18 },
  });
  const paint = (n) => {
    const top = Math.max(0, data.tree.children.findIndex((c) => c.name === n.path[1]));
    const lit = n.id === star.id;
    const small = !n.children && n.value / total < 0.035;
    return {
      name: n.name, id: n.id, value: n.value,
      itemStyle: { color: lit ? inks.pink : screens[top % screens.length] },
      // rings take one label style from the series; tiles carry their own
      ...(view.rings ? (lit ? { label: { backgroundColor: 'transparent' } } : {}) : { label: { color: inks.over, fontFamily: t.fonts.text, rich: rich(lit ? solid : knocked, small), ...(narrow && small ? { formatter: `{v|${percent(n.value, total)}}` } : {}) } }),
      ...(n.children ? { children: n.children.map(paint) } : {}),
    };
  };
  const items = (node.children ?? [node]).map(paint);
  const common = {
    id: 'bill', universalTransition: { enabled: true, divideShape: 'clone' }, data: items,
    emphasis: { focus: 'none' }, animationDurationUpdate: 700,
  };
  const series = view.rings
    ? {
      ...common, type: 'sunburst', radius: ['18%', '98%'], center: ['50%', '50%'], sort: null, nodeClick: false,
      itemStyle: { borderColor: inks.over, borderWidth: 1.5 },
      // a long name goes on two lines so that it stays inside its ring
      label: {
        ...knocked, rotate: 'radial', fontSize: 14, fontWeight: 700, minAngle: narrow ? 14 : 8, lineHeight: 16,
        formatter: (p) => (p.name.length <= 12 ? p.name : narrow ? percent(p.value, total) : p.name.replace(/^(.{6,}?) /, '$1\n')),
      },
    }
    : {
      ...common, type: 'treemap', left: 0, right: 0, top: 0, bottom: 0, roam: false, nodeClick: false, breadcrumb: { show: false }, leafDepth: null,
      itemStyle: { borderColor: inks.over, borderWidth: 1.5, gapWidth: 0 },
      levels: [
        { itemStyle: { gapWidth: 4, borderWidth: 0 }, upperLabel: { show: false } },
        { itemStyle: { gapWidth: 2, borderWidth: 0 } },
      ],
      label: {
        color: inks.over, fontFamily: t.fonts.text, position: 'insideTopLeft', padding: narrow ? 3 : 7,
        // a narrow tile takes the name on two or three lines, and the share alone
        formatter: (p) => `{n|${narrow ? p.name.split(' ').join('}\n{n|') : p.name}}\n{v|${percent(p.value, total)}${narrow ? '' : `  ${money(p.value, data.currency)}`}}`,
      },
      visibleMin: 1,
    };
  return {
    series: [series],
    tooltip: {
      trigger: 'item', confine: true, backgroundColor: t.base, borderColor: inks.over, textStyle: { color: t.ink, fontFamily: t.fonts.text, fontSize: 15 },
      formatter: (p) => escapeHtml(`${p.name}: ${money(p.value, data.currency)}, ${percent(p.value, total)} of the bill`),
    },
  };
}

export const spec = {
  id: 'treemap-sunburst', theme: 'riso', echarts, empty: 'The chart appears when there is spend to divide.',
  keys: 'Left and right arrows step through the items.', hint: 'Choose a group to open it, or switch between tiles and rings.',
  clean, describe, option,
  height: ({ narrow, width }) => (narrow ? Math.max(340, width * 1.2) : Math.round(Math.min(580, width * 0.5))),
  controls(data, view) {
    const trail = at(data.tree, view.path).path;
    return [
      { label: 'Tiles', pressed: !view.rings, press: () => { view.rings = false; } },
      { label: 'Rings', pressed: !!view.rings, press: () => { view.rings = true; } },
      ...(trail.length > 1 ? trail.slice(0, -1).map((name, i) => ({ label: `\u2190 ${name}`, press: () => { view.path = trail.slice(0, i + 1); } })) : []),
      // the same drill, reachable from the keyboard
      ...(at(data.tree, view.path).children ?? []).filter((c) => c.children).map((c) => ({ label: `Open ${c.name}`, press: () => { view.path = c.path; } })),
    ];
  },
  steps: (data) => leaves(data.tree).length,
  readout(data, i) {
    const leaf = leaves(data.tree)[i];
    return `${leaf.path.slice(1).join(', ')}: ${money(leaf.value, data.currency)}, ${percent(leaf.value, data.tree.value)} of the bill`;
  },
  bind(chart, now) {
    chart.on('click', (p) => {
      const { data, view, redraw } = now();
      const node = at(data.tree, view.path);
      const child = node.children?.find((c) => p.data?.id === c.id || p.data?.id?.startsWith(`${c.id}/`));
      if (!child?.children) return;
      view.path = child.path;
      redraw();
    });
    chart.on('mouseover', (p) => {
      if (p.data?.id) now().say(`${p.name}: ${money(p.value, now().data.currency)}, ${percent(p.value, now().data.tree.value)} of the bill`);
    });
  },
  point(data, i, { chart }) {
    chart.dispatchAction({ type: 'hideTip' });
    const id = i < 0 ? null : leaves(data.tree)[i].id;
    if (id) chart.dispatchAction({ type: 'showTip', seriesIndex: 0, name: leaves(data.tree)[i].name });
  },
};

export const mount = (element, options) => createChart(element, spec, options);
