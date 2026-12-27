# A grain of sand, a crystal, a wafer, a circuit, a city. One Blender scene, every shape made in code.
# Needs: pip install bpy numpy pillow (Blender 5.3 as a module). Run it from this folder.
#   python scene.py --frames 0,20,40,60,80,100,119 --out raw/look        look development, 1280x720
#   python scene.py --frames all --out raw/d                              the film, finished frames are skipped
#   python scene.py --frames all --out raw/m --w 576 --h 1024             the film again, framed for phones
# Then: python grade.py raw/d frames/d 80
# The grain stays at the origin for the whole film. The crystal grows under it, the ingot is sliced
# under it, and the circuit that becomes a city is laid out round it. p runs from 0 to 1.
import bpy, bmesh, math, sys, os, time
import numpy as np
from mathutils import Vector, noise as mnoise

argv=sys.argv[1:]
def arg(n,d): return type(d)(argv[argv.index('--'+n)+1]) if '--'+n in argv else d
def smooth(t): t=max(0.,min(1.,t)); return t*t*(3-2*t)
def step(p,a,b): return smooth((p-a)/(b-a))
def lerp(a,b,t): return a+(b-a)*t

W,H,SPP=arg('w',1280),arg('h',720),arg('spp',24); OUT=arg('out','raw/look'); N=120; TALL=H>W
R=10.0                       # wafer radius
GR=0.52                      # grain radius
rng=np.random.default_rng(11)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene; sc.render.engine='CYCLES'; C=sc.cycles; C.device='CPU'; C.samples=SPP
C.use_adaptive_sampling=True; C.seed=5; C.use_animated_seed=False; C.adaptive_threshold=arg('thr',.03); C.adaptive_min_samples=8
C.use_denoising=True; C.denoiser='OPENIMAGEDENOISE'; C.max_bounces=8; C.diffuse_bounces=2; C.glossy_bounces=4
C.transmission_bounces=8; C.caustics_reflective=C.caustics_refractive=False; C.sample_clamp_indirect=4
C.filter_width=1.4
sc.render.resolution_x,sc.render.resolution_y=W,H; sc.render.use_persistent_data=False
sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'

# ---------- node helpers ----------
class G:
    def __init__(s,name):
        s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.t.nodes.clear()
        s.out=s.n('OutputMaterial'); s.b=s.n('BsdfPrincipled'); s.l(s.b.outputs[0],s.out.inputs[0])
    def n(s,k,**kw):
        x=s.t.nodes.new('ShaderNode'+k)
        for a,v in kw.items(): setattr(x,a,v)
        return x
    def l(s,a,b): s.t.links.new(a,b)
    def put(s,k,v):
        i=s.b.inputs[k]
        if hasattr(v,'links'): s.l(v,i)
        else: i.default_value=(*v,1) if isinstance(v,tuple) else v
    def math(s,op,a,b=None,c=None,clamp=False):
        x=s.n('Math',operation=op,use_clamp=clamp)
        for i,v in enumerate((a,b,c)):
            if v is None: continue
            if hasattr(v,'links'): s.l(v,x.inputs[i])
            else: x.inputs[i].default_value=v
        return x.outputs[0]
    def mul(s,a,b): return s.math('MULTIPLY',a,b)
    def add(s,a,b): return s.math('ADD',a,b)
    def value(s,name):
        x=s.n('Value'); x.name=x.label=name; return x.outputs[0]
    def noise(s,vec,scale,detail=3,rough=.55):
        x=s.n('TexNoise'); s.l(vec,x.inputs['Vector']); x.inputs['Scale'].default_value=scale; x.inputs['Detail'].default_value=detail; x.inputs['Roughness'].default_value=rough; return x.outputs[0]
    def obj(s): return s.n('TexCoord').outputs['Object']
    def pos(s): return s.n('NewGeometry').outputs['Position']
    def vmul(s,v,k):
        x=s.n('VectorMath',operation='MULTIPLY'); s.l(v,x.inputs[0]); x.inputs[1].default_value=k; return x.outputs[0]
    def sep(s,v):
        x=s.n('SeparateXYZ'); s.l(v,x.inputs[0]); return x.outputs
    def xyz(s,x,y,z=0.):
        c=s.n('CombineXYZ')
        for i,v in enumerate((x,y,z)):
            if hasattr(v,'links'): s.l(v,c.inputs[i])
            else: c.inputs[i].default_value=v
        return c.outputs[0]
    def mix(s,f,a,b):
        x=s.n('Mix',data_type='RGBA')
        for i,v in ((0,f),(6,a),(7,b)):
            if hasattr(v,'links'): s.l(v,x.inputs[i])
            else: x.inputs[i].default_value=v if i==0 else (*v,1)
        return x.outputs[2]
    def ramp(s,f,stops,interp='LINEAR'):
        x=s.n('ValToRGB'); s.l(f,x.inputs[0]); r=x.color_ramp; r.interpolation=interp; e=r.elements
        while len(e)<len(stops): e.new(.5)
        for i,(p,col) in enumerate(stops): e[i].position=p; e[i].color=(*col,1)
        return x.outputs[0]
    def image(s,img,uv,interp='Linear'):
        x=s.n('TexImage'); x.image=img; x.interpolation=interp; x.extension='EXTEND'; s.l(uv,x.inputs[0]); return x.outputs[0]
    def bump(s,h,strength,dist,normal=None):
        x=s.n('Bump'); s.l(h,x.inputs['Height']); x.inputs['Strength'].default_value=strength; x.inputs['Distance'].default_value=dist
        if normal is not None: s.l(normal,x.inputs['Normal'])
        s.l(x.outputs[0],s.b.inputs['Normal']); return x.outputs[0]

def link(name,me,mat=None):
    o=bpy.data.objects.new(name,me); sc.collection.objects.link(o)
    if mat: me.materials.append(mat)
    return o
def mesh_from(name,verts,faces):
    me=bpy.data.meshes.new(name); me.from_pydata(verts,[],faces); me.update(); return me

# ======================================================================
# the floorplan: one drawing that is a chip when flat and a city when built
# ======================================================================
PLAZA=1.35
blocks=[]      # x0,y0,x1,y1,height,kind,rand
streets=[]     # x0,y0,x1,y1,width  (centre lines, for lamps)
def inside(x,y,m=0.): return math.hypot(x,y)<R-.25-m
def add_block(x0,y0,x1,y1,hh,kind):
    if x1-x0<.035 or y1-y0<.035: return
    cx,cy=(x0+x1)/2,(y0+y1)/2
    far=max(math.hypot(x,y) for x in (x0,x1) for y in (y0,y1))
    if far>R-.3: return
    near=min(math.hypot(max(x0,min(0,x1)),max(y0,min(0,y1))),R)
    if near<PLAZA+.12: return
    d=math.hypot(cx,cy)
    tall=1+3.2*math.exp(-((d-2.7)/1.7)**2)*rng.random()**1.4+.6*math.exp(-((d-2.6)/2.4)**2)
    if kind==3 and 1.9<d<4.6 and cy>.3 and rng.random()<.22: tall*=1.2
    blocks.append((x0,y0,x1,y1,hh*tall,kind,rng.random()))
