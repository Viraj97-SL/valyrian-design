// The chart worlds. No DOM and no imports, so node can test every colour.
// surfaces: the darkest and lightest tone of the material (see textures/surfaces.json).
// ink and muted carry text (4.5:1). accent, series and ramp carry marks (3:1).

export const THEMES = {
  ink: {
    name: 'Engraved ink',
    fonts: { display: 'VC EB Garamond', text: 'VC EB Garamond' },
    light: {
      base: '#efe7d6', surfaces: ['#e5dfcc', '#f6eddb'], ink: '#221c14', muted: '#574d3f', accent: '#9c2b1a',
      series: ['#2b2721', '#9c2b1a', '#3f7fb5', '#0b416b'], rule: '#c6bba4',
      ramp: ['#857760', '#6b5c46', '#534532', '#3b3022', '#221c14'],
    },
    dark: {
      base: '#1c1a19', surfaces: ['#1b1918', '#1c1a19'], ink: '#efe6d2', muted: '#b4a993', accent: '#f08069',
      series: ['#efe6d2', '#f08069', '#5566bb', '#88aaff'], rule: '#3c3730',
      ramp: ['#77705f', '#968d79', '#b4a993', '#d2c8b1', '#efe6d2'],
    },
  },
  enamel: {
    name: 'Enamel plate',
    fonts: { display: 'VC Big Shoulders', text: 'VC Archivo' },
    light: {
      base: '#eee9dc', surfaces: ['#e1dcd0', '#f7f2e6'], ink: '#14233f', muted: '#47516a', accent: '#a8291f',
      series: ['#14233f', '#a8291f', '#1c6fb0', '#8a7a20'], rule: '#c2bdb0',
      ramp: ['#647aa4', '#4f6594', '#374d7e', '#253866', '#14233f'],
    },
    dark: {
      base: '#14233f', surfaces: ['#13203c', '#172744'], ink: '#f4efe2', muted: '#b9c2d8', accent: '#ffb43d',
      series: ['#f4efe2', '#ffb43d', '#0d9a78', '#2bb4e0'], rule: '#32426a',
      ramp: ['#6c7ca3', '#8b9abb', '#abb7d0', '#d0d6e3', '#f4efe2'],
    },
  },
  observatory: {
    name: 'Night observatory',
    fonts: { display: 'VC Instrument Serif', text: 'VC Archivo' },
    dark: {
      base: '#0f1322', surfaces: ['#0e1221', '#101523'], ink: '#f3ebd8', muted: '#a7afc6', accent: '#ff9f80',
      series: ['#f3ebd8', '#ff9f80', '#3d9fdc', '#2a8c7c'], line: ['#ff9f80', '#ffd257', '#4fd6e8'], rule: '#2a3149',
      ramp: ['#46669f', '#5b75a6', '#6f85ac', '#8594b2', '#9aa3b8', '#b2b6c0', '#cbcac8', '#e5ddcf', '#fff1d6'],
    },
  },
  botanical: {
    name: 'Botanical plate',
    fonts: { display: 'VC Besley', text: 'VC EB Garamond' },
    light: {
      base: '#f6f1e4', surfaces: ['#ece5d4', '#faf6ec'], ink: '#22301f', muted: '#4f5a47', accent: '#a3244f',
      series: ['#22301f', '#a3244f', '#004b96', '#007896'], rule: '#cfc8b3',
      ramp: ['#73894f', '#5b7a3f', '#436632', '#2e5126', '#1b3a19'],
    },
  },
  blueprint: {
    name: 'Blueprint film',
    fonts: { display: 'VC Space Mono', text: 'VC Space Mono' },
    light: {
      base: '#e6f0f4', surfaces: ['#d7e6ec', '#edf5f8'], ink: '#0d3157', muted: '#3b5673', accent: '#a8350f',
      series: ['#0d3157', '#a8350f', '#005ab4', '#a56987'], rule: '#b4cbd8',
      ramp: ['#4f7fa6', '#39698f', '#275477', '#17405f', '#0d2d4a'],
    },
    dark: {
      base: '#123f73', surfaces: ['#103968', '#15477f'], ink: '#eef6ff', muted: '#c2d7ee', accent: '#ffc857',
      series: ['#eef6ff', '#ffc857', '#62d6d0', '#ff9d8a'], rule: '#3a6499',
      ramp: ['#7fa8d6', '#9cbde0', '#bbd3ea', '#d8e7f5', '#ffffff'],
    },
  },
  riso: {
    name: 'Risograph',
    fonts: { display: 'VC Bricolage', text: 'VC Bricolage' },
    light: {
      base: '#f8f4ea', surfaces: ['#ece7db', '#fdfaf2'], ink: '#191750', muted: '#4a4874', accent: '#c4166a',
      // blue, fluorescent pink deepened to carry text, and green. The solid overprint is the navy
      series: ['#191750', '#c4166a', '#0078bf', '#145f00'], rule: '#d5cfc0',
      riso: { blue: '#0078bf', pink: '#ff48b0', over: '#191750' },
      ramp: ['#2f86c4', '#1f6fae', '#175998', '#134381', '#112d66'],
    },
  },
  clean: {
    name: 'Clean',
    fonts: { display: 'VC Geist', text: 'VC Geist' },
    light: {
      base: '#ffffff', surfaces: ['#f7f8fa', '#ffffff'], ink: '#111827', muted: '#4b5563', accent: '#4f39d6',
      series: ['#111827', '#4f39d6', '#0f8a7e', '#c2410c'], rule: '#e3e6ec',
      ramp: ['#7b86a8', '#6670a0', '#515a8c', '#3b4274', '#262b55'],
    },
    dark: {
      base: '#10131a', surfaces: ['#0e1118', '#151923'], ink: '#f3f4f6', muted: '#a6adbb', accent: '#a99bff',
      series: ['#f3f4f6', '#a99bff', '#2dbfa8', '#f08a4b'], rule: '#2a303c',
      ramp: ['#66708a', '#848da6', '#a4acc0', '#c7ccda', '#f3f4f6'],
    },
  },
};

export const modeOf = (id, wanted) => (THEMES[id][wanted] ? wanted : Object.keys(THEMES[id]).find((k) => k === 'light' || k === 'dark'));

export function tokens(id, wanted = 'light') {
  const world = THEMES[id];
  const mode = modeOf(id, wanted);
  return { id, mode, fonts: world.fonts, ...world[mode] };
}

/** The ECharts theme object for one world. */
export function echartsTheme(t) {
  const axis = {
    axisLine: { show: false, lineStyle: { color: t.muted } },
    axisTick: { show: false, lineStyle: { color: t.muted } },
    axisLabel: { color: t.muted, fontFamily: t.fonts.text, hideOverlap: true },
    splitLine: { lineStyle: { color: t.rule, width: 1 } },
    splitArea: { show: false },
  };
  return {
    color: t.series,
    backgroundColor: 'transparent',
    textStyle: { fontFamily: t.fonts.text, color: t.ink },
    categoryAxis: { ...axis, splitLine: { show: false } },
    valueAxis: axis,
    logAxis: axis,
    timeAxis: { ...axis, splitLine: { show: false } },
    line: { symbol: 'circle', symbolSize: 7, lineStyle: { width: 2.25, join: 'round', cap: 'round' }, smooth: false },
    sankey: { label: { color: t.ink } },
  };
}
