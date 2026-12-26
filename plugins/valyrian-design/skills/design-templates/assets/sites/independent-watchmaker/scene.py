"""Penhallow No. 3: every picture on the page.
All of them, rendered and encoded to images/ (about an hour on 4 CPU cores):
    python scene.py --build            (add --draft for a quick pipeline check)
One picture, to look at:
    python scene.py --shot hero --out out [--scale .5] [--spp 32] [--dial persimmon --hands leaf --strap tan]
Needs bpy 5.3, numpy, pillow, fonttools, brotli. 1 unit = 10 mm."""
import bpy, bmesh, math, sys, os, random
import numpy as np
from mathutils import Vector, Matrix
random.seed(7)
argv = sys.argv[1:]
def arg(n, d): return type(d)(argv[argv.index('--'+n)+1]) if '--'+n in argv else d
SHOT=arg('shot','hero'); OUT=arg('out','out'); SCALE=arg('scale',1.0); SPP=arg('spp',96)
DIAL=arg('dial','persimmon'); HANDS=arg('hands','leaf'); STRAP=arg('strap','tan'); LAYER=arg('layer',0)
BORDER=arg('border','')          # "x0,y0,x1,y1" in 0..1 from top left
HERE=os.path.dirname(os.path.abspath(__file__))
TAU=2*math.pi

bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.render.engine='CYCLES'; c=sc.cycles; c.device='CPU'; c.samples=SPP; c.use_adaptive_sampling=True; c.adaptive_threshold=.015
c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.max_bounces=8; c.glossy_bounces=5; c.transparent_max_bounces=12
c.caustics_reflective=False; c.caustics_refractive=False; c.sample_clamp_indirect=6
sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'

def lin(h):
    v=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in v)

# ---------------- textures (numpy) ----------------
def vnoise(n, cells, seed):
    r=np.random.default_rng(seed).random((cells+1,cells+1)); r[-1]=r[0]; r[:,-1]=r[:,0]
    t=np.linspace(0,cells,n,endpoint=False); i=t.astype(int); f=t-i; f=f*f*(3-2*f)
    a=r[i][:,i]*(1-f)+r[i][:,i+1]*f; b=r[i+1][:,i]*(1-f)+r[i+1][:,i+1]*f
    return a*(1-f[:,None])+b*f[:,None]
def image(name, arr):
    n=arr.shape[0]; im=bpy.data.images.new(name,n,n,float_buffer=True); im.colorspace_settings.name='Non-Color'
    rgba=np.ones((n,n,4),np.float32); rgba[...,:3]=arr[...,None]; im.pixels.foreach_set(rgba.ravel()); im.pack(); return im
N=2048
def tex_perlage(size=4.0, pitch=.17):
    px=size/N; R=pitch*.72/px; step=pitch/px; h=np.zeros((N,N),np.float32)+.5
    row=0; y=0.0
    while y<N+R:
        x=(step/2 if row%2 else 0)
        while x<N+R:
            x0,x1,y0,y1=int(max(0,x-R)),int(min(N,x+R+1)),int(max(0,y-R)),int(min(N,y+R+1))
            if x1>x0 and y1>y0:
                yy,xx=np.mgrid[y0:y1,x0:x1]; d=np.hypot(xx-x,yy-y); m=d<R
                a=np.arctan2(yy-y,xx-x)
                v=.5+.22*np.sin(d*px*TAU/.011+np.sin(a*3+x))+.55*((xx-x)/R*.6+(yy-y)/R*.8)*(d/R)
                h[y0:y1,x0:x1][m]=v[m]
            x+=step
        y+=step*.86; row+=1
    return image('perlage',np.clip(h,0,1))
def tex_stripes(size=4.0, w=.26, ang=35):
    t=np.linspace(-size/2,size/2,N); X,Y=np.meshgrid(t,t); a=math.radians(ang)
    u=X*math.cos(a)+Y*math.sin(a); f=np.mod(u/w,1.0)
    arc=np.sqrt(np.clip(1-(2*f-1)**2,0,1))
    grain=np.sin((u*2.2+np.sqrt(np.clip(.6**2-(np.mod(Y*math.cos(a)-X*math.sin(a),.9)-.45)**2,0,1)))*TAU/.018)
    return image('stripes',(.25+.55*arc+.09*grain).astype(np.float32))
def tex_brush(cells=900):
    r=np.random.default_rng(3); line=r.random(N); line=(line+np.roll(line,1))/2
    return image('brush',np.clip(np.repeat(line[:,None],N,1)*.7+.3*vnoise(N,48,4),0,1).astype(np.float32))
def tex_leather(seed=5, cells=120):
    r=np.random.default_rng(seed); n=1024
    g=(np.arange(cells)+.5)/cells
    pts=np.stack(np.meshgrid(g,g),-1)+(r.random((cells,cells,2))-.5)/cells*.95
    t=(np.arange(n)+.5)/n; X,Y=np.meshgrid(t,t); ci=(X*cells).astype(int); cj=(Y*cells).astype(int)
    d1=np.full((n,n),9.0); d2=d1.copy()
    for di in (-1,0,1):
        for dj in (-1,0,1):
            ii=(ci+di)%cells; jj=(cj+dj)%cells; p=pts[jj,ii]
            dx=np.abs(X-p[...,0]); dx=np.minimum(dx,1-dx); dy=np.abs(Y-p[...,1]); dy=np.minimum(dy,1-dy)
            d=np.hypot(dx,dy); m=d<d1; d2=np.where(m,d1,np.minimum(d2,d)); d1=np.where(m,d,d1)
    e=np.clip((d2-d1)*cells*1.6,0,1)**.6
    return image('leather%d'%seed,(e*.75+.25*vnoise(n,30,seed)).astype(np.float32))

# ---------------- materials ----------------
class M:
    def __init__(s,name,**kw):
        s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.b=s.t.nodes['Principled BSDF']; s.set(**kw)
    def set(s,**kw):
        for k,v in kw.items():
            k=k.replace('_',' '); v=(*v,1) if k in('Base Color','Coat Tint','Sheen Tint') and len(v)==3 else v
            s.b.inputs[k].default_value=v
    def n(s,k,**kw):
        x=s.t.nodes.new(k)
        for a,v in kw.items(): setattr(x,a,v)
        return x
    def l(s,a,b): s.t.links.new(a,b)
    def vec(s,scale,rot=0):
        tc=s.n('ShaderNodeTexCoord'); mp=s.n('ShaderNodeMapping'); s.l(tc.outputs['Object'],mp.inputs[0])
        mp.inputs['Scale'].default_value=scale if isinstance(scale,tuple) else (scale,)*3; mp.inputs['Rotation'].default_value=(0,0,rot); return mp
    def tex(s,im,size,rot=0,uv=False,offset=(.5,.5,0)):
        if uv: tc=s.n('ShaderNodeUVMap'); mp=s.n('ShaderNodeMapping'); s.l(tc.outputs[0],mp.inputs[0]); mp.inputs['Scale'].default_value=(1/size,)*3
        else: mp=s.vec(1/size,rot); mp.inputs['Location'].default_value=offset
        x=s.n('ShaderNodeTexImage',image=im,extension='REPEAT'); s.l(mp.outputs[0],x.inputs[0]); return x.outputs[0]
    def noise(s,scale,detail=4,rough=.6):
        x=s.n('ShaderNodeTexNoise'); mp=s.vec(1.0); s.l(mp.outputs[0],x.inputs['Vector']); x.inputs['Scale'].default_value=scale; x.inputs['Detail'].default_value=detail; x.inputs['Roughness'].default_value=rough; return x.outputs[0]
    def rng(s,f,a,b,lo=0,hi=1):
        x=s.n('ShaderNodeMapRange'); s.l(f,x.inputs[0])
        for i,v in zip((1,2,3,4),(lo,hi,a,b)): x.inputs[i].default_value=v
        return x.outputs[0]
    def bump(s,h,strength,dist):
        x=s.n('ShaderNodeBump'); s.l(h,x.inputs['Height']); x.inputs['Strength'].default_value=strength; x.inputs['Distance'].default_value=dist
        old=s.b.inputs['Normal']
        if old.links: s.l(old.links[0].from_socket,x.inputs['Normal'])
        s.l(x.outputs[0],old)
    def mix(s,f,a,b):
        x=s.n('ShaderNodeMix',data_type='RGBA'); s.l(f,x.inputs[0]); x.inputs[6].default_value=(*a,1); x.inputs[7].default_value=(*b,1); return x.outputs[2]

