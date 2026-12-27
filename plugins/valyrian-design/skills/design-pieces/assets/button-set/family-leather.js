const u = (n) => `url("${new URL('./' + n + '.webp', import.meta.url).href}")`;
export default {
  css: `.vb[data-family=leather]{--p:#83431a;--pi:#fdf0dc;--s:#35432d;--si:#f4eedc;--q:repeating-linear-gradient(90deg,#83431a 0 7px,#0000 7px 11px);--qh:3px;--r:calc(var(--h)*0.232);--face:${u('leather')};--rep:round;--tile:${u('t-leather')};--down:1px;--squash:.975;--t:120ms;--back:420ms;--ts:0 -1px 0 rgb(0 0 0/.55),0 1px 0 rgb(255 217 160/.22);--veil:84%}`,
};
