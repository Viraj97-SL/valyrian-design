const u = (n) => `url("${new URL('./' + n + '.webp', import.meta.url).href}")`;
export default {
  css: `.vb[data-family=frost]{--p:#f6f5f2;--pi:#141310;--s:#3b3833;--si:#fff;--r:calc(var(--h)*0.250);--face:${u('frost')};--down:1px;--t:90ms;--back:300ms;--q:#8d8b85;--qh:4px}[data-vb-photo] .vb[data-family=frost]{--p:rgb(255 255 255/.74);--s:rgb(18 16 14/.66)}[data-vb-photo] .vb[data-family=frost]::before{-webkit-backdrop-filter:blur(10px) saturate(1.4);backdrop-filter:blur(10px) saturate(1.4)}`,
};
