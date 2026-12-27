# Winter gate. One Blender scene, every shape made in code: a snowflake melts on frozen iron, the drop runs along a
# channel in black stone and wakes the brass inlay, the rings of a great lock turn into a six-armed star, and the
# doors part on a winter dawn. All ornament comes from six-fold geometry.
# Needs: pip install bpy numpy pillow (Blender 5.3 as a module). Run from this folder.
#   python scene.py --frames all --out raw/d --w 1280 --h 720 --spp 12 --thr .045 --keep 1    the film, 120 pictures
#   python scene.py --frames all --out raw/m --w 576 --h 1024 --spp 12 --thr .045 --keep 1    again, framed for phones
# Finished pictures are skipped, so a render can be stopped and carried on.
# Then: python grade.py raw/d frames/d 80      dawn rays, a light grade and WebP (needs pillow and ffmpeg)
import bpy, bmesh, math, sys, os, time, json
import numpy as np
from mathutils import Vector, Matrix

argv=sys.argv[1:]
def arg(n,d): return type(d)(argv[argv.index('--'+n)+1]) if '--'+n in argv else d
def smooth(t): t=max(0.,min(1.,t)); return t*t*(3-2*t)
def step(p,a,b): return smooth((p-a)/(b-a))
def lerp(a,b,t): return a+(b-a)*t
W,H,SPP=arg('w',960),arg('h',540),arg('spp',20); OUT=arg('out','look'); N=120; TALL=H>W

# ---------- places, in metres ----------
ZC=3.9                      # height of the centre of the lock above the threshold
GROUND=-.86                 # the snow in front of the steps
LEAF_W,LEAF_H=3.2,9.0

# ---------- noise on numpy points ----------
def _h(i,j,k,seed):
    n=(i*374761393+j*668265263+k*2147483647+seed*1274126177)&0xffffffff; n=((n^(n>>13))*1274126177)&0xffffffff
    return ((n^(n>>16))&0xffff)/65535.
def vnoise(P,seed=0):
    P=np.asarray(P,np.float64); I=np.floor(P).astype(np.int64); f=P-I; f=f*f*(3-2*f); r=0
    for a in (0,1):
        for b in (0,1):
            for c in (0,1): r=r+_h(I[...,0]+a,I[...,1]+b,I[...,2]+c,seed)*(f[...,0] if a else 1-f[...,0])*(f[...,1] if b else 1-f[...,1])*(f[...,2] if c else 1-f[...,2])
    return r*2-1
def fbm(P,seed=0,o=4,g=.5):
    r=0; a=1
    for i in range(o): r=r+a*vnoise(P*2**i+i*7.3,seed+i); a*=g
    return r

# ---------- meshes ----------
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
def mesh(name,V,F,mat=None,smooth_=True,**at):
    me=bpy.data.meshes.new(name); V=np.asarray(V,np.float32); F=np.asarray(F,np.int32); n=F.shape[1]
    me.vertices.add(len(V)); me.vertices.foreach_set('co',V.ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index',F.ravel())
    me.polygons.add(len(F)); me.polygons.foreach_set('loop_start',np.arange(len(F),dtype=np.int32)*n)
    me.polygons.foreach_set('use_smooth',np.full(len(F),smooth_)); me.update(calc_edges=True)
    for k,v in at.items(): me.attributes.new(k,'FLOAT','POINT').data.foreach_set('value',np.asarray(v,np.float32))
    if mat: me.materials.append(mat)
    return me
def ob(name,data,loc=(0,0,0),parent=None):
    o=bpy.data.objects.new(name,data); sc.collection.objects.link(o); o.location=loc
    if parent: o.parent=parent
    return o
def grid(n,m,flip=False):
    i=np.arange(n*m).reshape(n,m); F=np.stack([i[:-1,:-1],i[:-1,1:],i[1:,1:],i[1:,:-1]],-1).reshape(-1,4)
    return F[:,::-1] if flip else F
_ico={}
def ico(k):
    if k not in _ico:
        bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=k,radius=1)
        _ico[k]=(np.array([v.co for v in bm.verts]),np.array([[v.index for v in f.verts] for f in bm.faces])); bm.free()
    return _ico[k]
def scatter(name,P,S,mat,k=1,sq=(1,1,1),parent=None):
    """many little balls in one mesh"""
    V,F=ico(k); n=len(P); VV=(V[None]*np.array(sq)*np.asarray(S)[:,None,None]+np.asarray(P)[:,None]).reshape(-1,3)
    return mesh(name,VV,(F[None]+np.arange(n)[:,None,None]*len(V)).reshape(-1,3),mat)
def block(name,c,size,mat,cell=.12,round_=.05,rough=.02,seed=0,parent=None,loc=(0,0,0)):
    """a dressed stone block: rounded edges, worn and slightly uneven"""
    c=np.array(c,float); h=np.array(size,float)/2; V=[]; F=[]; nv=0
    for ax in range(3):
        u,v=[a for a in range(3) if a!=ax]
        def line(a):
            r=min(round_,h[a]*.5); k=max(2,int(2*(h[a]-r)/cell)+2)
            return np.unique(np.concatenate([np.linspace(-h[a],-h[a]+r,5),np.linspace(-h[a]+r,h[a]-r,k),np.linspace(h[a]-r,h[a],5)]))
        U,Vv=line(u),line(v)
        for s in (-1,1):
            P=np.zeros((len(U),len(Vv),3)); P[...,ax]=s*h[ax]; P[...,u]=U[:,None]; P[...,v]=Vv[None,:]
            V.append(P.reshape(-1,3)); flip=(s<0)^(ax==1)
            F.append(grid(len(U),len(Vv),flip=not flip)+nv); nv+=len(U)*len(Vv)
    V=np.concatenate(V); F=np.concatenate(F)
    r=np.minimum(round_,h*.5); q=np.clip(V,-h+r,h-r); d=V-q; L=np.linalg.norm(d,axis=1,keepdims=True)
    nrm=d/np.maximum(L,1e-6); V=q+nrm*r.min()
    W_=V+c
    V=V+nrm*(fbm(W_*1.7,seed,3)*rough+fbm(W_*9,seed+5,2)*rough*.25)[:,None]
    # chips out of the edges
    edge=(np.abs(np.abs(V)-h)<r.min()*1.2).sum(1)>=2
    V=V-nrm*(np.clip(vnoise(W_*5.5,seed+9)-.25,0,1)*edge*min(.07,round_*1.4))[:,None]
    return ob(name,mesh(name,V+c,F,mat),loc,parent)

# ---------- materials ----------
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
        else: i.default_value=(*v,1) if isinstance(v,tuple) and i.type=='RGBA' else v
    def set(s,**kw):
        for k,v in kw.items(): s.put(k.replace('_',' '),v)
    def math(s,op,a,b=None,clamp=False):
        x=s.n('Math',operation=op,use_clamp=clamp)
        for i,v in enumerate((a,b)):
            if v is None: continue
            if hasattr(v,'links'): s.l(v,x.inputs[i])
            else: x.inputs[i].default_value=v
        return x.outputs[0]
    def attr(s,name): return s.n('Attribute',attribute_name=name).outputs['Fac']
    def value(s,name,v=0.): x=s.n('Value'); x.name=name; x.outputs[0].default_value=v; return x.outputs[0]
    def pos(s): return s.n('NewGeometry').outputs['Position']
    def obj(s): return s.n('TexCoord').outputs['Object']
    def noise(s,vec,scale,detail=4,rough=.55,stretch=None):
        if stretch:
            m=s.n('Mapping'); s.l(vec,m.inputs[0]); m.inputs['Scale'].default_value=stretch; vec=m.outputs[0]
        x=s.n('TexNoise'); s.l(vec,x.inputs['Vector'])
        for k,v in (('Scale',scale),('Detail',detail),('Roughness',rough)): x.inputs[k].default_value=v
        return x.outputs[0]
    def voro(s,vec,scale,feature='F1'): x=s.n('TexVoronoi',feature=feature); s.l(vec,x.inputs['Vector']); x.inputs['Scale'].default_value=scale; return x.outputs[0]
    def fit(s,x,a,b,c=0.,d=1.):
        m=s.n('MapRange'); s.l(x,m.inputs[0])
        for i,v in enumerate((a,b,c,d)):
            if hasattr(v,'links'): s.l(v,m.inputs[i+1])
            else: m.inputs[i+1].default_value=v
        return m.outputs[0]
    def mix(s,f,a,b):
        x=s.n('Mix',data_type='RGBA')
        for i,v in ((0,f),(6,a),(7,b)):
            if hasattr(v,'links'): s.l(v,x.inputs[i])
            else: x.inputs[i].default_value=v if i==0 else (*v,1)
        return x.outputs[2]
    def bump(s,*layers):
        prev=None
        for h,strength,dist in layers:
            x=s.n('Bump'); s.l(h,x.inputs['Height']); x.inputs['Distance'].default_value=dist; x.inputs['Strength'].default_value=strength
            if prev: s.l(prev,x.inputs['Normal'])
            prev=x.outputs[0]
        s.l(prev,s.b.inputs['Normal'])

def stone_look(g,vec,frost=1.,keep=None):
    """black basalt: mottled, pitted, with rime where snow can lie and in patches"""
    big=g.noise(vec,.9,5,.62); mid=g.noise(vec,7,4,.6); fine=g.noise(vec,45,3,.65); grain=g.noise(vec,260,2,.7); pit=g.voro(vec,38)
    col=g.mix(g.fit(big,.35,.68),(.012,.013,.016),(.050,.048,.047)); col=g.mix(g.fit(mid,.52,.75),col,(.085,.078,.070))
    col=g.mix(g.fit(grain,.64,.74),col,(.16,.16,.17))
    nz=g.n('SeparateXYZ'); g.l(g.n('NewGeometry').outputs['Normal'],nz.inputs[0])
    rime=g.math('MULTIPLY',g.fit(g.math('ADD',nz.outputs[2],g.math('MULTIPLY',g.math('SUBTRACT',g.noise(vec,14,4,.7),.5),1.4)),.38,.80),frost,clamp=True)
    patch=g.math('MULTIPLY',g.fit(g.noise(vec,2.3,7,.72),.58,.74),g.fit(g.noise(vec,90,2,.7),.40,.62))
    rime=g.math('ADD',rime,g.math('MULTIPLY',patch,.55*frost),clamp=True)
    if keep is not None: rime=g.math('MULTIPLY',rime,keep)
    col=g.mix(rime,col,(.62,.68,.76)); rough=g.math('ADD',g.fit(mid,.3,.7,.42,.72),g.math('MULTIPLY',rime,.2))
    mp=g.n('Mapping'); g.l(vec,mp.inputs[0]); mp.inputs['Rotation'].default_value=(.5,.75,.6)
    chisel=g.noise(mp.outputs[0],9,2,.5,(5.5,1.,1.)); stroke=g.math('ABSOLUTE',g.math('SUBTRACT',chisel,.5))
    bumps=((big,.35,.10),(mid,.55,.03),(stroke,.35,.02),(pit,.12,.003),(fine,.6,.008),(grain,.4,.0015))
    return col,rough,rime,bumps
