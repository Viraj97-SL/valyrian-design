# A grain of sand, a melt, a crystal, a wafer, a circuit, a city. One Blender scene, every shape made in code.
# Needs: pip install bpy numpy pillow (Blender 5.3 as a module). Run it from this folder.
#   python scene.py --frames 0,20,60,80,90,100,119 --out raw/look        look development, 1280x720
#   python scene.py --frames all --out raw/d                              the film, finished frames are skipped
#   python scene.py --frames all --out raw/m --w 576 --h 1024             the film again, framed for phones
# Then: python grade.py raw/d frames/d 80
#
# Two things carry the film.
# The grain stays at the origin: quartz grain, seed on the crystal, warm point on the wafer, gold contact in
# the chip, lit dome of a hall in the city. One mesh, one outline, three shapes.
# The chip is one die repeated. The same drawing is the circuit and then the streets.
import bpy, bmesh, math, sys, os, time
import numpy as np
from mathutils import Vector, Euler, noise as mnoise

argv=sys.argv[1:]
def arg(n,d): return type(d)(argv[argv.index('--'+n)+1]) if '--'+n in argv else d
def pchip(x,keys):
    X=[k[0] for k in keys]; Y=[k[1] for k in keys]
    d=[(Y[i+1]-Y[i])/(X[i+1]-X[i]) for i in range(len(X)-1)]
    m=[d[0]]+[2*d[i-1]*d[i]/(d[i-1]+d[i]) for i in range(1,len(d))]+[d[-1]]
    i=max(0,min(len(X)-2,sum(1 for v in X if v<=x)-1)); h=X[i+1]-X[i]; u=(x-X[i])/h
    return (2*u**3-3*u*u+1)*Y[i]+(u**3-2*u*u+u)*h*m[i]+(-2*u**3+3*u*u)*Y[i+1]+(u**3-u*u)*h*m[i+1]
# film frame -> story time. Everything below is keyed in story time.
STORY=[(0,0),(8,10),(32,42),(51,62),(68,83),(108,106),(119,119)]
def smooth(t): t=max(0.,min(1.,t)); return t*t*(3-2*t)
def step(p,a,b): return smooth((p-a)/(b-a))
def lerp(a,b,t): return a+(b-a)*t
def keyed(f,keys):
    """smooth steps through [(frame, value or tuple)]"""
    if f<=keys[0][0]: return np.array(keys[0][1],float)
    for (a,va),(b,vb) in zip(keys,keys[1:]):
        if f<=b: return lerp(np.array(va,float),np.array(vb,float),smooth((f-a)/(b-a)))
    return np.array(keys[-1][1],float)

W,H,SPP=arg('w',1280),arg('h',720),arg('spp',24); OUT=arg('out','raw/look'); N=120; TALL=H>W
R=10.0                       # wafer radius
GR=0.52                      # grain radius
DIE=2.6; LANE=.24            # die pitch and the lane between dies
PLAZA=.92                    # the square in the middle of the middle die
XR=-1.5*DIE; RW=.55          # the lane that becomes a river, and its half width
def river_x(y): return XR+1.45*math.sin((y+1.0)*.19)*smooth((y+7)/9)
def river_w(y): return RW+3.0*smooth((y-15)/32)
SQUARES=[(3.9,2.6),(-8.2,10.6),(7.8,14.0)]; PARK=(2.9,5.6,1.25)
TOP=-.02

bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene; sc.render.engine='CYCLES'; C=sc.cycles; C.device='CPU'; C.samples=SPP
C.use_adaptive_sampling=True; C.seed=5; C.use_animated_seed=False; C.adaptive_threshold=arg('thr',.03); C.adaptive_min_samples=8
C.use_denoising=True; C.denoiser='OPENIMAGEDENOISE'; C.max_bounces=8; C.diffuse_bounces=2; C.glossy_bounces=4
C.transmission_bounces=8; C.caustics_reflective=C.caustics_refractive=False; C.sample_clamp_indirect=4
C.filter_width=1.4
sc.render.resolution_x,sc.render.resolution_y=W,H; sc.render.use_persistent_data=False
sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'

# ---------- node helpers ----------
VALUES={}
def setv(name,v):
    for n in VALUES.get(name,[]): n.outputs[0].default_value=float(v)
FOG=[]                                     # colour sockets of every haze shader
class G:
    def __init__(s,name):
        s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.t.nodes.clear()
        s.out=s.n('OutputMaterial'); s.b=s.n('BsdfPrincipled'); s.l(s.b.outputs[0],s.out.inputs[0])
    def n(s,k,**kw):
        x=s.t.nodes.new('ShaderNode'+k)
        for a,v in kw.items(): setattr(x,a,v)
        return x
    def l(s,a,b): s.t.links.new(a,b)
    def put(s,k,v,node=None):
        i=(node or s.b).inputs[k]
        if hasattr(v,'links'): s.l(v,i)
        else: i.default_value=(*v,1) if isinstance(v,tuple) else v
    def math(s,op,a,b=None,c=None,clamp=False):
        x=s.n('Math',operation=op,use_clamp=clamp)
        for i,v in enumerate((a,b,c)):
            if v is None: continue
            if hasattr(v,'links'): s.l(v,x.inputs[i])
            else: x.inputs[i].default_value=v
        return x.outputs[0]
    def mul(s,*a):
        r=a[0]
        for x in a[1:]: r=s.math('MULTIPLY',r,x)
        return r
    def add(s,*a):
        r=a[0]
        for x in a[1:]: r=s.math('ADD',r,x)
        return r
    def sub(s,a,b): return s.math('SUBTRACT',a,b)
    def gt(s,a,b): return s.math('GREATER_THAN',a,b)
    def lt(s,a,b): return s.math('LESS_THAN',a,b)
    def one_minus(s,a): return s.sub(1,a)
    def exp(s,a): return s.math('POWER',2.718281828,a)
    def fit(s,a,x0,x1): return s.math('MULTIPLY_ADD',a,1/(x1-x0),-x0/(x1-x0),clamp=True)
    def value(s,name):
        x=s.n('Value'); x.name=x.label=name; VALUES.setdefault(name,[]).append(x); return x.outputs[0]
    def noise(s,vec,scale,detail=3,rough=.55):
        x=s.n('TexNoise'); s.l(vec,x.inputs['Vector']); x.inputs['Scale'].default_value=scale; x.inputs['Detail'].default_value=detail; x.inputs['Roughness'].default_value=rough; return x.outputs[0]
    def white(s,x,y,z=0.,out='Value'):
        w=s.n('TexWhiteNoise',noise_dimensions='3D'); s.l(s.xyz(x,y,z),w.inputs['Vector']); return w.outputs[out]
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
    def image(s,img,uv):
        x=s.n('TexImage'); x.image=img; x.extension='REPEAT'; s.l(uv,x.inputs[0]); return x.outputs[0]
    def bump(s,h,strength,dist,normal=None):
        x=s.n('Bump'); s.l(h,x.inputs['Height']); x.inputs['Strength'].default_value=strength; x.inputs['Distance'].default_value=dist
        if normal is not None: s.l(normal,x.inputs['Normal'])
        s.l(x.outputs[0],s.b.inputs['Normal']); return x.outputs[0]
    def haze(s,surface=None):
        """distance haze: the far city sinks into the air of the horizon"""
        d=s.n('CameraData').outputs['View Distance']
        fac=s.mul(s.one_minus(s.exp(s.mul(s.math('MAXIMUM',s.sub(d,9.0),0.),-.040))),s.value('haze'))
        em=s.n('Emission'); FOG.append(em.inputs[0])
        mx=s.n('MixShader'); s.l(fac,mx.inputs[0]); s.l(surface or s.b.outputs[0],mx.inputs[1]); s.l(em.outputs[0],mx.inputs[2]); s.l(mx.outputs[0],s.out.inputs[0])

def link(name,me,mat=None):
    o=bpy.data.objects.new(name,me); sc.collection.objects.link(o)
    if mat: me.materials.append(mat)
    return o
def mesh_from(name,verts,faces):
    me=bpy.data.meshes.new(name); me.from_pydata(verts,[],faces); me.update(); return me
def smooth_mesh(me,angle):
    for p_ in me.polygons: p_.use_smooth=True
    me.set_sharp_from_angle(angle=math.radians(angle)); return me

