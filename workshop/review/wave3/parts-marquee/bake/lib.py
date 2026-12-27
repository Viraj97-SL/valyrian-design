import bpy, bmesh, math, os, sys, random
from mathutils import Vector, noise
from PIL import Image, ImageDraw, ImageFont
FONTS=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../../../../plugins/valyrian-design/skills/design-library/fonts/')
argv=sys.argv[1:]
def arg(n,d): return type(d)(argv[argv.index('--'+n)+1]) if '--'+n in argv else d
W,SPP=arg('w',1200),arg('spp',96); H=W*3//4; OUT=arg('out','out.png')
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene; sc.render.engine='CYCLES'; c=sc.cycles; c.device='CPU'; c.samples=SPP; c.use_adaptive_sampling=True; c.adaptive_threshold=.02
c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.max_bounces=6; c.sample_clamp_indirect=4; c.caustics_reflective=False; c.caustics_refractive=False
sc.render.resolution_x=W; sc.render.resolution_y=H
sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'
def lin(h):
    h=h.lstrip('#'); f=lambda v: v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
    return tuple(f(int(h[i:i+2],16)/255) for i in (0,2,4))
class M:
    def __init__(s,name,color='#888888',rough=.5,metal=0):
        s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.b=s.t.nodes['Principled BSDF']
        s.set('Base Color',(*lin(color),1)); s.set('Roughness',rough); s.set('Metallic',metal)
    def set(s,k,v): s.b.inputs[k].default_value=v
    def n(s,k,**kw):
        x=s.t.nodes.new('ShaderNode'+k)
        for a,v in kw.items(): setattr(x,a,v)
        return x
    def l(s,a,b): s.t.links.new(a,b)
    def coords(s,scale=(1,1,1),kind='Object'):
        tc=s.n('TexCoord'); mp=s.n('Mapping'); s.l(tc.outputs[kind],mp.inputs[0]); mp.inputs['Scale'].default_value=scale; return mp.outputs[0]
    def noise(s,vec,scale,detail=4,rough=.55,dist=0):
        x=s.n('TexNoise'); s.l(vec,x.inputs['Vector']); x.inputs['Scale'].default_value=scale; x.inputs['Detail'].default_value=detail; x.inputs['Roughness'].default_value=rough; x.inputs['Distortion'].default_value=dist; return x.outputs[0]
    def ramp(s,f,stops):
        x=s.n('ValToRGB'); s.l(f,x.inputs[0]); e=x.color_ramp.elements
        while len(e)<len(stops): e.new(.5)
        for i,(p,col) in enumerate(stops): e[i].position=p; e[i].color=(*lin(col),1)
        return x.outputs[0]
    def bump(s,h,strength,dist,prev=None):
        x=s.n('Bump'); s.l(h,x.inputs['Height']); x.inputs['Strength'].default_value=strength; x.inputs['Distance'].default_value=dist
        if prev: s.l(prev,x.inputs['Normal'])
        s.l(x.outputs[0],s.b.inputs['Normal']); return x.outputs[0]
    def tex(s,path,noncolor=False,ext='CLIP'):
        x=s.n('TexImage'); x.image=bpy.data.images.load(path); x.extension=ext
        if noncolor: x.image.colorspace_settings.name='Non-Color'
        uv=s.n('UVMap'); s.l(uv.outputs[0],x.inputs[0]); return x
    def mix(s,fac,a,b,blend='MIX'):
        x=s.n('Mix',data_type='RGBA',blend_type=blend)
        for sock,v in ((0,fac),(6,a),(7,b)):
            if hasattr(v,'links'): s.l(v,x.inputs[sock])
            elif sock==0: x.inputs[0].default_value=v
            else: x.inputs[sock].default_value=(*lin(v),1)
        return x.outputs[2]
def obj(name,verts,faces,mat,uvs=None,smooth=True,sharp=40,sub=0,solid=0,bevel=0,parent=None):
    me=bpy.data.meshes.new(name); me.from_pydata(verts,[],faces); me.update()
    if uvs:
        u=me.uv_layers.new()
        for p in me.polygons:
            for li in p.loop_indices: u.data[li].uv=uvs[me.loops[li].vertex_index]
    o=bpy.data.objects.new(name,me); sc.collection.objects.link(o); me.materials.append(mat.m if isinstance(mat,M) else mat)
    if smooth:
        for p in me.polygons: p.use_smooth=True
        me.set_sharp_from_angle(angle=math.radians(sharp))
    if solid: md=o.modifiers.new('s','SOLIDIFY'); md.thickness=solid; md.offset=0
    if bevel: md=o.modifiers.new('b','BEVEL'); md.width=bevel; md.segments=3; md.limit_method='ANGLE'
    if sub: md=o.modifiers.new('d','SUBSURF'); md.levels=sub; md.render_levels=sub
    if parent: o.parent=parent
    return o
