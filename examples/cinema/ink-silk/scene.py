# Ink and silk. One drop of vermilion dye becomes a dress, in one shot. Every shape is made in code.
# Needs: pip install bpy==5.3.1 numpy scipy pillow. Run from this folder.
#   python cloth.py                                     once: drops the cloth onto the form (about 10 minutes)
#   python scene.py --frames all --out raw/d --w 1280 --h 720
#   python scene.py --frames all --out raw/m --w 576 --h 1024
#   python grade.py raw/d frames/d
# (render.sh runs both renders and carries on after a stop)
# Units are metres (the drop is drawn large). z is up. The camera looks along +y. f is the film frame, 0 to 119.
import bpy, math, sys, os, time, json
import numpy as np
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view
from scipy.interpolate import PchipInterpolator
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
from cloth import NU,NV,theta,torso_r,build_form,nsmooth
argv=sys.argv[1:]
def arg(n,d): return type(d)(argv[argv.index('--'+n)+1]) if '--'+n in argv else d
def smooth(t): t=max(0.,min(1.,t)); return t*t*(3-2*t)
def step(f,a,b): return smooth((f-a)/(b-a))
def key(ks):
    x=[k[0] for k in ks]; y=np.array([k[1] for k in ks],float)
    p=PchipInterpolator(x,y,axis=0)
    return lambda f: p(min(max(f,x[0]),x[-1]))
W,H,SPP=arg('w',640),arg('h',360),arg('spp',24); OUT=arg('out','look'); TALL=H>W
ZW=1.45                  # water level
DROP=np.array([0.,0.,1.4765])

bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene; sc.render.engine='CYCLES'; C=sc.cycles; C.device='CPU'; C.samples=SPP
C.use_adaptive_sampling=True; C.adaptive_threshold=arg('thr',.03); C.adaptive_min_samples=8; C.seed=11; C.use_animated_seed=False
C.use_denoising=True; C.denoiser='OPENIMAGEDENOISE'; C.denoising_input_passes='RGB_ALBEDO_NORMAL'
C.max_bounces=8; C.diffuse_bounces=2; C.glossy_bounces=4; C.transmission_bounces=8; C.transparent_max_bounces=24
C.caustics_reflective=C.caustics_refractive=False; C.sample_clamp_indirect=4
sc.render.resolution_x=W; sc.render.resolution_y=H; sc.render.use_persistent_data=True
sc.view_settings.view_transform='Khronos PBR Neutral'
sc.render.image_settings.file_format='PNG'

class G:
    def __init__(s,name,bsdf=True):
        s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.t.nodes.clear()
        s.out=s.n('OutputMaterial')
        if bsdf: s.b=s.n('BsdfPrincipled'); s.l(s.b.outputs[0],s.out.inputs[0])
    def n(s,k,**kw):
        x=s.t.nodes.new('ShaderNode'+k)
        for a,v in kw.items(): setattr(x,a,v)
        return x
    def l(s,a,b): s.t.links.new(a,b)
    def v(s,x,sock):
        if hasattr(x,'links'): s.l(x,sock)
        else: sock.default_value=x
    def math(s,op,a,b=None,c=None,clamp=False):
        x=s.n('Math',operation=op,use_clamp=clamp)
        for i,val in enumerate((a,b,c)):
            if val is not None: s.v(val,x.inputs[i])
        return x.outputs[0]
    def mix(s,f,a,b):
        x=s.n('MixShader'); s.v(f,x.inputs[0]); s.l(a,x.inputs[1]); s.l(b,x.inputs[2]); return x.outputs[0]
    def attr(s,name): return s.n('Attribute',attribute_name=name).outputs['Fac']
    def value(s,name,d=0.):
        x=s.n('Value'); x.name=name; x.outputs[0].default_value=d; return x.outputs[0]
    def set(s,**kw):
        for k,val in kw.items(): s.b.inputs[k.replace('_',' ')].default_value=val

def link(name,me):
    o=bpy.data.objects.new(name,me); sc.collection.objects.link(o); return o
def mesh(name,V,F,mat,smoothf=True):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(map(float,p)) for p in V],[],F); me.update()
    if smoothf: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    me.materials.append(mat); return link(name,me)
def grid_faces(nv,nu,wrap=False):
    F=[]
    for i in range(nv-1):
        for j in range(nu if wrap else nu-1):
            a=i*nu+j; b=i*nu+(j+1)%nu; F.append((a,a+nu,b+nu,b))
    return F
def flip(F): return [tuple(reversed(x)) for x in F]
def setco(o,P):
    o.data.vertices.foreach_set('co',np.asarray(P,np.float32).ravel()); o.data.update()
def setattr_(o,name,vals):
    a=o.data.attributes.get(name) or o.data.attributes.new(name,'FLOAT','POINT')
    a.data.foreach_set('value',np.asarray(vals,np.float32).ravel())
def show(o,on): o.hide_render=not on; o.hide_viewport=not on

# ---------------- cloth: dye and silk in one material ----------------
ABSORB=(.035,2.6,3.6)                                    # how strongly the dye takes each colour
SILK=(.36,.006,.004)                                     # madder, the colour of the film
# the six dyes on the page: silk colour, shine tint, and the colour of the bead. --dye NAME renders the last picture again in it.
DYES={'madder':None,'cochineal':((.27,.004,.052),(1,.36,.55),(.9,.03,.25)),'weld':((.56,.30,.006),(1,.82,.34),(.95,.55,.02)),
      'woad':((.010,.085,.25),(.40,.66,1),(.03,.30,.85)),'logwood':((.070,.010,.115),(.66,.46,1),(.30,.04,.55)),'walnut':((.085,.036,.015),(1,.72,.50),(.50,.18,.04))}
