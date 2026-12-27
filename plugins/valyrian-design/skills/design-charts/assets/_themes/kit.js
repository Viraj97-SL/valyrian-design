// The frame every chart shares: title, plot, readout, table, states, themes, keyboard.
// A chart supplies the data work and the ECharts option; see any chart folder.
import { echartsTheme, tokens } from './themes.js';

const SHEET = new URL('./worlds.css', import.meta.url).href;
const el = (tag, cls, parent, text) => {
  const node = parent.ownerDocument.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  parent.append(node);
  return node;
};
export const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function loadSheet(doc) {
  if ([...doc.styleSheets].some((s) => s.href === SHEET) || doc.querySelector(`link[href="${SHEET}"]`)) return Promise.resolve();
  return new Promise((done) => {
    const link = el('link', '', doc.head);
    link.rel = 'stylesheet';
    link.href = SHEET;
    link.onload = link.onerror = done;
  });
}

/**
 * spec.clean(raw) returns usable data or null (empty). It throws on a wrong shape.
 * spec.describe(data) returns { finding, subtitle, table: { caption, columns, rows } }.
 * spec.option(data, ctx) returns the ECharts option. spec.steps and spec.readout drive the keyboard.
 * spec.echarts is the chart's own entry from _vendor/echarts/dist.
 * spec.list(data, ctx), if given, returns a DOM view used in place of the drawing on a narrow screen.
 *
 * Options: data, theme, mode ('light' | 'dark' | 'auto'), frame (the material world around the
 * chart, off by default), state, renderer.
 */
