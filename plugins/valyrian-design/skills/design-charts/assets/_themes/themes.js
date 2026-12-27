// The chart worlds. No DOM and no imports, so node can test every colour.
// surfaces: the darkest and lightest tone of the material (see textures/surfaces.json).
// ink and muted carry text (4.5:1). accent, series and ramp carry marks (3:1).

export const THEMES = {
  ink: {
    name: 'Engraved ink',
    fonts: { display: 'VC EB Garamond', text: 'VC EB Garamond' },
    light: {
      surfaces: ['#e5dfcc', '#f6eddb'], ink: '#221c14', muted: '#574d3f', accent: '#9c2b1a',
      series: ['#2b2721', '#9c2b1a', '#3f7fb5', '#0b416b'], rule: '#c6bba4',
      ramp: ['#857760', '#6b5c46', '#534532', '#3b3022', '#221c14'],
    },
    dark: {
      surfaces: ['#1b1918', '#1c1a19'], ink: '#efe6d2', muted: '#b4a993', accent: '#f08069',
      series: ['#efe6d2', '#f08069', '#5566bb', '#88aaff'], rule: '#3c3730',
      ramp: ['#77705f', '#968d79', '#b4a993', '#d2c8b1', '#efe6d2'],
    },
  },
  enamel: {
    name: 'Enamel plate',
    fonts: { display: 'VC Big Shoulders', text: 'VC Archivo' },
    light: {
      surfaces: ['#e1dcd0', '#f7f2e6'], ink: '#14233f', muted: '#47516a', accent: '#a8291f',
      series: ['#14233f', '#a8291f', '#1c6fb0', '#8a7a20'], rule: '#c2bdb0',
      ramp: ['#647aa4', '#4f6594', '#374d7e', '#253866', '#14233f'],
    },
    dark: {
      surfaces: ['#13203c', '#172744'], ink: '#f4efe2', muted: '#b9c2d8', accent: '#ffb43d',
      series: ['#f4efe2', '#ffb43d', '#0d9a78', '#2bb4e0'], rule: '#32426a',
      ramp: ['#6c7ca3', '#8b9abb', '#abb7d0', '#d0d6e3', '#f4efe2'],
    },
  },
  observatory: {
    name: 'Night observatory',
    fonts: { display: 'VC Instrument Serif', text: 'VC Sofia Condensed' },
    dark: {
      surfaces: ['#0e1221', '#101523'], ink: '#f3ebd8', muted: '#a7afc6', accent: '#ff9f80',
      series: ['#f3ebd8', '#ff9f80', '#3d9fdc', '#2a8c7c'], rule: '#2a3149',
      ramp: ['#46669f', '#2f8793', '#5ba67c', '#d3a94f', '#ffeec2'],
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