DYE=DYES[arg('dye','madder')]
if DYE: SILK=DYE[0]
def cloth_mat():
    g=G('cloth',False)
    dens=g.attr('dens'); m=g.attr('mix'); fold=g.attr('fold')
    lw=g.n('LayerWeight'); lw.inputs['Blend'].default_value=.5
    face=lw.outputs['Facing']
    d=g.math('MULTIPLY',dens,g.math('MULTIPLY_ADD',g.math('POWER',face,2.2),3.2,1.0))     # thicker where the sheet is seen edge on
    col=g.n('CombineColor')
    for i,a in enumerate(ABSORB): g.l(g.math('EXPONENT',g.math('MULTIPLY',d,-a)),col.inputs[i])
    tr=g.n('BsdfTransparent'); g.l(col.outputs[0],tr.inputs[0])
    def rgb(f,a,b):
        x=g.n('Mix',data_type='RGBA'); g.v(f,x.inputs[0]); g.v(a,x.inputs[6]); g.v(b,x.inputs[7]); return x.outputs[2]
    uv=g.n('UVMap',uv_map='uv'); sep=g.n('SeparateXYZ'); g.l(uv.outputs[0],sep.inputs[0]); uu,vv=sep.outputs[0],sep.outputs[1]
    def noise(sx,sy,detail=2):
        mp=g.n('Mapping'); g.l(uv.outputs[0],mp.inputs[0]); mp.inputs['Scale'].default_value=(sx,sy,1)
        t=g.n('TexNoise'); g.l(mp.outputs[0],t.inputs['Vector']); t.inputs['Scale'].default_value=1; t.inputs['Detail'].default_value=detail; return t.outputs[0]
    streak=noise(260,6)                                        # slubs: the warp is never quite even
    b=g.n('BsdfPrincipled'); g.b=b
    g.set(Anisotropic=.85,Sheen_Weight=.5,Sheen_Roughness=.5,Specular_IOR_Level=.28,Coat_Weight=0)
    deep=tuple(c*.19 for c in SILK[:2])+(SILK[2]*1.3+.001,1); bright=(min(1,SILK[0]*1.5),SILK[1]*2.2,SILK[2],1)
    if DYE: deep=tuple(c*.24 for c in SILK)+(1,); bright=tuple(min(1,c*1.45) for c in SILK)+(1,)
    tone=rgb(fold,deep,bright)                                 # wine in the folds, vermilion on the crests
    tone=rgb(g.math('MULTIPLY',g.math('POWER',face,2.0),.75,clamp=True),tone,deep)
    tone=rgb(g.math('MULTIPLY',g.math('SUBTRACT',streak,.5),.22,clamp=True),tone,bright)
    g.l(tone,b.inputs['Base Color'])
    g.l(g.math('MULTIPLY_ADD',streak,.12,.39),b.inputs['Roughness'])
    hp=g.n('NewGeometry'); hs=g.n('SeparateXYZ'); g.l(hp.outputs['Position'],hs.inputs[0])
    g.l(g.math('MULTIPLY_ADD',g.math('MULTIPLY',g.math('SUBTRACT',hs.outputs['Z'],.05),4,clamp=True),.50,.35),b.inputs['Anisotropic'])
    st=DYE[1] if DYE else (1,.30,.16)
    b.inputs['Sheen Tint'].default_value=(*st,1); b.inputs['Specular Tint'].default_value=(*(DYE[1] if DYE else (1,.34,.20)),1)
    tan=g.n('Tangent',direction_type='UV_MAP',uv_map='uv'); g.l(tan.outputs[0],b.inputs['Tangent'])
    # satin weave: fine warp floats, a finer weft under them
    warp=g.math('SINE',g.math('MULTIPLY',g.math('MULTIPLY_ADD',noise(140,60),.0022,uu),2*math.pi*2100)); weft=g.math('SINE',g.math('MULTIPLY',g.math('MULTIPLY_ADD',noise(60,140),.0018,vv),2*math.pi*1700))
    hgt=g.math('MULTIPLY_ADD',warp,.30,g.math('MULTIPLY_ADD',weft,.14,g.math('MULTIPLY',noise(900,160),.3)))
    bu=g.n('Bump'); g.l(hgt,bu.inputs['Height']); bu.inputs['Distance'].default_value=.0004
    g.l(g.value('WEAVE',.6),bu.inputs['Strength']); g.l(bu.outputs[0],b.inputs['Normal'])
    # light comes through one layer, most near the edges
    edge=g.math('SUBTRACT',1,g.math('MULTIPLY',g.math('MINIMUM',uu,g.math('MINIMUM',g.math('SUBTRACT',1,vv),vv)),14),clamp=True)
    tl=g.n('BsdfTranslucent'); tl.inputs['Color'].default_value=bright
    silk=g.mix(g.math('MULTIPLY_ADD',edge,.36,.07),b.outputs[0],tl.outputs[0])
    # dye into silk, along the ribbon: veil, then warp threads in the veil, then the weft, then the whole cloth
    def ramp(x,a,bb): return g.math('MULTIPLY',g.math('SUBTRACT',x,a),1/(bb-a),clamp=True)
    def thread(c,n,w):
        t=g.math('ABSOLUTE',g.math('SUBTRACT',g.math('FRACT',g.math('MULTIPLY',g.math('MULTIPLY_ADD',noise(30,30),.012,c),n)),.5))
        return g.math('MULTIPLY',g.math('SUBTRACT',g.math('MULTIPLY',w,.56),t),4,clamp=True)
    wa=thread(uu,175,ramp(m,.10,.60)); we=thread(vv,330,ramp(m,.38,.80))
    cover=g.math('MAXIMUM',g.math('MAXIMUM',wa,we),ramp(m,.72,.96))
    cover=g.math('MULTIPLY',cover,ramp(m,.02,.12))
    g.l(g.mix(cover,tr.outputs[0],silk),g.out.inputs[0])
    return g
CL=cloth_mat()
def veil_mat():
    g=G('veil',False)
    dens=g.attr('dens'); lw=g.n('LayerWeight'); lw.inputs['Blend'].default_value=.5
    d=g.math('MULTIPLY',dens,g.math('MULTIPLY_ADD',g.math('POWER',lw.outputs['Facing'],2.2),3.2,1.0))
    col=g.n('CombineColor')
    for i,a in enumerate(ABSORB): g.l(g.math('EXPONENT',g.math('MULTIPLY',d,-a)),col.inputs[i])
    tr=g.n('BsdfTransparent'); g.l(col.outputs[0],tr.inputs[0]); g.l(tr.outputs[0],g.out.inputs[0]); return g.m
VEIL=veil_mat()

# the grid: u across the ribbon (round the body later), v along it (neckline to hem)
u=np.linspace(0,1,NU); v=np.linspace(0,1,NV); U,V=np.meshgrid(u,v)
DRESS=np.load(os.path.join(HERE,'cache','dress.npz'))['P'].astype(float)
for it in range(10):                                      # a clean hem, not torn tips
    k=8; R_=DRESS[-k:]; DRESS[-k:]=R_*.5+.25*(np.roll(R_,1,1)+np.roll(R_,-1,1))
def normals(P):
    n=np.cross(np.gradient(P,axis=1),np.gradient(P,axis=0))
    return n/(np.linalg.norm(n,axis=2)[...,None]+1e-12)
cloth=mesh('cloth',np.zeros((NU*NV,3)),grid_faces(NV,NU),CL.m)
uvl=cloth.data.uv_layers.new(name='uv')
lv=np.empty(len(cloth.data.loops),np.int32); cloth.data.loops.foreach_get('vertex_index',lv)
uvl.data.foreach_set('uv',np.stack([U.ravel()[lv],V.ravel()[lv]],1).astype(np.float32).ravel())
thick=cloth.modifiers.new('thick','SOLIDIFY'); thick.thickness=.0007; thick.offset=0
# a rolled hem at both ends of the cloth, and the stitches that hold it
def hem_mat():
    g=G('hem'); g.set(Base_Color=(SILK[0]*.8,SILK[1],SILK[2],1),Roughness=.5,Sheen_Weight=.4); return g.m
def stitch_mat():
    g=G('stitch'); g.set(Base_Color=(*((min(1,c*2.0+.02) for c in SILK) if DYE else (min(1,SILK[0]*2.1),SILK[1]*9+.02,SILK[2]*3+.008)),1),Roughness=.3); return g.m
def curve(name,bevel,mat,splines):
    cu=bpy.data.curves.new(name,'CURVE'); cu.dimensions='3D'; cu.bevel_depth=bevel; cu.bevel_resolution=3; cu.use_fill_caps=True
    for n,cyc in splines:
        sp=cu.splines.new('POLY'); sp.points.add(n-1); sp.use_cyclic_u=cyc
    cu.materials.append(mat); return link(name,cu)
HM=hem_mat()
HEMS=[curve('hem0',.0016,HM,[(NU,False)]),curve('hem1',.0008,HM,[(NU,False)])]
NST=(NU-1)
STITCH=curve('stitch',.00045,stitch_mat(),[(2,False)]*(2*NST))
def put(sp,P):
    sp.points.foreach_set('co',np.c_[P,np.ones(len(P))].astype(np.float32).ravel())
def hems(P,on):
    for o in HEMS+[STITCH]: show(o,on)
    if not on: return
    n=normals(P); n=np.where((((P[...,:2]*n[...,:2]).sum(2))<0)[...,None],-n,n)
    put(HEMS[0].data.splines[0],P[0]); put(HEMS[1].data.splines[0],P[-1])
    k=0
    for row in (3,NV-4):
        Q=P[row]+n[row]*.0015
        for j in range(NST):
            put(STITCH.data.splines[k],np.stack([Q[j],Q[j]*.35+Q[j+1]*.65])); k+=1
    for o in HEMS+[STITCH]: o.data.update_tag()

def crest(x): return (1-np.abs(np.sin(x/2)))**1.6
def vnoise(x,y,t,seed=0):
    r=np.random.RandomState(seed)
    s=0
    for o in range(4):
        a=r.uniform(0,6.28,3); k=(1.7**o)*3.1
        s=s+np.sin(x*k*math.cos(a[0])+y*k*math.sin(a[0])+a[1]+t*(1+.4*o)+1.6*np.sin(y*k*.7+a[2]+t*.6))/(1.6**o)
    return s/2.1