# ======================================================================
# one die: footprints of blocks, its streets, its lamps
# ======================================================================
HALF=(DIE-LANE)/2
def draw_die():
    rng=np.random.default_rng(7)
    blocks=[]; streets=[]
    def add(x0,y0,x1,y1,hh,kind):
        if x1-x0<.03 or y1-y0<.03: return
        blocks.append((x0,y0,x1,y1,hh,kind,rng.random()))
    def fill(x0,y0,x1,y1,kind):
        w,h=x1-x0,y1-y0
        if kind==0:                       # standard cell rows: terraces
            rh=.105; y=y0
            while y+rh*.7<y1:
                x=x0
                while x<x1-.03:
                    bw=rng.uniform(.05,.17); hh=rng.uniform(.05,.11); bx=min(x+bw-.014,x1); add(x,y,bx,min(y+rh*.68,y1),hh,0)
                    if rng.random()<.25 and bx-x>.07: add(x+.012,y+.012,x+.045,y+.045,hh+.018,3)     # chimneys and plant
                    x+=bw
                y+=rh
        elif kind==1:                     # memory arrays: regular halls
            nx=max(1,int(w/.19)); ny=max(1,int(h/.11))
            for i in range(nx):
                for j in range(ny): add(x0+i*w/nx+.012,y0+j*h/ny+.012,x0+(i+1)*w/nx-.012,y0+(j+1)*h/ny-.012,.075,1)
        else:                             # a large unit with towers on it
            base=rng.uniform(.09,.15); add(x0+.02,y0+.02,x1-.02,y1-.02,base,2)
            for _ in range(int(3+w*h*13)):
                bw=rng.uniform(.06,max(.07,w*.28)); bh=rng.uniform(.06,max(.07,h*.28))
                ax=rng.uniform(x0+.04,max(x0+.041,x1-.04-bw)); ay=rng.uniform(y0+.04,max(y0+.041,y1-.04-bh))
                hh=rng.uniform(.18,.44); add(ax,ay,ax+bw,ay+bh,hh,3)
                if rng.random()<.6: add(ax+bw*.2,ay+bh*.2,ax+bw*.7,ay+bh*.7,hh+rng.uniform(.02,.07),3)
    def split(x0,y0,x1,y1,depth):
        w,h=x1-x0,y1-y0
        if depth>=3 or max(w,h)<.62:
            fill(x0,y0,x1,y1,int(rng.choice([0,0,0,1,1,2]))); return
        g=[.14,.10,.08][depth]
        if w>h:
            m=x0+w*rng.uniform(.38,.62); streets.append((m,y0,m,y1,g)); split(x0,y0,m-g/2,y1,depth+1); split(m+g/2,y0,x1,y1,depth+1)
        else:
            m=y0+h*rng.uniform(.38,.62); streets.append((x0,m,x1,m,g)); split(x0,y0,x1,m-g/2,depth+1); split(x0,m+g/2,x1,y1,depth+1)
    split(-HALF,-HALF,HALF,HALF,0)
    return blocks,streets
BLOCKS,STREETS=draw_die()
STREETS+=[(-DIE/2,-DIE/2,-DIE/2,DIE/2,LANE),(-DIE/2,-DIE/2,DIE/2,-DIE/2,LANE)]     # the lanes, once per tile

# ---------- the die as pictures: streets, routing, lamp light. They repeat for ever ----------
TEX=1024
def px(v): return int(round((v/DIE+.5)*TEX))
road=np.zeros((TEX,TEX),np.float32); mark=np.zeros((TEX,TEX),np.float32); route=np.zeros((TEX,TEX),np.float32)
def rect(a,x0,y0,x1,y1,v=1.):
    i0,i1,j0,j1=px(x0),max(px(x1),px(x0)+1),px(y0),max(px(y1),px(y0)+1)
    a[np.ix_(np.arange(j0,j1)%TEX,np.arange(i0,i1)%TEX)]=v
lamps=[]
for (x0,y0,x1,y1,g) in STREETS:
    vert=abs(x1-x0)<1e-6
    if vert: rect(road,x0-g/2,y0,x0+g/2,y1); rect(mark,x0-.003,y0,x0+.003,y1)
    else:    rect(road,x0,y0-g/2,x1,y0+g/2); rect(mark,x0,y0-.003,x1,y0+.003)
    L=math.hypot(x1-x0,y1-y0); gap=.19 if g>.2 else (.26 if g>.11 else .34)
    n=max(1,int(L/gap))
    for i in range(n):
        t=(i+.5)/n; off=(1 if i%2 else -1)*g*.43
        lamps.append((x0+(x1-x0)*t+(off if vert else 0),y0+(y1-y0)*t+(0 if vert else off),g))
rr=np.random.default_rng(3)
for k_ in range(230):                                   # fine wiring inside the die, seen while it is a chip
    x,y=rr.uniform(-HALF,HALF-.3),rr.uniform(-HALF,HALF-.3); L=rr.uniform(.08,.45); n=int(rr.integers(3,9))
    for k in range(n):
        o=k*.022
        if k_%2: rect(route,x,y+o,min(x+L,HALF),y+o+.007)
        else:    rect(route,x+o,y,x+o+.007,min(y+L,HALF))
for k in range(22):                                     # a ring of bond pads round the die
    u=-HALF+.02+k*(2*HALF-.06)/21
    for a,b in ((u,-HALF+.01),(u,HALF-.05),(-HALF+.01,u),(HALF-.05,u)): rect(route,a,b,a+.04,b+.04)
light=np.zeros((TEX,TEX),np.float32)
KR=int(.34/DIE*TEX); yy,xx=np.mgrid[-KR:KR+1,-KR:KR+1].astype(np.float32)*(DIE/TEX)
r2=xx*xx+yy*yy; kern=(1/(1+r2/(.095**2))**1.7)*np.clip(1-r2/(.34**2),0,1)
for (x,y,g) in lamps:
    cx,cy=px(x),px(y); s=.95 if g>.2 else (.6 if g>.11 else .42)
    light[np.ix_(np.arange(cy-KR,cy+KR+1)%TEX,np.arange(cx-KR,cx+KR+1)%TEX)]+=kern*s
def image(name,rgb):
    img=bpy.data.images.new(name,TEX,TEX,alpha=True,float_buffer=True); img.colorspace_settings.name='Non-Color'
    a=np.ones((TEX,TEX,4),np.float32)
    for i in range(3): a[...,i]=rgb[i]
    img.pixels.foreach_set(a.ravel()); img.pack(); return img
IMG_A=image('plan',(road,mark,route)); IMG_L=image('lamp',(light,light,light))

LAMP=(1.0,.66,.36)        # warm white street lamps

def lit_front(g,P):
    """1 where the wave of lamps coming from the square has passed"""
    x,y,_=g.sep(P); r=g.math('SQRT',g.add(g.mul(x,x),g.mul(y,y)))
    return g.math('MULTIPLY_ADD',g.sub(g.value('front'),r),.5,0,clamp=True)
def die_uv(g,x,y): return g.xyz(g.math('MULTIPLY_ADD',x,1/DIE,.5),g.math('MULTIPLY_ADD',y,1/DIE,.5))