def metal(name,col,rough,vary=.08,scale=2.5,micro=True):
    m=M(name,Base_Color=col,Metallic=1.0,Roughness=rough)
    m.l(m.rng(m.noise(scale,6,.7),max(.02,rough-vary),rough+vary,.3,.7),m.b.inputs['Roughness'])
    if micro: m.bump(m.noise(160,2),.05,.004)
    return m
STEEL=(.62,.61,.59)
polished=metal('polished',(.72,.71,.69),.07,.04).m
satin=metal('satin',STEEL,.3,.06).m
bm_=metal('brushed',STEEL,.32,.04); bm_.bump(bm_.tex(tex_brush(),2.0),.5,.006); brushed=bm_.m
gilt=metal('gilt',(.78,.53,.22),.22,.08).m
g_=metal('gilt_br',(.72,.50,.23),.3,.05); g_.bump(g_.tex(tex_brush(),1.3),.35,.004); gilt_br=g_.m
blued=metal('blued',(.012,.035,.19),.14,.05,micro=False).m
blackst=metal('blackst',(.05,.05,.055),.25).m
ruby=M('ruby',Base_Color=(.55,.008,.04),Roughness=.04,IOR=1.76,Transmission_Weight=.55,Coat_Weight=.3,Emission_Color=(.5,0,.03,1),Emission_Strength=.06).m
p_=M('plate',Base_Color=(.60,.58,.55),Metallic=1.0,Roughness=.27)
pim=tex_perlage(); h=p_.tex(pim,4.0); p_.bump(h,.6,.018); p_.l(p_.rng(h,.34,.2),p_.b.inputs['Roughness']); plate_m=p_.m
s_=M('bridge',Base_Color=(.66,.645,.62),Metallic=1.0,Roughness=.25)
sim=tex_stripes(); h=s_.tex(sim,4.0); s_.bump(h,.9,.06); s_.l(s_.rng(h,.40,.16),s_.b.inputs['Roughness']); s_.l(s_.mix(s_.rng(h,0,1,.25,.85),(.36,.35,.33),(.74,.72,.68)),s_.b.inputs['Base Color']); bridge_m=s_.m
ink=M('ink',Base_Color=lin('f4ead8'),Roughness=.5).m
inkd=M('inkd',Base_Color=lin('1c2730'),Roughness=.4).m

DIALS={'persimmon':lin('e2531f'),'glasswort':lin('4f7a68'),'ultramarine':lin('24409a')}
def dial_mat(col,cx=0,cy=0,rings=False):
    m=M('dial',Base_Color=col,Roughness=.45,Metallic=.08,Coat_Weight=.2,Coat_Roughness=.12)
    n=m.noise(55,3,.65); m.bump(n,.45,.012)
    m.l(m.mix(m.rng(n,0,1,.35,.65),tuple(v*.82 for v in col),tuple(min(1,v*1.16) for v in col)),m.b.inputs['Base Color'])
    if rings:
        x=m.n('ShaderNodeTexWave',wave_type='RINGS',rings_direction='Z'); mp=m.vec(1.0); mp.inputs['Location'].default_value=(-cx,-cy,0)
        m.l(mp.outputs[0],x.inputs['Vector']); x.inputs['Scale'].default_value=9.0; m.bump(x.outputs[1],.8,.01)
    return m.m

STRAPS={'tan':(lin('9c5a2c'),lin('e9d7b4'),.42,0),'ink':(lin('1d2a44'),lin('d9d3c4'),.4,0),'chalk':(lin('b8ab97'),lin('6b4a33'),.85,1)}
_le=None
def leather_mat(col,rough,suede):
    global _le
    _le=_le or tex_leather()
    m=M('leather',Base_Color=col,Roughness=rough)
    h=m.tex(_le,3.6,uv=True)
    if suede:
        n=m.noise(70,5,.75); m.bump(n,1,.02); m.set(Sheen_Weight=.5,Sheen_Tint=tuple(min(1,v*1.6) for v in col)); base=n
        m.l(m.mix(m.rng(n,0,1,.35,.65),tuple(v*.72 for v in col),tuple(min(1,v*1.15) for v in col)),m.b.inputs['Base Color'])
    else:
        m.bump(h,.85,.022); m.bump(m.noise(40,4),.3,.01)
        m.l(m.mix(m.rng(h,0,1,.25,.85),tuple(v*.5 for v in col),tuple(min(1,v*1.12) for v in col)),m.b.inputs['Base Color'])
        m.l(m.rng(h,.62,rough-.08,.2,.9),m.b.inputs['Roughness'])
    return m.m

# ---------------- mesh helpers ----------------
def link(o,parent=None):
    sc.collection.objects.link(o)
    if parent: o.parent=parent
    return o
def empty(name,loc=(0,0,0),parent=None):
    o=link(bpy.data.objects.new(name,None),parent); o.location=loc; return o
def mesh(name,bm,mat,parent=None,angle=30,smooth=True):
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(mat)
    if smooth:
        for p in me.polygons: p.use_smooth=True
        me.set_sharp_from_angle(angle=math.radians(angle))
    return link(bpy.data.objects.new(name,me),parent)
def bevel(o,w,seg=3,edge_mat=None):
    md=o.modifiers.new('bv','BEVEL'); md.width=w; md.segments=seg; md.limit_method='ANGLE'; md.angle_limit=math.radians(40); md.harden_normals=False; md.use_clamp_overlap=True
    if edge_mat: o.data.materials.append(edge_mat); md.material=1
    return o
def prism(name,loops,z0,z1,mat,parent=None,bv=0,edge=None,seg=3,loc=(0,0,0)):
    """Extrude one outline (and optional holes) from z0 to z1."""
    bm=bmesh.new(); edges=[]
    for lp in loops:
        vs=[bm.verts.new((x,y,z0)) for x,y in lp]
        edges+=[bm.edges.new((vs[i],vs[(i+1)%len(vs)])) for i in range(len(vs))]
    res=bmesh.ops.triangle_fill(bm,use_beauty=True,use_dissolve=False,edges=edges)
    faces=[f for f in res['geom'] if isinstance(f,bmesh.types.BMFace)]
    ext=bmesh.ops.extrude_face_region(bm,geom=faces)
    bmesh.ops.translate(bm,verts=[v for v in ext['geom'] if isinstance(v,bmesh.types.BMVert)],vec=(0,0,z1-z0))
    o=mesh(name,bm,mat,parent,35); o.location=loc
    if bv: bevel(o,bv,seg,edge)
    return o