# many small creases along the fall of the cloth, stronger by the gather and where it lands
def creases():
    n=normals(DRESS); n*=np.sign((n[...,0]*DRESS[...,0]+n[...,1]*DRESS[...,1]).mean())
    a=vnoise(U*23,V*1.6,0,71); b=vnoise(U*47+.8*vnoise(U*6,V*5,0,73),V*3.5,0,72); c=vnoise(U*9+V*7,V*16-U*4,0,74)
    w=nsmooth((V-.02)/.06)
    near=np.exp(-((V-.14)/.10)**2)+np.exp(-((V-.42)/.07)**2)+nsmooth((.10-DRESS[...,2])/.08)
    d=.0024*a*(1-.5*near)+.0005*b+.0016*c*near
    return DRESS+n*(d*w)[...,None]
def columns():
    P=DRESS.copy(); r=np.hypot(P[...,0],P[...,1]); th=np.arctan2(P[...,1],P[...,0]); z=P[...,2]
    k=np.clip((.98-z)/.9,0,1)
    body=torso_r(th,np.maximum(z,.93))
    out=np.maximum(r-body,0)
    free=1-nsmooth((r-.45)/.3)                                   # the pooled train keeps its shape
    ph=7*th+1.3*np.sin(2*th+.6)+.8*np.sin(3*th)+1.6*(1-k)
    col=(1-np.abs(np.sin(ph/2)))**1.5
    add=(out*.55*nsmooth(k*1.6)+.055*col*k**1.1+.018*k)*free*nsmooth(k*3)
    f=(r+add)/np.maximum(r,1e-6)
    P[...,0]*=f; P[...,1]*=f
    return P
DRESS=columns()
def train_folds():
    # What lies on the floor is laid by hand: the drop leaves it as a crumpled plate. From the knee down the cloth
    # swings out into soft folds that lean over one another, with a thin edge that lifts here and there.
    from scipy.ndimage import uniform_filter1d
    i0=int(.66*(NV-1)); P=DRESS.copy()
    Q=DRESS[i0,:NU-1]; r0=uniform_filter1d(np.hypot(Q[:,0],Q[:,1]),31,mode='wrap'); z0=uniform_filter1d(Q[:,2],31,mode='wrap')
    r0=np.append(r0,r0[0]); z0=np.append(z0,z0[0])
    th0=np.append(theta(),theta()[0])
    t=np.clip((V-V[i0,0])/(1-V[i0,0]),0,1); T=np.ones((NV,1))*th0[None,:]
    d=np.angle(np.exp(1j*(T+.70*math.pi)))
    ext=.07+.66*np.exp(-(d/.80)**2)+.018*np.sin(7*T+1)+.012*np.sin(13*T)
    ph=d*15+2.6*t+1.4*np.sin(3*d+.5)
    ridge=((1+np.sin(ph))/2)**2.2
    env=np.sin(math.pi*np.clip(t*.93,0,1))**.8
    big=nsmooth((ext-.12)/.25)                                        # the folds are deepest where there is most cloth
    r=r0[None,:]+ext*t**.85*(1+env*.05*np.sin(5*d+3*t))
    th=T+env*(.050+.025*big)*np.cos(ph)/np.maximum(r,.3)*.6
    z=.016+np.maximum(z0[None,:]-.016,0)*(1-nsmooth(t/.55))
    z=z+env*(.040+.085*big)*ridge*(.65+.35*np.sin(4*d+5*t+1))
    z=z+.034*nsmooth((t-.72)/.28)*np.clip(np.sin(9*d+2.1),0,1)
    r=r*(1+nsmooth((t-.7)/.3)*(.035*np.sin(11*d+.7)+.018*np.sin(23*d)))      # the edge leaves the floor in places
    A=np.stack([r*np.cos(th),r*np.sin(th),z],-1)
    w=nsmooth((V-V[i0,0])/.12)[...,None]
    return P*(1-w)+A*w
DRESS=train_folds()
DRESS=creases()
def fold_depth(P,view):
    from scipy.ndimage import uniform_filter
    Ps=np.stack([uniform_filter(P[...,k],size=(17,23),mode=('nearest','wrap')) for k in range(3)],-1)
    n=normals(P); n=np.where((((view-P)*n).sum(2)<0)[...,None],-n,n)
    from scipy.ndimage import gaussian_filter
    return np.clip(.62+gaussian_filter(((P-Ps)*n).sum(2),(2.5,2.5),mode=('nearest','wrap'))/.018,0,1)

def catmull(pts,t):
    n=len(pts)-1; x=np.clip(t,0,1)*n; i=np.minimum(x.astype(int),n-1); s=(x-i)[:,None]
    P=np.vstack([2*pts[0]-pts[1],pts,2*pts[-1]-pts[-2]])
    p0,p1,p2,p3=P[i],P[i+1],P[i+2],P[i+3]
    return .5*(2*p1+(p2-p0)*s+(2*p0-5*p1+4*p2-p3)*s*s+(3*p1-p0-3*p2+p3)*s**3)

# the ribbon's spine: five points from where the drop went in (top) to its head (bottom)
def Z(d): return ZW-d
SPINE=key([
 (22,[[0,0,1.449],[0,0,1.448],[0,0,1.447],[0,0,1.446],[0,0,1.444]]),
 (30,[[0,0,1.448],[.006,.002,1.428],[-.008,0,1.408],[.004,-.003,1.390],[0,0,1.375]]),
 (38,[[.004,0,1.447],[-.040,.012,1.390],[.036,-.008,1.335],[-.030,.012,1.280],[.006,0,1.232]]),
 (46,[[.010,0,1.446],[-.095,.035,1.335],[.085,-.030,1.245],[-.070,.030,1.150],[.020,-.010,1.085]]),
 (60,[[-.34,.05,1.40],[-.10,-.10,1.20],[.17,.06,1.22],[.02,.04,.90],[.26,-.08,.74]]),
 (72,[[-.62,.10,1.14],[-.24,-.16,1.42],[.10,.12,1.08],[.20,-.10,.74],[.62,-.05,.93]]),
 (84,[[-.52,.14,1.62],[-.30,-.22,1.28],[.24,-.10,1.20],[.18,.22,.76],[-.20,-.20,.50]]),
])
WIDTH=key([(22,.004),(30,.035),(38,.12),(46,.22),(60,.27),(72,.34),(84,.40)])
TWIST=key([(22,.2),(38,.8),(46,1.5),(60,1.15),(72,1.35),(84,1.7)])   # half turns along the ribbon
FOLD=key([(22,0),(30,.012),(40,.035),(50,.055),(62,.034),(74,.038),(86,.05)])
PHASE=key([(22,0.),(46,1.5),(72,2.6),(100,4.4)])

