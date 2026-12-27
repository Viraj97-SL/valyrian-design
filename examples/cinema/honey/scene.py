# Blossom to jar. One table, one window, one unbroken move: a drop of nectar leaves a blossom, falls into
# a slab of comb that is still being built, a spoon presses in, lifts the honey and pours it into a jar. All shapes are made here.
# Phones (--w below --h) are framed again: the comb and blossom stand in front of the jar, so the two stack.
# Final frames: --frames all --spp 14 --thr .06 --mins 6, at 1280x720 and 576x1024.
# Needs: pip install bpy numpy (Blender 5.3 as a module). Run it from this folder.
#   python scene.py --frames 0,20,40,60,80,100,119 --out raw/look --w 1280 --h 720
#   python grade.py raw/look stills 86      print grade (green shadows, gold light) and WebP (needs pillow and ffmpeg)
# Units are centimetres, z is up, the camera looks mostly along +y. p runs from 0 to 1 through the film.
import bpy, bmesh, math, sys, os, time, random
import numpy as np
from mathutils import Vector, Matrix, noise as mnoise

argv=sys.argv[1:]
def arg(n,d): return type(d)(argv[argv.index('--'+n)+1]) if '--'+n in argv else d
def smooth(t): t=max(0.,min(1.,t)); return t*t*(3-2*t)
def step(p,a,b): return smooth((p-a)/(b-a))
def lerp(a,b,t): return a+(b-a)*t
W,H,SPP=arg('w',640),arg('h',360),arg('spp',24); OUT=arg('out','raw/look'); N=120; TALL=H>W

bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene; sc.render.engine='CYCLES'; C=sc.cycles; C.device='CPU'; C.samples=SPP
C.seed=7; C.use_animated_seed=False; C.use_adaptive_sampling=True; C.adaptive_threshold=arg('thr',.03)
C.use_denoising=True; C.denoiser='OPENIMAGEDENOISE'; C.max_bounces=8; C.diffuse_bounces=2; C.glossy_bounces=3; C.adaptive_min_samples=arg('mins',8)
C.transmission_bounces=8; C.transparent_max_bounces=16; C.caustics_reflective=C.caustics_refractive=False
C.sample_clamp_indirect=6
sc.render.resolution_x=W; sc.render.resolution_y=H; sc.render.use_persistent_data=True
sc.view_settings.view_transform='AgX'; sc.view_settings.exposure=.12
try: sc.view_settings.look='AgX - Medium High Contrast'
except Exception as e: print(e)

JX=-1.4                                                      # the jar
G_=Vector((-3.6,-4.2,0)) if TALL else Vector((0,0,0))        # comb and blossom sprig move here on phones

# ---------------------------------------------------------------- helpers
def link(o): sc.collection.objects.link(o); return o
def mesh(name,verts,faces,mat,smooth_=True,angle=45):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts],[],faces); me.update()
    bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free()
    me.materials.append(mat)
    if smooth_:
        for f in me.polygons: f.use_smooth=True
        me.set_sharp_from_angle(angle=math.radians(angle))
    return link(bpy.data.objects.new(name,me))
def loft(name,rings,mat,cap=True,angle=45):
    n=len(rings[0]); V=[p for r in rings for p in r]; F=[]
    for i in range(len(rings)-1):
        for j in range(n): F.append((i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j))
    if cap:
        F.append(tuple(range(n))[::-1]); F.append(tuple((len(rings)-1)*n+j for j in range(n)))
    return mesh(name,V,F,mat,True,angle)
def lathe(name,prof,mat,seg=96,at=(0,0,0),angle=40,cap=True):
    at=Vector(at)
    return loft(name,[[at+Vector((r*math.cos(2*math.pi*j/seg),r*math.sin(2*math.pi*j/seg),z)) for j in range(seg)] for r,z in prof],mat,cap,angle)
def catmull(P,m):
    P=[Vector(p) for p in P]; out=[]
    for i in range(len(P)-1):
        a,b,c,d=P[max(0,i-1)],P[i],P[i+1],P[min(len(P)-1,i+2)]
        for k in range(m):
            t=k/m; out.append(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t))
    out.append(P[-1]); return out
def tube(name,pts,radii,mat,seg=16,flat=1.0):
    pts=[Vector(p) for p in pts]; rings=[]; up=Vector((0,1,0))
    for i,p in enumerate(pts):
        t=(pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)]).normalized()
        s=up-t*up.dot(t)
        if s.length<1e-3: s=Vector((1,0,0))-t*t.x
        s.normalize(); u=t.cross(s); up=s
        r=radii[i] if hasattr(radii,'__len__') else radii
        rings.append([p+s*(r*math.cos(2*math.pi*j/seg))+u*(r*flat*math.sin(2*math.pi*j/seg)) for j in range(seg)])
    return loft(name,rings,mat,True,80)
def ball(name,c,r,mat,sub=3,scale=(1,1,1),lump=0,seed=0):
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=sub,radius=1); bm.verts.ensure_lookup_table()
    V=[]
    for v in bm.verts:
        q=v.co*(1+lump*mnoise.noise(v.co*2.3+Vector((seed,0,0))))
        V.append(Vector(c)+Vector((q.x*scale[0],q.y*scale[1],q.z*scale[2]))*r)
    F=[[v.index for v in f.verts] for f in bm.faces]; bm.free()
    return mesh(name,V,F,mat,True,80)
def fuse(objs,name,voxel,iters=2):
    "melt several closed shapes into one skin, as wet things join"
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active=objs[0]
    if len(objs)>1: bpy.ops.object.join()
    o=objs[0]; o.name=name; mat=o.data.materials[0]
    m=o.modifiers.new('r','REMESH'); m.mode='VOXEL'; m.voxel_size=voxel
    s=o.modifiers.new('s','SMOOTH'); s.iterations=iters; s.factor=.6
    dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    o.modifiers.clear(); o.data=me; me.materials.clear(); me.materials.append(mat)
    for f in me.polygons: f.use_smooth=True
    return o

class G:
    def __init__(s,name):
        s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.t.nodes.clear(); s.out=s.n('OutputMaterial')
    def n(s,k,**kw):
        x=s.t.nodes.new('ShaderNode'+k)
        for a,v in kw.items(): setattr(x,a,v)
        return x
    def l(s,a,b): s.t.links.new(a,b)
    def pb(s,**kw):
        b=s.n('BsdfPrincipled')
        for k,v in kw.items(): b.inputs[k.replace('_',' ')].default_value=v
        return b
    def coords(s,scale=(1,1,1),kind='Object'):
        tc=s.n('TexCoord'); mp=s.n('Mapping'); s.l(tc.outputs[kind],mp.inputs[0]); mp.inputs['Scale'].default_value=scale; return mp.outputs[0]
    def noise(s,vec,scale,detail=4,rough=.55,dist=0):
        x=s.n('TexNoise'); s.l(vec,x.inputs['Vector'])
        for k,v in (('Scale',scale),('Detail',detail),('Roughness',rough),('Distortion',dist)): x.inputs[k].default_value=v
        return x.outputs['Fac']
    def ramp(s,f,stops):
        x=s.n('ValToRGB'); s.l(f,x.inputs[0]); e=x.color_ramp.elements
        while len(e)<len(stops): e.new(.5)
        for i,(p,c) in enumerate(stops): e[i].position=p; e[i].color=(*c,1)
        return x.outputs[0]
    def bump(s,h,strength,dist,to):
        x=s.n('Bump'); s.l(h,x.inputs['Height']); x.inputs['Strength'].default_value=strength; x.inputs['Distance'].default_value=dist
        for b in to: s.l(x.outputs[0],b.inputs['Normal'])
    def math(s,op,a,b):
        x=s.n('Math',operation=op,use_clamp=True)
        for i,v in enumerate((a,b)):
            if hasattr(v,'links'): s.l(v,x.inputs[i])
            else: x.inputs[i].default_value=v
        return x.outputs[0]
    def mix(s,a,b,f):
        x=s.n('MixShader'); x.inputs[0].default_value=f; s.l(a.outputs[0],x.inputs[1]); s.l(b.outputs[0],x.inputs[2]); return x

