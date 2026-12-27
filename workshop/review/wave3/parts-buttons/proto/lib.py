import bpy,bmesh,math,random,os,sys,json
from mathutils import Vector,noise as mn
from bpy_extras.object_utils import world_to_camera_view
DRAFT='--final' not in sys.argv
def start(seed=3,exposure=0.0):
    random.seed(seed); bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; sc.render.engine='CYCLES'; c=sc.cycles
    c.samples=20 if DRAFT else 96; c.use_adaptive_sampling=True; c.adaptive_threshold=.02; c.use_denoising=True; c.max_bounces=6; c.sample_clamp_indirect=4
    sc.render.resolution_x=600 if DRAFT else 1200; sc.render.resolution_y=450 if DRAFT else 900
    sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=exposure
    return sc
class Mat:
    def __init__(s,col=(.5,.5,.5),rough=.5,**kw):
        s.m=bpy.data.materials.new('m'); s.m.use_nodes=True; s.t=s.m.node_tree; s.b=s.t.nodes['Principled BSDF']
        s.set(Base_Color=(*col,1),Roughness=rough,**kw)
    def set(s,**kw):
        for k,v in kw.items(): s.b.inputs[k.replace('_',' ')].default_value=v
    def n(s,k): return s.t.nodes.new('ShaderNode'+k)
    def l(s,a,b): s.t.links.new(a,b)
    def vec(s,scale=(1,1,1),rot=(0,0,0),src='Object'):
        tc=s.n('TexCoord'); mp=s.n('Mapping'); s.l(tc.outputs[src],mp.inputs[0]); mp.inputs['Scale'].default_value=scale; mp.inputs['Rotation'].default_value=rot; return mp.outputs[0]
    def noise(s,scale,detail=4,rough=.55,vec=None,dist=0):
        x=s.n('TexNoise'); s.l(vec or s.vec(),x.inputs['Vector']); x.inputs['Scale'].default_value=scale; x.inputs['Detail'].default_value=detail; x.inputs['Roughness'].default_value=rough; x.inputs['Distortion'].default_value=dist; return x.outputs[0]
    def ramp(s,f,stops):
        x=s.n('ValToRGB'); s.l(f,x.inputs[0]); e=x.color_ramp.elements
        while len(e)<len(stops): e.new(.5)
        for i,(p,col) in enumerate(stops): e[i].position=p; e[i].color=(*col,1)
        return x.outputs[0]
    def math(s,op,a,b=None):
        x=s.n('Math'); x.operation=op
        for i,v in enumerate((a,b)):
            if v is None: continue
            if hasattr(v,'links'): s.l(v,x.inputs[i])
            else: x.inputs[i].default_value=v
        return x.outputs[0]
    def col(s,out): s.l(out,s.b.inputs['Base Color'])
    def bump(s,h,strength,dist):
        x=s.n('Bump'); s.l(h,x.inputs['Height']); x.inputs['Strength'].default_value=strength; x.inputs['Distance'].default_value=dist
        prev=s.b.inputs['Normal'].links
        if prev: s.l(prev[0].from_socket,x.inputs['Normal'])
        s.l(x.outputs[0],s.b.inputs['Normal'])
def link(o): bpy.context.scene.collection.objects.link(o); return o
def mesh(name,verts,faces,mat,smooth=True):
    me=bpy.data.meshes.new(name); me.from_pydata(verts,[],faces); me.update(); o=link(bpy.data.objects.new(name,me)); me.materials.append(mat.m)
    for p in me.polygons: p.use_smooth=smooth
    return o
def grid(name,nu,nv,f,mat,wrap=False):
    V=[f(i/(nu-1) if not wrap else i/nu,j/(nv-1)) for j in range(nv) for i in range(nu)]
    F=[(j*nu+i,j*nu+(i+1)%nu,(j+1)*nu+(i+1)%nu,(j+1)*nu+i) for j in range(nv-1) for i in range(nu if wrap else nu-1)]
    return mesh(name,V,F,mat)
def sweep(name,pts,rad,mat,seg=24,sx=1,sz=1,cap=True):
    """tube along pts; rad is a number or f(t); sx/sz squash the section"""
    n=len(pts); V=[]; up=Vector((0,0,1))
    for i,p in enumerate(pts):
        t=(Vector(pts[min(n-1,i+1)])-Vector(pts[max(0,i-1)])).normalized(); a=t.orthogonal() if abs(t.dot(up))>.98 else t.cross(up).normalized(); b=a.cross(t).normalized()
        r=rad(i/(n-1)) if callable(rad) else rad
        for j in range(seg):
            q=2*math.pi*j/seg; V.append(Vector(p)+a*math.cos(q)*r*sx+b*math.sin(q)*r*sz)
    F=[(i*seg+j,i*seg+(j+1)%seg,(i+1)*seg+(j+1)%seg,(i+1)*seg+j) for i in range(n-1) for j in range(seg)]
    if cap: F+= [tuple(range(seg))[::-1],tuple(range((n-1)*seg,n*seg))]
    o=mesh(name,V,F,mat); o.data.set_sharp_from_angle(angle=math.radians(50)); return o
