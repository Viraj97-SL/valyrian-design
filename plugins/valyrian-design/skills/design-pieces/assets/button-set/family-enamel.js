const u = (n) => `url("${new URL('./' + n + '.webp', import.meta.url).href}")`;
export default {
  css: `.vb[data-family=enamel]{--p:#1a3175;--pi:#fdf6e3;--s:#efe6cf;--si:#571409;--q:linear-gradient(#b8913f 0 1px,#1a3175 1px 4px,#b8913f 4px);--qh:5px;--r:calc(var(--h)*0.500);--face:${u('enamel')};--down:1.5px;--squash:.985;--t:60ms;--back:220ms;--ease:cubic-bezier(.3,1.7,.5,1)}.vb[data-family=enamel]:is(:active,[data-press]):not([aria-disabled=true]){rotate:-.5deg}`,
};
