const u = (n) => `url("${new URL('./' + n + '.webp', import.meta.url).href}")`;
export default {
  css: `.vb[data-family=wood]{--p:#d9bd92;--pi:#2a1503;--s:#4d3826;--si:#f8ecd8;--r:9px;--face:${u('wood')};--tile:${u('t-wood')};--tile-size:330px;--down:2px;--t:35ms;--back:100ms;--ts:0 1px 0 rgb(255 240 214/.75),0 -1px 0 rgb(60 30 5/.6)}.vb[data-family=wood][data-kind=secondary]{--ts:0 -1px 0 #000a,0 1px 0 #fff3}`,
};
