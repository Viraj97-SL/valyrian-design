# First fold. One sheet of drawing paper folds into a model of a house, and the model becomes the house.
# Needs: pip install bpy numpy (Blender 5.3 as a module). Run from this folder.
#   python scene.py --frames 0,20,40,60,80,100,119 --out raw/look --w 1280 --h 720 --spp 48
#   python scene.py --frames all --out raw/d --w 1280 --h 720        the film. Finished pictures are skipped
# Units are metres at building size. The model and desk props are built 50 times their real size,
# so nothing changes scale during the shot. z is up, the front of the house faces -y.
import bpy, bmesh, math, sys, os, time, random
import numpy as np
from mathutils import Vector, Matrix, noise as mnoise
from mathutils.geometry import tessellate_polygon

argv=sys.argv[1:]
def arg(n,d): return type(d)(argv[argv.index('--'+n)+1]) if '--'+n in argv else d
def smooth(t): t=max(0.,min(1.,t)); return t*t*(3-2*t)
def step(f,a,b): return smooth((f-a)/(b-a))
def lerp(a,b,t): return a+(b-a)*t
W,H,SPP=arg('w',960),arg('h',540),arg('spp',32); OUT=arg('out','look'); N=120; TALL=H>W

bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene; sc.render.engine='CYCLES'; C=sc.cycles; C.device='CPU'; C.samples=SPP
C.use_adaptive_sampling=True; C.seed=11; C.use_animated_seed=False; C.adaptive_threshold=arg('thr',.04); C.adaptive_min_samples=8
C.use_denoising=True; C.denoiser='OPENIMAGEDENOISE'; C.max_bounces=7; C.diffuse_bounces=3; C.glossy_bounces=3
C.transmission_bounces=6; C.transparent_max_bounces=24; C.caustics_reflective=C.caustics_refractive=False; C.sample_clamp_indirect=4
sc.render.resolution_x,sc.render.resolution_y=W,H
sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'
rnd=random.Random(5)

# ---------------- material helpers ----------------
def val_group(name,build):
    g=bpy.data.node_groups.new(name,'ShaderNodeTree'); g.interface.new_socket('Fac',in_out='OUTPUT',socket_type='NodeSocketFloat')
    build(g); return g
class G:
    def __init__(s,tree): s.t=tree
    def n(s,k,**kw):
        x=s.t.nodes.new(k if k.startswith('Node') else 'ShaderNode'+k)
        for a,v in kw.items(): setattr(x,a,v)
        return x
    def l(s,a,b): s.t.links.new(a,b)
    def put(s,sock,v):
        if hasattr(v,'links'): s.l(v,sock)
        else: sock.default_value=(*v,1) if isinstance(v,tuple) and len(v)==3 and sock.type=='RGBA' else v
    def math(s,op,a,b=None,c=None,clamp=False):
        x=s.n('Math',operation=op,use_clamp=clamp)
        for i,v in enumerate((a,b,c)):
            if v is not None: s.put(x.inputs[i],v)
        return x.outputs[0]
    def pos(s): return s.n('NewGeometry').outputs['Position']
    def obj(s): return s.n('TexCoord').outputs['Object']
    def sep(s,v): x=s.n('SeparateXYZ'); s.l(v,x.inputs[0]); return x.outputs
    def vec(s,x=0.,y=0.,z=0.):
        c=s.n('CombineXYZ')
        for i,v in enumerate((x,y,z)): s.put(c.inputs[i],v)
        return c.outputs[0]
    def scale(s,v,k):
        x=s.n('VectorMath',operation='MULTIPLY'); s.l(v,x.inputs[0]); x.inputs[1].default_value=k; return x.outputs[0]
    def noise(s,v,sc_,detail=4,rough=.55,dist=0):
        x=s.n('TexNoise'); s.l(v,x.inputs['Vector'])
        for k,a in (('Scale',sc_),('Detail',detail),('Roughness',rough),('Distortion',dist)): x.inputs[k].default_value=a
        return x.outputs[0]
    def white(s,v):
        x=s.n('TexWhiteNoise',noise_dimensions='3D'); s.l(v,x.inputs['Vector']); return x.outputs['Value']
    def voro(s,v,sc_,out='Distance',feature='F1'):
        x=s.n('TexVoronoi',feature=feature); s.l(v,x.inputs['Vector']); x.inputs['Scale'].default_value=sc_; return x.outputs[out]
    def ramp(s,f,stops):
        x=s.n('ValToRGB'); s.l(f,x.inputs[0]); e=x.color_ramp.elements
        while len(e)<len(stops): e.new(.5)
        for i,(p,col) in enumerate(stops): e[i].position=p; e[i].color=(*col,1)
        return x.outputs[0]
    def fit(s,x,a,b,c=0.,d=1.):
        m=s.n('MapRange'); s.l(x,m.inputs[0])
        for i,v in enumerate((a,b,c,d)): s.put(m.inputs[i+1],v)
        return m.outputs[0]
    def mix(s,f,a,b,blend='MIX'):
        x=s.n('Mix',data_type='RGBA',blend_type=blend)
        for i,v in ((0,f),(6,a),(7,b)): s.put(x.inputs[i],v)
        return x.outputs[2]
    def mixs(s,f,a,b):
        x=s.n('MixShader'); s.put(x.inputs[0],f); s.l(a,x.inputs[1]); s.l(b,x.inputs[2]); return x.outputs[0]
    def bsdf(s,color=(.8,.8,.8),rough=.5,bump=(),**kw):
        b=s.n('BsdfPrincipled'); s.put(b.inputs['Base Color'],color); s.put(b.inputs['Roughness'],rough)
        for k,v in kw.items(): s.put(b.inputs[k.replace('_',' ')],v)
        prev=None
        for h,strength,dist in bump:
            x=s.n('Bump'); s.put(x.inputs['Height'],h); x.inputs['Strength'].default_value=strength; x.inputs['Distance'].default_value=dist
            if prev: s.l(prev,x.inputs['Normal'])
            prev=x.outputs[0]
        if prev: s.l(prev,b.inputs['Normal'])
        return b.outputs[0]
    def clear(s): return s.n('BsdfTransparent').outputs[0]

# The change from model to building travels from the near corner as a clean front. Each material takes it the way it is built:
# concrete course by course, larch board by board, zinc pan by pan. Edges are sharp, like cut paper.
ORIGIN=Vector((-7.5,-3.0,0.0))
def _wipe(style):
    def f(t):
        g=G(t); x,y,z=g.sep(g.pos())
        def snap(v,w): return g.math('MULTIPLY',g.math('FLOOR',g.math('DIVIDE',v,w)),w)
        if style=='board': x,y=snap(x,.27),snap(y,.27)
        if style=='pan': x=snap(x,.54); y=g.math('MULTIPLY',y,0.)
        dx=g.math('SUBTRACT',x,ORIGIN.x); dy=g.math('SUBTRACT',y,ORIGIN.y if style!='pan' else 0.)
        d=g.math('SQRT',g.math('ADD',g.math('POWER',dx,2),g.math('POWER',dy,2)))
        if style=='course': d=g.math('ADD',d,g.math('MULTIPLY',snap(z,.182),3.2))
        if style=='row': d=g.math('ADD',d,g.math('MULTIPLY',snap(z,.11),3.2))
        if style=='pan': d=g.math('ADD',d,2.0)
        R=g.n('Value'); R.name='R'; R.outputs[0].default_value=-10
        m=g.math('MULTIPLY_ADD',g.math('SUBTRACT',R.outputs[0],d),25.0,.5,clamp=True)
        out=g.n('NodeGroupOutput'); g.l(m,out.inputs[0])
    return f
WIPES={k:val_group('wipe_'+k,_wipe(k)) for k in ('arc','course','board','row','pan')}
def wipe_R(v):
    for w in WIPES.values(): w.nodes['R'].outputs[0].default_value=v

UNBUILT=set()   # materials of things the paper model does not have
def material(name,real,paper='paper',style='arc'):
    """paper: 'paper' for the model, 'clear' for things that do not exist yet, a function, or None for no change"""
    m=bpy.data.materials.new(name); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); g=G(t)
    out=g.n('OutputMaterial'); r=real(g)
    if paper is None: g.l(r,out.inputs[0]); return m
    if paper=='clear': UNBUILT.add(name)
    a=paper_shader(g) if paper=='paper' else g.clear() if paper=='clear' else paper(g)
    w=g.n('Group'); w.node_tree=WIPES[style]
    g.l(g.mixs(w.outputs[0],a,r),out.inputs[0]); return m
def paper_shader(g,tone=(.90,.885,.85)):
    p=g.obj()
    fib=g.noise(g.scale(p,(1,3.2,1)),38,4,.7); tooth=g.noise(p,95,3,.6); cloud=g.noise(p,3.5,3,.55)
    col=g.mix(g.fit(cloud,.35,.65),tone,tuple(c*.95 for c in tone))
    col=g.mix(g.fit(fib,.56,.72),col,tuple(min(1,c*1.07) for c in tone))
    return g.bsdf(col,.82,bump=((tooth,.45,.012),(fib,.30,.014)),Specular_IOR_Level=.25)

# ---------------- real materials ----------------
def m_concrete(g):
    p=g.obj(); x,y,z=g.sep(p)
    board=g.math('FLOOR',g.math('MULTIPLY',z,5.5)); tone=g.white(g.vec(board,0.,0.))
    u=g.math('ADD',x,y)
    grain=g.noise(g.vec(g.math('MULTIPLY',u,1.1),g.math('MULTIPLY',z,30.),g.math('MULTIPLY',board,7.)),1.,6,.62,1.0)
    blot=g.noise(p,1.1,7,.68); big=g.noise(p,.45,3,.5); pore=g.voro(p,34)
    col=g.mix(g.fit(blot,.34,.68),(.26,.262,.255),(.47,.465,.44))
    col=g.mix(g.math('MULTIPLY',g.fit(big,.42,.62),.6),col,(.24,.245,.235))
    col=g.mix(g.math('MULTIPLY',tone,.22),col,(.55,.54,.51))
    seam=g.fit(g.math('PINGPONG',g.math('MULTIPLY',z,5.5),.5),0.,.035,0.,1.)
    col=g.mix(seam,(.20,.20,.19),col)
    tx=g.math('PINGPONG',g.math('MULTIPLY',g.math('ADD',u,.55),.8),.5); tz=g.math('PINGPONG',g.math('ADD',g.math('MULTIPLY',z,.9),.05),.5)
    hole=g.math('SQRT',g.math('ADD',g.math('POWER',g.math('DIVIDE',tx,.8),2),g.math('POWER',g.math('DIVIDE',tz,.9),2)))
    hole=g.fit(hole,.028,.040,0.,1.)
    col=g.mix(hole,(.07,.07,.068),col)
    return g.bsdf(col,g.fit(blot,.3,.7,.55,.80),bump=((grain,.22,.02),(seam,.45,.012),(g.fit(pore,.05,.14),.35,.008),(hole,1.,.03)))