def lathe(name,prof,mat,parent=None,seg=128,loc=(0,0,0),angle=35,closed=False):
    """prof: list of (radius,z)."""
    bm=bmesh.new(); rings=[[bm.verts.new((r*math.cos(TAU*j/seg),r*math.sin(TAU*j/seg),z)) for j in range(seg)] for r,z in prof]
    pairs=list(zip(rings,rings[1:]))+([(rings[-1],rings[0])] if closed else [])
    for a,b in pairs:
        for i in range(seg): bm.faces.new((a[i],a[(i+1)%seg],b[(i+1)%seg],b[i]))
    if not closed:
        for r in (rings[0],rings[-1]):
            if (r[0].co.xy.length>1e-4): bm.faces.new(r)
    bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-5)
    o=mesh(name,bm,mat,parent,angle); o.location=loc; return o
def circ(r,n=64,cx=0,cy=0): return [(cx+r*math.cos(TAU*i/n),cy+r*math.sin(TAU*i/n)) for i in range(n)]
def box(name,sx,sy,z0,z1,mat,parent=None,loc=(0,0,0),rot=0,bv=0):
    o=prism(name,[[(-sx/2,-sy/2),(sx/2,-sy/2),(sx/2,sy/2),(-sx/2,sy/2)]],z0,z1,mat,parent,bv,loc=loc); o.rotation_euler.z=rot; return o
def catmull(pts,n=14):
    out=[]; L=len(pts)
    for i in range(L):
        p0,p1,p2,p3=[Vector(pts[(i+k-1)%L]) for k in range(4)]
        for j in range(n):
            t=j/n; out.append(tuple(.5*((2*p1)+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t*t+(-p0+3*p1-3*p2+p3)*t**3)))
    return out
def curve(name,pts,r,mat,parent=None,cyclic=False,taper=None):
    cu=bpy.data.curves.new(name,'CURVE'); cu.dimensions='3D'; cu.bevel_depth=r; cu.bevel_resolution=3; cu.use_fill_caps=True
    sp=cu.splines.new('POLY'); sp.points.add(len(pts)-1)
    for i,p in enumerate(pts):
        sp.points[i].co=(*p,1)
        if taper: sp.points[i].radius=taper(i/(len(pts)-1))
    sp.use_cyclic_u=cyclic; cu.materials.append(mat); return link(bpy.data.objects.new(name,cu),parent)

# ---------------- small parts ----------------
def screw(x,y,z,r,parent,mat=blued,a=None):
    a=random.uniform(0,math.pi) if a is None else a
    e=empty('screw',(x,y,z),parent)
    lathe('seat',[(r*1.34,0),(r*1.34,.012),(r*1.12,.014),(r*1.08,.002)],polished,e,48)
    gap=r*.13
    for s in (1,-1):
        th=math.asin(gap/r)
        half=[(r*math.cos(t),s*r*math.sin(t)) for t in np.linspace(th,math.pi-th,28)]
        o=prism('head',[half],0,.045,mat,e,.012); o.rotation_euler.z=a
    box('slot',r*1.96,gap*2.4,0,.02,blackst,e,rot=a)
    return e
def jewel(x,y,z,r,parent,chaton=True):
    e=empty('jewel',(x,y,z),parent)
    if chaton: lathe('chaton',[(r*1.95,-.01),(r*1.95,.014),(r*1.72,.03),(r*1.42,.022),(r*1.05,.004),(r*1.05,-.01)],gilt,e,64,closed=True)
    lathe('stone',[(.3*r,.004),(.42*r,.022),(.62*r,.033),(.88*r,.028),(r,.012),(r,-.01),(.3*r,-.01)],ruby,e,64,closed=True)
    lathe('pivot',[(.27*r,-.01),(.27*r,.015),(.14*r,.024),(0,.025)],polished,e,32)
    return e

def gear_outline(n,m,phase=0):
    pts=[]; rp=m*n/2
    for i in range(n):
        for f,dr in ((-.30,-1.2),(-.23,-.2),(-.17,.55),(-.07,.95),(.07,.95),(.17,.55),(.23,-.2),(.30,-1.2),(.5,-1.25)):
            a=phase+(i+f)*TAU/n; pts.append(((rp+dr*m)*math.cos(a),(rp+dr*m)*math.sin(a)))
    return pts
def wheel(name,x,y,z,n,m,parent,spokes=4,th=.038,mat=gilt_br,phase=0,pin=None):
    e=empty(name,(x,y,z),parent); rp=m*n/2; ri=rp-3.2*m; hub=max(.07,rp*.2)
    holes=[]
    if spokes:
        for k in range(spokes):
            a0=TAU*k/spokes+.0; a1=TAU*(k+1)/spokes
            def arc(r,w,rev):
                d=w/r; ts=np.linspace(a0+d,a1-d,22); return [(r*math.cos(t),r*math.sin(t)) for t in (ts[::-1] if rev else ts)]
            holes.append(arc(hub+.02,.028,False)+arc(ri,.028,True))
    prism(name+'w',[gear_outline(n,m,phase)]+holes,0,th,mat,e,.006,polished,2)
    lathe(name+'h',[(hub,th),(hub*.85,th+.018),(.04,th+.02),(.032,th+.06),(0,th+.062)],polished,e,48)
    return e
def pinion(x,y,z,n,m,parent,h=.06,phase=0):
    prism('pinion',[gear_outline(n,m,phase)],z,z+h,polished,parent,.003,None,1,(x,y,0))
    lathe('arbor',[(.022,-.02),(.022,.34),(.01,.36),(0,.36)],polished,parent,24,(x,y,0))
def mesh_phase(n1,pos1,pos2,n2,phase1):
    """phase for wheel 2 so its gap meets wheel 1's tooth on the line of centres"""
    a=math.atan2(pos2[1]-pos1[1],pos2[0]-pos1[0])
    f1=((a-phase1)*n1/TAU)%1
    return a+math.pi-(.5-f1)*TAU/n2

