# Sand to glass. One Blender scene, every shape made in code: a grain, a dune, a stream of grains, a gather, a bottle.
# Needs: pip install bpy numpy (Blender 5.3 as a module). Run it from this folder. The first run near the end follows the sun
# through the bottle and keeps the result in ./cache (about a minute).
#   python scene.py --frames all --out raw/d --w 1280 --h 720 --spp 8 --thr .08   the film, 120 pictures. Finished ones are skipped
#   python scene.py --frames all --out raw/m --w 576 --h 1024 --spp 8 --thr .08   the film again, framed for phones
#   python scene.py --frames 0,30,60,89,119 --out raw/look --w 960 --h 540    look development
# Then: python grade.py raw/d frames/d 74       a print grade (teal shadows, gold light) and WebP (needs pillow and ffmpeg)
# Units are centimetres. z is up. The camera looks mostly along +y. p runs from 0 to 1 through the film.
import bpy, bmesh, math, sys, os, time
import numpy as np
from mathutils import Vector

argv=sys.argv[1:]
def arg(n,d): return type(d)(argv[argv.index('--'+n)+1]) if '--'+n in argv else d
def smooth(t): t=max(0.,min(1.,t)); return t*t*(3-2*t)
def step(p,a,b): return smooth((p-a)/(b-a))
def lerp(a,b,t): return a+(b-a)*t
def nsmooth(t): t=np.clip(t,0,1); return t*t*(3-2*t)

HERE=os.path.dirname(os.path.abspath(__file__)); CACHE=os.path.join(HERE,'cache'); os.makedirs(CACHE,exist_ok=True)
W,H,SPP=arg('w',960),arg('h',540),arg('spp',16); OUT=arg('out','look'); N=120; TALL=H>W

bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene; sc.render.engine='CYCLES'; C=sc.cycles; C.device='CPU'; C.samples=SPP
C.use_adaptive_sampling=True; C.seed=7; C.use_animated_seed=False; C.adaptive_threshold=arg('thr',.03); C.adaptive_min_samples=arg('mins',6)
C.use_denoising=True; C.denoiser='OPENIMAGEDENOISE'; C.max_bounces=9; C.diffuse_bounces=2; C.glossy_bounces=4
C.transmission_bounces=9; C.transparent_max_bounces=16; C.caustics_reflective=C.caustics_refractive=False; C.sample_clamp_indirect=4
sc.render.resolution_x,sc.render.resolution_y=W,H; sc.render.use_persistent_data=bool(arg('keep',0))           # kept data would keep the first light map too
sc.view_settings.view_transform=arg('vt','AgX'); sc.view_settings.look=arg('look','AgX - Medium High Contrast'); sc.view_settings.exposure=arg('ex',0.)

# ---------- small helpers ----------
class G:
    """write a material as sums"""
    def __init__(s,name,shader=True):
        s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.t.nodes.clear(); s.out=s.n('OutputMaterial')
        if shader: s.b=s.n('BsdfPrincipled'); s.l(s.b.outputs[0],s.out.inputs[0])
    def n(s,k,**kw):
        x=s.t.nodes.new('ShaderNode'+k)
        for a,v in kw.items(): setattr(x,a,v)
        return x
    def l(s,a,b): s.t.links.new(a,b)
    def put(s,k,v,node=None):
        i=(node or s.b).inputs[k]
        if hasattr(v,'links'): s.l(v,i)
        else: i.default_value=(*v,1) if isinstance(v,tuple) and len(v)==3 and i.type=='RGBA' else v
    def set(s,**kw):
        for k,v in kw.items(): s.put(k.replace('_',' '),v)
    def math(s,op,a,b=None,c=None,clamp=False):
        x=s.n('Math',operation=op,use_clamp=clamp)
        for i,v in enumerate((a,b,c)):
            if v is None: continue
            if hasattr(v,'links'): s.l(v,x.inputs[i])
            else: x.inputs[i].default_value=v
        return x.outputs[0]
    def pos(s): return s.n('NewGeometry').outputs['Position']
    def obj(s): return s.n('TexCoord').outputs['Object']
    def attr(s,name,where='GEOMETRY'): return s.n('Attribute',attribute_name=name,attribute_type=where).outputs['Fac']
    def noise(s,vec,scale,detail=4,rough=.55,dist=0):
        x=s.n('TexNoise'); s.l(vec,x.inputs['Vector'])
        for k,v in (('Scale',scale),('Detail',detail),('Roughness',rough),('Distortion',dist)): x.inputs[k].default_value=v
        return x.outputs[0]
    def voro(s,vec,scale,out=0):
        x=s.n('TexVoronoi'); s.l(vec,x.inputs['Vector']); x.inputs['Scale'].default_value=scale; return x.outputs[out]
    def ramp(s,f,stops):
        x=s.n('ValToRGB'); s.l(f,x.inputs[0]); e=x.color_ramp.elements
        while len(e)<len(stops): e.new(.5)
        for i,(p,col) in enumerate(stops): e[i].position=p; e[i].color=(*col,1)
        return x.outputs[0]
    def fit(s,x,a,b,c=0.,d=1.):
        m=s.n('MapRange'); s.l(x,m.inputs[0])
        for i,v in enumerate((a,b,c,d)): m.inputs[i+1].default_value=v
        return m.outputs[0]
    def mix(s,f,a,b,blend='MIX'):
        x=s.n('Mix',data_type='RGBA',blend_type=blend)
        for i,v in ((0,f),(6,a),(7,b)):
            if hasattr(v,'links'): s.l(v,x.inputs[i])
            else: x.inputs[i].default_value=v if i==0 else (*v,1)
        return x.outputs[2]
    def bump(s,*layers,node=None):
        prev=None
        for h,strength,dist in layers:
            x=s.n('Bump'); s.l(h,x.inputs['Height']); x.inputs['Distance'].default_value=dist
            if hasattr(strength,'links'): s.l(strength,x.inputs['Strength'])
            else: x.inputs['Strength'].default_value=strength
            if prev: s.l(prev,x.inputs['Normal'])
            prev=x.outputs[0]
        s.l(prev,(node or s.b).inputs['Normal'])

def _h(i,j,k,seed):
    n=(i*374761393+j*668265263+k*2147483647+seed*1274126177)&0xffffffff; n=((n^(n>>13))*1274126177)&0xffffffff
    return ((n^(n>>16))&0xffff)/65535.
def vnoise(P,seed=0):
    P=np.asarray(P,np.float64); I=np.floor(P).astype(np.int64); f=P-I; f=f*f*f*(f*(f*6-15)+10); r=0
    for a in (0,1):
        for b in (0,1):
            for c in (0,1): r=r+_h(I[:,0]+a,I[:,1]+b,I[:,2]+c,seed)*(f[:,0] if a else 1-f[:,0])*(f[:,1] if b else 1-f[:,1])*(f[:,2] if c else 1-f[:,2])
    return r*2-1
def fbm(P,seed=0,o=3):
    r=0; a=1
    for i in range(o): r=r+a*vnoise(P*2**i+i*7.3,seed+i); a*=.5
    return r

_ico={}
def ico(k):
    if k not in _ico:
        bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=k,radius=1)
        V=np.array([v.co for v in bm.verts]); F=np.array([[v.index for v in f.verts] for f in bm.faces]); bm.free()
        _ico[k]=(V/np.linalg.norm(V,axis=1)[:,None],F)
    return _ico[k]