def larch(g,vertical=True,width=.135,warm=1.0):
    p=g.obj(); x,y,z=g.sep(p)
    u=g.math('ADD',x,y) if vertical else z
    board=g.math('FLOOR',g.math('DIVIDE',u,width)); tone=g.white(g.vec(board,3.,1.))
    along=z if vertical else g.math('ADD',x,y)
    v=g.vec(g.math('MULTIPLY',u,34.),g.math('MULTIPLY',along,1.3),g.math('MULTIPLY',board,11.))
    ring=g.noise(v,1.,5,.55,1.6)
    col=g.ramp(tone,[(0,(.30*warm,.150,.062)),(.45,(.42*warm,.235,.105)),(.8,(.50*warm,.31,.155)),(1,(.34*warm,.215,.13))])
    col=g.mix(g.fit(ring,.44,.60),col,(.17*warm,.075,.030))
    col=g.mix(g.fit(g.noise(p,.8,4,.6),.45,.70),col,(.30,.255,.205))           # silvering in the weather
    gap=g.math('PINGPONG',g.math('DIVIDE',u,width),.5); gap=g.fit(gap,0.,.07,0.,1.)
    col=g.mix(gap,(.035,.022,.014),col)
    return g.bsdf(col,g.fit(ring,.4,.65,.45,.68),bump=((gap,.9,.03),(ring,.25,.008)))
def m_zinc(g):
    p=g.obj(); x,y,z=g.sep(p)
    pan=g.math('FLOOR',g.math('MULTIPLY',x,1.9)); tone=g.white(g.vec(pan,9.,2.))
    col=g.mix(tone,(.17,.215,.215),(.23,.275,.27)); col=g.mix(g.fit(g.noise(p,1.3,5,.65),.4,.68),col,(.30,.335,.32))
    ev=g.n('Value'); ev.name='EVE'; ev.outputs[0].default_value=0
    col=g.mix(ev.outputs[0],col,g.mix(1.,col,(1.75,1.02,.50),'MULTIPLY'))
    return g.bsdf(col,g.fit(g.noise(p,2.5,4,.6),.36,.66,.08,.30),Metallic=.6,Coat_Weight=.12,Coat_Roughness=.03,bump=((g.noise(p,.9,2,.5),.15,.05),))
def plain(col,rough=.5,metal=0.,var=.12,sc_=6.,bump=.2):
    def f(g):
        p=g.obj(); n=g.noise(p,sc_,4,.6)
        c=g.mix(g.fit(n,.35,.65),tuple(v*(1-var) for v in col),tuple(min(1,v*(1+var)) for v in col))
        return g.bsdf(c,rough,Metallic=metal,bump=((g.noise(p,sc_*9,3,.6),bump,.006),))
    return f
def m_glass(g):
    fr=g.n('Fresnel'); fr.inputs['IOR'].default_value=1.5
    gl=g.n('BsdfGlossy'); gl.inputs['Roughness'].default_value=.015; gl.inputs['Color'].default_value=(.85,.92,.90,1)
    tr=g.n('BsdfTransparent'); tr.inputs[0].default_value=(.93,.96,.95,1)
    base=g.n('Value'); base.name='SHEEN'; base.outputs[0].default_value=.08
    return g.mixs(g.fit(fr.outputs[0],0.,1.,base.outputs[0],1.),tr.outputs[0],gl.outputs[0])

CONCRETE=material('concrete',m_concrete,style='course')
LARCH=material('larch',lambda g:larch(g,True),style='board')
LARCHH=material('larch_h',lambda g:larch(g,False,.11),style='row')
ZINC=material('zinc',m_zinc,style='pan')
GLASS=material('glass',m_glass,None)
CREASE=material('crease',lambda g:g.bsdf((.86,.85,.82),.55,bump=((g.noise(g.obj(),60,3,.6),.12,.006),),Specular_IOR_Level=.4))
PLASTER=material('plaster',plain((.72,.66,.56),.9,var=.05,sc_=2.))
OAK=material('oak',lambda g:larch(g,False,.14,1.1))
PAPER=material('paper',lambda g:paper_shader(g),None)

# ---------------- mesh helpers ----------------
def link(o,coll=None): (coll or sc.collection).objects.link(o); return o
def mesh_ob(name,V,F,mat=None,smooth_=False,bevel=0.,coll=None):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in V],[],F); me.validate()
    if mat: me.materials.append(mat)
    if smooth_:
        for p in me.polygons: p.use_smooth=True
    o=link(bpy.data.objects.new(name,me),coll)
    if bevel:
        md=o.modifiers.new('bev','BEVEL'); md.width=bevel; md.segments=2; md.limit_method='ANGLE'; md.angle_limit=math.radians(40)
    return o
def solid(name,loops,to3d,thick,mat,bevel=.008):
    """a slab: loops[0] is the outline, the rest are holes, in (u,v). to3d maps (u,v) to the outer face; thick is the inward offset"""
    pts=[p for l in loops for p in l]; tris=tessellate_polygon([[Vector((u,v,0)) for u,v in l] for l in loops])
    n=len(pts); A=[Vector(to3d(u,v)) for u,v in pts]; V=A+[a+Vector(thick) for a in A]
    F=[tuple(t) for t in tris]+[tuple(i+n for i in t)[::-1] for t in tris]
    base=0
    for l in loops:
        k=len(l)
        for i in range(k):
            a,b=base+i,base+(i+1)%k; F.append((a,b,b+n,a+n))
        base+=k
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in V],[],F)
    bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    bmesh.ops.dissolve_limit(bm,angle_limit=.01,verts=bm.verts,edges=bm.edges); bm.to_mesh(me); bm.free()
    me.materials.append(mat); o=link(bpy.data.objects.new(name,me))
    if bevel:
        md=o.modifiers.new('bev','BEVEL'); md.width=bevel; md.segments=2; md.limit_method='ANGLE'; md.angle_limit=math.radians(40); md.use_clamp_overlap=True
    return o
def rect(u0,v0,u1,v1): return [(u0,v0),(u1,v0),(u1,v1),(u0,v1)]
def box(name,x0,x1,y0,y1,z0,z1,mat,bevel=.012,coll=None):
    V=[(x,y,z) for z in (z0,z1) for y in (y0,y1) for x in (x0,x1)]
    F=[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)]
    return mesh_ob(name,V,F,mat,False,bevel,coll)
def tube(name,pts,radii,mat,sides=8,coll=None,caps=True):
    V=[];F=[]
    for i,(p,r) in enumerate(zip(pts,radii)):
        p=Vector(p); d=(Vector(pts[min(i+1,len(pts)-1)])-Vector(pts[max(i-1,0)])).normalized()
        a=d.orthogonal().normalized() if i==0 else (a-d*a.dot(d)).normalized(); b=d.cross(a)
        for j in range(sides):
            q=2*math.pi*j/sides; V.append(p+a*math.cos(q)*r+b*math.sin(q)*r)
    for i in range(len(pts)-1):
        for j in range(sides):
            k=i*sides+j; k2=i*sides+(j+1)%sides; F.append((k,k2,k2+sides,k+sides))
    if caps:
        F.append(tuple(range(sides))[::-1]); F.append(tuple(range((len(pts)-1)*sides,len(pts)*sides)))
    return mesh_ob(name,V,F,mat,True,0,coll)

# =====================================================================================
# The house. Built standing, in place. The paper model is these same parts turned back about their fold lines.
# =====================================================================================
X0,X1=-6.5,6.5; D=5.4; HW=2.65; YR=3.7; HR=4.25; OV=1.05; T=.07
slopeF=(HR-HW)/YR; ZE=HW-slopeF*OV; YE=-OV            # front eave
def rot(point,axis,ang): return Matrix.Translation(point)@Matrix.Rotation(ang,4,axis)@Matrix.Translation(-Vector(point))

class Panel:
    def __init__(s,name,parent,point,axis,flat,window):
        s.parent,s.point,s.axis,s.flat,s.win=parent,Vector(point),axis,flat,window; s.objs=[]; s.M=Matrix()
        PANELS.append(s)
    def add(s,*o): s.objs.extend(o); return o[0]
    def pose(s,f):
        a=s.flat*(1-fold(f,*s.win))
        s.M=(s.parent.M if s.parent else Matrix())@rot(s.point,s.axis,a)
        for o in s.objs: o.matrix_world=s.M@o['rest'] if 'rest' in o else s.M
PANELS=[]
def fold(f,a,b):
    """crisp and mechanical: a quick start, a small click past, and a settle"""
    t=(f-a)/(b-a)
    if t<=0: return 0.
    if t>=1: return 1.
    e=smooth(t); return e+math.sin(math.pi*smooth((t-.72)/.28))*.018

front=Panel('front',None,(0,0,0),'X',math.radians(90),(5,28))
left =Panel('left',None,(X0,0,0),'Y',math.radians(-90),(4,27))
right=Panel('right',None,(X1,0,0),'Y',math.radians(90),(6,29))
back =Panel('back',None,(0,D,0),'X',math.radians(-90),(9,31))
ang=lambda y,z:math.atan2(z,y)
aB=ang(YR-D,HR-HW); aF=ang(YE-YR,ZE-HR)
roofB=Panel('roofB',back,(0,D,HW),'X',math.radians(90)-aB,(20,39))
a=aB-aF; a=(a+math.pi)%(2*math.pi)-math.pi
roofF=Panel('roofF',roofB,(0,YR,HR),'X',a,(28,43))
lip  =Panel('lip',roofF,(0,YE,ZE),'X',0,(40,46))

# openings: (x0,x1,z0,z1)
FO=[(-5.7,-2.15,.22,2.36),(-1.25,-.25,.02,2.28),(.75,2.85,.92,2.30),(3.85,5.55,.62,2.30)]
def xz(u,v): return (u,0,v)
front.add(solid('w_front',[rect(X0,0,X1,HW)]+[rect(a,c,b,d) for a,b,c,d in FO],xz,(0,T,0),LARCH))
back.add(solid('w_back',[rect(X0,0,X1,HW)],lambda u,v:(u,D,v),(0,-T,0),LARCH))
def gable(u0,u1,holes): return [[(0,0),(D,0),(D,HW),(YR,HR),(0,HW)]]+holes
LO=[rect(1.0,.55,3.9,2.35),rect(3.1,2.85,3.85,3.45)]
left.add(solid('w_left',gable(0,D,LO),lambda u,v:(X0,u,v),(T,0,0),CONCRETE))
right.add(solid('w_right',gable(0,D,[rect(1.6,.9,3.0,2.2)]),lambda u,v:(X1,u,v),(-T,0,0),CONCRETE))
RX0,RX1=X0-.35,X1+.35
RISE=[]; GROW=[]; BOARDS=[]
def slope(y0,z0,y1,z1,name,panel):
    o=solid(name,[rect(RX0,0,RX1,1)],lambda u,v:(u,lerp(y0,y1,v),lerp(z0,z1,v)+.012),(0,0,-T*1.3),ZINC,.006); panel.add(o)
    L=math.hypot(y1-y0,z1-z0)
    n=26
    for i in range(n+1):                                        # standing seams, hidden in the paper until built
        x=lerp(RX0+.02,RX1-.02,i/n)
        s=tube('seam',[(x,y0,z0+.02),(x,y1,z1+.02)],[.018,.018],SEAM,5); panel.add(s); RISE.append((s,panel,abs(x-ORIGIN.x)+2.2))
def m_seam(g):
    ev=g.n('Value'); ev.name='EVE'; ev.outputs[0].default_value=0
    return g.bsdf(g.mix(ev.outputs[0],(.20,.24,.23),(.34,.245,.12)),.25,Metallic=.6)
SEAM=material('seam',m_seam,None)
slope(D+.12,HW-.11,YR,HR,'roof_b',roofB)
slope(YR,HR,YE,ZE,'roof_f',roofF)
# the ridge line, and the first fold: the white edge of the front eave
roofF.add(box('ridge',RX0,RX1,YR-.07,YR+.07,HR-.04,HR+.05,ZINC))
lip.add(solid('lip',[rect(RX0,0,RX1,1)],lambda u,v:(u,YE-.015-v*.015,ZE+.035-v*.30),(0,.075,0),CREASE,.012))
SCORE=material('score',lambda g:g.bsdf((.36,.35,.33),.8),None)
lip.add(box('score',RX0,RX1,YE-.035,YE-.012,ZE+.022,ZE+.04,SCORE,0))