# ---------------- the movement (seen from the back) ----------------
P={'barrel':(-.287,.789),'centre':(0,0),'third':(.603,.106),'fourth':(.511,-.413),'escape':(.07,-.573),'fork':(-.20,-.60),'balance':(-.66,-.60)}
def movement(layer=0,parent=None):
    """layer 0: everything. 1: bridges off. 2: train off too."""
    e=empty('mv',parent=parent)
    lathe('mainplate',[(0,-.14),(1.7,-.14),(1.72,-.12),(1.72,-.012),(1.708,0),(0,0)],plate_m,e,160)
    for i in range(3): a=2.2+i*2.0; screw(1.56*math.cos(a),1.56*math.sin(a),.002,.062,e,polished)
    B,C,T,F,E=(P[k] for k in ('barrel','centre','third','fourth','escape'))
    if layer<2:
        mb=2*.84/(72+12)          # barrel drives the centre pinion
        ph=0.0
        wheel('barrel',*B,.075,72,mb,e,0,.05,gilt_br,ph)
        lathe('drum',[(.62,.125),(.615,.165),(.56,.175),(.16,.175),(.15,.19),(0,.19)],gilt_br,e,128,(B[0],B[1],0))
        pinion(*C,.07,12,mb,e,.065,mesh_phase(72,B,C,12,ph))
        mc=2*.612/(64+8)
        wheel('centre',*C,.165,64,mc,e,4,.036,gilt_br,0)
        pinion(*T,.155,8,mc,e,.055,mesh_phase(64,C,T,8,0))
        mt=2*.527/(60+8)
        wheel('third',*T,.022,60,mt,e,4,.034,gilt_br,0)
        pinion(*F,.012,8,mt,e,.055,mesh_phase(60,T,F,8,0))
        mf=2*.469/(60+7)
        wheel('fourth',*F,.205,60,mf,e,4,.034,gilt_br,0)
        pinion(*E,.195,7,mf,e,.055,mesh_phase(60,F,E,7,0))
    # escape wheel: 15 club teeth
    pts=[]
    for i in range(15):
        for f,r in ((0,.17),(.10,.175),(.30,.262),(.52,.268),(.50,.232),(.40,.175),(.7,.17)):
            a=(i+f)*TAU/15; pts.append((r*math.cos(a),r*math.sin(a)))
    hs=[[(r*math.cos(t),r*math.sin(t)) for r,t in [(.14,TAU*k/5+d) for d in np.linspace(.15,1.1,10)]+[(.065,TAU*k/5+d) for d in np.linspace(1.0,.25,6)]] for k in range(5)]
    prism('escape',[pts]+hs,.10,.13,polished,e,.004,None,1,(E[0],E[1],0))
    lathe('escaxle',[(.05,.13),(.045,.15),(.018,.155),(.018,.34),(0,.345)],polished,e,32,(E[0],E[1],0))
    # pallet fork
    fx,fy=P['fork']; bx,by=P['balance']
    fork=[(.00,.035),(.09,.11),(.15,.17),(.19,.14),(.13,.085),(.085,0),(.13,-.085),(.19,-.14),(.15,-.17),(.09,-.11),(.00,-.035),(-.24,-.022),(-.31,-.06),(-.35,-.045),(-.30,-.012),(-.30,.012),(-.35,.045),(-.31,.06),(-.24,.022)]
    prism('fork',[fork],.105,.135,brushed,e,.008,polished,2,(fx,fy,0))
    for s in (1,-1): box('pallet',.055,.03,.1,.138,ruby,e,(fx+.172,fy+s*.150,0),s*.7,.004)
    jewel(fx,fy,.14,.032,e,False)
    # balance wheel, hairspring
    R=.53; bal=empty('balance',(bx,by,0),e)
    lathe('rim',[(R-.058,.185),(R,.185),(R,.228),(R-.058,.228)],gilt,bal,160,closed=True); bevel(bal.children[-1],.008,2)
    for a in (.45,.45+math.pi):
        box('arm',R-.05,.048,.188,.222,gilt,bal,(math.cos(a)*(R-.05)/2,math.sin(a)*(R-.05)/2,0),a,.008)
    for i in range(14):
        a=.45+TAU*(i+.5)/14; o=lathe('weight',[(0,-.012),(.028,-.012),(.031,.006),(.031,.026),(.02,.032),(0,.032)],polished if i%7 else gilt,bal,32)
        o.location=((R+.002)*math.cos(a),(R+.002)*math.sin(a),.206); o.rotation_euler=(0,math.pi/2,a)
    turns=11; pts=[]
    for i in range(turns*90+1):
        t=i/(turns*90); a=t*turns*TAU; r=.075+.245*t; pts.append((r*math.cos(a),r*math.sin(a),.262))
    curve('hairspring',pts,.0052,blued,bal)
    lathe('collet',[(.075,.22),(.072,.27),(.03,.272),(.028,.36),(0,.362)],gilt,bal,48)
    box('stud',.05,.07,.245,.33,polished,bal,(pts[-1][0],pts[-1][1],0),0,.008)
    # balance cock (kept on every layer but drawn as a narrow arm)
    cock=catmull([(bx-.10,by+.11),(bx+.10,by+.09),(bx+.13,by-.09),(bx-.02,by-.17),(-.86,-.99),(-.86,-1.27),(-1.10,-1.28),(-1.27,-1.06),(-1.08,-.93),(-.88,-.78)],10)
    if layer<1:
        prism('cock',[cock],.335,.45,bridge_m,e,.03,polished,4)
        for p in ((-1.08,-1.10),(-.93,-1.17)): screw(*p,.452,.062,e)
        jewel(bx,by,.455,.052,e)
        for p in ((bx-.02,by-.125),(bx+.075,by+.05)): screw(*p,.452,.027,e,polished)
    else:
        jewel(bx,by,.37,.04,e)
    lathe('lowerjewel',[(0,0),(.1,0),(.1,.02),(.06,.03),(0,.03)],gilt,e,48,(bx,by,0))
    if layer>=1:
        for p in (B,C,T,F,E):
            if layer==2: jewel(*p,.004,.055,e)
        for p in ((-1.08,-1.10),(1.25,.35),(.55,1.3),(-1.3,.3),(.85,-1.05),(-.95,1.05)):
            lathe('hole',[(.085,0),(.085,.02),(.06,.024),(.045,.006),(0,.006)],polished,e,40,(p[0],p[1],0))
    if layer==0:
        # barrel bridge
        bb=catmull([(-1.66,.18),(-1.45,.90),(-.98,1.38),(-.29,1.66),(.45,1.58),(.86,1.34),(.66,1.02),(.20,.82),(-.02,.45),(-.30,.33),(-.62,.30),(-1.02,.02),(-1.40,-.06)],10)
        prism('bbridge',[bb],.285,.40,bridge_m,e,.05,polished,4)
        # train bridge
        tb=catmull([(1.06,1.14),(1.44,.82),(1.67,.20),(1.62,-.52),(1.30,-1.05),(.80,-1.48),(.22,-1.66),(-.30,-1.62),(-.40,-1.28),(-.10,-1.03),(-.12,-.80),(.02,-.40),(-.20,-.12),(-.16,.16),(.18,.24),(.50,.45),(.72,.82)],10)
        prism('tbridge',[tb],.285,.40,bridge_m,e,.05,polished,4)
        for p in (C,T,F,E): jewel(*p,.402,.052,e)
        for p in ((1.25,.70),(.55,-1.38),(1.33,-.75),(-.16,-1.42)): screw(*p,.402,.078,e)
        # ratchet and crown wheel on the barrel bridge
        for (x,y,n,r) in ((B[0],B[1],46,.46),(.415,1.16,30,.27)):
            m=2*r/n; ph=0 if n==46 else mesh_phase(46,B,(x,y),30,0)
            w=empty('ratchet',(x,y,.402),e)
            prism('rw',[gear_outline(n,m,ph)],0,.05,brushed,w,.008,polished,2)
            lathe('cap',[(r*.62,.05),(r*.6,.062),(r*.28,.064),(r*.27,.052)],polished,w,96,closed=True)
            screw(0,0,.05,r*.2,w,blued)
        for p in ((-1.30,.55),(-.82,1.30),(-1.28,.12),(.15,1.45)): screw(*p,.402,.078,e)
    return e

