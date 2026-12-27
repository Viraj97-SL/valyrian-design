"""Pictures for the music-festival site. Blender as a module (bpy 5.3).
python scene.py --shot hero --w 900 --h 600 --spp 48 --out hero.png
Shots: hero, band, signs. Needs fontTools and brotli to read the two page fonts."""
import bpy, bmesh, math, random, sys, os, tempfile
from mathutils import Vector, Matrix, noise as mnoise

argv = sys.argv[1:]
def arg(n, d): return type(d)(argv[argv.index('--'+n)+1]) if '--'+n in argv else d
SHOT, W, H, SPP, OUT = arg('shot','hero'), arg('w',900), arg('h',600), arg('spp',48), arg('out','shot.png')
HERE = os.path.dirname(os.path.abspath(__file__))
random.seed(7)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine='CYCLES'; c=sc.cycles; c.device='CPU'; c.samples=SPP; c.use_adaptive_sampling=True; c.adaptive_threshold=.02
c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.max_bounces=6; c.caustics_reflective=False; c.caustics_refractive=False; c.sample_clamp_indirect=6
sc.render.resolution_x=W; sc.render.resolution_y=H
sc.view_settings.view_transform='AgX'
try: sc.view_settings.look='AgX - Medium High Contrast'
except Exception as e: print(e)

def lin(h):
    h=h.lstrip('#'); f=lambda v: v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
    return tuple(f(int(h[i:i+2],16)/255) for i in (0,2,4))
PINK,VIOLET,LIME,CREAM,TEAL=lin('#FF3EA5'),lin('#2B0F54'),lin('#B6FF3B'),lin('#FFF4E0'),lin('#00A6A6')

def font(name, **axes):
    from fontTools.ttLib import TTFont
    from fontTools.varLib import instancer
    p=os.path.join(tempfile.gettempdir(), f'{name}-{"-".join(str(v) for v in axes.values())}.ttf')
    if not os.path.exists(p):
        src=os.path.join(HERE,'fonts',name+'.woff2')
        f=TTFont(src); f=instancer.instantiateVariableFont(f,axes) if axes else f; f.flavor=None; f.save(p)
    return bpy.data.fonts.load(p)

# ---------- materials ----------
class M:
    def __init__(s,name):
        s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.t.nodes.clear()
        s.out=s.t.nodes.new('ShaderNodeOutputMaterial'); s.b=s.t.nodes.new('ShaderNodeBsdfPrincipled'); s.t.links.new(s.b.outputs[0],s.out.inputs[0])
    def n(s,k,**kw):
        x=s.t.nodes.new('ShaderNode'+k)
        for a,v in kw.items(): setattr(x,a,v)
        return x
    def l(s,a,b): s.t.links.new(a,b)
    def set(s,**kw):
        for k,v in kw.items(): s.b.inputs[k.replace('_',' ')].default_value=(*v,1) if isinstance(v,tuple) and len(v)==3 else v
    def coords(s,scale=(1,1,1),kind='Object'):
        tc=s.n('TexCoord'); mp=s.n('Mapping'); s.l(tc.outputs[kind],mp.inputs[0]); mp.inputs['Scale'].default_value=scale; return mp.outputs[0]
    def noise(s,vec,scale,detail=4,rough=.55):
        x=s.n('TexNoise'); s.l(vec,x.inputs['Vector']); x.inputs['Scale'].default_value=scale; x.inputs['Detail'].default_value=detail; x.inputs['Roughness'].default_value=rough; return x.outputs['Fac']
    def math(s,op,a,b=None,clamp=False):
        x=s.n('Math',operation=op,use_clamp=clamp)
        for i,v in enumerate((a,b)):
            if v is None: continue
            if isinstance(v,(int,float)): x.inputs[i].default_value=v
            else: s.l(v,x.inputs[i])
        return x.outputs[0]
    def mix(s,f,a,b):
        x=s.n('Mix',data_type='RGBA')
        for i,v in ((0,f),(6,a),(7,b)):
            if isinstance(v,(int,float)): x.inputs[i].default_value=v
            elif isinstance(v,tuple): x.inputs[i].default_value=(*v,1)
            else: s.l(v,x.inputs[i])
        return x.outputs[2]
    def bump(s,h,strength,dist):
        x=s.n('Bump'); s.l(h,x.inputs['Height']); x.inputs['Strength'].default_value=strength; x.inputs['Distance'].default_value=dist; s.l(x.outputs[0],s.b.inputs['Normal'])

_cache={}
def paint(col, wear=.34, rough=.48, grain=(1.5,14,14)):
    """Brushed gloss paint on timber, rubbed back to the wood in places."""
    key=('p',col,wear,rough,grain)
    if key in _cache: return _cache[key]
    g=M('paint'); oi=g.n('ObjectInfo')
    off=g.n('VectorMath',operation='ADD'); v=g.coords((1,1,1)); g.l(v,off.inputs[0]); mul=g.n('VectorMath',operation='SCALE'); g.l(oi.outputs['Random'],mul.inputs['Scale']); mul.inputs[0].default_value=(7,13,5); g.l(mul.outputs[0],off.inputs[1]); vv=off.outputs[0]
    stretch=g.n('Mapping'); g.l(vv,stretch.inputs[0]); stretch.inputs['Scale'].default_value=grain
    gr=g.noise(stretch.outputs[0],2.2,6,.65)
    wood=g.mix(g.math('MULTIPLY_ADD',gr,2.2,True) if False else gr,(.055,.028,.013),(.30,.18,.09))
    worn=g.math('ADD',g.noise(vv,2.6,9,.72),g.math('MULTIPLY',gr,.35))
    mask=g.math('MULTIPLY',g.math('SUBTRACT',worn,.99-wear*.42),14,True)
    brush=g.noise(stretch.outputs[0],9,3,.5)
    tone=g.math('ADD',g.math('MULTIPLY',g.math('SUBTRACT',g.noise(vv,1.3,3),.5),.95),g.math('ADD',g.math('MULTIPLY',oi.outputs['Random'],.3),.82))
    pc=g.n('VectorMath',operation='SCALE'); pc.inputs[0].default_value=col; g.l(tone,pc.inputs['Scale'])
    geo=g.n('NewGeometry'); st=g.n('Mapping'); g.l(geo.outputs['Position'],st.inputs[0]); st.inputs['Scale'].default_value=(9,9,.7)
    streak=g.math('MULTIPLY',g.math('SUBTRACT',g.noise(st.outputs[0],1.0,6,.65),.47),3.4,True)
    dirty=g.mix(g.math('MULTIPLY',streak,.62),pc.outputs[0],(.035,.02,.018))
    g.l(g.mix(mask,dirty,wood),g.b.inputs['Base Color'])
    g.l(g.math('ADD',g.math('MULTIPLY',mask,.3),rough),g.b.inputs['Roughness'])
    g.bump(g.math('ADD',g.math('MULTIPLY',brush,.5),g.math('SUBTRACT',gr,g.math('MULTIPLY',mask,.8))),.5,.004)
    _cache[key]=g.m; return g.m

def flat(col, rough=.5, metal=0.0, emit=None, strength=0.0, bumps=0, scale=40):
    key=('f',col,rough,metal,emit,strength,bumps,scale)
    if key in _cache: return _cache[key]
    g=M('flat'); g.set(Base_Color=col,Roughness=rough,Metallic=metal)
    if emit: g.set(Emission_Color=emit,Emission_Strength=strength)
    if bumps: g.bump(g.noise(g.coords(),scale,5,.6),bumps,.01)
    _cache[key]=g.m; return g.m

