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

function option(data, { t, narrow, view, width }) {
  const node = at(data.tree, view.path);
  const total = data.tree.value;
  const star = leaves(data.tree).find((l) => l.note) ?? leaves(data.tree).sort((a, b) => b.value - a.value)[0];
  const fills = [t.series[0], t.series[2], t.series[3], t.series[0]];
  // the group colour follows the top-level branch, the named item is printed in pink
  const paint = (n) => {
    const top = data.tree.children.findIndex((c) => c.name === n.path[1]);
    const colour = n.id === star.id ? t.accent : fills[Math.max(0, top) % fills.length];
    const small = !n.children && n.value / total < 0.035;
    return { name: n.name, id: n.id, value: n.value, itemStyle: { color: colour }, ...(small && !view.rings ? { label: { rich: { n: { color: '#fff', fontSize: 14, fontWeight: 800, lineHeight: 17 }, v: { color: '#fff', fontSize: 13, lineHeight: 16 } } } } : {}), ...(n.children ? { children: n.children.map(paint) } : {}) };
  };
  const items = (node.children ?? [node]).map(paint);
  const text = { color: '#fff', fontFamily: t.fonts.text };
  const common = {
    id: 'bill', universalTransition: { enabled: true, divideShape: 'clone' }, data: items,
    emphasis: { focus: 'none' }, animationDurationUpdate: 700,
  };
  const series = view.rings
    ? {
      ...common, type: 'sunburst', radius: ['18%', '98%'], center: ['50%', '50%'], sort: null, nodeClick: false,
      itemStyle: { borderColor: t.base, borderWidth: 2 },
      label: { ...text, rotate: 'radial', fontSize: 14, fontWeight: 600, minAngle: narrow ? 14 : 8, // a long name goes on two lines so that it stays inside its ring
        lineHeight: 16, formatter: (p) => (p.name.length <= 12 ? p.name : narrow ? percent(p.value, total) : p.name.replace(/^(.{6,}?) /, '$1\n')) },
    }
    : {
      ...common, type: 'treemap', left: 0, right: 0, top: 0, bottom: 0, roam: false, nodeClick: false, breadcrumb: { show: false }, leafDepth: null,
      levels: [
        { itemStyle: { gapWidth: 5, borderWidth: 0 }, upperLabel: { show: false } },
        { itemStyle: { gapWidth: 2, borderWidth: 0 } },
      ],
      label: {
        ...text, position: 'insideTopLeft', padding: narrow ? 3 : 7,
        // a narrow tile takes the name on two or three lines, and the share alone
        formatter: (p) => `{n|${narrow ? p.name.split(' ').join('}\n{n|') : p.name}}\n{v|${percent(p.value, total)}${narrow ? '' : `  ${money(p.value, data.currency)}`}}`,
        rich: {
          n: { ...text, fontSize: narrow || width < 700 ? 14 : 18, fontWeight: 800, lineHeight: narrow ? 17 : 23 },
          v: { ...text, fontSize: 14, lineHeight: 18 },
        },
      },
      visibleMin: 1,
    };
  return {
    series: [series],
    tooltip: {
      trigger: 'item', confine: true, backgroundColor: t.base, borderColor: t.muted, textStyle: { color: t.ink, fontFamily: t.fonts.text, fontSize: 15 },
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