# openings cut and folded out: a shutter in each window, hinged at its head (the door at its side)
flaps=[]
def flap(panel,name,loop,to3d,thick,mat,point,axis,out,win):
    s=Panel(name,panel,point,axis,0,win); s.open=out
    def pose(f,s=s):
        s.M=(s.parent.M)@rot(s.point,s.axis,s.open*fold(f,*s.win))
        for o in s.objs: o.matrix_world=s.M
    s.pose=pose; s.add(solid(name,[loop],to3d,thick,mat,.006)); flaps.append(s); return s
def side(panel,name,u0,u1,z0,z1,hinge_left,deg,win):
    """a larch shutter on the front wall, hinged at one side"""
    sign=-1 if hinge_left else 1
    flap(panel,name,rect(u0+.012,z0,u1-.012,z1),lambda u,v:(u,-.02,v),(0,.045,0),LARCHH,(u0 if hinge_left else u1,-.03,0),'Z',math.radians(sign*deg),win)
a,b,c,d=FO[0]; flap(front,'deck',rect(a,c,b,d),lambda u,v:(u,-.02,v),(0,.05,0),LARCHH,(0,-.02,c),'X',math.radians(90),(36,46))
a,b,c,d=FO[1]; side(front,'door',a,b,c,d-.02,True,102,(33,43))
a,b,c,d=FO[2]; m=(a+b)/2
side(front,'shut2a',a,m,c,d,True,173,(34,45)); side(front,'shut2b',m,b,c,d,False,173,(36,47))
a,b,c,d=FO[3]; side(front,'shut3',(a+b)/2,b,c,d,False,173,(37,48))
for name,y0,y1,hy,sg,win in (('shutLa',1.0,1.9,1.0,1,(33,44)),('shutLb',2.45,3.9,3.9,-1,(35,46))):
    flap(left,name,rect(y0+.012,.55,y1-.012,2.35),lambda u,v:(X0-.02,u,v),(.045,0,0),LARCHH,(X0-.03,hy,0),'Z',math.radians(sg*173),win)

# window frames and glass, drawn into the openings as the building arrives
def window(panel,a,b,c,d,plane,axis,mullions=1):
    def P(u,w,dep):                                             # u along the wall, w height, dep into the wall
        return (u,dep,w) if axis=='y' else (plane[0]+dep*plane[1],u,w)
    mid=P((a+b)/2,c,0); wd=math.hypot(mid[0]-ORIGIN.x,mid[1]-ORIGIN.y)+1.0
    def bar(u0,u1,w0,w1,d0,d1,mat):
        p=P(u0,w0,d0); q=P(u1,w1,d1)
        o=panel.add(box('fr',min(p[0],q[0]),max(p[0],q[0]),min(p[1],q[1]),max(p[1],q[1]),min(p[2],q[2]),max(p[2],q[2]),mat,.004))
        GROW.append((o,panel,c,wd))
    t=.065
    for args in ((a,a+t,c,d),(b-t,b,c,d),(a,b,c,c+t),(a,b,d-t,d)): bar(*args,.07,.15,FRAMEC)
    posts=(-4.65,-2.72) if (a,b)==(FO[0][0],FO[0][1]) else [lerp(a,b,i/(mullions+1)) for i in range(1,mullions+1)]
    for x in posts:
        bar(x-.028,x+.028,c,d,.08,.14,FRAMEC)
    o=mesh_ob('pane',[P(a+t,c+t,.11),P(b-t,c+t,.11),P(b-t,d-t,.11),P(a+t,d-t,.11)],[(0,1,2,3)],GLASS); panel.add(o); GROW.append((o,panel,c,wd+1.2))
FRAMEC=material('framec',plain((.07,.055,.04),.4,.4),None)
for i,(a,b,c,d) in enumerate(FO):
    if i!=1: window(front,a,b,c,d,None,'y',(2,0,1,1)[i])
window(left,1.0,3.9,.55,2.35,(X0,1),'x',2); window(left,3.1,3.85,2.85,3.45,(X0,1),'x',0); window(right,1.6,3.0,.9,2.2,(X1,-1),'x',1)
# the deck rests on a set-back plinth, lost in its own shadow
box('plinth',-5.45,-2.4,-1.7,-.3,-.16,.19,material('plinth',plain((.035,.033,.03),.9),'clear'),.01)
LARCHB=material('larch_board',lambda g:larch(g,True),None)
def boards():
    edges=sorted({X0,X1,*[v for o in FO for v in o[:2]]})
    for a,b in zip(edges,edges[1:]):
        if b-a<.05: continue
        n=max(1,round((b-a)/.14)); w=(b-a)/n
        for i in range(n):
            xa,xb=a+i*w,a+(i+1)*w; z=.02; spans=[]
            for o0,o1,z0,z1 in FO:
                if o0<(xa+xb)/2<o1: spans=[(.02,z0),(z1,HW-.02)]
            for z0,z1 in spans or [(.02,HW-.02)]:
                if z1-z0<.08: continue
                o=box('board',xa+.008,xb-.008,-.03-rnd.uniform(0,.006),-.001,z0,z1,LARCHB,.004)
                BOARDS.append((o,math.hypot((xa+xb)/2-ORIGIN.x,ORIGIN.y)+rnd.uniform(0,.3)))
boards()
# a concrete sill under the large window and a step at the door
front.add(box('sill',-5.8,-2.05,-.14,.1,.10,.22,CONCRETE), box('sill2',.68,2.92,-.10,.1,.83,.92,CONCRETE))

# ---------------- rooms: they appear as the building does ----------------
def inside(name,col,rough=.6,var=.15,metal=0.): return material(name,plain(col,rough,metal,var,5.),'clear')
FLOOR=material('floor',lambda g:larch(g,False,.14,1.05),'paper')
PL=material('pl',plain((.70,.62,.50),.9,var=.05,sc_=1.5),'clear')
PLINTH=box('footing',X0+.04,X1-.04,.04,D-.04,-.2,.004,material('footing',plain((.16,.16,.15),.85),None),.01)
box('floor',X0+T,X1-T,T,D-T,.005,.06,FLOOR,0)
box('wall_back_in',X0+T,X1-T,D-T-.06,D-T,.06,HW,PL,0)
for x in (-1.75,.25,3.35): box('part',x-.05,x+.05,T+.05,D-T,.06,HW,PL,0)
box('ceil',X0+T,X1-T,.2,3.3,HW-.05,HW,PL,0)
WOOD=inside('wood',(.20,.10,.045),.45,.3); PALE=inside('pale',(.52,.36,.19),.5,.2); DARK=inside('dark',(.03,.025,.022),.5,.1,.3)
LINEN=inside('linen',(.55,.49,.40),.95,.1); MOSS=inside('moss',(.09,.15,.085),.95,.2); RUST=inside('rust',(.33,.10,.04),.95,.2); WHITE=inside('white',(.75,.72,.66),.7,.05)
BOOKS=[inside(f'bk{i}',c,.7) for i,c in enumerate([(.35,.07,.04),(.06,.13,.18),(.55,.38,.12),(.12,.20,.11),(.68,.60,.47),(.03,.03,.04),(.45,.20,.09),(.20,.24,.26)])]
def bookshelf(x0,x1,y,top,shelves):
    d=.30
    for x in (x0,(x0+x1)/2,x1): box('bs_side',x-.025,x+.025,y-d,y,.06,top,PALE,.005)
    for i in range(shelves+1):
        z=lerp(.12,top,i/shelves); box('bs_shelf',x0,x1,y-d,y,z-.022,z,PALE,.004)
        if i==shelves: break
        x=x0+.06; hh=(top-.12)/shelves
        while x<x1-.1:
            if rnd.random()<.09: x+=rnd.uniform(.08,.2); continue
            w=rnd.uniform(.03,.08); h=rnd.uniform(.55,.86)*(hh-.02)
            if abs(x+w/2-(x0+x1)/2)<.06: x+=.1; continue
            box('book',x,x+w,y-d+rnd.uniform(.02,.07),y-.04,z,z+h,rnd.choice(BOOKS),.004); x+=w+.004
def chair(x,y,face,mat=WOOD):
    for dx in (-.19,.19):
        for dy in (-.19,.19): box('leg',x+dx-.022,x+dx+.022,y+dy-.022,y+dy+.022,.06,.48,mat,.004)
    box('seat',x-.23,x+.23,y-.23,y+.23,.46,.52,mat,.012)
    bx=x-face*.21
    for dy in (-.19,.19): box('bpost',bx-.022,bx+.022,y+dy-.022,y+dy+.022,.5,.98,mat,.004)
    box('brail',bx-.02,bx+.02,y-.22,y+.22,.80,.96,mat,.01)
def shade(name,x,y,z,r0,r1,h,mat):
    prof=[(z,r0),(z+h,r1)]; n=28; V=[]; F=[]
    for zz,r in prof:
        for j in range(n): V.append((x+r*math.cos(2*math.pi*j/n),y+r*math.sin(2*math.pi*j/n),zz))
    for j in range(n): F.append((j,(j+1)%n,n+(j+1)%n,n+j))
    o=mesh_ob(name,V,F,mat,True); md=o.modifiers.new('s','SOLIDIFY'); md.thickness=.012; return o
def lamp_mat(name):
    def f(g):
        e=g.n('Emission'); e.name='E'; e.inputs['Color'].default_value=(1.,.62,.28,1); e.inputs['Strength'].default_value=0
        em=g.n('AddShader'); g.l(g.bsdf((.75,.66,.50),.9),em.inputs[0]); g.l(e.outputs[0],em.inputs[1]); return em.outputs[0]
    return material(name,f,'clear')
ROOMS=[]   # (first frame, lights, shade material)
def room(f_on,shade_mat,lights):
    ls=[]
    for x,y,z,e,r,col in lights:
        l=bpy.data.lights.new('lamp','POINT'); l.energy=0; l.color=col; l.shadow_soft_size=r; o=link(bpy.data.objects.new('lamp',l)); o.location=(x,y,z); ls.append((l,e))
    ROOMS.append((f_on,ls,shade_mat))
WARM=(1.,.60,.30); WARM2=(1.,.70,.42)
# living room
def books_along_y(x,y0,y1,top,shelves):
    """shelves against a partition, facing left"""
    d=.30
    for y in (y0,(y0+y1)/2,y1): box('bs_side',x-d,x,y-.025,y+.025,.06,top,PALE,.005)
    for i in range(shelves+1):
        z=lerp(.12,top,i/shelves); box('bs_shelf',x-d,x,y0,y1,z-.022,z,PALE,.004)
        if i==shelves: break
        y=y0+.06; hh=(top-.12)/shelves
        while y<y1-.1:
            if rnd.random()<.12:
                if rnd.random()<.5: tube('pot',[(x-.16,y+.08,z),(x-.16,y+.08,z+.13),(x-.16,y+.08,z+.2)],[.055,.075,.03],rnd.choice([WHITE,RUST,MOSS]),10)
                y+=.2; continue
            w=rnd.uniform(.03,.08); h=rnd.uniform(.55,.86)*(hh-.02)
            if abs(y+w/2-(y0+y1)/2)<.06: y+=.1; continue
            box('book',x-d+rnd.uniform(.02,.07),x-.04,y,y+w,z,z+h,rnd.choice(BOOKS),.004); y+=w+.004
