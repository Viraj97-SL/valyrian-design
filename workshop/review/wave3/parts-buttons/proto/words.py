import json,numpy as np
def m3d(w,h,q):
    A=[];b=[]
    for (x,y),(u,v) in zip(((0,0),(w,0),(w,h),(0,h)),q):
        A+=[[x,y,1,0,0,0,-u*x,-u*y],[0,0,0,x,y,1,-v*x,-v*y]];b+=[u,v]
    a,b_,c,d,e,f,g,i=np.linalg.solve(A,b)
    return f"matrix3d({a},{d},0,{g},{b_},{e},0,{i},0,0,1,0,{c},{f},0,1)"
ff=''.join(f"@font-face{{font-family:{f};src:url({f}.woff2);font-weight:100 900}}" for f in ['fraunces','bricolagegrotesque','ebgaramond','spacemono','figtree'])
def page(name,items,extra=''):
    q=json.load(open(name+'.json')); els=''
    for key,cls,html in items:
        p=q[key]; w=np.linalg.norm(np.subtract(p[1],p[0])); h=np.linalg.norm(np.subtract(p[3],p[0]))
        els+=f'<div class="l {cls}" style="width:{w:.0f}px;height:{h:.0f}px;transform:{m3d(round(w),round(h),p)}">{html}</div>'
    open(name+'.html','w').write(f'''<!doctype html><html lang="en-GB"><meta charset="utf-8"><title>{name}</title><style>{ff}*{{margin:0;box-sizing:border-box}}body{{width:1200px;height:900px;overflow:hidden;background:url({name}.png)}}
.l{{position:absolute;left:0;top:0;transform-origin:0 0;display:flex;flex-direction:column;align-items:center;justify-content:center;white-space:nowrap;line-height:1.1}}{extra}</style><svg width="0" height="0" style="position:absolute"><filter id="ink" x="-5%" y="-10%" width="110%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="2" seed="3"/><feDisplacementMap in="SourceGraphic" scale="2.4"/></filter></svg>{els}''')
page('dough',[('slip','a','Order Saturday’s loaf')],".a{font:600 46px fraunces;color:#2a1605;mix-blend-mode:multiply;filter:url(#ink)}")
page('carabiner',[('label','a','Add to pack')],".a{font:750 62px bricolagegrotesque;color:#10343a;letter-spacing:.01em;filter:url(#ink)}")
page('rope',[('plate','a','Ask for an invitation')],".a{font:600 46px ebgaramond;color:#241503;letter-spacing:.03em;text-shadow:0 1.5px 0 #ffe9b0aa,0 -1px 0 #0008}")
page('carbon',[('top','a','<small>Your code (sample)</small><b>SAMPLE-20</b><u>Copy code</u>'),('copy','c','<b>SAMPLE-20</b>')],
".a{color:#1c1b1a;gap:14px}.a small{font:500 28px figtree;color:#4a463f}.a b{font:700 92px spacemono;letter-spacing:.04em}.a u{font:700 36px figtree;text-decoration:none;border:4px solid #8e2a14;color:#8e2a14;border-radius:8px;padding:6px 30px;filter:url(#ink)}.c{font:400 82px spacemono;letter-spacing:.04em;color:#152a78;mix-blend-mode:multiply;filter:url(#ink) blur(.6px);opacity:.88}")
