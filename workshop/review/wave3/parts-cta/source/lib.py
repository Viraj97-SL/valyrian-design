import bpy, bmesh, math, random, sys
from mathutils import Vector, Matrix
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
W,H=1440,900
argv=sys.argv[1:]
SPP=int(argv[argv.index('--spp')+1]) if '--spp' in argv else 48
SCALE=float(argv[argv.index('--scale')+1]) if '--scale' in argv else 1.0
def P(x,y,z=0): return Vector(((x-W/2)/100,(H/2-y)/100,z))
def lin(h):
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple(v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in c)

def setup(world=('#cfd6dc','#6b5d50'), strength=.55, exposure=0.0, look='AgX - Medium High Contrast'):
    sc.render.engine='CYCLES'; c=sc.cycles; c.samples=SPP; c.use_adaptive_sampling=True; c.adaptive_threshold=.02
    c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.max_bounces=5; c.transparent_max_bounces=12; c.sample_clamp_indirect=4
    sc.render.resolution_x=int(W*SCALE); sc.render.resolution_y=int(H*SCALE)
    sc.view_settings.view_transform='AgX'
    try: sc.view_settings.look=look
    except Exception as e: print(e)
    sc.view_settings.exposure=exposure
    wd=bpy.data.worlds.new('w'); sc.world=wd; wd.use_nodes=True; t=wd.node_tree; bg=t.nodes['Background']
    tc=t.nodes.new('ShaderNodeTexCoord'); sep=t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(tc.outputs['Generated'],sep.inputs[0])
    mr=t.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value=-.7; mr.inputs[2].default_value=.7; t.links.new(sep.outputs['Y'],mr.inputs[0])
    mx=t.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; t.links.new(mr.outputs[0],mx.inputs[0]); mx.inputs[6].default_value=(*lin(world[1]),1); mx.inputs[7].default_value=(*lin(world[0]),1)
    t.links.new(mx.outputs[2],bg.inputs[0]); bg.inputs[1].default_value=strength
    cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co
    cam.lens=135; cam.sensor_width=36; co.location=(0,0,14.4*135/36)
    return co

def sun(dirv, power=3.0, angle=2.0, color=(1,.93,.82)):
    l=bpy.data.lights.new('s','SUN'); l.energy=power; l.angle=math.radians(angle); l.color=color
    o=bpy.data.objects.new('s',l); sc.collection.objects.link(o); o.rotation_euler=(-Vector(dirv)).to_track_quat('-Z','Y').to_euler(); return o
def area(loc,size,power,color=(1,1,1),sy=None,target=(0,0,0)):
    l=bpy.data.lights.new('a','AREA'); l.shape='RECTANGLE'; l.size=size; l.size_y=sy or size; l.energy=power; l.color=color
    o=bpy.data.objects.new('a',l); sc.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=False; return o