# ---------------- hands ----------------
def hand_outline(style,L,w,tail):
    """one hand pointing +y, as list of loops"""
    if style=='leaf':
        a=[(w*(math.sin(math.pi*t)**1.1)*.82+.014*(1-t)+.004,t*L) for t in np.linspace(0,1,40)]
        out=[(.018,-tail),]+a+[(-x,y) for x,y in a[::-1]]+[(-.018,-tail)]
        return [out]
    if style=='moon':
        cy=L*.74; ro=w*1.55; ri=ro*.62
        right=[(.022,-tail),(.020,0),(.016,cy-ro*.97)]
        ring=[(ro*math.sin(t),cy-ro*math.cos(t)) for t in np.linspace(.22,math.pi-.14,24)]
        tip=[(.020,cy+ro*.93),(.002,L)]
        side=right+ring+tip
        out=side+[(-x,y) for x,y in side[::-1]]
        return [out,circ(ri,32,0,cy+ri*.14)]
    out=[(w*.62,-tail),(w*.55,0),(w*.45,L-.05),(w*.2,L),(-w*.2,L),(-w*.45,L-.05),(-w*.55,0),(-w*.62,-tail)]
    return [out]
def hands(style,parent,z,hm=(10,9),c=(0,0),flat=False):
    e=empty('hands',(c[0],c[1],z),parent)
    ivory=M('ivory',Base_Color=lin('f3ead6'),Roughness=.22,Coat_Weight=.6).m
    mat={'leaf':ivory,'moon':polished,'baton':blackst}[style]
    for i,(L,w,a,zz) in enumerate(((.98,.11 if style!='moon' else .09,hm[0]*30+9*.5,0),(1.46,.08 if style!='moon' else .072,hm[1]*6,.075))):
        o=prism('hand%d'%i,hand_outline(style,L,w,.20),zz,zz+.028,mat,e,.012 if style=='baton' else .009,None,3)
        o.rotation_euler.z=-math.radians(a)
        if style=='baton':
            box('lume',w*.34,L*.56,zz+.029,zz+.033,ink,o,(0,L*.62,0))
    lathe('cap',[(.085,0),(.085,.11),(.066,.135),(.03,.145),(0,.147)],mat,e,48)
    lathe('pin',[(.022,.14),(.022,.162),(0,.17)],polished,e,24)
    return e

# ---------------- dial ----------------
_font=None
def font():
    global _font
    if _font: return _font
    try:
        from fontTools.ttLib import TTFont
        import tempfile
        p=os.path.join(HERE,'fonts','youngserif.woff2'); f=TTFont(p); f.flavor=None
        q=os.path.join(tempfile.gettempdir(),'penhallow-ys.ttf'); f.save(q); _font=bpy.data.fonts.load(q)
    except Exception as ex: print('font',ex); _font=None
    return _font
def text(s,size,x,y,z,mat,parent,spacing=1.0):
    cu=bpy.data.curves.new('t','FONT'); cu.body=s; cu.size=size; cu.align_x='CENTER'; cu.align_y='CENTER'; cu.space_character=spacing; cu.extrude=.002; cu.offset=0
    if font(): cu.font=font()
    cu.materials.append(mat); o=link(bpy.data.objects.new('t',cu),parent); o.location=(x,y,z); return o
def dial(colname,parent,z):
    e=empty('dial',(0,0,z),parent); col=DIALS[colname]; R=1.66
    face=dial_mat(col)
    if SHOT=='hero': face.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value=.12; face.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value=0
    sub=dial_mat(tuple(v*.9 for v in col),0,-.74,True)
    prism('dialface',[circ(R,200),circ(.47,96,0,-.74)],-.05,0,face,e,.006,None,2)
    lathe('subfloor',[(0,-.06),(.47,-.06),(.47,-.035),(0,-.035)],sub,e,128,(0,-.74,0))
    lathe('subring',[(.462,-.034),(.488,.004),(.47,.012),(.446,-.03)],polished,e,128,(0,-.74,0),closed=True)
    for i in range(60):
        a=TAU*i/60; r=1.55; big=i%5==0
        box('min',.018 if big else .010,.13 if big else .075,0,.004,ink,e,(r*math.sin(a),r*math.cos(a),0),-a)
    lathe('track',[(1.47,0),(1.47,.003),(1.462,.003),(1.462,0)],ink,e,200,closed=True)
    for h in range(12):
        a=TAU*h/12
        if h==6: continue
        if h==0:
            for dx in (-.07,.07): box('idx',.085,.30,0,.075,polished,e,(dx,1.25,0),0,.03)
        else:
            L=.27 if h%3==0 else .21; r=1.38-L/2
            box('idx',.082,L,0,.072,polished,e,(r*math.sin(a),r*math.cos(a),0),-a,.03)
    for i in range(12):
        a=TAU*i/12; r=.38
        box('s',.011,.07 if i%3==0 else .045,-.034,-.032,ink,e,(r*math.sin(a),-.74+r*math.cos(a),0),-a)
    sh=hand_outline('leaf',.36,.028,.11)
    o=prism('sec',sh,-.012,.006,polished,e,.005); o.location=(0,-.74,0); o.rotation_euler.z=-math.radians(228)
    lathe('seccap',[(.042,-.035),(.042,.015),(.02,.028),(0,.03)],polished,e,32,(0,-.74,0))
    text('PENHALLOW',.165,0,.62,.002,ink,e,1.12)
    text('harbour workshop',.092,0,.43,.002,ink,e,1.05)
    return e

# ---------------- case, crystal, strap ----------------
def case_body(parent,back=False):
    e=empty('case',parent=parent)
    lathe('mid',[(1.73,.02),(1.86,.02),(1.99,.12),(2.04,.30),(2.015,.50),(1.95,.565),(1.73,.57)],brushed,e,192,closed=True)
    lathe('bezel',[(1.945,.56),(1.95,.62),(1.90,.71),(1.82,.755),(1.74,.76),(1.70,.72),(1.69,.55),(1.75,.555)],polished,e,192,closed=True)
    lathe('backring',[(1.73,-.04),(1.93,-.03),(1.93,.05),(1.73,.05)],satin,e,192,closed=True); bevel(e.children[-1],.02,3)
    for sx in (-1,1):
        for sy in (-1,1):
            # lug: a tapered, curving horn
            bm=bmesh.new(); rings=[]
            for i in range(20):
                t=i/19; y=1.38+1.12*t; x=1.21+.02*t; zt=.55-.36*t*t; th=.34-.16*t; w=.30-.08*t
                if t>.9: k=(t-.9)/.1; th*=1-.45*k*k; w*=1-.25*k*k
                ring=[]
                for j in range(20):
                    q=TAU*j/20; cx,cz=math.cos(q),math.sin(q)
                    ring.append(bm.verts.new((sx*(x+math.copysign(abs(cx)**.35,cx)*w/2),sy*y,zt-th/2+math.copysign(abs(cz)**.45,cz)*th/2)))
                rings.append(ring)
            for a,b in zip(rings,rings[1:]):
                for j in range(20): bm.faces.new((a[j],a[(j+1)%20],b[(j+1)%20],b[j]))
            bm.faces.new(rings[-1]); bm.faces.new(rings[0])
            mesh('lug',bm,satin if back else polished,e,50)
    # crown
    cr=empty('crown',(2.02,0,.28),e); cr.rotation_euler.y=math.pi/2
    lathe('stem',[(.13,0),(.13,.1),(0,.1)],satin,cr,48)
    out=[]
    for i in range(240):
        a=TAU*i/240; r=.33+.016*max(-.4,math.sin(a*40)*1.4 if abs(math.sin(a*40))<.7 else math.copysign(1,math.sin(a*40))); out.append((r*math.cos(a),r*math.sin(a)))
    prism('knurl',[out],.08,.36,polished,cr,.02,None,2)
    lathe('crowncap',[(.27,.355),(.25,.40),(.16,.425),(0,.432)],brushed,cr,64)
    return e