def ribbon(f,plain=False):
    spine=SPINE(f); tt=float(PHASE(f))
    vv=v
    C0=catmull(spine,vv); e=1e-3
    T=catmull(spine,np.clip(vv+e,0,1))-catmull(spine,np.clip(vv-e,0,1))
    T/=np.linalg.norm(T,axis=1)[:,None]+1e-12
    # a frame that turns slowly along the spine
    S=np.empty_like(T); s0=np.cross(T[0],[0,1.,0]); s0/=np.linalg.norm(s0)+1e-9
    # which way the width of the ribbon points. It turns over once as the top of the spine rises, and back as it falls,
    # each time over many frames. The camera asks for the plain choice, which it can follow without turning with it
    if plain:
        if s0[0]<0: s0=-s0
    else:
        a=math.pi*(step(f,58,72)-step(f,79,93))
        s0=s0*math.cos(a)+np.cross(T[0],s0)*math.sin(a)
    for i in range(len(T)):                                   # carried along the spine, so it never flips
        s0=s0-T[i]*(s0@T[i]); s0/=np.linalg.norm(s0)+1e-9; S[i]=s0
    N=np.cross(T,S)
    al=float(TWIST(f))*math.pi*(vv-.55)+.25+.35*math.sin(tt*.9)
    A=S*np.cos(al)[:,None]+N*np.sin(al)[:,None]; B=N*np.cos(al)[:,None]-S*np.sin(al)[:,None]
    wid=float(WIDTH(f))*(.28+.72*np.sin(math.pi*np.clip(vv*.86+.07,0,1))**.7)*(1-.45*nsmooth((vv-.80)/.2))
    wid=wid*(1-(1-nsmooth(vv/.22))*.85*(1-smooth((f-52)/14)))
    s=U-.5
    fold=float(FOLD(f))
    fz=(np.sin(2*math.pi*(1.6*U+.9*V)+tt*1.3+1.2*np.sin(3*V+tt*.5))*.75+np.sin(2*math.pi*(3.1*U-1.3*V)-tt+2.0)*.25*(1-nsmooth((f-56)/20)*.6))
    dyeness=1-nsmooth((f-44)/22)
    fz=fz+dyeness*.55*vnoise(U*2.2,V*4.0,tt*1.4,3)
    side=s*wid[:,None]+dyeness*fold*.5*vnoise(U*1.6,V*3.0,tt,5)
    fz=fz+nsmooth((f-52)/18)*.55*np.sin(2*math.pi*(3.3*U+.35*V)+1.4*np.sin(4*V+tt)+tt)
    body=nsmooth((f-54)/16)
    fine=np.sin(2*math.pi*(7.3*U+.5*V)+2.2*np.sin(5*V+2*U+tt*.4))*(.55+.45*np.sin(2*math.pi*(1.7*U-.8*V)+1.0))
    soft=np.sin(2*math.pi*(13*U-1.1*V)+1.8*np.sin(7*V+tt*.3))*np.clip(np.sin(3.1*V+4*U),0,1)
    gathers=np.sin(2*math.pi*(4.2*U+2.3*V)+3.2*vnoise(U*2,V*3,tt*.5,77))*np.clip(.3+1.4*vnoise(U*2.5,V*2,0,78),0,1)
    crumple=vnoise(U*5.5,V*4.5,tt*.6,79)*.55+vnoise(U*13+V*4,V*8,tt*.8,80)*.20
    fz=fz+body*(.55*fine*np.clip(.6+vnoise(U*3,V*2.5,0,76),0,1.3)+.22*soft+.75*gathers+.55*crumple)*.034/max(fold,.02)
    fine_off=body*(.020*(crest(2*math.pi*(5.5*U+.7*V)+2.6*vnoise(U*2,V*2.2,tt*.3,91))-.3)*np.clip(.65+vnoise(U*3,V*2,0,92),0,1.4)
                    +.009*(crest(2*math.pi*(12*U-.9*V)+2.0*vnoise(U*3,V*3,tt*.4,93))-.3)*np.clip(vnoise(U*2,V*3,0,94)*2,0,1)
                    +.0024*vnoise(U*23,V*1.6,0,71)+.0005*vnoise(U*47,V*3.5,0,72))
    off=fz*fold*(.25+.75*np.sin(math.pi*np.clip(V*.9+.05,0,1)))
    P=C0[:,None,:]+A[:,None,:]*side[...,None]+B[:,None,:]*(off+fine_off)[...,None]
    return P

def garment_mix(f):
    return nsmooth((f-80-5*V)/13)
def settling(f):
    return nsmooth((f-86-21*V**1.3)/12)
def loose(st):
    # the gown before it has settled: held a little out from the form and turned about it,
    # with the train still gathered in close, so that it runs out across the floor last of all
    r=np.hypot(DRESS[...,0],DRESS[...,1]); th=np.arctan2(DRESS[...,1],DRESS[...,0]); o=1-st
    near=np.minimum(r,.30); far=r-near
    th=th-o*1.5*(1-nsmooth((r-.3)/.4)*.6)
    r=near*(1+o*(.30+.45*V))+far*(1-.6*o)+o*(.04+.035*np.sin(5*th+9*V))
    z=DRESS[...,2]+(o*(.08+.20*V)+o*.04*np.sin(3*th+7*V))*(1-nsmooth(far/.18))+o*.025
    return np.stack([r*np.cos(th),r*np.sin(th),z],-1)

def cloth_points(f):
    w=garment_mix(f)
    if f>=119: return DRESS.copy(),w
    st=settling(f)
    R=ribbon(min(f,96))
    P=R*(1-w[...,None])+loose(st)*w[...,None]
    if f>76:                                                     # never through the form
        r=np.hypot(P[...,0],P[...,1]); th=np.arctan2(P[...,1],P[...,0]); z=P[...,2]
        body=np.where(z<1.56,torso_r(th,z)+.007,0)*nsmooth((z-.87)/.12)
        k=np.maximum(body,r)/np.maximum(r,1e-6); k=1+(k-1)*step(f,76,86)
        P[...,0]*=k; P[...,1]*=k
    return P,w

def cloth_look(f,w):
    # the change runs along the ribbon from its lower end to the top
    n=vnoise(U*2.5,V*3.0,1.0,9)
    m=(f-61)/19.+(V-.5)*1.7+.5+.05*n
    m=np.clip(m+step(f,72,80),0,1)
    ragged=np.clip(.5+.75*vnoise(U*2.6,V*3.2,float(PHASE(f))*1.2,21)+.25*vnoise(U*7,V*5,float(PHASE(f)),23),0,1)
    edge=nsmooth(np.minimum(U,1-U)/(.20*(1-m)+1e-3))
    ends=nsmooth((1-V)/.06)*.6+.4
    dens=(.03+.55*ragged**3)*edge*ends+1.8*np.exp(-((V-1)/.07)**2)*np.exp(-((U-.5)/.18)**2)
    dens=dens*(1+ .9*np.exp(-((f-30)/10.)**2))
    dens=dens*(1-(1-nsmooth(V/.20))*.7*(1-step(f,50,64)))
    return dens,np.clip(m,0,1)

# ---------------- the veils: thin curled sheets round the head of the drop, gone before the silk ----------------
NVS,NVU,NSTREAM=260,40,7
def veil_grid(f,k):
    s=np.linspace(0,1,NVS)[:,None]*np.ones((1,NVU)); q=np.ones((NVS,1))*np.linspace(-1,1,NVU)[None,:]
    spine=SPINE(f); age=f-22.; grow=1-math.exp(-max(0,age)/12.)
    r=np.random.RandomState(100+k)
    az=2*math.pi*(k+.35*r.rand())/NSTREAM+.012*f
    v0=r.uniform(.25,.92); R=r.uniform(.060,.115)*grow*(1+.55*smooth((f-40)/18)); turns=r.uniform(1.5,2.2); lift=r.uniform(-.3,1.0)
    t=float(PHASE(f))*1.4+k*1.7
    root=catmull(spine,np.array([v0]))[0]
    a=np.clip((s-.25)/.75,0,1)**1.7                              # the curled part
    lead=1-(1-np.clip(s/.65,0,1))**2
    ang=a*turns*math.pi
    rc=.55*R*(1-.78*a)
    out=R*1.25*lead+rc*np.sin(ang)
    up=-R*.55*lift*lead**2+rc*(1-np.cos(ang))*np.sign(lift+.15)
    azs=az+.55*np.sin(2.2*s+t*.5)+.25*np.sin(6*s-t)
    out=out+R*.10*np.sin(9*s+t)*s; up=up+R*.12*np.sin(7*s-t*.8+k)*s
    er=np.stack([np.cos(azs),np.sin(azs),np.zeros_like(azs)],-1); et=np.stack([-np.sin(azs),np.cos(azs),np.zeros_like(azs)],-1)
    P=root+er*out[...,None]+np.array([0,0,1.])*up[...,None]
    wid=R*.34*np.sin(math.pi*np.clip(s*.9+.05,0,1))**.8*(1-.6*a)
    tw=1.5*s+.6*np.sin(3*s+t*.7)
    across=et*np.cos(tw)[...,None]+np.array([0,0,1.])*np.sin(tw)[...,None]
    P=P+across*(q*wid)[...,None]+er*(R*.13*np.sin(2.6*q+5*s+t)*wid/(R*.34+1e-9))[...,None]
    P[...,2]=np.minimum(P[...,2],ZW-.002)
    fade=step(f,24,35)*(1-step(f,44+k%3*3,57+k%3*3))
    lines=np.clip(.5+.9*vnoise(q*4.2+.6*vnoise(q,s*3,t,61),s*1.2,t*.5,62+k),0,1)
    body=np.clip(.55+.7*vnoise(q*1.2,s*5,t,81+k),0,1)
    lines=lines*.75+.25*np.clip(.5+vnoise(q*9,s*5,t,95+k),0,1)
    dens=(.02+.80*lines**2*body**2)*(1-nsmooth((np.abs(q)-.55)/.45))*(1-nsmooth((s-.78)/.22))*nsmooth(s/.08)*fade
    dens+=.42*np.exp(-((np.abs(q)-.72)/.07)**2)*body*fade*(1-nsmooth((s-.8)/.2))*nsmooth(s/.15)
    return P,dens,fade
