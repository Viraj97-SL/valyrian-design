# Ink and silk. One drop of vermilion dye becomes a dress, in one shot. Every shape is made in code.
# Needs: pip install bpy==5.3.1 numpy scipy pillow. Run from this folder.
#   python cloth.py                                     once: drops the cloth onto the form (about 9 minutes)
#   python scene.py --frames all --out raw/d --w 1280 --h 720
#   python scene.py --frames all --out raw/m --w 576 --h 1024
#   python grade.py raw/d frames/d
# Units are metres (the drop is drawn large). z is up. The camera looks along +y. f is the film frame, 0 to 119.
import bpy, math, sys, os, time, json
import numpy as np
from mathutils import Vector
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
    dens=g.attr('dens'); m=g.attr('mix')
    lw=g.n('LayerWeight'); lw.inputs['Blend'].default_value=.5
    face=lw.outputs['Facing']
    d=g.math('MULTIPLY',dens,g.math('MULTIPLY_ADD',g.math('POWER',face,2.2),3.2,1.0))     # thicker where the sheet is seen edge on
    col=g.n('CombineColor')
    for i,a in enumerate(ABSORB): g.l(g.math('EXPONENT',g.math('MULTIPLY',d,-a)),col.inputs[i])
    tr=g.n('BsdfTransparent'); g.l(col.outputs[0],tr.inputs[0])
    b=g.n('BsdfPrincipled'); g.b=b
    g.set(Base_Color=(*SILK,1),Roughness=.30,Anisotropic=.80,Sheen_Weight=.18,Sheen_Roughness=.35,Sheen_Tint=(1,.16,.09,1),Specular_IOR_Level=.55,Specular_Tint=(1,.42,.30,1))
    tan=g.n('Tangent',direction_type='UV_MAP',uv_map='uv'); g.l(tan.outputs[0],b.inputs['Tangent'])
    uv=g.n('UVMap',uv_map='uv'); sep=g.n('SeparateXYZ'); g.l(uv.outputs[0],sep.inputs[0])
    weave=g.math('MULTIPLY',g.math('SINE',g.math('MULTIPLY',sep.outputs[0],2*math.pi*520)),g.math('SINE',g.math('MULTIPLY',sep.outputs[1],2*math.pi*430)))
    slub=g.n('TexNoise'); mp=g.n('Mapping'); g.l(uv.outputs[0],mp.inputs[0]); mp.inputs['Scale'].default_value=(260,14,1); g.l(mp.outputs[0],slub.inputs['Vector']); slub.inputs['Scale'].default_value=1
    hgt=g.math('MULTIPLY_ADD',weave,.25,slub.outputs[0])
    bu=g.n('Bump'); g.l(hgt,bu.inputs['Height']); bu.inputs['Distance'].default_value=.0022
    g.l(g.value('WEAVE',.2),bu.inputs['Strength']); g.l(bu.outputs[0],b.inputs['Normal'])
    if DYE: g.set(Sheen_Tint=(*DYE[1],1),Specular_Tint=(*DYE[1],1))
    g.l(g.mix(m,tr.outputs[0],b.outputs[0]),g.out.inputs[0])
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
for it in range(40):                                      # press the last rows flat: a clean hem, not torn tips
    k=10; R_=DRESS[-k:]; DRESS[-k:]=R_*.5+.25*(np.roll(R_,1,1)+np.roll(R_,-1,1))
cloth=mesh('cloth',np.zeros((NU*NV,3)),grid_faces(NV,NU),CL.m)
uvl=cloth.data.uv_layers.new(name='uv')
lv=np.empty(len(cloth.data.loops),np.int32); cloth.data.loops.foreach_get('vertex_index',lv)
uvl.data.foreach_set('uv',np.stack([U.ravel()[lv],V.ravel()[lv]],1).astype(np.float32).ravel())

def vnoise(x,y,t,seed=0):
    r=np.random.RandomState(seed)
    s=0
    for o in range(4):
        a=r.uniform(0,6.28,3); k=(1.7**o)*3.1
        s=s+np.sin(x*k*math.cos(a[0])+y*k*math.sin(a[0])+a[1]+t*(1+.4*o)+1.6*np.sin(y*k*.7+a[2]+t*.6))/(1.6**o)
    return s/2.1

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