def crystal(parent,z=.70,back=False):
    m=bpy.data.materials.new('sapphire'); m.use_nodes=True; t=m.node_tree; t.nodes.clear()
    out=t.nodes.new('ShaderNodeOutputMaterial'); mx=t.nodes.new('ShaderNodeMixShader'); tr=t.nodes.new('ShaderNodeBsdfTransparent'); gl=t.nodes.new('ShaderNodeBsdfGlossy'); lw=t.nodes.new('ShaderNodeFresnel'); mu=t.nodes.new('ShaderNodeMath')
    lw.inputs['IOR'].default_value=1.45; mu.operation='MULTIPLY'; mu.inputs[1].default_value=.07 if SHOT.startswith("hero") else .22; gl.inputs['Roughness'].default_value=.015
    t.links.new(lw.outputs[0],mu.inputs[0]); t.links.new(mu.outputs[0],mx.inputs[0]); t.links.new(tr.outputs[0],mx.inputs[1]); t.links.new(gl.outputs[0],mx.inputs[2]); t.links.new(mx.outputs[0],out.inputs[0])
    o=lathe('crystal',[(1.70,z),(1.66,z+.07),(1.52,z+.14),(1.10,z+.19),(.6,z+.215),(0,z+.225)],m,parent,192,angle=60)
    o.visible_shadow=False; return o

def strap(colname,parent,s,path,width=(2.18,1.82),tail=True,holes=False):
    """path: list of (y,z) from the lugs outwards; s=+1 upwards, -1 downwards"""
    col,thread,rough,suede=STRAPS[colname]
    lm=leather_mat(col,rough,suede); tm=M('thread',Base_Color=thread,Roughness=.75).m
    edge=M('edgepaint',Base_Color=tuple(v*.45 for v in col),Roughness=.3).m
    pts=[Vector((0,y,z)) for y,z in path]
    fine=[]
    for i in range(len(pts)-1):
        p0=pts[max(0,i-1)]; p1=pts[i]; p2=pts[i+1]; p3=pts[min(len(pts)-1,i+2)]
        for j in range(24):
            t=j/24; fine.append(.5*((2*p1)+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t*t+(-p0+3*p1-3*p2+p3)*t**3))
    fine.append(pts[-1])
    acc=[0]
    for a,b in zip(fine,fine[1:]): acc.append(acc[-1]+(b-a).length)
    L=acc[-1]; TH=.26
    def frame(d):
        i=max(0,min(len(fine)-2,next((k for k in range(len(acc)) if acc[k]>d),len(acc))-1))
        a,b=fine[i],fine[i+1]; u=(d-acc[i])/max(1e-6,acc[i+1]-acc[i]); p=a.lerp(b,u); tg=(b-a).normalized(); nr=Vector((0,-tg.z,tg.y))
        if nr.z<0: nr=-nr
        return p,tg,nr
    def widthat(d):
        w=width[0]+(width[1]-width[0])*min(1,d/L)
        if tail and d>L-.9: k=(d-(L-.9))/.9; w*=max(.05,1-k**2.6)**.5
        return w
    def top(u):
        """height of the top face, u=-1..1 across"""
        return TH*(.42+.42*max(0,1-abs(u)**2.2)) - (.02 if .62<abs(u)<.9 else 0)*math.sin(math.pi*(abs(u)-.62)/.28)
    U=[-1,-.985,-.95,-.9,-.84,-.78,-.73,-.68,-.62,-.5,-.3,0,.3,.5,.62,.68,.73,.78,.84,.9,.95,.985,1]
    bm=bmesh.new(); uv=bm.loops.layers.uv.new(); rings=[]; NS=260
    for i in range(NS+1):
        d=L*i/NS; p,tg,nr=frame(d); w=widthat(d)/2
        ring=[]
        for u in U: ring.append(((u*w,u*w,d),p+nr*top(u)+Vector((u*w,0,0))))
        for u in (.985,.9,.5,0,-.5,-.9,-.985): ring.append(((u*w,u*w,d),p-nr*(TH*.16 if abs(u)>.95 else TH*.22)+Vector((u*w,0,0))))
        rings.append([(bm.verts.new((v.x,s*v.y,v.z)),(q[1],q[2])) for q,v in ring])
    n=len(rings[0])
    for a,b in zip(rings,rings[1:]):
        for j in range(n):
            q=(a[j],a[(j+1)%n],b[(j+1)%n],b[j]); f=bm.faces.new([v for v,_ in q])
            for lp,(_,t) in zip(f.loops,q): lp[uv].uv=t
            if j in (0,len(U)-2,len(U)-1,n-1): f.material_index=1
    f=bm.faces.new([v for v,_ in rings[-1]]); f.material_index=1
    bm.faces.new([v for v,_ in rings[0]])
    o=mesh('strap',bm,lm,parent,50); o.data.materials.append(edge)
    # saddle stitching
    step=.235
    for side in (-.80,.80):
        d=.45
        while d<L-.35:
            pp=[]
            for k in range(7):
                t=k/6; dd=d+t*step*.82; p,tg,nr=frame(min(L,dd)); w=widthat(dd)/2; u=side+(t-.5)*.035
                lift=top(u)-.014+.030*math.sin(math.pi*t)**.6
                v=p+nr*lift+Vector((u*w,0,0)); pp.append((v.x,s*v.y,v.z))
            curve('stitch',pp,.021,tm,parent,taper=lambda t:.55+.45*math.sin(math.pi*min(.93,max(.07,t)))**.5)
            d+=step
    if holes:
        for i in range(6):
            p,tg,nr=frame(1.7+i*.45); v=p+nr*(top(0)-.02)
            lathe('punch',[(0,.024),(.062,.024),(.066,.018),(.066,0),(0,0)],M('hole',Base_Color=(.004,.002,.001),Roughness=.9).m,parent,32,(0,s*v.y,v.z))
    return frame,widthat,top

def buckle_keeper(parent,frame,widthat,top,d,s,colname):
    col,thread,rough,suede=STRAPS[colname]; lm=leather_mat(col,rough,suede)
    p,tg,nr=frame(d); w=widthat(d)/2+.04
    loop=[]
    for i in range(48):
        q=TAU*i/48; cx,cz=math.cos(q),math.sin(q)
        loop.append((w*math.copysign(abs(cx)**.25,cx),s*p.y,p.z+.07+.24*math.copysign(abs(cz)**.6,cz)))
    cu=curve('keeper',loop,.05,lm,parent,True)
    cu.data.bevel_depth=.05

# ---------------- whole watch ----------------
def watch(parent=None,dialc='persimmon',hs='leaf',strapc='tan',glass=True,paths=None,holes=True):
    e=empty('watch',parent=parent)
    case_body(e); dial(dialc,e,.56); hands(hs,e,.60,(10,12) if SHOT in ('hero','herop','dial') else (10,9))
    if glass: crystal(e,.735)
    paths=paths or ([(1.82,.26),(2.6,.20),(3.4,-.02),(4.4,-.06),(5.8,-.06),(7.2,-.06)],)*2
    f=strap(strapc,e,1,paths[0],(2.16,1.84),True,False)
    strap(strapc,e,-1,paths[1],(2.16,1.80),True,holes)
    for s in (1,-1): curve('bar',[(-1.2,s*2.22,.22),(1.2,s*2.22,.22)],.09,polished,e)
    return e