# ---------- the ground: wafer face, then streets and a river ----------
def ground_mat():
    g=G('ground'); P=g.obj(); x,y,_=g.sep(P)
    plan=g.sep(g.image(IMG_A,die_uv(g,x,y))); road,mark,route=plan[0],plan[1],plan[2]
    city=g.value('city'); chip=g.value('chip'); copper=g.value('copper'); riv=g.value('river')
    r=g.math('SQRT',g.add(g.mul(x,x),g.mul(y,y)))
    square=g.lt(r,PLAZA)
    ring=g.mul(g.gt(r,PLAZA-.13),square)                   # a ring road round the square
    road_=g.math('MAXIMUM',g.mul(road,g.one_minus(square)),ring)
    route_=g.mul(route,g.one_minus(square))
    # --- chip: thin films that change colour with the angle you see them at
    facing=g.n('LayerWeight'); facing.inputs['Blend'].default_value=.5
    sweep=g.math('FRACT',g.add(g.mul(facing.outputs['Facing'],4.6),g.mul(x,.022),g.mul(y,.031)))
    film=g.ramp(sweep,[(0,(.36,.28,.13)),(.2,(.38,.17,.16)),(.4,(.24,.16,.33)),(.6,(.08,.28,.27)),(.8,(.20,.32,.11)),(1,(.36,.28,.13))])
    inner=g.mix(g.fit(g.noise(P,2.4,2),.4,.6),film,(.09,.09,.10))
    lanecol=g.mix(copper,(.66,.67,.69),(.90,.55,.27))
    inner=g.mix(g.mul(square,g.gt(r,.3)),inner,g.mix(g.gt(g.math('FRACT',g.mul(r,34.0)),.82),(.055,.06,.075),(.20,.17,.12)))
    si=g.mix(chip,(.30,.31,.33),inner)
    si=g.mix(g.mul(chip,route_),si,g.mix(copper,(.55,.56,.60),(.72,.53,.28)))
    si=g.mix(g.mul(chip,road_),si,lanecol)
    # the contact's ring and four traces to it
    ang=g.math('ARCTAN2',y,x)
    spoke=g.mul(g.gt(g.math('ABSOLUTE',g.math('COSINE',g.mul(ang,18.0))),.993),g.gt(r,.556),g.lt(r,PLAZA-.13))
    rings=g.add(g.mul(g.gt(r,.50),g.lt(r,.515)),g.mul(g.gt(r,.55),g.lt(r,.556)),spoke)
    si=g.mix(g.math('MINIMUM',g.mul(rings,chip),1),si,(.95,.66,.26))
    # --- city: wet asphalt, dark yards, a paved square
    grain=g.noise(P,38,4,.65)
    asphalt=g.mix(grain,(.014,.014,.015),(.040,.038,.037))
    asphalt=g.mix(g.mul(mark,.5),asphalt,(.16,.14,.10))
    yard=g.mix(g.noise(P,9,4,.7),(.010,.012,.010),(.035,.033,.028))
    cg=g.mix(road_,yard,asphalt)
    paving=g.mul(square,g.lt(r,PLAZA-.13))
    cg=g.mix(paving,cg,g.mix(g.gt(g.math('FRACT',g.mul(r,8.0)),.1),(.05,.045,.038),(.13,.105,.078)))
    # --- the river in its lane
    bend=g.fit(y,-7,2); bend=g.mul(bend,bend,g.sub(3,g.mul(2,bend)))
    xr=g.add(XR,g.mul(g.math('SINE',g.mul(g.add(y,1.0),.19)),1.45,bend))
    mouth=g.fit(y,15,47); mouth=g.mul(mouth,mouth,g.sub(3,g.mul(2,mouth)))
    rw=g.add(RW,g.mul(mouth,3.0))
    dxr=g.math('ABSOLUTE',g.sub(x,xr))
    inriver=g.lt(dxr,rw)
    water=g.mul(inriver,riv)
    quay=g.mul(g.lt(g.math('ABSOLUTE',g.sub(dxr,g.add(rw,.03))),.035),riv)
    # on the chip the same line is one broad copper trace
    trace=g.mul(g.lt(dxr,g.mul(rw,.82)),chip,copper,g.one_minus(riv))
    si=g.mix(trace,si,g.mix(g.gt(g.math('FRACT',g.mul(g.sub(x,xr),9.0)),.86),(.93,.60,.30),(.45,.27,.12)))
    park=g.lt(g.math('SQRT',g.add(g.math('POWER',g.sub(x,PARK[0]),2),g.math('POWER',g.sub(y,PARK[1]),2))),g.add(PARK[2],g.mul(g.sub(g.noise(P,2.2,2),.5),.5)))
    cg=g.mix(park,cg,g.mix(g.noise(P,7,4,.7),(.004,.009,.004),(.016,.030,.012)))
    spots=0.
    for sx_,sy_ in SQUARES:
        d_=g.math('SQRT',g.add(g.math('POWER',g.sub(x,sx_),2),g.math('POWER',g.sub(y,sy_),2)))
        spots=g.add(spots,g.exp(g.mul(g.math('POWER',d_,2),-4.0)))
    cg=g.mix(g.gt(spots,.45),cg,(.16,.12,.08))
    col=g.mix(city,si,cg)
    col=g.mix(water,col,(.012,.020,.030)); col=g.mix(quay,col,(.22,.19,.15))
    g.put('Base Color',col)
    dry=g.one_minus(water)
    g.put('Metallic',g.mul(g.one_minus(city),dry))
    wet=g.math('MULTIPLY_ADD',g.fit(g.noise(P,3.2,3,.6),.42,.62),.34,.07)
    cityrough=g.math('MULTIPLY_ADD',road_,g.sub(wet,.6),.6)
    chiprough=g.add(.14,g.mul(g.noise(P,1.7,3),.07),g.mul(copper,.17))
    rough=g.add(g.mul(city,cityrough),g.mul(g.one_minus(city),chiprough))
    g.put('Roughness',g.add(g.mul(rough,dry),g.mul(water,.075)))
    ripple=g.noise(g.vmul(P,(2.4,1.0,1)),4.0,2,.55)
    g.bump(g.mul(ripple,water),.30,.05)
    # --- lamp light lying on the streets, the quays and the square
    front=lit_front(g,P)
    lm=g.mul(g.sep(g.image(IMG_L,die_uv(g,x,y)))[0],g.one_minus(square),g.one_minus(g.mul(g.lt(dxr,g.add(rw,.02)),riv)),g.one_minus(g.mul(park,.93)))
    lm=g.mul(lm,g.math('MULTIPLY_ADD',g.fit(g.noise(P,.9,2,.5),.36,.66),1.35,.35))      # busy streets and quiet ones
    lm=g.add(lm,g.mul(spots,1.7))
    lm=g.add(lm,g.mul(square,g.exp(g.mul(g.math('ABSOLUTE',g.sub(r,PLAZA-.08)),-9))),g.mul(quay,.8),g.mul(square,g.exp(g.mul(r,-3.2)),.5))
    alb=g.math('MULTIPLY_ADD',road_,g.math('MULTIPLY_ADD',grain,.7,.50),.16)
    # shop fronts: warmer patches along some kerbs
    shop=g.mul(road_,g.gt(g.noise(P,4.3,1),.60),g.gt(g.noise(P,.55,1),.50))
    # traffic on the lanes between the dies: warm white one way, red the other
    cars=0.; tail=0.
    for along,across in ((y,x),(x,y)):
        q=g.sub(g.math('FRACT',g.add(g.math('DIVIDE',across,DIE),.0)),.5)
        q=g.mul(q,DIE)                                  # distance from the middle of a lane
        busy=g.gt(g.white(g.math('FLOOR',g.math('DIVIDE',across,DIE)),g.math('FLOOR',g.mul(along,.45))),.45)
        for side,shift in ((1,0.),(-1,7.3)):
            lane_=g.lt(g.math('ABSOLUTE',g.sub(q,side*.045)),.014)
            cell=g.math('FLOOR',g.mul(g.add(along,shift),9.0))
            car=g.mul(lane_,busy,g.gt(g.white(cell,g.math('FLOOR',g.math('DIVIDE',across,DIE)),side),.68),g.lt(g.math('FRACT',g.mul(g.add(along,shift),9.0)),.5))
            if side>0: cars=g.add(cars,car)
            else: tail=g.add(tail,car)
    wet_on=g.mul(city,front,dry,g.one_minus(square))
    glow=g.mul(lm,alb,city,front,dry,.62)
    ecol=g.mix(g.math('MINIMUM',shop,1),LAMP,(1.0,.40,.14))
    ecol=g.mix(g.math('MINIMUM',g.mul(cars,wet_on),1),ecol,(1.0,.86,.62))
    ecol=g.mix(g.math('MINIMUM',g.mul(tail,wet_on),1),ecol,(1.0,.07,.02))
    g.put('Emission Color',ecol)
    g.put('Emission Strength',g.add(glow,g.mul(shop,lm,city,front,dry,.30),g.mul(g.add(cars,tail),wet_on,.75)))
    g.haze()
    return g.m

# ---------- buildings ----------
def block_mat():
    g=G('blocks'); P=g.pos(); nz=g.sep(g.n('NewGeometry').outputs['True Normal'])[2]; roof=g.gt(nz,.6)
    rnd=g.n('Attribute',attribute_name='rnd').outputs['Fac']; kind=g.n('Attribute',attribute_name='kind').outputs['Fac']
    orand=g.n('ObjectInfo').outputs['Random']
    city=g.value('city'); copper=g.value('copper')
    x,y,z=g.sep(P)
    cool=g.ramp(rnd,[(0,(.12,.13,.17)),(.3,(.34,.35,.38)),(.55,(.55,.56,.60)),(.72,(.07,.075,.09)),(.86,(.44,.42,.40)),(1,(.24,.25,.28))],'CONSTANT')
    warm=g.ramp(rnd,[(0,(.10,.11,.14)),(.3,(.30,.31,.34)),(.55,(.80,.45,.22)),(.72,(.07,.075,.09)),(.86,(.86,.62,.28)),(1,(.40,.41,.44))],'CONSTANT')
    cells=g.white(g.math('FLOOR',g.mul(x,1/.055)),g.math('FLOOR',g.mul(y,1/.031)))
    big=g.gt(kind,1.5)
    chipcol=g.mix(copper,cool,warm)
    chipcol=g.mix(g.mul(big,g.gt(cells,.5)),chipcol,g.ramp(cells,[(.5,(.30,.30,.32)),(.75,(.62,.46,.30)),(1,(.55,.56,.57))]))
    mixr=g.math('FRACT',g.add(g.mul(rnd,7.3),g.mul(orand,3.1)))
    roofcol=g.ramp(mixr,[(0,(.07,.075,.085)),(.3,(.16,.17,.19)),(.5,(.16,.075,.05)),(.68,(.09,.13,.12)),(.8,(.22,.15,.10)),(1,(.04,.04,.045))],'CONSTANT')
    wall=g.ramp(g.math('FRACT',g.add(g.mul(rnd,13.7),orand)),[(0,(.10,.055,.038)),(.4,(.20,.16,.12)),(.7,(.075,.072,.072)),(1,(.24,.20,.15))])
    col=g.mix(city,chipcol,g.mix(roof,wall,roofcol))
    g.put('Base Color',col)
    g.put('Metallic',g.math('MAXIMUM',g.one_minus(city),g.mul(roof,.6)))
    g.put('Roughness',g.math('MULTIPLY_ADD',city,.22,g.add(.20,g.mul(g.noise(P,6,3),.14))))
    seam=g.lt(g.math('FRACT',g.mul(x,1/.026)),.16); g.bump(g.mul(seam,roof,city),.4,.005)
    # windows: rooms in floors. Some floors dark, some lit end to end, widths and whites differ by building
    bid=g.add(g.math('ROUND',g.mul(rnd,997)),g.math('ROUND',g.mul(orand,331)))
    u=g.add(x,y)
    bay=g.math('MULTIPLY_ADD',g.math('FRACT',g.mul(rnd,31.7)),.040,.026)
    fl=g.math('MULTIPLY_ADD',g.math('FRACT',g.mul(rnd,17.3)),.016,.034)
    cu=g.math('DIVIDE',u,bay); cz=g.math('DIVIDE',z,fl)
    iu=g.math('FLOOR',cu); iz=g.math('FLOOR',cz)
    floorstate=g.white(iz,bid,3.)                       # one number for the whole floor
    rs=g.sep(g.white(iu,iz,bid,'Color'))
    run=g.white(g.math('FLOOR',g.math('DIVIDE',iu,3.0)),iz,bid)    # neighbours tend to be on together
    lit_p=g.add(g.mul(g.gt(floorstate,.86),.62),g.mul(g.gt(floorstate,.45),.20))
    on=g.lt(g.add(g.mul(run,.6),g.mul(rs[0],.4)),g.add(lit_p,.10))
    fu=g.math('FRACT',cu); fz=g.math('FRACT',cz)
    wide=g.gt(floorstate,.86)                            # office floors read as strips
    pane=g.mul(g.math('MAXIMUM',wide,g.mul(g.gt(fu,.2),g.lt(fu,.8))),g.gt(fz,.34),g.lt(fz,g.math('MULTIPLY_ADD',rs[2],.18,.66)))
    front=lit_front(g,P)
    win=g.mul(pane,on,g.one_minus(roof),g.gt(z,.012),city,front)
    wcol=g.ramp(g.math('FRACT',g.add(rs[1],g.mul(floorstate,5))),[(0,(1,.40,.11)),(.4,(1,.58,.24)),(.72,(1,.76,.48)),(.9,(1,.90,.76)),(1,(.74,.84,1))])
    lm=g.mul(g.sep(g.image(IMG_L,die_uv(g,x,y)))[0],front)
    spill=g.mul(lm,g.exp(g.mul(z,-12)),city,g.one_minus(g.mul(roof,.85)))
    g.put('Emission Color',g.mix(g.gt(win,.5),LAMP,wcol))
    g.put('Emission Strength',g.add(g.mul(win,g.add(.20,g.mul(g.math('POWER',rs[2],2),1.3))),g.mul(spill,.10)))
    g.haze()
    return g.m

