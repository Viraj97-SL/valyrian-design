const u = (n) => `url("${new URL('./' + n + '.webp', import.meta.url).href}")`;
export default {
  css: `.vb[data-family=paper]{--p:#f6f1e6;--pi:#1d2845;--s:#ece3d0;--si:#7c2617;--r:4px;--face:${u('paper')};--tile:${u('t-paper')};--paint:${u('t-fibre')},linear-gradient(var(--c),var(--c));--down:1px;--squash:.992;--t:110ms;--back:380ms;--ts:0 1px 0 #fff,0 -1px 0 rgb(0 0 0/.25)}`,
};