def clear_stuff(name,colour,ior,density=0.0,shadow=(1,1,1),rough=0.0):
    "glass, honey, nectar: refracts, absorbs with thickness, and lets shadow rays through so light passes"
    g=G(name); gl=g.n('BsdfGlass'); gl.inputs['IOR'].default_value=ior; gl.inputs['Roughness'].default_value=rough; gl.inputs['Color'].default_value=(1,1,1,1)
    tr=g.n('BsdfTransparent'); tr.inputs[0].default_value=(*shadow,1)
    lp=g.n('LightPath'); mx=g.n('MixShader'); g.l(lp.outputs['Is Shadow Ray'],mx.inputs[0]); g.l(gl.outputs[0],mx.inputs[1]); g.l(tr.outputs[0],mx.inputs[2]); g.l(mx.outputs[0],g.out.inputs['Surface'])
    if density:
        v=g.n('VolumeAbsorption'); v.inputs['Color'].default_value=(*colour,1); v.inputs['Density'].default_value=density; g.l(v.outputs[0],g.out.inputs['Volume'])
    return g.m

def lift(m,strength,col):
    _t=m.node_tree; _o=[n for n in _t.nodes if n.type=='OUTPUT_MATERIAL'][0]; _a=_o.inputs['Volume'].links[0].from_socket
    _e=_t.nodes.new('ShaderNodeEmission'); _e.inputs['Color'].default_value=(*col,1); _e.inputs['Strength'].default_value=strength
    _s=_t.nodes.new('ShaderNodeAddShader'); _t.links.new(_a,_s.inputs[0]); _t.links.new(_e.outputs[0],_s.inputs[1]); _t.links.new(_s.outputs[0],_o.inputs['Volume'])
HC=(.99,.79,.025)
honey_rope=clear_stuff('honey_rope',HC,1.49,4.2,(.95,.8,.45))
honey_jar =clear_stuff('honey_jar',(.97,.865,.02),1.49,1.0,(.92,.72,.3))
_t=honey_jar.node_tree; _v=[n for n in _t.nodes if n.type=='VOLUME_ABSORPTION'][0]
_geo=_t.nodes.new('ShaderNodeNewGeometry'); _sx=_t.nodes.new('ShaderNodeSeparateXYZ'); _mr=_t.nodes.new('ShaderNodeMapRange')
_t.links.new(_geo.outputs['Position'],_sx.inputs[0]); _t.links.new(_sx.outputs['Z'],_mr.inputs['Value'])
for _k,_x in (('From Min',.8),('From Max',5.6),('To Min',1.6),('To Max',.7)): _mr.inputs[_k].default_value=_x
_t.links.new(_mr.outputs[0],_v.inputs['Density'])
def cellmat():
    g=G('honey_cell'); b=g.pb(Base_Color=(1.0,.47,.006,1),Roughness=.02,IOR=1.49,Transmission_Weight=.6,Emission_Color=(1.0,.40,.008,1),Emission_Strength=.11,Coat_Weight=.5,Coat_Roughness=.02)
    g.l(b.outputs[0],g.out.inputs['Surface']); return g.m
honey_cell=cellmat()
# thin threads have nothing bright behind them; a trace of their own light stands for what passes through
_t=honey_rope.node_tree; _o=[n for n in _t.nodes if n.type=='OUTPUT_MATERIAL'][0]; _a=_o.inputs['Volume'].links[0].from_socket
_e=_t.nodes.new('ShaderNodeEmission'); _e.inputs['Color'].default_value=(1.0,.42,.008,1); _e.inputs['Strength'].default_value=.16
_s=_t.nodes.new('ShaderNodeAddShader'); _t.links.new(_a,_s.inputs[0]); _t.links.new(_e.outputs[0],_s.inputs[1]); _t.links.new(_s.outputs[0],_o.inputs['Volume'])
nectar    =clear_stuff('nectar',(.97,.80,.20),1.24,.9,(1,.95,.8))
lift(nectar,.14,(1.0,.55,.04))
glass     =clear_stuff('glass',(1,1,1),1.47,0,(.95,.97,.96))

def waxmat():
    g=G('wax'); co=g.coords(); n1=g.noise(co,2.6,3); n2=g.noise(co,22,3)
    col=g.ramp(n1,[(.32,(.66,.27,.012)),(.5,(.90,.52,.05)),(.68,(.98,.80,.32))])
    b=g.pb(Roughness=.27,IOR=1.45,Transmission_Weight=.28); g.l(col,b.inputs['Base Color'])
    t=g.n('BsdfTranslucent'); g.l(col,t.inputs['Color']); g.bump(n2,.45,.03,[b])
    g.l(g.mix(b,t,.42).outputs[0],g.out.inputs['Surface']); return g.m
wax=waxmat()
def petalmat():
    g=G('petal'); uv=g.coords((1,1,1),'UV'); sx=g.n('SeparateXYZ'); g.l(uv,sx.inputs[0])
    col=g.ramp(sx.outputs['Y'],[(.03,(.34,.40,.10)),(.2,(.80,.79,.55)),(.42,(.86,.85,.80)),(.9,(.90,.87,.84)),(1,(.88,.76,.76))])
    vein=g.noise(g.coords((38,3.2,1),'UV'),1,3,.6,1.4)
    b=g.pb(Roughness=.62,Sheen_Weight=.35,Subsurface_Weight=.25,Subsurface_Scale=.08); g.l(col,b.inputs['Base Color'])
    t=g.n('BsdfTranslucent'); g.l(col,t.inputs['Color']); g.bump(vein,.5,.025,[b,t])
    g.l(g.mix(b,t,.34).outputs[0],g.out.inputs['Surface']); return g.m
petal=petalmat()
def simple(name,c,rough=.5,trans=0.0,**kw):
    g=G(name); b=g.pb(Base_Color=(*c,1),Roughness=rough,**kw)
    if trans:
        t=g.n('BsdfTranslucent'); t.inputs['Color'].default_value=(*c,1); g.l(g.mix(b,t,trans).outputs[0],g.out.inputs['Surface'])
    else: g.l(b.outputs[0],g.out.inputs['Surface'])
    return g.m
def noisy(name,stops,scale,stretch=(1,1,1),rough=.5,bump=.3,dist=.03,detail=6,**kw):
    g=G(name); n=g.noise(g.coords(stretch),scale,detail,.6,.3); b=g.pb(Roughness=rough,**kw)
    g.l(g.ramp(n,stops),b.inputs['Base Color']); g.bump(g.noise(g.coords(stretch),scale*6,4),bump,dist,[b]); g.l(b.outputs[0],g.out.inputs['Surface']); return g.m
