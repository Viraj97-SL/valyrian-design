const u = (n) => `url("${new URL('./' + n + '.webp', import.meta.url).href}")`;
export default {
  css: `.vb[data-family=anod]{--p:#90340f;--pi:#fff;--s:#d3d5d8;--si:#1d2127;--q:linear-gradient(90deg,#9c3a12,#e8743c,#9c3a12);--qh:3px;--qr:0px;--r:calc(var(--h)*0.125);--face:${u('anod')};--tile:${u('t-brush')};--paint:linear-gradient(100deg,#0002,#fff2 38%,#0000 62%,#0001),linear-gradient(var(--c),var(--c));--down:1.5px;--t:30ms;--back:110ms;--ts:0 -1px 0 rgb(0 0 0/.3);--veil:84%}.vb[data-family=anod][data-kind=secondary]{--ts:0 1px 0 rgb(255 255 255/.7)}`,
};
