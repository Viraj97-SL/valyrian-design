const u = (n) => `url("${new URL('./' + n + '.webp', import.meta.url).href}")`;
export default {
  css: `.vb[data-family=tin]{--p:#26523a;--pi:#f9efd6;--s:#eadbb0;--si:#741b12;--r:10px;--face:${u('tin')};--tile:${u('t-speck')};--down:2px;--t:40ms;--back:300ms;--ease:cubic-bezier(.2,2.4,.4,1);--ts:0 1px 0 rgb(255 255 255/.2),0 -1px 0 rgb(0 0 0/.45);letter-spacing:.045em}.vb[data-family=tin][data-kind=secondary]{--ts:0 1px 0 #fff8}`,
};
