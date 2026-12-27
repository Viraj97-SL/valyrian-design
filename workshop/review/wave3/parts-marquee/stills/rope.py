from lib import *
from PIL import ImageFilter
random.seed(7)
# wall: dark, soft green-grey limewash
wall=M('wall','#2f3a39',.9); co=wall.coords(); wall.l(wall.ramp(wall.noise(co,1.3,9,.65),[(.3,'#263231'),(.72,'#3b4745')]),wall.b.inputs['Base Color'])
n1=wall.bump(wall.noise(co,7,8,.7),.5,.025); wall.bump(wall.noise(co,60,4),.4,.004,n1)
obj('wall',[(-6,.45,-4),(6,.45,-4),(6,.45,4),(-6,.45,4)],[(0,1,2,3)],wall,smooth=False)
rope=M('rope','#b39b70',.92); rope.l(rope.ramp(rope.noise(rope.coords(),150,4),[(.35,'#8a7248'),(.68,'#cbb488')]),rope.b.inputs['Base Color'])
def laid(pts,r=.016,turns=38,name='r'):
    pts=[Vector(p) for p in pts]; dense=[]
    for a,b in zip(pts,pts[1:]):
        n=max(2,int((b-a).length/.0035))
        dense+=[a.lerp(b,i/n) for i in range(n)]
    dense.append(pts[-1])
    for k in range(3):
        s=0; out=[]; prev=dense[0]
        for i,p in enumerate(dense):
            s+=(p-prev).length; prev=p; t=(dense[min(i+1,len(dense)-1)]-dense[max(i-1,0)]).normalized(); u=t.cross(Vector((0,1,0))).normalized(); v=t.cross(u); q=s*turns+k*2.094
            out.append(p+(u*math.cos(q)+v*math.sin(q))*r*.5)
        tube(name,out,r*.62,rope,10)
brass=M('brass','#c99a52',.24,1); brass.l(brass.ramp(brass.noise(brass.coords(),9,8,.7),[(.35,'#8a6530'),(.65,'#d9ab62')]),brass.b.inputs['Base Color'])
iron=M('iron','#1b1b1c',.42,1); iron.bump(iron.noise(iron.coords(),90,6),.3,.003)
def disc(name,prof,c,mat,seg=96):
    V=[];n=len(prof)
    for y,r in prof:
        V+=[(c[0]+r*math.cos(2*math.pi*j/seg),c[1]+y,c[2]+r*math.sin(2*math.pi*j/seg)) for j in range(seg)]
    F=[(i*seg+j,i*seg+(j+1)%seg,(i+1)*seg+(j+1)%seg,(i+1)*seg+j) for i in range(n-1) for j in range(seg)]
    obj(name,V,F,mat,sharp=35)
R=.17
def pulley(x,z):
    c=(x,.0,z)
    for y0 in (-.045,.045):
        disc('flange',[(y0-.012,R-.035),(y0-.014,R+.012),(y0-.006,R+.024),(y0+.006,R+.024),(y0+.014,R+.012),(y0+.012,R-.035),(y0-.012,R-.035)],c,brass)
    disc('groove',[(-.04,R-.022),(0,R-.038),(.04,R-.022)],c,brass)
    for k in range(5):
        a=k*2*math.pi/5+.3
        tube('spoke',[(x+math.cos(a)*.03,-.045,z+math.sin(a)*.03),(x+math.cos(a)*(R-.02),-.045,z+math.sin(a)*(R-.02))],lambda t:.017-.005*math.sin(t*3.14),brass,16)
    disc('hub',[(-.09,.001),(-.09,.022),(-.078,.03),(-.07,.052),(-.035,.055),(.45,.055)],c,brass,48)
    disc('nut',[(-.108,.001),(-.108,.018),(-.089,.022)],c,iron,6)