class M:
    def __init__(s,name='m',color='#888888',rough=.5,metal=0.0,**kw):
        s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.b=s.t.nodes['Principled BSDF']
        s.b.inputs['Base Color'].default_value=(*lin(color),1); s.b.inputs['Roughness'].default_value=rough; s.b.inputs['Metallic'].default_value=metal
        for k,v in kw.items(): s.b.inputs[k.replace('_',' ')].default_value=v
    def n(s,k,**kw):
        x=s.t.nodes.new('ShaderNode'+k)
        for a,v in kw.items(): setattr(x,a,v)
        return x
    def l(s,a,b): s.t.links.new(a,b)
    def coords(s,scale=(1,1,1),rot=(0,0,0)):
        g=s.n('NewGeometry'); mp=s.n('Mapping'); s.l(g.outputs['Position'],mp.inputs[0]); mp.inputs['Scale'].default_value=scale; mp.inputs['Rotation'].default_value=rot; return mp.outputs[0]
    def noise(s,v,scale,detail=4,rough=.55,dist=0):
        x=s.n('TexNoise'); s.l(v,x.inputs['Vector']); x.inputs['Scale'].default_value=scale; x.inputs['Detail'].default_value=detail; x.inputs['Roughness'].default_value=rough; x.inputs['Distortion'].default_value=dist; return x.outputs[0]
    def ramp(s,f,stops):
        x=s.n('ValToRGB'); s.l(f,x.inputs[0]); e=x.color_ramp.elements
        while len(e)<len(stops): e.new(.5)
        for i,(p,c) in enumerate(stops): e[i].position=p; e[i].color=(*(lin(c) if isinstance(c,str) else c),1)
        return x.outputs[0]
    def color(s,sock): s.l(sock,s.b.inputs['Base Color'])
    def roughr(s,f,lo,hi,a=.3,b=.7):
        x=s.n('MapRange'); s.l(f,x.inputs[0]); x.inputs[1].default_value=a; x.inputs[2].default_value=b; x.inputs[3].default_value=lo; x.inputs[4].default_value=hi; s.l(x.outputs[0],s.b.inputs['Roughness'])
    def bump(s,h,strength,dist,prev=None):
        x=s.n('Bump'); s.l(h,x.inputs['Height']); x.inputs['Strength'].default_value=strength; x.inputs['Distance'].default_value=dist
        if prev: s.l(prev,x.inputs['Normal'])
        s.l(x.outputs[0],s.b.inputs['Normal']); return x.outputs[0]

def wood(dark,mid,light,along='x',rough=.42,scale=1.0,coat=.15):
    m=M('wood',mid,rough); sc_=(.12,1,1) if along=='x' else (1,.12,1)
    v=m.coords(sc_); a=m.noise(v,1.7*scale,6,.6,1.4); b=m.noise(v,22*scale,3,.6,.2)
    rg=m.n('Math',operation='SINE'); mu=m.n('Math',operation='MULTIPLY'); m.l(a,mu.inputs[0]); mu.inputs[1].default_value=38; m.l(mu.outputs[0],rg.inputs[0])
    mix=m.n('Math',operation='MULTIPLY_ADD'); m.l(rg.outputs[0],mix.inputs[0]); mix.inputs[1].default_value=.07; m.l(b,mix.inputs[2])
    m.color(m.ramp(mix.outputs[0],[(.32,dark),(.5,mid),(.72,light)])); m.roughr(b,rough-.1,rough+.14); m.bump(b,.25,.03)
    m.b.inputs['Coat Weight'].default_value=coat; m.b.inputs['Coat Roughness'].default_value=.25
    return m.m
def brass(rough=.24,col='#d9ab5c',dark='#8a6428',wear=1.0):
    m=M('brass',col,rough,1.0); v=m.coords(); a=m.noise(v,1.6,6,.68,.3); s=m.noise(m.coords((1,14,1)),9,2,.5)
    m.color(m.ramp(a,[(.36,dark if wear>.5 else col),(.55,col),(.75,'#ecc77e')])); m.roughr(a,rough+.18,rough-.08); m.bump(s,.12,.008); return m.m
def steel(rough=.2,col='#c9cbce'):
    m=M('steel',col,rough,1.0); a=m.noise(m.coords(),3,5,.6); m.roughr(a,rough-.06,rough+.1); return m.m
def paper(col='#f1ead9',rough=.86,grain=1.0):
    m=M('paper',col,rough,Specular_IOR_Level=.25); v=m.coords(); f=m.noise(v,26,5,.7); c=m.noise(v,.8,4,.55)
    base=lin(col); m.color(m.ramp(c,[(.3,tuple(x*.92 for x in base)),(.7,base)])); m.bump(f,.35*grain,.02); return m.m
def paint(col,rough=.38,brush=1.0,along='y',coat=.2):
    m=M('paint',col,rough,Coat_Weight=coat,Coat_Roughness=.3)
    s=(14,.8,1) if along=='y' else (.8,14,1); b=m.noise(m.coords(s),2.2,4,.6,.4); c=m.noise(m.coords(),.55,4,.6); f=m.noise(m.coords(),14,4,.6)
    base=lin(col); m.color(m.ramp(c,[(.32,tuple(x*.86 for x in base)),(.7,tuple(min(1,x*1.07) for x in base))]))
    n=m.bump(f,.12*brush,.02); m.bump(b,.35*brush,.03,n); m.roughr(f,rough-.08,rough+.1); return m.m