def mesh(name,V,F,mat=None,sharp=None,**at):
    me=bpy.data.meshes.new(name); V=np.asarray(V,np.float32); F=np.asarray(F,np.int32); n=F.shape[1]
    me.vertices.add(len(V)); me.vertices.foreach_set('co',V.ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index',F.ravel())
    me.polygons.add(len(F)); me.polygons.foreach_set('loop_start',np.arange(len(F),dtype=np.int32)*n)
    me.polygons.foreach_set('use_smooth',np.full(len(F),True)); me.update(calc_edges=True)
    for k,v in at.items(): me.attributes.new(k,'FLOAT','POINT').data.foreach_set('value',np.asarray(v,np.float32))
    if sharp: me.set_sharp_from_angle(angle=math.radians(sharp))
    if mat: me.materials.append(mat)
    return me
def ob(name,me,loc=(0,0,0)):
    o=bpy.data.objects.new(name,me); sc.collection.objects.link(o); o.location=loc; return o
def swap(o,me):
    old=o.data; o.data=me
    if old.users==0: bpy.data.meshes.remove(old)
def grid(n,m):
    """quads between rows of a wrapped grid: n rows of m points"""
    i=np.arange(n*m).reshape(n,m)
    return np.stack([i[:-1],np.roll(i[:-1],-1,1),np.roll(i[1:],-1,1),i[1:]],-1).reshape(-1,4)

# ---------- places ----------
BOT=np.array((3.0,3.0,0.0))            # where the bottle stands, on the stone
HERO=np.array((-3.2,-17.0))            # where the first grain lies
SUND=Vector((.66,.58,.37)).normalized()
SUN0=SUND.copy(); SUN1=Vector((.36,.90,.215)).normalized()      # at the end the sun sinks behind the bottle, to one side
SUNC=(1.0,.62,.32); SUNP=arg('sun',6.4)

# ---------- the ground ----------
def stone_mask(x,y):
    """1 on the stone and close round it, so the sand can dip under it"""
    d=(np.abs((x-3.5)/12.)**2.6+np.abs((y-1.0)/11.2)**2.6)**(1/2.6)
    return nsmooth((1.35-d)/.35)
def ripple(x,y):
    P=np.stack([x*.09,y*.09,0*x],-1).reshape(-1,3); warp=(fbm(P,3,3)*1.6).reshape(x.shape)
    u=(x*.34+y*.94)/3.4+warp*.55
    f=u-np.floor(u); prof=np.where(f<.72,nsmooth(f/.72),1-nsmooth((f-.72)/.28))        # long windward side, short lee side
    fade=.55+.45*fbm(np.stack([x*.05+9,y*.05,0*x],-1).reshape(-1,3),5,2).reshape(x.shape)
    return prof*.55*np.clip(fade,0,1)
def height(x,y):
    x=np.asarray(x,np.float64); y=np.asarray(y,np.float64)
    P=np.stack([x*.004,y*.004,0*x],-1).reshape(-1,3); far=nsmooth((np.hypot(x,y)-60)/260)
    # long dunes with one sharp crest, far away
    w=fbm(P*1.3+4,8,3).reshape(x.shape); u=(y+x*.38+w*190)/330.; f=u-np.floor(u)
    dune=np.where(f<.70,(f/.70)**1.7,((1-f)/.30)**1.25)*(17+15*fbm(P*.9+11,12,2).reshape(x.shape))
    base=dune*far*nsmooth((y+40)/200) + fbm(P*5,2,3).reshape(x.shape)*1.6*nsmooth((np.hypot(x,y)-18)/50)
    # one great dune in the middle distance, left of the bottle: its steep face is turned from the sun and fills with teal
    yc=118+9*np.sin(x/31.+1.1)-x*.72; d=y-yc
    amp=19*nsmooth((34-x)/75.)*(1-.5*nsmooth((-x-170)/150.))
    lee=np.clip(1+d/40.,0,1); wind=np.clip(1-d/95.,0,1)**1.8
    h=base+ripple(x,y)*(1-.6*far)-.55+amp*np.where(d<0,lee,wind)
    s=stone_mask(x,y); return h*(1-s)+(-1.55)*s
def sand_material():
    g=G('sand'); P=g.pos()
    cell=g.voro(P,9.,1); sep=g.n('SeparateColor'); g.l(cell,sep.inputs[0]); r=sep.outputs[0]
    big=g.noise(P,.11,4,.6); fine=g.noise(P,1.7,3,.6)
    col=g.ramp(r,[(.0,(.16,.075,.040)),(.18,(.50,.27,.115)),(.55,(.66,.40,.175)),(.82,(.74,.50,.27)),(.93,(.62,.30,.20)),(1.,(.90,.74,.52))])
    col=g.mix(g.fit(big,.38,.66),col,g.mix(1.,col,(.82,.70,.66),'MULTIPLY'))
    # far away single grains cannot be seen, only their average
    cam=g.n('CameraData').outputs['View Distance']; col=g.mix(g.fit(cam,30.,90.),col,g.mix(big,(.56,.31,.135),(.66,.39,.18)))
    dusk=g.n('Value'); dusk.name='dusk'; yy_=g.n('SeparateXYZ'); g.l(P,yy_.inputs[0])
    col=g.mix(g.math('MULTIPLY',dusk.outputs[0],g.fit(yy_.outputs[1],6.,34.)),col,g.mix(1.,col,(.52,.52,.58),'MULTIPLY'))
    g.put('Base Color',col); g.put('Roughness',g.fit(r,.0,1.,.85,.42)); g.set(Specular_IOR_Level=.35)
    air=g.n('Emission'); g.l(g.mix(g.fit(cam,200.,1100.),(.085,.135,.17),(.50,.24,.19)),air.inputs[0]); mx=g.n('MixShader')
    g.l(g.fit(cam,110.,1000.,0.,.62),mx.inputs[0]); g.l(g.b.outputs[0],mx.inputs[1]); g.l(air.outputs[0],mx.inputs[2]); g.l(mx.outputs[0],g.out.inputs[0])
    d=g.voro(P,9.); g.bump((d,g.fit(cam,25.,80.,.55,0.),.07),(fine,.25,.06),(g.noise(P,.55,4,.6),.12,.3))
    return g.m
def ground():
    n=820
    u=np.linspace(-1,1,n); ax=46*np.sinh(u*3.9)/1.0; ax*=1500/ax.max()
    bx=1500*np.sinh(u*5.2)/np.sinh(5.2); by=bx.copy()
    X,Y=np.meshgrid(bx+HERO[0],by-6); Z=height(X,Y)
    i=np.arange(n*n).reshape(n,n); F=np.stack([i[:-1,:-1],i[:-1,1:],i[1:,1:],i[1:,:-1]],-1).reshape(-1,4)
    return ob('ground',mesh('ground',np.stack([X,Y,Z],-1).reshape(-1,3),F,sand_material()))
SAND=ground().data.materials[0]

# the first grain must lie where the close camera can see it: on a crest, with nothing higher in front
def clear_spot():
    best=None
    for y_ in np.arange(-19.5,-14.4,.1):
        for x_ in np.arange(-4.2,-2.1,.2):
            z0=float(height(x_,y_)); hide=0.
            for az in (-22.,-13.):
                d=np.linspace(.25,3.4,40); line=z0+.125+d*math.tan(math.radians(13))
                hide=max(hide,float((height(x_+math.sin(math.radians(az))*d,y_-math.cos(math.radians(az))*d)+.10-line).max()))
            score=-max(hide,-.12)-abs(y_+17)*.004
            if best is None or score>best[0]: best=(score,x_,y_,hide)
    print('first grain at',round(best[1],2),round(best[2],2),'clear by',round(-best[3],2),flush=True)
    HERO[0],HERO[1]=best[1],best[2]
clear_spot()

# ---------- grains ----------
def grain_shape(k,seed,cuts=9,lo=.62,hi=.9):
    """a small worn stone: a ball with a few flats, then rounded"""
    R=np.random.default_rng(seed); V=ico(k)[0].copy()*np.array((1,R.uniform(.7,1.),R.uniform(.58,.9)))
    for _ in range(cuts):
        n=R.normal(size=3); n/=np.linalg.norm(n); d=R.uniform(lo,hi); h=V@n-d; V-=np.where(h>0,h,0)[:,None]*n*.92
    V+=(vnoise(V*2.3+seed)*.07+vnoise(V*7+seed)*.015)[:,None]*V
    return V-V.mean(0)
def grain_material():
    g=G('grain'); r=g.n('ObjectInfo').outputs['Random']; o=g.obj()
    col=g.ramp(r,[(.0,(.36,.13,.050)),(.16,(.70,.36,.11)),(.50,(.82,.50,.19)),(.74,(.92,.68,.38)),(.86,(.74,.31,.17)),(.93,(.55,.27,.11)),(1.,(.96,.86,.66))])
    col=g.mix(g.fit(g.noise(o,2.4,3,.6),.45,.65),col,g.mix(1.,col,(.72,.55,.45),'MULTIPLY'))
    g.put('Base Color',col); g.put('Roughness',g.fit(g.noise(o,3.5,3,.6),.3,.7,.20,.55)); g.set(IOR=1.54,Subsurface_Weight=.0)
    g.put('Transmission Weight',g.fit(r,.55,.8,0.,.55)); g.put('Emission Color',col); g.put('Emission Strength',g.fit(r,.2,1.,.015,.09)); g.bump((g.noise(o,9,4,.65),.25,.02))
    return g.m
GRM=grain_material()
LIB=[mesh(f'g{i}',grain_shape(3,40+i),ico(3)[1],GRM,sharp=38) for i in range(18)]
def scatter():
    R=np.random.default_rng(5)
    def ring(r0,r1,sp,size):
        n=int(2*r1/sp); xx,yy=np.meshgrid(np.arange(n)*sp-r1,np.arange(n)*sp-r1)
        P=np.stack([xx.ravel(),yy.ravel()],1)+R.uniform(-.45,.45,(n*n,2))*sp; d=np.hypot(*P.T); P=P[(d>=r0)&(d<r1)]+HERO
        P=P[stone_mask(*P.T)<.02]; z=height(P[:,0],P[:,1]); s=size*R.lognormal(0,.28,len(P))
        for (x,y),zz,ss in zip(P,z,s):
            if (x-HERO[0])**2+(y-HERO[1])**2<.14**2: continue
            o=ob('gr',LIB[R.integers(len(LIB))],(x,y,zz+ss*.35)); o.scale=(ss,)*3; o.rotation_euler=tuple(R.uniform(0,6.28,3))
    ring(0,2.6,.074,.047); ring(2.6,6.5,.115,.055); ring(6.5,13,.23,.068); ring(13,24,.55,.085)
scatter()
# the first grain: clearer and larger than the rest
def jewel_material():
    g=G('jewel'); o=g.obj(); heat=g.n('Value'); heat.name='heat'
    cloud=g.noise(o,1.3,5,.68,1.4); vein=g.noise(o,3.2,4,.7,2.2); lw=g.n('LayerWeight'); lw.inputs[0].default_value=.4
    g.put('Base Color',g.ramp(cloud,[(.35,(1.,.55,.14)),(.52,(1.,.78,.40)),(.70,(1.,.93,.80))]))
    g.put('Roughness',g.fit(vein,.45,.75,.02,.20)); g.set(IOR=1.6,Transmission_Weight=1.,Coat_Weight=.5,Coat_Roughness=.02)
    # light held inside: brightest where the stone is cloudy, dim where it is clear
    inner=g.math('POWER',g.fit(g.math('ADD',cloud,g.math('MULTIPLY',g.math('SUBTRACT',vein,.5),.6)),.42,.70),2.)
    g.put('Emission Color',g.ramp(inner,[(0,(.5,.09,.004)),(.55,(1.,.34,.03)),(1.,(1.,.72,.28))]))
    g.put('Emission Strength',g.math('ADD',g.math('MULTIPLY',inner,g.math('ADD',1.1,g.math('MULTIPLY',heat.outputs[0],1.))),g.math('ADD',.04,g.math('MULTIPLY',heat.outputs[0],.5))))
    g.bump((g.noise(o,3.5,4,.6),.22,.05),(g.noise(o,16,3,.6),.12,.008)); return g.m
JEW=jewel_material()
hero=ob('hero',mesh('hero',grain_shape(5,19,cuts=24,lo=.55,hi=.76)*np.array((1.12,.92,1.0)),ico(5)[1],JEW,sharp=16))
HZ=float(height(HERO[0],HERO[1]))+.125; HR=.19
# a small mirror card behind the jewel would be a cheat a photographer also uses: light that shines through it
def area(name,loc,target,sx,sy,power,col,spread=180):
    l=bpy.data.lights.new(name,'AREA'); l.shape='RECTANGLE'; l.size=sx; l.size_y=sy; l.energy=power; l.color=col; l.spread=math.radians(spread)
    o=ob(name,l,loc); o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=False; return o
JL=area('jewel light',(HERO[0]+.5,HERO[1]+1.1,HZ+.35),(HERO[0],HERO[1],HZ),.5,.5,3.,(1,.62,.26))

# ---------- sun and sky ----------
sl=bpy.data.lights.new('sun','SUN'); sl.energy=SUNP; sl.color=SUNC; sl.angle=math.radians(1.4)
sun=ob('sun',sl); sun.rotation_euler=(-SUND).to_track_quat('-Z','Y').to_euler()
def sky():
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; t=w.node_tree; t.nodes.clear()
    g=G.__new__(G); g.t=t
    tc=g.n('TexCoord').outputs['Generated']; q=g.n('SeparateXYZ'); g.l(tc,q.inputs[0]); z=q.outputs[2]
    col=g.ramp(z,[(0.,(.55,.27,.21)),(.028,(.93,.47,.29)),(.07,(.72,.32,.29)),(.14,(.34,.19,.26)),(.27,(.09,.24,.34)),(.55,(.045,.25,.33)),(1.,(.030,.20,.28))])
    col=g.mix(g.fit(z,-.02,.0),(.22,.11,.065),col)
    dt=g.n('VectorMath',operation='DOT_PRODUCT'); g.l(tc,dt.inputs[0]); dt.inputs[1].default_value=SUND; dt.name='sundot'
    glow=g.math('POWER',g.math('MAXIMUM',dt.outputs['Value'],0.),5.)
    col=g.mix(g.math('MULTIPLY',glow,.85),col,(1.5,.72,.30))
    # thin high cloud, lit from below
    mp=g.n('Mapping'); g.l(tc,mp.inputs[0]); mp.inputs['Scale'].default_value=(1.6,1.6,11.)
    cl=g.math('MULTIPLY',g.fit(g.noise(mp.outputs[0],2.2,6,.62,.8),.52,.72),g.math('MULTIPLY',g.fit(z,.03,.09),g.fit(z,.16,.34,1.,0.)))
    col=g.mix(g.math('MULTIPLY',cl,.7),col,(1.05,.50,.36))
    b=g.n('Background'); g.l(col,b.inputs[0]); b.inputs[1].default_value=arg('sky',.95); o=g.n('OutputWorld'); g.l(b.outputs[0],o.inputs[0])
sky()
SKYDOT=sc.world.node_tree.nodes['sundot']
# soft light from the front left, as a photographer's board would give, and a narrow strip for the edge of the glass
BOUNCE=area('bounce',(HERO[0]+2.6,HERO[1]-2.4,HZ+1.3),(HERO[0],HERO[1],HZ),2.2,1.6,38.,(1.,.66,.36))
FILL=area('fill',(-30,-22,22),(3,3,5),24,30,2600,(.95,.86,.78))
STRIP=area('strip',(-17,16,12),(3,3,6),3,26,1700,(.62,.86,.90))
KICK=area('kick',(22,9,9),(3,3,5),3,18,1100,(1.,.70,.42))
LINE=area('line',(21,-20,11),(3,3,6),1.6,24,650,(1.,.93,.85))

# ---------- the stone ----------
CA=30.; CO=np.array((3.,8.))          # the light map: size, and how far it sits from the bottle towards the camera and left
def stone():
    m,n=150,420; R=np.random.default_rng(2)
    th=np.arange(n)*2*np.pi/n
    cx,sx=np.cos(th),np.sin(th)
    e=2/3.2; X=np.sign(cx)*np.abs(cx)**e*11.6; Y=np.sign(sx)*np.abs(sx)**e*10.8
    wob=1+fbm(np.stack([cx*2.1,sx*2.1,0*cx],1),21,4)*.085+vnoise(np.stack([cx*9,sx*9,0*cx],1),22)*.018
    X=X*wob; Y=Y*wob
    prof=[(f,0.) for f in np.linspace(0.002,.93,95)]+[(.945,-.02),(.96,-.055),(.974,-.11),(.986,-.19),(.994,-.30),(1.0,-.46),(1.004,-.7),(1.0,-1.0),(.99,-1.4),(.975,-1.8),(.95,-2.3)]
    V=[]
    for k,(f,z) in enumerate(prof):
        x=3.5+X*f; y=1.0+Y*f; P=np.stack([x*.33,y*.33,0*x+z*.6],1)
        side=nsmooth((f-.9)/.08)
        d=fbm(P,31,4)*.05+np.minimum(0,vnoise(P*4.1,33)+.35)*.07
        zz=z+d*(1-side*.3)*(1 if z<-.02 else .35)-.06
        jit=1+side*(fbm(P*1.9+5,35,3)*.028)
        V.append(np.stack([3.5+X*f*jit,1.0+Y*f*jit,zz],1))
    V=np.concatenate(V); F=grid(len(prof),n)[:,::-1]
    g=G('stone'); P=g.pos()
    big=g.noise(P,.16,5,.62,1.1); mid=g.noise(P,.9,5,.65); fine=g.noise(P,7,3,.6); pit=g.fit(g.voro(P,2.6),.07,.19,1.,0.); pit=g.math('MULTIPLY',pit,g.fit(g.noise(P,.55,3,.6),.48,.6))
    vein=g.math('SUBTRACT',1.,g.math('MULTIPLY',g.math('ABSOLUTE',g.math('SUBTRACT',g.noise(P,.11,6,.62,1.8),.5)),28.),clamp=True)
    col=g.ramp(big,[(.30,(.60,.47,.36)),(.5,(.76,.66,.53)),(.72,(.86,.79,.67))])
    col=g.mix(g.fit(mid,.42,.68),col,g.mix(1.,col,(.80,.72,.66),'MULTIPLY'))
    col=g.mix(g.math('MULTIPLY',vein,.42),col,(.45,.22,.14)); col=g.mix(g.math('MULTIPLY',pit,.75),col,(.24,.14,.085))
    col=g.mix(g.fit(fine,.55,.75),col,g.mix(1.,col,(1.14,1.1,1.05),'MULTIPLY'))
    g.put('Base Color',col); g.put('Roughness',g.fit(mid,.3,.7,.44,.66)); g.set(IOR=1.5)
    g.bump((pit,.8,-.05),(fine,.35,.018),(mid,.3,.09),(big,.2,.25))
    # the light that comes through the bottle, worked out by caustic() and laid on the stone
    ti=g.n('TexImage'); ti.extension='CLIP'; ti.interpolation='Cubic'; mp=g.n('Mapping'); g.l(g.pos(),mp.inputs[0])
    mp.inputs['Location'].default_value=(.5-(BOT[0]-CO[0])/CA,.5-(BOT[1]-CO[1])/CA,0); mp.inputs['Scale'].default_value=(1/CA,1/CA,1); g.l(mp.outputs[0],ti.inputs[0])
    top=g.n('SeparateXYZ'); g.l(g.n('NewGeometry').outputs['True Normal'],top.inputs[0])      # it falls on the top of the slab, not down its face
    g.put('Emission Color',g.mix(1.,g.mix(1.,col,ti.outputs[0],'MULTIPLY'),g.mix(g.fit(top.outputs[2],.75,.97),(0,0,0),(1,1,1)),'MULTIPLY')); g.put('Emission Strength',0.)
    return ob('stone',mesh('stone',V,F,g.m,sharp=50)),g,ti
STONE,STG,STI=stone()

# ---------- the bottle ----------
NR,NS=110,192
def keyshape(K,u):
    """K: rows of (u, value). A smooth line through them"""
    K=np.array(K,float); t,v=K[:,0],K[:,1]; m=np.zeros_like(v); d=np.diff(v)/np.diff(t)
    m[1:-1]=np.where(d[:-1]*d[1:]>0,2/(1/np.where(d[:-1]==0,1,d[:-1])+1/np.where(d[1:]==0,1,d[1:])),0); m[0]=d[0]; m[-1]=d[-1]
    i=np.clip(np.searchsorted(t,u,'right')-1,0,len(t)-2); h=(t[i+1]-t[i]); s=(u-t[i])/h
    return (2*s**3-3*s*s+1)*v[i]+(s**3-2*s*s+s)*h*m[i]+(-2*s**3+3*s*s)*v[i+1]+(s**3-s*s)*h*m[i+1]
HB=9.0
# the finished bottle: height, half width, half depth. A thick slab base, broad shoulder, a small neck
BZ=[0,.07,.22,.7,2.0,4.0,5.6,6.35,6.75,7.0,7.25,7.55,8.0,8.6,8.8,9.0]
BX=[2.90,3.22,3.40,3.48,3.50,3.42,3.20,2.80,2.15,1.40,.82,.62,.60,.60,.72,.72]
BY=[1.30,1.52,1.64,1.70,1.72,1.68,1.55,1.36,1.10,.86,.68,.62,.60,.60,.72,.72]
def final_rings():
    u=np.linspace(0,1,NR)
    s=np.r_[0,np.cumsum(np.hypot(np.diff(BZ),np.diff(BX)))]; s/=s[-1]
    z=np.interp(u,s,BZ); return z,np.interp(z,BZ,BX),np.interp(z,BZ,BY)
FZ,FX,FY=final_rings()
def gather_rings(kind):
    """the hot glass before it is a bottle: a ball, then a long drop, then a full belly"""
    u=np.linspace(0,1,NR); a=np.pi*(u*.998+.001)
    if kind=='ball': z=8.6-2.35*np.cos(a); r=2.35*np.sin(a); return z,r,r.copy()
    if kind=='drop':
        z=2.0+u*9.6; r=keyshape([(0,0.05),(.05,.95),(.16,1.85),(.30,2.05),(.48,1.55),(.68,.85),(.84,.62),(.95,.55),(1,.05)],u); return z,r,r.copy()
    z=.05+u*9.3; x=keyshape([(0,.3),(.04,2.4),(.15,3.5),(.35,3.8),(.58,3.2),(.74,1.9),(.83,1.0),(.94,.66),(1,.66)],u)
    y=keyshape([(0,.3),(.04,1.6),(.15,2.3),(.35,2.5),(.58,2.1),(.74,1.35),(.83,.85),(.94,.66),(1,.66)],u); return z,x,y
SHAPES=[gather_rings('ball'),gather_rings('drop'),gather_rings('belly'),(FZ,FX,FY)]
def shape_at(m):
    """m from 0 (ball) to 3 (bottle)"""
    i=min(2,int(m)); f=smooth(m-i)*.6+(m-i)*.4; a,b=SHAPES[i],SHAPES[i+1]
    return tuple(a[k]*(1-f)+b[k]*f for k in range(3))
def ring_xyz(z,rx,ry,facet,spin):
    """rings of the glass. facet 0 is round, 1 is cut: two broad faces, narrow sides and four chamfers"""
    t=np.arange(NS)*2*np.pi/NS; c,s=np.cos(t),np.sin(t); k=26.
    cut=(np.abs(c)**k+np.abs(s)**k+((np.abs(c)+np.abs(s))/1.56)**k)**(-1/k)
    f=facet*(1-nsmooth((z-6.9)/.5))[:,None]                      # the neck stays round
    R=1+(cut-1)[None]*f
    X=c[None]*R*rx[:,None]; Y=s[None]*R*ry[:,None]; Z=np.repeat(z[:,None],NS,1)
    # the shoulder: higher on the left, falling to the right, like the back of a dune
    b=nsmooth((z-1.6)/4.6)*(1-nsmooth((z-6.3)/1.25))
    Z=Z-.95*facet*np.clip(X/3.4,-1,1)*b[:,None]
    a=spin; return np.stack([X*math.cos(a)-Y*math.sin(a), X*math.sin(a)+Y*math.cos(a), Z],-1)
WALL,FLOOR=.36,1.75
def inner_rings(m,facet,spin,shrink=0.):
    z,x,y=shape_at(m); zi=np.linspace(FLOOR,HB,90); k=np.argsort(z)
    xi=np.interp(zi,z[k],x[k])-WALL-shrink; yi=np.interp(zi,z[k],y[k])-WALL-shrink
    nk=nsmooth((zi-7.0)/.6); xi=xi*(1-nk)+(.40-shrink)*nk; yi=yi*(1-nk)+(.40-shrink)*nk
    base=nsmooth((zi-FLOOR)/.5)**.4; xi=np.maximum(.02,xi*(.6+.4*base)); yi=np.maximum(.02,yi*(.6+.4*base))
    return ring_xyz(zi,xi,yi,facet,spin)
def body(m,heat,spin,cavity,p):
    z,rx,ry=shape_at(m); facet=step(m,2.35,3.)
    O=ring_xyz(z,rx,ry,facet,spin).reshape(-1,3)
    wob=heat*(1-step(m,2.2,2.95))
    if wob>.003:
        q=O*.30+np.array((0,0,-p*14)); n=vnoise(q,61); O=O+(O*np.array((1,1,0)))*(n*.11*wob)[:,None]; O[:,2]+=vnoise(q+7,63)*.12*wob
    Or=O.reshape(NR,NS,3)
    V=[Or.reshape(-1,3)]; F=[grid(NR,NS)]; off=NR*NS; tris=[]
    def cap(ring,start,flip):
        nonlocal off
        V.append(ring.mean(0)[None]); i=np.arange(NS); j=(i+1)%NS
        tri=np.stack([np.full(NS,off),start+j,start+i],1); off+=1
        return tri[:,::-1] if flip else tri
    tris.append(cap(Or[0],0,False))
    if cavity>.02:
        Iv=inner_rings(m,facet,spin)
        if cavity<.999:
            ctr=np.array((0,0,Iv[...,2].mean())); Iv=ctr+(Iv-ctr)*cavity
        ni=len(Iv); start=off; V.append(Iv.reshape(-1,3)); F.append(grid(ni,NS)[:,::-1]+start); off+=ni*NS
        i=np.arange(NS); j=(i+1)%NS; to=(NR-1)*NS; ti_=start+(ni-1)*NS
        if cavity>=.999: F.append(np.stack([to+i,to+j,ti_+j,ti_+i],1))       # the lip joins the two skins
        tris.append(cap(Iv[0],start,True))
        if cavity<.999: tris.append(cap(Or[-1],to,True)); tris.append(cap(Iv[-1],ti_,False))
    else: tris.append(cap(Or[-1],(NR-1)*NS,True))
    V=np.concatenate(V)
    me=bpy.data.meshes.new('b'); faces=np.concatenate(F).tolist()+np.concatenate(tris).tolist(); me.from_pydata(V.tolist(),[],faces); me.update()
    me.polygons.foreach_set('use_smooth',np.ones(len(me.polygons),bool)); me.set_sharp_from_angle(angle=math.radians(24 if facet>.6 else 55))
    return me
def glass_material():
    """clear glass that can also be hot. heat 1 is molten, 0 is colourless"""
    g=G('glass'); heat=g.n('Value'); heat.name='heat'; h=heat.outputs[0]; o=g.obj()
    lw=g.n('LayerWeight'); lw.inputs[0].default_value=.5
    core=g.math('SUBTRACT',1.,lw.outputs['Facing'],clamp=True)           # looking into the middle is looking through the most glass
    soft=g.math('MULTIPLY',g.math('SUBTRACT',g.noise(o,.16,0,.3),.5),.22)
    key=g.math('MULTIPLY',g.math('ADD',core,soft),g.math('ADD',.55,g.math('MULTIPLY',h,.45)),clamp=True)
    g.put('Base Color',g.ramp(h,[(0.,(.985,.99,.985)),(.12,(1.,.952,.82)),(.28,(.962,.80,.47)),(.50,(.90,.60,.17)),(.66,(.62,.22,.012)),(1.,(.24,.045,.0))]))
    g.set(Roughness=.012,IOR=1.52); g.put('Transmission Weight',g.fit(h,.48,.80,1.,.16))
    hot=g.ramp(g.math('MULTIPLY',key,key),[(0.,(.06,.0,.0)),(.14,(.30,.008,.0)),(.36,(.85,.10,.0)),(.60,(1.0,.27,.0)),(.82,(1.0,.47,.008)),(1.,(1.0,.70,.07))])
    g.put('Emission Color',g.mix(g.fit(h,.30,.66),g.mix(g.fit(core,0.,1.),(.55,.20,.004),(1.,.56,.035)),hot))       # as it cools the glow is amber, never red
    seen=g.n('LightPath').outputs['Is Camera Ray']                        # the glow is counted once, at the skin the eye meets
    glow=g.math('ADD',.16,g.math('ADD',g.math('MULTIPLY',g.math('POWER',core,3.),1.0),g.math('MULTIPLY',g.math('POWER',core,9.),4.5)))
    g.put('Emission Strength',g.math('MULTIPLY',seen,g.math('MULTIPLY',g.math('POWER',h,2.2),glow)))
    return g.m
GLASS=glass_material()
bottle=ob('bottle',bpy.data.meshes.new('b'),tuple(BOT))
g=G('block'); g.set(Base_Color=(0,0,0))
shell=ob('shell',bpy.data.meshes.new('s'),tuple(BOT)); BLOCK=g.m
shell.visible_camera=shell.visible_diffuse=shell.visible_glossy=shell.visible_transmission=shell.visible_volume_scatter=False
g=G('scent'); g.set(Base_Color=(1,1,1),Roughness=0.,IOR=1.36,Transmission_Weight=1.)
va=g.n('VolumeAbsorption'); va.inputs['Color'].default_value=(.95,.66,.17,1); va.inputs['Density'].default_value=arg('dens',.55); g.l(va.outputs[0],g.out.inputs['Volume']); SCENT=g
liquid=ob('liquid',bpy.data.meshes.new('l'),tuple(BOT))
LO,FULL=FLOOR+.02,6.0
def liquid_mesh(level):
    V=inner_rings(3.,1.,0.,shrink=-.008); n=len(V)
    faces=grid(n,NS).tolist()+[list(range(NS))[::-1],[(n-1)*NS+i for i in range(NS)]]
    bm=bmesh.new(); vs=[bm.verts.new(p) for p in V.reshape(-1,3)]; [bm.faces.new([vs[j] for j in f]) for f in faces]
    bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(0,0,level),plane_no=(0,0,1),clear_outer=True)
    bmesh.ops.holes_fill(bm,edges=[e for e in bm.edges if e.is_boundary]); bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    me=bpy.data.meshes.new('l'); bm.to_mesh(me); bm.free(); me.polygons.foreach_set('use_smooth',np.ones(len(me.polygons),bool)); me.set_sharp_from_angle(angle=math.radians(24)); me.materials.append(SCENT.m); return me

