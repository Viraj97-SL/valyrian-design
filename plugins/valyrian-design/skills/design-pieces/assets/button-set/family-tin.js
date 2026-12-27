const u = (n) => `url("${new URL('./' + n + '.webp', import.meta.url).href}")`;
export default {
  css: `.vb[data-family=tin]{--p:#26523a;--pi:#f9efd6;--s:#eadbb0;--si:#741b12;--q:radial-gradient(circle 3px at 3px 50%,#26523a 98%,#0000),radial-gradient(circle 3px at calc(100% - 3px) 50%,#26523a 98%,#0000),linear-gradient(#0000 2px,#26523a 2px 4px,#0000 4px);--qh:6px;--r:calc(var(--h)*0.196);--face:${u('tin')};--tile:${u('t-speck')};--down:2px;--t:40ms;--back:300ms;--ease:cubic-bezier(.2,2.4,.4,1);--ts:0 1px 0 rgb(255 255 255/.2),0 -1px 0 rgb(0 0 0/.45);letter-spacing:.045em;--veil:84%}.vb[data-family=tin][data-kind=secondary]{--ts:0 1px 0 #fff8}`,
};