def stone(name,frost=1.):
    g=G(name); col,rough,_,bumps=stone_look(g,g.pos(),frost); g.put('Base Color',col); g.put('Roughness',rough); g.bump(*bumps); return g.m
def ringstone():
    """the lock face: stone, with one clean inlay of worn bronze. Nothing glows: as 'wake' passes 's' the metal turns bright and takes the light"""
    g=G('ringstone'); o=g.obj(); gro=g.attr('groove'); ac=g.attr('across'); keep=g.fit(ac,1.0,1.25,0.,1.)
    col,rough,rime,bumps=stone_look(g,o,.8,keep)
    ink=g.attr('inlay'); s=g.attr('s'); wake=g.value('wake',-1.); wet=g.value('wet',-1.)
    q=g.n('SeparateXYZ'); g.l(g.pos(),q.inputs[0]); x,z=q.outputs[0],g.math('SUBTRACT',q.outputs[2],ZC)
    rr=g.math('SQRT',g.math('ADD',g.math('MULTIPLY',x,x),g.math('MULTIPLY',z,z))); th=g.math('ARCTAN2',z,x)
    cb=g.n('CombineXYZ'); g.l(g.math('MULTIPLY',th,9.),cb.inputs[0]); g.l(g.math('MULTIPLY',rr,520.),cb.inputs[1]); scratch=g.noise(cb.outputs[0],1.,3,.6)
    soft=g.noise(o,7,3,.55); mot=g.noise(o,38,6,.72); pits=g.fit(g.noise(o,800,2,.6),.66,.74)
    lit=g.fit(g.math('SUBTRACT',wake,s),-.012,.035)
    # the light's side of the wheel: a direction that swings round as the rings turn
    sx=g.value('sheenx',-.5); sz=g.value('sheenz',-.8)
    side=g.fit(g.math('ADD',g.math('MULTIPLY',x,sx),g.math('MULTIPLY',z,sz)),-2.0,2.0,0.,1.); facing=g.fit(g.math('ABSOLUTE',x),.6,3.6,1.,.55); sm=g.value('seam',0.)
    side=g.math('ADD',g.math('MULTIPLY',side,g.math('SUBTRACT',1.,sm)),g.math('MULTIPLY',facing,sm))
    brass=g.mix(g.fit(soft,.35,.65),(.55,.33,.13),(.80,.53,.22))
    brass=g.mix(g.math('MULTIPLY',g.math('SUBTRACT',1.,side),g.math('SUBTRACT',1.,g.value('near',1.))),brass,(.075,.050,.028))
    dull=g.mix(g.fit(mot,.42,.66),(.030,.024,.016),(.075,.058,.032))
    brass=g.mix(lit,dull,brass)
    brass=g.mix(g.fit(mot,.46,.64),brass,(.20,.115,.040)); brass=g.mix(g.math('MULTIPLY',pits,.6),brass,(.10,.07,.03))
    brass=g.mix(g.math('MULTIPLY',g.fit(scratch,.58,.72),.28),brass,(.90,.68,.32))
    patina=g.fit(ac,.50,.76); brass=g.mix(patina,brass,(.030,.024,.014))
    col=g.mix(g.fit(gro,0.,.5),col,(.030,.030,.034)); col=g.mix(ink,col,brass)
    wetk=g.math('MULTIPLY',g.fit(g.math('SUBTRACT',wet,s),0.,.015),g.fit(s,0.,.01,0.,1.)); wetk=g.math('MULTIPLY',wetk,ink)
    r=g.math('ADD',g.fit(mot,.35,.65,.22,.42),g.fit(scratch,.34,.66,-.07,.07)); r=g.mix(lit,g.math('ADD',r,.30),r); r=g.mix(patina,r,(.55,.55,.55)); r=g.mix(wetk,r,(.20,.20,.20))
    g.put('Base Color',col); g.put('Metallic',g.math('MULTIPLY',ink,g.fit(lit,0.,1.,.45,1.))); g.put('Roughness',g.mix(ink,rough,r))
    g.put('Emission Color',(1.0,.50,.14)); warm=g.math('ADD',g.math('MULTIPLY',g.math('MULTIPLY',side,side),g.value('glow',.05)),g.math('MULTIPLY',g.value('near',1.),g.fit(mot,.3,.7,.10,.38)))
    g.put('Emission Strength',g.math('MULTIPLY',g.math('MULTIPLY',ink,g.math('SUBTRACT',1.,patina)),g.math('MULTIPLY',lit,warm)))
    smoothk=g.math('SUBTRACT',1.,g.fit(ac,1.0,1.3,1.,0.))
    g.bump(*[(g.math('MULTIPLY',h,smoothk),k,d_) for h,k,d_ in bumps],(g.math('MULTIPLY',scratch,ink),.26,.0012),(g.math('MULTIPLY',pits,ink),.18,.0008),(g.math('MULTIPLY',mot,ink),.25,.003),(g.math('MULTIPLY',soft,ink),.2,.004)); return g
def iron():
    g=G('iron'); o=g.obj(); a=g.noise(o,70,5,.65); b=g.noise(o,500,3,.6)
    col=g.mix(g.fit(a,.4,.65),(.040,.040,.044),(.115,.092,.074))
    w=g.n('VectorMath',operation='ADD'); sc_=g.n('VectorMath',operation='SCALE'); nz=g.n('TexNoise'); g.l(o,nz.inputs['Vector']); nz.inputs['Scale'].default_value=130; g.l(nz.outputs['Color'],sc_.inputs[0]); sc_.inputs['Scale'].default_value=.012; g.l(o,w.inputs[0]); g.l(sc_.outputs[0],w.inputs[1])
    patch=g.fit(g.noise(o,42,8,.72),.50,.66); feather=g.fit(g.noise(w.outputs[0],520,5,.7),.46,.66); speck=g.fit(g.noise(o,900,2,.6),.66,.72)
    ln_=g.n('VectorMath',operation='LENGTH'); g.l(g.math('ABSOLUTE',0.) if False else o,ln_.inputs[0])
    fr=g.math('MULTIPLY',g.math('ADD',g.math('MULTIPLY',patch,feather),g.math('MULTIPLY',speck,.25),clamp=True),g.fit(ln_.outputs['Value'],.012,.030,.10,1.))
    col=g.mix(fr,col,(.62,.72,.88)); g.put('Base Color',col); g.put('Metallic',g.math('SUBTRACT',.9,g.math('MULTIPLY',fr,.9)))
    g.put('Roughness',g.math('ADD',g.fit(a,.3,.7,.30,.48),g.math('MULTIPLY',fr,.1)))
    g.bump((a,.25,.003),(b,.3,.0003),(fr,.7,.0007)); return g.m
def bronze():
    g=G('bronze'); o=g.pos(); a=g.noise(o,9,5,.65); b=g.noise(o,70,3,.6)
    col=g.mix(g.fit(a,.4,.66),(.050,.036,.018),(.30,.19,.075)); col=g.mix(g.fit(g.noise(o,3.5,6,.7),.55,.68),col,(.045,.085,.072))
    g.put('Base Color',col); g.set(Metallic=.9); g.put('Roughness',g.fit(b,.3,.7,.3,.55)); g.bump((a,.4,.01),(b,.35,.002)); return g.m
def snow(name='snow',bumpk=1.):
    g=G(name); o=g.pos(); a=g.noise(o,2.2,5,.6); b=g.noise(o,22,4,.6); c=g.noise(o,160,2,.7)
    g.set(Base_Color=(.80,.83,.88),Roughness=.5,IOR=1.31,Subsurface_Weight=1.,Subsurface_Scale=.04)
    g.b.inputs['Subsurface Radius'].default_value=(.6,.8,1.)
    g.put('Roughness',g.fit(c,.56,.70,.62,.16)); g.bump((a,.5*bumpk,.10),(b,.55*bumpk,.018),(c,.5*bumpk,.004)); return g.m
def clear(name,ior,rough=0.,col=(1,1,1)):
    g=G(name); g.set(Base_Color=col,Roughness=rough,IOR=ior,Transmission_Weight=1.); return g.m
def glow_flat(name,col,power):
    g=G(name); g.set(Base_Color=(0,0,0),Emission_Color=col,Emission_Strength=power); return g.m

STONE=stone('stone'); ROCK=stone('rock',1.45); RING=ringstone(); IRON=iron(); BRONZE=bronze(); SNOW=snow(); WATER=clear('water',1.33)
FLAKEAIR=G('airflake'); FLAKEAIR.set(Base_Color=(.85,.88,.95),Roughness=.6,Emission_Color=(.55,.65,.85),Emission_Strength=.12); FLAKEAIR=FLAKEAIR.m

# ---------- the pattern of the lock ----------
def pol(r,deg): a=math.radians(deg); return np.array((r*math.cos(a),r*math.sin(a)))
# the channel the drop takes: from the iron stud, down, along the outer circle, then down the arm at 120 degrees
START=99.5
PATH=[pol(2.578,START),pol(2.45,START)]+[pol(2.45,a) for a in np.linspace(START,120,30)[1:]]+[pol(2.2,120)]
PATH=np.array(PATH); PLEN=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(PATH,axis=0),axis=1))])
def along(s): return np.array((np.interp(s,PLEN,PATH[:,0]),np.interp(s,PLEN,PATH[:,1])))
S_ARC=PLEN[1]; S_TURN=PLEN[-2]; S_IN=PLEN[-1]; S_CENTRE=S_IN+2.2
def star_segments():
    """the snowflake made vast: six thick arms with one level of branches, inside two quiet hexagons"""
    seg=[]
    for k in range(6):
        a=60*k; inward=(a==120)
        def s_at(r): return S_IN+(2.2-r) if inward else S_CENTRE+r
        cuts=np.linspace(.08,2.215,14)
        for r0,r1 in zip(cuts,cuts[1:]): seg.append((pol(r0,a),pol(r1,a),s_at(r0),s_at(r1),.062-.020*r0/2.2))
        for r,L,h in ((.27,.19,.040),(.72,.33,.042),(1.29,.47,.044),(1.82,.34,.036)):
            base=pol(r,a)
            for side in (-1,1): seg.append((base,base+pol(L,a+side*60),s_at(r),s_at(r)+L,h))
        for R_,half in ((2.15,.018),): seg.append((pol(R_,a),pol(R_,a+60),s_at(R_),s_at(R_)+.25,half))
    return seg
STAR=star_segments()
def seg_dist(P,a,b):
    d=b-a; t=np.clip(((P-a)@d)/(d@d),0,1); return np.linalg.norm(P-a-t[:,None]*d,axis=1),t