# ---------- the collar and the stopper ----------
def lathe(name,P,mat,seg=128,sharp=35):
    P=np.array(P,float); t=np.arange(seg)*2*np.pi/seg; V=np.stack([P[:,:1]*np.cos(t),P[:,:1]*np.sin(t),np.repeat(P[:,1:],seg,1)],-1).reshape(-1,3)
    return mesh(name,V,grid(len(P),seg),mat,sharp=sharp)
g=G('gold'); n=g.noise(g.obj(),3,4,.6); g.put('Base Color',g.mix(n,(.93,.62,.29),(.98,.74,.42))); g.set(Metallic=1.); g.put('Roughness',g.fit(n,.3,.7,.16,.30)); GOLD=g.m
collar=ob('collar',lathe('collar',[(.61,8.18),(.74,8.21),(.78,8.28),(.78,8.40),(.71,8.44),(.76,8.48),(.76,8.58),(.64,8.63),(.60,8.63)],GOLD),tuple(BOT))
STOP=1.10; NECK=9.0
HV=np.array([v.co for v in hero.data.vertices]); SZ=NECK-float(HV[:,2].min())*STOP*.93
# where the first grain goes: time, x, y, z, size
HK=np.array([(.262,HERO[0],HERO[1],HZ,HR),(.31,-2.8,-14.6,2.9,.36),(.38,-4.2,-9.5,6.6,.50),(.46,-4.6,-1.0,10.4,.56),
             (.56,-2.6,1.6,10.2,.56),(.68,-2.8,2.0,8.8,.60),(.80,-1.7,2.4,10.6,.66),(.865,1.6,3.0,13.4,.86),(.905,BOT[0],BOT[1],12.4,STOP),(.945,BOT[0],BOT[1],SZ,STOP),(1.0,BOT[0],BOT[1],SZ,STOP)])