def cr(P,n=12,closed=False):
    """Catmull-Rom through control points"""
    P=[Vector(p) for p in P]; m=len(P); out=[]
    for i in range(m if closed else m-1):
        g=lambda k:P[k%m] if closed else P[max(0,min(m-1,k))]
        a,b,c,d=g(i-1),g(i),g(i+1),g(i+2)
        for s in range(n):
            u=s/n; out.append(.5*((2*b)+(-a+c)*u+(2*a-5*b+4*c-d)*u*u+(-a+3*b-3*c+d)*u*u*u))
    out.append(out[0] if closed else P[-1]); return out
def box(name,size,loc,mat,bevel=.02,rot=(0,0,0),seg=3):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1)
    for v in bm.verts: v.co=Vector((v.co.x*size[0],v.co.y*size[1],v.co.z*size[2]))
    me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o=link(bpy.data.objects.new(name,me)); o.location=loc; o.rotation_euler=rot; me.materials.append(mat.m)
    if bevel:
        m=o.modifiers.new('b','BEVEL'); m.width=bevel; m.segments=seg
        for p in me.polygons: p.use_smooth=True
    return o
def area(loc,size,power,col=(1,1,1),target=(0,0,0),sy=None):
    l=bpy.data.lights.new('a','AREA'); l.size=size; l.energy=power; l.color=col
    if sy: l.shape='RECTANGLE'; l.size_y=sy
    o=link(bpy.data.objects.new('a',l)); o.location=loc; o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=False; return o
def world(col,strength):
    w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; bg=w.node_tree.nodes['Background']; bg.inputs[0].default_value=(*col,1); bg.inputs[1].default_value=strength
def camera(loc,target,lens,fstop=None,focus=None):
    c=bpy.data.cameras.new('c'); o=link(bpy.data.objects.new('c',c)); bpy.context.scene.camera=o; o.location=loc; o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); c.lens=lens
    if fstop: c.dof.use_dof=True; c.dof.aperture_fstop=fstop; c.dof.focus_distance=(Vector(focus or target)-Vector(loc)).length
    return o
def render(name,quads):
    """quads: {id: four world points TL,TR,BR,BL}; writes their pixel places for the live text"""
    sc=bpy.context.scene; bpy.context.view_layer.update(); W,H=1200,900
    out={}
    for k,q in quads.items():
        out[k]=[]
        for p in q:
            v=world_to_camera_view(sc,sc.camera,Vector(p)); out[k].append([round(v.x*W,1),round((1-v.y)*H,1)])
    json.dump(out,open(name+'.json','w')); sc.render.filepath=os.path.abspath(name+'.png'); bpy.ops.render.render(write_still=True)
def rect(cx,cy,z,w,h,a=0):
    c,s=math.cos(a),math.sin(a); return [(cx+x*c-y*s,cy+x*s+y*c,z) for x,y in ((-w/2,h/2),(w/2,h/2),(w/2,-h/2),(-w/2,-h/2))]

def shoot(path,border=None,scale=1.0,samples=None,transparent=False):
    """render the whole 1200x900 view, or only `border` (x0,y0,x1,y1 in those pixels, from the top left)"""
    sc=bpy.context.scene; r=sc.render; r.resolution_x=int(1200*scale); r.resolution_y=int(900*scale)
    r.use_border=bool(border); r.use_crop_to_border=bool(border)
    if border:
        x0,y0,x1,y1=border; r.border_min_x=x0/1200; r.border_max_x=x1/1200; r.border_min_y=1-y1/900; r.border_max_y=1-y0/900
    sc.cycles.samples=samples or (20 if DRAFT else 80); r.film_transparent=transparent; r.image_settings.color_mode='RGBA' if transparent else 'RGB'
    r.filepath=os.path.abspath(path); bpy.ops.render.render(write_still=True)
def pixels(pts):
    sc=bpy.context.scene; bpy.context.view_layer.update(); out=[]
    for p in pts:
        v=world_to_camera_view(sc,sc.camera,Vector(p)); out.append([round(v.x*1200,1),round((1-v.y)*900,1)])
    return out
def gone(objs):
    for o in objs:
        d=o.data; bpy.data.objects.remove(o)
def made(fn):
    before=set(bpy.context.scene.collection.objects); fn(); return [o for o in bpy.context.scene.collection.objects if o not in before]
ARG=[a for a in sys.argv[1:] if not a.startswith('-')]
def wanted(n): return [int(x) for x in ARG[0].split(',')] if ARG else range(n)