leaf  =simple('leaf',(.055,.16,.03),.45,.35)
stem  =noisy('stem',[(.35,(.03,.018,.008)),(.65,(.11,.068,.03))],5,rough=.75,bump=.8,dist=.05)
filam =simple('filament',(.72,.74,.45),.5,.3)
anther=noisy('anther',[(.35,(.55,.24,.02)),(.65,(.95,.62,.07))],30,rough=.7,bump=1,dist=.02)
heart =noisy('heart',[(.35,(.16,.25,.02)),(.65,(.48,.52,.07))],14,rough=.4,bump=.8,dist=.02)
silver=noisy('silver',[(.3,(.70,.66,.58)),(.7,(.86,.83,.76))],1.3,rough=.16,bump=.06,dist=.02,Metallic=1.0)
wood  =noisy('wood',[(.30,(.028,.012,.005)),(.48,(.10,.048,.018)),(.62,(.17,.088,.036)),(.75,(.075,.035,.014))],.22,(.16,1.6,1),rough=.36,bump=.25,dist=.05,detail=9)
wall  =noisy('wall',[(.3,(.018,.062,.058)),(.7,(.028,.082,.074))],.09,rough=.9,bump=.35,dist=.3)
plate =noisy('plate',[(.35,(.27,.245,.19)),(.65,(.33,.30,.235))],2.5,rough=.2,bump=.08)
crock =noisy('crock',[(.3,(.50,.46,.38)),(.7,(.54,.50,.42))],.6,rough=.22,bump=.12,dist=.05)
def linenmat():
    g=G('linen'); co=g.coords(); w=g.n('TexWave'); g.l(co,w.inputs['Vector']); w.inputs['Scale'].default_value=.22; w.bands_direction='X'
    col=g.ramp(w.outputs['Fac'],[(.80,(.42,.37,.28)),(.86,(.07,.10,.14)),(.94,(.07,.10,.14)),(.98,(.42,.37,.28))])
    weave=g.noise(g.coords((1,7,1)),5,3); b=g.pb(Roughness=.92,Sheen_Weight=.4); g.l(col,b.inputs['Base Color']); g.bump(weave,.8,.05,[b]); g.l(b.outputs[0],g.out.inputs['Surface']); return g.m
linen=linenmat()

# ---------------------------------------------------------------- the room
mesh('table',[(-60,-22,-.3),(60,-22,-.3),(60,16,-.3),(-60,16,-.3)],[(0,1,2,3)],wood,False)
mesh('tableedge',[(-60,-22,-.3),(60,-22,-.3),(60,-22,-6),(-60,-22,-6)],[(0,1,2,3)],wood,False)
mesh('wall',[(-90,30,-30),(90,30,-30),(90,30,80),(-90,30,80)],[(0,1,2,3)],wall,False).visible_shadow=False

# the jar (outer profile up, inner profile down)
RO,RI=4.1,3.82
def smoothprof(P):
    return [(max(.01,v.x),v.y) for v in catmull([(a,b,0) for a,b in P],5)]
lathe('jar',smoothprof([(0.01,0),(3.55,0),(3.95,.12),(RO,.55),(RO,7.6),(3.98,8.25),(3.45,8.85),(3.3,9.15),(3.3,9.9),(3.42,10.05),(3.3,10.22),
             (3.08,10.18),(3.02,9.9),(3.02,9.2),(3.2,8.75),(3.66,8.1),(RI,7.5),(RI,1.15),(3.6,.82),(0.01,.78)]),glass,160,angle=50,cap=False,at=(JX,0,0))
# a square of linen under the jar
def cloth(cx,cy,w,d,rot,z):
    nx,ny=90,70; V=[]; F=[]
    for j in range(ny+1):
        for i in range(nx+1):
            u,v=i/nx-.5,j/ny-.5; x,y=u*w,v*d
            h=z+.07*mnoise.noise(Vector((x*.35,y*.35,3)))+.55*max(0,mnoise.noise(Vector((x*.28+y*.12,y*.55,8)))-.12)*smooth((math.hypot(x,y)-4.3)/1.5)+.02*mnoise.noise(Vector((x*1.3,y*1.3,0)))
            c,s=math.cos(rot),math.sin(rot); V.append((cx+x*c-y*s,cy+x*s+y*c,max(-.29,h)))
    for j in range(ny):
        for i in range(nx): a=j*(nx+1)+i; F.append((a,a+1,a+nx+2,a+nx+1))
    mesh('cloth',V,F,linen,True,80)
cloth(-.8+JX,.6,13,11,.22,-.12)
_r=random.Random(8)
for side in (-1,1):
    for i in range(150):
        v=(i/149-.5)*11; c_,s_=math.cos(.22),math.sin(.22)
        P=[]
        for k,u in enumerate((6.5,6.9,7.25)):
            u*=side; vv=v+_r.uniform(-.09,.09)*k
            P.append((-.8+JX+u*c_-vv*s_,.6+u*s_+vv*c_,(-.1,-.22,-.26)[k]))
        tube('fringe',catmull(P,4),.022,linen,5)

# ---------------------------------------------------------------- comb on a saucer
_before=set(sc.collection.objects)
COMB=Vector((8.6,-1.8,0))
lathe('saucer',[(0.01,-.25),(3.0,-.25),(3.9,.05),(4.45,.4),(4.35,.47),(3.75,.22),(2.9,.04),(0.01,.0)],plate,128,at=COMB+Vector((0,.3,0)))
RC=.40   # cell radius
def cells():
    out=[]
    for q in range(-9,10):
        for r in range(-8,9):
            x=RC*1.5*q; y=RC*math.sqrt(3)*(r+q/2)
            e=math.hypot(x/3.0,y/2.25)+.16*mnoise.noise(Vector((x*.8,y*.8,7)))
            if e<1: out.append((x,y,math.hypot(x,y),e,mnoise.noise(Vector((x*3,y*3,1)))))
    return out
CELLS=cells(); Z0=.05; CH=1.25
def hexring(c,r,z,n=4):
    "a hexagon with a few points along each side, so the remesh keeps it soft"
    P=[Vector((c.x+r*math.cos(math.pi/3*k),c.y+r*math.sin(math.pi/3*k),z)) for k in range(6)]
    out=[P[k].lerp(P[(k+1)%6],t/n) for k in range(6) for t in range(n)]
    for v in out:     # the same place always moves the same way, so shared walls stay shared
        q=Vector((v.x*3.1,v.y*3.1,0)); v.x+=.085*mnoise.noise(q*.8); v.y+=.085*mnoise.noise(q*.8+Vector((9,4,0))); v.z+=.06*mnoise.noise(q*1.3) if v.z>.4 else 0
    return out
