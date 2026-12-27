fonts=['figtree','fraunces','bricolagegrotesque','outfit','sora','worksans','youngserif','oswald']
ff=''.join(f"@font-face{{font-family:{f};src:url({f}.woff2);font-weight:100 900}}" for f in fonts)
# id, name, primary words, secondary words
fam=[('glaze','Glazed ceramic','Book a table','Menu'),('anod','Anodised aluminium','Start a free trial','Docs'),('paper','Letterpressed paper','Read the story','Archive'),
('leather','Stitched leather','Add to bag','Sizes'),('enamel','Enamel and brass','Join the club','Events'),('rubber','Soft rubber','Play the demo','Sound'),
('felt','Cut felt','Sign up to class','Times'),('wood','Carved wood','Visit the workshop','Map'),('frost','Frosted glass','See the rooms','Rates'),
('tin','Stamped tin','Order a tin','Refills'),('news','Ink on newsprint','Subscribe weekly','Back issues'),('resin','Cast resin','Shop the drop','Lookbook')]
arrow='<svg viewBox="0 0 24 24"><path d="M4 12h15M13 6l6 6-6 6"/></svg>'
plus='<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>'
cells=''.join(f'''<div class="cell c-{i}"><button class="b lg {i} pri"><span>{p}</span></button><div class="row"><button class="b sm {i} sec"><span>{s}</span>{arrow}</button><button class="b sm {i} sec ico" aria-label="Add">{plus}</button></div><p>{n}</p></div>''' for i,n,p,s in fam)
def nine(i,extra=''):
    return f".b.{i}::after{{border-image:url({i}.webp) 56 fill/calc(var(--h)/2) {extra}stretch}}"
