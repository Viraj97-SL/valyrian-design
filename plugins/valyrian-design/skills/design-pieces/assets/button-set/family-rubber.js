const u = (n) => `url("${new URL('./' + n + '.webp', import.meta.url).href}")`;
export default {
  css: `.vb[data-family=rubber]{--p:#8fc03c;--pi:#14210b;--s:#393b3f;--si:#f3f0ea;--r:999px;--face:${u('rubber')};--tile:${u('t-rubber')};--down:2px;--squash:.945;--t:110ms;--back:520ms;--ease:linear(0,.45,1.28,1.1,.9,.97,1.04,1)}`,
};
