const u = (n) => `url("${new URL('./' + n + '.webp', import.meta.url).href}")`;
export default {
  css: `.vb[data-family=frost]{--p:rgb(255 255 255/.7);--pi:#141310;--s:rgb(18 16 14/.62);--si:#fff;--r:12px;--face:${u('frost')};--down:1px;--t:90ms;--back:300ms}.vb[data-family=frost]::before{-webkit-backdrop-filter:blur(10px) saturate(1.4);backdrop-filter:blur(10px) saturate(1.4);transition:backdrop-filter .3s}.vb[data-family=frost]:is(:active,[data-press])::before{backdrop-filter:blur(3px) saturate(1.6)}`,
};