css=ff+'''
*{box-sizing:border-box;margin:0}body{width:1200px;height:900px;overflow:hidden;font-family:figtree;background:#dcd6cb url(t-news.webp);background-blend-mode:soft-light;position:relative}
body::after{content:"";position:fixed;inset:0;pointer-events:none;background:radial-gradient(120% 110% at 18% 0%,#fff8ea55,#0000 55%),radial-gradient(130% 120% at 50% 30%,#0000 55%,#3a2a1a30)}
main{display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(4,1fr);height:900px;padding:14px 20px}
.cell{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px}
.row{display:flex;gap:14px}p{font:500 12.5px figtree;color:#51483c;letter-spacing:.02em}
.b{--h:60px;--r:17px;--c:#888;--fg:#fff;position:relative;border:0;background:none;height:var(--h);padding:0 calc(var(--h)*.55);display:inline-flex;align-items:center;justify-content:center;gap:9px;border-radius:var(--r);color:var(--fg);font:650 18px/1 figtree;isolation:isolate;white-space:nowrap}
.b.sm{--h:42px;font-size:14.5px}.b.ico{width:var(--h);padding:0}
.b svg{width:1.15em;height:1.15em;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;position:relative}
.b span{position:relative}
.b::before,.b::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;z-index:-1}
.b::before{background:var(--c);box-shadow:var(--sh)}
.b{--sh:0 1px 1px #2a1a0a55,0 3px 5px #2a1a0a30,0 11px 18px -4px #2a1a0a45}
'''
css+=nine('glaze')+nine('anod')+nine('paper')+nine('enamel')+nine('rubber')+nine('felt')+nine('wood')+nine('frost')+nine('tin')+nine('resin')
css+=".b.leather::after{border-image:url(leather.webp) 56 fill/calc(var(--h)/2) round}"
css+='''
.glaze{--c:#1f6f73;--r:19px;font-family:youngserif!important;font-weight:400!important;letter-spacing:.01em}.glaze span,.glaze svg{filter:drop-shadow(0 1px 1px #0007)}
.glaze::before{background:url(t-speck.webp),radial-gradient(90% 140% at 50% 30%,#16686e,#0d474f)!important;background-size:200px,auto!important}
.glaze.sec{--c:#ece4d2;--fg:#153f45}.glaze.sec::before{background:url(t-speck.webp),#e9e0cc!important}.glaze.sec span,.glaze.sec svg{filter:none}
.anod{--r:7px;--fg:#fff;font-family:outfit!important;font-weight:600!important;letter-spacing:.015em}
.anod::before{background:url(t-brush.webp),linear-gradient(100deg,#b8431a,#e06428 38%,#c24c1d 62%,#d35a24)!important}
.anod.sec{--fg:#20242a}.anod.sec::before{background:url(t-brush.webp),linear-gradient(100deg,#b9bcc0,#e8e9ea 40%,#c3c6ca 65%,#dadcde)!important}
.anod span,.anod svg{filter:drop-shadow(0 -1px 0 #0004)}.anod.sec span{filter:drop-shadow(0 1px 0 #fff9)}
.paper{--r:5px;--fg:#1f2a44;font-family:fraunces!important;font-weight:600!important;--sh:0 1px 0 #fff8 inset,0 1px 1px #3a2a1a55,0 2px 3px #3a2a1a35,0 8px 14px -6px #3a2a1a50}
.paper::before{background:url(t-paper.webp),url(t-fibre.webp),#f4efe3!important;background-blend-mode:multiply,normal,normal}
.paper span,.paper svg{filter:drop-shadow(0 1px .3px #fff) drop-shadow(0 -.6px .3px #0008)}.paper.sec{--fg:#8a2b1c}
.leather{--r:13px;--fg:#fbeeda;font-family:worksans!important;font-weight:600!important}
.leather::before{background:url(t-leather.webp),radial-gradient(80% 130% at 45% 30%,#96501f,#6c3512)!important;background-size:150px,auto!important}
.leather.sec::before{background:url(t-leather.webp),radial-gradient(80% 130% at 45% 30%,#3d4a35,#27311f)!important;background-size:150px,auto!important}
.leather span,.leather svg{filter:drop-shadow(0 -1px .4px #0009) drop-shadow(0 1px .4px #ffd9a040)}
.enamel{--r:30px;--fg:#fdf6e3;font-family:sora!important;font-weight:600!important;font-size:17px!important}
.enamel::before{background:radial-gradient(90% 150% at 50% 20%,#24408f,#132459)!important}.enamel.sec{--fg:#4a1009}.enamel.sec::before{background:#efe6cf!important}.enamel.sm{font-size:14px!important}
.rubber{--r:30px;--fg:#14210b;font-family:bricolagegrotesque!important;font-weight:750!important;--sh:0 1px 2px #2a1a0a66,0 5px 7px #2a1a0a28,0 14px 20px -6px #2a1a0a50}
.rubber::before{background:url(t-rubber.webp),#8fbf3f!important}.rubber.sec{--fg:#f3f0ea}.rubber.sec::before{background:url(t-rubber.webp),#3b3d40!important}
.felt{--r:14px;--fg:#fff6ea;font-family:bricolagegrotesque!important;font-weight:700!important;--sh:none;filter:drop-shadow(0 1px 1px #2a1a0a70) drop-shadow(0 6px 6px #2a1a0a35)}
.felt::before{background:url(t-felt.webp),#b3362c!important;background-size:170px,auto!important;filter:url(#fuzz)}
.felt::after{filter:url(#fuzz)}.felt.sec{--fg:#2a2008}.felt.sec::before{background:url(t-felt.webp),#d9a62e!important;background-size:170px,auto!important}
.felt span,.felt svg{filter:drop-shadow(0 1px 1px #0006)}.felt.sec span,.felt.sec svg{filter:none}
.wood{--r:11px;--fg:#2c1606;font-family:youngserif!important;font-weight:400!important;font-size:17px!important}
.wood::before{background:url(t-wood.webp),linear-gradient(90deg,#c08a4e,#d19c5e 35%,#b98046 70%,#c99255)!important;background-size:330px 124px,auto!important}
.wood.sec{--fg:#f6e6cf}.wood.sec::before{background:url(t-wood.webp),#63391f!important;background-size:330px 124px,auto!important}
.wood span,.wood svg{filter:drop-shadow(0 1px .4px #ffe2b8aa) drop-shadow(0 -1px .4px #0006)}.wood.sec span,.wood.sec svg{filter:drop-shadow(0 -1px .4px #000b)}
.wood.sm{font-size:14px!important}
.cell.c-frost{position:relative}.cell.c-frost::before{content:"";position:absolute;inset:8px 14px 56px;border-radius:4px;background:url(photo.webp) center/cover;box-shadow:0 0 0 6px #f6f2ea,0 2px 3px 6px #2a1a0a30,0 12px 18px 0 #2a1a0a40}
.cell.c-frost p{position:relative}.cell.c-frost>.b,.cell.c-frost .row{z-index:1}
.frost{--fg:#1b1a17;--sh:0 8px 18px -4px #1006;}.b.frost{font-family:outfit!important;font-weight:600!important;--r:14px}
.b.frost::before{background:url(t-rubber.webp),#ffffffa8!important;backdrop-filter:blur(9px) saturate(1.5)}.b.frost{isolation:auto}.b.frost.sec{--fg:#fff}.b.frost.sec::before{background:url(t-rubber.webp),#14110d8c!important}
.tin{--r:12px;--fg:#f7edd5;font-family:oswald!important;font-weight:600!important;letter-spacing:.09em;text-transform:uppercase;font-size:17px!important}
.tin::before{background:url(t-speck.webp),#2b573e!important}.tin.sec{--fg:#7c1f14}.tin.sec::before{background:url(t-speck.webp),#eadbb0!important}.tin.sm{font-size:13.5px!important}
.tin span,.tin svg{filter:drop-shadow(0 1px 0 #ffffff55) drop-shadow(0 -1px 0 #0007)}
.news{--r:2px;--fg:#f1ead9;font-family:fraunces!important;font-weight:800!important;--sh:none}
.news::before{background:url(t-ink.webp),#1c1a18!important;filter:url(#bleed)}.news::after{display:none}
.news.pri{box-shadow:none}.cell.c-news{position:relative}.cell.c-news::before{content:"";position:absolute;inset:8px 22px 28px;background:url(t-news.webp),#d8d1bd;box-shadow:0 1px 2px #2a1a0a55,0 9px 16px -6px #2a1a0a55;filter:url(#torn)}
.cell.c-news>*{position:relative}.news.sec{--fg:#1c1a18}.news.sec::before{background:url(t-news.webp),#d8d1bd!important;box-shadow:inset 0 0 0 2px #1c1a18}
.resin{--r:20px;--fg:#2b0f00;font-family:sora!important;font-weight:700!important;font-size:17px!important;--sh:0 1px 2px #5a2a0055,0 8px 10px -3px #d9750a77,0 14px 22px -4px #b85a0066}
.resin::before{background:url(t-resin.webp),radial-gradient(75% 120% at 50% 75%,#ffc54a,#f2930f 55%,#c25a00)!important}
.resin.sec{--fg:#2b0f00;--sh:0 1px 2px #5a2a0040,0 8px 14px -5px #8a6a4066}.resin.sec::before{background:url(t-resin.webp),linear-gradient(#f8ead0d0,#f0d9a8e0)!important}
.resin.sm{font-size:14px!important}
'''
svg='''<svg width="0" height="0" style="position:absolute"><defs>
<filter id="fuzz" x="-10%" y="-20%" width="120%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="4.5" xChannelSelector="R" yChannelSelector="G"/></filter>
<filter id="bleed" x="-5%" y="-10%" width="110%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="2" seed="9"/><feDisplacementMap in="SourceGraphic" scale="2.6" xChannelSelector="R" yChannelSelector="G"/></filter>
<filter id="torn" x="-5%" y="-10%" width="110%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="4" seed="2"/><feDisplacementMap in="SourceGraphic" scale="7" xChannelSelector="R" yChannelSelector="G"/></filter></defs></svg>'''
open('sheet.html','w').write(f'<!doctype html><html lang="en-GB"><meta charset="utf-8"><title>Button set stills</title><style>{css}</style><body>{svg}<main>{cells}</main>')