def grooves(P,circles,segs,channel=False):
    """for points on the face (x,z from the centre): groove depth 0..1, inlay 0..1 and the light's distance"""
    n=len(P); depth=np.zeros(n); inlay=np.zeros(n); s=np.full(n,99.); across=np.full(n,9.)
    def take(d,half,sv,fine=False):
        nonlocal depth,inlay,s
        dp=np.clip((half-d)/(half*.24),0,1); il=np.clip((half*.77-d)/(half*.05)+.5,0,1); np.minimum.at(across,np.arange(n),d/half)
        m=(d<half*1.5)&((sv<s)|(depth<=0))&(dp>=depth*.6)
        s=np.where(m,sv,s); depth=np.maximum(depth,dp); inlay=np.maximum(inlay,il)
    for R,half,sfun in circles:
        r=np.hypot(P[:,0],P[:,1]); th=np.degrees(np.arctan2(P[:,1],P[:,0]))%360
        take(np.abs(r-R),half,sfun(th))
    for a,b,s0,s1,half in segs:
        lo=np.minimum(a,b)-.08; hi=np.maximum(a,b)+.08; k=np.nonzero(((P>lo)&(P<hi)).all(1))[0]
        if not len(k): continue
        d,t=seg_dist(P[k],a,b); dp=np.clip((half-d)/(half*.24),0,1); il=np.clip((half*.77-d)/(half*.05)+.5,0,1); sv=s0+(s1-s0)*t; across[k]=np.minimum(across[k],d/half)
        near=d<half*1.5; m=near&((sv<s[k])|(depth[k]<=0))&(dp>=depth[k]*.6)
        s[k]=np.where(m,sv,s[k]); depth[k]=np.maximum(depth[k],dp); inlay[k]=np.maximum(inlay[k],il)
    if channel:
        for i in range(len(PATH)-1):
            half=.020 if i<len(PATH)-2 else .034
            lo=np.minimum(PATH[i],PATH[i+1])-.06; hi=np.maximum(PATH[i],PATH[i+1])+.06; k=np.nonzero(((P>lo)&(P<hi)).all(1))[0]
            if not len(k): continue
            d,t=seg_dist(P[k],PATH[i],PATH[i+1]); dp=np.clip((half-d)/(half*.24),0,1); il=np.clip((half*.77-d)/(half*.05)+.5,0,1); across[k]=np.minimum(across[k],d/half); sv=PLEN[i]+(PLEN[i+1]-PLEN[i])*t
            m=dp>0
            s[k]=np.where(m,np.where(depth[k]>0,np.minimum(s[k],sv),sv),s[k]); depth[k]=np.maximum(depth[k],dp); inlay[k]=np.maximum(inlay[k],il)
    return depth,inlay,s,np.minimum(across,1.5)
def frame_circle(th):
    """the light goes round the outer circle both ways from where the drop meets it"""
    d=(th-START)%360; ccw=S_ARC+2.45*np.radians(d); cw=S_ARC+2.45*np.radians(360-d)
    return np.where(d<=20.5,ccw,np.minimum(ccw,cw)+.25)
def frame_ferns():
    """small frost ferns growing inward from the outer circle"""
    out=[]
    for k in range(36):
        a=10*k+5
        if 90<a<125: continue
        base=pol(2.45,a); sv=float(frame_circle(np.array([float(a)]))[0]); L=.13 if k%3==1 else .075
        tip=pol(2.45+L*.75,a); out.append((base,tip,sv,sv+L,.011))
        for side in (-1,1):
            q=pol(2.45+L*.3,a); out.append((q,q+pol(L*.5,a+side*55),sv+L*.3,sv+L*.8,.008))
    return out
# ring: inner radius, outer radius, how far it stands out, circle grooves, segments
RINGS=[
 (0.0,.545,.165,[],[]),
 (.565,1.130,.120,[],[]),
 (1.150,1.700,.140,[],[]),
 (1.720,2.200,.105,[],[]),
 (2.215,2.680,.170,[(2.45,.020,frame_circle)],[]),
]
def ring_half(i,side):
    r0,r1,dep,circles,extra=RINGS[i]; t0,t1=(90,270) if side<0 else (-90,90); frame=i==4
    def axis(a,b,coarse,fine=None,fa=0,fb=0):
        if fine is None or fb<=a or fa>=b: return np.linspace(a,b,int((b-a)/coarse)+2)
        fa,fb=max(a,fa),min(b,fb)
        return np.unique(np.concatenate([np.linspace(a,fa,int((fa-a)/coarse)+2),np.linspace(fa,fb,int((fb-fa)/fine)+2),np.linspace(fb,b,int((b-fb)/coarse)+2)]))
    th=axis(math.radians(t0),math.radians(t1),.0036,.00058,math.radians(96),math.radians(123)) if frame else np.linspace(math.radians(t0),math.radians(t1),int(math.pi/.0036))
    ch=.022
    rr=np.concatenate([[r0],np.linspace(r0+.002,r0+ch,5),axis(r0+ch,r1-ch,.0055,.0016 if frame else None,2.225,2.64)[1:-1],np.linspace(r1-ch,r1-.002,5),[r1]])
    if i==0: rr=rr[5:]; rr=np.concatenate([[.002],rr])
    R,T=np.meshgrid(rr,th,indexing='ij'); P=np.stack([R*np.cos(T),R*np.sin(T)],-1).reshape(-1,2)
    segs=extra+(STAR if i<4 else [])
    if i<4: segs=[q for q in segs if max(np.linalg.norm(q[0]),np.linalg.norm(q[1]))>r0 and min(np.linalg.norm(q[0]),np.linalg.norm(q[1]))<r1]
    if i==4: segs=extra+[(pol(2.2,120),pol(2.30,120),S_IN,S_IN-.1,.026)]
    d,il,s,ac=grooves(P,circles,segs,channel=frame)
    if i<4: keep=(R.ravel()>r0+ch*1.4)&(R.ravel()<r1-ch*1.4); d*=keep; il*=keep
    r=R.ravel()
    edge=np.minimum((r-r0) if i else 9.,r1-r); cham=np.clip(1-edge/ch,0,1); P3=np.stack([P[:,0],0*r,P[:,1]],1)
    chip=np.clip(vnoise(P3*9.0,51+i)-.18,0,1)*np.clip(1-edge/.075,0,1)*(np.clip((np.abs(np.degrees(np.arctan2(P[:,1],P[:,0]))-START)-6)/6,0,1) if frame else 1.)
    tool=np.abs(vnoise(np.stack([(P[:,0]+P[:,1])*26,0*r,(P[:,0]-P[:,1])*6],1),61+i))
    clean=1-np.clip(d*4,0,1); flat_=1-np.clip((1.3-ac)*3,0,1); lift=dep-chip*.055*flat_-tool*.0028*flat_-cham**2*.030+(fbm(P3*5+i,31+i,3)*.0035+fbm(P3*40,41+i,2)*.0007)*flat_
    if i==0: lift+=.035*np.clip(1-r/.22,0,1)**.6                                        # a boss at the centre
    y=-lift+d*(.008 if frame else .012)
    V=np.stack([P[:,0],y,P[:,1]],1); n,m=R.shape
    F=[grid(n,m,flip=False)]; s_=[s]; d_=[d]; il_=[il]; ac_=[ac]; Vs=[V]; nv=len(V)
    for row in ([0,n-1] if i else [n-1]):                                               # the side walls, back to the door
        a=V.reshape(n,m,3)[row]; b=a.copy(); b[:,1]=.02; q=np.concatenate([a,b]); Vs.append(q); f=grid(2,m,flip=(row==0))+nv; F.append(f); nv+=len(q)
        for L in (s_,d_,il_,ac_): L.append(np.zeros(2*m))
    V=np.concatenate(Vs); F=np.concatenate(F)
    halo=np.zeros(len(P))
    for a_,b_,s0,s1,half in (segs):
        lo=np.minimum(a_,b_)-.12; hi=np.maximum(a_,b_)+.12; k=np.nonzero(((P>lo)&(P<hi)).all(1))[0]
        if not len(k): continue
        dd,tt=seg_dist(P[k],a_,b_); h_=np.clip(1-dd/(half*4.5),0,1)**2; m=(h_>halo[k])&(d[k]<.05); halo[k]=np.where(h_>halo[k],h_,halo[k])
        s[k]=np.where(m&(d[k]<=0),s0+(s1-s0)*tt,s[k])
    if i<4: halo*=keep
    halo=np.concatenate([halo,np.zeros(len(V)-len(halo))])
    # make sure the face looks towards the camera (-y)
    a,b,c=V[F[0][0]],V[F[0][1]],V[F[0][2]]
    if np.cross(b-a,c-a)[1]>0: F=F[:,::-1]
    me=mesh(f'ring{i}_{side}',V,F,RING.m,across=np.concatenate(ac_),halo=halo,inlay=np.concatenate(il_),groove=np.concatenate(d_),s=np.concatenate(s_))
    me.set_sharp_from_angle(angle=math.radians(52))
    return me

# ---------- doors, portal, cliff ----------
def empty(name,loc): o=ob(name,None,loc); return o
HINGE={-1:empty('hinge_l',(-LEAF_W,0,0)),1:empty('hinge_r',(LEAF_W,0,0))}
RINGOB=[]
def rod(name,a,b,r,mat,parent=None,seg=24):
    a,b=Vector(a),Vector(b); d=b-a; t=np.arange(seg)*2*math.pi/seg; L=d.length
    prof=[(0.001,0),(r*.92,0),(r,r*.08),(r,L-r*.08),(r*.92,L),(.001,L)]
    V=np.array([[pr*math.cos(q),pr*math.sin(q),z] for pr,z in prof for q in t]); n=len(prof)
    i=np.arange(n*seg).reshape(n,seg); F=np.stack([i[:-1],np.roll(i[:-1],-1,1),np.roll(i[1:],-1,1),i[1:]],-1).reshape(-1,4)
    me=mesh(name,V,F,mat); me.set_sharp_from_angle(angle=.7); o=ob(name,me,a,parent); o.rotation_euler=d.to_track_quat('Z','Y').to_euler(); return o
def stud(name,at,r,h,mat,parent=None,sides=48,dome=.35,rough=0.):
    """a boss: a low disc with a rounded shoulder, facing the camera"""
    prof=[(r,0),(r,h*.55),(r*.96,h*.85),(r*.88,h),(r*.66,h*1.02),(r*.62,h*.9),(r*.55,h*.92),(r*.3,h*(1+dome*.5)),(.0005,h*(1+dome*.6))]
    fine=[]
    for (a,b),(c,d) in zip(prof,prof[1:]):
        for u in np.linspace(0,1,8,endpoint=False): fine.append((lerp(a,c,u),lerp(b,d,u)))
    fine.append(prof[-1]); P=np.array(fine); t=np.arange(sides)*2*math.pi/sides
    V=np.stack([P[:,:1]*np.cos(t),-np.repeat(P[:,1:],sides,1),P[:,:1]*np.sin(t)],-1).reshape(-1,3)
    if rough: V[:,1]+=fbm(V*260,3,3)*rough
    n=len(P); i=np.arange(n*sides).reshape(n,sides); F=np.stack([i[:-1],np.roll(i[:-1],-1,1),np.roll(i[1:],-1,1),i[1:]],-1).reshape(-1,4)[:,::-1]
    me=mesh(name,V,F,mat); me.set_sharp_from_angle(angle=.8); return ob(name,me,at,parent)