def hero_at(p):
    q=np.array(min(1.,max(.262,p))); return np.array([float(keyshape(HK[:,[0,k]],q)) for k in (1,2,3,4)])

# ---------- the grains that fly ----------
NF=arg('fly',15000)
R=np.random.default_rng(11)
ang=R.uniform(0,6.283,NF); rad=np.sqrt(R.uniform(0,1,NF))*19
S0=np.stack([BOT[0]-3+np.cos(ang)*rad*1.15,BOT[1]-11+np.sin(ang)*rad*.62],1); S0=S0[stone_mask(*S0.T)<.02]; NF=len(S0)
S0z=height(S0[:,0],S0[:,1])+.05
near=np.hypot(*(S0-HERO).T); T0=.255+np.clip(near/34,0,1)*.15+R.uniform(0,.05,NF); DUR=R.uniform(.13,.21,NF)
late=R.uniform(0,1,NF)<.22; T0=np.where(late,R.uniform(.44,.53,NF),T0); DUR=np.where(late,R.uniform(.09,.13,NF),DUR)
FS=.080*R.lognormal(0,.33,NF); FA=R.uniform(0,6.28,(NF,3)); FW=R.normal(0,30,(NF,3)); FK=R.integers(0,len(LIB),NF); FJ=R.normal(0,1,(NF,3)); FT=R.uniform(0,1,NF)
GLIB=[grain_shape(2,200+i) for i in range(len(LIB))]; GF=ico(2)[1]
def flight_material():
    g=G('flying'); tone=g.attr('tone'); h=g.attr('heat'); dull=g.attr('dull')
    col=g.ramp(tone,[(.0,(.24,.10,.045)),(.2,(.66,.36,.13)),(.55,(.80,.53,.24)),(.8,(.90,.70,.44)),(.9,(.72,.36,.24)),(1.,(.95,.88,.74))])
    g.put('Base Color',g.mix(dull,col,g.mix(1.,col,(.52,.36,.24),'MULTIPLY'))); g.set(Roughness=.42,IOR=1.54)
    g.put('Emission Color',g.ramp(h,[(.0,(1.,.50,.14)),(.12,(.55,.05,.0)),(.45,(1.,.19,.0)),(.75,(1.,.42,.004)),(1.,(1.,.62,.13))]))
    g.put('Emission Strength',g.math('ADD',g.math('MULTIPLY',g.math('SUBTRACT',1.,dull),g.fit(tone,.3,1.,.03,.22)),g.math('MULTIPLY',g.math('POWER',h,1.7),1.5)))
    return g.m