box('rug',-5.2,-2.4,1.0,3.6,.06,.075,RUST,0)
books_along_y(-1.81,1.5,4.9,2.45,5)
# sofa against the back wall, facing the window
for (a,b,c,d,e,f_) in [(-6.3,-5.5,2.0,4.1,.14,.46),(-6.35,-6.1,2.0,4.1,.4,1.02),(-6.3,-5.45,1.8,2.05,.14,.72),(-6.3,-5.45,4.05,4.3,.14,.72)]:
    box('sofa',a,b,c,d,e,f_,MOSS,.09)
box('cush',-6.1,-5.75,2.2,2.7,.55,.95,LINEN,.12)
bookshelf(-4.55,-2.15,D-T-.07,2.4,5)
chair(-4.35,1.5,1,PALE); chair(-2.2,1.7,-1,PALE)
TX,TY,TZ=-3.3,1.25,.82          # where the paper house stands
box('dtable',-4.05,-2.45,.9,1.75,.76,TZ,PALE,.012)
for x in (-3.97,-2.53):
    for y in (.98,1.67): box('leg',x-.03,x+.03,y-.03,y+.03,.06,.76,PALE,.004)
tube('jug',[(-3.88,1.45,TZ),(-3.88,1.45,TZ+.07),(-3.88,1.45,TZ+.2),(-3.88,1.45,TZ+.28),(-3.88,1.45,TZ+.32)],[.075,.105,.085,.048,.062],MOSS,18)
tube('jughandle',[(-3.81,1.45,TZ+.28),(-3.72,1.45,TZ+.25),(-3.71,1.45,TZ+.14),(-3.79,1.45,TZ+.1)],[.012,.012,.012,.012],MOSS,8)
tube('cup2',[(-2.62,1.1,TZ),(-2.62,1.1,TZ+.09)],[.042,.052],RUST,14)
MP=lambda t:(-3.12+.46*t,.94+.05*t,TZ+.022)
tube('mplead',[MP(0),MP(.04)],[.002,.007],inside('mlead',(.015,.015,.017),.25),8)
tube('mpwood',[MP(.04),MP(.17)],[.007,.022],inside('mwood',(.60,.36,.16),.5),8)
tube('mpencil',[MP(.17),MP(1.0)],[.022,.022],inside('mpen',(.02,.16,.10),.2,.05),6)
spot=bpy.data.lights.new('spot','SPOT'); spot.energy=0; spot.color=(1.,.80,.55); spot.spot_size=math.radians(34); spot.spot_blend=.8; spot.shadow_soft_size=.06
SPOT=link(bpy.data.objects.new('spot',spot)); SPOT.location=(-3.75,.35,2.05); SPOT.rotation_euler=(Vector((TX+.05,TY,TZ+.1))-Vector(SPOT.location)).to_track_quat('-Z','Y').to_euler()
SP=lamp_mat('shadep')
tube('pcord',[(-3.95,1.3,1.86),(-3.95,1.3,HW)],[.006,.006],DARK,5); shade('tpend',-3.95,1.3,1.64,.2,.05,.2,SP)
room(94,SP,[(-3.85,.95,1.55,4.5,.05,WARM2)])
S0=lamp_mat('shade0')
tube('tstem',[(-2.1,4.75,.06),(-2.1,4.75,.9)],[.14,.02],DARK,12); shade('tshade',-2.1,4.75,.9,.2,.12,.24,S0)
room(93,S0,[(-2.1,4.75,1.05,24,.08,WARM)])
box('ctable',-4.3,-3.5,2.4,3.1,.34,.40,WOOD,.01)
for x in (-4.22,-3.58):
    for y in (2.48,3.02): box('leg',x-.02,x+.02,y-.02,y+.02,.06,.34,DARK,.003)
S1=lamp_mat('shade1')
tube('flpole',[(-2.2,3.9,.06),(-2.2,3.9,1.55)],[.018,.018],DARK); box('flbase',-2.35,-2.05,3.75,4.05,.06,.09,DARK,.01)
shade('flshade',-2.2,3.9,1.42,.26,.17,.34,S1)
room(94,S1,[(-2.2,3.9,1.55,38,.12,WARM),(-4.2,2.2,2.35,30,.5,WARM2)])
# hall
S2=lamp_mat('shade2')
bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=3,radius=.16); me=bpy.data.meshes.new('globe'); bm.to_mesh(me); bm.free(); me.materials.append(S2)
globe=link(bpy.data.objects.new('globe',me)); globe.location=(-.6,2.2,2.05)
for p in me.polygons: p.use_smooth=True
tube('cord',[(-.6,2.2,2.2),(-.6,2.2,HW)],[.008,.008],DARK,5)
box('bench',-1.6,-.1,4.5,4.95,.40,.48,WOOD,.01); box('coat',-1.45,-1.15,5.1,5.22,.9,1.85,MOSS,.1); box('coat2',-.7,-.42,5.12,5.22,1.0,1.8,RUST,.1); box('rail',-1.6,-.1,5.2,5.27,1.82,1.9,WOOD,.006)
room(87,S2,[(-.6,2.2,1.85,45,.16,WARM2)])
# a stair and a coat on its hook, seen through the open door
for i in range(9):
    y=2.2+i*.27; z=.06+(i+1)*.19; box('tread',-.62,.17,y,y+.29,z-.05,z,PALE,.006)
box('hook',.14,.2,1.05,1.13,1.72,1.78,DARK,.004)
for y0,y1,z0,z1,x0 in ((.9,1.3,1.0,1.55,.02),(.98,1.22,1.5,1.74,.06),(.86,1.34,.7,1.05,.04)): box('coatA',x0,.19,y0,y1,z0,z1,RUST,.07)
# kitchen
S3=lamp_mat('shade3')
box('counter',.45,2.6,4.6,5.25,.06,.92,PALE,.012); box('top',.42,2.63,4.55,5.27,.92,.97,DARK,.006)
for i in range(3):
    z=1.3+i*.42; box('shelfK',3.04,3.3,1.3,4.4,z,z+.035,WOOD,.004)
    y=1.45
    while y<4.25:
        r=rnd.uniform(.045,.085); h=rnd.uniform(.11,.28); tube('jar',[(3.17,y,z+.035),(3.17,y,z+.035+h*.8),(3.17,y,z+.035+h)],[r,r,r*.6],rnd.choice([WHITE,PALE,MOSS,RUST,LINEN,DARK]),10); y+=r*2+rnd.uniform(.02,.2)
box('table',1.1,2.7,1.5,2.4,.77,.83,WOOD,.012)
for x in (1.18,2.62):
    for y in (1.58,2.32): box('leg',x-.03,x+.03,y-.03,y+.03,.06,.77,WOOD,.004)
chair(.85,1.95,1); chair(2.95,1.95,-1)
tube('vase',[(1.7,1.9,.83),(1.7,1.9,.98),(1.7,1.9,1.14)],[.08,.10,.04],MOSS,14)
for k in range(9): tube('stem',[(1.7,1.9,1.1),(1.7+rnd.uniform(-.2,.2),1.9+rnd.uniform(-.1,.1),1.35+rnd.uniform(0,.2))],[.006,.004],DARK,4)
tube('cord',[(2.15,1.9,1.95),(2.15,1.9,HW)],[.008,.008],DARK,5)
shade('pend',2.15,1.9,1.68,.29,.07,.27,S3)
room(90,S3,[(2.15,1.9,1.7,55,.09,WARM),(1.2,3.8,2.3,16,.4,WARM2)])
# bedroom
S4=lamp_mat('shade4')
box('bedbase',3.8,5.5,2.3,4.5,.06,.36,WOOD,.02); box('matt',3.84,5.46,2.34,4.46,.36,.56,WHITE,.08); box('quilt',3.8,5.5,2.3,3.7,.50,.62,RUST,.07)
box('pillow',3.95,4.6,3.95,4.4,.56,.72,WHITE,.08); box('pillow2',4.7,5.35,3.95,4.4,.56,.72,LINEN,.08); box('head',3.75,5.55,4.5,4.62,.06,1.15,PALE,.03)
box('stand',5.85,6.25,1.6,2.05,.06,.75,WOOD,.015); tube('lstem',[(6.05,1.8,.75),(6.05,1.8,1.1)],[.03,.015],DARK)
shade('bshade',6.05,1.8,1.08,.21,.13,.27,S4)
box('art',6.36,6.39,2.6,3.6,1.35,2.05,DARK,.006); box('art2',6.34,6.37,2.65,3.55,1.4,2.0,MOSS,0)
books_along_y(6.42,3.9,5.1,1.9,4)
room(84,S4,[(6.05,1.8,1.25,42,.1,WARM),(4.6,3.0,2.3,14,.4,WARM2)])

def paper_house(s,at,turn):
    m=bpy.data.materials.new('mini'); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); g=G(t)
    g.l(g.bsdf((.90,.885,.85),.75,Specular_IOR_Level=.3),g.n('OutputMaterial').inputs[0])
    seen=[]
    for p in PANELS:
        a_=p.flat*0
        seen.append(p)
    T_=Matrix.Translation(at)@Matrix.Rotation(turn,4,'Z')@Matrix.Scale(s,4)@Matrix.Translation((0,-D/2,0))
    for p in PANELS:
        p.pose(60)
        for o in p.objs:
            if o.name.split('.')[0] in ('w_front','w_back','w_left','w_right','roof_b','roof_f','lip','hood0','deck','door','shut2a','shut2b','shut3','shutLa','shutLb'):
                c=o.copy(); c.data=o.data.copy(); c.data.materials.clear(); c.data.materials.append(m); sc.collection.objects.link(c); c.matrix_world=T_@p.M; c.name='mini'
# the curtain in the large window: pleats, and a breeze at its free edge
CURT=material('curtain',lambda g:(lambda d,t:g.mixs(.10,d,t))(g.bsdf((.050,.040,.034),.95,bump=((g.noise(g.obj(),40,3,.6),.3,.008),)),(lambda x:(x.inputs['Color'].__setattr__('default_value',(.20,.11,.06,1)),x.outputs[0])[1])(g.n('BsdfTranslucent'))),'clear')
CNX,CNZ=60,24
def curtain_co(f):
    V=[]
    for j in range(CNZ+1):
        w=j/CNZ; z=lerp(.14,2.33,w)
        for i in range(CNX+1):
            u=i/CNX; breeze=(1-w)**1.5*u**1.6
            ph=f*.22
            x=-5.62+u*.95+.015*breeze*math.sin(ph)
            y=.34+math.sin(u*34)*.055*(1-.3*(1-w))+breeze*(.20*math.sin(ph+w*3)-.04)
            V.append((x,y,z))
    return V
cF=[(j*(CNX+1)+i,j*(CNX+1)+i+1,(j+1)*(CNX+1)+i+1,(j+1)*(CNX+1)+i) for j in range(CNZ) for i in range(CNX)]
curtain=mesh_ob('curtain',curtain_co(0),cF,CURT,True)