for side in (-1,1):
    hg=HINGE[side]; hx=side*LEAF_W
    for i in range(5):
        o=ob(f'ring{i}_{side}',ring_half(i,side),(-hx,0,ZC),hg); RINGOB.append((i,o))
    # the leaf: a great slab with a raised border of dressed stone and bronze straps
    cx=-side*LEAF_W/2
    block('leaf',(cx,.27,LEAF_H/2),(LEAF_W-.004,.5,LEAF_H),STONE,.09,.012,.006,3+side,hg)
    for z0,z1 in ((.05,.55),(8.45,8.95)):
        block('rail',(cx,0,(z0+z1)/2),(LEAF_W-.02,.09,z1-z0),STONE,.07,.025,.008,7+side,hg)
    block('stile',(cx+side*(LEAF_W/2-.24),0,4.5),(.46,.085,7.86),STONE,.07,.025,.008,11+side,hg)
    for z in (.86,7.32,8.05):
        block('strap',(cx,-.012,z),(LEAF_W-.05,.05,.20),BRONZE,.05,.012,.003,13,hg)
        for k in range(7):
            stud('rivet',(cx-LEAF_W/2+.24+k*(LEAF_W-.48)/6,-.035,z),.045,.035,BRONZE,hg,20,.8)
# the stud the flake lands on
P0=pol(2.578,START); P0=Vector((P0[0],-.170,ZC+P0[1]))
STUD=stud('stud',(P0.x+LEAF_W,P0.y,P0.z),.040,.012,IRON,HINGE[-1],240,.25,.00012)
FACE_Y=P0.y-.012*(1+.25*.6)
for k in range(12):                                                                      # hex studs round the frame
    a=30*k+15; q=pol(2.57,a)
    if abs(a-105)<12: continue
    sd=-1 if q[0]<0 else 1
    stud('hex',(q[0]-sd*LEAF_W,-.17,ZC+q[1]),.05,.03,IRON,HINGE[sd],6,.7)

# the portal: jambs, lintel and sill, in courses
for side in (-1,1):
    z=-.02; k=0
    for hh in (1.55,1.35,1.5,1.3,1.45,1.25,.95):
        block('jamb',(side*(3.95+.02*(k%2)),.05,z+hh/2),(1.42+.06*((k*7)%3),1.25,hh-.018),STONE,.10,.045,.022,20+k+side*3); z+=hh; k+=1
    block('plinth',(side*4.1,-.18,.3),(1.95,1.7,.62),STONE,.09,.06,.025,60+side)
    block('outer',(side*5.25,.55,4.6),(1.25,1.1,9.6),STONE,.16,.09,.05,62+side)
for k,(x,w) in enumerate(((-3.35,3.0),(-.15,3.35),(3.2,3.3))):
    block('lintel',(x,.0,9.66),(w-.03,1.5,1.3),STONE,.10,.06,.025,70+k)
block('cornice',(0,-.14,10.47),(11.2,1.8,.34),STONE,.09,.07,.02,75)
for side in (-1,1): block('footing',(side*4.15,.1,-.52),(2.0,1.5,1.02),STONE,.1,.05,.02,77+side)
block('sill',(0,.2,-.11),(7.0,1.5,.2),STONE,.08,.04,.012,76)

def column(V_,F_,cx,cy,z0,z1,r,rot,seed):
    """one six-sided length of basalt: flat faces, worn arrises, never quite true. Added to the lists for one big mesh"""
    R=np.random.default_rng(seed); nz=max(3,int((z1-z0)/.16)+2)
    zs=np.concatenate([[z0,z0+.012,z0+.045],np.linspace(z0+.10,z1-.10,nz),[z1-.045,z1-.012,z1]])
    shrink=np.ones(len(zs)); shrink[[0,-1]]=.84; shrink[[1,-2]]=.93; shrink[[2,-3]]=.985
    corners=[]
    for k in range(6):
        a=rot+k*math.pi/3+R.uniform(-.13,.13); corners.append((math.cos(a)*r*R.uniform(.86,1.12),math.sin(a)*r*R.uniform(.86,1.12)))
    ring=[]
    for k in range(6):
        a=np.array(corners[k]); b=np.array(corners[(k+1)%6])
        for u in (.05,.2,.4,.6,.8,.95): ring.append(a+(b-a)*u)
    ring=np.array(ring); n=len(ring); lean=R.normal(0,.012,2); top=R.normal(0,.10,2)
    P=np.zeros((len(zs),n,3))
    P[...,:2]=ring[None]*shrink[:,None,None]+np.array((cx,cy))+lean*(zs-z0)[:,None,None]
    P[...,2]=zs[:,None]; P[-3:,:,2]+=(ring@top)[None]
    nrm=np.concatenate([ring/np.linalg.norm(ring,axis=1)[:,None],np.zeros((n,1))],1)
    d=fbm(P*1.9,seed%97,3)*.045+fbm(P*8,seed%89,2)*.012-np.clip(vnoise(P*3.3,seed%83)-.30,0,1)*.12
    P=P+nrm[None]*d[...,None]
    m=len(zs); base=sum(len(v) for v in V_); idx=np.arange(m*n).reshape(m,n)+base
    V_.append(P.reshape(-1,3)); F_.append(np.stack([idx[:-1],np.roll(idx[:-1],-1,1),np.roll(idx[1:],-1,1),idx[1:]],-1).reshape(-1,4))
    for row,z,flip in ((0,z0,True),(m-1,z1,False)):                                      # close the ends
        c=P[row].mean(0); cur=sum(len(v) for v in V_); V_.append(c[None])
        a=idx[row]; b=np.roll(a,-1); q=np.stack([a,b,np.full(n,cur),np.full(n,cur)],1)
        F_.append(q[:,[1,0,2,3]] if flip else q)
def cliff():
    """columns of basalt round the portal, broken off at all heights, each step holding its snow"""
    V=[]; F=[]; caps=[]; R=np.random.default_rng(8); dx=.66
    def nz(a,b,seed): return float(vnoise(np.array([[a,b,.5]]),seed)[0])
    for side in (-1,1):
        for row in range(4):
            x=5.65+.33*(row%2)+row*.1
            while x<24:
                X=side*x; far=min(1,(x-5.65)/7); free=min(1,(x-5.65)/2.4)
                bay=1.15*nz(X*.27,row*.2,61)+.45*nz(X*.9,row,62)                            # buttresses and bays
                cy=.85-row*.55*(.3+.7*free)-far*row*.4-bay*free*(.5+.25*row)+R.uniform(-.2,.2)
                skyline=9.3+far*3.2+2.6*nz(X*.21,0,21)+1.3*nz(X*.8,0,22)+R.uniform(-.7,.7)
                height=skyline*(1.0,.66,.40,.17)[row]*(1+.45*nz(X*.55,row*3.1,23))*R.uniform(.82,1.15)
                z=GROUND-.5; top=GROUND+max(.45,height); r=R.uniform(.31,.45); tilt=nz(X*.15,0,63)*.07
                while z<top-.05:
                    z2=min(top,z+R.uniform(.7,4.4))
                    if top-z2<.7: z2=top
                    column(V,F,X+tilt*z+R.uniform(-.05,.05),cy+R.uniform(-.07,.07),z,z2-.008,r*R.uniform(.93,1.07),R.uniform(-.2,.2),int(R.integers(1,1<<20)))
                    z=z2
                if R.random()<.8: caps.append((X+tilt*top,cy,top,r))
                x+=dx*R.uniform(.82,1.12)
    V=np.concatenate(V); F=np.concatenate(F)
    me=mesh('cliff',V,F,ROCK); me.set_sharp_from_angle(angle=math.radians(38)); ob('cliff',me)
    # snow caps: a soft mound on every broken top
    CV=[]; CF=[]; nv=0
    Vi,Fi=ico(4)
    for k,(cx,cy,top,r) in enumerate(caps):
        U=Vi*np.array((r*R.uniform(.8,1.0),r*R.uniform(.8,1.0),R.uniform(.045,.15))); U[:,2]=np.maximum(U[:,2],-.02)
        P=U+np.array((cx,cy,top-.02)); P=P+(fbm(P*5,33,3)*.07)[:,None]*Vi*np.array((1,1,.7))
        CV.append(P); CF.append(Fi+nv); nv+=len(P)
    ob('caps',mesh('caps',np.concatenate(CV),np.concatenate(CF),SNOW))
    # solid rock behind, so no light leaks between the columns
    for side in (-1,1):
        P=[(side*4.9,1.35,GROUND-1),(side*30,1.35,GROUND-1),(side*30,1.35,4.5),(side*9,1.35,4.8),(side*4.9,1.35,6.2)]
        ob('back',mesh('back',P,[list(range(5))],ROCK,False))
cliff()
R=np.random.default_rng(4)
for k in range(46):                                                                      # fallen rock at the foot
    side=-1 if k%2 else 1; x=side*R.uniform(5.6,14); y=R.uniform(-4.5,-.6)*(1 if abs(x)>7 else .35)-.3; s=R.uniform(.2,1.0)*(1.6 if abs(x)>8 else 1)
    V,F=ico(4); V=V*np.array((s,s*.8,s*.62)); Q=V+np.array((x,y,GROUND+s*.2))
    V=V*(1+.45*fbm(Q*1.4,80+k,4))[:,None]
    for _ in range(7):
        nn=R.normal(size=3); nn/=np.linalg.norm(nn); h_=V@nn-s*R.uniform(.45,.8); V=V-np.where(h_>0,h_,0)[:,None]*nn; me=mesh('rock',V+np.array((x,y,GROUND+s*.15)),F,ROCK); me.set_sharp_from_angle(angle=math.radians(35)); ob('rock',me)

# ---------- steps and snow ----------
STEPS=[(-.78-.52*k,-.17*k) for k in range(5)]                                            # front edge y, height of tread
def snow_sheet(name,x0,x1,y0,y1,z,th,nx,ny,seed,worn=True,edge=.10):
    xs=np.linspace(x0,x1,nx); ys=np.linspace(y0,y1,ny); X,Y=np.meshgrid(xs,ys,indexing='ij'); P=np.stack([X,Y,0*X+z],-1)
    t=th*(1+.55*fbm(P*1.3,seed,3)+.18*fbm(P*6,seed+1,3))
    if worn: t*=1-.55*np.exp(-((X-.4+.5*fbm(P*.6,seed+2,2))/1.0)**2)
    fy=np.clip((Y-y0-.04*fbm(P*4,seed+3,3)-.02)/edge,0,1); fx=np.clip(np.minimum(X-x0,x1-X)/edge,0,1)
    t=t*np.sqrt(fy*(2-fy))*np.sqrt(fx*(2-fx))
    Z=z-.012+np.maximum(t,0)
    V=np.stack([X,Y,Z],-1).reshape(-1,3); me=mesh(name,V,grid(nx,ny,True),SNOW)
    a,b,c=V[me.polygons[0].vertices[0]],V[me.polygons[0].vertices[1]],V[me.polygons[0].vertices[2]]
    if np.cross(b-a,c-a)[2]<0: me.flip_normals()
    return ob(name,me)
