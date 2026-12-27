const u = (n) => `url("${new URL('./' + n + '.webp', import.meta.url).href}")`;
export default {
  css: `.vb[data-family=matt]{--p:#1c1d20;--pi:#f4f4f2;--s:#e7e6e2;--si:#17181a;--r:9px;--face:${u('matt')};--tile:${u('t-grain')};--down:1px;--t:80ms;--back:260ms}`,
};