# =====================================================================================
# The desk and the drawing: pad, pencil lines, steel rule, pencil
# =====================================================================================
def m_desk(g):
    p=g.pos(); x,y,z=g.sep(p)
    # a green cutting mat with its pale grid, lying on an oiled wood desk
    grid=g.math('MINIMUM',g.math('PINGPONG',x,.5),g.math('PINGPONG',y,.5))
    big=g.math('MINIMUM',g.math('PINGPONG',x,2.5),g.math('PINGPONG',y,2.5))
    line=g.math('MINIMUM',g.fit(grid,.006,.016,0.,1.),g.fit(big,.018,.032,0.,1.))
    mat=g.mix(g.fit(g.noise(p,.5,4,.6),.4,.65),(.040,.150,.105),(.050,.175,.122))
    mat=g.mix(line,(.30,.45,.37),mat)
    w=g.noise(g.vec(g.math('MULTIPLY',x,.10),g.math('MULTIPLY',y,1.6),0.),1.,6,.6,1.4)
    wood=g.mix(g.fit(w,.38,.62),(.150,.062,.022),(.330,.160,.060))
    plank=g.white(g.vec(g.math('FLOOR',g.math('DIVIDE',y,4.2)),2.,0.)); wood=g.mix(g.math('MULTIPLY',plank,.45),wood,(.22,.100,.038))
    inx=g.math('MULTIPLY',g.math('GREATER_THAN',x,-15.5),g.math('LESS_THAN',x,14.5))
    iny=g.math('MULTIPLY',g.math('GREATER_THAN',y,-8.5),g.math('LESS_THAN',y,21.5))
    on=g.math('MULTIPLY',inx,iny)
    col=g.mix(on,wood,mat); rough=g.math('ADD',.34,g.math('MULTIPLY',on,.22))
    surf=g.bsdf(col,rough,bump=((g.noise(p,14,3,.6),.2,.03),))
    # far off, the desk melts into the soft air of the room
    em=g.n('Emission'); em.name='HAZE'; em.inputs['Color'].default_value=(.3,.28,.24,1)
    return g.mixs(g.fit(g.n('CameraData').outputs['View Distance'],30.,95.),surf,em.outputs[0])
def m_soil(g):
    p=g.pos(); n=g.noise(p,1.1,6,.7); m=g.noise(p,.12,4,.6)
    col=g.mix(g.fit(n,.4,.62),(.030,.040,.014),(.075,.105,.028)); col=g.mix(g.fit(m,.42,.62),col,(.060,.085,.030))
    return g.bsdf(col,.85,bump=((g.noise(p,14,4,.65),.8,.08),))
GROUND=material('ground',m_soil,lambda g:m_desk(g))
mesh_ob('ground',[(-600,-600,-.14),(600,-600,-.14),(600,600,-.14),(-600,600,-.14)],[(0,1,2,3)],GROUND)
# the pad: heavy sheets, the next one showing where the walls have left the first
PADM=material('padm',m_soil,lambda g:paper_shader(g,(.88,.865,.83)))
PADS=[]
for k in range(5):
    j=.035*k
    PADS.append(box('pad',-10.6+rnd.uniform(-.05,.05)*k,10.8+j*.4,-4.6-j,18.4,-.022*(k+1),-.022*k-.003,PADM,.004))
def m_graphite(g):
    p=g.pos()
    a=g.fit(g.noise(p,70,3,.7),.36,.56)
    col=g.mix(g.noise(p,26,4,.6),(.020,.021,.024),(.085,.088,.095))
    s=g.bsdf(col,g.fit(g.noise(p,40,2,.5),.3,.7,.20,.42),Metallic=.62,bump=((g.noise(p,90,3,.6),.6,.008),))
    w=g.n('Group'); w.node_tree=WIPES['arc']
    return g.mixs(g.math('MULTIPLY',g.fit(a,0,1,.25,1.),g.math('SUBTRACT',1.,w.outputs[0])),g.clear(),s)
GRAPH=material('graphite',m_graphite,None)
def stroke(pts,width,z=None,panel=None,off=None,seed=0):
    """a pencil line: a thin ribbon with a slightly uneven width"""
    out=[]
    for a,b in zip(pts,pts[1:]):
        a,b=Vector(a),Vector(b); n=max(2,int((b-a).length/.12))
        for i in range(n+(1 if b==Vector(pts[-1]) else 0)): out.append(a.lerp(b,i/n))
    V=[];F=[]
    for i,p in enumerate(out):
        d=(out[min(i+1,len(out)-1)]-out[max(i-1,0)]).normalized(); nn=Vector((0,0,1)) if off is None else Vector(off)
        s=d.cross(nn).normalized(); w=width*(.82+.36*mnoise.noise(p*3.1+Vector((seed,0,0))))
        V+= [p+s*w/2,p-s*w/2]
    for i in range(len(out)-1): k=i*2; F.append((k,k+1,k+3,k+2))
    o=mesh_ob('line',V,F,GRAPH); o.visible_shadow=False
    if panel: panel.add(o)
    return o
def on_face(panel,loop,to3d,inward,w=.03,seed=1):
    """draw round a shape on the face that is uppermost while the panel lies flat"""
    pts=[Vector(to3d(u,v))+Vector(inward)*1.12 for u,v in loop]; pts.append(pts[0])
    stroke(pts,w,panel=panel,off=Vector(inward).normalized(),seed=seed)
for i,(a,b,c,d) in enumerate(FO): on_face(front,rect(a,c,b,d),xz,(0,T,0),seed=i)
on_face(front,rect(X0+.05,.06,X1-.05,HW-.03),xz,(0,T,0),.034)
on_face(left,[(.06,.06),(D-.06,.06),(D-.06,HW),(YR,HR-.07),(.06,HW)],lambda u,v:(X0,u,v),(T,0,0))
on_face(left,LO[0],lambda u,v:(X0,u,v),(T,0,0)); on_face(left,LO[1],lambda u,v:(X0,u,v),(T,0,0))
on_face(right,[(.06,.06),(D-.06,.06),(D-.06,HW),(YR,HR-.07),(.06,HW)],lambda u,v:(X1,u,v),(-T,0,0))
on_face(back,rect(X0+.05,.06,X1-.05,HW-.03),lambda u,v:(u,D,v),(0,-T,0))
def roof_line(panel,y0,z0,y1,z1,v,seed,w=.034):
    a=Vector((RX0+.02,lerp(y0,y1,v),lerp(z0,z1,v)+.012-T*1.3*1.12)); b=Vector((RX1-.02,a.y,a.z))
    n=Vector((0,y1-y0,z1-z0)).normalized().cross(Vector((1,0,0))); n=-n if n.z>0 else n
    stroke([a,b],w,panel=panel,off=n,seed=seed)
for v in (.035,.955): roof_line(roofF,YR,HR,YE,ZE,v,7+v)
for v in (.80,.52): roof_line(roofF,YR,HR,YE,ZE,v,11+v,.022)
for fx in (.24,.46):
    x_=lerp(RX0,RX1,fx); off_=Vector((0,YE-YR,ZE-HR)).normalized().cross(Vector((1,0,0))); off_=-off_ if off_.z>0 else off_
    base_=lambda v,x_=x_:Vector((x_,lerp(YR,YE,v),lerp(HR,ZE,v)+.012-T*1.3*1.12))
    stroke([base_(.05),base_(.95)],.022,panel=roofF,off=off_,seed=int(fx*90))
for v in (.05,.95): roof_line(roofB,D+.12,HW-.11,YR,HR,v,3+v)
# the first line, on the pad beside the eave fold, and the marks an architect leaves
FLAT_EAVE=None
def draw_marks(ey):
    for x in (-6.85,6.85): stroke([(x,-3.9,.002),(x,ey+1.2,.002)],.016,seed=int(x*3))
    stroke([(-9.5,0,.002),(-7.2,0,.002)],.016,seed=33); stroke([(-9.5,D,.002),(-7.2,D,.002)],.016,seed=34)
    for r,s in ((1.05,50),(.86,51),(.12,52)):                 # a tree, as a plan shows one
        stroke([(TREE.x+r*math.cos(q)*(1+.05*mnoise.noise(Vector((q*2,s,0)))),TREE.y+r*math.sin(q)*(1+.05*mnoise.noise(Vector((q*2,s,3)))),.002) for q in np.linspace(.2,6.7,70)],.032 if r>1 else .022,seed=s)
TREE=Vector((9.7,1.6,0))
paper_house(.066,(TX+.05,TY,TZ),.62)
# where the eave crease lies while everything is flat
for p in PANELS: p.pose(0)
EAVE=lip.M@Vector((0,YE,ZE))
print('flat eave at',[round(v,2) for v in EAVE],flush=True)
draw_marks(EAVE.y)

STEEL=material('steel',lambda g:(lambda p:g.bsdf(g.mix(g.fit(g.noise(p,2.,4,.6),.4,.62),(.46,.47,.48),(.58,.59,.60)),g.fit(g.noise(g.scale(p,(1,30,30)),3,3,.6),.3,.7,.20,.38),Metallic=1.,bump=((g.noise(g.scale(p,(.3,40,40)),2,2,.5),.12,.006),)))(g.obj()),None)
INK=material('ink',lambda g:g.bsdf((.015,.015,.016),.5),None)
def rule(x0,x1,y0,w):
    g=[box('rule',x0,x1,y0,y0+w,.0,.085,STEEL,.02)]
    k=0; x=x0+.25
    while x<x1-.1:
        L=.34 if k%10==0 else .25 if k%5==0 else .15
        g.append(box('tick',x-.007,x+.007,y0+.02,y0+.02+L,.0845,.0862,INK,0)); x+=.1; k+=1
    return g
RULE=rule(-11.5,3.0,EAVE.y+.46,1.35)
LACQ=material('lacquer',lambda g:g.bsdf((.020,.075,.058),.22,bump=((g.noise(g.obj(),30,2,.5),.05,.004),),Coat_Weight=.6),None)
CEDAR=material('cedar',lambda g:(lambda p:g.bsdf(g.mix(g.fit(g.noise(g.scale(p,(1,14,14)),2,4,.6),.4,.6),(.45,.22,.10),(.62,.36,.18)),.6))(g.obj()),None)
LEAD=material('lead',lambda g:g.bsdf((.06,.062,.068),.28,Metallic=.85,bump=((g.noise(g.obj(),60,3,.6),.3,.004),)),None)
def pencil(tip,dirv,rad=.2,length=7.5):
    tip=Vector(tip); d=Vector(dirv).normalized(); a=d.orthogonal().normalized(); b=d.cross(a)
    def ring(t,r,n=6,flute=False):
        return [tip+d*t+(a*math.cos(2*math.pi*j/n)+b*math.sin(2*math.pi*j/n))*r for j in range(n)]
    def seg(rings,mat,sm=False,bev=0):
        V=[v for r in rings for v in r]; n=len(rings[0]); F=[]
        for i in range(len(rings)-1):
            for j in range(n): F.append((i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j))
        F.append(tuple(range(n))[::-1]); F.append(tuple(range((len(rings)-1)*n,len(rings)*n)))
        return mesh_ob('pencil',V,F,mat,sm,bev)
    seg([ring(0,.004,24),ring(.34,rad*.27,24)],LEAD,True)
    seg([ring(.34,rad*.27,24),ring(1.15,rad*.99,24)],CEDAR,True)
    seg([ring(1.15,rad*1.02),ring(length,rad*1.02)],LACQ,False,.02)
DESK_BEFORE=set(sc.collection.objects)
pencil((-1.55,EAVE.y-.46,.30),(1,-.30,.026))

def shaving(x,y,rz,size,turns):
    n=60; V=[];F=[]
    for i in range(n+1):
        t=i/n; q=t*turns*2*math.pi; r=size*(.45+.55*t)
        wave=1+.10*abs(math.sin(q*3))
        for rr,zz in ((r*.42,.02+t*.06),(r*wave,.05+t*.20+.02*math.sin(q*3))):
            c,sn=math.cos(rz),math.sin(rz); px,py=rr*math.cos(q),rr*math.sin(q)*.9
            V.append((x+c*px-sn*py+t*size*.9*c,y+sn*px+c*py+t*size*.9*sn,zz+.09))
        V.append((V[-1][0]*1.0+(V[-1][0]-V[-2][0])*.07,V[-1][1]+(V[-1][1]-V[-2][1])*.07,V[-1][2]+.004))
    for i in range(n):
        k=i*3; F.append((k,k+3,k+4,k+1)); F.append((k+1,k+4,k+5,k+2))
    o=mesh_ob('shaving',V,F,CEDAR,True); o.data.materials.append(LACQ)
    for j,p in enumerate(o.data.polygons): p.material_index=j%2
    return o