BM=block_mat(); GM=ground_mat()

def block_mesh(name,keep,hmul):
    """a die's blocks as one mesh, bevelled once"""
    verts=[];faces=[];rnd=[];kind=[]
    for (x0,y0,x1,y1,hh,k,r),m in zip(BLOCKS,hmul):
        if not keep(x0,y0,x1,y1): continue
        h=hh*m; o=len(verts)
        verts+=[(x0,y0,0),(x1,y0,0),(x1,y1,0),(x0,y1,0),(x0,y0,h),(x1,y0,h),(x1,y1,h),(x0,y1,h)]
        faces+=[(o,o+3,o+2,o+1),(o+4,o+5,o+6,o+7),(o,o+1,o+5,o+4),(o+1,o+2,o+6,o+5),(o+2,o+3,o+7,o+6),(o+3,o,o+4,o+7)]
        rnd+=[r]*6; kind+=[k]*6
    me=mesh_from(name,verts,faces)
    for nm,arr in (('rnd',rnd),('kind',kind)): me.attributes.new(nm,'FLOAT','FACE').data.foreach_set('value',np.array(arr,np.float32))
    me.materials.append(BM)
    tmp=link('tmp',me); bev=tmp.modifiers.new('b','BEVEL'); bev.width=.004; bev.segments=1; bev.limit_method='ANGLE'
    out=bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(tmp); bpy.data.meshes.remove(me); out.name=name; return out
# four skylines over one drawing
HM=[]
for v in range(4):
    g_=np.random.default_rng(40+v)
    HM.append([ (g_.uniform(.6,1.25) if b[5]!=3 else g_.uniform(.35,1.5)) for b in BLOCKS])

# street lamps: an iron post, a cap and a lantern, built once per die
def ico_data():
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=1,radius=1)
    v=[p.co.copy() for p in bm.verts]; f=[[p.index for p in q.verts] for q in bm.faces]; bm.free(); return v,f
IV,IF=ico_data()
def dot(v,f,x,y,z,k,kz):
    o=len(v); v+=[(x+p.x*k,y+p.y*k,z+p.z*kz) for p in IV]; f+=[[o+i for i in q] for q in IF]
def box(v,f,x0,y0,z0,x1,y1,z1):
    o=len(v); v+=[(x0,y0,z0),(x1,y0,z0),(x1,y1,z0),(x0,y1,z0),(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1)]
    f+=[(o,o+3,o+2,o+1),(o+4,o+5,o+6,o+7),(o,o+1,o+5,o+4),(o+1,o+2,o+6,o+5),(o+2,o+3,o+7,o+6),(o+3,o,o+4,o+7)]
def lamp_meshes(name,keep):
    pv=[];pf=[];hv=[];hf=[]
    for x,y,g in lamps:
        if not keep(x,y): continue
        hh=.085 if g>.2 else .066; r=.0032
        box(pv,pf,x-r,y-r,0,x+r,y+r,hh); box(pv,pf,x-r*3.4,y-r*3.4,hh,x+r*3.4,y+r*3.4,hh+.004)
        k=.0072 if g>.2 else .0052
        dot(hv,hf,x,y,hh-.003,k,k*.6)
    return mesh_from(name+'p',pv,pf),mesh_from(name+'h',hv,hf)
g=G('iron'); g.put('Base Color',(.09,.085,.08)); g.put('Metallic',1.); g.put('Roughness',.42); g.haze(); IRON=g.m
g=G('bulb'); g.put('Base Color',(.3,.24,.16)); g.put('Emission Color',(1,.74,.46)); g.put('Emission Strength',g.mul(lit_front(g,g.pos()),g.value('bulbs'))); g.haze(); BULB=g.m

# ---------- lay the tiles ----------
tiles=[]     # (i, j, chip object or None, city object, posts, heads)
MESH={}
def cached(key,make):
    if key not in MESH: MESH[key]=make()
    return MESH[key]
def wet(x0,y0,x1,y1,margin=.08):
    for yy_ in (y0,(y0+y1)/2,y1):
        xr=river_x(yy_); w=river_w(yy_)+margin
        if x0<xr+w and x1>xr-w: return True
    return False
def green(x,y): return math.hypot(x-PARK[0],y-PARK[1])<PARK[2]+.12 or any(math.hypot(x-a,y-b)<.55 for a,b in SQUARES)
def lay(i,j):
    cx,cy=i*DIE,j*DIE
    mid=(i==0 and j==0)
    byriver=wet(cx-HALF,cy-HALF,cx+HALF,cy+HALF,.2)
    special=any(abs(cx-a)<HALF+r and abs(cy-b)<HALF+r for a,b,r in [(PARK[0],PARK[1],PARK[2]+.2)]+[(a,b,.6) for a,b in SQUARES])
    def clear_square(x0,y0,x1,y1):
        if byriver and wet(x0+cx,y0+cy,x1+cx,y1+cy): return False
        if not mid: return True
        return math.hypot(max(x0,min(0,x1)),max(y0,min(0,y1)))>PLAZA+.03
    var=0 if mid else (i*7+j*13)%4
    def city_keep(x0,y0,x1,y1):
        return clear_square(x0,y0,x1,y1) and not (special and green((x0+x1)/2+cx,(y0+y1)/2+cy))
    own=(i,j) if (byriver or special) else (var,mid)
    cm=cached(('city',own),lambda:block_mesh(f'b{i}_{j}',city_keep,HM[var]))
    # while it is a chip every die is identical, and only what lies on the wafer exists
    chipme=None
    if math.hypot(max(abs(cx)-HALF,0),max(abs(cy)-HALF,0))<R-.3:
        ck=(i,j) if byriver else mid
        if math.hypot(abs(cx)+HALF,abs(cy)+HALF)<R-.3: chipme=cached(('chip',ck),lambda:block_mesh(f'c{i}_{j}',clear_square,HM[0]))
        else: chipme=block_mesh(f'e{i}_{j}',lambda x0,y0,x1,y1: clear_square(x0,y0,x1,y1) and max(math.hypot(a+cx,b+cy) for a in (x0,x1) for b in (y0,y1))<R-.3,HM[0])
    def obj(me,name,mat=None):
        o=bpy.data.objects.new(name,me); sc.collection.objects.link(o); o.location=(cx,cy,0)
        if mat and not me.materials: me.materials.append(mat)
        o.hide_render=True; return o
    def lk(x,y):
        wx,wy=x+cx,y+cy
        if mid and math.hypot(x,y)<PLAZA+.02: return False
        if byriver and abs(wx-river_x(wy))<river_w(wy)+.04: return False
        return not (special and math.hypot(wx-PARK[0],wy-PARK[1])<PARK[2])
    lm=cached(('lamp',(i,j) if (byriver or special) else mid),lambda:lamp_meshes(f'l{i}_{j}',lk))
    tiles.append((i,j,obj(chipme,f'c{i}_{j}') if chipme else None,obj(cm,f't{i}_{j}'),obj(lm[0],f'p{i}_{j}',IRON),obj(lm[1],f'h{i}_{j}',BULB)))
for i in range(-14,15):
    for j in range(-7,27):
        x,y=i*DIE,j*DIE
        inwafer=math.hypot(x,y)<R+2
        wedge=abs(x+1.8)<max(y+10.5,0)*.72+5 and y<66        # what the last camera sees
        if inwafer or wedge: lay(i,j)
# the square's own lamps: two circles round the hall
hv=[];hf=[]
for n_,rad_ in ((22,PLAZA*.93),(10,.76)):
    for k in range(n_):
        a=2*math.pi*(k+.5)/n_; dot(hv,hf,rad_*math.cos(a),rad_*math.sin(a),.06,.006,.004)
square_lamps=link('squarelamps',mesh_from('squarelamps',hv,hf),BULB)

hv=[];hf=[]; bv_q=[];bf_q=[]; y=-22.
while y<62:
    for s_ in (-1,1):
        x=river_x(y)+s_*(river_w(y)+.035)
        dot(hv,hf,x,y,.10,.014,.012); box(bv_q,bf_q,x-.003,y-.003,0,x+.003,y+.003,.09)
    y+=.36