zr=.50
XP=1.45
pulley(-XP,zr-R+0.0); pulley(XP,zr-R+0.0)
def rz(x): return zr-.11*(1-(x/XP)**2)
laid([(x,-.0,rz(x)) for x in [-XP+2*XP*i/120 for i in range(121)]])
for s in (-1,1):
    laid([(s*(XP+R*math.sin(t)),0,zr-R+R*math.cos(t)) for t in [i/20*1.5708 for i in range(21)]]+[(s*(XP+R),0,-1.2)])
def wood(name,i,w,h,txt,sub,mark):
    px=1400/w; W_,H_=int(w*px),int(h*px)
    m=Image.new('L',(W_,H_),0); d=ImageDraw.Draw(m)
    words=txt.split('\n'); size=int(.092*px)
    y=H_*(.56 if mark else .5)-(len(words)-1)*size*.55-(size*.35 if sub else 0)
    for s in words:
        text_c(d,W_/2,y,s,font('youngserif',size),255,W_*.84); y+=size*1.1
    if sub: text_c(d,W_/2,y-size*.05,sub,font('instrumentsans',int(.044*px),600),230,W_*.8)
    if mark=='sun':
        cy=H_*.23; r=H_*.085; d.pieslice((W_/2-r,cy-r,W_/2+r,cy+r),180,360,fill=255)
        for k in range(7):
            a=math.pi+k*math.pi/6; d.line((W_/2+math.cos(a)*r*1.35,cy+math.sin(a)*r*1.35,W_/2+math.cos(a)*r*1.9,cy+math.sin(a)*r*1.9),fill=255,width=int(r*.17))
    if mark=='leaf':
        cy=H_*.23; r=H_*.11
        def lf(t,s): return (W_/2+(t*2-1)*r*1.35, cy+s*math.sin(math.pi*t)*r*.62*(1-.25*t))
        d.polygon([lf(k/30,-1) for k in range(31)]+[lf(k/30,1) for k in range(30,-1,-1)],fill=255)
        d.line((W_/2-r*1.7,cy,W_/2+r*.9,cy),fill=0,width=int(r*.09))
    burn=m.filter(ImageFilter.GaussianBlur(1.4)); halo=m.filter(ImageFilter.GaussianBlur(14))
    pb,ph=f'burn{i}.png',f'halo{i}.png'; burn.save(pb); halo.save(ph)
    g=M(name,rough=.55)
    ox=random.uniform(-9,9)
    tones=[('#a9713f','#d4a46a'),('#8a5a34','#b9864f'),('#b98d57','#dfbc85'),('#8f6238','#c29260'),('#a57a4c','#d3ab78')][i%5]
    def shifted(sc_,off):
        mv=g.n('VectorMath',operation='ADD'); g.l(g.coords(sc_),mv.inputs[0]); mv.inputs[1].default_value=(off,off*.7,off*1.3); return mv.outputs[0]
    broad=g.noise(shifted((1.3,3,22),ox),1,3,.55,.35)
    lines=g.noise(shifted((2.4,8,95),ox*2),1,4,.6,.15)
    base=g.ramp(broad,[(.38,tones[0]),(.62,tones[1])])
    base=g.mix(.8,base,g.ramp(lines,[(.36,'#8f8378'),(.52,'#ffffff')]),'MULTIPLY')
    fine=g.noise(g.coords((30,60,420)),1,4,.6)
    base=g.mix(.5,base,g.ramp(fine,[(.35,'#9c948c'),(.65,'#ffffff')]),'MULTIPLY')
    th=g.tex(ph,True,'EXTEND'); tb=g.tex(pb,True,'EXTEND')
    sc1=g.n('Math',operation='MULTIPLY',use_clamp=True); g.l(th.outputs[0],sc1.inputs[0]); sc1.inputs[1].default_value=1.2
    base=g.mix(sc1.outputs[0],base,'#7a3f18')
    char=g.mix(g.noise(g.coords(),90,5),'#140804','#34180a')
    col=g.mix(tb.outputs[0],base,char)
    g.l(col,g.b.inputs['Base Color'])
    n1=g.bump(fine,.25,.002)
    inv=g.n('Math',operation='SUBTRACT'); inv.inputs[0].default_value=1; g.l(tb.outputs[0],inv.inputs[1]); g.bump(inv.outputs[0],.8,.006,n1)
    return g