for k,(yf,zt) in enumerate(STEPS):
    w=7.4+.9*k
    xx=-w/2; j=0; R2=np.random.default_rng(100+k)
    while xx<w/2-.3:
        ww=min(R2.uniform(1.2,2.4),w/2-xx)
        block('step',(xx+ww/2,yf+.33,zt-.09),(ww-.016,.66,.178),STONE,.055,.028,.010,110+k*9+j); xx+=ww; j+=1
    snow_sheet('stepsnow',-w/2+.02,w/2-.02,yf+.035,yf+.52 if k else .0,zt,.085,int(w*70),48,130+k)
snow_sheet('lintelsnow',-5.6,5.6,-1.06,.7,10.64,.22,420,40,150,False,.18)
for side in (-1,1):
    snow_sheet('plinthsnow',side*4.1-.97,side*4.1+.97,-1.02,-.55,.62,.13,90,30,151+side,False,.12)
def ground():
    u=np.linspace(-1,1,420); xs=np.sign(u)*np.abs(u)**1.7*42
    v=np.linspace(0,1,480); ys=.3-v**1.6*48
    X,Y=np.meshgrid(xs,ys,indexing='ij'); P=np.stack([X,Y,0*X],-1)
    Z=GROUND+.16*fbm(P*.22,160,3)+.045*fbm(P*1.3,161,3)+.012*fbm(P*6,162,2)
    path=np.exp(-((X-.5-.6*fbm(P*.18,163,2))/.9)**2)*np.clip((-Y-2.5)/2,0,1); Z-=.05*path
    Z+=np.clip((np.abs(X)-5)/6,0,1)*np.clip((Y+9)/8,0,1)*(.5+.5*fbm(P*.35,164,3))
    Z+=np.exp(-((Y+1.6-.8*fbm(P*.3,165,3))/1.3)**2)*np.clip((np.abs(X)-4.9)/1.2,0,1)*(.75+.5*fbm(P*.6,166,3))
    Z-=np.clip((Y+2.6)/.5,0,1)*np.clip((3.75-np.abs(X))/.3,0,1)*.4                      # under the steps
    V=np.stack([X,Y,Z],-1).reshape(-1,3); me=mesh('ground',V,grid(len(xs),len(ys),True),SNOW)
    ob('ground',me)
    return me
ground()
# inside: a snowfield running away to the dawn
def beyond():
    xs=np.linspace(-40,40,260); ys=np.linspace(.8,60,300); X,Y=np.meshgrid(xs,ys,indexing='ij'); P=np.stack([X,Y,0*X],-1)
    Z=-.05+.14*fbm(P*.3,170,3)*np.clip((Y-1)/3,0,1)+.03*fbm(P*2,171,2)-np.clip((Y-12)/30,0,1)*2.5
    V=np.stack([X,Y,Z],-1).reshape(-1,3); ob('beyond',mesh('beyond',V,grid(len(xs),len(ys)),SNOW))
beyond()
def mountains():
    """far peaks and the sky they stand against, seen only through the gate"""
    g=G('sky'); g.t.nodes.remove(g.b); q=g.n('SeparateXYZ'); g.l(g.pos(),q.inputs[0]); x,z=q.outputs[0],q.outputs[2]
    h=g.fit(z,-4,40); col=g.n('ValToRGB'); e=col.color_ramp.elements
    stops=[(0,(1.0,.45,.12)),(.22,(1.0,.66,.26)),(.36,(.95,.52,.34)),(.50,(.27,.24,.33)),(.72,(.065,.090,.155)),(1,(.012,.018,.040))]
    while len(e)<len(stops): e.new(.5)
    for i,(p,c) in enumerate(stops): e[i].position=p; e[i].color=(*c,1)
    g.l(h,col.inputs[0])
    sun=g.math('ADD',g.math('POWER',g.math('DIVIDE',g.math('SUBTRACT',x,1.6),11.),2),g.math('POWER',g.math('DIVIDE',g.math('SUBTRACT',z,5.0),9.),2))
    halo=g.math('POWER',2.718,g.math('MULTIPLY',sun,-1.))
    c=g.mix(g.math('MULTIPLY',halo,.9,clamp=True),col.outputs[0],(1.0,.86,.55))
    em=g.n('Emission'); g.l(c,em.inputs[0]); st=g.math('MULTIPLY',g.math('ADD',1.,g.math('MULTIPLY',halo,5.)),g.value('skyk',.0)); g.l(st,em.inputs[1]); g.l(em.outputs[0],g.out.inputs[0])
    V=[(-90,62,-8),(90,62,-8),(90,62,160),(-90,62,160)]; o=ob('sky',mesh('sky',V,[[0,1,2,3]],g.m)); o.visible_shadow=False
    mats=[]
    for k,(y,base,amp,c_) in enumerate(((58,4.0,5.5,(.55,.30,.30)),(50,2.0,3.6,(.28,.16,.24)))):
        xs=np.linspace(-80,80,700); P=np.stack([xs*.09,0*xs,0*xs+k*5],1)
        top=base+amp*(1-np.abs(vnoise(P,200+k)))**2+1.4*fbm(P*3.3,201+k,4)
        V=np.concatenate([np.stack([xs,0*xs+y,0*xs-9],1),np.stack([xs,0*xs+y,top],1)]); n=len(xs)
        F=np.array([[i,i+1,n+i+1,n+i] for i in range(n-1)])
        m=G(f'mount{k}'); m.t.nodes.remove(m.b); em=m.n('Emission'); q=m.n('SeparateXYZ'); m.l(m.pos(),q.inputs[0])
        cc=m.mix(m.fit(q.outputs[2],-2,base+amp,0,1),(c_[0]*1.9,c_[1]*1.7,c_[2]*1.2),c_); m.l(cc,em.inputs[0]); m.l(m.value('skyk',0.),em.inputs[1]); m.l(em.outputs[0],m.out.inputs[0])
        o=ob('mount',mesh('mount',V,F,m.m)); o.visible_shadow=False; mats.append(m)
    xs=np.linspace(-60,60,600); P=np.stack([xs*.16,0*xs,0*xs+9],1)
    top=-.6+3.4*(1-np.abs(vnoise(P,240)))**2+.7*fbm(P*4,241,4)-2.2*np.exp(-((xs-1)/7)**2)
    V=np.concatenate([np.stack([xs,0*xs+36,0*xs-14],1),np.stack([xs,0*xs+36,top],1)]); n=len(xs); F=np.array([[i,i+1,n+i+1,n+i] for i in range(n-1)])
    m=G('mount2'); m.t.nodes.remove(m.b); em=m.n('Emission'); q=m.n('SeparateXYZ'); m.l(m.pos(),q.inputs[0])
    cc=m.mix(m.fit(q.outputs[2],-6,2,0,1),(.75,.40,.30),(.13,.085,.17)); m.l(cc,em.inputs[0]); m.l(m.value('skyk',0.),em.inputs[1]); m.l(em.outputs[0],m.out.inputs[0])
    o=ob('mount',mesh('mount',V,F,m.m)); o.visible_shadow=False; mats.append(m)
    return [g]+mats
SKYM=mountains()
def mist():
    g=G('mist'); g.t.nodes.remove(g.b); q=g.n('SeparateXYZ'); g.l(g.pos(),q.inputs[0]); x,z=q.outputs[0],q.outputs[2]
    body=g.math('MULTIPLY',g.fit(z,0.,3.2,1.,0.),g.fit(g.noise(g.pos(),1.3,5,.65,(.6,1.,2.2)),.35,.68))
    a=g.math('MULTIPLY',g.math('MULTIPLY',body,g.fit(g.math('ABSOLUTE',x),1.4,3.0,1.,0.)),g.value('k',0.),clamp=True)
    tr=g.n('BsdfTransparent'); em=g.n('Emission'); em.inputs[0].default_value=(1.0,.62,.30,1); em.inputs[1].default_value=1.5
    mx=g.n('MixShader'); g.l(a,mx.inputs[0]); g.l(tr.outputs[0],mx.inputs[1]); g.l(em.outputs[0],mx.inputs[2]); g.l(mx.outputs[0],g.out.inputs[0])
    for y,zo in ((.9,0.),(2.4,.4)):
        o=ob('mist',mesh('mist',[(-3.2,y,-.05+zo),(3.2,y,-.05+zo),(3.2,y,3.4+zo),(-3.2,y,3.4+zo)],[[0,1,2,3]],g.m)); o.visible_shadow=o.visible_diffuse=False
    return g
MIST=mist()

# ---------- the lantern someone left on the second step ----------
def icicles():
    R=np.random.default_rng(17); V=[]; F=[]; nv=0; seg=10; t=np.arange(seg)*2*math.pi/seg
    for k in range(120):
        x=R.uniform(-5.55,5.55); y=-1.02+R.normal(0,.012); L=R.uniform(.05,.55)**1.0*(1 if R.random()<.8 else 1.8); r=R.uniform(.012,.034)*(.5+L)
        u=np.linspace(0,1,14); rr=r*(1-u)**.8*(1+.22*np.sin(u*17+k))+.0015
        P=np.stack([x+rr[:,None]*np.cos(t),y+rr[:,None]*np.sin(t),np.repeat((10.31-u*L)[:,None],seg,1)],-1).reshape(-1,3)
        i=np.arange(14*seg).reshape(14,seg)+nv; V.append(P); F.append(np.stack([i[:-1],i[1:],np.roll(i[1:],-1,1),np.roll(i[:-1],-1,1)],-1).reshape(-1,4)); nv+=len(P)
    g=G('icicle'); g.set(Base_Color=(.85,.93,1.),Roughness=.05,IOR=1.31,Transmission_Weight=.92)
    ob('icicles',mesh('icicles',np.concatenate(V),np.concatenate(F),g.m))