FLM=flight_material()
flying=ob('flying',bpy.data.meshes.new('f'))
GC=BOT+np.array((0,0,8.6))     # the middle of the gather
def eul(A):
    cx,cy,cz=np.cos(A).T; sx,sy,sz=np.sin(A).T
    return np.stack([np.stack([cy*cz,sx*sy*cz-cx*sz,cx*sy*cz+sx*sz],-1),np.stack([cy*sz,sx*sy*sz+cx*cz,cx*sy*sz-sx*cz],-1),np.stack([-sy,sx*cy,cx*cy],-1)],1)
def path(S,u,j,t):
    """from the sand up round a turning column and into the gather"""
    rel=S-GC; r0=np.hypot(rel[:,0],rel[:,1]); a0=np.arctan2(rel[:,1],rel[:,0])
    e=u*u*(3-2*u)
    r=r0*(1-e)**1.5+3.4*np.sin(np.pi*u)**.9*(.7+.3*t)
    a=a0-e*4.6-.6*u
    z=S[:,2]+(GC[2]-S[:,2])*(u**1.5)+np.sin(np.pi*u)*(1.6+1.6*t)+np.sin(a*2.)*.7*np.sin(np.pi*u)
    P=np.stack([GC[0]+r*np.cos(a),GC[1]+r*np.sin(a),z],1)
    return P+j*(.35*np.sin(np.pi*u))[:,None]