SHAV=[shaving(-.55,EAVE.y-1.5,.4,.34,2.1),shaving(.35,EAVE.y-1.15,2.3,.24,1.6)]
DESKPROPS=[o for o in sc.collection.objects if o.name.split('.')[0] in ('pencil','rule','tick','shaving')]
# =====================================================================================
# The meadow: grass clumps (instances), flagstones, a narrow pool, birches, a far edge of trees
# =====================================================================================
def leaf_mat(name,a,b,trans=.35,rough=.55):
    def f(g):
        r=g.n('ObjectInfo').outputs['Random']; p=g.obj()
        col=g.mix(r,a,b); col=g.mix(g.fit(g.noise(p,7,2,.5),.4,.65),col,g.mix(1.,col,(1.35,1.25,.9),'MULTIPLY'))
        grown=g.n('Attribute',attribute_name='g',attribute_type='OBJECT').outputs['Fac']
        col=g.mix(grown,(.85,.84,.80),col)
        t=g.n('BsdfTranslucent'); g.put(t.inputs['Color'],g.mix(grown,(.55,.54,.50),g.mix(1.,col,(1.7,1.9,.9),'MULTIPLY')))
        return g.mixs(trans,g.bsdf(col,rough,Specular_IOR_Level=.3),t.outputs[0])
    return material(name,f,None)
GRASS=leaf_mat('grass',(.045,.105,.022),(.135,.205,.050))
DRY=leaf_mat('dry',(.30,.245,.110),(.45,.38,.20),.3,.7)
def blade(V,F,base,h,w,lean,az,twist,seg=5):
    ca,sa=math.cos(az),math.sin(az); side=Vector((-sa,ca,0)); n=len(V)
    for i in range(seg+1):
        t=i/seg; r=lean*t*t*h; p=Vector(base)+Vector((ca*r,sa*r,h*(t-.34*lean*t*t*t)))
        ww=w*(1-t**2.2)*.5+.0008; s=Matrix.Rotation(twist*t,3,'Z')@side
        V.append(p+s*ww); V.append(p-s*ww)
    for i in range(seg): k=n+2*i; F.append((k,k+1,k+3,k+2))
def clump(seed,nb,hmin,hmax,spread,w,heads=0):
    R=random.Random(seed); V=[];F=[]
    for _ in range(nb):
        r=spread*math.sqrt(R.random()); q=R.random()*6.283
        blade(V,F,(r*math.cos(q),r*math.sin(q),-.02),R.uniform(hmin,hmax),w*R.uniform(.7,1.3),R.uniform(.15,.85),R.random()*6.283,R.uniform(-1,1))
    me=bpy.data.meshes.new('clump'); me.from_pydata([tuple(v) for v in V],[],F); me.materials.append(GRASS)
    for p in me.polygons: p.use_smooth=True
    if heads:
        n0=len(me.polygons); V2=[];F2=[]
        for _ in range(heads):
            r=spread*R.random(); q=R.random()*6.283; base=(r*math.cos(q),r*math.sin(q),0); h=R.uniform(hmax*1.0,hmax*1.45); az=R.random()*6.283; lean=R.uniform(.1,.4)
            blade(V2,F2,base,h,.008,lean,az,0,6)
            top=Vector(V2[-1])
            for k in range(14):
                c=top+Vector((R.uniform(-.025,.025),R.uniform(-.025,.025),-k*.011))
                blade(V2,F2,c,.045,.012,.4,R.random()*6.283,0,2)
        base=len(V); me=bpy.data.meshes.new('clumph'); me.from_pydata([tuple(v) for v in V+V2],[],F+[tuple(i+base for i in f) for f in F2])
        me.materials.append(GRASS); me.materials.append(DRY)
        for i,p in enumerate(me.polygons): p.material_index=0 if i<len(F) else 1; p.use_smooth=True
    return me
SHORT=[clump(100+i,34,.07,.19,.16,.012) for i in range(7)]
MID=[clump(200+i,30,.14,.36,.18,.014) for i in range(7)]
TALLG=[clump(300+i,34,.28,.62,.20,.015,heads=(i%2)*5) for i in range(7)]
grassC=bpy.data.collections.new('grass'); sc.collection.children.link(grassC)
GR=[]   # (object, distance from the origin of the change, scale)
def wipe_d(p): return math.hypot(p[0]-ORIGIN.x,p[1]-ORIGIN.y)
def inst(me,loc,s,rz,coll=grassC,list_=GR,tilt=0.):
    o=bpy.data.objects.new('g',me); coll.objects.link(o); o.location=loc; o.rotation_euler=(tilt*rnd.uniform(-1,1),tilt*rnd.uniform(-1,1),rz); o.scale=(s,s,s)
    list_.append((o,wipe_d(loc),s)); return o
PATHPTS=[(-13.5,-17.0),(-10.2,-12.6),(-6.4,-9.6),(-3.4,-6.6),(-1.6,-3.8),(-.85,-1.4),(-.75,-.35)]
def path_dist(x,y):
    best=99
    for (ax,ay),(bx,by) in zip(PATHPTS,PATHPTS[1:]):
        dx,dy=bx-ax,by-ay; t=max(0,min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy))); best=min(best,math.hypot(x-ax-t*dx,y-ay-t*dy))
    return best
POOL=(-8.2,3.8,-7.0,-3.0)
def clear_of(x,y,m=0.):
    if X0-.25-m<x<X1+.25+m and -.25-m<y<D+.3+m: return False
    if POOL[0]-.3-m<x<POOL[1]+.3+m and POOL[2]-.3-m<y<POOL[3]+.3+m: return False
    return True
CAMEND=Vector((-11.8,-13.8,1.55))
def meadow():
    def ring(cx,cy,x0,x1,y0,y1,sp,fn):
        y=y0
        while y<y1:
            x=x0
            while x<x1:
                px,py=x+rnd.uniform(-.5,.5)*sp,y+rnd.uniform(-.5,.5)*sp; fn(px,py); x+=sp
            y+=sp
    def near(px,py):
        if not clear_of(px,py): return
        pd=path_dist(px,py)
        if pd<.42: return
        tall=mnoise.noise(Vector((px*.23,py*.23,7)))
        kind=TALLG if tall>.16 and pd>1.4 else MID if tall>-.12 and pd>.8 else SHORT
        if POOL[0]-1<px<POOL[1]+1 and POOL[2]-2.2<py<POOL[2]: kind=SHORT if tall<.3 else MID      # keep the water open to the eye
        if POOL[0]-2<px<POOL[1]+2 and -9<py<POOL[2]: kind=SHORT
        if -7<px<6.5 and -3<py<-.2: kind=SHORT if tall<.25 else MID
        if math.hypot(px-CAMEND.x,py-CAMEND.y)<3.2: kind=SHORT if pd<1.2 else MID
        inst(rnd.choice(kind),(px,py,-.12),rnd.uniform(.8,1.2),rnd.random()*6.28)
    ring(0,0,-17,14,-19,9,.27,near)
    def far(px,py):
        if -17<px<14 and -19<py<9: return
        tall=mnoise.noise(Vector((px*.12,py*.12,7)))
        inst(rnd.choice(TALLG if tall>.2 else MID),(px,py,-.12),rnd.uniform(1.2,1.9),rnd.random()*6.28)
    ring(0,0,-34,40,-22,34,.66,far)
meadow()
print('grass clumps',len(GR),flush=True)
# flagstones
STONE=material('stone',lambda g:(lambda p:g.bsdf(g.mix(g.fit(g.noise(p,3,6,.65),.38,.64),(.13,.135,.125),(.30,.29,.26)),g.fit(g.noise(p,1.4,3,.6),.35,.65,.28,.7),bump=((g.noise(p,5,6,.65),.6,.06),(g.voro(p,30),.2,.01))))(g.pos()),'clear')
stones=[]
def flag(x,y,rx,ry,rz,top=.0):
    n=13; loop=[]
    for i in range(n):
        q=2*math.pi*i/n; k=1+.22*mnoise.noise(Vector((x*3+math.cos(q)*1.7,y*3+math.sin(q)*1.7,0)))
        ex=math.copysign(abs(math.cos(q))**.6,math.cos(q))*rx*k; ey=math.copysign(abs(math.sin(q))**.6,math.sin(q))*ry*k
        loop.append((x+ex*math.cos(rz)-ey*math.sin(rz),y+ex*math.sin(rz)+ey*math.cos(rz)))
    o=solid('flag',[loop],lambda u,v:(u,v,top),(0,0,-.16),STONE,.025); stones.append(o); return o
acc=.3
for (ax,ay),(bx,by) in zip(PATHPTS,PATHPTS[1:]):
    L=math.hypot(bx-ax,by-ay); d=acc
    while d<L:
        x,y=ax+(bx-ax)*d/L,ay+(by-ay)*d/L
        flag(x+rnd.uniform(-.12,.12),y,rnd.uniform(.34,.46),rnd.uniform(.26,.33),math.atan2(by-ay,bx-ax)+math.pi/2+rnd.uniform(-.2,.2),-.03+rnd.uniform(-.008,.008))
        d+=.74
    acc=d-L
# pool: black still water in a stone rim
def m_water(g):
    p=g.pos()
    h=g.noise(g.scale(p,(1,1.6,1)),1.6,2,.5)
    return g.bsdf((.006,.011,.010),.015,bump=((h,.035,.04),),IOR=1.33,Specular_IOR_Level=1.0,Coat_Weight=.35,Coat_Roughness=.0)
WATER=material('water',m_water,'clear')
px0,px1,py0,py1=POOL
mesh_ob('water',[(px0,py0,-.055),(px1,py0,-.055),(px1,py1,-.055),(px0,py1,-.055)],[(0,1,2,3)],WATER)
x=px0
while x<px1-.05:
    w=min(rnd.uniform(.9,1.6),px1-x)
    if path_dist(x+w/2,py0)>.2: flag(x+w/2,py0-.13,w/2-.02,.15,0,.0)
    if path_dist(x+w/2,py1)>.2: flag(x+w/2,py1+.13,w/2-.02,.15,0,.0)
    x+=w
for x_ in (px0-.14,px1+.14): flag(x_,(py0+py1)/2,.14,(py1-py0)/2+.26,0,.0)
for y_ in (-6.4,-5.55,-4.7,-3.85): flag(-2.6+(y_+5)*.55,y_,.42,.29,.5,-.015)

def m_mist(g):
    tc=g.obj(); x,y,z=g.sep(tc)
    n=g.noise(g.scale(g.pos(),(.35,.35,1.8)),1.,5,.65)
    edge=g.math('MULTIPLY',g.fit(g.math('ABSOLUTE',x),.5,1.,1.,0.),g.fit(g.math('ABSOLUTE',y),0.,1.,1.,0.))
    k=g.n('Value'); k.name='K'; k.outputs[0].default_value=0
    a=g.math('MULTIPLY',g.math('MULTIPLY',g.fit(n,.46,.72),edge),k.outputs[0])
    em=g.n('Emission'); em.inputs['Color'].default_value=(.22,.31,.50,1)
    return g.mixs(a,g.clear(),em.outputs[0])
