# First light. One Blender scene, every shape made in code: a bean that roasts, a hundred that fall and break, a bed that blooms, a cup.
# Needs: pip install bpy numpy (Blender 5.3 as a module). Run it from this folder. The first run cuts the beans into shards and
# follows the sun through the cup, and keeps both in ./cache (about a minute).
#   python scene.py --frames all --out raw/d --w 1280 --h 720 --spp 12       the film, 120 pictures. Finished ones are skipped
#   python scene.py --frames all --out raw/m --w 576 --h 1024 --spp 12       the film again, framed for phones
#   python scene.py --heap 1 --out raw/heap --w 960 --h 720 --spp 12         the three pictures of roasted beans
#   python scene.py --track 1 --out raw/d --w 1280 --h 720                   where the cup is on screen, for CUP in index.html
# Then: python grade.py raw/d frames/d 84       a light print grade, and WebP (needs pillow and ffmpeg)
import bpy, bmesh, math, sys, os, time
import numpy as np
from mathutils import Vector, Matrix, Euler
argv=sys.argv[1:]
def arg(n,d): return type(d)(argv[argv.index('--'+n)+1]) if '--'+n in argv else d
def smooth(t): t=max(0.,min(1.,t)); return t*t*(3-2*t)
def lerp(a,b,t): return a+(b-a)*t
def step(p,a,b): return smooth((p-a)/(b-a))
class G:
    """a small helper to write materials as sums"""
    def __init__(s,name):
        s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.t.nodes.clear(); s.out=s.n('OutputMaterial'); s.b=s.n('BsdfPrincipled'); s.l(s.b.outputs[0],s.out.inputs[0])
    def n(s,k,**kw):
        x=s.t.nodes.new('ShaderNode'+k)
        for a,v in kw.items(): setattr(x,a,v)
        return x
    def l(s,a,b): s.t.links.new(a,b)
    def put(s,k,v):
        i=s.b.inputs[k]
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
    def attr(s,name,kind='Fac',where='GEOMETRY'): x=s.n('Attribute',attribute_name=name,attribute_type=where); return x.outputs[kind]
    def value(s,name): x=s.n('Value'); x.name=name; return x.outputs[0]
    def obj(s,scale=(1,1,1),spread=0,src='Object'):
        tc=s.n('TexCoord'); mp=s.n('Mapping'); s.l(tc.outputs[src],mp.inputs[0]); mp.inputs['Scale'].default_value=scale
        if spread:
            r=s.attr('rnd'); cb=s.n('CombineXYZ')
            for i,k in enumerate((1,1.7,2.3)): s.l(s.math('MULTIPLY',r,spread*k),cb.inputs[i])
            s.l(cb.outputs[0],mp.inputs[1])
        return mp.outputs[0]
    def pos(s): return s.n('NewGeometry').outputs['Position']
    def scale(s,v,k): m=s.n('Mapping'); s.l(v,m.inputs[0]); m.inputs['Scale'].default_value=k; return m.outputs[0]
    def noise(s,vec,scale,detail=4,rough=.55,dist=0,out=0,ridge=False):
        x=s.n('TexNoise'); s.l(vec,x.inputs['Vector'])
        if ridge: x.noise_type='RIDGED_MULTIFRACTAL'
        for k,v in(('Scale',scale),('Detail',detail),('Roughness',rough),('Distortion',dist)): x.inputs[k].default_value=v
        return x.outputs[out]
    def voro(s,vec,scale,feature='F1',rnd=1.): x=s.n('TexVoronoi',feature=feature); s.l(vec,x.inputs['Vector']); x.inputs['Scale'].default_value=scale; x.inputs['Randomness'].default_value=rnd; return x.outputs[0]
    def ramp(s,f,stops):
        x=s.n('ValToRGB'); s.l(f,x.inputs[0]); e=x.color_ramp.elements
        while len(e)<len(stops): e.new(.5)
        for i,(p,col) in enumerate(stops): e[i].position=p; e[i].color=(*(col if isinstance(col,tuple) else (col,)*3),1)
        return x.outputs[0]
    def fit(s,x,a,b,c=0.,d=1.): m=s.n('MapRange'); s.l(x,m.inputs[0]); [m.inputs[i+1].__setattr__('default_value',v) for i,v in enumerate((a,b,c,d))]; return m.outputs[0]
    def mix(s,f,a,b,blend='MIX'):
        x=s.n('Mix',data_type='RGBA',blend_type=blend)
        for i,v in((0,f),(6,a),(7,b)):
            if hasattr(v,'links'): s.l(v,x.inputs[i])
            else: x.inputs[i].default_value=v if i==0 else (*v,1)
        return x.outputs[2]
    def bump(s,*layers):
        prev=None
        for h,strength,dist in layers:
            x=s.n('Bump'); s.l(h,x.inputs['Height']); x.inputs['Distance'].default_value=dist
            if hasattr(strength,'links'): s.l(strength,x.inputs['Strength'])
            else: x.inputs['Strength'].default_value=strength
            if prev: s.l(prev,x.inputs['Normal'])
            prev=x.outputs[0]
        s.l(prev,s.b.inputs['Normal']); return prev
# value noise on numpy points
def _h(i,j,k,seed): n=(i*374761393+j*668265263+k*2147483647+seed*1274126177)&0xffffffff; n=((n^(n>>13))*1274126177)&0xffffffff; return ((n^(n>>16))&0xffff)/65535.
def vnoise(P,seed=0):
    P=np.asarray(P,np.float64); I=np.floor(P).astype(np.int64); f=P-I; f=f*f*f*(f*(f*6-15)+10); r=0
    for a in(0,1):
        for b in(0,1):
            for c in(0,1): r=r+_h(I[:,0]+a,I[:,1]+b,I[:,2]+c,seed)*(f[:,0] if a else 1-f[:,0])*(f[:,1] if b else 1-f[:,1])*(f[:,2] if c else 1-f[:,2])
    return r*2-1
def fbm(P,seed=0,o=4,g=.5):
    r=0; a=1; P=np.asarray(P)
    for i in range(o): r=r+a*vnoise(P*2**i+i*7.3,seed+i); a*=g
    return r
def ridge(P,seed=0,o=3): 
    r=0; a=1; P=np.asarray(P)
    for i in range(o): r=r+a*(1-np.abs(vnoise(P*2**i+i*3.7,seed+i)))**2; a*=.5
    return r/1.75
_ico={}
def ico(k):
    if k not in _ico:
        bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=k,radius=1); V=np.array([v.co for v in bm.verts]); F=np.array([[v.index for v in f.verts] for f in bm.faces]); bm.free(); V/=np.linalg.norm(V,axis=1)[:,None]; _ico[k]=(V,F)
    return _ico[k]
def mesh(name,V,F,mat=None,flat=False,**at):
    me=bpy.data.meshes.new(name); V=np.asarray(V,np.float32); F=np.asarray(F,np.int32); n=F.shape[1]
    me.vertices.add(len(V)); me.vertices.foreach_set('co',V.ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index',F.ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start',np.arange(len(F),dtype=np.int32)*n)
    me.polygons.foreach_set('use_smooth',np.full(len(F),not flat)); me.update(calc_edges=True)
    for k,v in at.items(): me.attributes.new(k,'FLOAT','POINT').data.foreach_set('value',np.asarray(v,np.float32))
    if mat: me.materials.append(mat)
    return me
def ob(name,me,loc=(0,0,0)): o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o); o.location=loc; return o
def grid(n,m,wrap=True):
    i=np.arange(n*m).reshape(n,m); a=i[:-1] if wrap else i[:-1,:-1]
    if wrap: return np.stack([i[:-1],np.roll(i[:-1],-1,1),np.roll(i[1:],-1,1),i[1:]],-1).reshape(-1,4)
    return np.stack([i[:-1,:-1],i[:-1,1:],i[1:,1:],i[1:,:-1]],-1).reshape(-1,4)
def lathe(name,P,mat,seg=128,wob=None,flip=False):
    """turn an outline [(r,z)] round the z axis"""
    P=np.array(P,float); t=np.arange(seg)*2*np.pi/seg; r=np.repeat(P[:,:1],seg,1); z=np.repeat(P[:,1:],seg,1)
    if wob: r,z=wob(r,z,t[None])
    V=np.stack([r*np.cos(t),r*np.sin(t),z],-1).reshape(-1,3); F=grid(len(P),seg); return mesh(name,V,F[:,::-1] if flip else F,mat)
def fillet(P,n=6):
    out=[]
    for i,p in enumerate(P):
        f=p[2] if len(p)>2 else 0; q=np.array(p[:2],float)
        if f and 0<i<len(P)-1:
            a=np.array(P[i-1][:2],float)-q; b=np.array(P[i+1][:2],float)-q; la,lb=np.hypot(*a),np.hypot(*b); f=min(f,la*.48,lb*.48); a,b=q+a/la*f,q+b/lb*f
            for t in np.linspace(0,1,n): out.append((1-t)**2*a+2*t*(1-t)*q+t*t*b)
        else: out.append(q)
    return out
def dense(P,s=.1):
    out=[np.array(P[0],float)]
    for a,b in zip(P,P[1:]):
        a,b=np.array(a[:2],float),np.array(b[:2],float); k=max(1,int(np.ceil(np.hypot(*(b-a))/s)))
        for i in range(1,k+1): out.append(a+(b-a)*i/k)
    return out
