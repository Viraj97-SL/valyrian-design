import sys
D=sys.argv[1]
def U(n): return "${u('%s')}"%n
# name: (rules for .vb[data-family=name]{...}, extra rules with & for the selector, svg defs)
F={}
def fam(name,vars,extra='',defs=''): F[name]=(vars,extra,defs)
fam('glaze',f"--p:#15646b;--pi:#fff;--s:#ebe3cf;--si:#123f46;--r:14px;--face:{U('glaze')};--rep:round;--tile:{U('t-speck')};--down:2px;--t:45ms;--back:90ms;--ts:0 1px 1px rgb(0 0 0/.45)",
 "&[data-kind=secondary]{--ts:none}")
fam('anod',f"--p:#9c3a12;--pi:#fff;--s:#d3d5d8;--si:#1d2127;--r:6px;--face:{U('anod')};--tile:{U('t-brush')};--paint:linear-gradient(100deg,#0002,#fff2 38%,#0000 62%,#0001),linear-gradient(var(--c),var(--c));--down:1.5px;--t:30ms;--back:110ms;--ts:0 -1px 0 rgb(0 0 0/.3)",
 "&[data-kind=secondary]{--ts:0 1px 0 rgb(255 255 255/.7)}")
fam('paper',f"--p:#f6f1e6;--pi:#1d2845;--s:#ece3d0;--si:#7c2617;--r:4px;--face:{U('paper')};--tile:{U('t-paper')};--paint:url(${{u0('t-fibre')}}),linear-gradient(var(--c),var(--c));--down:1px;--squash:.992;--t:110ms;--back:380ms;--ts:0 1px 0 #fff,0 -1px 0 rgb(0 0 0/.25)")
fam('leather',f"--p:#83431a;--pi:#fdf0dc;--s:#35432d;--si:#f4eedc;--r:10px;--face:{U('leather')};--rep:round;--tile:{U('t-leather')};--down:1px;--squash:.975;--t:120ms;--back:420ms;--ts:0 -1px 0 rgb(0 0 0/.55),0 1px 0 rgb(255 217 160/.22)")
fam('enamel',f"--p:#1a3175;--pi:#fdf6e3;--s:#efe6cf;--si:#571409;--r:999px;--face:{U('enamel')};--down:1.5px;--squash:.985;--t:60ms;--back:220ms;--ease:cubic-bezier(.3,1.7,.5,1)",
 "&:is(:active,[data-press]):not([aria-disabled=true]){rotate:-.5deg}")
fam('rubber',f"--p:#8fc03c;--pi:#14210b;--s:#393b3f;--si:#f3f0ea;--r:999px;--face:{U('rubber')};--tile:{U('t-rubber')};--down:2px;--squash:.945;--t:110ms;--back:520ms;--ease:linear(0,.45,1.28,1.1,.9,.97,1.04,1)")
fam('felt',f"--p:#a82f26;--pi:#fff6ea;--s:#dcaa31;--si:#291d04;--r:12px;--face:{U('felt')};--tile:{U('t-felt')};--down:1.5px;--squash:.97;--t:140ms;--back:460ms;--ts:0 1px 1px rgb(0 0 0/.4);--sh:0 0 0 transparent;--shp:0 0 0 transparent;filter:drop-shadow(1px 1px 1px rgb(35 25 12/.42)) drop-shadow(2px 4px 4px rgb(35 25 12/.2))",
 "&::before,&::after{filter:url(#vb-fuzz)}&[data-kind=secondary]{--ts:none}&[data-kind=quiet]{filter:none}&:disabled{filter:saturate(.2) contrast(.82)}",
 '<filter id="vb-fuzz" x="-10%" y="-20%" width="120%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="4.5" xChannelSelector="R" yChannelSelector="G"/></filter>')
fam('wood',f"--p:#d9bd92;--pi:#2a1503;--s:#4d3826;--si:#f8ecd8;--r:9px;--face:{U('wood')};--tile:{U('t-wood')};--tile-size:330px;--down:2px;--t:35ms;--back:100ms;--ts:0 1px 0 rgb(255 240 214/.75),0 -1px 0 rgb(60 30 5/.6)",
 "&[data-kind=secondary]{--ts:0 -1px 0 #000a,0 1px 0 #fff3}")
fam('frost',f"--p:rgb(255 255 255/.7);--pi:#141310;--s:rgb(18 16 14/.62);--si:#fff;--r:12px;--face:{U('frost')};--down:1px;--t:90ms;--back:300ms",
 "&::before{-webkit-backdrop-filter:blur(10px) saturate(1.4);backdrop-filter:blur(10px) saturate(1.4);transition:backdrop-filter .3s}&:is(:active,[data-press])::before{backdrop-filter:blur(3px) saturate(1.6)}")
