const u = (n) => `url("${new URL('./' + n + '.webp', import.meta.url).href}")`;
export default {
  css: `.vb[data-family=ground]{--p:rgb(38 62 66/.9);--pi:#fff;--s:rgb(236 244 242/.72);--si:#15282b;--q:rgb(38 62 66/.55);--qh:5px;--r:calc(var(--h)*0.179);--face:${u('ground')};--tile:${u('t-grain')};--down:1px;--t:80ms;--back:280ms;--sh:1px 1px 1px rgb(20 40 40/.22),2px 5px 9px -3px rgb(20 40 40/.28)}.vb[data-family=ground]::before{-webkit-backdrop-filter:blur(7px);backdrop-filter:blur(7px)}`,
};