# ---------- the bean ----------
def bean(U,seed=0,roast=0.,crack=0.):
    """a coffee seed from points on a unit sphere: domed back, flat face with a folded S-shaped crease. returns verts, crease, crack, skin masks"""
    R=np.random.default_rng(seed); a,b,h,d=.53*R.uniform(.92,1.07),.352*R.uniform(.92,1.07),.27*R.uniform(.9,1.1),.135*R.uniform(.85,1.1)
    x,y,z=U.T.copy(); s=seed*13.7
    if seed==0: a,b,h,d=.535,.385,.275,.14
    tap=R.uniform(-.10,.10); amp=R.uniform(.018,.045)*R.choice((-1,1)); ph=R.uniform(-.6,.6)
    r=np.sqrt(x*x+y*y); X=a*x; Y=b*y*(1+tap*x-.05*x*x)
    top=h*np.maximum(1-r**2.15,0)**.52; bot=-d*np.maximum(1-r**2.9,0)**.42
    Z=np.where(z>=0,top,bot); face=(z<0)*np.clip((-Z/d-.05)/.5,0,1)
    # low lumps: no two are the same
    N=U*np.array((1.,1.,1.)); P=np.stack([X,Y,Z],1); lump=fbm(U*1.5+s,seed,3); P+=N*(lump*.020)[:,None]
    # the crease: two lips rolling into a slit that wanders like an S
    c=amp*np.sin(x*3.3+ph)+.010*vnoise(np.stack([x*4+s,0*x,0*x],1),seed+3)+.004*vnoise(np.stack([x*17+s,0*x,0*x],1),seed+4)
    q=np.abs(Y-c); w=(.013+.004*roast+.016*crack)*(1+.45*vnoise(np.stack([x*5+s,0*x+5,0*x],1),seed+5)); ends=np.clip((1.02-np.abs(x))/.10,0,1); ends=ends*ends*(3-2*ends)
    side=np.clip(-z*6+.55,0,1)                                                    # the slit wraps a little way over each tip
    roll=(.050*np.exp(-(q/.085)**1.05)+.022*np.exp(-(q/.20)**2))*(1+.35*vnoise(np.stack([x*3+s,0*x+9,0*x],1),seed+6)); slit=.085*np.exp(-(q/w)**2.2)
    P[:,2]+=(roll*face+slit*side)*ends*(1-.25*roast)
    P[:,1]+=np.sign(Y-c)*.018*np.exp(-((q-.05)/.045)**2)*face*ends*(-1)*.6
    crease=np.exp(-(q/(w*1.5))**2)*side*ends
    # skin: fine folds across the bean, tighter after roasting
    st=np.array((2.2,5.5,5.5)); f=ridge(P*st*1.9+s,seed+9,3); P-=N*((f-.5)*(.0015+.0045*roast*roast))[:,None]; P+=N*(fbm(P*(3.2,6,6)+s,seed+15,2)*.0052)[:,None]
    g=fbm(P*(9,16,16)+s,seed+12,3); P+=N*(g*.0022*(1+.6*roast))[:,None]
    # first crack: short tears that open near the crease and across the back
    cr=np.zeros(len(x))
    if crack>0:
        v=np.abs(fbm(P*(2.6,4.8,4.8)+s+3,seed+21,3)); m=np.clip((vnoise(P*2.1+s+9,seed+30)-.12)/.3,0,1); cr=np.clip(1-v/(.05*crack+1e-4),0,1)*m; P-=N*(cr*.030*crack)[:,None]
    swell=1+.17*step(roast,.35,.85)+.0*crack; P*=np.array((1+.6*(swell-1),swell,1+1.25*(swell-1)))
    return P,crease,cr,f
def bean_material(name='bean'):
    """colour follows one number, the roast, from 0 (raw) to 1 (dark brown)"""
    g=G(name); o=g.obj(spread=31); w=g.obj((1,2.2,2.2),31); ro=g.attr('roast','Fac','OBJECT'); lo=g.attr('roast'); ro=g.math('ADD',ro,lo)
    cr,ck,fold=g.attr('crease'),g.attr('crack'),g.attr('fold')
    cloud=g.noise(w,3.2,5,.6,.4); fine=g.noise(w,34,4,.65); speck=g.noise(o,95,2,.6)
    k=g.math('ADD',ro,g.math('ADD',g.math('MULTIPLY',g.math('SUBTRACT',cloud,.5),.14),g.math('MULTIPLY',g.math('SUBTRACT',fold,.55),-.10)),clamp=True)
    col=g.ramp(k,[(0,(.375,.405,.262)),(.10,(.40,.405,.225)),(.24,(.50,.375,.125)),(.38,(.41,.245,.085)),(.54,(.235,.105,.034)),(.72,(.108,.038,.0125)),(.88,(.050,.0185,.0075)),(1,(.028,.0115,.0055))])
    tone=g.math('ADD',.73,g.math('ADD',g.math('MULTIPLY',fine,.42),g.math('MULTIPLY',speck,.14))); col=g.mix(1.,col,g.mix(tone,(0,0,0),(1,1,1)),'MULTIPLY')
    # silverskin: a papery film that is still stuck on in patches, and stays inside the crease
    sk=g.noise(w,2.4,6,.62,.7); film=g.math('MULTIPLY',g.fit(sk,.50,.60),g.fit(g.noise(w,9,5,.7),.36,.56)); raw=g.fit(ro,.45,.80,1.,0.); film=g.math('MULTIPLY',film,raw)
    fib=g.noise(g.obj((3,26,26),31),3.2,4,.65); chaff=g.ramp(ro,[(0,(.60,.55,.40)),(.35,(.62,.47,.27)),(.7,(.40,.24,.11)),(1,(.30,.165,.075))]); chaff=g.mix(fib,g.mix(.45,chaff,(.03,.018,.008)),chaff)
    col=g.mix(g.math('MULTIPLY',film,.56),col,g.ramp(ro,[(0,(.74,.71,.585)),(.4,(.70,.54,.32)),(.7,(.42,.26,.13))]))
    slot=g.fit(cr,.12,.62); gap=g.math('MULTIPLY',g.fit(cr,.80,.97),g.fit(g.noise(g.obj((1,.2,.2),31),7,4,.7),.40,.62)); col=g.mix(slot,col,g.mix(gap,chaff,g.mix(.8,chaff,(.03,.016,.007))))
    col=g.mix(g.math('MULTIPLY',ck,.85),col,g.ramp(ro,[(.5,(.40,.22,.085)),(1,(.15,.07,.028))]))
    g.col=col; g.put('Base Color',col)
    oil=g.fit(ro,.70,1.); patch=g.fit(g.noise(o,4.5,3,.6),.42,.62)
    r=g.math('ADD',g.fit(ro,0,.6,.50,.60),g.math('MULTIPLY',g.math('SUBTRACT',fine,.5),.35)); r=g.math('SUBTRACT',r,g.math('MULTIPLY',film,.13)); r=g.math('SUBTRACT',r,g.math('MULTIPLY',oil,g.math('MULTIPLY_ADD',patch,.13,.13))); r=g.math('ADD',r,g.math('MULTIPLY',slot,.3)); g.put('Roughness',r)
    g.set(IOR=1.47,Coat_Weight=0.,Coat_Roughness=.22); g.put('Coat Weight',g.math('MULTIPLY',g.math('MULTIPLY',oil,.35),g.math('SUBTRACT',1,slot)))
    g.b.subsurface_method='RANDOM_WALK'; g.b.inputs['Subsurface Radius'].default_value=(1,.72,.30); g.b.inputs['Subsurface Scale'].default_value=.07; g.put('Subsurface Weight',g.math('MULTIPLY',g.fit(ro,.10,.75,.75,0.),g.math('SUBTRACT',1,slot)))
    pit=g.voro(o,46); wr=g.noise(g.obj((1,1.7,1.7),31),15,5,.62,.3); g.bump((wr,g.fit(ro,0,.6,.70,.80),.018),(fine,.55,.008),(speck,.35,.0025),(film,.9,.007),(g.math('MULTIPLY',fib,slot),.9,.02))
    return g.m
HERE=os.path.dirname(os.path.abspath(__file__)); CACHE=os.path.join(HERE,'cache'); os.makedirs(CACHE,exist_ok=True)
W,H,SPP=arg('w',960),arg('h',540),arg('spp',16); OUT=arg('out','look'); N=120; TALL=H>W
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; sc.render.engine='CYCLES'; c=sc.cycles; c.device='CPU'; c.samples=SPP; c.use_adaptive_sampling=True; c.adaptive_threshold=arg('thr',.035); c.adaptive_min_samples=6
c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.max_bounces=12; c.diffuse_bounces=2; c.glossy_bounces=4; c.transmission_bounces=12; c.transparent_max_bounces=24; c.volume_bounces=0; c.caustics_reflective=c.caustics_refractive=False; c.sample_clamp_indirect=3; c.use_light_tree=False
sc.render.resolution_x,sc.render.resolution_y=W,H; sc.render.use_persistent_data=False; sc.view_settings.view_transform=arg('vt','Khronos PBR Neutral'); sc.view_settings.look='None'; sc.view_settings.exposure=arg('ex',0.)
rng=np.random.default_rng(11)
# ---------- places, in centimetres. Everything happens on one line, straight down ----------
Z0=46.; ZBREAK=34.; RIM=24.4; TIP=16.2; BED=22.2; CUP=0.
def rcone(z): return .55+(z-TIP)*.615                                                 # inside of the dripper
SUND=Vector((.86,.19,.46)).normalized()
SUNC=np.array((1,.84,.64)); SUNP=arg('sun',6.2)
def area(name,loc,target,sx,sy,power,col,glossy=True):
    l=bpy.data.lights.new(name,'AREA'); l.shape='RECTANGLE'; l.size=sx; l.size_y=sy; l.energy=power; l.color=col; o=ob(name,l,loc); o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=False; o.visible_glossy=glossy; return o