# ---------------- set ----------------
def surface(col,z=-.14,kind='paper',size=60):
    m=M('ground',Base_Color=col,Roughness=.78)
    n1=m.noise(9,6,.7); n2=m.noise(46,3,.6); n3=m.noise(.35,3,.5)
    m.bump(n2,.5,.035); m.bump(n1,.45,.09)
    m.l(m.mix(m.rng(n3,0,1,.3,.7),tuple(v*.90 for v in col),tuple(min(1,v*1.07) for v in col)),m.b.inputs['Base Color'])
    return prism('ground',[[(-size,-size),(size,-size),(size,size),(-size,size)]],z-.2,z,m.m)
def area(loc,target,sx,sy,power,colr,vis=False):
    l=bpy.data.lights.new('a','AREA'); l.shape='RECTANGLE'; l.size=sx; l.size_y=sy; l.energy=power; l.color=colr
    o=link(bpy.data.objects.new('a',l)); o.location=loc; o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=False; return o
def sun(az,el,strength,angle,colr):
    l=bpy.data.lights.new('s','SUN'); l.energy=strength; l.angle=math.radians(angle); l.color=colr
    o=link(bpy.data.objects.new('s',l))
    a,e_=math.radians(az),math.radians(el); d=Vector((math.cos(e_)*math.cos(a),math.cos(e_)*math.sin(a),math.sin(e_)))
    o.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler(); return o