icicles()
def lantern(x,y,z):
    dark=IRON; before=set(sc.collection.objects)
    def b(n,dz,sx,sz,mat=dark,dx=0,dy=0): return block(n,(x+dx,y+dy,z+dz),(sx,sx if mat is dark and n!='post' else sx,sz),mat,.02,.006,.001,3)
    b('lbase',.02,.22,.035); b('ltop',.315,.21,.022)
    for dx in (-.085,.085):
        for dy in (-.085,.085): block('post',(x+dx,y+dy,z+.17),(.016,.016,.27),dark,.02,.004,.0005,3)
    V=[]; F=[]                                                                                # a little pitched roof
    a=.13; V=[(x-a,y-a,z+.325),(x+a,y-a,z+.325),(x+a,y+a,z+.325),(x-a,y+a,z+.325),(x,y,z+.43)]
    ob('lroof',mesh('lroof',V,[[0,1,4],[1,2,4],[2,3,4],[3,0,4]],dark,False))
    for k in range(14):
        t=k/13*math.pi; t2=(k+1)/13*math.pi
        if k<13: rod('handle',(x-.05*math.cos(t),y,z+.43+.06*math.sin(t)),(x-.05*math.cos(t2),y,z+.43+.06*math.sin(t2)),.006,dark,None,10)
    stud_=None
    V,F=ico(3); fl=V*np.array((.017,.017,.04)); fl[:,:2]*=np.clip(1-.7*V[:,2:],.2,1.5)
    o=ob('flame',mesh('flame',fl+np.array((x,y,z+.13)),F,glow_flat('flame',(1.0,.55,.16),22.))); o.visible_shadow=False
    rod('candle',(x,y,z+.035),(x,y,z+.095),.03,snow('wax',.1))
    l=bpy.data.lights.new('lamp','POINT'); l.energy=14; l.color=(1.,.52,.18); l.shadow_soft_size=.02; ob('lamp',l,(x,y,z+.15))
    snow_sheet('roofsnow',x-.07,x+.07,y-.07,y+.07,z+.385,.035,20,20,7,False,.05)
    bpy.context.view_layer.update()
    T=Matrix.Translation((x,y,z))@Matrix.Scale(1.7,4)@Matrix.Translation((-x,-y,-z))
    for o in set(sc.collection.objects)-before: o.matrix_world=T@o.matrix_world
    l.energy=30
lantern(-3.5,-5.3,GROUND+.02)
# the nearest columns catch a thin warm edge, and the trodden snow glitters
def glints(name,n,x0,x1,y0,y1,col,power,seed):
    R=np.random.default_rng(seed); y=y0+(y1-y0)*R.random(n); x=R.uniform(x0,x1,n)
    Q=np.stack([x,y,0*x],1); z=GROUND+.16*fbm(Q*.22,160,3)+.045*fbm(Q*1.3,161,3)+.012*fbm(Q*6,162,2)-.05*np.exp(-((x-.5-.6*fbm(Q*.18,163,2))/.9)**2)*np.clip((-y-2.5)/2,0,1)
    o=ob(name,scatter(name,np.stack([x,y,z+.006],1),.0022+.0050*R.random(n)**3,glow_flat(name,col,power),1)); o.visible_shadow=o.visible_diffuse=False; return o
GL=[glints('glintw',520,-3.6,-.4,-13.5,-2.6,(1.0,.72,.40),7.,31),glints('glintc',600,-9,3,-13.5,-4,(.55,.72,1.0),1.6,32)]

# ---------- the flake ----------
ICE=G('ice'); ICE.set(Base_Color=(.93,.97,1.),Roughness=.025,IOR=1.31,Transmission_Weight=.95,Emission_Color=(.50,.68,1.),Emission_Strength=.035)
ICE.bump((ICE.noise(ICE.obj(),1100,3,.6),.45,.0004),(ICE.voro(ICE.obj(),1500),.35,.00025)); ICE=ICE.m
RIME=G('ridge'); RIME.set(Base_Color=(.95,.98,1.),Roughness=.12,Transmission_Weight=.6,Emission_Color=(.60,.74,1.),Emission_Strength=.14); RIME=RIME.m
def flake_mesh(m):
    """six arms with side branches, seen face on (x,z): thin clear plates with a frosted spine. m is how far it has melted"""
    V=[]; F=[]; M=[]
    def quad(q,mi): F.append(q); M.append(mi)
    def prism(a,b,w0,w1,h,mi=0):
        a=np.array(a); b=np.array(b); d=b-a; L=np.linalg.norm(d)
        if L<1e-5: return
        d/=L; n=np.array((-d[1],d[0])); k=len(V)
        for p,w,hh in ((a,w0,h),(a+d*L*.55,(w0+w1)/2*(1.05+.5*m),h*.85),(b,w1*(1+m),h*.45)):
            for off,dep in ((-w,0),(-w*.62,-hh*.45),(0,-hh),(w*.62,-hh*.45),(w,0),(0,hh*.2)):
                q=p+n*off; V.append((q[0],dep,q[1]))
        for r in range(2):
            for i in range(6): quad((k+r*6+i,k+r*6+(i+1)%6,k+(r+1)*6+(i+1)%6,k+(r+1)*6+i),mi)
        quad((k+5,k+4,k+1,k),mi); quad((k+4,k+3,k+2,k+1),mi); quad((k+12,k+13,k+16,k+17),mi); quad((k+13,k+14,k+15,k+16),mi)
    def hexplate(c,r,h,rot=0,mi=0):
        k=len(V)
        for rr,dep in ((r,0),(r*.88,-h),(r*.56,-h*.55),(r*.46,-h*1.1)):
            for i in range(6): a=math.radians(60*i+rot); V.append((c[0]+rr*math.cos(a),dep,c[1]+rr*math.sin(a)))
        for l in range(3):
            for i in range(6): quad((k+l*6+i,k+l*6+(i+1)%6,k+(l+1)*6+(i+1)%6,k+(l+1)*6+i),mi)
        quad(tuple(k+18+i for i in (0,1,2,3)),mi); quad(tuple(k+18+i for i in (0,3,4,5)),mi)
    R=np.random.default_rng(2); L=.0150*(1-.60*m); fat=1+2.8*m; shrink=max(0,1-m*1.45)
    for i in range(6):
        a=math.radians(60*i+30); d=np.array((math.cos(a),math.sin(a))); Li=L*R.uniform(.97,1.03)
        prism(d*.0015,d*Li,.00036*fat,.00015*fat,.00042)
        prism(d*.0015,d*Li*.93,.000085,.000045,.00058,1)                                  # the spine
        hexplate(d*Li,.00115*(1-.4*m)+.0006*m,.00030,30)
        for f,ln in ((.27,.0036),(.40,.0062),(.52,.0042),(.63,.0050),(.74,.0029),(.85,.0022)):
            for side in (-1,1):
                l_=ln*shrink*R.uniform(.85,1.15)
                if l_<=1e-4: continue
                a2=a+side*math.radians(60); d2=np.array((math.cos(a2),math.sin(a2))); base=d*Li*f
                prism(base,base+d2*l_,.00025*fat,.00006*fat,.00031)
                prism(base,base+d2*l_*.8,.000055,.00002,.00042,1)
                hexplate(base+d2*l_*.96,.00026*(1+m),.00020,int(60*i))
                if l_>.0034:
                    for u in (.34,.60):
                        mid=base+d2*l_*u; prism(mid,mid+d*l_*.24*(1.1-u),.00017*fat,.00004,.00022)
    hexplate((0,0),.0040*(1-.3*m),.00055); hexplate((0,0),.0021*(1-.3*m),.0008,30)
    for i in range(6):
        a=math.radians(60*i+30); d=np.array((math.cos(a),math.sin(a))); prism(d*.0009,d*.0030*(1-.3*m),.00012,.00008,.0009,1)
    V=np.array(V)
    if m>.45: V[:,1]*=1+(m-.45)*1.8
    me=mesh('flake',V,np.array(F),ICE,False); me.materials.append(RIME); me.polygons.foreach_set('material_index',np.array(M,np.int32)); return me
trail=ob('trail',bpy.data.meshes.new('trail'))
flake=ob('flake',flake_mesh(0),(P0.x,FACE_Y-.0006,P0.z))
pool=ob('pool',bpy.data.meshes.new('pool')); drop=ob('drop',bpy.data.meshes.new('drop'))
def ball(name,sx,sy,sz,lump,seed,k=5):
    V,F=ico(k); U=V*(1+lump*fbm(V*2.2+seed,seed,3))[:,None]; return mesh(name,U*np.array((sx,sy,sz)),F,WATER)
R=np.random.default_rng(9)
BEADS=[(R.uniform(-.022,.022),R.uniform(-.022,.022),R.uniform(.00015,.0006)) for _ in range(22)]
beads=ob('beads',scatter('beads',[(x,0,z) for x,z,r in BEADS],[r for _,_,r in BEADS],WATER,3,(1,.45,1)),(P0.x,FACE_Y-.0002,P0.z))

# ---------- where the drop is, and how far the light has come ----------
def keyed(K,p,cols=None):
    """a smooth monotone curve through the keys, so nothing overshoots"""
    K=np.array(K,float); t=K[:,0]; i=int(np.clip(np.searchsorted(t,p,'right')-1,0,len(t)-2)); h=np.diff(t); d=np.diff(K[:,1:],axis=0)/h[:,None]; m=np.zeros_like(K[:,1:])
    for j in range(1,len(t)-1):
        a,b=d[j-1],d[j]; w1,w2=2*h[j]+h[j-1],h[j]+2*h[j-1]; ok=a*b>0; m[j]=np.where(ok,(w1+w2)/(w1/np.where(ok,a,1)+w2/np.where(ok,b,1)),0)
    u=min(1,max(0,(p-t[i])/h[i])); return (2*u**3-3*u*u+1)*K[i,1:]+(u**3-2*u*u+u)*h[i]*m[i]+(-2*u**3+3*u*u)*K[i+1,1:]+(u**3-u*u)*h[i]*m[i+1]
DROP=[(0,0),(.125,.0),(.165,.045),(.21,.19),(.27,.56),(.33,.98),(.37,1.25),(1,1.25)]
def drop_s(p): return float(keyed(DROP,p)[0])
WAKE=[(0,-.5),(.14,-.3),(.165,.055),(.21,.20),(.27,.57),(.33,.99),(.37,1.26),(.43,2.6),(.49,4.3),(.55,6.3),(.62,8.),(1,8.)]
TURN=[(30.,.50,.63),(-37.,.52,.655),(26.,.545,.675),(60.,.50,.60),(0,0,1)]
def set_lock(p):
    for i,o in RINGOB:
        off,a,b=TURN[i]; o.rotation_euler=(0,math.radians(off*(1-step(p,a,b))),0)
    ang=math.radians(59)*keyed([(0,0),(.715,0),(.76,.04),(.83,.34),(.92,.86),(.965,1),(1,1)],p)[0]
    HINGE[-1].rotation_euler=(0,0,ang); HINGE[1].rotation_euler=(0,0,-ang)
    n=RING.t.nodes; sw=math.radians(lerp(225,305,step(p,.42,.70))+40*step(p,.80,1)); n['sheenx'].outputs[0].default_value=math.cos(sw); n['sheenz'].outputs[0].default_value=math.sin(sw)
    n['seam'].outputs[0].default_value=step(p,.76,.92)
    n['near'].outputs[0].default_value=1-step(p,.38,.52); n['wake'].outputs[0].default_value=float(keyed(WAKE,p)[0]); n['wet'].outputs[0].default_value=drop_s(p)+.004 if p>.14 else -1.
    n['glow'].outputs[0].default_value=lerp(.02,.16,step(p,.45,.60))+.55*step(p,.78,.95)