quay=link('quay',mesh_from('quay',hv,hf),BULB)
quayposts=link('quayposts',mesh_from('quayposts',bv_q,bf_q),IRON)
bv=[];bf=[]
for y in (-9.5,-3.4,1.1,3.0,8.9,13.2,21.0):
    xr,w=river_x(y),river_w(y)
    box(bv,bf,xr-w-.08,y-.11,.045,xr+w+.08,y+.11,.065)
    for k in (-.34,.34): box(bv,bf,xr+k*w/RW-.03,y-.09,0,xr+k*w/RW+.03,y+.09,.05)
    for yy_ in (y-.105,y+.095): box(bv,bf,xr-w-.08,yy_,.065,xr+w+.08,yy_+.01,.085)
bridge=link('bridge',mesh_from('bridges',bv,bf),IRON)
tv=[];tf=[]; r_=np.random.default_rng(17)
for _ in range(650):
    a=r_.uniform(0,2*math.pi); d=math.sqrt(r_.random())*PARK[2]*.96; k=r_.uniform(.035,.07)
    dot(tv,tf,PARK[0]+d*math.cos(a),PARK[1]+d*math.sin(a),k*.7,k,k*.8)
g=G('tree'); g.put('Base Color',(.012,.030,.012)); g.put('Roughness',.9); g.haze()
trees=link('trees',mesh_from('trees',tv,tf),g.m)

# the wafer face (a disc with a notch), and the same ground running on to the horizon
NA=160
def outline(th):
    """radius factor by angle: round, with the notch at the front"""
    return 1-.055*max(0,1-abs(((th+math.pi/2+math.pi)%(2*math.pi))-math.pi)/.075)
ths=[2*math.pi*j/NA for j in range(NA)]
face_o=link('face',mesh_from('face',[(R*.996*outline(t)*math.cos(t),R*.996*outline(t)*math.sin(t),0) for t in ths],[tuple(range(NA))]),GM)
def plane(name,size,z,mat):
    s=size/2; return link(name,mesh_from(name,[(-s,-s,z),(s,-s,z),(s,s,z),(-s,s,z)],[(0,1,2,3)]),mat)
land=plane('land',900,-.004,GM)

# ======================================================================
# the melt, the crystal drawn out of it, and the slices
# ======================================================================
LEN=[(12,0.),(17,1.0),(21,2.3),(25,4.6),(29,9.5),(34,18.),(40,27.),(46,27.)]
def drawn(f): return float(keyed(f,LEN))
def silicon(name,base,rough,ridge=0.,hot=False):
    g=G(name); P=g.obj(); g.put('Base Color',base); g.put('Metallic',1.)
    n=g.noise(P,.55,3,.5); g.put('Roughness',g.math('MULTIPLY_ADD',n,.16,rough-.06))
    nr=g.bump(g.noise(P,9,2,.5),.05,.02)
    if ridge:
        x,y,_=g.sep(P)
        seam=g.math('POWER',g.math('ABSOLUTE',g.math('COSINE',g.mul(g.math('ARCTAN2',y,x),2.0))),90)
        nr=g.bump(seam,.5,.07,nr)
        z=g.sep(P)[2]
        band=g.math('SINE',g.math('MULTIPLY_ADD',g.noise(g.vmul(P,(.05,.05,1)),1.3,2),18,g.mul(z,11)))
        g.bump(band,ridge,.035,nr)
    if hot:          # still glowing where it has just left the melt
        z=g.sep(g.pos())[2]
        near=g.mul(g.exp(g.mul(g.math('MAXIMUM',g.sub(z,g.value('meltz')),0.),-.85)),g.value('heat'))
        g.put('Emission Color',g.ramp(near,[(0,(.12,.002,0)),(.4,(.45,.014,.001)),(.8,(.95,.08,.004)),(1,(1,.30,.04))]))
        g.put('Emission Strength',g.mul(g.math('POWER',near,1.3),1.5))
    return g.m
SI=silicon('ingot',(.44,.44,.45),.17,ridge=.22,hot=True)
SW=silicon('slice',(.42,.42,.43),.15)
def loft(prof,name,mat,sharp):
    """prof: list of (z, radius), bottom first"""
    verts=[];faces=[]
    out=[outline(t) for t in ths]
    for z,r in prof:
        verts+=[(r*o*math.cos(t),r*o*math.sin(t),z) for t,o in zip(ths,out)]
    for i in range(len(prof)-1):
        for j in range(NA):
            a=i*NA+j; b=i*NA+(j+1)%NA; faces.append((a,b,b+NA,a+NA))
    faces.append(tuple(range(NA-1,-1,-1))); faces.append(tuple(range((len(prof)-1)*NA,len(prof)*NA)))
    me=mesh_from(name,verts,faces); me.materials.append(mat); return smooth_mesh(me,sharp)
def radius_at(d,flat):
    """the shape of the whole crystal by depth below the seed: neck, shoulder, body"""
    if d<1.3: r=.27+.07*math.sin(d*5.2)**2
    elif d<6.6: r=.27+(R-.27)*math.sin((d-1.3)/5.3*math.pi/2)**1.25
    else: r=R
    return lerp(r,R,flat)
def ingot(f,p):
    L=drawn(f)
    if L<=.02: return None
    flat=step(p,.30,.372)
    foot=L+.25
    ds=sorted(set([min(foot,d) for d in [0,.06,.16,.3,.5,.7,.9,1.1,1.3]+[1.3+k*.33 for k in range(1,17)]+[7.5,9,12,16,20,24,27,28]]+[foot]))
    prof=[(TOP-d,max(.05,radius_at(d,flat))*.985) for d in ds]
    if flat<1: prof[0]=(TOP,prof[0][1]*.6)
    return loft(prof[::-1],'body',SI,35)

def melt_mat():
    g=G('melt'); P=g.obj(); x,y,_=g.sep(P); r=g.math('SQRT',g.add(g.mul(x,x),g.mul(y,y)))
    flow=g.noise(g.vmul(P,(1,1.3,1)),2.1,2,.45)
    T=g.add(.62,g.mul(g.sub(flow,.5),.75),g.mul(g.math('POWER',r,3),-.50))
    g.put('Base Color',(.05,.03,.02)); g.put('Metallic',.8); g.put('Roughness',.14)
    g.put('Emission Color',g.ramp(T,[(0,(.10,.006,0)),(.3,(.55,.035,.001)),(.6,(1,.17,.008)),(.85,(1,.38,.05)),(1,(1,.62,.18))]))
    g.put('Emission Strength',g.mul(g.math('MULTIPLY_ADD',g.math('POWER',g.fit(T,0,1),1.7),1.6,.08),g.value('heat')))
    g.bump(g.math('SINE',g.math('MULTIPLY_ADD',r,110,g.mul(flow,14))),.10,.01)
    return g.m
def disc_rings(name,mat):
    rings_=[.2,.4,.6,.75,.85,.92,.97,1.0]
    v=[(0,0,0)];f=[]
    for r in rings_: v+=[(r*math.cos(t),r*math.sin(t),0) for t in ths]
    f+=[(0,1+j,1+(j+1)%NA) for j in range(NA)]
    for k in range(len(rings_)-1):
        for j in range(NA):
            a=1+k*NA+j; b=1+k*NA+(j+1)%NA; f.append((a,a+NA,b+NA,b))
    return link(name,mesh_from(name,v,f),mat)
melt=disc_rings('melt',melt_mat())
def torus(R0,r0,name,mat,seg=NA,sub=14):
    v=[];f=[]
    for i in range(seg):
        a=2*math.pi*i/seg
        for j in range(sub):
            b=2*math.pi*j/sub; q=R0+r0*math.cos(b); v.append((q*math.cos(a),q*math.sin(a),r0*math.sin(b)))
    for i in range(seg):
        for j in range(sub):
            a=i*sub+j; b=((i+1)%seg)*sub+j; c=((i+1)%seg)*sub+(j+1)%sub; d=i*sub+(j+1)%sub; f.append((a,b,c,d))
    me=mesh_from(name,v,f); me.materials.append(mat); return smooth_mesh(me,60)
g=G('graphite'); P=g.obj(); g.put('Base Color',(.030,.027,.025)); g.put('Metallic',.6); g.put('Roughness',g.math('MULTIPLY_ADD',g.noise(P,7,4),.3,.28))
crucible=link('crucible',torus(13.8,.75,'crucible',g.m))
g=G('meniscus'); g.put('Base Color',(.1,.05,.02)); g.put('Emission Color',(1,.34,.05)); g.put('Emission Strength',g.mul(g.value('heat'),.85)); MEN=g.m

dyn=[]
def clear_dyn():
    for o in dyn:
        me_=o.data; bpy.data.objects.remove(o,do_unlink=True); bpy.data.meshes.remove(me_)
    dyn.clear()
CUT=45.0                    # story time at which the first slice parts from the ingot
def slice_pose(t):
    """where the slice (and everything on it) is: (offset, tilt towards us)"""
    a=step(t,CUT,52.5)*(1-step(t,53.5,62))
    if TALL: return Vector((-.6*a,-3.0*a,R*math.sin(math.radians(27)*a)+.6*a)), math.radians(27)*a     # on a phone it lifts off upwards
    return Vector((-6.8*a,-3.0*a,R*math.sin(math.radians(27)*a)+.3*a)), math.radians(27)*a     # lifted, so it never cuts the ingot