export function createChart(host, spec, options = {}) {
  const win = host.ownerDocument.defaultView;
  const reduced = win.matchMedia('(prefers-reduced-motion: reduce)');
  const dark = win.matchMedia('(prefers-color-scheme: dark)');
  const themeId = options.theme ?? spec.theme;
  const wanted = () => (options.mode && options.mode !== 'auto' ? options.mode : dark.matches ? 'dark' : 'light');

  const root = el('figure', `vc vc--${themeId} vc-id--${spec.id}${options.frame ? ' vc--framed' : ''}`, host);
  const { echarts } = spec;
  const object = el('div', 'vc-object', root);
  for (let i = 0; i < 4; i += 1) el('i', 'vc-screw', object).setAttribute('aria-hidden', 'true');
  const head = el('figcaption', 'vc-head', object);
  const finding = el('h2', 'vc-finding', head);
  const subtitle = el('p', 'vc-sub', head);
  const bar = el('div', 'vc-controls', object);
  const stage = el('div', 'vc-stage', object);
  const plot = el('div', 'vc-plot', stage);
  const note = el('p', 'vc-state', stage);
  const readout = el('p', 'vc-readout', object);
  readout.setAttribute('aria-live', 'polite');
  const foot = el('div', 'vc-foot', object);
  const details = el('details', 'vc-table', foot);
  el('summary', '', details, 'Show the numbers');
  const scroller = el('div', 'vc-scroll', details);
  scroller.tabIndex = 0;
  const source = el('p', 'vc-source', foot);

  let data = null;
  let problem = null;
  let state = options.state ?? (options.data === undefined ? 'loading' : 'ready');
  let chart = null;
  let t = null;
  let cursor = -1;
  let shape = '';
  let dead = false;
  let view = {}; // what this one instance has chosen: a zoom, a drill path, a scale

  function paint() {
    t = tokens(themeId, wanted());
    root.dataset.mode = t.mode;
    for (const [key, value] of Object.entries({ base: t.base, ink: t.ink, muted: t.muted, accent: t.accent, rule: t.rule })) root.style.setProperty(`--vc-${key}`, value);
  }

  function ingest(raw) {
    data = null;
    problem = null;
    if (raw === undefined) return;
    try {
      data = raw === null ? null : spec.clean(raw);
      state = data ? 'ready' : 'empty';
    } catch (error) {
      problem = error.message;
      state = 'error';
    }
  }

  const context = () => {
    const width = plot.clientWidth;
    return { t, width, height: plot.clientHeight, narrow: width < 560, framed: !!options.frame, plot, view, redraw, cursor, animate: !reduced.matches, echarts, chart, readout, say };
  };
  function say(text) { readout.textContent = text; }
  function redraw() {
    cursor = -1;
    render(false);
  }

  // spec.controls(data, view) returns [{ label, pressed?, press() }]
  function buttons() {
    const list = state === 'ready' ? spec.controls?.(data, view) ?? [] : [];
    const held = [...bar.children].indexOf(host.ownerDocument.activeElement);
    bar.textContent = '';
    bar.hidden = !list.length;
    list.forEach(({ label, pressed, press }) => {
      const button = el('button', '', bar, label);
      button.type = 'button';
      if (pressed !== undefined) button.setAttribute('aria-pressed', String(pressed));
      button.addEventListener('click', () => { press(); say(label); redraw(); });
    });
    if (held >= 0) bar.children[Math.min(held, bar.children.length - 1)]?.focus();
  }

  function words() {
    const messages = {
      loading: ['Loading the readings', 'The chart appears when the data arrives.'],
      empty: ['No data yet', spec.empty ?? 'The chart appears with the first reading.'],
      error: ['The chart cannot be drawn', problem ?? 'The data could not be read. Reload to try again.'],
    };
    const described = state === 'ready' ? spec.describe(data) : null;
    finding.textContent = described?.finding ?? messages[state][0];
    subtitle.textContent = described?.subtitle ?? '';
    note.textContent = described ? '' : messages[state][1];
    note.hidden = !!described;
    foot.hidden = !described;
    readout.hidden = !described;
    source.textContent = data?.source ?? '';
    scroller.textContent = '';
    if (described) {
      const table = el('table', '', scroller);
      el('caption', '', table, described.table.caption);
      const row = el('tr', '', el('thead', '', table));
      for (const name of described.table.columns) el('th', '', row, name).scope = 'col';
      const body = el('tbody', '', table);
      for (const cells of described.table.rows) {
        const tr = el('tr', '', body);
        cells.forEach((value, i) => {
          const cell = el(i ? 'td' : 'th', '', tr, value);
          if (!i) cell.scope = 'row';
        });
      }
      plot.tabIndex = 0;
      plot.setAttribute('role', 'application');
      plot.setAttribute('aria-roledescription', 'chart');
      plot.setAttribute('aria-label', `${described.finding}. ${spec.keys ?? 'Left and right arrows read the values.'}`);
      say(spec.hint ?? 'Point, tap or use the arrow keys to read values.');
    } else {
      plot.removeAttribute('tabindex');
      plot.removeAttribute('role');
      plot.removeAttribute('aria-label');
    }
    note.setAttribute('role', state === 'error' ? 'alert' : 'status');
  }

  function render(fresh) {
    if (dead) return;
    buttons();
    if (state !== 'ready') {
      chart?.dispose();
      chart = null;
      return;
    }
    const ctx = context();
    shape = `${plot.clientWidth}`;
    const done = () => spec.after?.(data, { ...context(), chart });
    if (spec.list && ctx.narrow) {
      chart?.dispose();
      chart = null;
      plot.style.height = 'auto';
      plot.replaceChildren(spec.list(data, ctx));
      return;
    }
    if (!chart) plot.replaceChildren();
    plot.style.height = `${spec.height(ctx, data)}px`;
    ctx.height = plot.clientHeight;
    if (!chart || fresh) {
      chart?.dispose();
      chart = echarts.init(plot, echartsTheme(t), { renderer: options.renderer ?? spec.renderer ?? 'svg' });
      ctx.chart = chart;
      spec.bind?.(chart, () => ({ data, ...context() }));
    } else chart.resize();
    chart.setOption({ animation: ctx.animate, animationDuration: 600, animationDurationUpdate: 350, animationEasing: 'cubicOut', ...spec.option(data, ctx) }, { notMerge: true });
    done();
  }

  function refresh(fresh = false) {
    paint();
    words();
    render(fresh);
  }

  function move(event) {
    if (state !== 'ready' || event.altKey || event.ctrlKey || event.metaKey) return;
    if (spec.key?.(data, event, context())) { event.preventDefault(); return; }
    const last = spec.steps(data) - 1;
    const page = Math.max(1, Math.round(last / 20));
    const to = { ArrowLeft: cursor - 1, ArrowRight: cursor + 1, PageDown: cursor - page, PageUp: cursor + page, Home: 0, End: last }[event.key];
    if (to === undefined) {
      if (event.key === 'Escape') { cursor = -1; chart?.dispatchAction({ type: 'hideTip' }); spec.point?.(data, -1, context()); }
      return;
    }
    event.preventDefault();
    cursor = Math.min(last, Math.max(0, cursor < 0 && event.key.startsWith('Arrow') ? (event.key === 'ArrowRight' ? 0 : last) : to));
    say(spec.readout(data, cursor));
    spec.point?.(data, cursor, context());
  }
  plot.addEventListener('keydown', move);
  // Pointer and touch share the keyboard's cursor: spec.locate turns a pixel into a step.
  function reach(event) {
    if (state !== 'ready' || !chart || !spec.locate) return;
    const box = plot.getBoundingClientRect();
    const found = spec.locate(data, chart, [event.clientX - box.left, event.clientY - box.top]);
    if (found === null || found === cursor) return;
    cursor = found;
    say(spec.readout(data, cursor));
    spec.point?.(data, cursor, context());
  }
  plot.addEventListener('pointermove', reach);
  plot.addEventListener('pointerdown', reach);

  const resize = new win.ResizeObserver(() => { if (state === 'ready' && shape && `${plot.clientWidth}` !== shape) render(false); });
  resize.observe(plot);
  const restyle = () => refresh(true);
  dark.addEventListener('change', restyle);
  reduced.addEventListener('change', restyle);

  ingest(options.data);
  paint();
  words();
  const faces = tokens(themeId, wanted()).fonts;
  const ready = loadSheet(host.ownerDocument)
    .then(() => Promise.allSettled([faces.display, faces.text].map((f) => host.ownerDocument.fonts.load(`500 16px "${f}"`))))
    .then(() => render(true));

  return {
    element: root,
    ready,
    get chart() { return chart; },
    update(next) {
      cursor = -1;
      view = {};
      state = next === undefined ? 'loading' : 'ready';
      ingest(next);
      refresh(false);
    },
    setMode(mode) { options = { ...options, mode }; refresh(true); },
    destroy() {
      dead = true;
      resize.disconnect();
      dark.removeEventListener('change', restyle);
      reduced.removeEventListener('change', restyle);
      chart?.dispose();
      root.remove();
    },
  };
}