def fill(x0,y0,x1,y1,kind):
    w,h=x1-x0,y1-y0
    if kind==0:                       # standard cell rows: terraces
        rh=.105; y=y0
        while y+rh*.7<y1:
            x=x0
            while x<x1-.03:
                bw=rng.uniform(.05,.17); add_block(x,y,min(x+bw-.014,x1),min(y+rh*.68,y1),rng.uniform(.05,.12),0); x+=bw
            y+=rh
    elif kind==1:                     # memory arrays: regular halls
        nx=max(1,int(w/.19)); ny=max(1,int(h/.11))
        for i in range(nx):
            for j in range(ny): add_block(x0+i*w/nx+.012,y0+j*h/ny+.012,x0+(i+1)*w/nx-.012,y0+(j+1)*h/ny-.012,.075,1)
    else:                             # a large unit with plant on its roof: towers
        add_block(x0+.02,y0+.02,x1-.02,y1-.02,rng.uniform(.10,.17),2)
        for _ in range(int(3+w*h*14)):
            bw=rng.uniform(.06,max(.07,w*.3)); bh=rng.uniform(.06,max(.07,h*.3))
            ax=rng.uniform(x0+.04,max(x0+.041,x1-.04-bw)); ay=rng.uniform(y0+.04,max(y0+.041,y1-.04-bh))
            add_block(ax,ay,ax+bw,ay+bh,rng.uniform(.18,.46),3)
def split(x0,y0,x1,y1,depth):
    w,h=x1-x0,y1-y0
    if depth>=4 or max(w,h)<.75 or (depth>=2 and rng.random()<.2):
        k=rng.choice([0,0,0,1,1,2]); fill(x0,y0,x1,y1,int(k)); return
    g=[.15,.11,.085,.07][depth]
    if w>h:
        m=x0+w*rng.uniform(.35,.65); streets.append((m,y0,m,y1,g)); split(x0,y0,m-g/2,y1,depth+1); split(m+g/2,y0,x1,y1,depth+1)
    else:
        m=y0+h*rng.uniform(.35,.65); streets.append((x0,m,x1,m,g)); split(x0,y0,x1,m-g/2,depth+1); split(x0,m+g/2,x1,y1,depth+1)
DIE,LANE=3.6,.26
for i in range(-3,3):
    for j in range(-3,3):
        x0,y0=i*DIE+LANE/2,j*DIE+LANE/2
        split(x0,y0,x0+DIE-LANE,y0+DIE-LANE,0)
for k in range(-3,4):
    c=k*DIE; e=math.sqrt(max(0,(R-.3)**2-c*c))
    if e>0:
        g_=LANE if k%2==0 else .13
        streets.append((c,-e,c,e,g_)); streets.append((-e,c,e,c,g_))
DIAG=[((-6.9,-6.0),(-1.05,-.85)),((1.05,.85),(6.9,6.4)),((-1.1,.75),(-7.4,5.0)),((1.1,-.7),(7.5,-4.6))]

# ---------- street map and lamp light, drawn once ----------
TEX=4096; S=2*R
def px(v): return int(round((v/S+.5)*TEX))
road=np.zeros((TEX,TEX),np.float32); mark=np.zeros((TEX,TEX),np.float32)
def rect(a,x0,y0,x1,y1,v=1.):
    a[max(0,px(y0)):max(0,px(y1)),max(0,px(x0)):max(0,px(x1))]=v
lamps=[]
for (x0,y0,x1,y1,g) in streets:
    vert=abs(x1-x0)<1e-6
    if vert:
        rect(road,x0-g/2,y0,x0+g/2,y1); rect(mark,x0-.004,y0,x0+.004,y1)
    else:
        rect(road,x0,y0-g/2,x1,y0+g/2); rect(mark,x0,y0-.004,x1,y0+.004)
    L=math.hypot(x1-x0,y1-y0); gap=.17 if g>.2 else (.30 if g>.12 else .42)
    n=int(L/gap)
    for i in range(n+1):
        t=(i+.5)/(n+1); side=1 if i%2 else -1; off=side*g*.42
        x=x0+(x1-x0)*t+(off if vert else 0); y=y0+(y1-y0)*t+(0 if vert else off)
        if inside(x,y) and math.hypot(x,y)>PLAZA+.05: lamps.append((x,y,1.7 if g>.2 else (.8 if g>.12 else .45)))
# the square: two ring roads round the grain
for k in range(22):
    a=2*math.pi*k/22; lamps.append((PLAZA*.93*math.cos(a),PLAZA*.93*math.sin(a),.8))
for k in range(8):
    a=2*math.pi*(k+.5)/8; lamps.append((.82*math.cos(a),.82*math.sin(a),.55))
for k in range(190):                      # the outer ring boulevard
    a=2*math.pi*k/190; lamps.append(((R-.16)*math.cos(a),(R-.16)*math.sin(a),.8))
for (ax,ay),(bx,by) in DIAG:
    L=math.hypot(bx-ax,by-ay); n=int(L/.11)
    for i in range(n):
        t=(i+.5)/n; x,y=ax+(bx-ax)*t,ay+(by-ay)*t
        rect(road,x-.09,y-.09,x+.09,y+.09)
        nx,ny=-(by-ay)/L,(bx-ax)/L; o=.085 if i%2 else -.085
        lamps.append((x+nx*o,y+ny*o,1.7))
blocks[:]=[b for b in blocks if not any(abs((bx-ax)*((b[1]+b[3])/2-ay)-(by-ay)*((b[0]+b[2])/2-ax))/math.hypot(bx-ax,by-ay)<.17 and
           min(ax,bx)-.1<(b[0]+b[2])/2<max(ax,bx)+.1 and min(ay,by)-.1<(b[1]+b[3])/2<max(ay,by)+.1 for (ax,ay),(bx,by) in DIAG)]