def body(t):
    """the crystal being drawn, then the ingot, the slice, and the ingot dropping away"""
    clear_dyn(); p=t/(N-1)
    if t<CUT:
        me_=ingot(t,p)
        if me_: dyn.append(link('body',me_))
        L=drawn(t)
        if L>.02 and L<20:
            r=radius_at(L,step(p,.30,.372))
            o=link('men',torus(r*.99,.035+.010*r,'men',MEN)); o.location=(0,0,TOP-L+.02); dyn.append(o)
        return
    off,tilt=slice_pose(t)
    o=link('slice',loft([(TOP-.22,R*.985),(TOP-.20,R),(TOP-.02,R),(TOP,R*.997)],'slice',SW,35))
    o.location=off; o.rotation_euler=(tilt,0,0); dyn.append(o)
    if t<62:
        o=link('rest',loft([(TOP-27,R*.985),(TOP-.5,R*.985),(TOP-.26,R*.975)],'rest',SI,35))
        o.location=(0,0,-62*step(t,52,62)); dyn.append(o)

# ======================================================================
# the grain: one mesh, three shapes, one outline
# ======================================================================
_g=np.random.default_rng(9)
PLANES=[(Vector(v).normalized(),_g.uniform(.66,.92)) for v in _g.normal(size=(21,3))]
PLANES+=[(Vector((.1,-.75,.65)).normalized(),.70),(Vector((-.8,-.4,.3)).normalized(),.74),(Vector((.7,-.6,.1)).normalized(),.76),(Vector((0,0,-1)),.66)]
def grain_point(d):
    acc=math.exp(-1.12*55)
    for n_,off in PLANES:
        k=d.dot(n_)
        if k>0: acc+=math.exp(-min(off/k,1.4)*55)
    r=-math.log(acc)/55
    r*=1+.018*mnoise.fractal(d*2.6,1,2,4)+.006*mnoise.fractal(d*11,1,2,3)
    pit=mnoise.noise(d*9+Vector((3,1,2))); r-=max(0,pit-.42)*.09
    v=d*r; v.x*=1.18; v.y*=.96; v.z*=.90; return v
GLON,GLAT=256,128
def sphere_dirs():
    for i in range(GLAT+1):
        th=math.pi*(.0015+(1-.003)*i/GLAT)
        for j in range(GLON):
            ph=2*math.pi*j/GLON; yield Vector((math.sin(th)*math.cos(ph),math.sin(th)*math.sin(ph),math.cos(th)))
ROT=np.array(Euler((.12,-.08,.55)).to_matrix())
SHAPE_G=np.array([grain_point(d) for d in sphere_dirs()])@ROT.T*GR
SHAPE_G[:,2]+=GR*.60
# the outline seen from above, the same for the contact and the hall
az_=np.arctan2(SHAPE_G[:,1],SHAPE_G[:,0]); rad_=np.hypot(SHAPE_G[:,0],SHAPE_G[:,1])
OUTL=np.zeros(GLON); np.maximum.at(OUTL,((az_/(2*math.pi)*GLON).round().astype(int))%GLON,rad_)
for _ in range(4): OUTL=OUTL*.5+(np.roll(OUTL,1)+np.roll(OUTL,-1))*.25
# start each ring of the solid where the grain's own ring starts, so the morph does not twist
SHIFT=int(round(.55/(2*math.pi)*GLON))
def solid(scale,dome,drum,ribs=0.):
    """the outline pulled up into a low drum and a dome"""
    P=np.zeros((GLAT+1,GLON,3))
    idx=(np.arange(GLON)+SHIFT)%GLON
    ph=idx*2*math.pi/GLON; o=OUTL[idx]
    for i in range(GLAT+1):
        u=i/GLAT
        if u<=.62:                       # dome, pole to springing
            th=max(.004,u/.62*math.pi/2); rr_=math.sin(th); z=drum+dome*math.cos(th)
        elif u<=.66:                     # cornice
            rr_=1.055; z=drum-(u-.62)/.04*.012
        elif u<=.94:                     # drum wall
            rr_=1.0; z=(drum-.012)*(1-(u-.66)/.28)
        else:                            # underside
            rr_=max(.004,1-(u-.94)/.06); z=0
        rib=1+ribs*np.where((idx%16)<2,1.,0.)*(u<.62)
        P[i,:,0]=o*np.cos(ph)*rr_*scale*rib; P[i,:,1]=o*np.sin(ph)*rr_*scale*rib; P[i,:,2]=z
    return P.reshape(-1,3)
SHAPE_C=solid(.92,.035,.022)
SHAPE_H=solid(1.22,.36,.17,ribs=.018)
def grid_faces():
    f=[]
    for i in range(GLAT):
        for j in range(GLON):
            a=i*GLON+j; b=i*GLON+(j+1)%GLON; f.append((a,a+GLON,b+GLON,b))
    f.append(tuple(range(GLON))); f.append(tuple(range(GLAT*GLON+GLON-1,GLAT*GLON-1,-1)))
    return f
def seed_mat():
    g=G('seed'); P=g.obj()
    # quartz
    n=g.noise(P,3.1,5,.7)
    g.put('Base Color',g.ramp(n,[(.36,(.86,.55,.26)),(.50,(.97,.88,.72)),(.68,(.99,.98,.95))]))
    g.put('Transmission Weight',1.0); g.put('IOR',1.55)
    g.put('Roughness',g.math('MULTIPLY_ADD',g.noise(P,6.7,4,.7),.55,-.17,clamp=True))
    g.bump(g.noise(P,25,4,.7),.16,.03)
    veil=g.math('POWER',g.noise(P,5,6,.75),7)
    g.put('Emission Color',(1,.60,.24)); g.put('Emission Strength',g.mul(g.add(g.mul(veil,26),.12),g.value('ember')))
    # gold
    au=g.n('BsdfPrincipled'); g.put('Base Color',(1.0,.66,.24),au); g.put('Metallic',1.0,au)
    g.put('Roughness',g.math('MULTIPLY_ADD',g.noise(P,14,4),.22,.14),au)
    g.put('Emission Color',(1,.50,.12),au); g.put('Emission Strength',g.value('point'),au)
    # the hall: amber panes between dark ribs, tall windows in the drum
    ha=g.n('BsdfPrincipled')
    x,y,z=g.sep(P); ph=g.math('ARCTAN2',y,x)
    mer=g.lt(g.math('FRACT',g.mul(ph,16/(2*math.pi))),.10)
    par=g.lt(g.math('FRACT',g.mul(g.sub(z,.17),1/.072)),.10)
    domepart=g.gt(z,.172)
    bar=g.mul(g.math('MAXIMUM',mer,par),domepart)
    cornice=g.mul(g.gt(z,.150),g.lt(z,.174))
    colm=g.gt(g.math('FRACT',g.mul(ph,48/(2*math.pi))),.45)
    win=g.mul(g.gt(z,.022),g.lt(z,.135),colm,g.one_minus(domepart))
    stone=g.one_minus(g.math('MAXIMUM',domepart,win))
    dark=g.math('MAXIMUM',bar,cornice)
    glass=g.math('MAXIMUM',g.mul(domepart,g.one_minus(bar)),win)
    g.put('Base Color',g.mix(glass,g.mix(dark,(.34,.27,.18),(.12,.085,.05)),(.20,.075,.012)),ha)
    g.put('Metallic',g.mul(dark,.9),ha)
    g.put('Roughness',g.math('MULTIPLY_ADD',glass,-.38,.46),ha)
    cell=g.white(g.math('FLOOR',g.mul(ph,16/(2*math.pi))),g.math('FLOOR',g.mul(g.sub(z,.17),1/.072)))
    inside=g.math('MULTIPLY_ADD',g.noise(P,9,3),1.1,.35)
    lum=g.mul(glass,inside,g.math('MULTIPLY_ADD',cell,.45,.75),g.value('hall'))
    wash=g.mul(stone,g.one_minus(bar),g.exp(g.mul(z,-16)),g.value('hall'),.35)
    g.put('Emission Color',g.ramp(g.fit(z,.02,.52),[(0,(1,.42,.07)),(.45,(1,.30,.025)),(1,(1,.50,.10))]),ha)
    g.put('Emission Strength',g.add(g.mul(lum,.95),wash),ha)
    m1=g.n('MixShader'); g.l(g.value('gold'),m1.inputs[0]); g.l(g.b.outputs[0],m1.inputs[1]); g.l(au.outputs[0],m1.inputs[2])
    m2=g.n('MixShader'); g.l(g.value('dome'),m2.inputs[0]); g.l(m1.outputs[0],m2.inputs[1]); g.l(ha.outputs[0],m2.inputs[2])
    g.haze(m2.outputs[0])
    return g.m
gm_=mesh_from('seed',SHAPE_G.tolist(),grid_faces()); gm_.materials.append(seed_mat())
seed=link('seed',gm_)
def shape_seed(f):
    a=step(f,46,59); b=step(f,87,101)
    V=lerp(lerp(SHAPE_G,SHAPE_C,a),SHAPE_H,b)
    gm_.vertices.foreach_set('co',V.astype(np.float32).ravel()); gm_.update()
    smooth_mesh(gm_,lerp(24,38,a))
    setv('gold',step(f,50,66)); setv('dome',step(f,89,99))
# the lantern on the crown of the hall
g=G('lantern'); g.put('Base Color',(.2,.14,.06)); g.put('Metallic',1.); g.put('Roughness',.3); LM_=g.m
def lathe(prof,name,mat,seg=32):
    v=[(r*math.cos(2*math.pi*j/seg),r*math.sin(2*math.pi*j/seg),z) for z,r in prof for j in range(seg)]
    f=[]
    for i in range(len(prof)-1):
        for j in range(seg):
            a=i*seg+j; b=i*seg+(j+1)%seg; f.append((a,b,b+seg,a+seg))
    me=mesh_from(name,v,f); me.materials.append(mat); return link(name,smooth_mesh(me,30))