sl=bpy.data.lights.new('sun','SUN'); sl.energy=SUNP; sl.color=tuple(SUNC); sl.angle=math.radians(1.6); so=ob('sun',sl); so.rotation_euler=(-SUND).to_track_quat('-Z','Y').to_euler()
RIG=[area('left',(-26,-22,14),(0,0,0),30,42,2100,(.96,.97,1)),area('back',(12,26,12),(0,0,0),5,26,1500,(1,.93,.82)),area('front',(8,-34,22),(0,0,0),26,10,900,(1,.96,.9))]; TOPL=area('top',(-2,7,BED+22),(0,0,BED),9,9,1.,(1,.95,.87)); RIG0=[o.location.copy() for o in RIG]
wd=bpy.data.worlds.new('w'); sc.world=wd; wd.use_nodes=True; wd.node_tree.nodes['Background'].inputs[0].default_value=(1,.93,.83,1); wd.node_tree.nodes['Background'].inputs[1].default_value=arg('amb',.42)
# ---------- the room: cream plaster with window light on it, far enough away to be soft ----------
g=G('wall'); P=g.pos(); q=g.n('SeparateXYZ'); g.l(P,q.inputs[0]); X,Z=q.outputs[0],q.outputs[2]
u=g.math('ADD',X,g.math('MULTIPLY',Z,.42)); n_=g.noise(P,.035,4,.6); fine=g.noise(P,.35,5,.65)
def band(x,a,b,s): return g.math('MULTIPLY',g.fit(x,a-s,a+s),g.fit(x,b-s,b+s,1.,0.))
bars=g.math('ADD',g.math('ADD',band(u,-6,14,2.4),band(u,18,38,2.4)),band(u,42,60,3.)); vert=g.math('MULTIPLY',g.math('ADD',band(Z,3,30,1.6),g.math('ADD',band(Z,34,58,2.6),band(Z,62,92,2.6))),1.)
leaf=g.fit(g.noise(g.obj((1,1,1.4)),.16,3,.55,1.2),.44,.56); light=g.math('MULTIPLY',g.math('MULTIPLY',bars,vert),g.math('MULTIPLY_ADD',leaf,.42,.58))
shade=g.mix(n_,(.70,.60,.475),(.79,.69,.56)); lit=g.mix(n_,(1.16,1.04,.84),(1.24,1.14,.95)); col=g.mix(light,shade,lit); col=g.mix(1.,col,g.mix(fine,(.94,.94,.94),(1.05,1.05,1.05)),'MULTIPLY')
e=g.n('Emission'); g.l(col,e.inputs[0]); e.inputs[1].default_value=arg('wall',1.); g.l(e.outputs[0],g.out.inputs[0]); bpy.ops.mesh.primitive_plane_add(size=1,location=(0,66,40),rotation=(math.pi/2,0,0)); wall=bpy.context.object; wall.scale=(300,220,1); wall.data.materials.append(g.m)
bpy.context.view_layer.objects.active=wall; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); wall.visible_diffuse=wall.visible_shadow=False
# ---------- table: pale ash boards ----------
def wood():
    g=G('table'); P=g.pos(); q=g.n('SeparateXYZ'); g.l(P,q.inputs[0]); x,y=q.outputs[0],q.outputs[1]; w=11.5; u=g.math('DIVIDE',g.math('ADD',y,4.2),w); row=g.math('FLOOR',u); fr=g.math('SUBTRACT',u,row)
    wn=g.n('TexWhiteNoise',noise_dimensions='1D'); g.l(row,wn.inputs['W']); r0=wn.outputs['Value']; off=g.math('MULTIPLY',r0,91.)
    cb=g.n('CombineXYZ'); g.l(g.math('ADD',g.math('MULTIPLY',x,.022),off),cb.inputs[0]); g.l(g.math('MULTIPLY',y,.30),cb.inputs[1]); g.l(off,cb.inputs[2]); ring=g.math('SINE',g.math('MULTIPLY',g.noise(cb.outputs[0],.8,2,.45,.2),60.)); ring=g.math('POWER',g.math('MULTIPLY_ADD',ring,.5,.5),3.)
    c2=g.n('CombineXYZ'); g.l(g.math('ADD',g.math('MULTIPLY',x,.16),off),c2.inputs[0]); g.l(g.math('MULTIPLY',y,5.),c2.inputs[1]); fib=g.noise(c2.outputs[0],2.2,6,.66); c3=g.n('CombineXYZ'); g.l(g.math('ADD',g.math('MULTIPLY',x,.6),off),c3.inputs[0]); g.l(g.math('MULTIPLY',y,16.),c3.inputs[1]); pore=g.fit(g.noise(c3.outputs[0],2.,2,.6),.60,.74)
    tone=g.math('ADD',g.math('ADD',g.math('MULTIPLY',ring,.34),g.math('MULTIPLY',fib,.66)),g.math('MULTIPLY',g.math('SUBTRACT',r0,.5),.16)); col=g.ramp(tone,[(.22,(.74,.63,.48)),(.5,(.64,.505,.355)),(.80,(.46,.325,.20))]); col=g.mix(g.math('MULTIPLY',pore,g.math('MULTIPLY_ADD',ring,.35,.12)),col,(.33,.20,.105))
    edge=g.math('MULTIPLY',g.math('MINIMUM',fr,g.math('SUBTRACT',1,fr)),w); gap=g.fit(edge,.02,.075,1.,0.); col=g.mix(g.math('MULTIPLY',gap,.85),col,(.10,.055,.028)); g.put('Base Color',col)
    g.put('Roughness',g.math('ADD',g.math('MULTIPLY_ADD',fib,-.22,.56),g.math('MULTIPLY',pore,.2))); h=g.math('SUBTRACT',g.math('ADD',g.math('MULTIPLY',fib,.4),g.math('MULTIPLY',ring,.12)),g.math('ADD',g.math('MULTIPLY',gap,3.),g.math('MULTIPLY',pore,.35))); g.bump((h,.55,.05)); g.set(Specular_IOR_Level=.4); g.col=col; return g
T=wood()
# the light that comes through the cup and the coffee, worked out by caustic() below and laid on the table
CA=20.; ti=T.n('TexImage'); ti.extension='CLIP'; ti.interpolation='Cubic'; m_=T.n('Mapping'); T.l(T.pos(),m_.inputs[0]); m_.inputs['Location'].default_value=(.5+7./CA,.5+3./CA,0); m_.inputs['Scale'].default_value=(1/CA,1/CA,1); T.l(m_.outputs[0],ti.inputs[0])
em=T.mix(1.,T.col,ti.outputs[0],'MULTIPLY'); T.l(em,T.b.inputs['Emission Color']); T.b.inputs['Emission Strength'].default_value=0.
bpy.ops.mesh.primitive_plane_add(size=1,location=(0,-6,0)); tb=bpy.context.object; tb.scale=(260,92,1); tb.data.materials.append(T.m)
# ---------- cup: clear glass, solid foot, one loop handle ----------
CH=7.6
def ro(z): return 2.75+1.15*max(0,z/CH)**.62
def ri(z): return ro(z)-.24-.05*max(0,1-z/CH)
def refr(): g=G('glass'); g.set(Base_Color=(.985,.995,.985),Roughness=0.,IOR=1.5,Transmission_Weight=1.); return g.m
GLASS=refr(); FL=1.15
def cup_inner(top): return [(ri(z),z) for z in np.linspace(top,FL+.75,26)]+[(ri(FL+.75)-.9+.9*math.cos(t),FL+.75-.75*math.sin(t)) for t in np.linspace(0,math.pi/2,10)[1:]]+[(.8,FL),(.001,FL)]
prof=[(.001,.12),(1.95,.12),(2.2,.03),(2.4,0),(2.55,.02),(2.68,.10),(2.76,.24)]+[(ro(z),z) for z in np.linspace(.45,CH-.14,30)]; a_,b_=ro(CH-.14),ri(CH-.14); m1,h1=(a_+b_)/2,(a_-b_)/2; prof+=[(m1+h1*math.cos(t),CH-.14+h1*math.sin(t)) for t in np.linspace(0,math.pi,12)[1:-1]]+cup_inner(CH-.16)
cup=ob('cup',lathe('cup',prof,GLASS,160)); pts=[(3.25,0,6.35),(4.2,0,6.75),(5.35,0,6.2),(5.75,0,4.75),(5.2,0,3.2),(4.2,0,2.35),(3.0,0,2.2)]
def spline(K,n):
    K=[np.array(k,float) for k in K]; K=[2*K[0]-K[1]]+K+[2*K[-1]-K[-2]]; out=[]
    for i in range(1,len(K)-2):
        for t in np.linspace(0,1,n,endpoint=i==len(K)-3): a,b,c_,d=K[i-1:i+3]; out.append(.5*((2*b)+(-a+c_)*t+(2*a-5*b+4*c_-d)*t*t+(-a+3*b-3*c_+d)*t**3))
    return np.array(out)
path=spline(pts,12); V=[]; k=24
for i,p in enumerate(path):
    d=Vector(path[min(i+1,len(path)-1)]-path[max(i-1,0)]).normalized(); up=Vector((0,1,0)); s_=d.cross(up).normalized(); t=i/(len(path)-1); w_=.40+.12*abs(2*t-1)**4; k_=.27+.12*abs(2*t-1)**5
    V+=[tuple(Vector(p)+up*w_*math.cos(q)+s_*k_*math.sin(q)) for q in np.arange(k)*2*math.pi/k]
bm=bmesh.new(); vs=[bm.verts.new(v) for v in V]; [bm.faces.new([vs[j] for j in f]) for f in grid(len(path),k)]; bm.faces.new(vs[:k][::-1]); bm.faces.new(vs[-k:]); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); hm=bpy.data.meshes.new('h'); bm.to_mesh(hm); bm.free(); hm.polygons.foreach_set('use_smooth',[True]*len(hm.polygons)); hm.materials.append(GLASS); hd=ob('handle',hm)
md=cup.modifiers.new('b','BOOLEAN'); md.operation='UNION'; md.solver='EXACT'; md.object=hd; hd.hide_render=True; bpy.context.view_layer.update(); me=bpy.data.meshes.new_from_object(cup.evaluated_get(bpy.context.evaluated_depsgraph_get())); cup.modifiers.clear(); cup.data=me; me.set_sharp_from_angle(angle=math.radians(48)); bpy.data.objects.remove(hd)
HA=math.radians(arg('handle',-24)); cup.rotation_euler=(0,0,HA); cup.visible_shadow=False
g=G('block'); g.set(Base_Color=(0,0,0)); shell=ob('shell',cup.data.copy()); shell.data.materials.clear(); shell.data.materials.append(g.m); shell.rotation_euler=(0,0,HA); shell.visible_camera=shell.visible_diffuse=shell.visible_glossy=shell.visible_transmission=shell.visible_volume_scatter=False
# coffee: clear, but it drinks blue and green light. Thin edges stay amber
g=G('coffee'); g.set(Base_Color=(1,1,1),Roughness=0.,IOR=1.33,Transmission_Weight=1.); va=g.n('VolumeAbsorption'); va.inputs['Color'].default_value=(.74,.42,.05,1); DENS=va.inputs['Density']; DENS.default_value=arg('dens',2.1); g.l(va.outputs[0],g.out.inputs['Volume']); COFFEE=g
def coffee_mesh(z,ring=0.,t=0.):
    """the drink up to height z, with the little rise where it meets the glass"""
    R=ri(z)+.02; rr=np.linspace(0.001,1,40)**.7*R; top=[(r,z+.10*math.exp(-(R-r)/.10)+ring*.05*math.sin(r*7-t)*math.exp(-r*.9)) for r in rr]; P=top+[(ri(a)+.02,a) for a in np.linspace(z+.08,FL+.75,24)]+[(ri(FL+.75)-.9+.92*math.cos(a),FL+.75-.77*math.sin(a)) for a in np.linspace(0,math.pi/2,10)[1:]]+[(.8,FL-.02),(.001,FL-.02)]
    return lathe('coffee',P,COFFEE.m,128,flip=True)