def plaster(col,rough=.92):
    m=M('plaster',col,rough,Specular_IOR_Level=.2); v=m.coords(); a=m.noise(v,.7,5,.6); f=m.noise(v,9,6,.7); g=m.noise(v,2.2,5,.6,.6)
    base=lin(col); m.color(m.ramp(a,[(.3,tuple(x*.9 for x in base)),(.7,base)])); n=m.bump(g,.35,.12); m.bump(f,.45,.05,n); return m.m
def leather(col,rough=.45):
    m=M('leather',col,rough); v=m.coords(); vor=m.n('TexVoronoi'); m.l(v,vor.inputs['Vector']); vor.inputs['Scale'].default_value=17
    f=m.noise(v,3,6,.65); base=lin(col); m.color(m.ramp(f,[(.3,tuple(x*.55 for x in base)),(.72,tuple(x*1.25 for x in base))])); m.bump(vor.outputs['Distance'],.5,.035); m.roughr(f,rough-.1,rough+.15); return m.m

def link(name,me,mat):
    o=bpy.data.objects.new(name,me); sc.collection.objects.link(o)
    if mat: me.materials.append(mat)
    return o
def smooth(o,ang=35):
    for p in o.data.polygons: p.use_smooth=True
    o.data.set_sharp_from_angle(angle=math.radians(ang))