veils=[]
for k in range(NSTREAM):
    P,d,_=veil_grid(40,k); o=mesh(f'veil{k}',P.reshape(-1,3),grid_faces(NVS,NVU),VEIL); veils.append(o)

# ---------------- the drop, which stays: falling drop, head of the ribbon, glass bead on the hem ----------------
def bead_mat():
    g=G('bead'); g.set(Base_Color=(1,.55,.50,1),Roughness=.012,IOR=1.40,Transmission_Weight=1.0)
    va=g.n('VolumeAbsorption'); va.inputs['Color'].default_value=(*(DYE[2] if DYE else (.93,.035,.008)),1); g.l(g.value('DENS',140),va.inputs['Density']); g.l(va.outputs[0],g.out.inputs['Volume'])
    em=g.value('GLOWIN',.0); g.set(Emission_Color=(*(SILK if DYE else (.55,.012,.004)),1)); g.l(em,g.b.inputs['Emission Strength'])
    return g
BD=bead_mat()
def uv_sphere(nr=48,nc=64):
    th=np.linspace(1e-4,math.pi-1e-4,nr)[:,None]*np.ones((1,nc)); ph=np.linspace(0,2*math.pi,nc,endpoint=False)[None,:]*np.ones((nr,1))
    return np.stack([np.sin(th)*np.cos(ph),np.sin(th)*np.sin(ph),-np.cos(th)],-1),th
SPH,_=uv_sphere()
bead=mesh('bead',SPH.reshape(-1,3),flip(grid_faces(48,64,True)),BD.m)
def drop_shape(r,neck,stretch):
    P=SPH.copy(); z=P[...,2]
    up=np.clip(z,0,1)
    pinch=1-neck*.62*nsmooth(up/.95)
    P[...,0]*=pinch; P[...,1]*=pinch
    P[...,2]=np.where(z>0,z*(1+neck*.95*up**2),z*(1-.04*neck))*stretch
    return P*r
def bead_state(f):
    R0=.0105
    if f<15:
        k=f/15.; r=R0*(.93+.07*smooth(k)); neck=.25+.75*smooth(k)**1.4
        c=DROP+np.array([0,0,.0022-.0034*smooth(k)**2]); return c,drop_shape(r,neck,1.0),True
    if f<22:
        k=(f-15)/7.
        z=(DROP[2]-.0012)+(ZW+.004-(DROP[2]-.0012))*k**2
        wob=.12*math.sin(k*11)*(1-k)
        return np.array([0,0,z]),drop_shape(R0,max(0,.6-k*2.2),1.0+.10*k+wob),True
    head=ribbon_head(f)
    if f<30:
        k=(f-22)/8.; r=R0*(1-.45*smooth(k))
    else: r=R0*.55+(.027-R0*.55)*smooth((f-72)/30.)
    return head,drop_shape(r,0,1.0),True
def ribbon_head(f):
    P,w=cloth_points(f)
    if f<22.5: return np.array([0,0,ZW-.004])
    mid=(NU-1)//2
    t=float(w[HEMI,HEMJ])
    jf=mid+(HEMJ-mid)*step(f,84,110); j0=int(jf); j1=min(j0+1,NU-1); k=jf-j0
    tip=P[HEMI,j0]*(1-k)+P[HEMI,j1]*k
    th=math.atan2(tip[1],tip[0]); out=np.array([math.cos(th),math.sin(th),0])
    tip=tip+out*(.006+.028*step(f,108,118))*t+np.array([0,0,-.007])*(1-t)
    tip[2]=max(tip[2],.033*t)                                      # it rests on the floor, just past the hem
    return tip
def hem_place():
    p=DRESS[-1]; th=np.arctan2(p[:,1],p[:,0])                       # the point of the hem that lies nearest the camera
    j=int(np.argmin(np.where(p[:,0]>-.62,p[:,1]-.25*p[:,0],9)))
    return NV-1,j
HEMI,HEMJ=hem_place()

# the glass rod it hangs from
def lathe(name,prof,seg,mat,axis_origin=(0,0,0),tilt=None):
    V=[]
    for z,r in prof:
        V+=[(r*math.cos(2*math.pi*j/seg),r*math.sin(2*math.pi*j/seg),z) for j in range(seg)]
    F=grid_faces(len(prof),seg,True)
    F=[tuple(reversed(x)) for x in F]
    o=mesh(name,V,F,mat); o.location=axis_origin
    if tilt: o.rotation_euler=tilt
    return o
g=G('glass'); g.set(Base_Color=(.93,.97,.96,1),Roughness=.0,IOR=1.50,Transmission_Weight=1.0); GLASS=g.m
rr=.0042
rod=lathe('rod',[(0,.0001),(.0004,.0018),(.0014,.0031),(.0032,.0040),(.0065,rr),(.25,rr),(.251,.0001)],48,GLASS,
          (DROP[0],DROP[1],DROP[2]+.0163),(0,math.radians(24),0))
film=lathe('film',[(-.0016,.0001),(-.0012,.0017),(-.0002,.0029),(.0012,.0038),(.0030,.0044),(.0050,.00452),(.0075,.0042),(.0095,.0025),(.011,.0001)],64,BD.m,(DROP[0],DROP[1],DROP[2]+.0161),(0,math.radians(24),0))

# ---------------- water: one surface, ripples worked out by hand ----------------
def water_mat():
    g=G('water',False)
    gl=g.n('BsdfGlass'); gl.inputs['Roughness'].default_value=0; gl.inputs['IOR'].default_value=1.333; gl.inputs['Color'].default_value=(.985,.995,.995,1)
    lp=g.n('LightPath'); tr=g.n('BsdfTransparent')
    fade=g.value('WFADE',0.)
    k=g.math('MAXIMUM',lp.outputs['Is Shadow Ray'],lp.outputs['Is Diffuse Ray'])
    k=g.math('MAXIMUM',k,fade)
    g.l(g.mix(k,gl.outputs[0],tr.outputs[0]),g.out.inputs[0]); return g
WM=water_mat()
NR,NC=260,240
rad=4.0*(np.linspace(0,1,NR)**2.6); rad[0]=1e-5
ang=np.linspace(0,2*math.pi,NC,endpoint=False)
RR=rad[:,None]*np.ones((1,NC)); AA=np.ones((NR,1))*ang[None,:]
water=mesh('water',np.zeros((NR*NC,3)),grid_faces(NR,NC,True),WM.m)
def ripple(r,f):
    t=f-22.
    z=np.zeros_like(r)
    if f<24:
        # the last faint rings of an earlier drip, so the drop's mirror image breaks up as it would on water
        d=np.hypot(RR*np.cos(AA)-.012,RR*np.sin(AA)+.075)
        z=.000085*np.sin(2*math.pi*(d/.0085-f*.055))*np.exp(-(d/.11)**2)*(1-smooth((f-18)/6.))
    if t<=0: return z
    for (delay,amp,c,sig,lam,x) in ((0,.0042,.0095,.016,.017,0),(5,.0024,.0075,.012,.012,1.2),(10,.0013,.006,.010,.010,.5)):
        tt=t-delay
        if tt<=0: continue
        front=c*tt+.012
        z+=amp*np.exp(-((r-front)/sig)**2)*np.cos(2*math.pi*(r-front)/lam+x)*math.exp(-tt/26.)*min(1,tt/2)/(1+front*6)
    # the crater, then the small jet that comes back up
    z-=.014*np.exp(-(r/.013)**2)*math.exp(-((t-2.2)/1.8)**2)
    z+=.012*np.exp(-(r/.0055)**2)*math.exp(-((t-7)/2.2)**2)
    return z
def water_points(f):
    lift=smooth((f-66)/20.)**1.3*1.2
    z=ZW+ripple(RR,f)+lift
    return np.stack([RR*np.cos(AA),RR*np.sin(AA),z],-1),lift