drink=ob('drink',coffee_mesh(3.)); drink.visible_shadow=False
def caustic(z,res=1500):
    """follow the sun through the cup: look along the light and note where each ray lands and what colour it has left"""
    fn=f'{CACHE}/c{int(round(z*100)):04d}.npy'
    if os.path.exists(fn): return np.load(fn)
    keep=(sc.camera,sc.render.resolution_x,sc.render.resolution_y,c.samples,c.use_denoising,sc.view_settings.view_transform,sl.energy); vis={o:o.hide_render for o in sc.objects}
    for o in sc.objects: o.hide_render=o not in(cup,drink,tb)
    see=tb.visible_transmission; tb.visible_transmission=True
    cd=bpy.data.cameras.new('s'); cd.type='ORTHO'; cd.ortho_scale=15; cd.clip_end=500; cc=ob('s',cd,SUND*60+Vector((0,0,3.6))); cc.rotation_euler=(-SUND).to_track_quat('-Z','Y').to_euler(); sc.camera=cc; sc.render.resolution_x=sc.render.resolution_y=res; c.samples=1; c.use_denoising=False; pw=c.pixel_filter_type; c.pixel_filter_type='BOX'; cu=c.use_adaptive_sampling; c.use_adaptive_sampling=False; old=tb.data.materials[0]; wb=wd.node_tree.nodes['Background'].inputs[1]; w0=wb.default_value; wb.default_value=0
    sw=[]
    for m,ior in((GLASS,1.5),(COFFEE.m,1.33)):
        t=m.node_tree; o_=[n for n in t.nodes if n.type=='OUTPUT_MATERIAL'][0]; b=t.nodes.new('ShaderNodeBsdfRefraction'); b.inputs['Color'].default_value=(1,1,1,1); b.inputs['IOR'].default_value=ior; b.inputs['Roughness'].default_value=0; was=o_.inputs[0].links[0].from_socket; t.links.new(b.outputs[0],o_.inputs[0]); sw.append((t,o_,was,b))
    res_=[]; DENS.default_value=arg('cdens',.42)                              # real shadows of coffee are lit by many paths. A lighter drink here stands in for them
    for k in(0,1):
        q=G('probe'); e=q.n('Emission')
        if k==0: m=q.n('Mapping'); q.l(q.pos(),m.inputs[0]); m.inputs['Location'].default_value=(.5,.5,1); m.inputs['Scale'].default_value=(1/60,1/60,0); q.l(m.outputs[0],e.inputs[0])
        q.l(e.outputs[0],q.out.inputs[0]); tb.data.materials[0]=q.m
        if k==0: links=[(COFFEE.t,COFFEE.out.inputs['Volume'].links[0].from_socket)]; COFFEE.t.links.remove(COFFEE.out.inputs['Volume'].links[0])
        else: COFFEE.t.links.new(links[0][1],COFFEE.out.inputs['Volume'])
        s_=sc.render.image_settings; fm=s_.file_format; s_.file_format='OPEN_EXR'; s_.color_depth='32'; sc.render.filepath=f'{CACHE}/probe.exr'; bpy.ops.render.render(write_still=True); s_.file_format='PNG'; s_.color_depth='8'; im=bpy.data.images.load(f'{CACHE}/probe.exr'); a=np.empty(res*res*4,np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im); res_.append(a.reshape(-1,4)[:,:3])
    for t,o_,was,b in sw: t.links.new(was,o_.inputs[0]); t.nodes.remove(b)
    sc.camera,sc.render.resolution_x,sc.render.resolution_y,c.samples,c.use_denoising,sc.view_settings.view_transform,sl.energy=keep; DENS.default_value=arg('dens',2.1); c.pixel_filter_type=pw; c.use_adaptive_sampling=cu; tb.data.materials[0]=old; wb.default_value=w0
    for o,v in vis.items(): o.hide_render=v
    tb.visible_transmission=see
    bpy.data.objects.remove(cc); pos,thr=res_; ok=(pos[:,2]>.9)&(pos[:,2]<1.1); xy=(pos[ok,:2]-.5)*60; th=np.clip(thr[ok],0,1)
    # leave out rays that never met the cup: their landing place is where a straight line would take them
    yy,xx=np.mgrid[0:res,0:res]; U=cc_axes(); px=((xx.ravel()+.5)/res-.5)*15; py=((yy.ravel()+.5)/res-.5)*15; O=np.array((0,0,3.6))+px[:,None]*U[0]+py[:,None]*U[1]; S=np.array(SUND); str_=O-S*(O[:,2:]/S[2]); hit=np.hypot(*(str_[ok,:2]-xy).T)>.02; M=256; cell=CA/M; out=np.zeros((M,M,3)); I=((xy[hit]+np.array((7.,3.))+CA/2)/cell).astype(int); k=((I>=0)&(I<M)).all(1); area_=(15/res)**2/S[2]/cell**2
    for ch in range(3): np.add.at(out[...,ch],(I[k][:,1],I[k][:,0]),th[hit][k][:,ch]*area_)
    np.save(fn,out.astype(np.float32)); return out
def cc_axes(): R=(-SUND).to_track_quat('-Z','Y').to_matrix(); return np.array(R.col[0]),np.array(R.col[1])
def soften(a,s):
    r=int(3*s)+1; k=np.exp(-np.arange(-r,r+1)**2/(2*s*s)); k/=k.sum(); f=lambda v:np.convolve(v,k,'same'); return np.apply_along_axis(f,1,np.apply_along_axis(f,0,a))
cimg=bpy.data.images.new('caustic',256,256,float_buffer=True); cimg.colorspace_settings.name='Non-Color'; ti.image=cimg
LEV=[1.25,2.2,3.2,4.2,5.2]
FULL=5.2
def lay_caustic(z,k=1.):
    z=max(LEV[0],min(FULL,z)); CK="c%d_"%round(SUND.y*100); i=min(len(LEV)-2,max(j for j in range(len(LEV)) if LEV[j]<=z)); f=(z-LEV[i])/(LEV[i+1]-LEV[i]); q=[]
    for j in(i,i+1):
        if not os.path.exists(f'{CACHE}/c{int(round(LEV[j]*100)):04d}.npy'): old=drink.data; drink.data=coffee_mesh(LEV[j]); caustic(LEV[j]); drink.data=old
        q.append(caustic(LEV[j]))
    yy,xx=np.mgrid[0:256,0:256]; X_=(xx+.5)/256*CA-CA/2-7; Y_=(yy+.5)/256*CA-CA/2-3; S=np.array(SUND); hd_=S[:2]/np.hypot(*S[:2]); d_=X_*hd_[1]-Y_*hd_[0]; al=-(X_*hd_[0]+Y_*hd_[1]); hz=al*S[2]/np.hypot(*S[:2])      # the coffee itself is a round lens: a warm line of light down the middle of its shadow
    R_=np.vectorize(ri)(hz.clip(1.3,CH)); in_=np.clip((R_-np.abs(d_))/.35,0,1)*np.clip((hz-.9)/.5,0,1)*np.clip((z+.1-hz)/.35,0,1); glow=(in_*(.12+.34*np.exp(-(d_/(.70+.13*hz))**2)*np.clip(hz/3.,.25,1)))[...,None]*np.array((.66,.33,.055))
    a=glow*.95+soften(np.minimum(q[0]*(1-f)+q[1]*f,9.),1.3); s_=np.clip((a[...,:1]-a[...,2:])/(a[...,:1]+.02)*1.6-.3,0,1); a=a/(1+.55*a); a=a*(1-s_*np.array((.34,.46,.86))); a=a*SUNC*(SUNP*SUND.z/math.pi); cimg.pixels.foreach_set(np.concatenate([a,np.ones((256,256,1))],-1).astype(np.float32).ravel()); cimg.update(); T.b.inputs['Emission Strength'].default_value=k
# ---------- dripper, paper and stand ----------
g=G('ceramic'); P=g.obj(); n_=g.noise(P,1.1,3); g.set(Base_Color=(.86,.83,.775),Roughness=.16,IOR=1.5,Subsurface_Weight=.25,Subsurface_Scale=.12); g.bump((n_,.10,.05)); CER=g.m
wallz=np.linspace(RIM-.15,TIP+.25,34); inn=[(rcone(z),z) for z in wallz]; outp=[(rcone(z)+.42+.10*(z-TIP)/8,z) for z in wallz[::-1]]
prof=[(.52,TIP+.05),(.62,TIP-.02),(.86,TIP),(.98,TIP+.12),(1.05,TIP+.55),(1.6,TIP+.95,.3),(3.75,TIP+.98,.12),(3.85,TIP+1.10,.06),(3.8,TIP+1.24,.06),(2.35,TIP+1.42,.3)]+[(rcone(z)+.42,z) for z in np.linspace(TIP+2.2,RIM-.1,24)]+[(rcone(RIM)+.50,RIM+.02,.1),(rcone(RIM)+.40,RIM+.20,.1),(rcone(RIM)+.05,RIM+.16,.1)]+inn+[(.50,TIP+.18)]
drip=ob('dripper',lathe('dripper',dense(fillet(prof),.25),CER,160))
g=G('paper'); P=g.obj(); fb=g.noise(P,9,5,.7); g.put('Base Color',g.mix(fb,(.80,.72,.585),(.90,.84,.725))); g.set(Roughness=.95); wetz=g.value('wet'); q=g.n('SeparateXYZ'); g.l(P,q.inputs[0]); wl=g.math('SUBTRACT',g.math('ADD',wetz,g.math('MULTIPLY',g.noise(P,.9,4),.9)),q.outputs[2]); wk=g.fit(wl,0.,.25); g.put('Base Color',g.mix(g.math('MULTIPLY',wk,.62),g.mix(fb,(.80,.72,.585),(.90,.84,.725)),(.40,.235,.115))); g.put('Roughness',g.fit(wk,0,1,.95,.42)); g.bump((g.noise(P,26,3,.7),.35,.02),(g.noise(P,1.2,3),.35,.12)); d=g.n('BsdfTranslucent'); d.inputs[0].default_value=(.86,.74,.55,1); mx=g.n('MixShader'); mx.inputs[0].default_value=.38; g.l(g.b.outputs[0],mx.inputs[1]); g.l(d.outputs[0],mx.inputs[2]); g.l(mx.outputs[0],g.out.inputs[0]); PAPER=g
t=np.arange(200)*2*np.pi/200; zz=np.linspace(TIP+.5,RIM+.95,40); R_=rcone(zz)[:,None]-.07; e_=np.clip((zz-RIM+1.4)/2.3,0,1)[:,None]; r_=R_+e_*(.05*np.sin(3*t+1)+.035*np.sin(7*t+.4)+.02*np.sin(17*t))[None]+.05*np.exp(-((np.abs(np.angle(np.exp(1j*(t-2.5))))-.12)/.03)**2)[None]; Zp=zz[:,None]+e_**3*(.05*np.sin(2*t+.6)+.03*np.sin(5*t))[None]
paper=ob('paper',mesh('paper',np.stack([r_*np.cos(t),r_*np.sin(t),Zp],-1).reshape(-1,3),grid(40,200),PAPER.m)); so_=paper.modifiers.new('s','SOLIDIFY'); so_.thickness=.03
g=G('brass'); n_=g.noise(g.obj(),3,4,.6); g.put('Base Color',g.mix(n_,(.60,.43,.22),(.76,.57,.32))); g.set(Metallic=1.); g.put('Roughness',g.math('MULTIPLY_ADD',n_,.25,.14)); BRASS=g.m
STAND=[]
bpy.ops.mesh.primitive_torus_add(major_radius=3.05,minor_radius=.19,major_segments=96,minor_segments=20,location=(0,0,TIP+.78)); o=bpy.context.object; o.data.materials.append(BRASS); STAND.append(o)
def rod(a,b,r,mat): a,b=Vector(a),Vector(b); bpy.ops.mesh.primitive_cylinder_add(vertices=32,radius=r,depth=(b-a).length,location=(a+b)/2); o=bpy.context.object; o.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler(); o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons)); o.data.set_sharp_from_angle(angle=.8); o.data.materials.append(mat); STAND.append(o); return o
rod((-2.2,2.2,TIP+.78),(-44,44,TIP+.78),.19,BRASS)
for o in STAND: o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons))
UP=[drip,paper]+STAND
# ---------- grounds ----------
def chunk(k,seed):
    """a broken crumb: a lump cut by a few random planes"""
    R=np.random.default_rng(seed); V=ico(k)[0].copy()*np.array((1,R.uniform(.6,.95),R.uniform(.45,.85)))
    for _ in range(9):
        n=R.normal(size=3); n/=np.linalg.norm(n); d=R.uniform(.30,.62); h=V@n-d; V-=np.where(h>0,h,0)[:,None]*n
    V+=vnoise(V*3.1+seed)[:,None]*.10*V/np.linalg.norm(V,axis=1)[:,None]; V-=V.mean(0); return V/np.abs(V).max()
