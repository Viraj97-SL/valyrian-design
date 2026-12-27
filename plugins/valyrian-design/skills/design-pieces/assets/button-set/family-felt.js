const u = (n) => `url("${new URL('./' + n + '.webp', import.meta.url).href}")`;
export default {
  css: `.vb[data-family=felt]{--p:#a82f26;--pi:#fff6ea;--s:#dcaa31;--si:#291d04;--r:12px;--face:${u('felt')};--tile:${u('t-felt')};--down:1.5px;--squash:.97;--t:140ms;--back:460ms;--ts:0 1px 1px rgb(0 0 0/.4);--sh:0 0 0 transparent;--shp:0 0 0 transparent;filter:drop-shadow(1px 1px 1px rgb(35 25 12/.42)) drop-shadow(2px 4px 4px rgb(35 25 12/.2))}.vb[data-family=felt]::before,.vb[data-family=felt]::after{filter:url(#vb-fuzz)}.vb[data-family=felt][data-kind=secondary]{--ts:none}.vb[data-family=felt][data-kind=quiet]{filter:none}.vb[data-family=felt]:disabled{filter:saturate(.2) contrast(.82)}`,
  defs: '<filter id="vb-fuzz" x="-10%" y="-20%" width="120%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="4.5" xChannelSelector="R" yChannelSelector="G"/></filter>',
};