def got_at(p): return float(np.mean(nsmooth((p-T0-DUR*.86)/(DUR*.3))))
# a thin veil of sand that the gust lifts off the ripple crests
RV=np.random.default_rng(23); VP=np.stack([RV.uniform(-20,14,60000),RV.uniform(-24,-2,60000)],1)
VP=VP[(ripple(VP[:,0],VP[:,1])>.36)&(stone_mask(*VP.T)<.02)][:9000]; NV=len(VP); VZ=height(VP[:,0],VP[:,1])
VA=RV.uniform(0,1,NV); VT=RV.uniform(.25,.33,NV)+np.clip((VP[:,0]+20)/34,0,1)*.07; VS=.030*RV.lognormal(0,.3,NV); VH=RV.uniform(0,1,NV)**2
veil=ob('veil',bpy.data.meshes.new('v'))
def set_veil(p):
    u=(p-VT)/.13; k=(u>0)&(u<1); veil.hide_render=not k.any()
    if not k.any(): return
    u=u[k]; q=VP[k]; t=u**1.35
    P=np.stack([q[:,0]-t*(5+5*VH[k])+np.sin(q[:,1]*.9+u*5)*.5*u, q[:,1]+t*(2.5+3*VA[k]), VZ[k]+.05+np.sin(np.pi*u)**.8*(.35+2.4*VH[k])],1)
    V,F=ico(1); s=VS[k]*np.sin(np.pi*np.clip(u*.92+.04,0,1))**.5
    W_=V[None]*s[:,None,None]*np.array((2.6,1.,.8))+P[:,None]
    swap(veil,mesh('v',W_.reshape(-1,3),(F[None]+np.arange(len(P))[:,None,None]*len(V)).reshape(-1,3),FLM,tone=np.repeat(.55+.45*VA[k],len(V)),heat=np.zeros(len(P)*len(V)),dull=np.full(len(P)*len(V),step(p,.42,.54))))
def set_flight(p):
    u=np.clip((p-T0)/DUR,0,1)
    k=(u<.995)&(p>.30)
    flying.hide_render=not k.any()
    if not k.any(): return
    idx=np.nonzero(k)[0]; uu=u[idx]; S=np.c_[S0[idx],S0z[idx]]
    P=path(S,uu,FJ[idx],FT[idx])
    moving=uu>0
    A=FA[idx]+FW[idx]*(uu*DUR[idx])[:,None]
    R_=2.35*got_at(p)**(1/2.4) if p<.6 else 2.6
    near_=nsmooth(1-(np.linalg.norm(P-GC,axis=1)-R_)/7.)*moving*step(p,.40,.46)
    s=FS[idx]*(1-.55*near_)
    LV=np.array(GLIB)[FK[idx]]; V=np.einsum('nij,nkj->nki',eul(A),LV)*s[:,None,None]+P[:,None]; m=LV.shape[1]
    # a little drawn out along the way they are going, as a camera would see them
    d=(path(S,np.clip(uu+.012,0,1),FJ[idx],FT[idx])-P); d[~moving]=0; V=V+d[:,None]*(((V-P[:,None])*d[:,None]).sum(-1)/(np.linalg.norm(d,axis=1)**2+1e-6)[:,None])[...,None]*(.8+1.0*near_)[:,None,None]
    heat=near_*nsmooth((p-.38)/.08)
    # what has reached the glass is part of it
    keep=np.linalg.norm(P-GC,axis=1)>R_*1.02
    V=V[keep]; idx=idx[keep]; heat=heat[keep]
    if not len(idx): flying.hide_render=True; return
    swap(flying,mesh('f',V.reshape(-1,3),(GF[None]+np.arange(len(idx))[:,None,None]*m).reshape(-1,3),FLM,sharp=40,tone=np.repeat(FT[idx],m),heat=np.repeat(heat,m),dull=np.full(len(idx)*m,step(p,.42,.54))))
gl=bpy.data.lights.new('glow','POINT'); gl.color=(1.,.40,.015); gl.shadow_soft_size=1.8; GLOW=ob('glow',gl,tuple(GC))
GLOW.visible_camera=GLOW.visible_transmission=GLOW.visible_glossy=False      # it only lights the ground: seen through the glass it would be a white disc
# the hot glass lights the sand and stone under it, so it must not be shut inside its own shadow
blk=bpy.data.collections.new('not the glass')
for o_ in (bottle,shell): blk.objects.link(o_)
for x_ in blk.collection_objects: x_.light_linking.link_state='EXCLUDE'
GLOW.light_linking.blocker_collection=blk; GLOW.light_linking.receiver_collection=blk      # nor does it light its own skin, which would turn it pink
HI=area('glint',(-9,-12,17),tuple(GC),5,5,0.,(1.,.93,.84)); HI.visible_diffuse=False; HI.visible_transmission=False