def ribbon(f):
    spine=SPINE(f); tt=float(PHASE(f))
    vv=v
    C0=catmull(spine,vv); e=1e-3
    T=catmull(spine,np.clip(vv+e,0,1))-catmull(spine,np.clip(vv-e,0,1))
    T/=np.linalg.norm(T,axis=1)[:,None]+1e-12
    # a frame that turns slowly along the spine
    S=np.empty_like(T); s0=np.cross(T[0],[0,1.,0]); s0/=np.linalg.norm(s0)+1e-9
    if s0[0]<0: s0=-s0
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
    off=fz*fold*(.25+.75*np.sin(math.pi*np.clip(V*.9+.05,0,1)))
    P=C0[:,None,:]+A[:,None,:]*side[...,None]+B[:,None,:]*off[...,None]
    return P

def garment_mix(f):
    return nsmooth((f-81-9*V-2*np.abs(np.sin(math.pi*U*2)))/22)

def cloth_points(f):
    w=garment_mix(f)
    if f>=116: return DRESS.copy(),w
    R=ribbon(min(f,100))
    P=R*(1-w[...,None])+DRESS*w[...,None]
    # one turn about the stand as it gathers; the top arrives first, the train last
    ph=2*math.pi*w
    c,s=np.cos(ph),np.sin(ph)
    x,y=P[...,0].copy(),P[...,1].copy()
    P[...,0]=c*x-s*y; P[...,1]=s*x+c*y
    return P,w

def cloth_look(f,w):
    # where the dye has become silk: it starts along the folds near the top and runs down to the head
    n=vnoise(U*1.5,V*2.5,1.0,9)
    m=nsmooth((f-47-13*V-4*n-3*np.abs(U-.5))/17)
    ragged=np.clip(.5+.75*vnoise(U*2.6,V*3.2,float(PHASE(f))*1.2,21)+.25*vnoise(U*7,V*5,float(PHASE(f)),23),0,1)
    edge=nsmooth(np.minimum(U,1-U)/(.20*(1-m)+1e-3))
    ends=nsmooth((1-V)/.06)*.6+.4
    dens=(.05+.62*ragged**2)*edge*ends*(1+.5*(1-V)*0)+.8*np.exp(-((V-1)/.05)**2)*np.exp(-((U-.5)/.18)**2)
    dens=dens*(1+ .9*np.exp(-((f-30)/10.)**2))
    dens=dens*(1-(1-nsmooth(V/.20))*.7*(1-step(f,50,64)))
    return dens,np.clip(m,0,1)

# ---------------- the veils: thin curled sheets round the head of the drop, gone before the silk ----------------
def veil_grid(f,k):
    nr,nc=90,160
    s=np.linspace(0,1,nr)[:,None]*np.ones((1,nc)); ph=np.linspace(0,2*math.pi,nc,endpoint=False)[None,:]*np.ones((nr,1))
    spine=SPINE(f); age=f-22.
    grow=1-math.exp(-max(0,age)/11.)
    R=[.064,.046,.022][k]*grow*(1+.5*smooth((f-42)/16))
    head=catmull(spine,np.array([[.96,.70,.44][k]]))[0]
    t=float(PHASE(f))*1.6+k*2.1
    lob=1+.30*np.sin((3+k)*ph+1.3*np.sin(2*ph+t)+t*.5)*nsmooth(s/.5)+.13*np.sin((8+k)*ph-t+4*s)*s
    # a mushroom: out from the crown, over, and rolled back in under the rim
    a=s*(1.55*math.pi)
    rad=R*(np.sin(np.minimum(a,math.pi*.62))*1.0 - .55*np.maximum(0,np.sin(a-math.pi*.62))*(a>math.pi*.62))*lob
    rad=np.where(a>math.pi*.62, R*(.93+.22*np.sin((a-math.pi*.62)*1.35))*lob, rad)
    zz=R*(.95*(1-np.cos(np.minimum(a,math.pi*.62)))-.0)
    zz=zz+np.where(a>math.pi*.62, R*.55*(1-np.cos((a-math.pi*.62)*1.3)),0)
    zz=zz+R*.22*np.sin((2+k)*ph+t)*s+R*.10*vnoise(ph*1.3,s*3,t,31+k)*s
    P=np.stack([head[0]+rad*np.cos(ph+k),head[1]+rad*np.sin(ph+k),np.minimum(head[2]+zz-(.008 if k==0 else 0),ZW-.002)],-1)
    fade=step(f,22,25)*(1-step(f,[40,38,34][k],[52,48,42][k]))
    ragged=np.clip(.5+.8*vnoise(ph*1.0,s*4.5,t,41+k),0,1)
    fine=np.clip(.5+.9*vnoise(ph*4.0+1.5*vnoise(ph,s*2,t,61),s*2.2,t,62),0,1)
    dens=(.012+.50*ragged**2*fine**2)*(1-nsmooth((s-.55-.25*ragged)/.3))*fade
    dens+=.28*np.exp(-((s-.62)/.05)**2)*fade*np.clip(.3+vnoise(ph*2,s,t,51),0,1)*ragged
    return P,dens,fade