MIST=material('mist',m_mist,None)
mists=[]
for (cx_,cy_,cz_,sx,sz) in ((-14,-3,.3,9,.5),(8,-6,.25,8,.4),(-2.2,-4.2,.10,6.5,.28),(-4.0,-5.8,.06,5.5,.22),(12,22,.9,26,1.3),(-18,24,1.0,22,1.5)):
    o=mesh_ob('mist',[(-1,-1,0),(1,-1,0),(1,1,0),(-1,1,0)],[(0,1,2,3)],MIST); o.location=(cx_,cy_,cz_); o.scale=(sx,sz,1); o.rotation_euler=(math.pi/2,0,.55 if cz_>.5 else .45); o.visible_shadow=False; mists.append(o)
# birches
def m_bark(g):
    p=g.obj(); x,y,z=g.sep(p)
    dash=g.noise(g.vec(g.math('MULTIPLY',x,4.),g.math('MULTIPLY',y,4.),g.math('MULTIPLY',z,26.)),1.,3,.6)
    patch=g.noise(g.vec(x,y,g.math('MULTIPLY',z,1.8)),3.,4,.65)
    col=g.mix(g.fit(patch,.42,.66),(.70,.68,.62),(.48,.47,.43))
    col=g.mix(g.fit(dash,.57,.63),col,(.055,.048,.040))
    col=g.mix(g.fit(z,0.,1.3,1.,0.),col,(.10,.09,.07))
    grown=g.n('Attribute',attribute_name='g',attribute_type='OBJECT').outputs['Fac']
    col=g.mix(grown,(.85,.84,.80),col)
    return g.bsdf(col,.7,bump=((dash,.5,.02),(patch,.3,.02)))
BARK=material('bark',m_bark,None)
TWIG=material('twig',lambda g:g.bsdf(g.mix(g.n('Attribute',attribute_name='g',attribute_type='OBJECT').outputs['Fac'],(.85,.84,.80),(.075,.052,.040)),.75),None)
LEAVES=[leaf_mat('leaf0',(.120,.230,.040),(.250,.370,.080),.55),leaf_mat('leaf1',(.170,.260,.045),(.360,.400,.100),.55)]
def leaf_cluster(seed,n=26):
    R=random.Random(seed); V=[];F=[]
    for _ in range(n):
        c=Vector((R.uniform(-.14,.14),R.uniform(-.14,.14),R.uniform(-.26,.04)))
        a=Vector((R.gauss(0,1),R.gauss(0,1),R.gauss(0,.6)-.9)).normalized(); b=a.orthogonal().normalized(); nb=a.cross(b); l=R.uniform(.034,.052); w=l*.40
        k=len(V); V+=[c,c+a*l*.4+b*w+nb*.006,c+a*l,c+a*l*.4-b*w+nb*.006,c+a*l*.45]
        F+=[(k,k+1,k+4),(k+1,k+2,k+4),(k+2,k+3,k+4),(k+3,k,k+4)]
    me=bpy.data.meshes.new('lc'); me.from_pydata([tuple(v) for v in V],[],F); me.materials.append(LEAVES[seed%2]); return me
CLUST=[leaf_cluster(400+i) for i in range(10)]
TREES=[]
def birch(base,h,seed,trunkr=.13,nleaf=520,bend=.35,spread=.23):
    R=random.Random(seed); base=Vector(base)
    empty=link(bpy.data.objects.new('birch',None)); empty.location=base
    coll=sc.collection
    def add(o): o.parent=empty; return o
    def trunk_p(t): return Vector((bend*math.sin(t*2.6+seed)*t,bend*.6*math.sin(t*3.7+seed*2)*t,h*t))
    n=26
    add(tube('trunk',[trunk_p(i/n) for i in range(n+1)],[trunkr*(1-.9*(i/n)**1.1)+.006+(.04 if i==0 else 0) for i in range(n+1)],BARK,14))
    tips=[]
    for i in range(22):
        t=lerp(.34,.98,(i+R.random()*.6)/22); p=trunk_p(t); az=i*2.4+R.uniform(-.4,.4); L=h*spread*(1.15-t)+.35; up=R.uniform(.5,1.1)
        pts=[p]; q=p.copy(); d=Vector((math.cos(az),math.sin(az),up)).normalized()
        for k in range(6):
            d=(d+Vector((R.uniform(-.2,.2),R.uniform(-.2,.2),-.20))).normalized(); q=q+d*(L/6); pts.append(q.copy())
        r0=trunkr*(1-.9*t**1.1)*.55+.008
        add(tube('br',pts,[r0*(1-.85*k/6) for k in range(7)],TWIG if r0<.035 else BARK,6))
        for k in range(2,7):
            for _ in range(1+(k>3)):
                s=pts[k]+Vector((R.uniform(-.3,.3),R.uniform(-.3,.3),R.uniform(-.1,.15))); e=s+Vector((R.uniform(-.12,.12),R.uniform(-.12,.12),-R.uniform(.2,.55)))
                add(tube('tw',[pts[k],s,e],[.008,.005,.002],TWIG,4,caps=False)); tips+= [s,s.lerp(e,.55),e]
    tips+=[trunk_p(1.0),trunk_p(.95)]*4
    for i in range(nleaf):
        p=R.choice(tips)+Vector((R.uniform(-.1,.1),R.uniform(-.1,.1),R.uniform(-.1,.1)))
        o=bpy.data.objects.new('lv',R.choice(CLUST)); coll.objects.link(o); o.parent=empty; o.location=p; o.rotation_euler=(R.uniform(-.4,.4),R.uniform(-.4,.4),R.random()*6.28); s=R.uniform(1.0,1.6); o.scale=(s,s,s)
    TREES.append((empty,wipe_d(base+Vector((0,0,1))),base))
    return empty
birch((9.7,1.6,-.12),7.8,3,.17,2400,.3,.36)
birch((11.6,6.0,-.12),9.0,8,.18,2600,.3,.34)
birch((8.6,9.6,-.12),8.0,12,.15,2000,.35,.34)
birch((15.5,10.5,-.12),7.0,19,.13,1400,.3,.36)
# the far edge of the meadow: soft crowns of many small flat leaves
def crown(seed):
    R=random.Random(seed); V=[];F=[]
    blobs=[(Vector((R.uniform(-2,2),R.uniform(-1.5,1.5),R.uniform(1.2,5.5))),R.uniform(1.0,2.1)) for _ in range(11)]+[(Vector((0,0,1.0)),2.4)]
    for c,r in blobs:
        for _ in range(int(r*r*120)):
            d=Vector((R.gauss(0,1),R.gauss(0,1),R.gauss(0,1))).normalized()
            p=c+d*r*R.uniform(.6,1.12); a=d.orthogonal().normalized()*R.uniform(.12,.24); b=d.cross(a).normalized()*R.uniform(.07,.14)
            k=len(V); V+=[p-a,p+b,p+a,p-b]; F.append((k,k+1,k+2,k+3))
    me=bpy.data.meshes.new('crown'); me.from_pydata([tuple(v) for v in V],[],F); me.materials.append(FARM); return me
def m_far(g):
    r=g.n('ObjectInfo').outputs['Random']; col=g.mix(r,(.018,.040,.020),(.045,.072,.032))
    cam=g.n('CameraData').outputs['View Distance']
    air=g.n('Emission'); air.name='AIR'; air.inputs['Color'].default_value=(.3,.36,.34,1)
    return g.mixs(g.fit(cam,30.,190.,0.,.80),g.bsdf(col,.8,Specular_IOR_Level=.15),air.outputs[0])
FARM=material('far',m_far,None)
CROWNS=[crown(500+i) for i in range(6)]
FAR=[]
farC=bpy.data.collections.new('far'); sc.collection.children.link(farC)
for i in range(330):
    if i<270: ang_=rnd.uniform(-.35,1.85); dist=rnd.uniform(70,120)          # behind the house, seen from the last camera
    else: ang_=rnd.uniform(-2.4,-.35); dist=rnd.uniform(80,150)
    x=-4+math.sin(ang_)*dist; y=math.cos(ang_)*dist
    s=rnd.uniform(.55,1.25)*(1+.45*max(0,mnoise.noise(Vector((ang_*4,0,0)))))
    o=bpy.data.objects.new('crown',rnd.choice(CROWNS)); farC.objects.link(o); o.location=(x,y,-.6); o.rotation_euler=(0,0,rnd.random()*6.28); o.scale=(s,s,s*rnd.uniform(.8,1.3))
    FAR.append((o,s))

# =====================================================================================
# light, sky, camera
# =====================================================================================
sun=bpy.data.lights.new('sun','SUN'); so=link(bpy.data.objects.new('sun',sun))
SUN_A=Vector((-.78,.46,.40)).normalized(); SUN_B=Vector((-.90,-.20,.38)).normalized(); SUN_C=Vector((-.74,-.45,.50)).normalized()
# a large soft source high on the left, the studio window at first and the bright part of the overcast later
al=bpy.data.lights.new('soft','AREA'); al.size=16; al.shape='DISK'; ao=link(bpy.data.objects.new('soft',al)); ao.location=(-24,-8,20); ao.rotation_euler=(-Vector((-24,-10,20))).to_track_quat('-Z','Y').to_euler(); ao.visible_camera=False
wd=bpy.data.worlds.new('w'); sc.world=wd; wd.use_nodes=True; t=wd.node_tree; t.nodes.clear(); g=G(t)
tc=g.n('TexCoord').outputs['Generated']; z=g.sep(tc)[2]
def val(name,v): n=g.n('Value'); n.name=name; n.outputs[0].default_value=v; return n.outputs[0]
def rgb(name,c): n=g.n('RGB'); n.name=name; n.outputs[0].default_value=(*c,1); return n.outputs[0]
up=g.fit(z,.0,.30); top=g.fit(z,.22,.85)
sky=g.mix(up,rgb('hor',(.6,.64,.62)),rgb('mid',(.5,.56,.58)))
sky=g.mix(top,sky,rgb('zen',(.38,.45,.50)))
cl=g.noise(g.scale(tc,(1.,1.,3.6)),1.7,6,.62,.4)
sky=g.mix(g.math('MULTIPLY',g.fit(cl,.42,.68),g.fit(z,.02,.14)),sky,g.mix(1.,sky,rgb('cloud',(1.3,1.28,1.25)),'MULTIPLY'))
band=g.math('MULTIPLY',g.fit(z,.045,.17,1.,0.),val('glow',0))
sky=g.mix(band,sky,(.95,.45,.19))
room_=g.mix(g.fit(z,.0,.45),(.40,.36,.29),(.62,.62,.62))           # the drawing office, soft and plain
skyf=g.mix(val('out',0),room_,sky)
bg=g.n('Background'); g.l(skyf,bg.inputs[0]); g.l(val('str',1),bg.inputs[1]); o_=g.n('OutputWorld'); g.l(bg.outputs[0],o_.inputs[0])
def setw(name,v):
    n=t.nodes[name]
    if isinstance(v,(tuple,list)): n.outputs[0].default_value=(*v,1)
    else: n.outputs[0].default_value=v