CH3=[chunk(3,50+i) for i in range(10)]; CH2=[chunk(2,80+i) for i in range(24)]; CH1=[chunk(1,120+i) for i in range(24)]
def eul(A):
    cx,cy,cz=np.cos(A).T; sx,sy,sz=np.sin(A).T; return np.stack([np.stack([cy*cz,sx*sy*cz-cx*sz,cx*sy*cz+sx*sz],-1),np.stack([cy*sz,sx*sy*sz+cx*cz,cx*sy*sz-sx*cz],-1),np.stack([-sy,sx*cy,cx*cy],-1)],1)
def crumbs(name,P,S,A,kind,tone,mat,lib=1):
    """thousands of crumbs in one mesh"""
    L={1:CH1,2:CH2,3:CH3}[lib]; F=ico(lib)[1]; LV=np.array(L); n=len(P); V=np.einsum('nij,nkj->nki',eul(A),LV[kind%len(L)])*S[:,None,None]+P[:,None]; m=LV.shape[1]
    return mesh(name,V.reshape(-1,3),(F[None]+np.arange(n)[:,None,None]*m).reshape(-1,3),mat,flat=False,tone=np.repeat(tone,m))
def ground_mat(name,wet=False):
    g=G(name); o=g.obj(); t=g.attr('tone'); n=g.noise(o,38,3,.7); wv=g.value('wet'); col=g.ramp(g.math('ADD',t,g.math('MULTIPLY',g.math('SUBTRACT',n,.5),.5)),[(.0,(.030,.0125,.0055)),(.45,(.080,.034,.0135)),(.8,(.150,.068,.026)),(.96,(.27,.145,.062)),(1,(.52,.36,.19))]); col=g.mix(wv,col,g.mix(1.,col,(.30,.25,.22),'MULTIPLY')); g.put('Base Color',col); g.put('Roughness',g.math('SUBTRACT',g.math('MULTIPLY_ADD',n,.3,.52),g.math('MULTIPLY',wv,.40))); g.bump((n,.7,.02)); g.set(Specular_IOR_Level=.5); return g
GR=ground_mat('grounds'); WETG=ground_mat('bed')
# ---------- beans ----------
BM=bean_material(); g_=BM; UH=ico(7)
VAR=8; NB=arg('beans',300)
hero=ob('hero',mesh('hero',*UH,BM)); hero['roast']=0.
R=np.random.default_rng(5); off=[]; 
while len(off)<NB:
    x,y,z=R.normal(0,2.9),R.uniform(-5,11),(R.uniform(-13,33) if len(off)>45 else R.uniform(1.8,13))
    if abs(x)>(7 if TALL else 5.2) or math.hypot(x,z)<1.6 and y<4: continue
    if y<1 and abs(x)<5 and abs(z)<3.4: continue                                      # nothing may stand between the lens and the first bean
    if all((x-a)**2+(y-b)**2+(z-c_)**2>2.3 for a,b,c_ in off): off.append((x,y,z))
off=np.array(off); ROT0=R.uniform(0,6.28,(NB,3)); ROTV=R.normal(0,1,(NB,3))*np.array((7,6,4)); RD=R.uniform(-.05,.05,NB); ZB=ZBREAK+R.normal(0,1.3,NB)
bme=[mesh(f'bean{i}',*ico(5),BM) for i in range(VAR)]; bob=[]
for i in range(NB): o=ob('b',bme[i%VAR]); o['roast']=0.; bob.append(o)
DEAD=set()
def fallen(p): u=max(0,(p-.27)/.39); return 62*u**1.9
def funnel(z): return lerp(.42,1.,smooth((z-25)/17))
def bean_z(i,p): z=Z0+(off[i,2] if i>=0 else 0); return z-fallen(p)
# shards: every bean shape cut into real pieces that fit together
def shatter(v,n=34):
    fn=f'{CACHE}/shard{v}.npz'
    if os.path.exists(fn): d=np.load(fn,allow_pickle=True); return list(d['a'])
    P=bean(ico(4)[0],v+1,1.,1.)[0]; F=ico(4)[1]; R=np.random.default_rng(v); S=P[R.integers(0,len(P),n*3)]*R.uniform(.25,.85,(n*3,1)); keep=[S[0]]
    for s in S:
        if min(np.linalg.norm(s-k) for k in keep)>.105 and len(keep)<n: keep.append(s)
    src=bmesh.new(); vs=[src.verts.new(p) for p in P]; [src.faces.new([vs[j] for j in f]) for f in F]; src.normal_update(); out=[]; keep=np.array(keep)
    for i,s in enumerate(keep):
        b=src.copy(); d=np.linalg.norm(keep-s,axis=1)
        for j in np.argsort(d)[1:15]:
            n_=keep[j]-s; r=bmesh.ops.bisect_plane(b,geom=b.verts[:]+b.edges[:]+b.faces[:],plane_co=(s+keep[j])/2,plane_no=n_,clear_outer=True); ed=[e for e in r['geom_cut'] if isinstance(e,bmesh.types.BMEdge)]
            if ed:
                f0=set(b.faces); bmesh.ops.holes_fill(b,edges=ed); 
                for f in b.faces:
                    if f not in f0: f.material_index=1
            if not b.verts: break
        if len(b.verts)<4: b.free(); continue
        bmesh.ops.triangulate(b,faces=b.faces[:]); b.verts.index_update(); V=np.array([q.co for q in b.verts]); ctr=V.mean(0); out.append((V-ctr,np.array([[q.index for q in f.verts] for f in b.faces]),np.array([f.material_index for f in b.faces]),ctr)); b.free()
    a=np.empty(len(out),object)
    for i,o in enumerate(out): a[i]=o
    np.savez(fn,a=a); return out
g=G('broken'); n_=g.noise(g.obj(),24,4,.7); g.put('Base Color',g.ramp(n_,[(.3,(.060,.024,.009)),(.6,(.125,.056,.021)),(.8,(.22,.115,.05))])); g.set(Roughness=.75); g.bump((n_,.9,.03)); BROKEN=g.m
SH=[shatter(v) for v in range(VAR)]
shards=ob('shards',bpy.data.meshes.new('s')); fines=ob('fines',bpy.data.meshes.new('f')); NF=arg('fines',70)
R=np.random.default_rng(21); FC=R.normal(0,.13,(NB+1,NF,3))*np.array((1.4,1,.8)); FV=R.normal(0,1,(NB+1,NF,3)); FV/=np.linalg.norm(FV,axis=2)[...,None]; FV*=R.uniform(.15,1,(NB+1,NF,1)); FS=.022+.050*R.random((NB+1,NF))**2.2; FA=R.uniform(0,6.28,(NB+1,NF,3)); FW=R.normal(0,16,(NB+1,NF,3)); FK=R.integers(0,24,(NB+1,NF)); FT=R.beta(2,3,(NB+1,NF)); FT[R.random((NB+1,NF))>.985]=1.05
def rotm(e): return np.array(Euler(e).to_matrix())
def swap(o,me): old=o.data; o.data=me; bpy.data.meshes.remove(old)
HROT=(math.radians(-72),math.radians(24),math.radians(8))
def hero_rot(p): return (HROT[0]+p*2.2*0+1.1*step(p,.0,.5)*.55+8*max(0,p-.27)**1.5,HROT[1]-.42*step(p,0,.36)-3*max(0,p-.27)**1.4,HROT[2]+.35*step(p,0,.36)+4*max(0,p-.27)**1.5)
def roast_at(p): return max(0,min(1,(p-.045)/.275))
def bed_level(p): return lerp(TIP+1.,BED,smooth((p-.50)/.155)**.8)
def set_beans(p):
    r=roast_at(p); hr=r; k=ico(7) if p<.37 else ico(6); z=bean_z(-1,p); alive=z>ZBREAK
    hero.hide_render=not bool(alive)
    if alive: V,cr,ck,fo=bean(k[0],0,hr,step(hr,.56,.74)); swap(hero,mesh('hero',V,k[1],BM,crease=cr,crack=ck,fold=fo,rnd=np.full(len(V),.13),roast=np.zeros(len(V)))); hero['roast']=hr; hero.location=(0,0,z); hero.rotation_euler=hero_rot(p)
    if not all(o.hide_render for o in bob) or p<.7:
        for i in range(VAR):
            V,cr,ck,fo=bean(ico(5)[0],i+1,r,step(r,.56,.74)); me=bme[i]; new=mesh('bean',V,ico(5)[1],BM,crease=cr,crack=ck,fold=fo,rnd=np.full(len(V),.21+.31*i),roast=np.zeros(len(V))); bme[i]=new
            for j in range(i,NB,VAR): bob[j].data=new
            bpy.data.meshes.remove(me)
    SV,SF,SM,PF=[],[],[],[]; nv=0; dp=.39/62
    for i in range(-1,NB):
        if i in DEAD: bob[i].hide_render=True; continue
        z=bean_z(i,p); o=hero if i<0 else bob[i]; zb=ZBREAK if i<0 else ZB[i]; xy=np.zeros(3) if i<0 else np.array((off[i,0],off[i,1]*lerp(1,.45,smooth((44-z)/14)),0)); fu=funnel(z); at=np.array((xy[0]*fu,xy[1]*fu,z)); spin=p+.8*max(0,p-.27)
        if i>=0:
            o.rotation_euler=tuple(ROT0[i]+ROTV[i]*spin*.55); o['roast']=max(0,min(1,r*(1+RD[i])+RD[i]*(1-r)*r)); o.location=tuple(at+np.array((math.sin(p*9+i)*.12,0,math.cos(p*7+i*2)*.10))*(1-smooth((p-.27)/.05))); o.hide_render=bool(z<=zb)
        if z<=zb and z>BED-9:
            u=zb-z; ex=1-math.exp(-u/3.4); e=hero_rot(p) if i<0 else o.rotation_euler; M=rotm(e); vsh=0 if i<0 else i%VAR; grow=smooth(u/3.2); fade=1-smooth((u-1.0)/5.)
            if fade>.02:
                for k_,(V,F,mi,ctr) in enumerate(SH[vsh]):
                    d=ctr/(np.linalg.norm(ctr)+1e-6); rs=np.random.default_rng((i+1)*97+k_+5); d=d+rs.normal(0,.45,3); A=rs.normal(0,1.5,3)*u*.55; w_=(V*(.35+.65*fade)*min(1,fade*3))@eul(A[None])[0].T; w_=(w_+ctr)@M.T+at+(d@M.T)*np.array((1.,1.,.75))*ex*rs.uniform(.5,1.5); SV.append(w_); SF.append(F+nv); SM.append(mi); nv+=len(V)
            q=i+1; pos=(FC[q]*(1+0*u))@M.T+at+FV[q]*ex*1.9*np.array((1.15,1.,1.))+np.stack([0*FS[q],0*FS[q],-u*.16*(FS[q]/.05-.4)],1); lim=bed_level(p)+.1; ok=(pos[:,2]>lim)&((np.hypot(pos[:,0],pos[:,1])<rcone(pos[:,2])-.2)|(pos[:,2]>RIM+1.2)); rad=np.hypot(pos[:,0],pos[:,1]); mx=np.where(pos[:,2]<RIM+5,rcone(np.minimum(pos[:,2],RIM))-.35+np.clip(pos[:,2]-RIM,0,5)*.55,99); sq=np.minimum(1,mx/np.maximum(rad,1e-4)); pos[:,:2]*=sq[:,None]; ok=pos[:,2]>lim
            PF.append((pos[ok],(FS[q]*grow)[ok],(FA[q]+FW[q]*u*.02)[ok],FK[q][ok],FT[q][ok]))
    shards.hide_render=not SV; fines.hide_render=not PF
    if SV: me=mesh('s',np.concatenate(SV),np.concatenate(SF),BM,flat=True); n=len(me.vertices); me.materials.append(BROKEN); me.polygons.foreach_set('material_index',np.concatenate(SM).astype(np.int32)); me.polygons.foreach_set('use_smooth',np.concatenate(SM)==0); [me.attributes.new(k_,'FLOAT','POINT').data.foreach_set('value',np.full(n,v_,np.float32)) for k_,v_ in(('crease',0),('crack',0),('fold',.55),('rnd',.3),('roast',0))]; shards['roast']=1.; swap(shards,me)
    if PF: P_,S_,A_,K_,T_=[np.concatenate(x) for x in zip(*PF)]; swap(fines,crumbs('fines',P_,S_,A_,K_,T_,GR.m,1))