# ---------- the light that comes through the bottle ----------
MAP=384
cimg=bpy.data.images.new('caustic',MAP,MAP,float_buffer=True); cimg.colorspace_settings.name='Non-Color'; STI.image=cimg
def caustic(level,res=1000):
    """follow the sun through the bottle: look along the light and note where each ray lands and what colour it has left"""
    fn=f'{CACHE}/c{int(round(level*100)):04d}_{int(round(SUND.y*1000))}_{int(round(SUND.z*1000))}.npy'
    if os.path.exists(fn): return np.load(fn)
    keep=(sc.camera,sc.render.resolution_x,sc.render.resolution_y,C.samples,C.use_denoising,sc.view_settings.view_transform,sc.view_settings.look,C.use_adaptive_sampling,C.pixel_filter_type,sc.world)
    vis={o:o.hide_render for o in sc.objects}; oldl=liquid.data; liquid.data=liquid_mesh(level); oldb=bottle.data; bottle.data=body(3.,0.,0.,1.,0.); bottle.data.materials.append(GLASS)
    for o in sc.objects: o.hide_render=o not in (bottle,liquid)
    bpy.ops.mesh.primitive_plane_add(size=300,location=(0,0,0)); tb=bpy.context.object
    wd=bpy.data.worlds.new('black'); sc.world=wd; wd.use_nodes=True; wd.node_tree.nodes['Background'].inputs[1].default_value=0
    target=Vector(BOT)+Vector((0,0,5))
    cd=bpy.data.cameras.new('s'); cd.type='ORTHO'; cd.ortho_scale=15; cd.clip_end=500; cc=ob('s',cd,target+SUND*60); cc.rotation_euler=(-SUND).to_track_quat('-Z','Y').to_euler(); sc.camera=cc
    sc.render.resolution_x=sc.render.resolution_y=res; C.samples=1; C.use_denoising=False; C.pixel_filter_type='BOX'; C.use_adaptive_sampling=False; sc.view_settings.view_transform='Raw'
    sw=[]
    for m,ior in ((GLASS,1.52),(SCENT.m,1.36)):
        t=m.node_tree; o_=[n for n in t.nodes if n.type=='OUTPUT_MATERIAL'][0]; b=t.nodes.new('ShaderNodeBsdfRefraction'); b.inputs['Color'].default_value=(1,1,1,1); b.inputs['IOR'].default_value=ior; b.inputs['Roughness'].default_value=0
        was=o_.inputs[0].links[0].from_socket; t.links.new(b.outputs[0],o_.inputs[0]); sw.append((t,o_,was,b))
    vol=SCENT.out.inputs['Volume'].links[0].from_socket
    got=[]
    for k in (0,1):
        q=G('probe',False); e=q.n('Emission')
        if k==0:
            mp=q.n('Mapping'); q.l(q.pos(),mp.inputs[0]); mp.inputs['Location'].default_value=(.5,.5,.5); mp.inputs['Scale'].default_value=(1/80,1/80,0); q.l(mp.outputs[0],e.inputs[0])
            SCENT.t.links.remove(SCENT.out.inputs['Volume'].links[0])
        else: SCENT.t.links.new(vol,SCENT.out.inputs['Volume'])
        q.l(e.outputs[0],q.out.inputs[0]); tb.data.materials.clear(); tb.data.materials.append(q.m)
        s_=sc.render.image_settings; s_.file_format='OPEN_EXR'; s_.color_depth='32'; sc.render.filepath=f'{CACHE}/probe.exr'; bpy.ops.render.render(write_still=True); s_.file_format='PNG'; s_.color_depth='8'
        im=bpy.data.images.load(f'{CACHE}/probe.exr'); a=np.empty(res*res*4,np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im); got.append(a.reshape(-1,4)[:,:3].copy())
    for t,o_,was,b in sw: t.links.new(was,o_.inputs[0]); t.nodes.remove(b)
    (sc.camera,sc.render.resolution_x,sc.render.resolution_y,C.samples,C.use_denoising,sc.view_settings.view_transform,sc.view_settings.look,C.use_adaptive_sampling,C.pixel_filter_type,sc.world)=keep
    R_=np.array((-SUND).to_track_quat('-Z','Y').to_matrix()); bpy.data.objects.remove(tb); bpy.data.objects.remove(cc)
    for o,v in vis.items(): o.hide_render=v
    liquid.data=oldl; bottle.data=oldb
    pos,thr=got; xy=(pos[:,:2]-.5)*80; th=np.clip(thr,0,1)
    yy,xx=np.mgrid[0:res,0:res]; px=((xx.ravel()+.5)/res-.5)*15; py=((yy.ravel()+.5)/res-.5)*15
    O=np.array(target)+px[:,None]*R_[:,0]+py[:,None]*R_[:,1]; S=np.array(SUND); straight=O-S*(O[:,2:]/S[2])
    # only rays that met the glass: the others land where a straight line would take them
    hit=(np.hypot(*(straight[:,:2]-xy).T)>.03)&(np.abs(pos[:,2]-.5)<.01)
    cell=CA/MAP; out=np.zeros((MAP,MAP,3)); I=((xy[hit]-BOT[:2]+CO+CA/2)/cell).astype(int); k=((I>=0)&(I<MAP)).all(1); w=(15/res)**2/S[2]/cell**2
    for ch in range(3): np.add.at(out[...,ch],(I[k][:,1],I[k][:,0]),th[hit][k][:,ch]*w)
    np.save(fn,out.astype(np.float32)); return out
def soften(a,s):
    r=int(3*s)+1; k=np.exp(-np.arange(-r,r+1)**2/(2*s*s)); k/=k.sum(); f=lambda v:np.convolve(v,k,'same')
    return np.apply_along_axis(f,1,np.apply_along_axis(f,0,a))
def lay_caustic(level,strength,pour):
    a=caustic(level); a=soften(np.minimum(a,12.),1.6)*arg('caus',1.3); a=a/(1+.22*a)
    HONEY=np.array((1.,.47,.035))
    a=(a@np.array((.3,.6,.1)))[...,None]*HONEY*1.25*(SUNP*SUND.z/math.pi)*SUNC[0]           # one colour, so no green or rainbow edge
    # the body of scent is a lens: a long tongue of gold runs away from the sun, longer as the sun sinks
    yy,xx=np.mgrid[0:MAP,0:MAP]; X=(xx+.5)/MAP*CA-CA/2-CO[0]; Y=(yy+.5)/MAP*CA-CA/2-CO[1]     # from the bottle
    d=np.array((-SUND.x,-SUND.y)); d/=np.linalg.norm(d); al=X*d[0]+Y*d[1]; ac=X*d[1]-Y*d[0]
    L=(level+1.2)/(SUND.z/math.hypot(SUND.x,SUND.y))*(.35+.65*pour)
    w=1.0+.085*np.clip(al,0,None)
    tongue=(np.exp(-(ac/w)**4)*.22+np.exp(-(ac/(w*.30))**2)*.34+np.exp(-((np.abs(ac)-w*.78)/.22)**2)*.20)
    for off_,f_,wd_ in ((-.55,.23,.07),(-.18,.37,.05),(.27,.29,.06),(.62,.19,.08)):   # the bright threads a faceted bottle throws
        tongue+=np.exp(-((ac-off_*w-.16*np.sin(al*f_*3+off_*9)-.07*np.sin(al*1.7+off_*5))/wd_)**2)*.70
    tongue*=nsmooth((al-1.2)/2.2)*(1-nsmooth((al-L*.62)/(L*.55+.1)))*np.clip((level-LO)/1.2,0,1)
    a=a+tongue[...,None]*np.array((1.35,.62,.015))*arg('gold',1.15)
    cimg.pixels.foreach_set(np.concatenate([a,np.ones((MAP,MAP,1))],-1).astype(np.float32).ravel()); cimg.update()
    STG.b.inputs['Emission Strength'].default_value=strength

# ---------- camera: time, look at (x,y,z), distance, height angle, side angle, shift x, shift y, blur size, lens ----------
hx,hy=float(HERO[0]),float(HERO[1]); bx,by=float(BOT[0]),float(BOT[1])
KD=[(0.00, hx,hy,HZ,     2.6, 13,-22, -.17, 0.00, .085, 90),
    (0.14, hx,hy,HZ,     3.3, 15,-13, -.17, 0.00, .085, 90),
    (0.25, hx+.6,hy+1.5,HZ+.1,  12, 17, -4, -.15, 0.00, .16, 70),
    (0.34, -2.6,-10.5,2.8, 33, 16,  2, -.12, 0.00, .25, 62),
    (0.45, .2,-2.5,6.0,   45, 12,  7, -.16, 0.00, .25, 62),
    (0.55, bx,by,8.2,     42,  9,  5, -.19, 0.00, .28, 68),
    (0.68, bx,by,6.6,     50, 10, -6, -.18, 0.00, .28, 70),
    (0.82, bx,by,5.6,     68, 13,-11, -.17, 0.00, .26, 60),
    (0.90, bx,by,5.4,     61, 12, -5, -.18, 0.00, .28, 64),
    (1.00, bx-.3,by,4.5,  53, 12.5,3, -.19, 0.00, .34, 70)]
KM=[(0.00, hx,hy,HZ,     3.0, 14,-22, 0.0, -.11, .085, 90),
    (0.14, hx,hy,HZ,     3.8, 16,-13, 0.0, -.11, .085, 90),
    (0.25, hx+.6,hy+1.5,HZ+.1,  13, 19, -4, 0.0, -.09, .16, 70),
    (0.34, -2.4,-10.5,3.0, 39, 18,  2, 0.0, -.05, .25, 62),
    (0.45, .2,-2.5,6.2,   52, 13,  7, 0.0, -.04, .25, 62),
    (0.55, bx-1,by,8.2,   48,  9,  5, 0.0, -.05, .28, 68),
    (0.68, bx-.8,by,6.8,  54, 10, -6, 0.0, -.05, .28, 68),
    (0.82, bx,by,5.6,     66, 13,-11, 0.0, -.06, .26, 60),
    (0.90, bx,by,5.6,     60, 12, -5, 0.0, -.08, .28, 64),
    (1.00, bx,by,4.3,     52, 12,  3, 0.0, -.11, .34, 70)]
