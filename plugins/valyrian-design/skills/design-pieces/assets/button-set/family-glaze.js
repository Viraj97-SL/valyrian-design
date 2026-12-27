const u = (n) => `url("${new URL('./' + n + '.webp', import.meta.url).href}")`;
export default {
  css: `.vb[data-family=glaze]{--p:#15646b;--pi:#fff;--s:#ebe3cf;--si:#123f46;--r:14px;--face:${u('glaze')};--rep:round;--tile:${u('t-speck')};--down:2px;--t:45ms;--back:90ms;--ts:0 1px 1px rgb(0 0 0/.45)}.vb[data-family=glaze][data-kind=secondary]{--ts:none}`,
};