# ---------- the bed of coffee, and its bloom ----------
R=np.random.default_rng(31); NG=arg('grains',15000); GX=np.sqrt(R.random(NG)); GTH=R.uniform(0,6.283,NG); GS=.020+.055*R.random(NG)**2.4; GA=R.uniform(0,6.28,(NG,3)); GK=R.integers(0,24,NG); GT=R.beta(2,3,NG); GT[R.random(NG)>.99]=1.05
NBUB=520; BX=np.sqrt(R.random(NBUB))**1.15; BTH=R.uniform(0,6.283,NBUB); BR=.035+.20*R.random(NBUB)**3.2; BT0=R.uniform(-.05,.85,NBUB); BLIFE=R.uniform(.18,.6,NBUB)
g=G('crust'); P=g.obj(); wetv=g.value('wet'); foam=g.attr('foam'); n1=g.noise(P,1.6,6,.65,.8); n2=g.noise(P,24,4,.7); v1=g.voro(P,7.5); v2=g.voro(P,19); v3=g.voro(P,41); cells=g.math('MINIMUM',g.math('MINIMUM',g.math('MULTIPLY',v1,1.),g.math('MULTIPLY_ADD',v2,1.,.05)),g.math('MULTIPLY_ADD',v3,1.,.12))
dark=g.ramp(n2,[(.3,(.018,.0075,.0035)),(.7,(.052,.022,.009))]); dry=g.ramp(n2,[(.3,(.045,.019,.008)),(.7,(.125,.056,.022))]); tan=g.ramp(g.math('ADD',n1,g.math('MULTIPLY',g.math('SUBTRACT',cells,.3),-.5)),[(.30,(.27,.125,.045)),(.50,(.56,.34,.16)),(.72,(.80,.60,.37))])
fk=g.fit(g.math('ADD',foam,g.math('MULTIPLY',g.math('SUBTRACT',n1,.5),1.1)),.42,.62); g.put('Base Color',g.mix(fk,g.mix(wetv,dry,dark),tan)); g.put('Roughness',g.mix(fk,g.mix(wetv,(.8,)*3,(.20,)*3),(.24,)*3)); g.bump((g.noise(P,9,4,.7),1.,.16),(n2,.9,.06),(g.math('MULTIPLY',g.fit(cells,0,.5,1.,0.),fk),.8,.05)); g.set(Subsurface_Weight=.0); g.put('Subsurface Weight',g.math('MULTIPLY',fk,.35)); g.b.inputs['Subsurface Scale'].default_value=.05; CRUST=g
g=G('bubble'); g.t.nodes.remove(g.b); tr=g.n('BsdfTransparent'); tr.inputs[0].default_value=(.93,.80,.62,1); gl=g.n('BsdfGlossy'); gl.inputs['Roughness'].default_value=.03; lw=g.n('LayerWeight'); lw.inputs[0].default_value=.32; mx=g.n('MixShader'); g.l(g.math('MULTIPLY_ADD',lw.outputs['Fresnel'],.85,.03,clamp=True),mx.inputs[0]); g.l(tr.outputs[0],mx.inputs[1]); g.l(gl.outputs[0],mx.inputs[2]); g.l(mx.outputs[0],g.out.inputs[0]); BUB=g.m
bed=ob('bed',bpy.data.meshes.new('bed')); grains=ob('grains',bpy.data.meshes.new('gr')); bubbles=ob('bubbles',bpy.data.meshes.new('bu'))
PO0,PO1=.655,.845                                                                      # when the water is on
def bloom_at(p): return smooth((p-.672)/.09)
def surf(r,th,p,R_):
    """height of the bed: a heap while it fills, then a dome that swells when the water comes"""
    b=bloom_at(p); q=r/R_; heap=.75*(1-smooth((p-.60)/.06))*(1-q)**1.3; dome=1.15*b*np.clip(1-q**2.3,0,1)*(1-.35*smooth((p-.80)/.1)); x,y=r*np.cos(th),r*np.sin(th); n=fbm(np.stack([x*.55+3,y*.55,0*x+b*.8],1),77,4); dent=-.28*np.exp(-(r/.55)**2)*smooth((p-PO0)/.012)*(1-smooth((p-PO1+.02)/.03)); return heap+dome+n*(.10+.16*b)*np.clip((1-q)*4,0,1)+dent
def set_bed(p):
    z=bed_level(p); on=p>.50; 
    for o in(bed,grains): o.hide_render=not on
    b=bloom_at(p); bubbles.hide_render=bool(b<=0.02)
    if not on: return
    R_=rcone(z)-.10; m,n=90,220; rr=np.linspace(.002,1.02,m)*R_; tt=np.arange(n)*2*np.pi/n; rg,tg=np.repeat(rr,n),np.tile(tt,m); h=surf(rg,tg,p,R_); x,y=rg*np.cos(tg),rg*np.sin(tg); front=smooth((p-PO0)/.012)*(.55+4.9*smooth((p-PO0)/.075)); wetm=np.clip((front-rg)/.5,0,1)
    fo=np.clip(1.02*b*(1.12-(rg/R_)**2.2),0,1)*(1-.25*smooth((p-.80)/.08)); h2=h+fo*.05*fbm(np.stack([x*2.2,y*2.2,0*x+p*8],1),5,3); swap(bed,mesh('bed',np.stack([x,y,z+h2],1),grid(m,n)[:,::-1],CRUST.m,foam=fo))
    r=GX*R_*.985; hg=surf(r,GTH,p,R_); fg=np.clip(1.02*b*(1.12-(r/R_)**2.2),0,1); fg=fg*(1+.8*fbm(np.stack([r*np.cos(GTH)*1.6,r*np.sin(GTH)*1.6,0*r],1),9,3)); k=(fg<.50)|(GK==3)&(GS<.05); P_=np.stack([r*np.cos(GTH),r*np.sin(GTH),z+hg+GS*.45],1)
    swap(grains,crumbs('grains',P_[k],GS[k],GA[k],GK[k],GT[k],WETG.m,1)); w=smooth((p-PO0-.008)/.05); WETG.t.nodes['wet'].outputs[0].default_value=w; CRUST.t.nodes['wet'].outputs[0].default_value=w; PAPER.t.nodes['wet'].outputs[0].default_value=lerp(TIP,z+.55+.5*b,smooth((p-.668)/.07))
    if b>.02:
        q=(p-.672)/.16; age=(q-BT0)/BLIFE; k=(age>0)&(age<1); s=BR*np.minimum(1,(age*5))**.5; rb=BX*R_*.86*min(1,.25+b); s=np.where(k,s,0); V,F=ico(3 if W<700 else 4); P_=np.stack([rb*np.cos(BTH+q*.25),rb*np.sin(BTH+q*.25),z+surf(rb,BTH+q*.25,p,R_)+.02],1)[k]; s=s[k]
        if len(s): VV=(V[None]*np.array((1,1,.82))*s[:,None,None]+P_[:,None]).reshape(-1,3); swap(bubbles,mesh('bubbles',VV,(F[None]+np.arange(len(s))[:,None,None]*len(V)).reshape(-1,3),BUB))
        else: bubbles.hide_render=True
# ---------- water from the kettle, and the thread of coffee ----------
g=G('water'); g.set(Base_Color=(.97,.985,1),Roughness=0.,IOR=1.33,Transmission_Weight=1.); WATER=g.m
def stream(name,z1,z0,r1,r0,mat,t,wob=.02,bead=0.):
    zs=np.linspace(z1,z0,max(12,int((z1-z0)/.09))); u=(z1-zs)/max(.01,z1-z0); r=r1+(r0-r1)*np.sqrt(u); r=r*(1+bead*u**2*np.sin(zs*6.3+t*5)+.05*np.sin(zs*2.1+t*3)); r[0]*=.3; r[-1]*=.6; n=28; a=np.arange(n)*2*np.pi/n; cx=wob*u*np.sin(zs*.9+t*2.3); cy=wob*u*np.cos(zs*.7+t*1.9); return mesh(name,np.stack([cx[:,None]+r[:,None]*np.cos(a),cy[:,None]+r[:,None]*np.sin(a),np.repeat(zs[:,None],n,1)],-1).reshape(-1,3),grid(len(zs),n)[:,::-1],mat)