light=np.zeros((TEX,TEX),np.float32)
KR=int(.36/S*TEX); yy,xx=np.mgrid[-KR:KR+1,-KR:KR+1].astype(np.float32)*(S/TEX)
r2=xx*xx+yy*yy
kern=(1/(1+r2/(.062**2))**1.6)*np.clip(1-r2/(.36**2),0,1)
for (x,y,s) in lamps:
    cx,cy=px(x),px(y)
    if KR<=cx<TEX-KR and KR<=cy<TEX-KR: light[cy-KR:cy+KR+1,cx-KR:cx+KR+1]+=kern*s
light=np.minimum(light,2.6)
yg,xg=np.mgrid[0:TEX,0:TEX].astype(np.float32); xg=(xg/TEX-.5)*S; yg=(yg/TEX-.5)*S
rad=np.hypot(xg,yg)
def image(name,rgb):
    img=bpy.data.images.new(name,TEX,TEX,alpha=True,float_buffer=True); img.colorspace_settings.name='Non-Color'
    a=np.ones((TEX,TEX,4),np.float32)
    for i in range(3): a[...,i]=rgb[i]
    img.pixels.foreach_set(a.ravel()); img.pack(); return img
# fine routing drawn inside blocks and lanes, seen when the surface is still a chip
route=np.zeros((TEX,TEX),np.float32)
for _ in range(5200):
    a=rng.random()*2*math.pi; d=math.sqrt(rng.random())*(R-.5); x,y=d*math.cos(a),d*math.sin(a); L=rng.uniform(.1,.9); n=int(rng.integers(2,7))
    for k in range(n):
        o=k*.026
        if _%2: rect(route,x,y+o,x+L,y+o+.008); rect(route,x+L-.008,y+o,x+L,y+o+.008)
        else:   rect(route,x+o,y,x+o+.008,y+L)
IMG_A=image('plan',(road,mark,route))
IMG_L=image('lamp',(light,light,light))
del yg,xg

def plan_uv(g,vec):
    x,y,_=g.sep(vec)
    return g.xyz(g.add(g.mul(x,1/S),.5),g.add(g.mul(y,1/S),.5))
VALUES={}
def V(g,name):
    s=g.value(name); VALUES.setdefault(name,[]).append(s.node); return s
def setv(name,v):
    for n in VALUES.get(name,[]): n.outputs[0].default_value=v
LAMP=(1.0,.50,.17)     # sodium and warm tungsten

def lit_front(g,uvvec):
    """1 where the wave of lamps coming from the square has passed"""
    x,y,_=g.sep(uvvec); r=g.math('SQRT',g.add(g.mul(x,x),g.mul(y,y)))
    return g.math('MULTIPLY_ADD',g.math('SUBTRACT',V(g,'front'),r),.9,0,clamp=True)

# ---------- ground: the wafer face, then the streets ----------
def ground_mat():
    g=G('ground'); P=g.pos(); uv=plan_uv(g,P)
    plan=g.sep(g.image(IMG_A,uv)); road,mark,route=plan[0],plan[1],plan[2]
    x,y,_=g.sep(P)
    city=V(g,'city'); chip=V(g,'chip')
    # thin film colour by die, only a breath of it
    cell=g.n('TexWhiteNoise',noise_dimensions='2D'); g.l(g.xyz(g.math('FLOOR',g.mul(g.add(x,DIE*3),1/DIE)),g.math('FLOOR',g.mul(g.add(y,DIE*3),1/DIE))),cell.inputs['Vector'])
    sweep=g.math('FRACT',g.add(g.add(g.mul(x,.045),g.mul(y,.028)),g.mul(cell.outputs['Value'],.16)))
    film=g.ramp(sweep,[(0,(.15,.13,.12)),(.22,(.27,.16,.11)),(.45,(.28,.22,.10)),(.65,(.13,.18,.12)),(.85,(.20,.13,.14)),(1,(.15,.13,.12))])
    si=g.mix(g.mul(chip,road),g.mix(chip,(.30,.305,.32),film),(.80,.46,.22))      # bare wafer, then copper lanes
    si=g.mix(g.mul(chip,route),si,(.62,.48,.28))
    grain=g.noise(P,38,4,.65)
    asphalt=g.mix(grain,(.012,.011,.010),(.034,.030,.026))
    asphalt=g.mix(g.mul(mark,.6),asphalt,(.18,.14,.08))
    yard=g.mix(g.noise(P,11,4,.7),(.006,.007,.006),(.022,.021,.017))
    cg=g.mix(road,yard,asphalt)
    r_=g.math('SQRT',g.add(g.mul(x,x),g.mul(y,y)))
    paving=g.mul(g.math('LESS_THAN',r_,PLAZA*.86),g.math('LESS_THAN',g.math('FRACT',g.mul(r_,7.5)),.12))
    cg=g.mix(paving,cg,(.11,.085,.055))
    g.put('Base Color',g.mix(city,si,cg))
    g.put('Metallic',g.math('SUBTRACT',1,city))
    g.put('Roughness',g.math('MULTIPLY_ADD',city,.56,g.add(.13,g.mul(g.noise(P,1.7,3),.07))))
    g.put('Specular IOR Level',g.math('MULTIPLY_ADD',city,-.35,.5))
    lm=g.sep(g.image(IMG_L,uv))[0]
    lm=g.mul(lm,lit_front(g,P))
    alb=g.math('MULTIPLY_ADD',road,g.math('MULTIPLY_ADD',grain,.9,.55),.34)
    g.put('Emission Color',LAMP)
    g.put('Emission Strength',g.mul(g.mul(g.mul(g.math('POWER',lm,1.25),alb),city),2.0))
    return g.m