cam=bpy.data.cameras.new('c'); co=link(bpy.data.objects.new('c',cam)); sc.camera=co; cam.sensor_width=36; cam.dof.use_dof=True; cam.clip_start=.05; cam.clip_end=2000
ey=EAVE.y
# frame, position, look at, lens, aperture across (metres of this enlarged world), shift x, shift y
KEY=[(0, (-4.9,ey-2.7,2.25), (-2.45,ey-.02,.02), 64, .085, 0,0),
     (10,(-4.6,ey-3.4,2.95), (-1.9,ey-.1,.05), 60, .11, 0,0),
     (17,(-18.0,-7.0,13.0), (-1.2,4.6,.8), 45, .30, 0,0),
     (25,(-18.5,-11.5,19.0), (-.6,3.4,.5), 48, .34, 0,0),
     (33,(-18.0,-14.5,17.0), (-.5,3.0,.8), 50, .36, 0,0),
     (46,(-16.0,-15.0,11.5), (-.6,2.0,1.1), 50, .34, 0,0),
     (62,(-13.5,-14.0,4.8), (-.9,1.6,1.6), 45, .20, -.02,.02),
     (80,(-16.5,-18.5,2.3), (-.6,1.4,2.3), 42, .09, -.035,.07),
     (119,tuple(CAMEND), (-.4,1.2,1.55), 41, .025, -.06,.092)]
def tall_from(k,far,turn):
    f,pos,look,lens,ap,sx,sy=k; o=Matrix.Rotation(math.radians(turn),3,'Z')@(Vector(pos)-Vector(look))*far
    return (f,tuple(Vector(look)+o),look,lens,ap,0,sy*.5)
if TALL:            # the tall shape: further back, and more along the length of the house
    KEY=[tall_from(k,*((1.12,0) if k[0]<12 else (1.42,-24))) for k in KEY]
def spline(f,get):
    X=[k[0] for k in KEY]; P=[np.array(get(k),float) for k in KEY]; i=0
    while i<len(X)-2 and f>X[i+1]: i+=1
    h=X[i+1]-X[i]; u=(f-X[i])/h
    def slope_(j):
        if j==0 or j==len(X)-1: return np.zeros_like(P[0])
        a=(P[j]-P[j-1])/(X[j]-X[j-1]); b=(P[j+1]-P[j])/(X[j+1]-X[j])
        return np.where(a*b<=0,0,2*a*b/np.where(a+b==0,1,a+b))        # no overshoot
    u2,u3=u*u,u*u*u
    return (2*u3-3*u2+1)*P[i]+(u3-2*u2+u)*h*slope_(i)+(-2*u3+3*u2)*P[i+1]+(u3-u2)*h*slope_(i+1)
END=[(66,(-13.0,-13.6,4.0),(-.9,1.6,1.65),44,.17,-.02,.03),
     (78,(-9.4,-13.6,1.75),(-2.0,1.0,1.55),40,.08,-.01,.05),
     (90,(-5.6,-10.6,.92),(-3.3,.4,1.30),38,.07,0,.04),
     (100,(-4.8,-8.6,1.00),(-3.9,.3,1.30),39,.05,0,.02),
     (108,(-4.42,-6.8,1.33),(-4.1,.4,1.33),40,.035,0,-.025),
     (119,(-4.0,-4.75,1.35),(-4.0,.5,1.35),40,.03,0,-.05)]
if TALL:
    END=[tall_from(END[0],1.45,-24),
         (78,(-15.0,-19.0,2.2),(-2.2,1.0,1.9),42,.08,0,.02),
         (90,(-6.6,-14.0,1.05),(-3.1,.4,1.55),38,.07,0,.02),
         (100,(-4.3,-10.4,1.15),(-3.4,.3,1.45),39,.05,0,0),
         (108,(-3.55,-7.0,1.33),(-3.3,.4,1.33),40,.035,0,-.05),
         (119,(-3.22,-4.4,1.35),(-3.22,.5,1.35),40,.03,0,-.122)]
def camera(f):
    global KEY
    def read(keys):
        global KEY
        keep=KEY; KEY=keys
        v=[np.array(spline(f,lambda k,j=j:k[j] if j in (1,2) else [k[j]]),float) for j in range(1,7)]
        KEY=keep; return v
    w=step(f,66,76); A=read(KEY) if w<1 else None; B=read(END) if w>0 else None
    v=A if w==0 else B if w==1 else [a*(1-w)+b*w for a,b in zip(A,B)]
    pos=Vector(v[0]); look=Vector(v[1]); lens=float(v[2][0]); ap=float(v[3][0])
    # pulling out from the first fold, the eye stays on the rule so the sheet is never blank
    hold=math.sin(math.pi*max(0,min(1,(f-10)/8)))
    look=look.lerp(Vector((-4.2,EAVE.y+.35,0)),.62*hold)
    co.location=pos; co.rotation_euler=(look-pos).to_track_quat('-Z','Y').to_euler(); cam.lens=lens
    cam.shift_x=float(v[4][0]); cam.shift_y=float(v[5][0])
    cam.sensor_fit='VERTICAL' if TALL else 'HORIZONTAL'; cam.sensor_height=36
    foc=(look-pos).length
    if f>70: foc=lerp(foc,(Vector((TX,TY,TZ+.1))-pos).length,step(f,88,110))
    cam.dof.focus_distance=foc; cam.dof.aperture_fstop=max(.02,lens/1000/ap)

LATER=[]
bpy.context.view_layer.update()
for o in sc.objects:
    if o.type=='MESH' and o.data.materials and o.data.materials[0].name in UNBUILT and o.data.materials[0].name!='grass':
        LATER.append((o,min((o.matrix_world@Vector(c)-ORIGIN).length for c in o.bound_box)-4.5))
def mixc(a,b,t): return tuple(lerp(x,y,t) for x,y in zip(a,b))
def setup(f):
    for p in PANELS: p.pose(f)
    sd=SUN_A.lerp(SUN_B,step(f,10,30)).lerp(SUN_C,step(f,50,80)).normalized(); so.rotation_euler=(-sd).to_track_quat('-Z','Y').to_euler()
    # the first fold: the eave of the sheet stands up in the first ten frames, crisp, and stays
    lip.M=lip.parent.M@rot(lip.point,'X',math.radians(-63.8)*(1-lerp(.10,1.,fold(f,1,11))))
    for o in lip.objs: o.matrix_world=lip.M
    R=-10 if f<=45 else lerp(0,31,(f-45)/33) if f<=66 else lerp(lerp(0,31,21/33),75,step(f,66,76)) if f<76 else 250
    wipe_R(R)
    for o,panel,d in RISE:
        k=smooth((R-d)/1.6); o.hide_render=k<=.001
        o.matrix_world=panel.M@Matrix.Translation((0,0,-.05*(1-k)))
    for o,panel,c,d in GROW:
        k=smooth((R-d)/3.0); o.hide_render=k<=.001
        o.matrix_world=panel.M@Matrix.Translation((0,0,c))@Matrix.Diagonal((1,1,max(.001,k),1))@Matrix.Translation((0,0,-c))
    for o,d in BOARDS:
        k=smooth((R-d)/2.2); o.hide_render=k<=.001; o.location=(0,.028*(1-k),-.45*(1-k))
    for o,d,sz in GR:
        k=smooth((R-d+.8)/1.8); o.hide_render=k<=.001          # a sliver of paper stands up ahead of the front
        if k>0: o.scale=(sz*(.6+.4*k),sz*(.6+.4*k),sz*k)
        o['g']=smooth((R-d-2.2)/4.0); o.update_tag()
    for e,d,b in TREES:
        k=smooth((R-d+2.0)/12.0); e.scale=(max(.001,k**.8),)*2+(max(.001,k),)
        col=smooth((R-d-7.0)/9.0)
        for c in e.children: c.hide_render=k<=.002; c['g']=col; c.update_tag()
        e.location=(b.x,b.y,b.z)
    for o,sz in FAR:
        k=step(f,60,73); o.hide_render=k<=0.001; o.scale=(sz*k,sz*k,sz*k)
    MIST.node_tree.nodes['K'].outputs[0].default_value=.42*step(f,76,92)*(1-.6*step(f,100,116))
    for o in mists: o.hide_render=f<76
    GLASS.node_tree.nodes['SHEEN'].outputs[0].default_value=lerp(lerp(.08,.20,step(f,70,86)),.035,step(f,98,118))
    for o,d in LATER: o.hide_render=R<d
    sink=step(f,57,72)          # the pad settles away just behind the front, so the grass can stand
    PLINTH.hide_render=f<60
    for o in PADS: o.location.z=-.30*sink
    for o in DESKPROPS: o.location.z=-.5*step(f,68,84); o.hide_render=f>=84
    curtain.data.vertices.foreach_set('co',np.array(curtain_co(f),np.float32).ravel()); curtain.data.update()
    # evening
    day=step(f,42,62) if TALL else step(f,52,74)          # the office becomes outdoors
    dusk=step(f,72,96)
    setw('out',day)
    for m_ in (ZINC,SEAM): m_.node_tree.nodes['EVE'].outputs[0].default_value=dusk
    hor=mixc((.66,.69,.66),(.25,.34,.54),dusk); mid=mixc((.55,.61,.62),(.085,.17,.40),dusk); zen=mixc((.40,.47,.53),(.022,.055,.19),dusk)
    setw('hor',hor); setw('mid',mid); setw('zen',zen); setw('cloud',mixc((1.3,1.3,1.28),(.72,.76,.90),dusk)); setw('glow',step(f,76,96))
    strength=lerp(lerp(.50,.95,day),1.05,dusk); setw('str',strength)
    # the desk's far haze is whatever the wall or sky is at eye level, so there is never a hard horizon
    GROUND.node_tree.nodes['HAZE'].inputs['Color'].default_value=(*(c*strength for c in mixc((.40,.36,.29),hor,day)),1)
    sun.energy=lerp(lerp(5.2,2.1,day),.14,dusk); sun.color=mixc(mixc((1.,.90,.74),(1.,.955,.90),day),(.62,.72,.92),dusk); sun.angle=math.radians(lerp(lerp(1.6,14,day),30,dusk))
    al.energy=lerp(lerp(900,3200,day),1500,dusk); al.color=mixc((.90,.94,1.),(.68,.74,.90),dusk)
    for m in (FARM,):
        m.node_tree.nodes['AIR'].inputs['Color'].default_value=(*mixc((.40,.47,.45),(.085,.13,.24),dusk),1)
    for f_on,ls,mat in ROOMS:
        k=step(f,f_on,f_on+2.5)
        for l,e in ls: l.energy=e*k*3.6
        mat.node_tree.nodes['E'].inputs['Strength'].default_value={'shadep':.45,'shade0':.9,'shade1':.8}.get(mat.name,2.4)*k
    spot.energy=85*step(f,95,104)
    sc.view_settings.exposure=lerp(lerp(lerp(arg('ex',.12),-.12,day),.55,dusk),.22,step(f,100,119))
    camera(f)

def frames():
    s=arg('frames','all')
    if s=='all': return range(N)
    if ':' in s: return range(*map(int,s.split(':')))
    return [int(x) for x in s.split(',')]
os.makedirs(OUT,exist_ok=True)
# The pond mirrors the lit room, but must not mirror the bare lights in it.
dry=bpy.data.collections.new('all but the water')
for o in list(sc.objects):
    if o.type=='MESH' and WATER.name in [m.name for m in o.data.materials if m]: dry.objects.link(o)
for c in dry.collection_objects: c.light_linking.link_state='EXCLUDE'
bare={l.name for _,ls,_m in ROOMS for l,_e in ls}
for o in sc.objects:
    if o.type=='LIGHT' and o.data.name in bare: o.light_linking.receiver_collection=dry

for f in frames():
    fn=f'{OUT}/f{f:03d}.png'
    if os.path.exists(fn) and '--over' not in argv: continue
    t0=time.time(); setup(f); sc.render.filepath=os.path.abspath(fn); bpy.ops.render.render(write_still=True)
    print('FRAME',f,round(time.time()-t0,1),flush=True)