cd=bpy.data.cameras.new('cam'); cam=ob('cam',cd); sc.camera=cam; cd.dof.use_dof=True; cd.dof.aperture_blades=9; cd.clip_end=6000; cd.clip_start=.05
def keyed(K,p):
    """a smooth curve through the keys that never overshoots"""
    K=np.array(K,float); K[:,4]=np.log(K[:,4]); t=K[:,0]; i=int(np.clip(np.searchsorted(t,p,'right')-1,0,len(t)-2)); h=np.diff(t); d=np.diff(K[:,1:],axis=0)/h[:,None]; m=np.zeros_like(K[:,1:])
    for j in range(1,len(t)-1):
        a,b=d[j-1],d[j]; w1,w2=2*h[j]+h[j-1],h[j]+2*h[j-1]; ok=a*b>0; m[j]=np.where(ok,(w1+w2)/(w1/np.where(ok,a,1)+w2/np.where(ok,b,1)),0)
    u=(p-t[i])/h[i]; v=(2*u**3-3*u*u+1)*K[i,1:]+(u**3-2*u*u+u)*h[i]*m[i]+(-2*u**3+3*u*u)*K[i+1,1:]+(u**3-u*u)*h[i]*m[i+1]
    v[3]=math.exp(v[3]); return v
def camera(p):
    x,y,z,dist,el,az,sx,sy,ap,lens=keyed(KM if TALL else KD,p)
    el,az=math.radians(el),math.radians(az); d=Vector((math.sin(az)*math.cos(el),-math.cos(az)*math.cos(el),math.sin(el))); L=Vector((x,y,z))
    cam.location=L+d*dist; cam.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler(); cd.shift_x,cd.shift_y=sx,sy; cd.lens=lens
    cd.dof.focus_distance=dist-(.05 if p<.2 else 0.); cd.dof.aperture_fstop=cd.lens*.0005/ap

# ---------- one moment of the film ----------
def set_sun(p):
    global SUND
    k=step(p,.815,1.0); SUND=SUN0.lerp(SUN1,k).normalized(); sun.rotation_euler=(-SUND).to_track_quat('-Z','Y').to_euler()
    sl.energy=SUNP*(1+.30*k); SKYDOT.inputs[1].default_value=SUND
def setup(p):
    set_sun(p); camera(p); SAND.node_tree.nodes['dusk'].outputs[0].default_value=step(p,.82,1.)
    CARD_L.data.energy=CARD_R.data.energy=.001+380*step(p,.74,.84); RIM_.data.energy=.001+900*step(p,.80,.96)
    # the first grain: it lies, lifts with the rest, waits beside the hot glass and comes down last on to the neck
    x,y,z,hs=hero_at(p); bob=step(p,.46,.56)*(1-step(p,.80,.87))
    hero.location=(x,y,z+math.sin(p*46)*.22*bob); hero.scale=(hs,hs,hs*(1-.07*step(p,.9,.945))); hero.hide_render=False
    turn=(1-step(p,.262,.945)); hero.rotation_euler=(.12+turn*7.2,-.05+turn*3.6,.6+turn*9.)
    if p<=.262: hero.rotation_euler=(.35,-.2,.6+p*1.1)
    JEW.node_tree.nodes['heat'].outputs[0].default_value=.02+2.4*step(p,.27,.33)*(1-step(p,.40,.52))+1.1*step(p,.40,.52)*(1-step(p,.84,.95))
    JL.hide_render=p>.33; JL.data.energy=3.0*(1-step(p,.2,.33))+.001; BOUNCE.hide_render=p>.33; BOUNCE.data.energy=38*(1-step(p,.2,.33))+.001
    set_flight(p); set_veil(p)
    got=float(np.mean(nsmooth((p-T0-DUR*.86)/(DUR*.3))))
    bottle.hide_render=got<.004
    m=float(np.clip(keyshape([(0,0),(.55,0),(.615,.85),(.665,1.55),(.72,2.3),(.785,3.),(1,3.)],np.array(p)),0,3))
    u=min(1,max(0,(p-.585)/.232)); heat=1-(u*.6+smooth(u)*.4)        # one long even cooling
    spin=(1-step(p,.56,.80))**1.4*-3.4
    cav=step(p,.615,.70)                                                   # blown while it is still too bright to see into
    if not bottle.hide_render:
        me=body(m,heat,spin,cav,p); me.materials.append(GLASS); swap(bottle,me)
        k=got**(1/2.4) if m==0 else 1.
        c=Vector((0,0,8.6)); bottle.scale=(k,)*3; bottle.location=tuple(Vector(BOT)+c*(1-k))
    GLASS.node_tree.nodes['heat'].outputs[0].default_value=heat
    GLOW.data.energy=max(.001,13000*got*heat**1.3); GLOW.location=(bx-.5,by-2.5,keyshape([(0,4.4),(1,3.0),(2,2.6),(3,2.6)],np.array(m)))
    HI.data.energy=max(.001,650*got*max(heat,.55*step(p,.66,.72)*(1-step(p,.80,.88)))); HI.location=(-9+16*step(p,.55,.82),-12,17)
    lv=step(p,.805,.915); level=lerp(LO+.2,FULL,lv); liquid.hide_render=lv<=0
    if lv>0: swap(liquid,liquid_mesh(level))
    c=step(p,.785,.845); collar.hide_render=p<.785; collar.location=(bx,by,(1-c)**1.5*10)
    shell.hide_render=p<.79
    if not shell.hide_render and len(shell.data.vertices)==0: me=body(3.,0.,0.,0.,0.); me.materials.append(BLOCK); swap(shell,me)
    sc.view_settings.exposure=arg('ex',0.)-.75*got*smooth(heat*1.4-.15)          # the eye closes down for the bright thing, and its own light shows on the ground
    bottle.visible_shadow=p<.79; liquid.visible_shadow=False
    on=step(p,.79,.845)
    if on>0:
        lay_caustic(round(lerp(2.6,FULL,round(lv*4)/4),2),on,step(p,.84,.97))
    else: STG.b.inputs['Emission Strength'].default_value=0.

# edge lights and pale cards: they belong to the bottle. On the sand they made a white patch
prod=bpy.data.collections.new('product')
for o_ in (bottle,liquid,collar,hero): prod.objects.link(o_)
CARD_L=area('card left',(-11,0,6),(3,3,4.5),5,16,420,(1.,.86,.66))
CARD_R=area('card right',(17,1,6),(3,3,4.5),5,16,330,(1.,.90,.76))
RIM_=area('warm rim',(-7,12,7),(3,3,4.5),2.0,18,900,(1.,.55,.18))
for o_ in (STRIP,LINE,KICK,CARD_L,CARD_R,RIM_): o_.light_linking.receiver_collection=prod
def frames():
    s=arg('frames','all')
    if s=='all': return range(N)
    if ':' in s: return range(*map(int,s.split(':')))
    return [int(x) for x in s.split(',')]
os.makedirs(OUT,exist_ok=True)
if '--track' in argv:                                                                         # where the first grain is on screen
    from bpy_extras.object_utils import world_to_camera_view as wcv
    for f in frames():
        p=f/(N-1); camera(p); bpy.context.view_layer.update(); v=wcv(sc,cam,Vector(hero_at(p)[:3])); t_=wcv(sc,cam,Vector((BOT[0],BOT[1],10.4))); b_=wcv(sc,cam,Vector((BOT[0],BOT[1],0))); l_=wcv(sc,cam,Vector((BOT[0]-3.5,BOT[1],4))); print('AT',f,'grain',round(v.x,2),round(1-v.y,2),'bottle top',round(1-t_.y,2),'base',round(1-b_.y,2),'left',round(l_.x,2))
    sys.exit()
for f in frames():
    fn=f'{OUT}/f{f:03d}.png'
    if os.path.exists(fn) and '--over' not in argv: continue
    t0=time.time(); setup(f/(N-1)); t1=time.time(); sc.render.filepath=os.path.abspath(fn); bpy.ops.render.render(write_still=True)
    print('FRAME',f,round(t1-t0,1),round(time.time()-t1,1),flush=True)