def build_comb(p):
    walls=[]; honeys=[]
    g=step(p,.02,.52)
    for i,(x,y,d,e,nz) in enumerate(CELLS):
        c=COMB+Vector((x,y,0))
        grow=smooth(g*1.9-d*.46+.16*nz)          # walls rise in a wave from the middle
        h=.36+(CH-.36)*grow+.16*nz*(.4+e)
        press=step(p,.553,.578)*math.exp(-((x+.3)**2+y*y)/.7)      # the spoon bears down on the comb
        lean_more=press*.12
        for i_ in range(22):
            q=.54+i_*.0057
            if q>p: break
            pos,tilt,_=spoon_pose(q); u,v=c.x-pos.x,c.y-pos.y
            e2=(u/2.3)**2+(v/1.6)**2
            if e2<1.25: h=min(h,max(.3,pos.z+u*math.tan(tilt)-.86*math.sqrt(max(0,1-e2))-Z0-.12))
        lean=Vector((.05*nz-lean_more,.04*mnoise.noise(Vector((x*2,y*2,5))),0))
        rings=[hexring(c,RC*1.02,Z0),hexring(c+lean,RC*1.02,Z0+h-.11),hexring(c+lean,RC*1.035,Z0+h-.03),hexring(c+lean,RC*.99,Z0+h+.035),
               hexring(c+lean,RC*.93,Z0+h+.035),hexring(c+lean,RC*.89,Z0+h-.02),hexring(c+lean,RC*.905,Z0+h-.11),hexring(c,RC*.90,Z0+.18)]
        V=[v for r in rings for v in r]; n=len(rings[0]); F=[]
        for a in range(len(rings)):
            b=(a+1)%len(rings)
            for j in range(n): F.append((a*n+j,a*n+(j+1)%n,b*n+(j+1)%n,b*n+j))
        walls.append(mesh('w%d'%i,V,F,wax,True,60))
        walls.append(loft('floor%d'%i,[hexring(c,RC*1.02,Z0),hexring(c,RC*1.02,Z0+.17)],wax,True,60))
        fill=smooth((p-.24-d*.045-.03*nz)/.17)
        if e>.86 and nz>-.1: fill*=.35
        if d<.01: fill=max(fill,.93*step(p,.322,.37))
        if fill>.04 and h>.5:
            zt=Z0+.2+(h-.27)*fill
            def top(rr,z): return hexring(c+lean*fill,rr,z)
            rr=[top(RC*.89,Z0+.14),top(RC*.93,zt+.05),top(RC*.68,zt-.01),top(RC*.3,zt-.04),top(.01,zt-.045)]
            honeys.append(loft('h%d'%i,rr,honey_cell,True,70))
    base=lathe('base',[(0.01,Z0-.02),(1.7,Z0-.02),(1.7,Z0+.2),(0.01,Z0+.2)],wax,48,at=COMB)
    comb=fuse(walls+[base],'comb',.021,1)
    return [comb]+honeys

# ---------------------------------------------------------------- blossom, leaves, vase
def bezier_leaf(name,base,d,n,length,width,mat,cup=.25,curl=.1,notch=0,ruffle=.0,seed=0):
    "a thin organ (petal or leaf) from base along d, face towards n"
    d=Vector(d).normalized(); n=Vector(n); n=(n-d*n.dot(d)).normalized(); s=d.cross(n).normalized()
    NU,NV=34,40; V=[]; F=[]; UV=[]
    for j in range(NV+1):
        v=j/NV
        if notch: w=width*(math.sin(math.pi*min(1,v*.93)**.95)**.75 if v<.55 else math.sqrt(max(0,1-((v-.55)/.45)**2)))*min(1,.16+v*2.2)
        else: w=width*math.sin(math.pi*min(.995,v*.96+.02))**.9*(1-.25*v)
        for i in range(NU+1):
            u=i/NU*2-1
            tip=-notch*math.exp(-(u/.22)**2)*smooth((v-.82)/.18)*length
            z=cup*width*(u*u)*(.4+v)+curl*length*v*v+ruffle*mnoise.noise(Vector((u*2.5+seed,v*3,seed*.7)))*v
            if not notch: z-=.12*width*math.exp(-(u/.07)**2)
            V.append(Vector(base)+d*(v*length+tip)+s*(u*w*.5)+n*z); UV.append((i/NU,v))
    for j in range(NV):
        for i in range(NU): a=j*(NU+1)+i; F.append((a,a+1,a+NU+2,a+NU+1))
    o=mesh(name,V,F,mat,True,80)
    lay=o.data.uv_layers.new()
    for poly in o.data.polygons:
        for li in poly.loop_indices: lay.data[li].uv=UV[o.data.loops[li].vertex_index]
    m=o.modifiers.new('t','SOLIDIFY'); m.thickness=.012; m.offset=0
    return o
def blossom(c,face,size,rot,seed,hero=False):
    c=Vector(c); f=Vector(face).normalized()
    a=f.orthogonal().normalized(); b=f.cross(a)
    R=random.Random(seed)
    for k in range(5):
        q=rot+2*math.pi*k/5+R.uniform(-.08,.08); d=a*math.cos(q)+b*math.sin(q)
        d=(d+f*R.uniform(.28,.45)).normalized()
        bezier_leaf('petal',c+d*.1*size-f*.02*k,d,f,1.55*size*R.uniform(.93,1.05),1.45*size*R.uniform(.92,1.05),petal,
                    cup=R.uniform(.22,.34),curl=R.uniform(.02,.1),notch=.09,ruffle=.11*size,seed=seed+k)
    ball('heart',c+f*.02*size,.24*size,heart,3,(1,1,1),.15,seed)
    for k in range(22):
        q=rot+k*2.399+R.uniform(-.2,.2); d=a*math.cos(q)+b*math.sin(q); L=R.uniform(.55,1.0)*size
        P=[c+d*.1*size,c+d*.22*size+f*L*.55,c+d*L*.62+f*L*R.uniform(.72,.95)]
        pts=catmull(P,8); tube('fil',pts,[.022*size*(1-.5*i/len(pts)) for i in range(len(pts))],filam,6)
        ball('anther',pts[-1],.058*size,anther,3,(1,1,1.25),.35,k)
def leafl(base,d,n,L,seed):
    bezier_leaf('leafb',base,d,n,L,L*.55,leaf,cup=.3,curl=-.12,ruffle=.12,seed=seed)
    tube('rib',catmull([base,Vector(base)+Vector(d).normalized()*L*.5],6),.025,stem,6)

DZ=Vector((0,0,-1.7)); HERO=Vector((8.55,-.9,10.9))+DZ; HF=Vector((-.12,-.86,.50))
blossom(HERO,HF,1.0,.55,11,True)
for i,(pos,face,sz) in enumerate([((10.8,.4,12.3),(.3,-.8,.4),.82),((10.2,1.0,9.6),(.1,-.9,.1),.78),((12.9,1.2,11.0),(.5,-.7,.5),.7),((6.9,1.6,12.9),(-.4,-.7,.5),.62)]):
    pos=Vector(pos)+DZ; blossom(pos,face,sz,i*1.3,30+i)
    tube('pedicel',catmull([Vector(pos)-Vector(face).normalized()*.15,Vector(pos)-Vector(face).normalized()*.9,(11.2,1.7,8.6)],10),.075,stem,8)
for i,pos in enumerate([(7.6,.8,11.9),(11.7,.2,13.1),(12.4,1.6,9.4)]):
    pos=Vector(pos)+DZ; ball('bud',pos,.34,petal,3,(1,1,1.15),.12,i)
    for k in range(5): q=k*1.256; bezier_leaf('sepal',Vector(pos)+Vector((0,0,-.36)),(math.cos(q)*.55,math.sin(q)*.55,1),(math.cos(q),math.sin(q),0),.48,.3,leaf,cup=.6,seed=k)
    tube('budstem',catmull([Vector(pos)+Vector((0,0,-.3)),(11.2,1.7,8.6)],10),.065,stem,8)