g=G('thread'); g.set(Base_Color=(.74,.34,.075),Roughness=0.,IOR=1.33,Transmission_Weight=1.); THR=g.m
water=ob('water',bpy.data.meshes.new('w')); thread=ob('thread',bpy.data.meshes.new('t')); thread.visible_shadow=water.visible_shadow=False
def level(p): return lerp(1.55,FULL,smooth((p-.775)/.165)*.5+.5*max(0,min(1,(p-.775)/.165)))
TH0,TH1=.755,.945
def set_liquid(p):
    on=PO0-.012<p<PO1; water.hide_render=not on
    if on: a=RIM+22; low=bed_level(p)+surf(np.array([.01]),np.array([0.]),p,rcone(bed_level(p)))[0]-.22; z0=lerp(a-1,low,min(1,(p-PO0+.012)/.012)); z1=lerp(a,low+.5,smooth((p-PO1+.02)/.02)); swap(water,stream('water',z1,z0,.17,.115,WATER,p*60,.03,.06))
    z=level(p); ton=TH0<p<TH1; thread.hide_render=not ton
    if ton: top=TIP+.08; z0=lerp(top-.3,z,min(1,(p-TH0)/.018)); z1=lerp(top,z+.2,smooth((p-TH1+.022)/.022)**1.4); k=1-.35*step(p,.91,.945); swap(thread,stream('thread',z1,z0-.02,(.13)*k,.07*k,THR,p*70,.035,.10))
    drink.hide_render=p<.70; rip=(step(p,.77,.79)*(1-step(p,.94,.975))); swap(drink,coffee_mesh(z,rip,p*220)); show=p>.70
    for o in(cup,shell): o.hide_render=not show
    lay_caustic(z,1.) if show else None; lift=step(p,.93,.965)
    for o in UP: o.hide_render=p>.968
    for o in(tb,): o.hide_render=False
    for o in UP: o.delta_location=(0,0,16*lift)
# ---------- a few beans on the table ----------
TAB=[]
for i,(x,y,rz,rx) in enumerate(((5.9,-4.4,.5,0),(7.3,-3.2,2.1,math.pi),(4.3,-6.3,1.2,math.pi),(8.6,-5.4,-.4,.25),(-1.9,-6.6,.9,math.pi),(6.7,-7.0,1.9,math.pi),(9.4,-2.0,.2,0),(-6.6,-8.0,2.6,math.pi),(-9.6,3.4,.4,math.pi),(-12.5,6.5,1.7,0))): o=ob('t',bpy.data.meshes.new('t')); V,cr,ck,fo=bean(ico(6)[0],i%VAR+1,1.,1.); o.data=mesh('t',V,ico(6)[1],BM,crease=cr,crack=ck,fold=fo,rnd=np.full(len(V),.4+.3*i),roast=np.full(len(V),-.03*(i%3))); o['roast']=1.; o.visible_transmission=o.visible_diffuse=False; o.rotation_euler=(rx,.06*(i%3-1),rz); o.location=(x,y,.17 if rx<1 else .30); TAB.append(o)

# ---------- linen, folded and dropped beside the cup ----------
m,n=150,190; a=np.linspace(-1,1,m)[:,None]*np.ones(n); b=np.linspace(-1,1,n)[None]*np.ones((m,1)); X=b*8.2; Y=a*5.2; q=np.stack([X.ravel(),Y.ravel(),0*X.ravel()],1)
w1=vnoise(q*.16+4,3).reshape(m,n); w2=vnoise(q*.33+9,8).reshape(m,n); Hh=1.25*np.exp(-((Y+X*.22-1.2+w1*1.6)/.75)**2)+.75*np.exp(-((Y-X*.38+2.6+w2*1.2)/.55)**2)*(X>-9)+.45*np.exp(-((Y+X*.5-4.4+w1)/.5)**2)+.16*(w2+1)+.05; X=X+.45*w2; Y=Y+.5*w1+.18*np.sin(X*.8)
g=G('linen'); u_=g.attr('u'); v_=g.attr('v'); o=g.obj(); sl_=g.noise(g.scale(o,(1,8,1)),2.6,3,.6); wx=g.math('SINE',g.math('MULTIPLY',u_,60.)); wy=g.math('SINE',g.math('MULTIPLY',v_,60.)); wv=g.math('MULTIPLY',wx,wy); st=g.math('MULTIPLY',g.fit(g.math('ABSOLUTE',g.math('SUBTRACT',g.math('ABSOLUTE',v_),3.6)),.28,.31,1.,0.),.7)
bc=g.mix(g.math('MULTIPLY_ADD',wv,.5,.5),(.56,.52,.45),(.90,.86,.78)); bc=g.mix(g.math('MULTIPLY',sl_,.35),bc,(.70,.64,.53)); bc=g.mix(st,bc,(.23,.33,.29)); g.put('Base Color',bc); g.set(Roughness=.95,Sheen_Weight=.3); g.bump((wv,.9,.04),(sl_,.3,.03)); LINEN=g.m
V=np.stack([X.ravel(),Y.ravel(),Hh.ravel()],1); lin=ob('linen',mesh('linen',V,grid(m,n,False),LINEN,u=(b*8.2).ravel(),v=(a*5.2).ravel()),(10.6,8.2,.03)); lin.rotation_euler=(0,0,.30); s_=lin.modifiers.new('s','SOLIDIFY'); s_.thickness=.05
# ---------- steam: folded sheets of noise that rise. Bright because the sun is behind them ----------
g=G('steam'); g.t.nodes.remove(g.b); u_=g.attr('u'); v_=g.attr('v'); tm=g.value('time'); am=g.value('amount'); sd=g.attr('seed','Fac','OBJECT')
def vec3(x,y,z): c_=g.n('CombineXYZ'); [g.l(q,c_.inputs[i]) if hasattr(q,'links') else c_.inputs[i].__setattr__('default_value',q) for i,q in enumerate((x,y,z))]; return c_.outputs[0]
rise=g.math('SUBTRACT',v_,tm); w1=g.noise(vec3(g.math('MULTIPLY',u_,.55),g.math('MULTIPLY',rise,.30),g.math('ADD',sd,g.math('MULTIPLY',tm,.10))),1.,2,.5); w2=g.noise(vec3(g.math('MULTIPLY',u_,1.1),g.math('MULTIPLY',rise,.5),g.math('ADD',sd,9.)),1.,3,.5)
uu=g.math('ADD',u_,g.math('MULTIPLY',g.math('SUBTRACT',w1,.5),g.math('MULTIPLY_ADD',v_,.62,1.2))); f1=g.noise(vec3(g.math('MULTIPLY',uu,1.15),g.math('MULTIPLY',rise,.15),g.math('MULTIPLY_ADD',w2,1.6,sd)),1.,2,.45); fold=g.math('SUBTRACT',1.,g.math('MULTIPLY',g.math('ABSOLUTE',g.math('SUBTRACT',f1,.5)),5.0),clamp=True); fold=g.math('POWER',fold,1.5); body=g.fit(f1,.42,.72)
wid=g.math('MULTIPLY_ADD',v_,.17,1.25); sidem=g.math('EXPONENT',g.math('MULTIPLY',g.math('POWER',g.math('ABSOLUTE',g.math('DIVIDE',uu,wid)),2.4),-1.)); up=g.math('MULTIPLY',g.fit(v_,-.1,1.6),g.fit(v_,3.5,11.5,1.,0.)); d=g.math('MULTIPLY',g.math('MULTIPLY',g.math('ADD',g.math('MULTIPLY',fold,.62),g.math('MULTIPLY',body,.36)),g.math('MULTIPLY',sidem,up)),am,clamp=True)
tr=g.n('BsdfTransparent'); e=g.n('Emission'); e.inputs[0].default_value=(1.10,1.03,.93,1); mx=g.n('MixShader'); g.l(d,mx.inputs[0]); g.l(tr.outputs[0],mx.inputs[1]); g.l(e.outputs[0],mx.inputs[2]); g.l(mx.outputs[0],g.out.inputs[0]); STEAM=g; SCARDS=[]
for i in range(3):
    m,n=2,2; V=np.array([(-5,0,-.2),(5,0,-.2),(5,0,12),(-5,0,12)],float); o=ob('steam',mesh('steam',V,np.array([[0,1,2,3]]),STEAM.m,u=V[:,0],v=V[:,2])); o['seed']=3.1*i+1.3; o.visible_shadow=o.visible_diffuse=o.visible_glossy=o.visible_transmission=o.visible_diffuse=False; o.rotation_euler=(0,0,(-.5,.05,.55)[i]); o.location=((-.6,.1,.7)[i],(.9,0,-.9)[i],0); SCARDS.append(o)
def set_steam(p):
    a=max(.75*step(p,.93,1),0); b=.55*step(p,.70,.75)*(1-step(p,.80,.83)); k=a if p>.87 else b
    for i,o in enumerate(SCARDS): o.hide_render=k<.01; o.location.z=(FULL-.1) if p>.87 else BED+.3; 
    STEAM.t.nodes['amount'].outputs[0].default_value=k; STEAM.t.nodes['time'].outputs[0].default_value=p*62

