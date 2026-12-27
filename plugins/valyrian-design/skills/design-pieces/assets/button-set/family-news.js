const u = (n) => `url("${new URL('./' + n + '.webp', import.meta.url).href}")`;
export default {
  css: `.vb[data-family=news]{--p:#1b1917;--pi:#f2ecdc;--s:#ded7c3;--si:#1b1917;--q:#1b1917;--qh:3px;--qr:0px;--qf:url(#vb-bleed);--r:2px;--tile:${u('t-ink')};--sh:1px 1px 2px rgb(35 25 12/.3);--shp:0 0 1px rgb(35 25 12/.3);--down:1px;--t:60ms;--back:160ms;--veil:84%}.vb[data-family=news]::before{filter:url(#vb-bleed)}.vb[data-family=news][data-kind=secondary]{--tile:${u('t-news')}}.vb[data-family=news][data-kind=secondary]::after{inset:3px;border:1.5px solid #1b1917;border-radius:0;filter:url(#vb-bleed)}.vb[data-family=news]:is(:active,[data-press])::before{filter:url(#vb-bleed) brightness(.8)}`,
  defs: '<filter id="vb-bleed" x="-5%" y="-10%" width="110%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="2" seed="9"/><feDisplacementMap in="SourceGraphic" scale="2.6" xChannelSelector="R" yChannelSelector="G"/></filter>',
};