lantern=lathe([(0,.075),(.022,.072),(.028,.045),(.085,.045),(.092,.062),(.12,.03),(.16,.006),(.21,.003)],'lantern',LM_)
g=G('lanternlight'); g.put('Emission Color',(1,.70,.34)); g.put('Emission Strength',4.0); g.haze()
lanternlight=lathe([(.03,.047),(.082,.047)],'ll',g.m,24)
lantern.location=lanternlight.location=(0,0,.525)

# the bench it all begins on: dark brushed steel
g=G('bench'); P=g.pos()
brush=g.noise(g.vmul(P,(.6,34,1)),1,3,.6)
g.put('Base Color',g.ramp(g.noise(P,.55,4,.6),[(.35,(.085,.070,.058)),(.7,(.20,.165,.13))])); g.put('Metallic',.85)
g.put('Roughness',g.math('MULTIPLY_ADD',brush,.34,.24)); g.bump(brush,.12,.01)
tr=g.n('BsdfTransparent'); mx=g.n('MixShader'); g.l(g.value('bench'),mx.inputs[0]); g.l(tr.outputs[0],mx.inputs[1]); g.l(g.b.outputs[0],mx.inputs[2]); g.l(mx.outputs[0],g.out.inputs[0])
plate=plane('bench',900,-.03,g.m)

# ---------- lights ----------
def area(name,loc,target,size,sy,power,col):
    l=bpy.data.lights.new(name,'AREA'); l.shape='RECTANGLE'; l.size=size; l.size_y=sy; l.energy=power; l.color=col
    o=bpy.data.objects.new(name,l); sc.collection.objects.link(o); o.location=loc
    o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=False; return o
def aim(o,loc,target,power,size,sy=None,col=None):
    o.location=loc; o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); o.data.energy=power; o.data.size=size; o.data.size_y=sy or size
    if col is not None: o.data.color=tuple(col)
key=area('key',(0,0,1),(0,0,0),1,1,1,(1,.73,.46))       # the lamp over the bench
rim=area('rim',(0,0,1),(0,0,0),1,1,1,(1,.93,.86))       # a narrow strip behind
soft=area('soft',(0,0,1),(0,0,0),1,1,1,(.93,.93,.92))   # the long box the metal mirrors
strips=[area(f'strip{i}',(0,0,1),(0,0,0),1,1,1,c) for i,c in enumerate(((1,.80,.58),(1,.96,.92),(1,.72,.46),(.95,.95,.95)))]
glint=area('glint',(0,0,1),(0,0,0),1,1,1,(1,.66,.32))   # behind the grain, to light it through
def link_only(o,objs,state='INCLUDE'):
    col=bpy.data.collections.new('ll_'+o.name)
    for ob_ in objs: col.objects.link(ob_)
    o.light_linking.receiver_collection=col
    for c_ in col.collection_objects: c_.light_linking.link_state=state
link_only(glint,[seed])
pool_=area('benchpool',(0,0,1),(0,0,0),1,1,1,(1,.68,.38)); link_only(pool_,[plate])
for o in [rim,soft]+strips: link_only(o,[plate],'EXCLUDE')      # the bench must not mirror the boxes as white patches
pt=bpy.data.lights.new('point','POINT'); pt.color=(1,.55,.18); pt.shadow_soft_size=.25; point=bpy.data.objects.new('point',pt); sc.collection.objects.link(point); point.location=(0,0,.45)
mg=bpy.data.lights.new('meltglow','AREA'); mg.shape='DISK'; mg.color=(1,.34,.07); mg.size=16; meltglow=bpy.data.objects.new('meltglow',mg); sc.collection.objects.link(meltglow); meltglow.rotation_euler=(math.pi,0,0); meltglow.visible_camera=False; meltglow.visible_glossy=False
moon=bpy.data.lights.new('moon','SUN'); moon.angle=math.radians(3)
mo=bpy.data.objects.new('moon',moon); sc.collection.objects.link(mo)

# ---------- the world: five bands of colour, keyed along the film ----------
wd=bpy.data.worlds.new('w'); sc.world=wd; wd.use_nodes=True; t=wd.node_tree; t.nodes.clear()
def wn(k,**kw):
    x=t.nodes.new(k)
    for a,v in kw.items(): setattr(x,a,v)
    return x
tc=wn('ShaderNodeTexCoord'); sp=wn('ShaderNodeSeparateXYZ'); t.links.new(tc.outputs['Generated'],sp.inputs[0])
ab=wn('ShaderNodeMath',operation='MULTIPLY_ADD'); t.links.new(sp.outputs[2],ab.inputs[0]); ab.inputs[1].default_value=.5; ab.inputs[2].default_value=.5
rp=wn('ShaderNodeValToRGB'); t.links.new(ab.outputs[0],rp.inputs[0]); e=rp.color_ramp.elements
while len(e)<5: e.new(.5)
for i,zz in enumerate((-.30,0.0,.035,.14,.60)): e[i].position=.5+zz/2
bgn=wn('ShaderNodeBackground'); t.links.new(rp.outputs[0],bgn.inputs[0]); ow=wn('ShaderNodeOutputWorld'); t.links.new(bgn.outputs[0],ow.inputs[0])
#          below               horizon            band              middle             top
NIGHT=[(.0030,.0022,.0018),(.018,.012,.009),(.014,.010,.008),(.007,.006,.006),(.003,.003,.0035)]
FORGE=[(.0020,.0012,.0008),(.030,.012,.005),(.018,.010,.006),(.008,.007,.007),(.003,.003,.004)]
STUDIO=[(.022,.025,.029),(.070,.078,.088),(.15,.165,.18),(.20,.215,.23),(.10,.105,.115)]
CLEAN=[(.070,.078,.088),(.17,.185,.205),(.24,.26,.28),(.20,.215,.23),(.12,.13,.14)]
WARM=[(.030,.018,.010),(.20,.115,.060),(.28,.17,.09),(.085,.058,.040),(.025,.020,.018)]
DUSK=[(.020,.028,.045),(.135,.120,.170),(.62,.295,.165),(.085,.140,.270),(.012,.024,.072)]
WORLD=[(0,NIGHT),(11,NIGHT),(19,FORGE),(30,FORGE),(41,STUDIO),(56,CLEAN),(66,CLEAN),(78,WARM),(88,WARM),(106,DUSK),(119,DUSK)]

# ---------- camera ----------
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co; cam.sensor_width=36
cam.dof.use_dof=True; cam.clip_start=.05; cam.clip_end=3000
#     frame, look at,            distance, elevation, azimuth, lens, fstop, shift x, shift y
KEY=[(0,  (0,0,.36),            5.6,  17,  -8, 85,  .20,  .13, .02),
     (10, (0,0,.22),            7.4,  21,  -5, 78,  .28,  .12, .02),
     (20, (0,0,-2.0),           44,   22,   4, 75,  1.6,  .12, .00),
     (30, (0,0,-4.6),           68,   18,  10, 72, 2.2,   .12, .00),
     (40, (0,0,-7.0),           90,   15,  16, 72, 2.6,   .12, .00),
     (50, (0,0,-1.8),           92,   25,  14, 70, 2.6,   .11, .00),
     (60, (0,0,-.3),            62,   47,   4, 65, 2.8,   .11, .02),
     (70, (.1,-.3,0),           20,   47, -14, 58, 1.0,   .08, .02),
     (80, (-.45,.35,0),          8.3, 42, -24, 52,  .45,  .07, .02),
     (90, (.1,.1,.1),            6.8, 27, -32, 45,  .50,  .08, .02),
     (100,(-.25,.2,.3),          8.6, 19, -22, 40,  .9,   .11, .02),
     (110,(-1.1,.9,.50),         9.6, 13,  -8, 36, 1.8,   .03, .025),
     (119,(-1.45,1.5,.55),       8.9, 9.6,  0, 34, 2.8,   .00, .035)]
def spline(f,get):
    X=[k[0] for k in KEY]; Y=np.array([get(k) for k in KEY],float)
    i=max(0,min(len(X)-2,int(np.searchsorted(X,f,'right'))-1)); h=X[i+1]-X[i]; u=(f-X[i])/h
    def m(j):
        if j<=0 or j>=len(X)-1: return Y[j]*0
        d0=(Y[j]-Y[j-1])/(X[j]-X[j-1]); d1=(Y[j+1]-Y[j])/(X[j+1]-X[j])
        return np.where(d0*d1>0,2*d0*d1/np.where(d0+d1==0,1,d0+d1),0)     # never overshoot a key
    u2,u3=u*u,u*u*u
    return (2*u3-3*u2+1)*Y[i]+(u3-2*u2+u)*h*m(i)+(-2*u3+3*u2)*Y[i+1]+(u3-u2)*h*m(i+1)