branch=catmull([(12.9,2.8,4.0),(12.6,2.6,6.4),(11.2,1.7,8.6),(9.5,.7,9.1),(HERO.x+.12,HERO.y+.55,HERO.z-.3)],18)
tube('branch',branch,[lerp(.24,.09,i/len(branch)) for i in range(len(branch))],stem,12)
for i,(b,d,n,L) in enumerate([((11.2,1.7,10.3),(.9,-.2,.35),(0,-.6,.8),2.7),((11.0,1.6,10.5),(-.15,-.1,1),(0,-1,.1),2.5),((9.6,.8,10.8),(-.5,.5,-.55),(0,-1,.3),2.2),((12.4,2.4,8.0),(1,-.1,.1),(0,-.3,1),2.6),((12.5,2.5,7.6),(-.9,.1,.35),(0,-.8,.5),2.1)]):
    leafl(Vector(b)+(DZ if b[2]>8 else Vector()),d,n,L,i)
lathe('vase',smoothprof([(0.01,-.3),(1.7,-.3),(2.05,.1),(2.3,1.6),(2.05,3.2),(1.0,4.2),(.72,4.9),(.9,5.5),(.72,5.55),(.55,4.9),(0.01,4.8)]),crock,128,at=(12.95,2.85,0))

# wax flakes on the saucer
_r=random.Random(12)
for i in range(70):
    q=_r.uniform(0,6.283); d=_r.uniform(2.5,3.7); z=.02+.22*smooth((d-2.9)/.8)+.03
    c=COMB+Vector((d*math.cos(q)*1.05,d*math.sin(q)*.85+.2,z)); sz=_r.uniform(.04,.16)
    V=[c+Vector((sz*_r.uniform(.5,1.2)*math.cos(k*1.26+q),sz*_r.uniform(.5,1.2)*math.sin(k*1.26+q),_r.uniform(-.02,.03))) for k in range(5)]
    mesh('flake',V,[(0,1,2,3,4)],wax,False).modifiers.new('t','SOLIDIFY').thickness=.015
for o in set(sc.collection.objects)-_before: o.location+=G_
COMB=COMB+G_

# ---------------------------------------------------------------- spoon
honey_spoon=clear_stuff('honey_spoon',(.985,.80,.03),1.49,1.1,(.92,.72,.3))
lift(honey_spoon,.2,(1.0,.45,.01))
def make_spoon():
    "built at the origin: bowl opens up, lip towards -x, handle towards +x"
    a,b,dep=2.05,1.35,.78; rings=[]
    for i in range(0,17):
        t=i/16; rr=math.sin(t*math.pi/2); z=-dep*math.cos(t*math.pi/2)
        rings.append([Vector((a*max(rr,.02)*math.cos(2*math.pi*j/72),b*max(rr,.02)*math.sin(2*math.pi*j/72),z*(1+.12*math.cos(2*math.pi*j/72)))) for j in range(72)])
    bowl=loft('bowl',rings,silver,False,60)
    m=bowl.modifiers.new('t','SOLIDIFY'); m.thickness=.14; m.offset=0
    bev=bowl.modifiers.new('b','BEVEL'); bev.width=.05; bev.segments=3
    pts=catmull([(a*.97,0,-.03),(3.0,0,.35),(4.6,0,.5),(7.5,0,.75),(11.5,0,1.5),(13.6,0,1.9)],14); n=len(pts)
    rad=[]
    for i in range(n):
        t=i/(n-1); rad.append(.2+.06*math.exp(-(t/.05)**2)-.04*math.sin(math.pi*min(1,t*2.5))+.36*smooth((t-.45)/.5)*(1-smooth((t-.96)/.04)*.6))
    h=tube('handle',pts,rad,silver,24,.5)
    ch=.7
    pool=lathe('spoonhoney',[(0.01,-ch),(.55,-ch*.93),(.9,-ch*.62),(1.0,-ch*.12),(.93,.04),(.6,.15),(0.01,.2)],honey_spoon,72)
    for v in pool.data.vertices: v.co.x*=a*.93; v.co.y*=b*.93
    root=link(bpy.data.objects.new('spoon',None))
    for o in (bowl,h,pool): o.parent=root
    return root,pool
spoon,spoonhoney=make_spoon()
def spoon_pose(p):
    "position of the bowl, tilt (lip down is positive) and yaw"
    K=[(0.00,(11.0,3.0,30),0,-.2),(.40,(13.6,.5,10.0),.15,-.1),(.50,(11.6,-1.7,4.6),.42,0),(.545,(10.5,-1.8,2.75),.48,0),
       (.575,(10.1,-1.8,2.02),.52,0),(.608,(9.7,-1.8,1.9),.08,0),(.628,(10.2,-1.8,2.7),.06,0),(.675,(10.5,-1.8,10.0),.24,0),
       (.700,(10.4,-1.8,11.6),.10,0),(.765,(JX+2.08,0,12.7),.38,0),(1.0,(JX+2.08,0,12.9),.38,0)]
    K=[(q,Vector(v)+(G_ if .40<q<.75 else Vector()),t,y) for q,v,t,y in K]
    i=0
    while i<len(K)-2 and p>K[i+1][0]: i+=1
    (pa,a,ta,ya),(pb,b,tb,yb)=K[i],K[i+1]; t=smooth((p-pa)/(pb-pa))
    pos,tilt,yaw=Vector(a).lerp(Vector(b),t),lerp(ta,tb,t),lerp(ya,yb,t)
    w=step(p,.732,.756)                                   # it is over the jar and pouring by frame 90
    return pos.lerp(Vector((JX+2.08,0,12.7+.2*step(p,.756,1))),w),lerp(tilt,.38,w),lerp(yaw,0,w)

# ---------------------------------------------------------------- things that move
glint=None
def drop_at(p):
    "nectar: swells under the lowest petal, lets go, falls into the middle cell"
    T=COMB+Vector((0,0,0))
    a=Vector((T.x,T.y,8.35))
    if p<.07: return a+Vector((0,0,-.55*step(p,0,.07)*.4)),.30+.06*p/.07,1.12+1.5*p,True
    t=(p-.07)/.255
    rim=Z0+CH+.03
    if t>=1:
        k=(p-.325)/.06
        if k>=1: return None
        rr=lerp(.33,.36,smooth(k*3))*(1-.55*smooth((k-.4)/.6)); sz=lerp(1.0,.34,smooth(k*1.8))
        return Vector((T.x,T.y,lerp(rim+.3,rim-.3,smooth(k)))),rr,sz,False
    z=lerp(a.z-.25,rim+.3,t**1.02)
    return Vector((T.x,T.y,z)),.33,1.0+.2*math.sin(math.pi*min(1,t*1.04)),False