# the crown: a thin wall with fingers, and the beads it throws
cg=G('crown'); cg.set(Base_Color=(1,1,1,1),Roughness=0,IOR=1.333,Transmission_Weight=1.0)
mx=cg.n('Mix',data_type='RGBA'); cg.l(cg.attr('tint'),mx.inputs[0]); mx.inputs[6].default_value=(.985,.99,.99,1); mx.inputs[7].default_value=(1,.22,.16,1); cg.l(mx.outputs[2],cg.b.inputs['Base Color'])
FING=[(.35,1.0,.20),(1.20,.55,.14),(2.05,.85,.17),(3.00,.42,.22),(3.75,1.15,.15),(4.60,.60,.19),(5.45,.78,.13)]
def crown_points(f):
    t=f-22.
    nr,nc=24,180
    s=np.linspace(0,1,nr)[:,None]*np.ones((1,nc)); ph=np.linspace(0,2*math.pi,nc,endpoint=False)[None,:]*np.ones((nr,1))
    rise=math.sin(math.pi*min(1,max(0,t/8.0)))**.8 if 0<t<8 else 0.
    R=.010+.0036*t
    fingers=.20+.07*np.sin(3*ph+1.)+.05*np.sin(11*ph)
    for a0,hh,ww in FING:
        dd=np.angle(np.exp(1j*(ph-a0))); fingers=fingers+hh*np.exp(-np.abs(dd/(ww*(1.15-.75*s)))**1.6)*nsmooth(s*1.2)
    h=.015*rise*fingers
    r=R+.55*h*s*s+.004*(1-s)**3*np.ones_like(h)
    th=.0013*(1-s*.55)+.0009*np.exp(-((s-.96)/.05)**2)
    zz=ZW-.0006+h*s
    def ring(rr_): return np.stack([rr_*np.cos(ph),rr_*np.sin(ph),zz],-1)
    outer=ring(r+th); inner=ring(r-th)
    P=np.concatenate([outer,inner[::-1]],0)
    return P,rise>0
crown=mesh('crown',crown_points(25)[0].reshape(-1,3),flip(grid_faces(48,180,True)),cg.m)
_s=np.linspace(0,1,24); setattr_(crown,'tint',np.repeat(np.r_[1-nsmooth(_s/.55),(1-nsmooth(_s/.55))[::-1]],180)*.8)
rng=np.random.RandomState(4)
SPR=[]
low,_=uv_sphere(14,20)
for i in range(9):
    a=FING[i%7][0]+rng.uniform(-.25,.25); vr=rng.uniform(.0035,.0062); vz=rng.uniform(.0058,.0100); r=rng.uniform(.0009,.0024)
    o=mesh(f'spr{i}',(low*r).reshape(-1,3),flip(grid_faces(14,20,True)),cg.m); SPR.append((o,a,vr,vz))
def spray(f):
    t=f-23.5
    for o,a,vr,vz in SPR:
        z=ZW+.008+vz*t-.00085*t*t
        on=t>0 and z>ZW; show(o,on)
        if on:
            r=.016+vr*t; o.location=(r*math.cos(a),r*math.sin(a),z); o.scale=(1,1,1+.5*abs(vz-.0017*t)/.01)
BUBM=G('bubble'); BUBM.set(Base_Color=(1,1,1,1),Roughness=0,IOR=1.33,Transmission_Weight=1.0)
BUB=[]
for i in range(46):
    p=np.array([rng.uniform(-.16,.16),rng.uniform(-.10,.14),rng.uniform(1.08,1.40)]); r=rng.uniform(.0006,.0022)*(1.6 if i%11==0 else 1)
    o=mesh(f'bub{i}',(low*r).reshape(-1,3),flip(grid_faces(14,20,True)),BUBM.m); BUB.append((o,p,rng.uniform(.0012,.0028)))
def bubbles(f):
    for i,(o,p,vz) in enumerate(BUB):
        z=p[2]+vz*(f-34); on=29<f<72-(i%9) and z<ZW-.006; show(o,on)
        if on: o.location=(p[0]+.003*math.sin(f*.3+i),p[1],z)

# ---------------- the stand ----------------
def fabric_mat(name,col,rough):
    g=G(name); g.set(Base_Color=(*col,1),Roughness=rough,Sheen_Weight=.35)
    return g
LINEN=fabric_mat('linen',(.63,.58,.50),.85)
tc=LINEN.n('TexCoord'); nz=LINEN.n('TexNoise'); LINEN.l(tc.outputs['Object'],nz.inputs['Vector']); nz.inputs['Scale'].default_value=320; bu=LINEN.n('Bump'); LINEN.l(nz.outputs[0],bu.inputs['Height']); bu.inputs['Distance'].default_value=.0015; bu.inputs['Strength'].default_value=.6; LINEN.l(bu.outputs[0],LINEN.b.inputs['Normal'])
STEEL=fabric_mat('steel',(.55,.53,.50),.28); STEEL.set(Metallic=1.0,Sheen_Weight=0)
fv,ff=build_form(128); form=mesh('form',fv,ff,LINEN.m)
form.data.set_sharp_from_angle(angle=math.radians(40))
pole=lathe('pole',[(.0,.0001),(.001,.15),(.016,.15),(.024,.02),(.03,.012),(.845,.012),(.85,.0001)],64,STEEL.m)
neck=lathe('neck',[(1.580,.0001),(1.582,.030),(1.596,.030),(1.600,.014),(1.622,.020),(1.634,.012),(1.636,.0001)],64,STEEL.m)
STAND=[form,pole,neck]; STANDZ=[0,0,0]
for o in (pole,neck): o.data.set_sharp_from_angle(angle=math.radians(35))

# ---------------- the room: a pale sweep, one window of sun, soft sky ----------------
g=G('sweep'); g.set(Roughness=.92,Specular_IOR_Level=.15); SWEEP=g.m
geo=g.n('NewGeometry'); sp=g.n('SeparateXYZ'); g.l(geo.outputs['Position'],sp.inputs[0])
right=g.math('MULTIPLY',g.math('SUBTRACT',sp.outputs['X'],-.9),1/2.6,clamp=True)
dk=g.math('MULTIPLY',g.math('MULTIPLY',right,right),g.math('MULTIPLY_ADD',right,-2,3))
mx=g.n('Mix',data_type='RGBA'); g.l(g.math('MULTIPLY',dk,g.value('DARK',0.)),mx.inputs[0]); mx.inputs[6].default_value=(.80,.785,.76,1); mx.inputs[7].default_value=(.60,.575,.55,1)
sheet=g.math('ADD',sp.outputs['Y'],sp.outputs['Z'])                                   # distance along the floor and up the wall
across=g.math('SUBTRACT',sp.outputs['X'],g.math('MULTIPLY',sheet,.42))                # every upright bar leans the same way
soft=g.math('MULTIPLY_ADD',g.math('MULTIPLY',g.math('ADD',sheet,2),1/9,clamp=True),.07,.012)
def inside(t,a,b): return g.math('MULTIPLY',g.math('DIVIDE',g.math('SUBTRACT',t,a),soft,clamp=True),g.math('DIVIDE',g.math('SUBTRACT',b,t),soft,clamp=True))
win=g.math('MULTIPLY',inside(across,-3.35,-.72),inside(sheet,-.55,6.6))
def bar(t,c,w): return g.math('DIVIDE',g.math('SUBTRACT',g.math('ADD',w,soft),g.math('ABSOLUTE',g.math('SUBTRACT',t,c))),soft,clamp=True)
bars=g.math('MAXIMUM',bar(across,-2.03,.05),g.math('MAXIMUM',bar(sheet,1.55,.06),bar(sheet,3.9,.07)))
lit_=g.math('MULTIPLY',win,g.math('SUBTRACT',1,bars))
shade=g.math('SUBTRACT',1,g.math('MULTIPLY',g.math('MULTIPLY',g.math('SUBTRACT',1,lit_),.13),g.value('PANE',0.)))
tint=g.n('CombineColor')
for i,c_ in enumerate((1.0,.995,.99)): g.l(g.math('MULTIPLY',shade,c_),tint.inputs[i])
mu=g.n('Mix',data_type='RGBA',blend_type='MULTIPLY'); mu.inputs[0].default_value=1; g.l(mx.outputs[2],mu.inputs[6]); g.l(tint.outputs[0],mu.inputs[7]); g.l(mu.outputs[2],g.b.inputs['Base Color'])
SW=g
prof=[(-300.,0.),(13.,0.)]+[(13.+6.*math.sin(a),6.*(1-math.cos(a))) for a in np.linspace(0,math.pi/2,24)[1:]]+[(19.,30.)]
V_=[]
for y,z in prof: V_+=[(-300,y,z),(300,y,z)]
sweep=mesh('sweep',V_,[(2*i,2*i+1,2*i+3,2*i+2) for i in range(len(prof)-1)],SWEEP)
wd=bpy.data.worlds.new('w'); sc.world=wd; wd.use_nodes=True; t=wd.node_tree; t.nodes.clear()
o=t.nodes.new('ShaderNodeOutputWorld'); bg=t.nodes.new('ShaderNodeBackground'); t.links.new(bg.outputs[0],o.inputs[0])
tc=t.nodes.new('ShaderNodeTexCoord'); sep=t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(tc.outputs['Generated'],sep.inputs[0])
mr=t.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value=-.6; mr.inputs[2].default_value=.8; t.links.new(sep.outputs['Z'],mr.inputs[0])
rp=t.nodes.new('ShaderNodeValToRGB'); t.links.new(mr.outputs[0],rp.inputs[0])
e=rp.color_ramp.elements; e[0].position=0; e[0].color=(.50,.48,.455,1); e[1].position=1; e[1].color=(.90,.91,.92,1)
for p,c in ((.34,(.66,.645,.625,1)),(.52,(.86,.85,.83,1)),(.66,(.70,.70,.695,1))):
    x=e.new(p); x.color=c