veils=[]
for k in range(3):
    P,d,_=veil_grid(40,k); o=mesh(f'veil{k}',P.reshape(-1,3),grid_faces(90,160,True),VEIL); veils.append(o)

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
    t=float(w[HEMI,HEMJ])
    tip=P[NV-1,(NU-1)//2]*(1-t)+P[HEMI,HEMJ]*t
    th=math.atan2(tip[1],tip[0]); out=np.array([math.cos(th),math.sin(th),.15])
    return tip+out*.022*t+np.array([0,0,-.007])*(1-t)
def hem_place():
    i=int(.962*(NV-1))                                              # just above the hem, on a fold that faces the camera
    th=np.arctan2(DRESS[i,:,1],DRESS[i,:,0]); r=np.hypot(DRESS[i,:,0],DRESS[i,:,1])
    near=np.abs(np.angle(np.exp(1j*(th+math.pi*.62))))<.30
    return i,int(np.argmax(np.where(near,r,0)))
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
cg=G('crown'); cg.set(Base_Color=(1,.72,.68,1),Roughness=0,IOR=1.333,Transmission_Weight=1.0)
def crown_points(f):
    t=f-22.
    nr,nc=24,180
    s=np.linspace(0,1,nr)[:,None]*np.ones((1,nc)); ph=np.linspace(0,2*math.pi,nc,endpoint=False)[None,:]*np.ones((nr,1))
    rise=math.sin(math.pi*min(1,max(0,t/8.0)))**.8 if 0<t<8 else 0.
    R=.010+.0036*t
    fingers=.45+.55*np.abs(np.sin(7*ph+.6*np.sin(3*ph)))**3+.18*np.sin(3*ph+1.)
    h=.017*rise*fingers
    r=R+.55*h*s*s+.004*(1-s)**3*np.ones_like(h)
    th=.0013*(1-s*.55)+.0009*np.exp(-((s-.96)/.05)**2)
    zz=ZW-.0006+h*s
    def ring(rr_): return np.stack([rr_*np.cos(ph),rr_*np.sin(ph),zz],-1)
    outer=ring(r+th); inner=ring(r-th)
    P=np.concatenate([outer,inner[::-1]],0)
    return P,rise>0
crown=mesh('crown',crown_points(25)[0].reshape(-1,3),flip(grid_faces(48,180,True)),cg.m)
rng=np.random.RandomState(4)
SPR=[]
low,_=uv_sphere(14,20)
for i in range(16):
    a=2*math.pi*(i+rng.uniform(-.3,.3))/16; vr=rng.uniform(.0035,.0062); vz=rng.uniform(.0058,.0100); r=rng.uniform(.0009,.0024)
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
g=G('sweep'); g.set(Base_Color=(.80,.785,.76,1),Roughness=.92,Specular_IOR_Level=.15); SWEEP=g.m
prof=[(-30.,0.),(5.0,0.)]+[(5.0+2.5*math.sin(a),2.5*(1-math.cos(a))) for a in np.linspace(0,math.pi/2,24)[1:]]+[(7.5,16.)]
V_=[]
for y,z in prof: V_+=[(-20,y,z),(20,y,z)]
sweep=mesh('sweep',V_,[(2*i,2*i+1,2*i+3,2*i+2) for i in range(len(prof)-1)],SWEEP)
wd=bpy.data.worlds.new('w'); sc.world=wd; wd.use_nodes=True; t=wd.node_tree; t.nodes.clear()
o=t.nodes.new('ShaderNodeOutputWorld'); bg=t.nodes.new('ShaderNodeBackground'); t.links.new(bg.outputs[0],o.inputs[0])
tc=t.nodes.new('ShaderNodeTexCoord'); sep=t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(tc.outputs['Generated'],sep.inputs[0])
mr=t.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value=-.6; mr.inputs[2].default_value=.8; t.links.new(sep.outputs['Z'],mr.inputs[0])
rp=t.nodes.new('ShaderNodeValToRGB'); t.links.new(mr.outputs[0],rp.inputs[0])
e=rp.color_ramp.elements; e[0].position=0; e[0].color=(.50,.48,.455,1); e[1].position=1; e[1].color=(.90,.91,.92,1)
for p,c in ((.34,(.66,.645,.625,1)),(.52,(.86,.85,.83,1)),(.66,(.70,.70,.695,1))):
    x=e.new(p); x.color=c
t.links.new(rp.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=.62

def area(name,loc,target,sx,sy,power,col):
    l=bpy.data.lights.new(name,'AREA'); l.shape='RECTANGLE'; l.size=sx; l.size_y=sy; l.energy=power; l.color=col
    o=link(name,l); o.location=loc; o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=False; return o
sun=bpy.data.lights.new('sun','SUN'); sun.energy=3.1; sun.angle=math.radians(3.5); sun.color=(1,.95,.88)
so=link('sun',sun)
def aim(o,d): o.rotation_euler=Vector(d).to_track_quat('Z','Y').to_euler()
aim(so,(-.82,-.34,.38))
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
    g=G('card',False); em=g.n('Emission'); em.inputs[0].default_value=(.34,.335,.33,1); g.l(em.outputs[0],g.out.inputs[0])
    o=mesh('card',[(-1.2,1.0,1.47),(1.2,1.0,1.47),(1.2,1.0,1.66),(-1.2,1.0,1.66)],[(0,1,2,3)],g.m,False)
    o.visible_camera=False; o.visible_diffuse=False; o.visible_shadow=False; o.visible_transmission=False; return o
CARD=card()

# ---------------- camera: frame, what it looks at, from where, lens, f-stop ----------------
CAM=[(0, (-.004,0,1.4668), (-.02,-.40,.058), 105, 9.0),
     (13,(-.002,0,1.4640), (-.015,-.42,.070), 103, 9.0),
     (19,(0,0,1.466),      (-.008,-.45,.095),  85, 8.0),
     (25,(0,0,1.458),      (.000,-.43,.115),   76, 7.0),
     (30,(0,0,1.405),      (.004,-.47,-.050),  64, 6.3),
     (38,(0,0,1.355),      (.010,-.70,-.085),  62, 6.0),
     (46,(0,0,1.270),      (.012,-1.15,-.050), 60, 5.6),
     (60,(0,0,1.085),      (.020,-2.45,.020),  58, 4.0),
     (74,(0,0,1.090),      (.000,-3.05,.070),  56, 4.0),
     (88,(0,0,1.000),      (-.02,-3.90,.270),  58, 4.0),
     (104,(0,0,.860),      (-.02,-5.40,.650),  62, 4.5),
     (119,(0,0,.800),      (-.02,-6.40,.980),  64, 5.0)]
ck=[k[0] for k in CAM]
TGT=key([(k[0],k[1]) for k in CAM]); DIR=key([(k[0],np.array(k[2])/np.linalg.norm(k[2])) for k in CAM])
DIST=key([(k[0],math.log(np.linalg.norm(k[2]))) for k in CAM]); LENS=key([(k[0],k[3]) for k in CAM]); FST=key([(k[0],math.log(k[4])) for k in CAM])
cam=bpy.data.cameras.new('c'); co=link('cam',cam); sc.camera=co; cam.sensor_width=36; cam.dof.use_dof=True; cam.clip_start=.01; cam.clip_end=200
SHIFT=key([(0,0),(50,0),(75,-.02),(100,-.13),(119,-.155)])
# tall pictures: the same path, framed again (distance, lens, height of the look point)
TDIST=key([(0,1.0),(46,1.0),(60,1.10),(88,.82),(119,.70)])
TX=key([(0,0),(75,0),(119,.17)])
TRISE=key([(0,0),(60,0),(90,.04),(119,.10)])

def setup(f):
    tgt=Vector(TGT(f)); d=Vector(DIR(f)).normalized(); dist=math.exp(float(DIST(f))); lens=float(LENS(f))
    if TALL:
        dist*=float(TDIST(f)); tgt.z+=float(TRISE(f)); tgt.x+=float(TX(f)); cam.sensor_fit='VERTICAL'; cam.sensor_height=36; cam.lens=lens*.92
        cam.shift_x=0
    else:
        cam.sensor_fit='HORIZONTAL'; cam.lens=lens; cam.shift_x=float(SHIFT(f))
    co.location=tgt+d*dist; co.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler()
    cam.dof.focus_distance=dist-(.006 if f<20 else 0); cam.dof.aperture_fstop=math.exp(float(FST(f)))
    # cloth
    on=f>=23; show(cloth,on)
    if on:
        P,w=cloth_points(f); setco(cloth,P); dens,m=cloth_look(f,w); setattr_(cloth,'dens',dens*(.35+.65*step(f,23,27))); setattr_(cloth,'mix',m)
        CL.t.nodes['WEAVE'].outputs[0].default_value=.45*step(f,50,66)*(1-.6*step(f,85,110))
    for k,ov in enumerate(veils):
        P,dens,fade=veil_grid(max(f,23),k); fade=fade if f>22 else 0; show(ov,fade>0.001)
        if fade>0.001: setco(ov,P); setattr_(ov,'dens',dens)
    # the drop
    c,P,von=bead_state(f); setco(bead,P); bead.location=tuple(c); show(bead,von)
    k=step(f,22,34); BD.t.nodes['GLOWIN'].outputs[0].default_value=.06*(1-k)+.05*k
    BD.t.nodes['DENS'].outputs[0].default_value=140*(1-.45*k)
    show(rod,f<40); show(film,f<40)
    for p in PANES: show(p,f<52)
    show(CARD,f<30)
    # water
    P,lift=water_points(f); setco(water,P); wf=step(f,69,84); WM.t.nodes['WFADE'].outputs[0].default_value=wf; show(water,wf<.999)
    cp,con=crown_points(f); show(crown,con)
    if con: setco(crown,cp)
    spray(f); bubbles(f)
    up=step(f,68,90)
    for o,z0 in zip(STAND,STANDZ): show(o,up>0); o.location.z=z0-1.75*(1-up)
    show(sweep,True); show(flag,f>=50)

def note_bead(path,f):
    # where the bead is in the picture, for the glint added in grade.py
    bpy.context.view_layer.update()
    q=world_to_camera_view(sc,co,bead.location); r=world_to_camera_view(sc,co,bead.location+co.matrix_world.to_3x3()@Vector((.027,0,0)))
    json.dump({'x':q.x,'y':1-q.y,'r':abs(r.x-q.x),'glint':step(f,103,117)},open(path,'w'))

def frames():
    s=arg('frames','0')
    if s=='all': return range(120)
    if ':' in s: a,b,c=map(int,s.split(':')); return range(a,b,c)
    return [float(x) if '.' in x else int(x) for x in s.split(',')]
os.makedirs(OUT,exist_ok=True)
for f in frames():
    fp=os.path.abspath(f'{OUT}/f{f:03d}.png')
    if os.path.exists(fp) and arg('frames','0')=='all': continue
    t0=time.time(); setup(f); sc.render.filepath=fp; bpy.ops.render.render(write_still=True)
    note_bead(fp[:-4]+'.json',f)
    print('frame',f,round(time.time()-t0,1),'s',flush=True)