def prism(pts,z0,z1,mat,bevel=.02,seg=3,name='p',holes=None):
    """pts: world xy outline, extruded from z0 to z1 with bevelled edges"""
    bm=bmesh.new(); vs=[bm.verts.new((p[0],p[1],z0)) for p in pts]; f=bm.faces.new(vs)
    r=bmesh.ops.extrude_face_region(bm,geom=[f]); bmesh.ops.translate(bm,vec=(0,0,z1-z0),verts=[v for v in r['geom'] if isinstance(v,bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o=link(name,me,mat)
    if bevel>0:
        md=o.modifiers.new('b','BEVEL'); md.width=bevel; md.segments=seg; md.limit_method='ANGLE'; md.angle_limit=math.radians(40); md.harden_normals=False
    smooth(o,40); return o
def rr(x,y,w,h,r,n=8):
    """rounded rect in px (top-left x,y) to world outline"""
    out=[]
    for cx,cy,a0 in ((x+w-r,y+r,90),(x+r,y+r,180),(x+r,y+h-r,270),(x+w-r,y+h-r,360)):
        for i in range(n+1):
            a=math.radians(a0-90+90*i/n+ (0))
            out.append((cx,cy,a))
    pts=[]
    corners=((x+w-r,y+r,0,90),(x+r,y+r,90,180),(x+r,y+h-r,180,270),(x+w-r,y+h-r,270,360))
    for cx,cy,a,b in corners:
        for i in range(n+1):
            t=math.radians(a+(b-a)*i/n); q=P(cx+r*math.cos(t),cy-r*math.sin(t)); pts.append((q.x,q.y))
    return pts
def box(x,y,w,h,z0,z1,mat,r=4,bevel=.04,name='box'): return prism(rr(x,y,w,h,max(r,.5)),z0,z1,mat,bevel,name=name)
def circle(x,y,r,n=64):
    c=P(x,y); return [(c.x+r/100*math.cos(2*math.pi*i/n),c.y+r/100*math.sin(2*math.pi*i/n)) for i in range(n)]
def disc(x,y,r,z0,z1,mat,bevel=.03,name='disc'): return prism(circle(x,y,r),z0,z1,mat,bevel,name=name)
def tube(points,radius,mat,cyclic=False,res=6,name='t',radii=None):
    cu=bpy.data.curves.new(name,'CURVE'); cu.dimensions='3D'; cu.bevel_depth=radius; cu.bevel_resolution=res; cu.use_fill_caps=True
    sp=cu.splines.new('POLY'); sp.points.add(len(points)-1)
    for i,p in enumerate(points):
        sp.points[i].co=(*p,1)
        if radii: sp.points[i].radius=radii[i]
    sp.use_cyclic_u=cyclic; o=bpy.data.objects.new(name,cu); sc.collection.objects.link(o); cu.materials.append(mat); return o
def sphere(p,r,mat,flat=1.0):
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=4,radius=r); me=bpy.data.meshes.new('s'); bm.to_mesh(me); bm.free()
    o=link('s',me,mat); o.location=p; o.scale=(1,1,flat); smooth(o,80); return o
def screw(x,y,z,r,mat,slot):
    s=disc(x,y,r,z,z+r/100*.45,mat,r/100*.35)
    a=random.random()*3.14; c=P(x,y,z+r/100*.47); d=Vector((math.cos(a),math.sin(a),0))*r/100*.75
    tube([c-d,c+d],r/100*.11,slot,res=3)
def grid(fn,nx,ny,mat,name='g'):
    bm=bmesh.new(); vs=[[bm.verts.new(fn(i/nx,j/ny)) for i in range(nx+1)] for j in range(ny+1)]
    for j in range(ny):
        for i in range(nx): bm.faces.new((vs[j][i],vs[j][i+1],vs[j+1][i+1],vs[j+1][i]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o=link(name,me,mat); smooth(o,60); return o
def blocker(pts,mat=None):
    o=prism(pts,0,.02,mat or M('gobo','#000000',1).m,0); o.visible_camera=False; o.visible_glossy=False; o.visible_diffuse=False; return o
def window_gobo(sundir,height=9.0,cx=720,cy=450,w=1500,h=900,bars=(2,2),bar=38,rot=-0.0):
    """window frame placed along the sun path so its shadow falls around (cx,cy)"""
    d=Vector(sundir).normalized(); off=d*(height/d.z); mat=M('gobo','#000000',1).m
    c=P(cx,cy); R=Matrix.Rotation(rot,4,'Z')
    def q(x,y,ww,hh):
        o=prism(rr(x,y,ww,hh,1,2),0,.02,mat,0); o.data.transform(Matrix.Translation(c)@R@Matrix.Translation(-c)); o.location=off; o.visible_camera=False; o.visible_glossy=False; return o
    x0,y0=cx-w/2,cy-h/2
    for i in range(bars[0]+1): q(x0+i*w/bars[0]-bar/2,y0-200,bar,h+400)
    for j in range(bars[1]+1): q(x0-200,y0+j*h/bars[1]-bar/2,w+400,bar)
    q(x0-900,y0-700,900-bar/2,h+1400); q(x0+w+bar/2,y0-700,900,h+1400); q(x0-200,y0-700,w+400,700-bar/2); q(x0-200,y0+h+bar/2,w+400,700)

def render(out):
    sc.render.image_settings.file_format='PNG'; sc.render.filepath=out; bpy.ops.render.render(write_still=True)

def canvas(w,h,scale=1.0,transparent=True):
    """reframe: the picture is w x h px (100 px = 1 unit), origin top left; transparent film for sprites"""
    global W,H
    W,H=w,h; co=sc.camera; co.data.sensor_fit='HORIZONTAL'; co.location=(0,0,w/100*135/36)
    sc.render.resolution_x=int(w*scale); sc.render.resolution_y=int(h*scale); sc.render.film_transparent=transparent
    sc.render.image_settings.color_mode='RGBA' if transparent else 'RGB'
def catcher(z=0):
    o=prism([(-30,-30),(30,-30),(30,30),(-30,30)],z-.02,z,M('c','#808080',1).m,0); o.is_shadow_catcher=True; return o
def render2(out):
    sc.render.image_settings.file_format='PNG'; sc.render.filepath=out; bpy.ops.render.render(write_still=True)