def cloth(col, weave=420, trans=.45):
    key=('c',col,weave,trans)
    if key in _cache: return _cache[key]
    g=M('cloth'); v=g.coords(); slub=g.noise(g.coords((60,60,4)),3,4,.6)
    g.l(g.mix(g.math('MULTIPLY_ADD',slub,1.6) if False else g.math('MULTIPLY',g.math('SUBTRACT',slub,.3),1.6,True),tuple(x*.7 for x in col),col),g.b.inputs['Base Color'])
    g.set(Roughness=.85, Sheen_Weight=.35, Sheen_Roughness=.4)
    g.bump(g.math('ADD',g.noise(v,weave,2),g.math('MULTIPLY',g.noise(v,7,4),2.5)),.35,.012)
    tr=g.n('BsdfTranslucent'); tr.inputs['Color'].default_value=(*col,1); mx=g.n('MixShader'); mx.inputs[0].default_value=trans
    g.l(g.b.outputs[0],mx.inputs[1]); g.l(tr.outputs[0],mx.inputs[2]); g.l(mx.outputs[0],g.out.inputs[0])
    _cache[key]=g.m; return g.m

# ---------- geometry ----------
def link(o): sc.collection.objects.link(o); return o
def mesh(name, verts, faces, mat, smooth=True):
    me=bpy.data.meshes.new(name); me.from_pydata(verts,[],faces); me.update(); me.materials.append(mat)
    if smooth:
        for p in me.polygons: p.use_smooth=True
        me.set_sharp_from_angle(angle=math.radians(35))
    return link(bpy.data.objects.new(name,me))
def box(size, loc, mat, bevel=.012, rot=(0,0,0), seg=2):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bmesh.ops.scale(bm,vec=size,verts=bm.verts)
    if bevel: bmesh.ops.bevel(bm,geom=list(bm.edges),offset=min(bevel,min(size)*.3),segments=seg,affect='EDGES',profile=.5)
    me=bpy.data.meshes.new('box'); bm.to_mesh(me); bm.free(); me.materials.append(mat)
    for p in me.polygons: p.use_smooth=True
    me.set_sharp_from_angle(angle=math.radians(40))
    o=link(bpy.data.objects.new('box',me)); o.location=loc; o.rotation_euler=rot; return o
def cyl(r, a, b, mat, seg=20, r2=None, cap=True):
    a,b=Vector(a),Vector(b); d=b-a; bm=bmesh.new()
    bmesh.ops.create_cone(bm,cap_ends=cap,segments=seg,radius1=r,radius2=r if r2 is None else r2,depth=d.length)
    me=bpy.data.meshes.new('cyl'); bm.to_mesh(me); bm.free(); me.materials.append(mat)
    for p in me.polygons: p.use_smooth=True
    me.set_sharp_from_angle(angle=math.radians(50))
    o=link(bpy.data.objects.new('cyl',me)); o.location=(a+b)/2; o.rotation_mode='QUATERNION'; o.rotation_quaternion=d.to_track_quat('Z','Y'); return o
def tube(pts, r, mat, res=3, smooth=True):
    cu=bpy.data.curves.new('tube','CURVE'); cu.dimensions='3D'; cu.bevel_depth=r; cu.bevel_resolution=res; cu.use_fill_caps=True
    sp=cu.splines.new('POLY'); sp.points.add(len(pts)-1)
    for p,v in zip(sp.points,pts): p.co=(*v,1)
    cu.materials.append(mat); return link(bpy.data.objects.new('tube',cu))
def text(s, size, loc, mat, fnt, rot=(math.pi/2,0,0), extrude=.012, bevel=.002, align='CENTER', width=None, spacing=1.0):
    cu=bpy.data.curves.new('t','FONT'); cu.body=s; cu.font=fnt; cu.size=size; cu.align_x=align; cu.align_y='CENTER'; cu.extrude=extrude; cu.bevel_depth=bevel; cu.space_character=spacing
    cu.materials.append(mat); o=link(bpy.data.objects.new('t',cu)); o.location=loc; o.rotation_euler=rot
    if width:
        bpy.context.view_layer.update()
        if o.dimensions.x>width: o.scale=(width/o.dimensions.x,)*2+(1,)
    return o
def area(loc, target, sx, sy, power, col):
    l=bpy.data.lights.new('a','AREA'); l.shape='RECTANGLE'; l.size=sx; l.size_y=sy; l.energy=power; l.color=col
    o=link(bpy.data.objects.new('a',l)); o.location=loc; o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=False; return o
def point(loc, power, col, r=.05):
    l=bpy.data.lights.new('p','POINT'); l.energy=power; l.color=col; l.shadow_soft_size=r
    o=link(bpy.data.objects.new('p',l)); o.location=loc; return o
def camera(loc, look, lens, fstop=None, focus=None, shift_y=0.0):
    cam=bpy.data.cameras.new('c'); o=link(bpy.data.objects.new('c',cam)); sc.camera=o; cam.lens=lens; cam.sensor_width=36; cam.sensor_fit='HORIZONTAL' if W>=H else 'VERTICAL'
    o.location=loc; o.rotation_euler=(Vector(look)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); cam.shift_y=shift_y; cam.clip_start=.01
    if fstop: cam.dof.use_dof=True; cam.dof.aperture_fstop=fstop; cam.dof.focus_distance=focus or (Vector(look)-Vector(loc)).length
    return o