def build_drop(p):
    d=drop_at(p)
    if not d: return []
    c,r,sz,hang=d; out=[]
    rings=[]
    for i in range(41):
        ph=-math.pi/2+math.pi*i/40; s=math.sin(ph); k=max(0,sz-1) if hang else 0; rr=r*math.cos(ph)*(1-min(.34,k*1.6)*max(0,s)**1.5); z=r*s*(1+(sz-1)*max(0,s)*2 if hang else sz)
        rings.append([c+Vector((max(rr,.004)*math.cos(2*math.pi*j/48),max(rr,.004)*math.sin(2*math.pi*j/48),z)) for j in range(48)])
    out.append(loft('drop',rings,nectar,True,80))
    if not hang and p<.34:      # the window, seen in it
        hl=ball('glint',c+Vector((-.42,-.80,.40*sz))*r*1.02,r*.11,glint,3,(1,.5,1.35))
        hl.visible_diffuse=hl.visible_glossy=hl.visible_transmission=hl.visible_shadow=False; out.append(hl)
    if hang:
        top=c+Vector((0,0,r*sz*1.5))
        out.append(tube('neck',catmull([top+Vector((0,.14,.34)),top+Vector((0,.02,.06)),c+Vector((0,0,r*.6))],8),[.07]*5+[.05]*6+[.09]*6,nectar,16))
    return out
def spoon_tip(p):
    pos,tilt,yaw=spoon_pose(p); M=Matrix.Translation(pos)@Matrix.Rotation(yaw,4,'Z')@Matrix.Rotation(-tilt,4,'Y')
    return M@Vector((-2.02,0,.0)),M
def jar_level(p): return lerp(3.6,5.7,step(p,.775,1.0))
def lip_of(M): return M@Vector((-2.02,0,.02))
def build_strand(p):
    "honey that always hangs straight down from the lip: threads out of the comb, then a drip while the spoon travels"
    if not (.606<p<.752): return []
    _,M=spoon_tip(p); lip=lip_of(M); out=[]
    out.append(tube('tongue',catmull([M@Vector((-.9,0,-.34)),M@Vector((-1.6,0,-.12)),lip],10),.17,honey_rope,16,.6))
    joined=p<.705
    z1=1.15 if joined else lerp(1.15,lip.z-1.1,step(p,.705,.735))
    z1=min(z1,lip.z-.25)
    thin=lerp(1.0,.55,step(p,.63,.70))
    def thread(name,dy,w,top,bottom):
        n=60; pts=[]; rad=[]
        for i in range(n+1):
            t=i/n; pts.append(Vector((top.x-.12*smooth(t*5),top.y+dy*smooth(t*4),lerp(top.z,bottom,t))))
            rad.append(w*(1+1.4*math.exp(-t/.07)+1.2*math.exp(-((1-t)/.05)**2)+.18*math.sin(t*23+dy*9)*math.sin(math.pi*t)))
        o=tube(name,pts,rad,honey_rope,14); out.append(o); out.append(ball('bead',pts[-1],w*2.3,honey_rope,3,(1,1,1.3)))
    thread('thread',0,.12*thin,lip,z1)
    if p<.66:
        thread('thread2',.34,.035,lip,1.15); thread('thread3',-.3,.028,lip,max(1.15,lip.z-9*(.66-p)/.05))
    return out
def build_pour(p):
    "the honey in the jar, and once the spoon is above it, the rope and its coils"
    lv=jar_level(p); body=lathe('jh',[(0.01,.76),(3.62,.80),(RI+.015,1.16),(RI+.015,lv-.12),(RI-.1,lv),(RI*.6,lv-.03),(0.01,lv-.03)],honey_jar,128,angle=50,cap=False,at=(JX,0,0))
    out=[body]; rng=random.Random(5)
    for i in range(40):     # a few air bubbles caught in it
        q=rng.uniform(0,6.28); rr=rng.uniform(.3,3.4)
        out.append(ball('bubble',(JX+rr*math.cos(q),rr*math.sin(q),rng.uniform(1.0,lv-.3)),rng.choice((.025,.035,.05,.085)),glass_bubble,2))
    if p<.752: return out
    tip,M=spoon_tip(p); q=step(p,.752,.776)
    lip=lip_of(M); CX,CY=lip.x-.18,lip.y
    phase=p*55
    R0,r=.86,.15
    hh=1.8*q
    # coils: newest on top; each loop folds a little off true, sinks and melts into the surface
    coil=[]; rad=[]
    turns=4.8; n=420
    grow=max(.04,step(p,.774,.856)); hh=hh*(.35+.65*grow)
    for i in range(n+1):
        a=i/n*grow         # 0 newest, 1 oldest
        th=phase+a*turns*2*math.pi
        wob=mnoise.noise(Vector((th*.42,3.7,0))); wob2=mnoise.noise(Vector((th*.55,9.1,0)))
        R=R0*(.62+.75*a**1.2)*(1+.85*wob)
        z=lv+hh*(1-a)**1.7-.05+.09*wob2*(1-a)-.05*smooth((a-.75)/.25)
        coil.append(Vector((CX+R*math.cos(th)+.22*mnoise.noise(Vector((th*.21,1,0))),CY+R*math.sin(th)*(1+.3*wob2),z)))
        rad.append(r*(1+.55*smooth((a-.45)/.4))*(1-.6*smooth((a-.86)/.14)))
    head=coil[0]; tang=Vector((math.sin(phase),-math.cos(phase),0))
    fallz=head.z if q>=1 else lerp(tip.z-1,head.z,step(p,.752,.772))
    
    hang=Vector((lip.x-.18,lip.y,0))
    P=[lip,Vector((lip.x-.1,lip.y,lip.z-.18)),Vector((hang.x,hang.y,lip.z-.8))]
    for k in (.35,.65): P.append(Vector((hang.x,hang.y,lerp(lip.z-.8,fallz+1.6,k))))
    P+=[Vector((hang.x,hang.y,fallz+1.6)),Vector((lerp(hang.x,head.x,.6),lerp(hang.y,head.y,.6),fallz+.55)),Vector((head.x,head.y,fallz))]
    pts=catmull(P,18)
    out.append(tube('tongue',catmull([M@Vector((-.9,0,-.34)),M@Vector((-1.6,0,-.12)),lip],10),.17,honey_rope,16,.6))
    m=len(pts); prad=[]
    for i in range(m):
        t=i/(m-1); prad.append(.125+.14*(1-t)**1.6+.42*math.exp(-t/.06))
    stream=tube('rope',pts,prad,honey_coil,24)
    if q<1:
        out.append(fuse([stream,ball('bead',pts[-1],.2,honey_coil,4,(1,1,1.3))],'ropef',.04,2)); return out
    c=tube('coil',coil,rad,honey_coil,16,.8)
    mound=lathe('mound',[(0.01,lv-.4),(1.25,lv-.4),(1.2,lv-.04),(.75,lv+.05),(0.01,lv+.09)],honey_coil,64)
    out.append(fuse([stream,c,mound],'ropef',.027,2)); return out
glass_bubble=clear_stuff('bubble',(1,1,1),1/1.49,0,(1,1,1))

g_=G('glint'); e_=g_.n('Emission'); e_.inputs['Color'].default_value=(1,.93,.78,1); e_.inputs['Strength'].default_value=2.2; g_.l(e_.outputs[0],g_.out.inputs['Surface']); glint=g_.m
# the coil has its own honey: the same, with a warm rim where the window behind would catch it
honey_coil=clear_stuff('honey_coil',(.985,.66,.025),1.49,2.3,(.95,.8,.45))
lift(honey_coil,.045,(1.0,.45,.01))