def tag(i,x,w,h,txt,sub,mark,shape,tilt,yaw):
    top=rz(x)
    e=empty((x,0,top-.125),(0,tilt,yaw))
    N=96; pts=[]
    for k in range(N):
        a=2*math.pi*k/N; c_,s_=math.cos(a),math.sin(a); ex=.22 if shape!='oval' else .8
        X=w/2*math.copysign(abs(c_)**ex,c_); Z=h/2*math.copysign(abs(s_)**ex,s_)
        if shape=='arch' and s_>0: Z=h/2*(.45*math.copysign(abs(s_)**ex,s_)+.55*math.sqrt(max(0,1-c_*c_))**.8)
        X+=noise.noise(Vector((i*3+c_*2,s_*2,0)))*.006; Z+=noise.noise(Vector((c_*2,i*5+s_*2,0)))*.006
        pts.append((X,Z-h/2))
    T=.052
    V=[(X,-T/2,Z) for X,Z in pts]+[(X,T/2,Z) for X,Z in pts]
    U=[(X/w+.5,Z/h+1) for X,Z in pts]*2
    F=[tuple(range(N)),tuple(range(N,2*N))[::-1]]+[(k,k+N,(k+1)%N+N,(k+1)%N) for k in range(N)]
    o=obj('tag',V,F,wood('w%d'%i,i,w,h,txt,sub,mark),U,smooth=True,sharp=50,parent=e)
    md=o.modifiers.new('b','BEVEL'); md.width=.011; md.segments=4; md.limit_method='ANGLE'; md.angle_limit=math.radians(50)
    bpy.context.view_layer.update()
    for s in (-1,1):
        hx=s*w*.28; hz=-.05 if shape=='square' else (-.07 if shape=='arch' else -.075)
        disc('hole',[(-T/2-.001,.0001),(-T/2-.0012,.015),(-T/2+.004,.017)],(hx,0,hz),iron,32)
        bpy.context.object
        for ob_ in sc.collection.objects[-1:]: ob_.parent=e
        wx=x+hx*math.cos(tilt); topz=rz(wx)
        inv=e.matrix_world.inverted()
        a=e.matrix_world@Vector((hx,-T/2-.006,hz)); 
        laid([a,(wx,-.022,topz-.012),(wx,-.008,topz+.017),(wx,.018,topz+.004)],.008,120,'loop')
        k=e.matrix_world@Vector((hx,-T/2-.012,hz))
        laid([k+Vector((-.011,0,.004)),k+Vector((0,-.006,-.008)),k+Vector((.011,0,.004))],.011,150,'knot')
tag(0,-1.08,.43,.50,'Hill\nFarm','SAMPLE NAME','sun','arch',.05,.14)
tag(1,-.54,.50,.40,'The Print\nRoom',None,None,'square',-.045,-.1)
tag(2,.05,.60,.54,'Möbelwerk-\nstätte Nord','SINCE YOUR YEAR','leaf','square',.02,.06)
tag(3,.64,.48,.43,'Corner\nBakery',None,'sun','oval',.06,-.12)
tag(4,1.08,.36,.45,'Co-op',None,'leaf','arch',-.05,.12)
sun((.55,.6,-.6),3.2,'#ffd4a0',2)
area((-2.2,-1.6,.6),(0,0,.1),.7,2,45,'#ffe2c0'); area((2.4,-1.2,-.3),(0,0,0),1,1.5,14,'#a9c4ff'); area((0,-.6,1.7),(0,.3,.3),3,.4,12,'#fff2e0'); world('#46545c',.35)
camera((-.45,-4.35,.20),(.17,0,.16),56,1.8,(0,0,.2))
render()