def dusk_sky(strength=1.0):
    wd=bpy.data.worlds.new('w'); sc.world=wd; wd.use_nodes=True; t=wd.node_tree; t.nodes.clear()
    N=lambda k,**kw:(lambda x:[setattr(x,a,v) for a,v in kw.items()] and x or x)(t.nodes.new(k))
    out=N('ShaderNodeOutputWorld'); bg=N('ShaderNodeBackground'); tc=N('ShaderNodeTexCoord'); sep=N('ShaderNodeSeparateXYZ'); t.links.new(tc.outputs['Generated'],sep.inputs[0])
    ramp=N('ShaderNodeValToRGB'); e=ramp.color_ramp.elements
    stops=[(0,lin('#FF9A62')),(.035,lin('#FF7E86')),(.09,lin('#D9579A')),(.17,lin('#7D3C92')),(.30,lin('#3B2274')),(.6,lin('#1A1450')),(1,lin('#0C0C30'))]
    while len(e)<len(stops): e.new(.5)
    for i,(p,col) in enumerate(stops): e[i].position=p; e[i].color=(*col,1)
    t.links.new(sep.outputs['Z'],ramp.inputs[0])
    mp=N('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1.6,1.6,14); t.links.new(tc.outputs['Generated'],mp.inputs[0])
    nz=N('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=2.2; nz.inputs['Detail'].default_value=8; nz.inputs['Roughness'].default_value=.62; t.links.new(mp.outputs[0],nz.inputs['Vector'])
    cr=N('ShaderNodeMapRange'); cr.inputs['From Min'].default_value=.50; cr.inputs['From Max'].default_value=.72; cr.clamp=True; t.links.new(nz.outputs['Fac'],cr.inputs[0])
    hi=N('ShaderNodeMapRange'); hi.inputs['From Min'].default_value=.02; hi.inputs['From Max'].default_value=.38; hi.inputs['To Min'].default_value=1; hi.inputs['To Max'].default_value=0; hi.clamp=True; t.links.new(sep.outputs['Z'],hi.inputs[0])
    fm=N('ShaderNodeMath',operation='MULTIPLY'); t.links.new(cr.outputs[0],fm.inputs[0]); t.links.new(hi.outputs[0],fm.inputs[1])
    cc=N('ShaderNodeValToRGB'); e2=cc.color_ramp.elements; e2[0].position=.02; e2[0].color=(*lin('#FFC59A'),1); e2[1].position=.24; e2[1].color=(*lin('#C0508F'),1); t.links.new(sep.outputs['Z'],cc.inputs[0])
    mx=N('ShaderNodeMix',data_type='RGBA'); t.links.new(fm.outputs[0],mx.inputs[0]); t.links.new(ramp.outputs[0],mx.inputs[6]); t.links.new(cc.outputs[0],mx.inputs[7])
    t.links.new(mx.outputs[2],bg.inputs[0]); bg.inputs[1].default_value=strength; t.links.new(bg.outputs[0],out.inputs[0])

# ---------- props ----------
def planks(x0,x1,z0,z1,y,cols,width=.19,depth=.035,jitter=.004):
    x=x0; i=0
    while x<x1-.02:
        w=min(width*random.uniform(.85,1.15),x1-x)
        box((w-.008,depth,z1-z0),(x+w/2,y+random.uniform(-jitter,jitter),(z0+z1)/2),paint(cols[i%len(cols)]),.006)
        x+=w; i+=1

def swag(a,b,drop,fall,col,folds=5,nu=90,nv=28):
    """Cloth gathered at two points, sagging between them."""
    a,b=Vector(a),Vector(b); V=[]; F=[]; ph=random.random()*6
    for j in range(nv+1):
        v=j/nv
        for i in range(nu+1):
            u=i/nu; s=math.sin(math.pi*u)
            p=a.lerp(b,u); p.z-=s**.85*(drop+fall*v)+.05*v*(1-s)
            ripple=math.sin(v*math.pi*folds+1.3*math.sin(u*5+ph))
            p.y+=ripple*.06*(.25+s)+mnoise.noise(Vector((u*7,v*3,ph)))*.04
            p.z+=math.cos(v*math.pi*folds)*.02*s
            V.append(tuple(p))
    for j in range(nv):
        for i in range(nu):
            k=j*(nu+1)+i; F.append((k,k+1,k+nu+2,k+nu+1))
    return mesh('swag',V,F,cloth(col))

def drape(x,y,ztop,zbot,w,col,side=1,folds=6,nu=80,nv=60):
    V=[]; F=[]
    for j in range(nv+1):
        v=j/nv; tie=math.exp(-((v-.62)/.13)**2); ww=w*(1-.62*tie+.15*v**3)
        for i in range(nu+1):
            u=i/nu
            px=x+side*(u*ww); py=y+math.sin(u*math.pi*2*folds)*(.085-.04*tie)+mnoise.noise(Vector((u*9,v*4,x)))*.04
            V.append((px,py,ztop+(zbot-ztop)*v+math.sin(u*9)*.012*v))
    for j in range(nv):
        for i in range(nu):
            k=j*(nu+1)+i; F.append((k,k+1,k+nu+2,k+nu+1))
    o=mesh('drape',V,F,cloth(col)); zt=ztop+(zbot-ztop)*.62
    tube([(x,y-.11,zt),(x+side*w*.2,y-.14,zt-.05),(x+side*w*.42,y-.1,zt)],.022,flat(CREAM,.8))
    return o

def speaker(x,y,z,w,h,d,rz=0,cones=1):
    E=bpy.data.objects.new('spk',None); link(E); E.location=(x,y,z); E.rotation_euler=(0,0,rz)
    shell=flat((.014,.012,.018),.62,bumps=.5,scale=160); parts=[box((w,d,h),(0,0,h/2),shell,.025)]
    front=-d/2
    parts.append(box((w-.09,.01,h-.09),(0,front-.002,h/2),flat((.004,.004,.005),.8),.004))
    n=cones; rr=min((w-.14)/2,(h-.14)/(2*n))
    for k in range(n):
        cz=h/2+(k-(n-1)/2)*rr*2.05
        for rad,depth,mat in ((rr,.012,flat((.02,.02,.022),.35,.6)),(rr*.86,.018,flat((.008,.008,.01),.55)),):
            parts.append(cyl(rad,(0,front,cz),(0,front-depth,cz),mat,48))
        parts.append(cyl(rr*.74,(0,front-.02,cz),(0,front-.005,cz),flat((.03,.027,.03),.75,bumps=.3,scale=90),48,r2=rr*.3,cap=False))
        parts.append(cyl(rr*.27,(0,front-.016,cz),(0,front-.05,cz),flat((.11,.1,.11),.28,.4),32,r2=rr*.14))
        for a in range(4):
            q=math.pi/4+a*math.pi/2; parts.append(cyl(.014,(rr*.93*math.cos(q),front-.01,cz+rr*.93*math.sin(q)),(rr*.93*math.cos(q),front-.028,cz+rr*.93*math.sin(q)),flat((.45,.42,.38),.35,1),10))
    for sx in (-1,1):
        for sz in (0,1):
            parts.append(box((.09,.09,.09),(sx*(w/2-.038),front+.038,.038+sz*(h-.076)),flat((.35,.33,.3),.4,1),.02))
    for p in parts: p.parent=E

def festoon(a,b,sag,n,power=2.0,lit=True):
    a,b=Vector(a),Vector(b); pts=[]
    for i in range(41):
        u=i/40; p=a.lerp(b,u); p.z-=sag*4*u*(1-u); pts.append(tuple(p))
    tube(pts,.009,flat((.01,.008,.01),.6),2)
    glass=flat((1,.45,.14),.2,emit=(1,.36,.07),strength=7); cap=flat((.02,.02,.02),.45)
    for i in range(n):
        u=(i+.5)/n; p=a.lerp(b,u); p.z-=sag*4*u*(1-u)
        cyl(.02,(p.x,p.y,p.z),(p.x,p.y,p.z-.06),cap,10)
        bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=2,radius=.04)
        me=bpy.data.meshes.new('bulb'); bm.to_mesh(me); bm.free(); me.materials.append(glass if lit else cap)
        o=link(bpy.data.objects.new('bulb',me)); o.location=(p.x,p.y,p.z-.092); o.scale=(1,1,1.2)
        if i%3==1: point((p.x,p.y-.08,p.z-.12),power,(1,.55,.22),.04)

def tuft_mesh(name, n, h, spread, col, tip):
    V=[]; F=[]; mi=[]
    for _ in range(n):
        bx,by=random.gauss(0,spread),random.gauss(0,spread); L=h*random.uniform(.45,1.1); lean=Vector((random.gauss(bx*2,.18),random.gauss(by*2,.18),0)); w=random.uniform(.004,.008)
        k0=len(V); ang=random.random()*math.pi
        side=Vector((math.cos(ang),math.sin(ang),0))*w
        for s in range(6):
            t=s/5; p=Vector((bx,by,0))+lean*(t*t*L)+Vector((0,0,L*(t-.25*t*t)*1.2))
            V.append(tuple(p-side*(1-t*.9))); V.append(tuple(p+side*(1-t*.9)))
        for s in range(5):
            a=k0+s*2; F.append((a,a+1,a+3,a+2)); mi.append(1 if s>2 else 0)
    me=bpy.data.meshes.new(name); me.from_pydata(V,[],F); me.materials.append(flat(col,.7)); me.materials.append(flat(tip,.6))
    for p,m in zip(me.polygons,mi): p.material_index=m
    return me
def place(me,loc,s,rz):
    o=link(bpy.data.objects.new(me.name,me)); o.location=loc; o.scale=(s,s,s*random.uniform(.8,1.2)); o.rotation_euler.z=rz; return o

def mud(cx,cy,rx,ry,h,res=90):
    g=M('mud'); v=g.coords((1,1,1),'Object'); n1=g.noise(v,3.5,8,.68); n2=g.noise(v,22,6,.6)
    g.l(g.mix(n1,(.012,.007,.008),(.075,.043,.035)),g.b.inputs['Base Color'])
    g.l(g.math('MULTIPLY',g.math('SUBTRACT',n1,.45),2.6,True),g.b.inputs['Roughness']); g.set(Specular_IOR_Level=.6)
    g.bump(g.math('ADD',n1,g.math('MULTIPLY',n2,.3)),.8,.06)
    V=[]; F=[]; seed=random.random()*30
    for j in range(res+1):
        for i in range(res+1):
            x=(i/res*2-1)*rx*1.25; y=(j/res*2-1)*ry*1.25
            d=math.hypot(x/rx,y/ry)+mnoise.fractal(Vector((x*.9+seed,y*.9,0)),.8,2,4)*.35
            z=h*(1-d*d)+mnoise.fractal(Vector((x*2.5,y*2.5,seed)),.7,2,5)*h*.45
            V.append((cx+x,cy+y,max(z,-.08)))
    for j in range(res):
        for i in range(res):
            k=j*(res+1)+i; F.append((k,k+1,k+res+2,k+res+1))
    mesh('mud',V,F,g.m)

def water(size=600):
    g=M('water'); v=g.coords((1,1,1),'Object')
    g.set(Base_Color=(.006,.007,.016),Roughness=.015,IOR=1.45,Specular_IOR_Level=1.0,Coat_Weight=1.0,Coat_Roughness=.01,Coat_IOR=1.6)
    swell=g.noise(g.coords((.55,1.5,1)),1.1,2,.5); rip=g.noise(g.coords((1,2.2,1)),5,2,.5)
    g.bump(g.math('ADD',swell,g.math('MULTIPLY',rip,.16)),.3,.05)
    g.l(g.b.inputs['Normal'].links[0].from_socket,g.b.inputs['Coat Normal'])
    mesh('water',[(-size,-size,0),(size,-size,0),(size,size,0),(-size,size,0)],[(0,1,2,3)],g.m)

def bell_tent(x,y,r,h,col,glow):
    seg=48; V=[]; F=[]
    prof=[(r*1.0,0),(r*1.02,.55),(r*.72,.95),(r*.36,h*.72),(.05,h)]
    rings=[]
    for i,(rr,z) in enumerate(prof):
        for s in range(seg):
            a=2*math.pi*s/seg; k=1-.05*(s%4==2)*(i>0)
            V.append((x+rr*k*math.cos(a),y+rr*k*math.sin(a),z))
    for i in range(len(prof)-1):
        for s in range(seg):
            a=i*seg+s; b=i*seg+(s+1)%seg; F.append((a,b,b+seg,a+seg))
    g=M('tent'); g.set(Base_Color=col,Roughness=.85,Emission_Color=(1,.42,.14),Emission_Strength=glow)
    if glow:
        sep=g.n('SeparateXYZ'); g.l(g.coords(),sep.inputs[0])
        g.l(g.math('MULTIPLY',g.math('SUBTRACT',1,g.math('DIVIDE',sep.outputs['Z'],h),True),glow*1.15),g.b.inputs['Emission Strength'])
    mesh('tent',V,F,g.m,smooth=False)
    cyl(.03,(x,y,h),(x,y,h+.35),flat((.1,.06,.03),.6))
    for s_ in range(0,seg,4):
        q=2*math.pi*s_/seg; cq,sq=math.cos(q),math.sin(q)
        tube([(x+rr*1.008*cq,y+rr*1.008*sq,z) for rr,z in prof],.012,flat((.05,.03,.025),.8),2)
        tube([(x+r*1.02*cq,y+r*1.02*sq,.55),(x+r*1.65*cq,y+r*1.65*sq,.03)],.006,flat((.25,.18,.12),.8),2)
    mesh('pennant',[(x,y,h+.35),(x+.45,y,h+.27),(x,y,h+.16)],[(0,1,2)],cloth(PINK),False)
    a=math.atan2(-y-14,-x)
    mesh('door',[(x+r*1.03*math.cos(a-.22),y+r*1.03*math.sin(a-.22),.05),(x+r*1.03*math.cos(a+.22),y+r*1.03*math.sin(a+.22),.05),(x+r*.98*math.cos(a),y+r*.98*math.sin(a),1.25)],[(0,1,2)],flat((1,.5,.18),.8,emit=(1,.48,.16),strength=4 if glow else 0),False)

def lathe(prof,mat,loc,seg=72,s=1.0,name='lathe'):
    V=[]; F=[]
    for rr,z in prof:
        for i in range(seg):
            a=2*math.pi*i/seg; V.append((loc[0]+rr*s*math.cos(a),loc[1]+rr*s*math.sin(a),loc[2]+z*s))
    for k in range(len(prof)-1):
        for i in range(seg):
            a=k*seg+i; b=k*seg+(i+1)%seg; F.append((a,b,b+seg,a+seg))
    return mesh(name,V,F,mat)

def enamel(col):
    key=('en',col)
    if key in _cache: return _cache[key]
    g=M('enamel'); v=g.coords(); chip=g.noise(v,38,8,.72); speck=g.noise(v,420,2,.5)
    m=g.math('MULTIPLY',g.math('SUBTRACT',chip,.64),40,True)
    spk=g.mix(g.math('MULTIPLY',g.math('SUBTRACT',speck,.68),18,True),col,(.05,.04,.05))
    g.l(g.mix(m,spk,(.012,.009,.009)),g.b.inputs['Base Color'])
    g.l(g.math('ADD',g.math('MULTIPLY',m,.45),.09),g.b.inputs['Roughness'])
    g.bump(g.math('SUBTRACT',g.noise(v,28,3),g.math('MULTIPLY',m,.7)),.25,.004)
    _cache[key]=g.m; return g.m

def mug(loc,s,col,turn=.6,drink=True):
    x,y,z=loc; mat=enamel(col); rim=enamel(VIOLET)
    lathe([(.001,.004),(.040,.004),(.044,0),(.0455,.004),(.046,.092),(.0485,.094),(.049,.098)],mat,loc,s=s)
    lathe([(.049,.098),(.0465,.101),(.0438,.098),(.0432,.094)],rim,loc,s=s)
    lathe([(.0432,.094),(.0425,.012),(.001,.010)],mat,loc,s=s)
    if drink: lathe([(.0428,.078),(.02,.0785),(.001,.0788)],flat((.09,.035,.012),.04),loc,s=s)
    ca,sa=math.cos(turn),math.sin(turn); pts=[]
    for i in range(25):
        a=-math.pi/2+math.pi*i/24; rad=.044+.03*max(0,math.cos(a))**.8
        pts.append((x+ca*rad*s,y+sa*rad*s,z+(.052+.031*math.sin(a))*s))
    tube(pts,.0062*s,mat,5)

# ---------- hero: the stage on the marsh at dusk ----------
def hero():
    dusk_sky(1.0); water()
    D=.92  # deck height
    # deck and piles
    for i in range(18):
        box((8.6,.165,.07),(0,-1.55+i*.175,D),paint((.16,.085,.045),.9,.6,(14,1.5,14)),.012)
    for x in (-4.1,-2.45,-.8,.8,2.45,4.1):
        for y in (-1.45,1.35): cyl(.11,(x,y,-.3),(x,y,D),paint((.05,.03,.025),.8,.6),18)
    planks(-4.3,4.3,D-.36,D-.02,-1.64,[PINK,PINK,CREAM],.24)
    for x in [-3.9+i*.78 for i in range(11)]:  # painted discs along the skirt
        cyl(.085,(x,-1.66,D-.19),(x,-1.685,D-.19),paint(VIOLET if int((x+4)*3)%2 else TEAL,.2),28)
    # back wall with a painted sunburst
    planks(-3.6,3.6,D,4.15,1.45,[TEAL,TEAL,lin('#0A8C92')],.2)
    centre=Vector((0,1.405,D+.55))
    for k in range(13):
        a0=math.pi*k/13+.02; a1=math.pi*(k+.55)/13+.02; R=2.55
        mesh('ray',[(centre.x+.5*math.cos(a0),centre.y,centre.z+.5*math.sin(a0)),(centre.x+R*math.cos(a0),centre.y,centre.z+R*math.sin(a0)),(centre.x+R*math.cos(a1),centre.y,centre.z+R*math.sin(a1)),(centre.x+.5*math.cos(a1),centre.y,centre.z+.5*math.sin(a1))],[(0,1,2,3)],paint(CREAM if k%2 else PINK,.45),False)
    cyl(.5,(0,1.42,centre.z),(0,1.39,centre.z),paint(lin('#FFB21F'),.3),48)
    # posts with painted bands
    for x in (-3.75,3.75):
        for y in (-1.3,1.45):
            box((.24,.24,3.75),(x,y,D+1.87),paint(VIOLET,.3),.02)
            for k in range(7): box((.255,.255,.14),(x,y,D+.35+k*.5),paint(PINK if k%2 else CREAM,.35),.01)
    # pitched painted gable
    zb=D+3.55
    box((8.2,.14,.2),(0,-1.34,zb),paint(VIOLET,.25),.02)
    nplank=40
    for i in range(nplank):
        x=-4.0+8.0*(i+.5)/nplank; top=zb+.12+1.75*(1-abs(x)/4.15)
        box((.192,.05,top-zb),(x,-1.36+random.uniform(-.004,.004),(top+zb)/2),paint(VIOLET if i%2 else lin('#3A1670'),.25),.006)
    for s in (-1,1):
        a=(s*4.35,-1.42,zb+.05); b=(0,-1.42,zb+1.98); ang=math.atan2(b[2]-a[2],b[0]-a[0])
        box(((Vector(b)-Vector(a)).length,.12,.17),((a[0]+b[0])/2,a[1],(a[2]+b[2])/2),paint(LIME,.2),.015,(0,-ang,0))
        for k in range(1,12):   # scalloped valance
            p=Vector(a).lerp(Vector(b),k/12); cyl(.11,(p.x,-1.40,p.z-.10),(p.x,-1.44,p.z-.10),paint(CREAM if k%2 else PINK,.2),24)
        box((4.3,3.1,.06),(s*2.05,0.12,zb+1.02),paint((.07,.03,.09),.3),.01,(0,s*.405,0))
    F1=font('anybody',wdth=128,wght=900)
    for dx,dz,dy,col in ((.035,-.03,0,PINK),(0,0,-.022,CREAM)):
        text('SALTMARSH',.56,(dx,-1.42+dy,zb+.80+dz),paint(col,.12,.4),F1,width=4.5)
        text('NOISE',.62,(dx,-1.42+dy,zb+.33+dz),paint(col,.12,.4),F1,width=3.0)
    cyl(.17,(0,-1.4,zb+1.45),(0,-1.45,zb+1.45),paint(LIME,.15),40)
    # cloth
    top=zb-.08
    xs=[-3.65,-1.85,0,1.85,3.65]
    for i,(a,b) in enumerate(zip(xs,xs[1:])):
        swag((a,-1.48,top),(b,-1.48,top),.30,.34,[PINK,LIME,CREAM,PINK][i])
    drape(-3.66,-1.2,top,D+.04,1.15,PINK,1); drape(3.66,-1.2,top,D+.04,1.15,PINK,-1)
    drape(-3.6,.7,top,D+.04,.8,CREAM,1,4); drape(3.6,.7,top,D+.04,.8,CREAM,-1,4)
    # speakers, amps, microphones
    for s in (-1,1):
        x=s*4.95
        speaker(x,-1.0,0.10,1.15,.82,.8,s*.12,1); speaker(x+s*.02,-1.02,.93,1.1,.82,.75,s*.14,1); speaker(x,-1.0,1.76,.95,.62,.65,s*.2,2) if False else speaker(x-s*.03,-1.0,1.76,.9,.95,.65,s*.17,2)
        box((1.5,1.2,.12),(x,-1.0,.04),paint((.12,.07,.04),.9,.65),.02)
        speaker(s*2.3,.75,D+.04,.85,.62,.45,s*-.1,1); speaker(s*2.3,.73,D+.66,.8,.55,.42,s*-.06,1)
        box((.62,.45,.3),(s*1.5,-1.2,D+.18),flat((.014,.012,.018),.6,bumps=.4,scale=160),.04,(.5,0,0))
    chrome=flat((.55,.55,.58),.22,1)
    for x in (-.55,.9):
        cyl(.012,(x,-.75,D+.05),(x,-.75,D+1.5),chrome,10); cyl(.17,(x,-.75,D+.035),(x,-.75,D+.06),flat((.02,.02,.02),.4,.7),32)
        cyl(.012,(x,-.75,D+1.5),(x+.12,-1.0,D+1.62),chrome,10); cyl(.038,(x+.12,-1.0,D+1.62),(x+.17,-1.11,D+1.66),flat((.1,.1,.11),.35,.9),20)
    # drum kit
    def drum(x,y,z,r,d,face=True):
        a=(x,y-d/2,z); b=(x,y+d/2,z)
        cyl(r,a,b,paint(PINK,.05,.2),40); 
        for yy in (y-d/2,y+d/2): cyl(r*1.04,(x,yy-.012,z),(x,yy+.012,z),chrome,40)
        cyl(r*.95,(x,y-d/2-.014,z),(x,y-d/2-.02,z),flat(CREAM,.55),40)
    drum(.1,.35,D+.38,.34,.3); drum(-.35,.45,D+.82,.17,.2); drum(.5,.45,D+.82,.19,.2)
    text('SN',.24,(.1,.17,D+.38),flat(VIOLET,.6),F1,extrude=.002,bevel=0)
    brass=flat((.75,.5,.18),.25,1)
    for x,z in ((-.75,D+1.15),(.95,D+1.05)):
        cyl(.012,(x,.4,D+.04),(x,.4,z),chrome,8); cyl(.29,(x,.4,z),(x-.02,.39,z+.025),brass,48,r2=.02)
    # stage lamps
    for x,col in ((-2.7,(1,.45,.16)),(-1.35,(1,.2,.55)),(0,(1,.72,.4)),(1.35,(1,.2,.55)),(2.7,(1,.45,.16))):
        cyl(.1,(x,-.95,zb-.2),(x,-.8,zb-.42),flat((.02,.02,.022),.35,.8),24,r2=.13)
        cyl(.105,(x,-.80,zb-.42),(x,-.79,zb-.435),flat(col,.3,emit=col,strength=14),24)
        area((x,-.75,zb-.46),(x*.7,1.3,D+.4),.25,.25,38,col)
    area((-2.2,-1.0,D+.12),(-1.2,1.4,2.6),1.2,.1,14,(1,.3,.6)); area((2.2,-1.0,D+.12),(1.2,1.4,2.6),1.2,.1,14,(.1,.8,.8))
    # soft front light from the last of the sun
    area((-11,-7,3.2),(0,0,1.6),3,2,950,(1,.5,.32)); area((11,-6,4),(0,0,2),4,3,230,(.35,.45,1))
    # festoons on leaning poles
    wood=paint((.10,.055,.03),.95,.65)
    poles=[(-8.2,-3.2,4.3),(8.4,-2.6,4.5),(-6.6,3.0,4.6),(6.9,3.4,4.4)]
    for x,y,z in poles: cyl(.07,(x+random.uniform(-.12,.12),y,-.3),(x,y,z),wood,14,r2=.05)
    festoon((-8.2,-3.2,4.3),(-3.9,-1.45,zb+.1),.55,13); festoon((8.4,-2.6,4.5),(3.9,-1.45,zb+.1),.55,13)
    festoon((-6.6,3.0,4.6),(-8.2,-3.2,4.3),.7,14,1.2); festoon((6.9,3.4,4.4),(8.4,-2.6,4.5),.7,14,1.2)
    festoon((-3.75,-1.6,D+2.55),(3.75,-1.6,D+2.55),.33,22,.5) if False else None
    festoon((-13,-1,3.9),(-8.2,-3.2,4.3),.5,10,1.0); festoon((13.5,-.5,4.0),(8.4,-2.6,4.5),.5,10,1.0)
    # tents behind
    mud(-10,9,5,3,.22,60); mud(10.5,10,5.5,3,.22,60); mud(0,16,9,4,.2,60)
    for x,y,r,h,col,glow in ((-9.6,8.0,1.35,2.5,CREAM,.55),(-12.6,11.5,1.5,2.7,TEAL,.3),(-6.8,13,1.2,2.2,PINK,.35),(9.3,8.5,1.45,2.6,CREAM,.5),(12.8,12,1.4,2.5,PINK,.3),(7,15,1.1,2.1,TEAL,.35)):
        bell_tent(x,y,r,h,col,glow)
    # boardwalk from the camera side
    a=Vector((-5.4,-10.4,.16)); b=Vector((-2.2,-1.9,.3)); d=b-a; ang=math.atan2(d.y,d.x)
    for i in range(34):
        p=a.lerp(b,i/33)
        box((.23,1.15+random.uniform(-.08,.08),.055),(p.x,p.y,p.z+random.uniform(-.012,.012)),paint((.17,.095,.05),.95,.55,(14,1.5,14)),.01,(0,0,ang+random.uniform(-.035,.035)))
    for i in range(0,34,5):
        p=a.lerp(b,i/33)
        for k in (-.62,.62):
            cyl(.06,(p.x-math.sin(ang)*k,p.y+math.cos(ang)*k,-.2),(p.x-math.sin(ang)*k,p.y+math.cos(ang)*k,p.z+.02),paint((.06,.035,.025),1,.7),12)
    cyl(.075,(-8.6,-7.0,-.2),(-8.45,-7.1,3.3),wood,14,r2=.055)
    festoon((-8.45,-7.1,3.3),(-3.9,-1.45,zb+.0),.75,12,1.5)
    festoon((-8.45,-7.1,3.3),(-7.2,-13.6,3.0),.35,7,1.5)
    q=a.lerp(b,.07)
    mug((q.x+.3,q.y,q.z+.03),1.6,CREAM)
    mug((q.x-.05,q.y+.3,q.z+.03),1.6,TEAL,2.4)
    festoon((-8.9,-10.6,3.35),(-4.6,-12.2,3.55),.28,7,.8)
    # working clutter: cables, crates, a leaning painted board, bunting
    black=flat((.008,.008,.009),.4)
    for x0,x1,yy in ((-4.9,-1.6,-1.62),(4.9,1.7,-1.62),(-1.5,.8,-1.66)):
        pts=[(x0+(x1-x0)*t/40,yy+mnoise.noise(Vector((t*.3,x0,0)))*.12,D+.05-.62*math.sin(math.pi*t/40)*(.6+.4*abs(mnoise.noise(Vector((x0,t*.1,3)))))) for t in range(41)]
        tube(pts,.018,black,2)
    for x,y,z,a in ((3.3,-1.15,D+.22,.2),(3.35,-1.15,D+.57,-.15),(-3.3,-1.1,D+.22,-.3)):
        for k in (-.13,0,.13):
            box((.62,.42,.1),(x,y,z+k),paint((.3,.18,.08),.9,.7,(14,14,1.5)),.012,(0,0,a))
    a0=Vector((-3.9,-1.6,D+3.5)); 
    for p0,p1 in (((-8.2,-3.2,3.4),(-3.9,-1.6,3.2)),((3.9,-1.6,3.2),(8.4,-2.6,3.5))):
        p0,p1=Vector(p0),Vector(p1); pts=[]
        for i in range(31):
            u=i/30; p=p0.lerp(p1,u); p.z-=.6*4*u*(1-u); pts.append(tuple(p))
        tube(pts,.008,flat((.2,.14,.1),.8),2)
        for i in range(1,30,2):
            p=Vector(pts[i]); q_=Vector(pts[i+1]); m_=(p+q_)/2
            mesh('flag',[tuple(p),tuple(q_),(m_.x+random.uniform(-.06,.06),m_.y+random.uniform(-.12,.02),m_.z-.34)],[(0,1,2)],cloth([PINK,LIME,CREAM,TEAL][(i//2)%4]),False)
    # marsh
    tufts=[tuft_mesh(f't{i}',150,.55,.09,lin('#2C3A24') if i%2 else lin('#4A3A1E'),lin('#B08A4A') if i%3 else lin('#7E6A8C')) for i in range(5)]
    banks=[(-5.6,-6.6,2.3,1.1,.13),(5.9,-7.3,2.4,1.0,.12),(-9.5,-1.5,2.8,1.7,.2),(9.8,-1.2,2.8,1.8,.2),(-1.2,-8.6,2.0,1.1,.11),(-3.1,-11.2,1.1,.6,.09),(-7.8,-8.6,1.6,1.0,.12),(1.8,-5.4,1.2,.6,.07),(-3.5,5,4,1.6,.16),(4.5,5.5,4,1.5,.16)]
    for cx,cy,rx,ry,h in banks:
        mud(cx,cy,rx,ry,h)
        for _ in range(int(rx*ry*16)):
            a=random.random()*6.28; r=random.random()**.6
            x=cx+math.cos(a)*r*rx*.82; y=cy+math.sin(a)*r*ry*.82
            place(random.choice(tufts),(x,y,h*(1-r*r)*.8-.02),random.uniform(.28,.8),random.random()*6.28)
    for _ in range(420):  # far reed line
        x=random.uniform(-45,45); y=random.uniform(19,34)
        place(random.choice(tufts),(x,y,-.05),random.uniform(1.0,2.2),random.random()*6.28)
    post=paint((.06,.035,.025),1,.7)
    for i in range(15):  # groyne posts
        x=-8.0+i*.34+random.uniform(-.06,.06); y=-4.8-i*.36
        if i<9: cyl(.065,(x+1.6,y,-.2),(x+1.6+random.uniform(-.04,.04),y,random.uniform(.16,.46)),post,12)
    if W>=H:
        camera((-7.2,-14.6,1.3),(-1.75,-.6,2.0),36,1.6,14.6,shift_y=.05)
    else:
        camera((-4.6,-20.5,1.5),(-.2,-.6,2.1),31,1.4,20.6,shift_y=.16)
    sc.view_settings.exposure=.5

# ---------- the woven wristband ----------
def motif(rows, text_):
    """One repeat of the jacquard pattern as colour names, [pick][warp end]."""
    cu=bpy.data.curves.new('m','FONT'); cu.body=text_; cu.font=font('anybody',wdth=108,wght=850); cu.size=1.0; cu.space_character=1.12
    o=link(bpy.data.objects.new('m',cu)); bpy.context.view_layer.update()
    me=o.to_mesh(); tris=[]; me.calc_loop_triangles()
    for t in me.loop_triangles: tris.append([(me.vertices[i].co.x,me.vertices[i].co.y) for i in t.vertices])
    xs=[p[0] for t in tris for p in t]; ys=[p[1] for t in tris for p in t]
    x0,y0,y1=min(xs),min(ys),max(ys); tall=rows-12; cell=(y1-y0)/tall; cols=int((max(xs)-x0)/cell*1.35)+24
    def inside(px,py):
        for (ax,ay),(bx,by),(cx,cy) in tris:
            d1=(px-bx)*(ay-by)-(ax-bx)*(py-by); d2=(px-cx)*(by-cy)-(bx-cx)*(py-cy); d3=(px-ax)*(cy-ay)-(cx-ax)*(py-ay)
            if not ((d1<0 or d2<0 or d3<0) and (d1>0 or d2>0 or d3>0)): return True
        return False
    boxes=[(min(p[0] for p in t),max(p[0] for p in t),t) for t in tris]
    grid=[]
    for k in range(cols):
        px=x0+(k-8+.5)*cell/1.35; near=[t for lo,hi,t in boxes if lo-1e-6<=px<=hi+1e-6]
        col=[]
        for j in range(rows):
            c_='violet'
            if j in (0,1,rows-1,rows-2): c_='pink'
            elif j in (3,rows-4): c_='lime' if (k//3)%2 else 'teal'
            elif 6<=j<rows-6:
                py=y0+(j-6+.5)*cell; tris_,tris=tris,near
                if inside(px,py): c_='cream'
                tris=tris_
            col.append(c_)
        grid.append(col)
    for k in range(cols-10,cols-2):   # a pink diamond between repeats
        for j in range(6,rows-6):
            if abs(k-(cols-6))/4+abs(j-(rows-1)/2)/((rows-12)/2)<=1: grid[k][j]='pink'
    bpy.data.objects.remove(o); return grid

def thread_mat():
    if 'thread' in _cache: return _cache['thread']
    g=M('thread'); at=g.t.nodes.new('ShaderNodeAttribute'); at.attribute_name='col'
    v=g.coords((1,1,1))
    ply=g.noise(v,60,3,.6)
    g.l(g.mix(g.math('MULTIPLY',g.math('SUBTRACT',ply,.3),1.8,True),g.mix(.5,at.outputs['Color'],(0,0,0)),at.outputs['Color']),g.b.inputs['Base Color'])
    g.set(Roughness=.62, Sheen_Weight=.25, Sheen_Roughness=.3); g.bump(ply,.6,.012)
    _cache['thread']=g.m; return g.m
INK={'violet':lin('#2B0F54'),'pink':PINK,'lime':lin('#A4E82E'),'cream':CREAM,'teal':TEAL}

def threads(name, paths, sides=7):
    V=[]; F=[]; C=[]
    for pts,rads,cols in paths:
        n=len(pts); base=len(V); up=Vector((0,0,1))
        for i,p in enumerate(pts):
            t=(pts[min(i+1,n-1)]-pts[max(i-1,0)]).normalized(); a=t.cross(up)
            if a.length<1e-5: a=t.cross(Vector((0,1,0)))
            a.normalize(); b=a.cross(t)
            for q in range(sides):
                an=2*math.pi*q/sides+i*.55; rr=rads[i]*(1+.14*math.cos(2*math.pi*q/sides*2))
                V.append(tuple(p+a*math.cos(an)*rr+b*math.sin(an)*rr)); C.append(cols[i])
        for i in range(n-1):
            for q in range(sides):
                x=base+i*sides+q; y=base+i*sides+(q+1)%sides; F.append((x,y,y+sides,x+sides))
    o=mesh(name,V,F,thread_mat()); at=o.data.color_attributes.new('col','FLOAT_COLOR','POINT')
    for i,c_ in enumerate(C): at.data[i].color=(*c_,1)
    return o

def band(path, length, width=1.5, rows=34, pattern='SALTMARSH NOISE', offset=0, fray=True):
    """path(s) gives centre, across and normal at arc length s."""
    grid=motif(rows,pattern); ends=rows; dw=width/ends; pick=dw*1.05; npick=int(length/pick); sub=4
    paths=[]; fuzz=[]
    for j in range(ends):
        pts=[]; rads=[]; cols=[]
        v=(j+.5)*dw-width/2
        for i in range(npick*sub):
            s_=i/sub*pick; c_,ac,nm=path(s_); k=i//sub; t=(i%sub+.5)/sub
            over=1 if (k+j)%2==0 else -1
            col=grid[(k+offset)%len(grid)][j]
            hump=math.sin(math.pi*t)**.6
            lift=over*dw*.16+dw*.34*hump
            wob=mnoise.noise(Vector((s_*3,j*7.1,0)))*dw*.12
            pts.append(c_+ac*(v+wob)+nm*lift)
            rads.append(dw*(.47+.16*hump)); cols.append(INK[col])
            if random.random()<.06:
                d=Vector((random.gauss(0,1),random.gauss(0,1),random.gauss(.8,.5))).normalized()
                p0=pts[-1]+nm*dw*.45; L=random.uniform(.03,.11)
                fuzz.append(([p0,p0+d*L*.5+Vector((random.gauss(0,.01),random.gauss(0,.01),0)),p0+d*L],[.0022,.0018,.0008],[tuple(min(1,x*1.25+.04) for x in INK[col])]*3))
        paths.append((pts,rads,cols))
    threads('band',paths); threads('fuzz',fuzz,3)

def wood_table(z=0):
    for i,col in enumerate([TEAL,TEAL,lin('#0A8C92'),TEAL,lin('#0A8C92'),TEAL,TEAL]):
        box((40,2.55,.5),(0,-7.8+i*2.6,z-.25),paint(col,.62,.42,(.5,5,5)),.06,seg=3)

def bandshot():
    dusk_sky(.55)
    def path(s_):
        x=-8+s_
        y=.9*math.sin(x*.55+.4)-.15*x
        dy=.9*.55*math.cos(x*.55+.4)-.15
        T=Vector((1,dy,0)).normalized(); ac=Vector((-T.y,T.x,0))
        tw=.55*math.exp(-((x-3.2)/1.4)**2)
        z=.16+.5*math.exp(-((x-3.2)/1.5)**2)
        nm=Vector((0,0,1))*math.cos(tw)-ac*math.sin(tw); ac2=ac*math.cos(tw)+Vector((0,0,1))*math.sin(tw)
        return Vector((x,y,z)),ac2,nm
    band(path,17,2.3,40,offset=8)
    wood_table(0)
    # crimp clasp and frayed tassel
    def at_(x): return path(x+8)
    c_,ac,nm=at_(-3.4)
    T=ac.cross(nm)
    for k in (-.22,.22):
        ring=[c_+T*k+ac*(1.32*math.cos(a))+nm*(.06+.30*math.sin(a)) for a in [i/40*2*math.pi for i in range(41)]]
        tube([tuple(p) for p in ring],.11,flat((.65,.55,.36),.28,1,bumps=.2,scale=9),6)
    ring=[(c_+ac*(1.32*math.cos(a))+nm*(.06+.30*math.sin(a))) for a in [i/40*2*math.pi for i in range(40)]]
    V=[tuple(p+T*k) for k in (-.2,.2) for p in ring]; F=[(i,(i+1)%40,(i+1)%40+40,i+40) for i in range(40)]
    mesh('clasp',V,F,flat((.65,.55,.36),.34,1,bumps=.35,scale=5))
    mug((5.2,3.6,0),34,CREAM,-2.2)
    area((-6,-3,5),(0,0,0),3,3,650,(1,.72,.52)); area((7,4,3),(1,0,0),2,5,520,(1,.3,.62)); area((0,7,4),(0,0,0),8,1,260,(.5,.6,1))
    for _ in range(26):
        p=(random.uniform(-6,16),random.uniform(9,20),random.uniform(.6,5))
        bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=2,radius=.14); me=bpy.data.meshes.new('b'); bm.to_mesh(me); bm.free(); me.materials.append(flat((1,.4,.1),.3,emit=(1,.42,.1),strength=14))
        link(bpy.data.objects.new('b',me)).location=p
    camera((-3.0,-7.4,6.0),(-.3,.15,.2),52 if W>=H else 50,.11,9.4)
    sc.view_settings.exposure=.1

def strip():
    """Flat, seamless repeat of the band for the wristband marquee."""
    pattern='SALTMARSH NOISE'; rows=28; width=1.0; dw=width/rows; n=len(motif(rows,pattern)); L=n*dw*1.05
    band(lambda s_:(Vector((s_-L*.25,0,0)),Vector((0,1,0)),Vector((0,0,1))),L*1.5,width,rows,pattern,offset=int(-n*.25)%n)
    box((L*3,3,.1),(L*.5,0,-.08),flat(VIOLET,.9),0)
    area((-L*.3,-2,3),(L*.3,0,0),L,1,190,(1,.93,.85)); area((L,2,2),(L*.5,0,0),L,.6,90,(.7,.75,1))
    wd=bpy.data.worlds.new('w'); sc.world=wd; wd.use_nodes=True; bg=wd.node_tree.nodes['Background']; bg.inputs[0].default_value=(.6,.56,.6,1); bg.inputs[1].default_value=.6
    # two lamps a period apart keep the lighting tileable
    cam=bpy.data.cameras.new('c'); o=link(bpy.data.objects.new('c',cam)); sc.camera=o; cam.type='ORTHO'; cam.ortho_scale=L; o.location=(L/2,0,5); sc.render.resolution_y=int(W*width*.94/L)
    sc.view_settings.view_transform='Standard'; sc.view_settings.look='None'

# ---------- painted signposts ----------
def signs():
    dusk_sky(1.0); water(200)
    F1=font('anybody',wdth=82,wght=900); F2=font('anybody',wdth=110,wght=750)
    wood=paint((.13,.07,.035),.95,.65)
    cyl(.13,(0,0,-.3),(0,0,4.15),wood,18,r2=.11)
    cyl(.17,(0,0,4.15),(0,0,4.27),paint(LIME,.4),24); 
    rows=[(3.82,'THE CREEK','4 min',PINK,CREAM,1,-.12,.025),(3.33,'THE SLUICE','7 min',LIME,VIOLET,-1,.18,-.04),(2.84,'SAMPHIRE TENT','2 min',CREAM,VIOLET,1,.10,.02),(2.35,'MUGS + SOUP','1 min',TEAL,CREAM,-1,-.1,.035),(1.86,'HIGH TIDE 21:40','',VIOLET,LIME,1,.05,-.02)]
    for z,label,mins,bg,fg,d,yaw,tilt in rows:
        L=2.3; h=.40
        pts=[(0,-h/2),(L-.28,-h/2),(L,0),(L-.28,h/2),(0,h/2)]
        V=[]; 
        for yy in (-.045,.045): V+= [(d*x,yy,zz) for x,zz in pts]
        F=[(0,1,2,3,4),(5,6,7,8,9)]+[(i,(i+1)%5,(i+1)%5+5,i+5) for i in range(5)]
        o=mesh('arm',V,F,paint(bg,.42,.45,(1.5,14,14)),False); bv=o.modifiers.new('b','BEVEL'); bv.width=.012; bv.segments=2
        o.location=(-d*.25,-.15,z); o.rotation_euler=(0,tilt,yaw)
        R=o.rotation_euler.to_matrix()
        def put(t_,size,lx,al,wd_,fnt):
            p=Vector(o.location)+R@Vector((lx,-.056,0))
            text(t_,size,p,paint(fg,.22,.4),fnt,(math.pi/2,tilt,yaw),.004,.001,al,wd_)
        start=.34 if d>0 else -(L-.28)-.14
        put(label,.24,start,'LEFT',1.42 if mins else 1.8,F1)
        if mins: put(mins,.15,start+1.55,'LEFT',.4,F2)
        for lx in (.2,):
            p=Vector(o.location)+R@Vector((d*lx,-.05,0)); cyl(.022,tuple(p),tuple(p+R@Vector((0,-.025,0))),flat((.2,.16,.12),.4,1),12)
    mud(.2,.3,2.4,1.6,.2)
    tufts=[tuft_mesh(f't{i}',150,.55,.09,lin('#2C3A24') if i%2 else lin('#4A3A1E'),lin('#B08A4A') if i%3 else lin('#7E6A8C')) for i in range(5)]
    for cx,cy,rx,ry,h,n in ((.2,.3,2.2,1.4,.18,90),(-3.6,-2.2,1.6,.9,.1,30),(3.8,-1.4,1.6,1.0,.1,30),(-6,9,4,2,.2,90),(6,12,5,2,.2,100)):
        if cx!=.2: mud(cx,cy,rx,ry,h,60)
        for _ in range(n):
            a=random.random()*6.28; q=random.random()**.6
            place(random.choice(tufts),(cx+math.cos(a)*q*rx*.85,cy+math.sin(a)*q*ry*.85,h*(1-q*q)*.8-.02),random.uniform(.35,.95),random.random()*6.28)
    for _ in range(380):
        place(random.choice(tufts),(random.uniform(-40,40),random.uniform(26,45),-.05),random.uniform(1.2,2.4),random.random()*6.28)
    # the stage lights far off, out of focus
    festoon((-12,8,4.2),(-.0,13,4.4),1.0,22,3); festoon((0,13,4.4),(13,9,4.0),1.0,22,3)
    for x,y,col in ((-7,18,CREAM),(8.5,20,PINK),(11,16,TEAL)): bell_tent(x,y,1.6,2.8,col,.6)
    speaker(5.2,12,.1,1.1,.8,.8); speaker(5.2,12,.93,1,.8,.75)
    area((-5,-6,4.5),(0,0,2.8),2.5,2,420,(1,.62,.42)); area((6,-3,2),(0,0,2.5),1,3,160,(.45,.55,1))
    camera((-1.5,-7.0,1.75),(.05,0,2.55),56 if W>=H else 46,.5,7.1)
    sc.view_settings.exposure=.3

SHOTS={'hero':hero,'band':bandshot,'strip':strip,'signs':signs}
SHOTS[SHOT]()
sc.render.image_settings.file_format='PNG'; sc.render.filepath=os.path.abspath(OUT)
bpy.ops.render.render(write_still=True)