# rime the flake has settled into, and the small drops that gather at its tips as it gives way
R=np.random.default_rng(41); n_=1500; rr=np.abs(R.normal(0,.0095,n_))+.0015; aa=R.uniform(0,6.283,n_)
FROSTM=G('hoar'); FROSTM.set(Base_Color=(.86,.92,1.),Roughness=.18,IOR=1.31,Transmission_Weight=.7,Emission_Color=(.5,.65,1.),Emission_Strength=.025)
hoar=ob('hoar',scatter('hoar',np.stack([rr*np.cos(aa),R.uniform(.00035,.0006,n_),rr*np.sin(aa)],1),R.uniform(.00004,.00015,n_),FROSTM.m,1,(1,.55,1)),(P0.x,FACE_Y+.0001,P0.z))
TIPS=[(math.cos(math.radians(60*i+38))*l,math.sin(math.radians(60*i+38))*l) for i in range(6) for l in (.0146,.0095)]
tipw=ob('tipwater',bpy.data.meshes.new('tipwater'))
def set_tips(p,m):
    g=step(p,.018,.075)*(1-step(p,.10,.13)); tipw.hide_render=g<.02 or p>.13
    if tipw.hide_render: return
    k=1-.62*m; R=np.random.default_rng(3)
    old=tipw.data; tipw.data=scatter('tipwater',[(x*k,-.0006,z*k) for x,z in TIPS],[g*R.uniform(.00035,.00095) for _ in TIPS],WATER,3,(1,.7,1.1)); bpy.data.meshes.remove(old)
    tipw.location=(P0.x,FACE_Y,P0.z)
def set_water(p):
    m=step(p,.022,.130); flake.hide_render=p>.128; set_tips(p,m); hoar.hide_render=p>.3
    old=flake.data; flake.data=flake_mesh(m*.93); bpy.data.meshes.remove(old)
    land=1-step(p,-.02,.03); flake.location=(P0.x+.004*land,FACE_Y-.0006-.010*land,P0.z+.010*land); flake.rotation_euler=(.22*land,math.radians(8)+.3*land,-.15*land)
    flake.scale=(1,1,1) if p<.095 else (1-.55*step(p,.095,.128),)*3
    g=step(p,.050,.125); pool.hide_render=not(.052<p<.150)
    if not pool.hide_render:
        k=1-step(p,.133,.150); r=.0100*(.22+.78*g)*(.35+.65*k); old=pool.data; pool.data=ball('pool',r*1.02,r*.74*(.6+.4*g),r*(1+.22*step(p,.125,.145)),.025,3); bpy.data.meshes.remove(old)
        pool.location=(P0.x,FACE_Y-r*.18,P0.z-.004*step(p,.12,.15))
    s=drop_s(p); on=.128<p<.43; drop.hide_render=not on
    if on:
        v=(drop_s(p+.008)-drop_s(p-.008))/.016; grow=.35+.65*step(p,.128,.16); r=.0145*grow*(1-.7*step(p,.385,.43))
        a=along(max(0,s)); b=along(s+.008) if s<PLEN[-1]-.01 else along(PLEN[-1]); d=b-along(max(0,s-.008)); d/=np.linalg.norm(d)+1e-9
        st=1+min(1.3,v*.12); old=drop.data; drop.data=ball('drop',r*st,r*.85,r*.92,.022,7); bpy.data.meshes.remove(old)
        y=FACE_Y if s<.035 else -.170+.016-r*.30
        drop.location=(a[0],lerp(FACE_Y,-.170+.008-r*.40,step(s,.02,.075)),ZC+a[1]); drop.rotation_euler=(0,-math.atan2(d[1],d[0]),0)
    beads.hide_render=p>.3
    tail=drop_s(p); trail.hide_render=not(.17<p<.52) or tail<.06
    if not trail.hide_render:
        ss=np.arange(.04,tail,.004); Q=np.array([along(v) for v in ss]); T=np.gradient(Q,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]+1e-9; Nn=np.stack([-T[:,1],T[:,0]],1)
        w=(.0032+.0022*np.clip((ss-tail+.10)/.10,0,1))*(1+.45*fbm(np.stack([ss*38,0*ss,0*ss],1),71,3)); w*=np.clip((ss-.03)/.05,0,1)
        a_=np.linspace(0,math.pi,9); P=np.stack([Q[:,0:1]+Nn[:,0:1]*w[:,None]*np.cos(a_),np.repeat(-.170+.008,len(ss))[:,None]-w[:,None]*.55*np.sin(a_),ZC+Q[:,1:2]+Nn[:,1:2]*w[:,None]*np.cos(a_)],-1).reshape(-1,3)
        old=trail.data; trail.data=mesh('trail',P,grid(len(ss),9),WATER); bpy.data.meshes.remove(old)

# ---------- falling snow ----------
R=np.random.default_rng(12); NA=520
AIR=np.stack([R.uniform(-15,13,NA),R.uniform(-19,-.9,NA),R.uniform(GROUND,13,NA)],1); AS=.004+.022*R.random(NA)**3; APH=R.uniform(0,6.28,NA)
air=ob('air',bpy.data.meshes.new('air')); air.visible_shadow=False
FALLS=[(-4.4,.22,0.0),(-2.35,.34,.5),(-.7,.12,1.3),(1.15,.28,.25),(3.6,.40,.9),(4.9,.15,1.7)]
def falls():
    R=np.random.default_rng(14); X=[]; D=[]
    for x,w,d in FALLS:
        n=int(2600*w); X.append(x+R.normal(0,w*.34,n)); D.append(d+R.uniform(0,1,n)**1.3*2.3)
    X=np.concatenate(X); D=np.concatenate(D); n=len(X)
    return X,D,-1.07+R.normal(0,.05,n),R.uniform(.0035,.0105,n),R.uniform(.6,1.4,n),R.normal(0,1,(n,3))
LX,LD,LY,LS,LV,LJ=falls()
fall=ob('fall',bpy.data.meshes.new('fall')); fall.visible_shadow=False
NEAR=np.stack([R.uniform(-6,1,70),R.uniform(-13.5,-9,70),R.uniform(-.6,4,70)],1); NS=R.uniform(.008,.022,70)
near_=ob('nearsnow',scatter('nearsnow',NEAR,NS,FLAKEAIR,2)); near_.visible_shadow=False
def set_snow(p,cam):
    near_.hide_render=p<.9; near_.location.z=(1-p)*3
    air.hide_render=p<.36
    if not air.hide_render:
        P=AIR.copy(); t=p*14
        P[:,2]=GROUND+np.mod(P[:,2]-GROUND-t*.55*(.6+AS*40),13-GROUND); P[:,0]+=.25*np.sin(t*.8+APH)+t*.08; P[:,1]+=.18*np.cos(t*.6+APH*2)
        d=np.linalg.norm(P-np.array(cam),axis=1); k=d>2.2
        old=air.data; air.data=scatter('air',P[k],AS[k],FLAKEAIR,1); bpy.data.meshes.remove(old)
    fall.hide_render=not(.655<p<.93)
    if not fall.hide_render:
        t=(p-.665)*19-LD                                                                     # seconds since each grain let go
        v=np.where(t>0,t,0); z=10.6-(2.3*v**2/(1+.22*v))*LV; k=(t>0)&(z>GROUND+.05)
        spread=(1+v*1.1)
        P=np.stack([LX+LJ[:,0]*.055*spread,LY-.06*v+LJ[:,1]*.05*spread,z+LJ[:,2]*.10*spread],1)[k]; S=LS[k]; V_=v[k]
        if len(P):
            old=fall.data; fall.data=scatter('fall',P,S,FLAKEAIR,1,(1,1,3.2)); bpy.data.meshes.remove(old)
        else: fall.hide_render=True

# ---------- light ----------
def sun(name,toward,col,power,angle=1.):
    l=bpy.data.lights.new(name,'SUN'); l.color=col; l.energy=power; l.angle=math.radians(angle); o=ob(name,l); o.rotation_euler=(-Vector(toward).normalized()).to_track_quat('-Z','Y').to_euler(); return o
def area(name,loc,target,size,power,col):
    l=bpy.data.lights.new(name,'AREA'); l.shape='DISK'; l.size=size; l.energy=power; l.color=col; o=ob(name,l,loc); o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=False; return o
MOON=sun('moon',(-.80,-.36,.48),(.46,.62,.98),1.1,.6)
DAWN=sun('dawn',(.13,.95,.27),(1.0,.44,.13),0.,2.6)
FILL=area('fill',(-9,-10,7),(0,0,4),6,260,(.36,.50,.95))
RIM=area('rimlight',(7.5,-3.5,8.5),(0,0,4),2.0,110,(.55,.70,1.0))
MK=area('mkey',(P0.x-.16,FACE_Y-.10,P0.z+.13),P0,.07,.32,(.50,.68,1.0))
MR=area('mrim',(P0.x+.13,FACE_Y-.035,P0.z-.07),P0,.030,.10,(1.0,.62,.30))
MS=area('msoft',(P0.x+.14,FACE_Y-.16,P0.z+.10),P0,.14,.14,(.75,.82,1.0))
RAKE=area('rake',(-8.5,-1.0,6.6),(0,0,ZC),.30,0,(.60,.74,1.0))
DF=area('dropkey',(0,0,0),(0,0,1),.22,0,(.55,.70,1.0))
C1=area('glint',(0,0,0),(0,0,1),.09,0,(.85,.92,1.0))
C2=area('crescent',(0,0,0),(0,0,1),.05,0,(1.0,.58,.22))
for o in (C1,C2): o.visible_diffuse=False
CARDS=[]
for a_,col_,pw_ in ((20,(.80,.90,1.0),.12),(140,(.70,.84,1.0),.15),(265,(1.0,.62,.30),.08)):
    a_=math.radians(a_); o=area('card',(P0.x+.16*math.cos(a_),FACE_Y-.075,P0.z+.16*math.sin(a_)),P0,.05,pw_,col_); o.visible_diffuse=False; CARDS.append(o)
MIR=area('mirror',(0,0,0),(0,0,1),1.,0,(1.0,.66,.30)); MIR.visible_diffuse=False
def set_mirror(p,cam):
    x,y,z=keyed(KM if TALL else KD,p)[:3]; T=Vector((x,-.17,z)); v=cam-T; D=v.length; m=Vector((-v.x,v.y,-v.z))
    far=step(p,.40,.56); sw=math.radians(lerp(225,305,step(p,.42,.70))+40*step(p,.80,1))
    D2=min(D,9.); m.normalize(); at=T+m*D2+Vector((math.cos(sw),0,math.sin(sw)))*D2*lerp(.22,.34,far)
    MIR.location=at; MIR.rotation_euler=(T-at).to_track_quat('-Z','Y').to_euler(); MIR.data.size=D2*.38
    k=step(p,.135,.19)*(1-step(p,.74,.90)); MIR.hide_render=k<.01; MIR.data.energy=k*D2*D2*lerp(.8,2.6,far)