fam('tin',f"--p:#26523a;--pi:#f9efd6;--s:#eadbb0;--si:#741b12;--r:10px;--face:{U('tin')};--tile:{U('t-speck')};--down:2px;--t:40ms;--back:300ms;--ease:cubic-bezier(.2,2.4,.4,1);--ts:0 1px 0 rgb(255 255 255/.2),0 -1px 0 rgb(0 0 0/.45);letter-spacing:.045em",
 "&[data-kind=secondary]{--ts:0 1px 0 #fff8}")
fam('news',f"--p:#1b1917;--pi:#f2ecdc;--s:#ded7c3;--si:#1b1917;--r:2px;--tile:{U('t-ink')};--sh:1px 1px 2px rgb(35 25 12/.3);--shp:0 0 1px rgb(35 25 12/.3);--down:1px;--t:60ms;--back:160ms",
 f"&::before{{filter:url(#vb-bleed)}}&[data-kind=secondary]{{--tile:url(${{u0('t-news')}})}}&[data-kind=secondary]::after{{inset:3px;border:1.5px solid #1b1917;border-radius:0;filter:url(#vb-bleed)}}&:is(:active,[data-press])::before{{filter:url(#vb-bleed) brightness(.8)}}",
 '<filter id="vb-bleed" x="-5%" y="-10%" width="110%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="2" seed="9"/><feDisplacementMap in="SourceGraphic" scale="2.6" xChannelSelector="R" yChannelSelector="G"/></filter>')
fam('resin',f"--p:#9a4300;--pi:#fff;--s:#f3dca6;--si:#3b1700;--r:13px;--face:{U('resin')};--paint:linear-gradient(115deg,#6d2a00,var(--c) 45%,#c46a08);--down:1px;--squash:.985;--t:90ms;--back:340ms;--ts:0 1px 2px rgb(40 12 0/.75);--sh:1px 1px 1px rgb(60 25 0/.35),3px 5px 8px -2px rgb(190 100 0/.45)",
 f"&::before{{background:url(${{u0('sprig')}}) right 3px center/auto 84% no-repeat,var(--paint)}}&:not([data-icon-only]):not([data-kind=quiet]){{padding-right:calc(var(--h)*.98)}}&[data-kind=secondary]{{--ts:none;--paint:linear-gradient(115deg,#e9c67c,var(--c) 45%,#fbeac0)}}&[data-icon-only]::before{{background:var(--paint)}}")
fam('matt',f"--p:#1c1d20;--pi:#f4f4f2;--s:#e7e6e2;--si:#17181a;--r:9px;--face:{U('matt')};--tile:{U('t-grain')};--down:1px;--t:80ms;--back:260ms")
fam('ground',f"--p:rgb(38 62 66/.9);--pi:#fff;--s:rgb(236 244 242/.72);--si:#15282b;--r:9px;--face:{U('ground')};--tile:{U('t-grain')};--down:1px;--t:80ms;--back:280ms;--sh:1px 1px 1px rgb(20 40 40/.22),2px 5px 9px -3px rgb(20 40 40/.28)",
 "&::before{-webkit-backdrop-filter:blur(7px);backdrop-filter:blur(7px)}")
fam('plain',"--p:#1d1f24;--pi:#fbf9f3;--s:#fbf9f3;--si:#1d1f24;--r:4px;--down:1px;--t:60ms;--back:160ms;--sh:2px 2px 0 rgb(29 31 36/.16);--shp:0 0 0 rgb(29 31 36/.16)",
 "&::before{border:1.5px solid var(--vb-edge,#1d1f24)}&[data-kind=quiet]::before{border:0}&:not([data-kind=quiet])::after{inset:3px;border:1px solid currentColor;border-radius:2px;opacity:.28}")
for n,(v,x,d) in F.items():
    sel=f'.vb[data-family={n}]'
    css=f"{sel}{{{v}}}"+x.replace('&',sel)
    need=("u" if "${u(" in css else None)
    head=""
    if "${u(" in css or "${u0(" in css:
        head="const u0 = (n) => new URL('./' + n + '.webp', import.meta.url).href;\n"
        if "${u(" in css: head+="const u = (n) => `url(\"${u0(n)}\")`;\n"
    body=f"export default {{\n  css: `{css.replace('url(${u0(', 'url(\"${u0(').replace(')}))',')}\"))') if False else css}`,\n"
    css=css.replace("url(${u0('t-fibre')})","${u('t-fibre')}").replace("url(${u0('t-news')})","${u('t-news')}").replace("url(${u0('sprig')})","${u('sprig')}")
    if "${u(" in css: head="const u = (n) => `url(\"${new URL('./' + n + '.webp', import.meta.url).href}\")`;\n"
    else: head=""
    body="export default {\n  css: `"+css+"`,\n"+(f"  defs: '{d}',\n" if d else '')+"};\n"
    open(f'{D}/family-{n}.js','w').write(head+body)