# ---------- the window between the sun and the table: bars and a branch, as soft shadows. Drawn where they will land on the table ----------
S_=Vector(SUND); g=G('window'); q=g.n('SeparateXYZ'); g.l(g.pos(),q.inputs[0]); lx=g.math('SUBTRACT',q.outputs[0],g.math('MULTIPLY',q.outputs[2],S_.x/S_.z)); ly=g.math('SUBTRACT',q.outputs[1],g.math('MULTIPLY',q.outputs[2],S_.y/S_.z))
k1=g.math('ADD',ly,g.math('MULTIPLY',lx,.10)); bar=g.math('ADD',band(k1,8.2,11.,.9),band(k1,24.,60.,1.5),clamp=True); fr_=g.math('ADD',band(k1,-60.,-9.6,1.1),band(lx,15.,80.,1.6),clamp=True); cb=vec3; c_=g.n('CombineXYZ'); g.l(g.math('MULTIPLY',lx,.9),c_.inputs[0]); g.l(ly,c_.inputs[1]); lf=g.fit(g.noise(c_.outputs[0],.34,2,.45,1.6),.55,.62); reg=g.math('MULTIPLY',g.fit(ly,4.5,9.,0.,1.),g.fit(lx,-7.,-12.,0.,1.)); lf=g.math('MULTIPLY',lf,reg)
sh=g.math('MULTIPLY',g.math('ADD',g.math('ADD',bar,fr_,clamp=True),lf,clamp=True),g.value('on')); tr=g.n('BsdfTransparent'); bl=g.n('BsdfDiffuse'); bl.inputs[0].default_value=(0,0,0,1); mx=g.n('MixShader'); g.t.nodes.remove(g.b); g.l(sh,mx.inputs[0]); g.l(tr.outputs[0],mx.inputs[1]); g.l(bl.outputs[0],mx.inputs[2]); g.l(mx.outputs[0],g.out.inputs[0]); WIN=g
bpy.ops.mesh.primitive_plane_add(size=170,location=tuple(S_*75)); win=bpy.context.object; win.rotation_euler=(-S_).to_track_quat('-Z','Y').to_euler(); win.data.materials.append(g.m); win.visible_camera=win.visible_diffuse=win.visible_glossy=win.visible_transmission=False
# ---------- camera: (time, look x, look y, look z, distance, height angle, side angle, shift x, shift y, lens blur in cm, focus nearer by) ----------
KD=[(0,0,0,Z0,5.0,7,-10,-.18,0,.070,.12),(.13,0,0,Z0,4.1,3,-3,-.18,0,.050,.12),(.27,0,0,Z0,4.4,0,5,-.18,0,.055,.15),(.35,0,.5,Z0-2.2,13,1,4,-.17,0,.13,1),(.42,0,1,41.5,24,3,0,-.18,0,.17,1),(.50,0,0,34.2,26,8,-5,-.19,0,.17,0),
    (.575,0,0,27.2,24,27,-8,-.18,0,.17,0),(.65,0,0,22.3,20,42,-6,-.19,0,.13,.6),(.76,0,0,22.5,17.5,37,4,-.20,0,.12,.8),(.825,0,0,16.0,24,13,8,-.17,0,.14,0),(.88,0,0,4.9,35,8,4,-.17,0,.15,0),(.935,0,0,3.7,31.5,10,0,-.17,0,.15,2),(1,0,0,4.0,45,13,-3,-.17,.0,.20,2.5)]
KM=[(0,0,0,Z0,4.9,7,-10,0,-.10,.070,.12),(.13,0,0,Z0,4.4,3,-3,0,-.09,.050,.12),(.27,0,0,Z0,4.9,0,5,0,-.09,.055,.15),(.35,0,.5,Z0-2.2,11,1,4,0,-.06,.13,1),(.42,0,1,41.5,21,3,0,0,0,.17,1),(.50,0,0,34.0,24,8,-5,0,0,.17,0),
    (.575,0,0,27.2,25,27,-8,0,0,.17,0),(.65,0,0,22.6,23,43,-6,0,-.08,.15,.6),(.76,0,0,22.2,21,40,4,0,-.08,.14,.8),(.825,0,0,17.0,27,13,8,0,-.05,.14,0),(.88,0,0,9.6,28,7,4,0,-.06,.15,0),(.935,0,0,5.0,34,10,0,.03,-.08,.15,2),(1,0,0,4.6,42,17,-3,0,-.10,.20,2.5)]
cd=bpy.data.cameras.new('cam'); co=ob('cam',cd); sc.camera=co; cd.lens=70; cd.dof.use_dof=True; cd.dof.aperture_blades=0; cd.clip_end=600; cd.clip_start=.05
def keyed(K,p):
    """a smooth monotone curve through the keys, so the camera never overshoots"""
    K=np.array(K,float); t=K[:,0]; i=int(np.clip(np.searchsorted(t,p,'right')-1,0,len(t)-2)); h=np.diff(t); d=np.diff(K[:,1:],axis=0)/h[:,None]; m=np.zeros_like(K[:,1:])
    for j in range(1,len(t)-1): a,b=d[j-1],d[j]; w1,w2=2*h[j]+h[j-1],h[j]+2*h[j-1]; with_=a*b>0; m[j]=np.where(with_,(w1+w2)/(w1/np.where(with_,a,1)+w2/np.where(with_,b,1)),0)
    u=(p-t[i])/h[i]; return (2*u**3-3*u*u+1)*K[i,1:]+(u**3-2*u*u+u)*h[i]*m[i]+(-2*u**3+3*u*u)*K[i+1,1:]+(u**3-u*u)*h[i]*m[i+1]
def camera(p):
    k=keyed(KM if TALL else KD,p); x,y,z,dist,el,az,sx,sy,ap,near=k
    if '--dist' in argv: dist*=arg('dist',1.)
    el,az=math.radians(el),math.radians(az); d=Vector((math.sin(az)*math.cos(el),-math.cos(az)*math.cos(el),math.sin(el))); L=Vector((x,y,z)); co.location=L+d*dist; co.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler(); cd.shift_x,cd.shift_y=sx,sy; cd.dof.focus_distance=dist-near; cd.dof.aperture_fstop=cd.lens*.0005/ap
    for o,l in zip(RIG,RIG0): o.location=l+Vector((0,0,z))
# the coffee mirrors the table in front of it. A second table, seen only through the cup, leaves out the shadows of the loose beans, which would look like lumps in the drink
tb2=ob('table seen through the cup',tb.data,(0,-6,.004)); tb2.scale=tb.scale; tb2.visible_camera=tb2.visible_shadow=tb2.visible_diffuse=tb2.visible_glossy=False; tb.visible_transmission=False
def linked(name,objs): k=bpy.data.collections.new(name); [k.objects.link(o) for o in objs]; [x.light_linking.__setattr__('link_state','EXCLUDE') for x in k.collection_objects] if name!='only' else None; return k
so2=ob('sun 2',sl); so2.light_linking.receiver_collection=linked('only',[tb2]); so2.light_linking.blocker_collection=linked('no beans',TAB+[tb]); so.light_linking.receiver_collection=linked('rest',[tb2])
for L in RIG: q=ob(L.name+' 2',L.data); q.parent=L; q.visible_camera=False; q.light_linking.receiver_collection=so2.light_linking.receiver_collection; q.light_linking.blocker_collection=so2.light_linking.blocker_collection; L.light_linking.receiver_collection=so.light_linking.receiver_collection
def clear_space():
    """before the fall, nothing dark may hang where the words will be"""
    from bpy_extras.object_utils import world_to_camera_view as wcv
    for p in np.linspace(0,.29,8):
        camera(p); bpy.context.view_layer.update()
        for i in range(NB):
            v=wcv(sc,co,Vector((off[i,0],off[i,1],bean_z(i,p)))); 
            if v.z>0 and ((v.y<.40 and v.y>.04) if TALL else (v.x<.44 and .13<v.y<.90)): DEAD.add(i)
def morning(p):
    """the sun starts beside the bean, so it rakes across the crease, and swings behind the cup for the end"""
    u=step(p,.34,.62); d=Vector((lerp(.86,SUND.x,u),lerp(-.34,SUND.y,u),lerp(.40,SUND.z,u))).normalized(); so.rotation_euler=so2.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler(); tb2.hide_render=p<.80; tb.visible_transmission=p<.80; RIG[0].data.energy=lerp(1000,2100,u); wd.node_tree.nodes['Background'].inputs[1].default_value=lerp(.30,.42,u); TOPL.data.energy=max(.01,2600*step(p,.56,.66)*(1-step(p,.80,.86))); sl.energy=lerp(5.2,SUNP,u); k=step(p,.80,.86); WIN.t.nodes['on'].outputs[0].default_value=k; win.hide_render=k<.01
def setup(p): morning(p); set_beans(p); set_bed(p); set_liquid(p); set_steam(p); camera(p)
def frames():
    s=arg('frames','all')
    if s=='all': return range(N)
    if ':' in s: return range(*map(int,s.split(':')))
    return [int(x) for x in s.split(',')]

if '--track' in argv:                                                                         # numbers the page needs: where the rim of the cup and the bean are on screen
    import json; from bpy_extras.object_utils import world_to_camera_view as wcv; rows=[]
    for f in range(N):
        p=f/(N-1); camera(p); bpy.context.view_layer.update(); a,b=wcv(sc,co,Vector((-3.6,0,level(p)))),wcv(sc,co,Vector((3.6,0,level(p)))); rows.append([round((a.x+b.x)/2,3),round(1-(a.y+b.y)/2,3),round(b.x-a.x,3)])
    json.dump(rows,open(f'{OUT}.json','w'),separators=(',',':')); sys.exit()
if '--heap' in argv:                                                                          # three pictures of beans, one for each roast on the page
    os.makedirs(OUT,exist_ok=True); setup(1.); [o.__setattr__('hide_render',True) for o in [cup,shell,drink,lin,win]+SCARDS+TAB]; T.b.inputs['Emission Strength'].default_value=0; R=np.random.default_rng(3); pts=[]
    for lay in range(4):
        L=[]
        for _ in range(9000):
            x,y=R.uniform(-9,9),R.uniform(-7,11)
            if all((x-a)**2+(y-b)**2>.80 for a,b in L): L.append((x,y))
        pts+=[(x,y,.2+.30*lay+R.uniform(-.06,.06)) for x,y in L]
    for k_,(nm,ro_) in enumerate((('light',.70),('medium',.84),('dark',1.))):
        ms=[]
        for v in range(10): V,cr,ck,fo=bean(ico(5)[0],v+1+10*k_,ro_,.9); ms.append(mesh('h',V,ico(5)[1],BM,crease=cr,crack=ck,fold=fo,rnd=np.full(len(V),.23*v+k_),roast=np.zeros(len(V))))
        obs=[]; sc.view_settings.exposure=.75
        for i,(x,y,z) in enumerate(pts): o=ob('h',ms[i%10],(x,y,z)); o['roast']=max(0,min(1,ro_+R.normal(0,.022))); o.rotation_euler=(R.normal(0,.35)+(math.pi if R.random()<.55 else 0),R.normal(0,.3),R.uniform(0,6.28)); obs.append(o)
        so.rotation_euler=(-Vector((.8,.35,.5))).to_track_quat('-Z','Y').to_euler(); co.location=(0,-11,11); co.rotation_euler=(-Vector((0,-11,10.4))).to_track_quat('-Z','Y').to_euler(); cd.lens=62; cd.shift_x=cd.shift_y=0; cd.dof.focus_distance=15.; cd.dof.aperture_fstop=cd.lens*.0005/.30
        sc.render.filepath=os.path.abspath(f'{OUT}/{nm}.png'); bpy.ops.render.render(write_still=True); [bpy.data.objects.remove(o) for o in obs]; print('HEAP',nm,flush=True)
    sys.exit()
clear_space(); print('hidden',len(DEAD)); os.makedirs(OUT,exist_ok=True)
for f in frames():
    fn=f'{OUT}/f{f:03d}.png'
    if os.path.exists(fn) and '--over' not in argv: continue
    t0=time.time(); setup(f/(N-1)); t1=time.time(); sc.render.filepath=os.path.abspath(fn); bpy.ops.render.render(write_still=True); print('FRAME',f,round(t1-t0,1),round(time.time()-t1,1),flush=True)