RIMS=[area('warmrim',(sd*6.3,-1.7,5.0),(sd*9.0,.1,3.4),.2,0,(1.0,.55,.20)) for sd in (-1,1)]
GRAZE=[area('graze',(sd*.15,-1.9,ZC+.7),(sd*2.0,.3,ZC),.5,0,(1.0,.56,.22)) for sd in (-1,1)]
for o in GRAZE: o.visible_diffuse=True
wd=bpy.data.worlds.new('w'); sc.world=wd; wd.use_nodes=True; t=wd.node_tree; t.nodes.clear()
def wn(k,**kw):
    x=t.nodes.new('ShaderNode'+k)
    for a,v in kw.items(): setattr(x,a,v)
    return x
tc=wn('TexCoord'); sep=wn('SeparateXYZ'); t.links.new(tc.outputs['Generated'],sep.inputs[0])
ramp=wn('ValToRGB'); mr=wn('MapRange'); t.links.new(sep.outputs[2],mr.inputs[0]); mr.inputs[1].default_value=0; mr.inputs[2].default_value=.75; t.links.new(mr.outputs[0],ramp.inputs[0])
e=ramp.color_ramp.elements
while len(e)<4: e.new(.5)
nz=wn('TexNoise'); t.links.new(tc.outputs['Generated'],nz.inputs['Vector']); nz.inputs['Scale'].default_value=240; nz.inputs['Detail'].default_value=1
star=wn('MapRange'); t.links.new(nz.outputs[0],star.inputs[0]); star.inputs[1].default_value=.735; star.inputs[2].default_value=.80; star.inputs[4].default_value=1.
starw=wn('Math',operation='MULTIPLY'); t.links.new(star.outputs[0],starw.inputs[0])
addc=wn('VectorMath',operation='ADD'); sv=wn('VectorMath',operation='SCALE'); sv.inputs[0].default_value=(.8,.85,1.); t.links.new(starw.outputs[0],sv.inputs['Scale']); t.links.new(ramp.outputs[0],addc.inputs[0]); t.links.new(sv.outputs[0],addc.inputs[1])
bg=wn('Background'); t.links.new(addc.outputs[0],bg.inputs[0]); wo=wn('OutputWorld'); t.links.new(bg.outputs[0],wo.inputs[0])
NIGHT=[(0,(.050,.085,.17)),(.22,(.022,.042,.11)),(.55,(.007,.016,.052)),(1,(.003,.007,.028))]
DAY=[(0,(.45,.28,.23)),(.12,(.145,.150,.215)),(.38,(.040,.056,.100)),(1,(.010,.015,.032))]
def set_light(p):
    d=step(p,.70,.96); near=1-step(p,.34,.46)
    for i,((a,c0),(_,c1)) in enumerate(zip(NIGHT,DAY)): e[i].position=a; e[i].color=(*[lerp(x,y,d) for x,y in zip(c0,c1)],1)
    starw.inputs[1].default_value=(1-d)*.55
    DAWN.data.energy=(40. if TALL else 185.)*keyed([(0,0),(.66,0),(.72,.08),(.80,.40),(.92,.92),(1,1)],p)[0]
    for m in SKYM: m.t.nodes['skyk'].outputs[0].default_value=float(keyed([(0,.04),(.60,.10),(.74,.45),(.92,1.05),(1,1.12)],p)[0])
    MIST.t.nodes['k'].outputs[0].default_value=.55*step(p,.74,.94)
    pass
    for l in RIMS: l.data.energy=34*step(p,.82,.98); l.hide_render=p<.82
    for o in GL: o.hide_render=p<.84
    for l in GRAZE: l.data.energy=30*step(p,.78,.95); l.hide_render=p<.78
    MOON.data.energy=lerp(1.6,.52,d); FILL.data.energy=lerp(260,45,d)*(1-.6*step(p,.45,.55)*(1-step(p,.78,.9))); RIM.data.energy=lerp(120,60,d)
    for l,e_ in ((MK,.30),(MR,.085),(MS,.12)): l.data.energy=e_*near; l.hide_render=near<.01
    rk=step(p,.36,.50)*(1-.8*step(p,.82,.96)); RAKE.data.energy=1500*rk; RAKE.hide_render=rk<.01
    for o,e0 in zip(CARDS,(.12,.15,.08)): o.hide_render=p>.2; o.data.energy=e0*(1-.75*step(p,.07,.12))
    s=drop_s(p); a=along(s)
    wpos=Vector((a[0],-.168,ZC+a[1])) if p>.13 else Vector((P0.x,FACE_Y,P0.z))
    ck=step(p,.045,.09)*(1-step(p,.40,.46))
    for l,off,pw in ((C1,(-.11,-.13,.13),.07 if p<.15 else .22),(C2,(.09,-.075,-.11),.22)):
        l.hide_render=ck<.01; l.data.energy=pw*ck; l.location=wpos+Vector(off); l.rotation_euler=(wpos-l.location).to_track_quat('-Z','Y').to_euler()
    k=step(p,.14,.20)*(1-step(p,.40,.50))
    DF.hide_render=k<.01; DF.data.energy=1.6*k; DF.location=(a[0]-.16,-.36,ZC+a[1]+.20); DF.rotation_euler=(Vector((a[0],-.16,ZC+a[1]))-DF.location).to_track_quat('-Z','Y').to_euler()

# ---------- camera: time, look x y z, distance, side angle, height angle, lens, aperture across (m) ----------
def drop_at(s): a=along(s); return (float(a[0]),-.165,ZC+float(a[1]))
def K(p,t,dist,az,el,lens,ap): return (p,t[0],t[1],t[2],math.log(dist),az,el,lens,ap)
SHIFT_D=[(0,-.13,.055),(.125,-.11,.03),(.19,-.08,0),(.36,-.05,0),(.54,-.16,0),(.72,-.15,0),(.86,-.04,.045),(1,0,.176)]
SHIFT_M=[(0,0,-.07),(.36,0,-.05),(.54,0,-.10),(.72,0,-.08),(.86,0,.02),(1,0,.085)]
F0=(P0.x,FACE_Y,P0.z)
KD=[K(0,F0,.150,-17,7,70,.0052),K(.06,F0,.142,-13,6,70,.0052),K(.125,(P0.x-.001,FACE_Y,P0.z-.004),.160,-7,5,70,.006),
    K(.19,drop_at(.11),.44,6,8,65,.008),K(.27,drop_at(.53),.66,17,7,60,.012),K(.345,drop_at(1.04),.95,20,3,55,.018),
    K(.44,(-.55,-.15,5.35),3.6,14,-1,50,.028),K(.54,(0,-.1,ZC+.25),9.6,7,-3,48,.03),K(.63,(0,-.1,ZC),11.2,0,-2,48,.03),
    K(.72,(-.1,0,ZC+.6),15.5,-4,-4,40,.02),K(.86,(-1.4,0,3.0),19.5,-7,-5,30,.016),K(1,(-2.7,0,.55),16.2,-7,0,22.4,.030)]
KM=[K(0,F0,.190,-17,7,70,.0052),K(.06,F0,.180,-13,6,70,.0052),K(.125,(P0.x-.001,FACE_Y,P0.z-.005),.205,-7,5,70,.006),
    K(.19,drop_at(.11),.56,6,8,65,.008),K(.27,drop_at(.53),.88,17,7,60,.012),K(.345,drop_at(1.04),1.30,18,3,55,.018),
    K(.44,(-.5,-.15,5.2),5.2,13,-1,50,.028),K(.54,(0,-.1,ZC+.15),14.5,6,-2,45,.03),K(.63,(0,-.1,ZC),15.5,0,-2,45,.03),
    K(.72,(0,0,ZC+.7),19.,-3,-4,40,.02),K(.86,(-.3,0,3.2),20.,-6,-5,32,.016),K(1,(-.45,0,.7),16.5,-5,0,26,.030)]
cd=bpy.data.cameras.new('cam'); co=ob('cam',cd); sc.camera=co; cd.dof.use_dof=True; cd.clip_start=.004; cd.clip_end=400
def camera(p):
    x,y,z,ld,az,el,lens,ap=keyed(KM if TALL else KD,p); d=math.exp(ld); az,el=math.radians(az),math.radians(el)
    v=Vector((math.sin(az)*math.cos(el),-math.cos(az)*math.cos(el),math.sin(el))); T=Vector((x,y,z)); co.location=T+v*d
    co.rotation_euler=(-v).to_track_quat('-Z','Y').to_euler(); cd.lens=lens; cd.shift_x,cd.shift_y=(float(v_) for v_ in keyed(SHIFT_M if TALL else SHIFT_D,p)); cd.dof.focus_distance=d; cd.dof.aperture_fstop=(lens/1000)/ap
    return co.location

c=sc.render.engine='CYCLES'; c=sc.cycles; c.device='CPU'; c.samples=SPP; c.use_adaptive_sampling=True; c.adaptive_threshold=arg('thr',.03); c.adaptive_min_samples=8
c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.max_bounces=8; c.diffuse_bounces=3; c.glossy_bounces=4; c.transmission_bounces=8; c.volume_bounces=0
c.caustics_reflective=c.caustics_refractive=False; c.sample_clamp_indirect=4; c.filter_width=1.4
sc.render.resolution_x,sc.render.resolution_y=W,H; sc.render.use_persistent_data='--keep' in argv
sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'
def setup(p):
    set_lock(p); set_water(p); set_light(p); cam=camera(p); set_snow(p,cam); set_mirror(p,cam)
    sc.view_settings.exposure=float(keyed([(0,.25),(.35,.45),(.55,.55),(.75,.45),(1,.25)],p)[0])+arg('ex',0.)
def rays_from(p):
    """where the dawn sits on screen, for the light rays added in grade.py"""
    from bpy_extras.object_utils import world_to_camera_view as wcv
    bpy.context.view_layer.update(); a=wcv(sc,co,Vector((.9,9,4.6))); return [round(a.x,4),round(1-a.y,4),round(float(step(p,.72,.93)),3)]
def frames():
    s=arg('frames','all')
    if s=='all': return range(N)
    if ':' in s: return range(*map(int,s.split(':')))
    return [int(x) for x in s.split(',')]
os.makedirs(OUT,exist_ok=True)
for f in frames():
    fn=f'{OUT}/f{f:03d}.png'
    if os.path.exists(fn) and '--over' not in argv: continue
    t0=time.time(); setup(f/(N-1)); json.dump(rays_from(f/(N-1)),open(f'{OUT}/f{f:03d}.json','w')); t1=time.time()
    sc.render.filepath=os.path.abspath(fn); bpy.ops.render.render(write_still=True); print('FRAME',f,round(t1-t0,1),round(time.time()-t1,1),flush=True)