# ---------------------------------------------------------------- light
def area(name,loc,target,sx,sy,power,col,vis=False):
    l=bpy.data.lights.new(name,'AREA'); l.shape='RECTANGLE'; l.size=sx; l.size_y=sy; l.energy=power; l.color=col
    o=link(bpy.data.objects.new(name,l)); o.location=loc; o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=vis; o.visible_glossy=o.visible_transmission=False; return o
def sun(direction,strength,col,angle):
    l=bpy.data.lights.new('sun','SUN'); l.energy=strength; l.color=col; l.angle=math.radians(angle)
    o=link(bpy.data.objects.new('sun',l)); o.rotation_euler=(-Vector(direction)).to_track_quat('-Z','Y').to_euler(); return o
sun((-.72,.42,.52),6.5,(1,.80,.52),2.5)                           # a low sun from the back left
area('window',(-34,6,24),(4,0,4),16,22,17000,(1,.86,.64))
area('fill',(16,-34,18),(3,0,5),22,16,1700,(.74,.86,1))
area('rim',(24,9,18),(6,0,8),5,14,3400,(1,.91,.76))
area('behindcomb',Vector((3.5,5.5,6.5))+G_,COMB,3,3,600,(1,.76,.40))
area('petallight',Vector((12,3.5,11.5))+G_,Vector((8.5,-.9,9.2))+G_,2,2,130,(1,.86,.62))
area('top',Vector((6,-6,20))+G_,COMB,5,5,240,(1,.95,.88))
area('strip',(-15,-14,9),(3,0,6),2,15,900,(1,.94,.84))
# light on the wall only: a soft slant of window light
def spot(loc,target,power,size,blend,col,radius):
    l=bpy.data.lights.new('spot','SPOT'); l.energy=power; l.spot_size=math.radians(size); l.spot_blend=blend; l.color=col; l.shadow_soft_size=radius
    o=link(bpy.data.objects.new('spot',l)); o.location=loc; o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); return o
spot((-42,-4,46),(-6,30,12),150000,32,.75,(1,.84,.6),5)
wd=bpy.data.worlds.new('w'); sc.world=wd; wd.use_nodes=True; bg=wd.node_tree.nodes['Background']; bg.inputs[0].default_value=(.09,.11,.12,1); bg.inputs[1].default_value=1.0
# gold cards seen only THROUGH honey and glass, as a photographer puts foil behind a bottle
def card(name,loc,sx,sz,strength,c0,c1):
    g=G(name); tc=g.n('TexCoord'); n=g.noise(tc.outputs['Object'],.3,2); col=g.ramp(n,[(.34,c0),(.68,c1)])
    e=g.n('Emission'); e.inputs['Strength'].default_value=strength; g.l(col,e.inputs['Color'])
    gr=g.n('TexGradient',gradient_type='SPHERICAL'); g.l(g.coords((2/sx,1,2/sz),'Generated') if False else g.coords(),gr.inputs[0])
    mp=g.n('Mapping'); gtc=g.n('TexCoord'); g.l(gtc.outputs['Object'],mp.inputs[0]); mp.inputs['Scale'].default_value=(2/sx,1,2/sz)
    mp.inputs['Location'].default_value=(-loc[0]*2/sx,-loc[1],-loc[2]*2/sz); g.l(mp.outputs[0],gr.inputs[0])
    soft=g.math('MULTIPLY',gr.outputs['Fac'],2.2)
    tr=g.n('BsdfTransparent'); mx=g.n('MixShader'); g.l(soft,mx.inputs[0]); g.l(tr.outputs[0],mx.inputs[1]); g.l(e.outputs[0],mx.inputs[2]); g.l(mx.outputs[0],g.out.inputs['Surface'])
    loc=Vector(loc); o=mesh(name,[loc+Vector((x*sx/2,0,z*sz/2)) for x,z in ((-1,-1),(1,-1),(1,1),(-1,1))],[(0,1,2,3)],g.m,False)
    o.visible_camera=o.visible_diffuse=o.visible_glossy=o.visible_shadow=False; o.visible_volume_scatter=False; return o
card('cardjar',(JX+.2,7.4,2.5),12,7,.55,(.30,.14,.002),(1.0,.56,.010))
card('cardhot',(JX-.45,6.4,1.35),1.9,2.5,1.8,(1.0,.60,.006),(1.0,.78,.04))
card('cardglow',(JX+.1,8.6,7.2),12,9,0.0,(.55,.34,.08),(1.0,.80,.38))
card('cardcomb',(7+G_.x,4.5+G_.y,1.2),9,3.4,1.5,(.4,.2,.02),(1.0,.68,.16))
def gloss(name,loc,target,sx,sz,strength,col):
    "a soft-edged reflection, seen only by shiny things"
    g=G(name); tc=g.n('TexCoord'); sep=g.n('SeparateXYZ'); g.l(tc.outputs['UV'],sep.inputs[0])
    def edge(o): return g.math('MULTIPLY',g.math('MULTIPLY',o,g.math('SUBTRACT',1,o)),4)
    f=g.math('MULTIPLY',edge(sep.outputs['X']),edge(sep.outputs['Y']))
    e=g.n('Emission'); e.inputs['Color'].default_value=(*col,1); g.l(g.math('MULTIPLY',f,1),e.inputs['Strength'])
    m=g.n('Math',operation='MULTIPLY'); g.l(f,m.inputs[0]); m.inputs[1].default_value=strength; g.l(m.outputs[0],e.inputs['Strength'])
    g.l(e.outputs[0],g.out.inputs['Surface'])
    o=mesh(name,[(-sx/2,-sz/2,0),(sx/2,-sz/2,0),(sx/2,sz/2,0),(-sx/2,sz/2,0)],[(0,1,2,3)],g.m,False)
    uv=o.data.uv_layers.new()
    for li,l in enumerate(o.data.loops): uv.data[li].uv=((0,0),(1,0),(1,1),(0,1))[l.vertex_index]
    o.location=loc; o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('Z','Y').to_euler()
    o.visible_camera=o.visible_diffuse=o.visible_shadow=o.visible_transmission=False; return o
gloss('g_left',(-30,-10,13),(0,0,6),6,24,5.5,(1,.90,.72))
gloss('g_front',(22,-28,22),(3,0,4),18,14,1.6,(.86,.92,1))
gloss('g_top',(0,-6,34),(5,0,0),16,10,2.4,(1,.94,.86))
gloss('g_rimL',(-20,14,19),(JX,0,8),4,14,1,(1,.93,.8))
gloss('g_rimR',(17,15,10),(JX,0,6),3,20,1,(1,.95,.86))
for n_ in ('g_rimL','g_rimR'): bpy.data.objects[n_].visible_transmission=True
# bright leaves of light far behind the blossom: bokeh, only for the close frames
def emis(name,c,s):
    g=G(name); e=g.n('Emission'); e.inputs['Color'].default_value=(*c,1); e.inputs['Strength'].default_value=s; g.l(e.outputs[0],g.out.inputs['Surface']); return g.m
bokehm=[emis('bk0',(1,.82,.45),.55),emis('bk1',(.5,.75,.3),.22),emis('bk2',(.95,.93,.85),.45),emis('bk3',(.16,.30,.10),.30)]
BOKEH=[]; rb=random.Random(2)
for i in range(130):
    o=ball('bokeh',(rb.uniform(-6,20),rb.uniform(19,27),rb.uniform(6,27)),rb.uniform(.12,.5),bokehm[rb.choice((0,1,1,2,3,3,3))],2,(1,.2,1))
    o.visible_diffuse=o.visible_glossy=o.visible_shadow=False; BOKEH.append(o)

