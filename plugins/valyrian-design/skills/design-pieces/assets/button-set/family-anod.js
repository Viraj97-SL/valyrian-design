const u = (n) => `url("${new URL('./' + n + '.webp', import.meta.url).href}")`;
export default {
  css: `.vb[data-family=anod]{--p:#9c3a12;--pi:#fff;--s:#d3d5d8;--si:#1d2127;--r:6px;--face:${u('anod')};--tile:${u('t-brush')};--paint:linear-gradient(100deg,#0002,#fff2 38%,#0000 62%,#0001),linear-gradient(var(--c),var(--c));--down:1.5px;--t:30ms;--back:110ms;--ts:0 -1px 0 rgb(0 0 0/.3)}.vb[data-family=anod][data-kind=secondary]{--ts:0 1px 0 rgb(255 255 255/.7)}`,
};