# ---------- buildings ----------
def block_mat():
    g=G('blocks'); P=g.pos(); N_=g.n('NewGeometry').outputs['True Normal']
    nz=g.sep(N_)[2]; roof=g.math('GREATER_THAN',nz,.6)
    rnd=g.n('Attribute',attribute_name='rnd').outputs['Fac']; kind=g.n('Attribute',attribute_name='kind').outputs['Fac']
    city=V(g,'city')
    chipcol=g.ramp(rnd,[(0,(.10,.11,.14)),(.3,(.30,.31,.34)),(.55,(.80,.45,.22)),(.72,(.07,.075,.09)),(.86,(.86,.62,.28)),(1,(.40,.41,.44))],'CONSTANT')
    roofcol=g.ramp(g.math('FRACT',g.mul(rnd,7.3)),[(0,(.10,.11,.12)),(.3,(.22,.23,.24)),(.5,(.20,.085,.05)),(.68,(.09,.14,.11)),(.8,(.36,.20,.10)),(1,(.05,.05,.055))],'CONSTANT')
    wall=g.ramp(g.math('FRACT',g.mul(rnd,13.7)),[(0,(.075,.035,.022)),(.4,(.11,.085,.062)),(.7,(.045,.043,.042)),(1,(.13,.10,.07))])
    citycol=g.mix(roof,wall,roofcol)
    xx,yy_,_=g.sep(P)
    cells=g.n('TexWhiteNoise',noise_dimensions='2D'); g.l(g.xyz(g.math('FLOOR',g.mul(xx,1/.055)),g.math('FLOOR',g.mul(yy_,1/.031))),cells.inputs['Vector'])
    big=g.math('GREATER_THAN',kind,1.5)
    chipcol=g.mix(g.mul(big,g.math('GREATER_THAN',cells.outputs['Value'],.45)),chipcol,g.ramp(cells.outputs['Value'],[(.45,(.30,.30,.32)),(.7,(.62,.46,.30)),(1,(.55,.56,.57))]))
    col=g.mix(city,chipcol,citycol)
    g.put('Base Color',col)
    g.put('Metallic',g.math('MAXIMUM',g.math('SUBTRACT',1,city),g.mul(roof,.75)))
    g.put('Roughness',g.math('MULTIPLY_ADD',city,.22,g.add(.20,g.mul(g.noise(P,6,3),.14))))
    # standing seams on the roofs
    x,y,z=g.sep(P)
    seam=g.math('LESS_THAN',g.math('FRACT',g.mul(x,1/.026)),.16)
    g.bump(g.mul(seam,g.mul(roof,city)),.5,.006)
    # windows: warm, few, set in a grid
    u=g.add(x,y); floor=.043; bay=.034
    fu=g.math('FRACT',g.mul(u,1/bay)); fz=g.math('FRACT',g.mul(z,1/floor))
    pane=g.mul(g.mul(g.math('GREATER_THAN',fu,.18),g.math('LESS_THAN',fu,.86)),g.mul(g.math('GREATER_THAN',fz,.28),g.math('LESS_THAN',fz,.80)))
    cid=g.n('TexWhiteNoise',noise_dimensions='4D'); g.l(g.xyz(g.math('FLOOR',g.mul(u,1/bay)),g.math('FLOOR',g.mul(z,1/floor)),g.math('ROUND',g.mul(rnd,997))),cid.inputs['Vector'])
    on=g.math('GREATER_THAN',cid.outputs['Value'],.91)
    front=lit_front(g,P)
    win=g.mul(g.mul(g.mul(pane,on),g.math('SUBTRACT',1,roof)),g.mul(city,front))
    lm=g.mul(g.sep(g.image(IMG_L,plan_uv(g,P)))[0],front)
    spill=g.mul(g.mul(lm,g.math('POWER',2.718,g.mul(z,-9))),g.mul(city,g.math('SUBTRACT',1,g.mul(roof,.75))))
    wcol=g.ramp(cid.outputs['Color'],[(0,(1,.44,.13)),(.5,(1,.60,.27)),(1,(1,.76,.48))])
    g.put('Emission Color',g.mix(g.math('GREATER_THAN',win,.5),LAMP,wcol))
    g.put('Emission Strength',g.add(g.mul(win,g.add(.28,g.mul(cid.outputs['Value'],.75))),g.mul(spill,.13)))
    return g.m

BM=block_mat(); GM=ground_mat()
# one mesh for all blocks, rebuilt in height each frame
NB=len(blocks)
B=np.array([b[:4] for b in blocks]); BH=np.array([b[4] for b in blocks]); BR=np.array([b[6] for b in blocks]); BK=np.array([b[5] for b in blocks],float)
BD=np.hypot((B[:,0]+B[:,2])/2,(B[:,1]+B[:,3])/2)
faces=[]
for i in range(NB):
    o=8*i
    faces+=[(o,o+3,o+2,o+1),(o+4,o+5,o+6,o+7),(o,o+1,o+5,o+4),(o+1,o+2,o+6,o+5),(o+2,o+3,o+7,o+6),(o+3,o,o+4,o+7)]
def block_verts(rise,appear):
    """rise: 0 flat circuit, 1 built city. appear: radius of the etched area"""
    etched=np.clip((appear-BD)/1.2,0,1)
    front=np.clip(rise*1.6-BD/R*.6,0,1); front=front*front*(3-2*front)
    h=(.004+(np.minimum(BH,.075)*.12)*etched+.007*(BK==3))+front*BH
    z0=np.where(etched>0,0,-.02); h=np.where(etched>0,h,-.01)
    v=np.empty((NB,8,3),np.float32)
    x0,y0,x1,y1=B.T
    for k,(xa,ya) in enumerate(((x0,y0),(x1,y0),(x1,y1),(x0,y1))):
        v[:,k]=np.stack([xa,ya,z0],1); v[:,k+4]=np.stack([xa,ya,h],1)
    return v.reshape(-1,3)
me=mesh_from('city',block_verts(0,0),faces); city_o=link('city',me,BM)
for nm,arr in (('rnd',BR),('kind',BK)):
    at=me.attributes.new(nm,'FLOAT','FACE'); at.data.foreach_set('value',np.repeat(arr,6).astype(np.float32))
bev=city_o.modifiers.new('b','BEVEL'); bev.width=.005; bev.segments=1; bev.limit_method='ANGLE'

# lamp posts and their heads
def lamp_geo():
    pv=[];pf=[];hv=[];hf=[]
    ico=bmesh.new(); bmesh.ops.create_icosphere(ico,subdivisions=1,radius=1); iv=[v.co.copy() for v in ico.verts]; iff=[[v.index for v in f.verts] for f in ico.faces]; ico.free()
    for x,y,s in lamps:
        o=len(pv); r=.0042; hh=.062+.02*(s>.9)
        for z in (0,hh):
            pv+= [(x-r,y-r,z),(x+r,y-r,z),(x+r,y+r,z),(x-r,y+r,z)]
        pf+=[(o,o+1,o+5,o+4),(o+1,o+2,o+6,o+5),(o+2,o+3,o+7,o+6),(o+3,o,o+4,o+7)]
        o=len(hv); k_=.0085 if s>.9 else .0048; hv+=[(x+v.x*k_,y+v.y*k_,hh+v.z*k_*.8) for v in iv]; hf+=[[o+i for i in f] for f in iff]
    return mesh_from('posts',pv,pf),mesh_from('heads',hv,hf)
pm,hm=lamp_geo()
g=G('iron'); g.put('Base Color',(.08,.075,.07)); g.put('Metallic',1.); g.put('Roughness',.45); posts=link('posts',pm,g.m)
g=G('bulb'); g.put('Base Color',(.2,.15,.08)); g.put('Emission Color',(1,.58,.22)); g.put('Emission Strength',g.mul(lit_front(g,g.pos()),V(g,'bulbs'))); heads=link('heads',hm,g.m)