def setup(f):
    p=f/(N-1)
    body(f); shape_seed(f)
    L=drawn(f)
    # the bench and the melt sink as the crystal is drawn; the grain stays where it is
    floor=-.03
    if L>0: floor=TOP-L-.01
    if p>=.39: floor=TOP-27.0-step(p,.415,.6)*30
    pool=pchip(max(3.,min(23.,f)),[(3,0.),(7,.25),(11,1.3),(15,4.6),(19,10.),(23,13.6)])
    heat=step(f,4,17)*(1-step(f,33,42))
    melt.location.z=floor+.004; melt.scale=(max(pool,.001),)*2+(1,); melt.hide_render=not(3<f<50)
    crucible.location.z=floor+.02; crucible.scale=(max(pool/13.6,.001),)*3; crucible.hide_render=not(3<f<50)
    plate.location.z=floor-.006; setv('bench',1-step(f,22,38)); plate.hide_render=f>=38      # far below, its brushing would only be noise
    meltglow.location=(0,0,floor+.05); meltglow.data.energy=2600*heat*smooth(pool/13)
    setv('heat',heat); setv('meltz',floor if L<20 else -100)
    # the chip, then the city
    chip=step(f,50,62); copper=step(f,66,78); city=step(f,87,106); riv=step(f,91,103)
    front=pchip(max(86.,min(112.,f)),[(86,0.),(91,3.),(95,9.),(99,24.),(103,55.),(108,90.),(112,110.)])
    appear=lerp(0,R*1.4,step(f,59,73))
    face_o.hide_render=f<CUT; land.hide_render=f<72
    off_,tilt_=slice_pose(f)
    for o_ in (face_o,seed): o_.location=off_; o_.rotation_euler=(tilt_,0,0)
    up=step(f,90,101)
    for o_ in (quay,quayposts,bridge,trees,square_lamps):
        o_.hide_render=up<=0; o_.scale=(1,1,max(up,.001))
    for i,j,cho,cio,po,he in tiles:
        d=math.hypot(i*DIE,j*DIE)
        built=f>=88 and (front>d-1.0 or f>=108)
        rise=smooth((front-d+1.0)/(6.0+d*.7)) if f>=88 else 0.
        rise=lerp(rise,1.,step(f,108,113))
        # three clusters of towers, low town between them
        cl=0.
        for ax,ay,sg,h_ in ((6.0,15.0,2.8,4.0),(-11.0,24.0,3.2,3.3),(2.0,44.0,4.5,3.6),(11.0,6.0,2.4,1.3)):
            cl+=h_*math.exp(-((i*DIE-ax)**2+(j*DIE-ay)**2)/sg**2)
        own=.66+.24*math.sin(i*12.9898+j*78.233)
        near=.8 if d<=7 and j<=0 else 1.0
        if abs(i)<=1 and j<=0: near*=.72
        chipz=.045; cityz=1.35*near*(own+cl)
        if cho:
            cho.hide_render=not(f>=59 and appear>d-DIE*.4 and not built)
            cho.scale=(1,1,chipz*step(appear-d,-1,1.5)+.001)
            cio.hide_render=not built
        else: cio.hide_render=f<82                          # beyond the wafer the drawing just goes on, flat
        cio.scale=(1,1,lerp(chipz,cityz,rise))
        lit=step(rise,0,.5)
        po.hide_render=he.hide_render=lit<=0
        po.scale=he.scale=(1,1,max(lit,.001))
    setv('chip',chip); setv('copper',copper); setv('city',city); setv('river',riv)
    setv('front',front if f>=86 else -3.); setv('bulbs',7.0); setv('haze',step(f,84,95))
    cr=step(f,96,103)
    for o_ in (lantern,lanternlight):
        o_.hide_render=cr<=0; o_.scale=(cr,cr,cr); o_.location=(0,0,.525)
    setv('hall',step(f,92,104))
    setv('ember',.10*(1-step(f,42,56)))
    setv('point',float(keyed(f,[(46,0.),(56,3.0),(64,3.0),(76,.06),(88,.06)])))
    point.location=off_+Vector((0,0,.45))
    point.data.energy=float(keyed(f,[(48,0.),(57,55.),(66,30.),(78,1.2),(86,0.)]))
    # the world and the haze colour
    cols=keyed(f,WORLD)
    for el_,c in zip(rp.color_ramp.elements,cols): el_.color=(*c,1)
    fogc=cols[1]*.55+cols[3]*.30
    for s_ in FOG: s_.default_value=(*fogc,1)
    # camera
    look=Vector(spline(f,lambda k:k[1])); dist=math.exp(float(spline(f,lambda k:math.log(k[2]))))
    el=math.radians(float(spline(f,lambda k:k[3]))); azm=math.radians(float(spline(f,lambda k:k[4])))
    lens=float(spline(f,lambda k:k[5])); fs=math.exp(float(spline(f,lambda k:math.log(k[6]))))
    sx=float(spline(f,lambda k:k[7])); sy=float(spline(f,lambda k:k[8]))
    if TALL:
        dist*=lerp(1.45,1.08,step(f,96,119))*(1+.22*(1-step(f,8,24))); sx=0
        sy=float(keyed(f,[(10,.13),(30,.08),(46,.06),(64,.12),(90,.12),(119,.065)]))
        look.x=lerp(look.x,-.55,step(f,96,119))
    off=Vector((math.sin(azm)*math.cos(el),-math.cos(azm)*math.cos(el),math.sin(el)))*dist
    co.location=look+off; co.rotation_euler=(-off).to_track_quat('-Z','Y').to_euler()
    cam.lens=lens; cam.sensor_fit='VERTICAL' if TALL else 'HORIZONTAL'
    cam.shift_x=-sx; cam.shift_y=sy
    focus=(Vector((0,0,GR*.7))-co.location).length-GR*.6 if (f<30 or f>76) else off.length
    cam.dof.focus_distance=focus; cam.dof.aperture_fstop=fs
    # studio lights scale with what they have to light
    s=math.exp(float(spline(f,lambda q:math.log({0:1,10:1.2,20:9,30:13,40:15,50:15,60:12,70:6,80:4,90:4,100:5,110:7,119:8}[q[0]]))))
    glare=1-step(f,81,89.5)
    dim=(1-.97*city)*glare
    studio=step(f,36,50)*(1-step(f,66,80))                # cool clean light on the ingot and wafer
    mid=Vector((0,0,min(0,look.z)))
    lamp_c=keyed(f,[(30,(1,.72,.44)),(46,(.90,.93,1)),(64,(.90,.93,1)),(80,(1,.70,.42))])
    forge=step(f,12,20)*(1-step(f,32,42))
    aim(key, mid+Vector((-2.1,-.5,2.6))*s, mid, 95*s*s*dim*(1-.55*forge)*(1-.5*studio)*(1-.65*step(f,66,78)), .55*s, col=lamp_c)
    aim(rim, mid+Vector((1.7,2.1,.9))*s, mid, 70*s*s*dim*(1-.6*studio)*(1-.6*step(f,66,78)), .12*s, 1.9*s)
    mirror=Vector((-off.x,-off.y,off.z)).normalized()
    boxw=step(f,44,58)
    a_=Vector((2.4,.3,1.2)).normalized(); d_=(a_.lerp(mirror+Vector((-.25,0,.05)),boxw)).normalized()
    aim(soft, mid+d_*3.4*s, mid, 20*s*s*dim*(1-.6*step(f,66,78))*(1-.35*step(f,48,56)), lerp(.5,1.6,boxw)*s, lerp(2.6,3.4,boxw)*s, col=keyed(f,[(64,(.90,.94,1)),(78,(1,.92,.80))]))
    ringw=step(f,14,21)*(1-step(f,48,56))
    for i,o in enumerate(strips):
        an=math.radians((-125,-48,62,150)[i]); pos=mid+Vector((math.sin(an)*3,-math.cos(an)*3,.35))*s
        aim(o,pos,mid-Vector((0,0,.25*s)),(22,10,30,14)[i]*s*s*dim*(.25+.75*ringw),.10*s,3.2*s)
    fg_=1-step(f,40,54)
    gs=lerp(1.0,2.2,step(f,8,30))
    aim(glint,off_+Vector((.9,1.5,.85))*gs,off_+Vector((0,0,.3)),18*gs*gs*fg_,.5*gs)
    bp=1-step(f,12,24)
    aim(pool_,Vector((-2.4,.6,2.2)),Vector((-.5,.9,0)),55*bp,1.6)
    mo.rotation_euler=(math.radians(62),0,math.radians(-70))
    moon.color=tuple(keyed(f,[(86,(.86,.88,.92)),(104,(.55,.66,1.0))]))
    moon.energy=(.04+.30*city)*step(f,88,100)+.04*glare
    # the eye opens a little while the lamps of the room have gone and those of the city are not yet all on
    sc.view_settings.exposure=.85*step(f,81,88)*(1-step(f,93,103))

os.makedirs(OUT,exist_ok=True)
sc.render.image_settings.file_format='PNG'
frames=range(N) if arg('frames','0')=='all' else [int(x) for x in arg('frames','0').split(',')]
print('tiles',len(tiles),'blocks a die',len(BLOCKS),'lamps a die',len(lamps))
for f in frames:
    fp=os.path.abspath(f'{OUT}/f{f:03d}.png')
    if (arg('frames','0')=='all' or '--skip' in argv) and os.path.exists(fp): continue
    t0=time.time(); setup(pchip(f,STORY))
    # film frames 73 to 89: the room lamps are out and the city's are not yet all lit, so hold the brightness
    sc.view_settings.exposure+=float(np.interp(f,[72,74,76,78,80,82,84,86,88,90],[0,.15,1.0,1.5,1.2,.95,.6,.35,.15,0])); sc.render.filepath=fp; bpy.ops.render.render(write_still=True); print('frame',f,round(time.time()-t0,1),flush=True)