def grid(name,nx,ny,fn,mat,**kw):
    V=[];U=[];F=[]
    for j in range(ny+1):
        for i in range(nx+1):
            u,v=i/nx,j/ny; V.append(fn(u,v)); U.append((u,v))
    for j in range(ny):
        for i in range(nx):
            a=j*(nx+1)+i; F.append((a,a+1,a+nx+2,a+nx+1))
    return obj(name,V,F,mat,U,**kw)
def tube(name,pts,r,mat,seg=16,cap=True,parent=None):
    pts=[Vector(p) for p in pts]; V=[];F=[];U=[]; n=len(pts); prev=None; L=0
    for i,p in enumerate(pts):
        t=(pts[min(i+1,n-1)]-pts[max(i-1,0)]).normalized()
        if prev is None: a=t.orthogonal().normalized()
        else: a=(prev-t*prev.dot(t)).normalized()
        prev=a; b=t.cross(a)
        rr=r(i/(n-1)) if callable(r) else r
        for k in range(seg):
            q=2*math.pi*k/seg; V.append(p+a*math.cos(q)*rr+b*math.sin(q)*rr); U.append((k/seg,L))
        if i<n-1: L+=(pts[i+1]-p).length
    for i in range(n-1):
        for k in range(seg):
            x=i*seg+k; y=i*seg+(k+1)%seg; F.append((x,y,y+seg,x+seg))
    if cap: F.append(tuple(range(seg))[::-1]); F.append(tuple(range((n-1)*seg,n*seg)))
    return obj(name,V,F,mat,U,sharp=60,parent=parent)
def catmull(P,n=8):
    P=[Vector(p) for p in P]; Q=[P[0]]+P+[P[-1]]; out=[]
    for i in range(1,len(Q)-2):
        p0,p1,p2,p3=Q[i-1:i+3]
        for s in range(n):
            t=s/n; out.append(.5*((2*p1)+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t*t+(-p0+3*p1-3*p2+p3)*t**3))
    out.append(P[-1]); return out
def empty(loc=(0,0,0),rot=(0,0,0)):
    o=bpy.data.objects.new('e',None); sc.collection.objects.link(o); o.location=loc; o.rotation_euler=rot; return o
def aim(o,target): o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
def area(loc,target,sx,sy,power,color='#ffffff'):
    l=bpy.data.lights.new('a','AREA'); l.shape='RECTANGLE'; l.size=sx; l.size_y=sy; l.energy=power; l.color=lin(color)
    o=bpy.data.objects.new('a',l); sc.collection.objects.link(o); o.location=loc; aim(o,target); o.visible_camera=False; return o
def sun(direction,strength,color,angle=.5):
    l=bpy.data.lights.new('s','SUN'); l.energy=strength; l.color=lin(color); l.angle=math.radians(angle)
    o=bpy.data.objects.new('s',l); sc.collection.objects.link(o); o.rotation_euler=Vector(direction).to_track_quat('-Z','Y').to_euler(); return o
def world(color,strength=1):
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; b=w.node_tree.nodes['Background']; b.inputs[0].default_value=(*lin(color),1); b.inputs[1].default_value=strength
def camera(loc,target,lens=70,fstop=None,focus=None):
    cm=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',cm); sc.collection.objects.link(o); sc.camera=o; o.location=loc; aim(o,target); cm.lens=lens; cm.sensor_width=36
    if fstop: cm.dof.use_dof=True; cm.dof.aperture_fstop=fstop; cm.dof.focus_distance=(Vector(focus or target)-Vector(loc)).length
    return o
def font(name,size,wght=None):
    f=ImageFont.truetype(FONTS+name+'.woff2',size)
    if wght:
        try:
            ax=f.get_variation_axes(); f.set_variation_by_axes([wght if a.get('name') in (b'Weight','Weight') else a['default'] for a in ax])
        except Exception as e: print('var',e)
    return f
def text_c(d,x,y,s,f,fill,maxw=None,name=None):
    if maxw and d.textlength(s,font=f)>maxw:
        k=maxw/d.textlength(s,font=f); f=f.font_variant(size=int(f.size*k))
    d.text((x,y),s,font=f,fill=fill,anchor='mm')
def paper(name,path,rough=.85,bumpd=.0006,transl=None):
    m=M(name,rough=rough); t=m.tex(path); m.l(t.outputs[0],m.b.inputs['Base Color'])
    co=m.coords((1,1,1)); m.bump(m.noise(co,240,6,.65),.35,bumpd); m.set('Specular IOR Level',.25); return m
def render(): sc.render.filepath=os.path.abspath(OUT); bpy.ops.render.render(write_still=True)