# ---------------------------------------------------------------- camera
cam=bpy.data.cameras.new('c'); co=link(bpy.data.objects.new('c',cam)); sc.camera=co; cam.sensor_width=36; cam.sensor_height=36 if TALL else 24; cam.dof.use_dof=True; cam.clip_start=.1
# (p, look-at, width of view in cm, elevation deg, side angle deg, lens mm, aperture radius cm)
KEY=[(0.00,(8.45,-1.35,8.95),4.9,3,3,85,.30),
     (0.168,(8.6,-1.7,5.1),9.9,14,2,75,.30),
     (0.336,(8.6,-1.8,1.6),5.8,36,5,80,.16),
     (0.504,(8.6,-1.7,2.1),8.6,33,9,70,.18),
     (0.590,(8.5,-1.7,2.4),9.0,24,7,70,.20),
     (0.695,(5.2,-1.1,6.6),18.5,12,3,65,.22),
     (0.840,(JX+.5,-.1,7.6),17.5,10,-3,75,.24),
     (1.000,(-3.2,0,7.7),31.0,9,0,80,.22)]
# phones: the third number is then the height of the view, and jar and blossom stack
PKEY=[(0.00,(8.45,-1.35,8.95),7.6,3,3,85,.30),
     (0.168,(8.55,-1.7,5.0),13.0,14,-24,75,.30),
     (0.336,(8.6,-1.8,1.9),9.0,36,5,80,.16),
     (0.504,(8.7,-1.7,2.6),13.0,32,9,70,.18),
     (0.590,(8.8,-1.7,3.0),13.5,24,7,70,.20),
     (0.695,(8.6,-1.8,6.6),20.0,12,3,65,.22),
     (0.840,(JX+.1,-.1,8.4),18.0,10,-2,75,.24),
     (1.000,(1.9,-1,9.6),30.0,9,0,80,.22)]
if TALL: KEY=[(q,tuple(Vector(l)+(G_ if q<.75 else Vector())),*rest) for q,l,*rest in PKEY]
def camkey(p):
    i=0
    while i<len(KEY)-2 and p>KEY[i+1][0]: i+=1
    def get(k): v=KEY[max(0,min(len(KEY)-1,k))]; return np.array([*v[1],math.log(v[2]),v[3],v[4],v[5],v[6]]),v[0]
    (P0,x0),(P1,x1),(P2,x2),(P3,x3)=get(i-1),get(i),get(i+1),get(i+2)
    u=(p-x1)/(x2-x1); h=x2-x1
    m1=(P2-P0)/max(1e-6,x2-x0)*h; m2=(P3-P1)/max(1e-6,x3-x1)*h
    if i==len(KEY)-2: m2=0*m2
    if i==0: m1=0*m1
    return (2*u**3-3*u**2+1)*P1+(u**3-2*u**2+u)*m1+(-2*u**3+3*u**2)*P2+(u**3-u**2)*m2
def set_camera(p):
    v=camkey(p); look=Vector(v[:3]); width=math.exp(v[3]); el,az,lens,ap=v[4:]
    w=step(p,.74,.83)*(1-step(p,.89,.985))        # lean in on the coil and stay
    look=look.lerp(Vector((JX+(.2 if TALL else .45),0,7.9)),w); width=lerp(width,14.5 if TALL else 15.6,w)
    e=step(p,.89,1.0)                              # and ease out until the vase is whole
    look=look+Vector(((1.3 if TALL else 1.7)*e,0,0)); width+=(2.0 if TALL else 3.0)*e
    el,az=math.radians(el),math.radians(az); d=width*lens/36
    off=Vector((math.sin(az)*math.cos(el),-math.cos(az)*math.cos(el),math.sin(el)))*d
    cam.sensor_fit='HORIZONTAL' if not TALL else 'VERTICAL'; cam.lens=lens
    co.location=look+off; co.rotation_euler=(-off).to_track_quat('-Z','Y').to_euler()
    cam.dof.focus_distance=d; cam.dof.aperture_fstop=lens/(2000*ap)

made=[]
def setup(p):
    global made
    for o in made: bpy.data.objects.remove(o,do_unlink=True)
    made=build_comb(p)+build_drop(p)+build_strand(p)+build_pour(p)
    pos,tilt,yaw=spoon_pose(p); spoon.location=pos; spoon.rotation_euler=(0,-tilt,yaw)
    sh=lerp(.55,1.0,step(p,.598,.63))*lerp(1.0,.55,step(p,.82,1.0)); spoonhoney.scale=(sh,sh,sh); spoonhoney.location=(-.55*(1-sh),0,-.28*(1-sh))
    for o in spoon.children: o.hide_render=p<.36
    spoonhoney.hide_render=p<.598
    for o in BOKEH: o.hide_render=p>.45
    bpy.data.materials['nectar'].node_tree.nodes['Glass BSDF'].inputs['IOR'].default_value=lerp(1.24,1.05,step(p,.29,.335))
    w=step(p,.732,.87)                                     # frames 88 to 104
    sc.view_settings.exposure=.12+.38*w
    for n_,a_,b_,z_ in (('cardjar',.55,.92,0),('cardhot',1.8,.75,.3)):
        [n for n in bpy.data.objects[n_].data.materials[0].node_tree.nodes if n.type=='EMISSION'][0].inputs['Strength'].default_value=lerp(a_,b_,w)
        bpy.data.objects[n_].location.z=jar_level(p)-6.0+z_*w
    gl_=bpy.data.objects['cardglow']; gl_.hide_render=w<=0
    [n for n in gl_.data.materials[0].node_tree.nodes if n.type=='EMISSION'][0].inputs['Strength'].default_value=1.0*w
    for n_,a_ in (('g_rimL',2.2),('g_rimR',2.0)): bpy.data.objects[n_].hide_render=w<=0; [n for n in bpy.data.objects[n_].data.materials[0].node_tree.nodes if n.type=='MATH' and n.operation=='MULTIPLY' and not n.use_clamp][0].inputs[1].default_value=a_*w
    for o in made:
        if o.name.startswith('bubble'): o.scale=(1-step(p,.732,.80),)*3; o.location=Vector(o.data.vertices[0].co)*step(p,.732,.80); o.hide_render=p>.80
    mr=[n for n in honey_jar.node_tree.nodes if n.type=='MAP_RANGE'][0]
    mr.inputs['To Min'].default_value=lerp(1.6,1.75,w); mr.inputs['To Max'].default_value=lerp(.7,.66,w)
    set_camera(p)

def frames():
    f=arg('frames','0')
    if f=='all': return range(N)
    if ':' in f: a,b,s=map(int,f.split(':')); return range(a,b,s)
    return [int(x) for x in f.split(',')]
os.makedirs(OUT,exist_ok=True); sc.render.image_settings.file_format='PNG'
for f in frames():
    fp=os.path.abspath(f'{OUT}/f{f:03d}.png')
    if os.path.exists(fp) and (arg('frames','0')=='all' or '--skip' in argv): continue
    t=time.time(); setup(f/(N-1)); t1=time.time(); sc.render.filepath=fp; bpy.ops.render.render(write_still=True)
    print('FRAME',f,'build %.0fs render %.0fs'%(t1-t,time.time()-t1),flush=True)