# ======================================================================
# crystal, ingot and wafers: one loft whose outline changes
# ======================================================================
def silicon(name,base,rough,ridge=0.,line=0.):
    g=G(name); P=g.obj(); g.put('Base Color',base); g.put('Metallic',1.)
    n=g.noise(P,.55,3,.5); g.put('Roughness',g.math('MULTIPLY_ADD',n,.16,rough-.06))
    fine=g.noise(P,9,2,.5); nr=g.bump(fine,.05,.02)
    if ridge:
        x,y,_=g.sep(P)
        ang=g.math('ARCTAN2',y,x)
        seam=g.math('POWER',g.math('ABSOLUTE',g.math('COSINE',g.mul(ang,2.0))),90)
        nr=g.bump(seam,.5,.07,nr)
        z=g.sep(P)[2]; band=g.math('SINE',g.math('MULTIPLY_ADD',g.noise(g.vmul(P,(.05,.05,1)),1.3,2),18,g.mul(z,11)))
        g.bump(band,ridge,.035,nr)
    return g.m
SI=silicon('ingot',(.42,.42,.43),.17,ridge=.22)
SW=silicon('slice',(.40,.40,.41),.16)
NA=160
def outline(shape,th):
    """radius factor by angle. shape 0: a faceted hexagonal crystal, 1: round"""
    a=(th+math.pi/12)%(math.pi/3)-math.pi/6
    hexa=math.cos(math.pi/6)/math.cos(a)
    notch=1-.035*max(0,1-abs(((th+math.pi/2+math.pi)%(2*math.pi))-math.pi)/.05)
    return lerp(hexa*(1.0 if int((th+math.pi/12)//(math.pi/3))%2 else .94),1.0*notch,shape)
def loft(prof,shape,name,mat,sharp):
    """prof: list of (z, radius)"""
    verts=[];faces=[]
    ths=[2*math.pi*j/NA for j in range(NA)]; out=[outline(shape,t) for t in ths]
    for z,r in prof:
        verts+=[(r*o*math.cos(t),r*o*math.sin(t),z) for t,o in zip(ths,out)]
    for i in range(len(prof)-1):
        for j in range(NA):
            a=i*NA+j; b=i*NA+(j+1)%NA; faces.append((a,b,b+NA,a+NA))
    faces.append(tuple(range(NA-1,-1,-1))); faces.append(tuple(range((len(prof)-1)*NA,len(prof)*NA)))
    me=mesh_from(name,verts,faces); me.materials.append(mat)
    for pl in me.polygons: pl.use_smooth=True
    me.set_sharp_from_angle(angle=math.radians(sharp))
    return me

TOP=-.02                               # the face of the wafer, just under the street plane
def crystal_profile(p):
    """(bottom to top) of the growing ingot; None before it forms"""
    boule=step(p,.21,.34)
    if boule<=0: return None
    flat=step(p,.355,.42)                                    # the head is cropped before slicing
    rad=lerp(1.5,R,boule); depth=lerp(4.5,26.0,boule)
    cap=max(.001,lerp(3.4,6.4,boule)*(1-flat)); zt=TOP
    prof=[(zt-depth,rad*.80),(zt-depth+.22,rad*.97),(zt-depth+.6,rad*.995),(zt-cap-.45,rad),(zt-cap,rad*.988)]
    for k in range(1,17):
        u=k/16
        shoulder=1-u**2.2 if u<.7 else (1-.7**2.2)*max(0,1-(u-.7)/.3)**1.6     # rounded shoulder, then a neck
        prof.append((zt-cap+cap*u, rad*max(lerp(.055,.985,flat),lerp(shoulder,1,flat))*.988))
    return prof
# the cluster: hexagonal points, the middle one holds the grain up
CL=[(0,0,0,0,1.0,1.0)]
_g=np.random.default_rng(21)
for i in range(17):
    ring=1 if i<7 else 2
    az=(i*2*math.pi/7 if ring==1 else (i-7)*2*math.pi/10+.3)+_g.uniform(-.2,.2)
    tilt=math.radians(_g.uniform(24,42) if ring==1 else _g.uniform(48,74))
    CL.append((az,tilt,ring*_g.uniform(.25,.5),_g.uniform(0,.9),_g.uniform(.45,.82) if ring==1 else _g.uniform(.3,.62),_g.uniform(.5,.85) if ring==1 else _g.uniform(.34,.6)))
def prism(L,r,name,twist):
    verts=[];faces=[]
    lv=[(0,r*.82),(L*.10,r),(L*.70,r*.93),(L*.985,r*.16),(L,r*.12)]
    for z,rr in lv:
        for j in range(6):
            a=j*math.pi/3+twist; q=rr*(1.0 if j%2 else .84); verts.append((q*math.cos(a),q*math.sin(a),z-L))
    for i in range(len(lv)-1):
        for j in range(6):
            a=i*6+j; b=i*6+(j+1)%6; faces.append((a,b,b+6,a+6))
    faces.append(tuple(range(5,-1,-1))); faces.append(tuple(range((len(lv)-1)*6,len(lv)*6)))
    return mesh_from(name,verts,faces)
def cluster(p):
    grow=step(p,.045,.20)
    if grow<=0 or p>=.33: return []
    out=[]; depth=4.6
    for i,(az,tilt,off,delay,ln,rr) in enumerate(CL):
        g_=smooth((grow-delay*.35)/(1-delay*.35))
        if g_<=0: continue
        if i==0: L=5.6*g_+.01; r=1.45*(.25+.75*g_)
        else: L=5.2*ln*g_+.01; r=1.25*rr*(.25+.75*g_)
        o=link(f'x{i}',prism(L,r,f'x{i}',i*.7),SI)
        base=Vector((0,0,TOP-depth*max(grow,.12)))
        d=Vector((math.sin(tilt)*math.cos(az),math.sin(tilt)*math.sin(az),math.cos(tilt)))
        tip=Vector((0,0,TOP)) if i==0 else base+d*(L+off*g_)
        o.rotation_mode='QUATERNION'; o.rotation_quaternion=d.to_track_quat('Z','Y'); o.location=tip
        bv=o.modifiers.new('b','BEVEL'); bv.width=.05; bv.segments=2; bv.limit_method='ANGLE'
        out.append(o)
    return out

# ---------- the grain ----------
def grain_mesh():
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=6,radius=1)
    g_=np.random.default_rng(9)
    planes=[(Vector(v).normalized(),g_.uniform(.66,.92)) for v in g_.normal(size=(21,3))]
    planes+=[(Vector((.1,-.75,.65)).normalized(),.70),(Vector((-.8,-.4,.3)).normalized(),.74),(Vector((.7,-.6,.1)).normalized(),.76),(Vector((0,0,-1)),.66)]
    for v in bm.verts:
        d=v.co.normalized(); acc=math.exp(-1.12*55)
        for n,off in planes:
            k=d.dot(n)
            if k>0: acc+=math.exp(-min(off/k,1.4)*55)
        r=-math.log(acc)/55
        r*=1+.018*mnoise.fractal(d*2.6,1,2,4)+.006*mnoise.fractal(d*11,1,2,3)
        pit=mnoise.noise(d*9+Vector((3,1,2))); r-=max(0,pit-.42)*.09
        v.co=d*r
        v.co.x*=1.18; v.co.y*=.96; v.co.z*=.90
    me=bpy.data.meshes.new('grain'); bm.to_mesh(me); bm.free()
    for p_ in me.polygons: p_.use_smooth=True
    me.set_sharp_from_angle(angle=math.radians(24)); return me
def quartz_mat():
    g=G('quartz'); P=g.obj()
    n=g.noise(P,1.6,5,.7)
    g.put('Base Color',g.ramp(n,[(.36,(.86,.55,.26)),(.50,(.97,.88,.72)),(.68,(.99,.98,.95))]))
    g.put('Transmission Weight',1.0); g.put('IOR',1.55)
    g.put('Roughness',g.math('MULTIPLY_ADD',g.noise(P,3.5,4,.7),.55,-.17,clamp=True))
    fine=g.noise(P,13,4,.7); g.bump(fine,.16,.05)
    veil=g.math('POWER',g.noise(P,2.6,6,.75),7)
    g.put('Emission Color',(1,.60,.24)); g.put('Emission Strength',g.mul(g.add(g.mul(veil,26),.12),V(g,'ember')))
    return g.m
grain_o=link('grain',grain_mesh(),quartz_mat()); grain_o.scale=(GR,)*3; grain_o.rotation_euler=(.12,-.08,.55)
GZ=GR*.60
grain_o.location=(0,0,GZ)

# the plate it all lies on: blackened, brushed steel
g=G('plate'); P=g.pos()
brush=g.noise(g.vmul(P,(.6,42,1)),1,3,.6)
g.put('Base Color',g.ramp(g.noise(P,.35,4,.6),[(.35,(.028,.026,.025)),(.7,(.075,.068,.062))])); g.put('Metallic',1.)
g.put('Roughness',g.math('MULTIPLY_ADD',brush,.34,.16)); g.bump(brush,.10,.01)
PLATE=g.m
def plane(name,size,z,mat):
    s=size/2; return link(name,mesh_from(name,[(-s,-s,z),(s,-s,z),(s,s,z),(-s,s,z)],[(0,1,2,3)]),mat)
plate=plane('plate',900,-GZ*.0-.02,PLATE)

# the wafer face and streets: a disc with a notch
def disc_mesh(name,r,z,mat):
    ths=[2*math.pi*j/NA for j in range(NA)]
    v=[(r*outline(1,t)*math.cos(t),r*outline(1,t)*math.sin(t),z) for t in ths]
    return link(name,mesh_from(name,v,[tuple(range(NA))]),mat)
face_o=disc_mesh('face',R*.996,0,GM)
g=G('water'); P=g.pos()
g.put('Base Color',(.006,.007,.008)); g.put('Roughness',.12); g.put('IOR',1.33)
g.bump(g.noise(g.vmul(P,(1,2.6,1)),1.6,2,.5),.22,.05)
x,y,_=g.sep(P); r_=g.math('SQRT',g.add(g.mul(x,x),g.mul(y,y)))
near=g.math('POWER',2.718,g.mul(g.math('MAXIMUM',g.math('SUBTRACT',r_,R),0.),-.28))
ripple=g.math('MULTIPLY_ADD',g.noise(g.vmul(P,(.7,3.0,1)),1.4,3,.6),2.4,-.7,clamp=True)
g.put('Emission Color',(1,.55,.26)); g.put('Emission Strength',g.mul(g.add(g.mul(near,g.add(.35,ripple)),g.mul(.10,ripple)),V(g,'haze')))
water=plane('water',1600,-.30,g.m)
def far_shore():
    r_=np.random.default_rng(31); hv=[];hf=[]
    ico=bmesh.new(); bmesh.ops.create_icosphere(ico,subdivisions=1,radius=1); iv=[v.co.copy() for v in ico.verts]; iff=[[v.index for v in f.verts] for f in ico.faces]; ico.free()
    for _ in range(300):                                   # hamlets and roads across the water
        a=r_.uniform(-.55,1.5); d=r_.uniform(19,120); cx,cy=d*math.sin(a),d*math.cos(a)
        a2=r_.uniform(0,math.pi); n=int(r_.integers(3,26))
        for k in range(n):
            t=(k-n/2)*.55; x=cx+math.cos(a2)*t+r_.normal()*.3; y=cy+math.sin(a2)*t+r_.normal()*.3
            o=len(hv); k_=.010+.00020*d; hv+=[(x+v.x*k_,y+v.y*k_,-.24+v.z*k_*.7) for v in iv]; hf+=[[o+i for i in f] for f in iff]
    return mesh_from('shore',hv,hf)
g=G('shorelamp'); g.put('Base Color',(.02,.015,.01)); g.put('Emission Color',(1,.52,.2)); g.put('Emission Strength',V(g,'shore'))
shore=link('shore',far_shore(),g.m)
def bridges():
    dv=[];df=[];hv=[];hf=[]
    ico=bmesh.new(); bmesh.ops.create_icosphere(ico,subdivisions=1,radius=1); iv=[v.co.copy() for v in ico.verts]; iff=[[v.index for v in f.verts] for f in ico.faces]; ico.free()
    for a in (math.radians(197),math.radians(232),math.radians(318),math.radians(12),math.radians(148)):
        c,s_=math.cos(a),math.sin(a); r0,r1=R-.3,R+16; w=.09
        o=len(dv)
        for z in (-.12,-.05):
            dv+=[(c*r0+s_*w,s_*r0-c*w,z),(c*r1+s_*w,s_*r1-c*w,z),(c*r1-s_*w,s_*r1+c*w,z),(c*r0-s_*w,s_*r0+c*w,z)]
        df+=[(o+4,o+5,o+6,o+7),(o,o+1,o+5,o+4),(o+2,o+3,o+7,o+6)]
        d=r0+.2; i=0
        while d<r1:
            side=(w*.9 if i%2 else -w*.9); x,y=c*d+s_*side,s_*d-c*side; o2=len(hv)
            hv+=[(x+v.x*.02,y+v.y*.02,.02+v.z*.016) for v in iv]; hf+=[[o2+k for k in f] for f in iff]; d+=.3; i+=1
    return mesh_from('decks',dv,df),mesh_from('brlamps',hv,hf)
dm,bm_=bridges()
decks=link('decks',dm,posts.data.materials[0]); brl=link('brl',bm_,g.m)

# ---------- lights ----------
def area(name,loc,target,size,sy,power,col):
    l=bpy.data.lights.new(name,'AREA'); l.shape='RECTANGLE'; l.size=size; l.size_y=sy; l.energy=power; l.color=col
    o=bpy.data.objects.new(name,l); sc.collection.objects.link(o); o.location=loc
    o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=False; return o
def aim(o,loc,target,power,size,sy=None):
    o.location=loc; o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); o.data.energy=power; o.data.size=size; o.data.size_y=sy or size
key=area('key',(0,0,1),(0,0,0),1,1,1,(1,.73,.46))       # the lamp
rim=area('rim',(0,0,1),(0,0,0),1,1,1,(1,.93,.86))       # a narrow strip behind
soft=area('soft',(0,0,1),(0,0,0),1,1,1,(.93,.93,.92))   # the long box the metal mirrors
strips=[area(f'strip{i}',(0,0,1),(0,0,0),1,1,1,c) for i,c in enumerate(((1,.80,.58),(1,.96,.92),(1,.72,.46),(.95,.95,.95)))]
glint=area('glint',(0,0,1),(0,0,0),1,1,1,(1,.66,.32))       # behind the grain, to light it through
def link_only(o,objs,state='INCLUDE'):
    col=bpy.data.collections.new('ll_'+o.name)
    for ob_ in objs: col.objects.link(ob_)
    o.light_linking.receiver_collection=col
    for c_ in col.collection_objects: c_.light_linking.link_state=state
link_only(glint,[grain_o])
floods=[]
for i,(a_,h_,pw) in enumerate(((-2.2,.10,1.0),(.9,.12,.7),(2.9,.08,.8))):
    o=area(f'flood{i}',(1.0*math.cos(a_),1.0*math.sin(a_),h_),(0,0,.45),.16,.16,1,(1,.60,.28)); link_only(o,[grain_o]); floods.append((o,pw))
for o in [rim,soft,key]+strips: link_only(o,[plate,water] if o!=key else [water],'EXCLUDE')      # the floor must not mirror the boxes as white patches
moon=bpy.data.lights.new('moon','SUN'); moon.color=(.86,.88,.92); moon.angle=math.radians(3)
mo=bpy.data.objects.new('moon',moon); sc.collection.objects.link(mo); mo.rotation_euler=(math.radians(58),0,math.radians(-58))
wd=bpy.data.worlds.new('w'); sc.world=wd; wd.use_nodes=True; t=wd.node_tree; t.nodes.clear()
def wn(k,**kw):
    x=t.nodes.new(k)
    for a,v in kw.items(): setattr(x,a,v)
    return x
tc=wn('ShaderNodeTexCoord'); sp=wn('ShaderNodeSeparateXYZ'); t.links.new(tc.outputs['Generated'],sp.inputs[0])
ab=wn('ShaderNodeMath',operation='ABSOLUTE'); t.links.new(sp.outputs[2],ab.inputs[0])
rp=wn('ShaderNodeValToRGB'); t.links.new(ab.outputs[0],rp.inputs[0]); e=rp.color_ramp.elements
e[0].position=0; e[0].color=(.085,.042,.022,1); e[1].position=.075; e[1].color=(.016,.012,.012,1); e2=e.new(.9); e2.color=(.004,.004,.0045,1)
bgn=wn('ShaderNodeBackground'); t.links.new(rp.outputs[0],bgn.inputs[0]); ow=wn('ShaderNodeOutputWorld'); t.links.new(bgn.outputs[0],ow.inputs[0])

# ---------- camera ----------
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co; cam.sensor_width=36
cam.dof.use_dof=True; cam.clip_start=.05; cam.clip_end=2000
#     frame, look at,            distance, elevation, azimuth, lens, fstop, shift x, shift y
KEY=[(0,  (0,0,.36),            5.6,  17,  -8, 85,  .20,  .13, .02),
     (10, (0,0,.22),            7.0,  19,  -5, 80,  .25,  .12, .02),
     (20, (0,0,-2.7),           27,   16,   4, 75,  .9,   .12, .00),
     (40, (0,0,-7.0),           90,   15,  16, 72, 2.6,   .12, .00),
     (50, (0,0,-4.5),           84,   25,  14, 70, 2.6,   .11, .00),
     (60, (0,0,-.3),            62,   47,   4, 65, 2.8,   .11, .02),
     (70, (.1,-.3,0),           20,   47, -14, 58, 1.0,   .08, .02),
     (80, (.5,-.3,0),            7.4, 40, -26, 55,  .34,  .07, .02),
     (90, (.4,.2,.1),            8.0, 27, -36, 48,  .45,  .08, .02),
     (100,(0,.4,.25),           10.5, 21, -30, 42,  .7,   .10, .03),
     (110,(0,.2,.2),            22,   25, -18, 46, 2.2,   .12, .02),
     (119,(0,-.2,.2),           35,   27, -13, 50, 4.0,   .115, -.03)]
def spline(f,get):
    X=[k[0] for k in KEY]; Y=np.array([get(k) for k in KEY],float)
    i=max(0,min(len(X)-2,int(np.searchsorted(X,f,'right'))-1)); h=X[i+1]-X[i]; u=(f-X[i])/h
    def m(j):
        if j<=0 or j>=len(X)-1: return Y[j]*0
        d0=(Y[j]-Y[j-1])/(X[j]-X[j-1]); d1=(Y[j+1]-Y[j])/(X[j+1]-X[j])
        return np.where(d0*d1>0,2*d0*d1/np.where(d0+d1==0,1,d0+d1),0)     # never overshoot a key
    u2,u3=u*u,u*u*u
    return (2*u3-3*u2+1)*Y[i]+(u3-2*u2+u)*h*m(i)+(-2*u3+3*u2)*Y[i+1]+(u3-u2)*h*m(i+1)

dyn=[]
def clear():
    for o in dyn:
        me_=o.data; bpy.data.objects.remove(o,do_unlink=True); bpy.data.meshes.remove(me_)
    dyn.clear()
def body(p):
    """the growing crystal, the ingot, and the slices falling away under the wafer"""
    clear()
    cut=step(p,.39,.46)
    if p<.39:
        dyn.extend(cluster(p))
        pr=crystal_profile(p)
        if pr:
            shape=step(p,.21,.30)
            dyn.append(link('body',loft(pr,shape,'body',SI,24 if shape<.9 else 32),None))
    else:
        T=.42; n=34; full=26.0
        fall=step(p,.415,.54); vanish=step(p,.56,.63)
        if vanish>=1:
            dyn.append(link('wafer',loft([(TOP-.22,R*.985),(TOP-.20,R),(TOP-.02,R),(TOP,R*.997)],1,'wafer',SW,35),None)); return
        step_=full/n
        for k in range(n):
            z=TOP-k*step_; th=lerp(step_,.22,cut)
            if k:
                z-=fall*(k*1.25+k*k*.11)+vanish*k*9
            tiltx=fall*.075*math.sin(k*2.1)*min(k,4);
            me_=loft([(-th,R*.985),(-th+.02,R),(-.02,R),(0,R*.997)],1,f's{k}',SW,35)
            o=link(f's{k}',me_,None); o.location=(fall*min(k,7)*1.7,-fall*min(k,7)*1.0,z); o.rotation_euler=(tiltx,fall*.065*math.cos(k*1.7)*min(k,4),0); dyn.append(o)

def setup(f):
    p=f/(N-1)
    body(p)
    cut=step(f,48,60)
    # the plate sinks as the crystal grows, the grain stays where it is
    floor=0.0
    if step(p,.045,.20)>0: floor=TOP-4.6*max(step(p,.045,.20),.12)*min(1,step(p,.045,.08))
    pr=crystal_profile(p) if p<.39 else None
    if pr: floor=min(floor,pr[0][0])
    if p>=.39: floor=TOP-26.0-step(p,.415,.6)*30
    plate.location.z=min(0,floor)
    plate.hide_render=f>=64
    water.hide_render=f<64; shore.hide_render=f<90; setv('shore',3.0*step(f,90,112)); setv('haze',.030*step(f,88,110)); decks.hide_render=brl.hide_render=f<92
    chip=step(f,50,66); city=step(f,82,100); rise=step(f,80,108)
    front=lerp(0,R*1.5,step(f,82,103)); appear=lerp(0,R*1.35,step(f,58,72))
    face_o.hide_render=f<55
    city_o.hide_render=f<58
    posts.hide_render=heads.hide_render=f<84
    setv('chip',chip); setv('city',city); setv('front',front if f>=82 else -2.)
    for o,pw in floods: o.data.energy=2.6*pw*step(f,86,104)
    setv('bulbs',12.0); setv('ember',.10+.08*step(f,88,104)+.06*step(f,104,119))
    me.vertices.foreach_set('co',block_verts(rise,appear).ravel()); me.update()
    # camera
    look=Vector(spline(f,lambda k:k[1])); dist=math.exp(float(spline(f,lambda k:math.log(k[2]))))
    el=math.radians(float(spline(f,lambda k:k[3]))); az=math.radians(float(spline(f,lambda k:k[4])))
    lens=float(spline(f,lambda k:k[5])); fs=math.exp(float(spline(f,lambda k:math.log(k[6]))))
    sx=float(spline(f,lambda k:k[7])); sy=float(spline(f,lambda k:k[8]))
    if TALL: dist*=1.45; sx=0; sy=-.07
    off=Vector((math.sin(az)*math.cos(el),-math.cos(az)*math.cos(el),math.sin(el)))*dist
    co.location=look+off; co.rotation_euler=(-off).to_track_quat('-Z','Y').to_euler()
    cam.lens=lens; cam.sensor_fit='VERTICAL' if TALL else 'HORIZONTAL'
    cam.shift_x=-sx; cam.shift_y=sy
    focus=(grain_o.location-co.location).length-GR*.6 if (f<30 or f>96) else off.length
    cam.dof.focus_distance=focus; cam.dof.aperture_fstop=fs
    # lights scale with what they have to light
    k=float(spline(f,lambda q:math.log({0:1,10:1.2,20:5,40:15,50:15,60:12,70:6,80:4,90:5,100:6,110:10,119:12}[q[0]])))
    s=math.exp(k)
    dim=1-.80*city          # the studio goes down as the lamps come up
    warmk=lerp(1,.25,city)
    mid=Vector((0,0,min(0,look.z)))
    aim(key, mid+Vector((-2.1,-.5,2.6))*s, mid, 95*s*s*dim*warmk*(1-.55*step(f,50,64))*(1-.4*step(f,66,78)), .55*s)
    aim(rim, mid+Vector((1.7,2.1,.9))*s, mid, 70*s*s*dim*(1-.7*step(f,50,64)), .12*s, 1.9*s)
    # the long soft box sits where the camera sees it mirrored in flat metal
    mirror=Vector((-off.x,-off.y,off.z)).normalized()
    boxw=step(f,44,58)
    a_=Vector((2.4,.3,1.2)).normalized(); d=(a_.lerp(mirror+Vector((-.25,0,.05)),boxw)).normalized()
    aim(soft, mid+d*3.4*s, mid, lerp(20,24,boxw)*s*s*dim, lerp(.5,1.25,boxw)*s, lerp(2.6,3.4,boxw)*s)
    ringw=step(f,20,30)*(1-step(f,48,56))
    for i,o in enumerate(strips):
        a_=math.radians((-125,-48,62,150)[i]); pos=mid+Vector((math.sin(a_)*3,-math.cos(a_)*3,.35))*s
        aim(o,pos,mid-Vector((0,0,.25*s)),(22,10,30,14)[i]*s*s*dim*(.25+.75*ringw),.10*s,3.2*s)
    fg_=1-step(f,60,70)*(1-step(f,96,110))
    gs=lerp(1.0,2.2,step(f,8,30))
    aim(glint,grain_o.location+Vector((.9,1.5,.55))*gs,grain_o.location,18*gs*gs*fg_*(1-.6*city),.5*gs)
    moon.energy=.05+1.15*city
    sc.view_settings.exposure=0.

os.makedirs(OUT,exist_ok=True)
sc.render.image_settings.file_format='PNG'
frames=range(N) if arg('frames','0')=='all' else [int(x) for x in arg('frames','0').split(',')]
print('blocks',NB,'lamps',len(lamps))
for f in frames:
    fp=os.path.abspath(f'{OUT}/f{f:03d}.png')
    if arg('frames','0')=='all' and os.path.exists(fp): continue
    t0=time.time(); setup(f); sc.render.filepath=fp; bpy.ops.render.render(write_still=True); print('frame',f,round(time.time()-t0,1),flush=True)