def world(strength=.55):
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; t=w.node_tree; t.nodes.clear()
    out=t.nodes.new('ShaderNodeOutputWorld'); bg=t.nodes.new('ShaderNodeBackground'); tc=t.nodes.new('ShaderNodeTexCoord'); sep=t.nodes.new('ShaderNodeSeparateXYZ'); rp=t.nodes.new('ShaderNodeValToRGB')
    t.links.new(tc.outputs['Generated'],sep.inputs[0]); mr=t.nodes.new('ShaderNodeMapRange'); t.links.new(sep.outputs['Z'],mr.inputs[0]); mr.inputs[1].default_value=-1
    t.links.new(mr.outputs[0],rp.inputs[0]); els=rp.color_ramp.elements
    for _ in range(3): els.new(.5)
    for el,(p,col) in zip(els,((0,(.16,.11,.08)),(.5,(.42,.34,.27)),(.58,(.12,.12,.13)),(.74,(.75,.80,.88)),(1,(.30,.38,.52)))):
        el.position=p; el.color=(*col,1)
    t.links.new(rp.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=strength; t.links.new(bg.outputs[0],out.inputs[0])
def blinds(az,el,dist=14,slats=((-4.2,.5),(3.4,.9)),across=60):
    """out-of-frame window bars that lay soft bands of shade across the set"""
    a,e_=math.radians(az),math.radians(el); d=Vector((math.cos(e_)*math.cos(a),math.cos(e_)*math.sin(a),math.sin(e_)))
    side=d.cross(Vector((0,0,1))).normalized(); up=side.cross(d).normalized()
    for off,w in slats:
        bm=bmesh.new(); c0=d*dist+up*off
        q=[c0+side*sx*9+up*sy*w for sx,sy in ((-1,-1),(1,-1),(1,1),(-1,1))]
        bm.faces.new([bm.verts.new(v) for v in q]); o=mesh('blind',bm,inkd,smooth=False); o.visible_camera=False; o.visible_glossy=False; o.visible_diffuse=False
def camera(loc,target,lens,fstop=0,focus=None,roll=0,w=1600,h=1000,shift=(0,0)):
    cam=bpy.data.cameras.new('c'); o=link(bpy.data.objects.new('c',cam)); sc.camera=o; cam.lens=lens; cam.sensor_width=36; cam.sensor_fit='AUTO'
    o.location=loc; q=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y'); o.rotation_mode='QUATERNION'; o.rotation_quaternion=q @ Matrix.Rotation(math.radians(roll),3,'Z').to_quaternion()
    cam.shift_x,cam.shift_y=shift
    if fstop:
        cam.dof.use_dof=True; cam.dof.focus_distance=(Vector(focus or target)-Vector(loc)).length
        cam.dof.aperture_fstop=fstop/10.0     # scene is in cm-sized units: open up to match a real macro lens
    sc.render.resolution_x=int(w*SCALE); sc.render.resolution_y=int(h*SCALE)
def polar(target,dist,az,el):
    a,e_=math.radians(az),math.radians(el)
    return tuple(Vector(target)+Vector((math.cos(e_)*math.cos(a),math.cos(e_)*math.sin(a),math.sin(e_)))*dist)

GROUND=lin('d9cdb8')
def daylight(az=140,el=38,power=3.2,fill=1.0,wstr=.6):
    world(wstr)
    sun(az,el,power,1.6,(1,.90,.76))
    area((9*fill,-3,6),(0,0,0),7,7,230*fill,(.80,.87,1))
    area((-2,9,3.5),(0,0,.3),9,1.2,190,(1,.95,.88))       # long strip: the line along the polish
    area((-7,-5,4),(0,0,0),2.5,6,110,(1,.93,.84))

def shot():
    s=SHOT
    if s in ('hero','herop'):
        daylight(148,31,3.6,1.0,.55); surface(GROUND,-.16); blinds(148,31,14,((-3.9,1.0),(4.6,1.2)))
        watch(dialc=DIAL,hs=HANDS,strapc=STRAP)
        if s=='hero': camera(polar((0,0,.4),17,-64,37),(-1.25,.25,.2),80,3.2,(0,-.6,.7),-14,1600,1000)
        else: camera(polar((0,0,.4),19,-74,50),(0,.15,.3),76,3.5,(0,-.6,.7),-22,900,1125)
    elif s=='dial':
        daylight(158,27,4.2,.55,.45); surface(GROUND,-.16)
        watch(dialc=DIAL,hs=HANDS,strapc=STRAP,glass=False)
        camera(polar((.15,.05,.6),8.6,-72,40),(.05,-.05,.6),100,4.5,(-.35,-.1,.68),-6,1600,1100)
    elif s in ('face','crop'):
        daylight(132,48,3.0,1.0,.6); surface(GROUND,-.16)
        watch(dialc=DIAL,hs=HANDS,strapc=STRAP,glass=False); crystal(None,.735)
        camera((0,-.001,44),(0,0,.4),170,0,None,0,900,1125)
    elif s in ('move','balance'):
        if s=='move': daylight(150,30,3.8,.45,.42)
        else: daylight(128,44,2.6,1.0,.72)
        surface(GROUND,-.5)
        root=empty('r')
        movement(LAYER if s=='move' else 0,root)
        lathe('ringb',[(1.73,-.2),(2.02,-.16),(2.05,.20),(1.99,.40),(1.90,.46),(1.75,.44)],satin,root,192,closed=True)
        lathe('ringp',[(1.99,.40),(1.90,.47),(1.77,.45),(1.75,.42)],polished,root,192,closed=True)
        for i in range(6): a=TAU*i/6+.3; screw(1.87*math.cos(a),1.87*math.sin(a),.462,.065,root,polished)
        area((-3,2,5),(0,0,0),3,3,120,(1,.96,.9)); area((4,3,3),(0,0,0),.6,5,90,(.85,.9,1))
        if s=='move': area((2.5,4.5,6),(0,0,0),1.2,7,170,(1,.97,.93))
        if s=='move': camera((0,-6,40),(0,0,.1),290,0,None,0,1100,1100)
        else:
            t=(-.55,-.56,.28); camera(polar(t,7.0,-118,42),t,105,3.2,(-.66,-.6,.3),8,1600,1000)
    elif s=='parts':
        daylight(140,30,4.0,.55,.5); surface(lin('cdb99a'),-.16)
        layout()
        camera((0,-7,44),(-.45,-.55,0),103,0,None,0,1600,950)
    elif s=='strap':
        daylight(172,24,4.0,.7,.5); surface(GROUND,-.16); blinds(172,24,14,((3.6,1.0),))
        watch(dialc=DIAL,hs=HANDS,strapc=STRAP)
        t=(.35,-3.1,.1); camera(polar(t,9.5,-48,34),t,105,3.5,(.75,-2.9,.2),12,1400,1050)
def layout():
    g=empty('lay')
    def put(x,y,z=0,rz=0):
        e=empty('p',(x,y,z),g); e.rotation_euler.z=rz; return e
    e=put(-5.1,1.45,-.1); case_body(e)
    for ch in list(e.children[0].children):
        if ch.name.startswith('bezel'): bpy.data.objects.remove(ch)
    e=put(-5.1,-2.55,-.71); lathe('bz',[(1.945,.56),(1.95,.62),(1.90,.71),(1.82,.755),(1.74,.76),(1.70,.72),(1.69,.55),(1.75,.555)],polished,e,192,closed=True)
    e=put(-1.2,1.55,-.1); dial(DIAL,e,.0)
    for i,(x,rz) in enumerate(((.95,.10),(1.45,-.06))):
        o=prism('h',hand_outline(HANDS,(.98,1.46)[i],(.11,.08)[i],.2),0,.03,M('iv',Base_Color=lin('f3ead6'),Roughness=.22).m,g,.009); o.location=(x,.95,-.12); o.rotation_euler.z=rz
        lathe('boss',[(.085,0),(.085,.05),(0,.06)],o.data.materials[0],o,32)
    e=put(4.0,1.55,0,0); movement(2,e)
    bb=[(-1.66,.18),(-1.45,.90),(-.98,1.38),(-.29,1.66),(.45,1.58),(.86,1.34),(.66,1.02),(.20,.82),(-.02,.45),(-.30,.33),(-.62,.30),(-1.02,.02),(-1.40,-.06)]
    tb=[(1.06,1.14),(1.44,.82),(1.67,.20),(1.62,-.52),(1.30,-1.05),(.80,-1.48),(.22,-1.66),(-.30,-1.62),(-.40,-1.28),(-.10,-1.03),(-.12,-.80),(.02,-.40),(-.20,-.12),(-.16,.16),(.18,.24),(.50,.45),(.72,.82)]
    for pts,x,y,rz,jw in ((bb,-1.2,-1.9,.15,[]),(tb,1.25,-1.75,.05,[(0,0),(.6,.11),(.51,-.41),(.07,-.57)])):
        cx=sum(p[0] for p in pts)/len(pts); cy=sum(p[1] for p in pts)/len(pts)
        e=put(x,y,-.43,rz); prism('br',[catmull([(a-cx,b_-cy) for a,b_ in pts],10)],.285,.40,bridge_m,e,.034,polished,4)
        for a,b_ in jw: jewel(a-cx,b_-cy,.402,.052,e)
    for (x,y,n,m,sp) in ((3.5,-1.25,64,.017,4),(4.75,-1.35,60,.0155,4),(3.55,-2.55,60,.014,4)):
        e=put(x,y,-.15); wheel('w',0,0,0,n,m,e,sp)
    e=put(5.05,-2.55,-.14); wheel('b',0,0,0,72,.0165,e,0,.05); lathe('drum',[(.5,.05),(.49,.09),(.44,.10),(.13,.10),(.12,.115),(0,.115)],gilt_br,e,128)
    e=put(5.8,-.45,-.24); prism('esc',[gear_outline(15,.034),circ(.07,24)],.1,.13,polished,e,.004)
    for i in range(12):
        e=put(-2.3+i*.36,-3.6,-.155); screw(0,0,0,.09 if i<6 else .065,e,blued if i<9 else polished)
    for i in range(7):
        e=put(2.6+i*.42,-3.6,-.15); jewel(0,0,0,.07,e,i%2==0)


# the dial square cut from the top view; the page lays it over the watch at the same place
DIAL_BOX='.2673,.3136,.7327,.6864'
def build():
    import subprocess, tempfile
    from PIL import Image
    draft='--draft' in argv       # minutes, not an hour: checks the pipeline and leaves images/ alone
    tmp=tempfile.mkdtemp(prefix='penhallow-'); img=os.path.join(tmp if draft else HERE,'images'); os.makedirs(img,exist_ok=True)
    def r(name,shot,spp=80,*extra):
        if draft:
            spp=1; extra=list(extra)
            if '--scale' in extra: extra[extra.index('--scale')+1]='.15'
            else: extra+=['--scale','.15']
        subprocess.run([sys.executable,os.path.abspath(__file__),'--shot',shot,'--name',name,'--out',tmp,'--spp',str(spp),*extra],check=True,stdout=subprocess.DEVNULL)
    def save(src,dst,q,width=None,crop=None):
        im=Image.open(f'{tmp}/{src}.png').convert('RGB')
        if crop: im=im.crop(tuple(round(v*(im.height if i%2 else im.width)) for i,v in enumerate(crop)))
        if width: im=im.resize((width,round(im.height*width/im.width)),Image.LANCZOS)
        im.save(f'{img}/{dst}.webp','WEBP',quality=q,method=6)
    for n,shot in (('hero','hero'),('herop','herop'),('dial','dial'),('balance','balance')): r(n,shot,96)
    for i in range(3): r(f'move{i}','move',80,'--layer',str(i),'--scale','.91')
    r('parts','parts'); r('strap','strap')
    save('hero','hero',80); save('herop','hero-phone',76,750)
    save('dial','dial',68); save('dial','dial-s',70,800)
    save('balance','balance',76); save('balance','balance-s',72,800)
    for i in range(3): save(f'move{i}',f'move{i}',62,880)
    save('parts','parts',64); save('parts','parts-s',62,750,(.02,0,.68,1))
    save('strap','strap',66,1200); save('strap','strap-s',68,700)
    for st in STRAPS:
        r(f'face-{st}','face',80,'--strap',st,'--scale','1.1111'); save(f'face-{st}',f'face-{st}',66,900)
    for d in DIALS:
        for h in ('leaf','moon','baton'):
            n=f'dial-{d}-{h}'; r(n,'crop',80,'--dial',d,'--hands',h,'--border',DIAL_BOX,'--scale','1.1111'); save(n,n,68,400)
    print('pictures in',img)

if '--build' in argv:
    build(); sys.exit()
shot()
if BORDER:
    x0,y0,x1,y1=map(float,BORDER.split(','))
    r=sc.render; r.use_border=True; r.use_crop_to_border=True; r.border_min_x=x0; r.border_max_x=x1; r.border_min_y=1-y1; r.border_max_y=1-y0
os.makedirs(OUT,exist_ok=True)
sc.render.image_settings.file_format='PNG'
sc.render.filepath=os.path.abspath(f'{OUT}/{arg("name",SHOT)}.png'); bpy.ops.render.render(write_still=True)
