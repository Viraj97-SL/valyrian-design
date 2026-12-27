const u = (n) => `url("${new URL('./' + n + '.webp', import.meta.url).href}")`;
export default {
  css: `.vb[data-family=paper]{--p:#f6f1e6;--pi:#1d2845;--s:#ece3d0;--si:#7c2617;--q:linear-gradient(#7c2617 1px,#0000 1px 3px,#7c2617 3px);--qh:4px;--qr:0px;--r:calc(var(--h)*0.089);--face:${u('paper')};--tile:${u('t-paper')};--paint:${u('t-fibre')},linear-gradient(var(--c),var(--c));--down:1px;--squash:.992;--t:110ms;--back:380ms;--ts:0 1px 0 #fff,0 -1px 0 rgb(0 0 0/.25)}`,
};
