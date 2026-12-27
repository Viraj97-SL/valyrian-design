const u = (n) => `url("${new URL('./' + n + '.webp', import.meta.url).href}")`;
export default {
  css: `.vb[data-family=matt]{--p:#1c1d20;--pi:#f4f4f2;--s:#e7e6e2;--si:#17181a;--q:linear-gradient(90deg,#1c1d20 14px,#0000 14px 18px,#1c1d20 18px);--qh:3px;--qr:0px;--r:calc(var(--h)*0.196);--face:${u('matt')};--tile:${u('t-grain')};--down:1px;--t:80ms;--back:260ms}`,
};