t.links.new(rp.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=.55

def area(name,loc,target,sx,sy,power,col):
    l=bpy.data.lights.new(name,'AREA'); l.shape='RECTANGLE'; l.size=sx; l.size_y=sy; l.energy=power; l.color=col
    o=link(name,l); o.location=loc; o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=False; o.visible_transmission=False; return o
sun=bpy.data.lights.new('sun','SUN'); sun.energy=3.2; sun.angle=math.radians(13); sun.color=(1,.95,.88)
so=link('sun',sun)
def aim(o,d): o.rotation_euler=Vector(d).to_track_quat('Z','Y').to_euler()
aim(so,(-.90,-.28,.34))
area('sheen',(-1.3,-1.6,2.3),(0,0,.8),1.3,.7,42,(1,.96,.92))
area('rimR',(1.5,1.0,1.7),(0,0,1.0),.35,1.8,26,(.95,.97,1))
area('strip',(-1.7,-.9,1.3),(0,0,.9),.12,2.0,13,(1,.97,.93))
g=G('flag',False); em=g.n('Emission'); em.inputs[0].default_value=(.05,.045,.045,1); g.l(em.outputs[0],g.out.inputs[0])
flag=mesh('flag',[(1.25,-1.6,0),(1.9,-.1,0),(1.9,-.1,2.1),(1.25,-1.6,2.1)],[(0,1,2,3)],g.m,False)
flag.visible_camera=False; flag.visible_shadow=False; flag.visible_transmission=False
# the window itself: seen only in reflections and through glass
def window():
    g=G('pane',False); em=g.n('Emission'); em.inputs[0].default_value=(1,.985,.96,1); em.inputs[1].default_value=16.; g.l(em.outputs[0],g.out.inputs[0])
    obs=[]
    c=Vector((-.62,-.55,1.81)); look=(Vector((0,0,1.475))-c).normalized(); right=look.cross(Vector((0,0,1))).normalized(); up=right.cross(look)
    for i in range(2):
        for j in range(3):
            w,h=.20,.165; ox=(i-.5)*.225; oy=(j-1)*.19
            q=[c+right*(ox+a*w/2)+up*(oy+b*h/2) for a,b in ((-1,-1),(1,-1),(1,1),(-1,1))]
            o=mesh(f'pane{i}{j}',q,[(0,1,2,3)],g.m,False)
            o.visible_camera=False; o.visible_diffuse=False; o.visible_shadow=False; obs.append(o)
    return obs
PANES=window()
def card():
    g=G('card',False)
    tc=g.n('TexCoord'); sep=g.n('SeparateXYZ'); g.l(tc.outputs['Object'],sep.inputs[0]); x=sep.outputs['X']; z=sep.outputs['Z']
    def band(v,c,half,soft): return g.math('SUBTRACT',1,g.math('DIVIDE',g.math('SUBTRACT',g.math('ABSOLUTE',g.math('SUBTRACT',v,c)),half),soft),clamp=True)
    xs=g.math('SUBTRACT',x,g.math('MULTIPLY',g.math('SUBTRACT',z,1.45),.55))            # the window falls at a slant
    win=g.math('MULTIPLY',band(xs,-.25,.17,.07),band(z,1.63,.15,.07))
    bars=g.math('MAXIMUM',band(xs,-.25,.008,.035),band(z,1.63,.008,.03))
    win=g.math('MULTIPLY',win,g.math('SUBTRACT',1,g.math('MULTIPLY',bars,.8)))
    side=g.math('MULTIPLY',band(xs,.34,.07,.13),.45)
    val=g.math('ADD',g.math('ADD',.66,g.math('MULTIPLY',win,.36)),g.math('MULTIPLY',side,.24))
    val=g.math('SUBTRACT',val,g.math('MULTIPLY',g.math('SUBTRACT',x,.05),.14))
    col=g.n('CombineColor')
    for i,k in enumerate((1.0,.975,.935)): g.l(g.math('MULTIPLY',val,k),col.inputs[i])
    em=g.n('Emission'); g.l(col.outputs[0],em.inputs[0]); tr=g.n('BsdfTransparent')
    g.l(g.mix(g.value('CFADE',0.),em.outputs[0],tr.outputs[0]),g.out.inputs[0])
    o=mesh('card',[(-2.5,1.1,1.453),(2.5,1.1,1.453),(2.5,1.1,2.6),(-2.5,1.1,2.6)],[(0,1,2,3)],g.m,False)
    o.visible_diffuse=False; o.visible_shadow=False; o.visible_transmission=False; return o,g
CARD,CG=card()

# ---------------- camera: frame, what it looks at, from where, lens, f-stop ----------------
CAM=[(0, (-.003,0,1.4715), (-.02,-.33,.048), 105, 9.0),
     (13,(-.002,0,1.4660), (-.015,-.36,.060), 103, 9.0),
     (19,(0,0,1.466),      (-.008,-.45,.095),  85, 8.0),
     (25,(0,0,1.458),      (.000,-.43,.115),   76, 7.0),
     (30,(0,0,1.405),      (.004,-.47,-.050),  64, 6.3),
     (38,(0,0,1.355),      (.010,-.70,-.085),  62, 6.0),
     (46,(0,0,1.270),      (.012,-1.15,-.050), 60, 5.6),
     (60,(0,0,1.085),      (.020,-2.45,.020),  58, 4.0),
     (74,(0,0,1.090),      (.000,-3.05,.070),  56, 4.0),
     (88,(0,0,1.000),      (-.02,-4.30,.320),  58, 4.0),
     (96,(0,0,.820),      (-.02,-6.20,.800),  60, 4.2),
     (104,(0,0,.740),      (-.02,-6.60,.980),  62, 4.5),
     (119,(0,0,.690),      (-.02,-7.10,1.20),  64, 5.0)]
ck=[k[0] for k in CAM]
TGT=key([(k[0],k[1]) for k in CAM]); DIR=key([(k[0],np.array(k[2])/np.linalg.norm(k[2])) for k in CAM])
DIST=key([(k[0],math.log(np.linalg.norm(k[2]))) for k in CAM]); LENS=key([(k[0],k[3]) for k in CAM]); FST=key([(k[0],math.log(k[4])) for k in CAM])
cam=bpy.data.cameras.new('c'); co=link('cam',cam); sc.camera=co; cam.sensor_width=36; cam.dof.use_dof=True; cam.clip_start=.01; cam.clip_end=200
SHIFT=key([(0,0),(50,0),(75,-.02),(100,-.13),(119,-.155)])
# tall pictures: the same path, framed again (distance, lens, height of the look point)
TDIST=key([(0,1.0),(46,1.0),(60,1.10),(83,.84),(90,.95),(96,.90),(108,.84),(119,.82)])
TX=key([(0,0),(83,0),(90,-.18),(96,-.34),(119,-.34)])
# the tall picture sees further down: it starts framed low enough that the drop's mirror image comes in later
# (by film frame, so that it moves evenly although film time does not)
def TSHIFT(s): o=float(np.interp(s,[0,10,24],[0,5,19])); return .235*(1-min(1,o/18.)**1.15)
TRISE=key([(0,0),(60,0),(86,0),(96,-.14),(119,-.19)])

lit=bpy.data.collections.new('lit'); sc.collection.children.link(lit)
for o in list(sc.collection.objects):
    if o.type in ('MESH','CURVE') and o!=water: lit.objects.link(o)
for o in sc.collection.objects:
    if o.type=='LIGHT' and o.data.type=='AREA': o.light_linking.receiver_collection=lit

def setup(f):
    tgt=Vector(TGT(f)); d=Vector(DIR(f)).normalized(); dist=math.exp(float(DIST(f))); lens=float(LENS(f))
    if TALL:
        dist*=float(TDIST(f)); tgt.z+=float(TRISE(f)); tgt.x+=float(TX(f)); cam.sensor_fit='VERTICAL'; cam.sensor_height=36; cam.lens=lens*.92
        cam.shift_x=0; cam.shift_y=float(TSHIFT(f))
    else:
        cam.sensor_fit='HORIZONTAL'; cam.lens=lens; cam.shift_x=float(SHIFT(f))
    close=step(f,45,53)*(1-step(f,68,92)); quat=None
    if close>0:
        Rb=ribbon(f,True); i=int(.52*(NV-1)); j=NU//2
        p=Vector(Rb[i,j]); tv=(Vector(Rb[i+6,j])-Vector(Rb[i-6,j])).normalized(); tu=(Vector(Rb[i,j+12])-Vector(Rb[i,j-12])).normalized()
        nn=tv.cross(tu).normalized()
        side=d
        if f<50:                                                  # keep to the side the camera ends up on
            R5=ribbon(50.,True); n5=(Vector(R5[i+6,j])-Vector(R5[i-6,j])).cross(Vector(R5[i,j+12])-Vector(R5[i,j-12])).normalized()
            side=n5 if n5.dot(Vector(DIR(50.)).normalized())>=0 else -n5
        if nn.dot(side)<0: nn=-nn
        d=d.slerp((nn*.8+d*.6).normalized(),close) if hasattr(d,'slerp') else d.lerp((nn*.8+d*.6).normalized(),close).normalized()
        tgt=tgt.lerp(p,close); dist=math.exp(math.log(dist)*(1-close)+math.log(.74)*close); lens+=28*close
    co.location=tgt+d*dist; q=(-d).to_track_quat('-Z','Y')
    if close>0:                                                  # roll so that the lower end of the ribbon is on the left
        right=q@Vector((1,0,0)); up=q@Vector((0,1,0))
        roll=math.atan2(-tv.dot(up),-tv.dot(right))
        turn=step(f,45,53)*(1-step(f,64,81))          # level again before the stand comes into view
        q=q@Matrix.Rotation(roll*turn,3,'Z').to_quaternion()
    co.rotation_euler=q.to_euler()
    cam.dof.focus_distance=dist-(.006 if f<20 else 0); cam.dof.aperture_fstop=math.exp(float(FST(f)))
    # cloth
    on=f>=23; show(cloth,on); hems(cloth_points(f)[0] if f>=78 else None,f>=78)
    if on:
        P,w=cloth_points(f); setco(cloth,P); dens,m=cloth_look(f,w); setattr_(cloth,'dens',dens*(.15+.85*step(f,23,33))); setattr_(cloth,'mix',m)
        CL.t.nodes['WEAVE'].outputs[0].default_value=.5*min(1,(.8/max(.1,(co.location-Vector((0,0,1.0))).length))**2) if f>60 else .4
        setattr_(cloth,'fold',fold_depth(P,np.array(co.location))); thick.show_render=f>=78
    for k,ov in enumerate(veils):
        P,dens,fade=veil_grid(max(f,23),k); fade=fade if f>22 else 0; show(ov,fade>0.001)
        if fade>0.001: setco(ov,P); setattr_(ov,'dens',dens)
    # the drop
    c,P,von=bead_state(f); setco(bead,P); bead.location=tuple(c); show(bead,von)
    k=step(f,22,34); BD.t.nodes['GLOWIN'].outputs[0].default_value=.06*(1-k)+.05*k
    BD.t.nodes['DENS'].outputs[0].default_value=140*(1-.45*k)
    show(rod,f<40); show(film,f<40)
    for p in PANES: show(p,f<52)
    cf=step(f,27,34); show(CARD,cf<1); CG.t.nodes['CFADE'].outputs[0].default_value=cf
    # water
    P,lift=water_points(f); setco(water,P); wf=step(f,64,74); WM.t.nodes['WFADE'].outputs[0].default_value=wf; show(water,wf<.999)
    cp,con=crown_points(f); show(crown,con)
    if con: setco(crown,cp)
    spray(f); bubbles(f)
    up=step(f,76,92)
    for o,z0 in zip(STAND,STANDZ): show(o,up>0); o.location.z=z0-1.75*(1-up)
    show(sweep,True); show(flag,f>=50)
    k=step(f,78,104); SW.t.nodes['DARK'].outputs[0].default_value=k; SW.t.nodes['PANE'].outputs[0].default_value=k

def note_bead(path,f):
    # where the bead is in the picture, for the glint added in grade.py
    bpy.context.view_layer.update()
    q=world_to_camera_view(sc,co,bead.location); r=world_to_camera_view(sc,co,bead.location+co.matrix_world.to_3x3()@Vector((.027,0,0)))
    json.dump({'x':q.x,'y':1-q.y,'r':abs(r.x-q.x),'glint':step(f,103,117)},open(path,'w'))

def scene_time(f): return float(np.interp(f,[0,5,19,24,30,119],[0,10,24,27,30,119]))
CROSS=(25,29)
def eye_height(z):
    # keep looking at the same point, with the eye just over or just under the water
    tgt=co.location+(co.matrix_world.to_3x3()@Vector((0,0,-1)))*cam.dof.focus_distance
    bpy.context.view_layer.update()
    tgt=co.location+(co.rotation_euler.to_matrix()@Vector((0,0,-1)))*cam.dof.focus_distance
    pos=Vector((co.location.x,co.location.y,z)); d=tgt-pos
    co.location=pos; co.rotation_euler=d.to_track_quat('-Z','Y').to_euler(); cam.dof.focus_distance=d.length
def by_hand():
    a=[float(x) for x in arg('cam','').split(',')]
    tgt=Vector(a[:3]); off=Vector(a[3:6]); co.location=tgt+off; co.rotation_euler=(-off).to_track_quat('-Z','Y').to_euler()
    cam.lens=a[6]; cam.shift_x=0; cam.dof.focus_distance=off.length; cam.dof.aperture_fstop=a[7]
def frames():
    s=arg('frames','0')
    if s=='all': return range(120)
    if ':' in s: a,b,c=map(int,s.split(':')); return range(a,b,c)
    return [float(x) if '.' in x else int(x) for x in s.split(',')]
os.makedirs(OUT,exist_ok=True)
for f in frames():
    fp=os.path.abspath(f'{OUT}/f{f:03d}.png')
    if '--skip' in argv and os.path.exists(fp) and os.path.exists(fp[:-4]+'.json') and (not CROSS[0]<=f<=CROSS[1] or os.path.exists(fp[:-4]+'_under.png')): continue
    t0=time.time(); t=scene_time(f); setup(t)
    if arg('cam',''): by_hand()
    cross=CROSS[0]<=f<=CROSS[1] and not arg('cam','')
    if cross: eye_height(ZW+.050)
    sc.render.filepath=fp; bpy.ops.render.render(write_still=True)
    if cross:                                                     # the same moment from under the surface; grade.py joins the two
        setup(t); eye_height(ZW-.045); sc.render.filepath=fp[:-4]+'_under.png'; bpy.ops.render.render(write_still=True)
    note_bead(fp[:-4]+'.json',t)
    print('frame',f,round(time.time()-t0,1),'s',flush=True)
