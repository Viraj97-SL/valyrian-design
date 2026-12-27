import bpy, bmesh, math, random, sys, os
from mathutils import Vector
random.seed(3)
OUT=os.path.abspath(sys.argv[1])
def reset(res,scale):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
    sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=48; sc.cycles.use_denoising=True
    sc.render.resolution_x=sc.render.resolution_y=res; sc.render.film_transparent=True
    sc.view_settings.view_transform='AgX'
    try: sc.view_settings.look='AgX - Medium High Contrast'
    except Exception: pass
    cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=scale; co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co
    co.location=(0,-2.2,7); co.rotation_euler=(math.atan2(2.2,7),0,0)
    def sun(d,e,col,ang):
        l=bpy.data.lights.new('s','SUN'); l.energy=e; l.color=col; l.angle=ang; o=bpy.data.objects.new('s',l); sc.collection.objects.link(o); o.rotation_euler=Vector(d).to_track_quat('Z','Y').to_euler()
    sun((-.55,.55,.62),3.4,(1,.93,.82),.35); sun((.8,-.1,.5),.7,(.75,.83,1),.8)
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; b=w.node_tree.nodes['Background']; b.inputs[0].default_value=(.6,.55,.5,1); b.inputs[1].default_value=.45
    def area(loc,size,p):
        l=bpy.data.lights.new('a','AREA'); l.size=size; l.energy=p; o=bpy.data.objects.new('a',l); sc.collection.objects.link(o); o.location=loc; o.rotation_euler=Vector(loc).to_track_quat('Z','Y').to_euler()
    area((-2.5,2,3),2.2,60)
    return sc
def mat(name,col,rough=.4,metal=0,noise=0,bump=0,scale=12,coat=0,col2=None,sss=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; t=m.node_tree; b=t.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal; b.inputs['Coat Weight'].default_value=coat
    tc=t.nodes.new('ShaderNodeTexCoord'); n=t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=8; t.links.new(tc.outputs['Object'],n.inputs['Vector'])
    if col2:
        r=t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.38; r.color_ramp.elements[0].color=(*col,1); r.color_ramp.elements[1].position=.66; r.color_ramp.elements[1].color=(*col2,1); t.links.new(n.outputs[0],r.inputs[0]); t.links.new(r.outputs[0],b.inputs['Base Color'])
    if bump:
        bp=t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=.03; t.links.new(n.outputs[0],bp.inputs['Height']); t.links.new(bp.outputs[0],b.inputs['Normal'])
    return m
def link(o,m,bevel=0,seg=4,smooth=True):
    o.data.materials.append(m)
    if bevel:
        md=o.modifiers.new('b','BEVEL'); md.width=bevel; md.segments=seg; md.limit_method='ANGLE'
    if smooth:
        for p in o.data.polygons: p.use_smooth=True
        o.data.set_sharp_from_angle(angle=math.radians(45))
    return o
def box(loc,dim,m,bevel=.05,rz=0,rx=0,ry=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc); o=bpy.context.object; o.scale=dim; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); o.rotation_euler=(rx,ry,rz); return link(o,m,bevel)
def mesh(name,verts,faces,m):
    me=bpy.data.meshes.new(name); me.from_pydata(verts,[],faces); me.update(); o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o); return link(o,m)
def revolve(prof,m,loc=(0,0,0),sx=1,sy=1,rz=0,seg=96,lump=0,flute=0):
    V=[];F=[]
    for i,(r,z) in enumerate(prof):
        for j in range(seg):
            a=j/seg*2*math.pi; k=1+flute*math.cos(a*24)*min(1,r*3)
            V.append((r*k*sx*math.cos(a)+random.uniform(-lump,lump),r*k*sy*math.sin(a)+random.uniform(-lump,lump),z))
    for i in range(len(prof)-1):
        for j in range(seg):
            a=i*seg+j; b=i*seg+(j+1)%seg; F.append((a,b,b+seg,a+seg))
    F.append(tuple(range((len(prof)-1)*seg,len(prof)*seg)))
    o=mesh('r',V,F,m); o.location=loc; o.rotation_euler.z=rz; return o
def tube(pts,r,m):
    c=bpy.data.curves.new('c','CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=4; c.use_fill_caps=True; s=c.splines.new('POLY'); s.points.add(len(pts)-1)
    for i,p in enumerate(pts): s.points[i].co=(*p,1); s.points[i].radius=.55+.45*math.sin(math.pi*(i+.5)/len(pts))
    o=bpy.data.objects.new('c',c); bpy.context.scene.collection.objects.link(o); c.materials.append(m)
def crumbs(n,R,z,m,s):
    for _ in range(n):
        a=random.random()*6.283; r=R*math.sqrt(random.random())
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=s*random.uniform(.5,1.4),location=(r*math.cos(a),r*math.sin(a),z(r))); link(bpy.context.object,m,smooth=False)
def save(sc,name):
    sc.render.filepath=f'{OUT}/{name}.png'; bpy.ops.render.render(write_still=True)

DARK=((.040,.012,.005),.22); MILK=((.16,.058,.022),.26); WHITE=((.72,.55,.30),.3)
def choc(kind):
    sc=reset(320,2.5); d=mat('d',*DARK,noise=1,bump=.04,coat=.3); mk=mat('m',*MILK,bump=.04,coat=.3); wh=mat('w',*WHITE,bump=.05); gold=mat('g',(.95,.62,.2),.22,1,bump=.3,scale=30)
    if kind=='swirl':   # ganache dome with a piped line
        prof=[(.86,0),(.9,.08),(.88,.34),(.80,.55),(.62,.70),(.34,.79),(.001,.82)]
        revolve(prof,d,lump=.002)
        pts=[]
        for i in range(120):
            t=i/119; x=-.72+1.44*t; y=.16*math.sin(t*19)
            rr=math.hypot(x,y); zz=float(__import__('numpy').interp(rr,[p[0] for p in prof][::-1],[p[1] for p in prof][::-1])); pts.append((x,y,zz+.025))
        tube(pts,.05,mk)
    if kind=='square':  # praline with a gold leaf flake
        box((0,0,.3),(1.55,1.55,.6),mk,.16)
        V=[];F=[];n=9
        for i in range(n):
            for j in range(n):
                V.append((.12+(i/(n-1)-.5)*.52+random.uniform(-.04,.04),.14+(j/(n-1)-.5)*.42+random.uniform(-.04,.04),.605+random.random()*.03))
        for i in range(n-1):
            for j in range(n-1):
                if (i in(0,n-2) or j in(0,n-2)) and random.random()<.4: continue
                F.append((i*n+j,(i+1)*n+j,(i+1)*n+j+1,i*n+j+1))
        mesh('leaf',V,F,gold)
    if kind=='truffle': # cocoa-dusted
        m=mat('c',(.09,.032,.012),.92,bump=1,scale=22,col2=(.17,.07,.028))
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=6,radius=.82,location=(0,0,.68)); o=bpy.context.object
        from mathutils import noise as N
        for v in o.data.vertices: v.co*=1+.07*N.noise(v.co*2.6)+.025*N.noise(v.co*9)
        link(o,m); crumbs(900,.86,lambda r:.68+math.sqrt(max(0,.82**2-r*r)),m,.012)
    if kind=='oval':    # white shell with dark stripes
        prof=[(.86,0),(.9,.12),(.84,.36),(.64,.55),(.35,.64),(.001,.67)]
        revolve(prof,wh,sx=1.12,sy=.72,rz=.5)
        import numpy as np
        for k in range(-3,4):
            pts=[]
            for i in range(30):
                t=i/29*2-1; x=k*.2+t*.09; y=t*.56*math.sqrt(max(0,1-(k*.27)**2))
                rr=math.hypot(x/1.12,y/.72)
                if rr<.9:
                    zz=float(np.interp(rr,[p[0] for p in prof][::-1],[p[1] for p in prof][::-1]))
                    pts.append((x*math.cos(.5)-y*math.sin(.5),x*math.sin(.5)+y*math.cos(.5),zz+.008))
            if len(pts)>3: tube(pts,.028,d)
    if kind=='cup':     # fluted cup with chopped nuts
        revolve([(.66,0),(.86,.52),(.82,.53),(.78,.47)],gold,flute=.035,seg=192)
        revolve([(.79,.42),(.66,.50),(.001,.53)],d,lump=.002)
        nut=mat('n',(.42,.22,.07),.55,bump=.5,col2=(.62,.40,.17))
        for _ in range(15):
            a=random.random()*6.283; r=.42*math.sqrt(random.random())
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=random.uniform(.08,.14),location=(r*math.cos(a),r*math.sin(a),.57)); o=bpy.context.object
            for v in o.data.vertices: v.co*=random.uniform(.75,1.25)
            o.scale.z=.6; link(o,nut,smooth=False)
    if kind=='bar':     # moulded tablet
        box((0,0,.12),(1.7,1.7,.24),d,.05)
        for i in range(3):
            for j in range(3): box(((i-1)*.53,(j-1)*.53,.27),(.47,.47,.14),d,.06)
    save(sc,'c-'+kind)

def sorts(name,chars,seed):
    random.seed(seed); sc=reset(320,3.3)
    lead=mat('l',(.33,.34,.35),.38,1,bump=.25,scale=30,col2=(.14,.145,.155))
    face=mat('f',(.62,.63,.64),.24,1,bump=.1,scale=50)
    brass=mat('b',(.80,.55,.22),.3,1,bump=.15,scale=40,col2=(.55,.33,.12))
    ink=mat('i',(.012,.012,.014),.28)
    n=len(chars)
    for i,ch in enumerate(chars):
        x=(i-(n-1)/2)*.82+random.uniform(-.03,.03); y=random.uniform(-.08,.08)+(.12 if i%2 else -.05); h=1.0+random.uniform(-.08,.08); rz=random.uniform(-.09,.09)
        box((x,y,h/2),(.74,.92,h),lead,.035,rz)
        cu=bpy.data.curves.new('t','FONT'); cu.body=ch; cu.align_x='CENTER'; cu.align_y='CENTER'; cu.size=.82; cu.extrude=.07; cu.bevel_depth=.012; cu.offset=.012
        o=bpy.data.objects.new('t',cu); sc.collection.objects.link(o); o.location=(x,y,h+.05); o.rotation_euler=(0,0,rz); o.scale.x=-1; cu.materials.append(face)
        box((x,y-.30,h-.16),(.76,.34,.06),ink,.01,rz) if False else None
    box((0,-.82,.14),(n*.82+.25,.09,.28),brass,.018,random.uniform(-.02,.02))
    save(sc,'s-'+name)

def tools(name):
    random.seed(sum(map(ord,name))); sc=reset(320,3.3)
    lead=mat('l',(.30,.31,.32),.4,1,bump=.25,scale=30,col2=(.13,.135,.145))
    brass=mat('b',(.80,.55,.22),.28,1,bump=.12,scale=40,col2=(.55,.33,.12))
    steel=mat('s',(.55,.56,.58),.3,1,bump=.08,scale=60,col2=(.34,.35,.37))
    wood=mat('w',(.22,.095,.03),.38,col2=(.40,.20,.075),scale=5,coat=.2)
    ink=mat('i',(.006,.006,.008),.18,coat=.5)
    rubber=mat('r',(.015,.015,.017),.3)
    def cyl(loc,r,d,m,rx=0,ry=0,rz=0,bev=.02):
        bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=d,location=loc,vertices=64); o=bpy.context.object; o.rotation_euler=(rx,ry,rz); return link(o,m,bev)
    if name=='stick':   # composing stick with a line set in it
        box((0,0,.08),(2.3,.72,.16),steel,.025,.22)
        c,s=math.cos(.22),math.sin(.22)
        def at(x,y,z): return (x*c-y*s,x*s+y*c,z)
        box(at(0,.32,.24),(2.3,.09,.30),steel,.02,.22); box(at(-1.12,0,.3),(.11,.72,.44),brass,.025,.22); box(at(.82,0,.3),(.14,.66,.4),brass,.03,.22)
        x=-.98
        for i in range(9):
            w=random.uniform(.13,.2); h=.56+random.uniform(-.015,.015); box(at(x+w/2,-.03,.16+h/2),(w-.012,.52,h),lead,.012,.22)
            box(at(x+w/2,-.03,.16+h+.025),(w*.55,.30,.05),steel,.008,.22); x+=w
    if name=='rules':   # brass rules and leads
        for i,(l,y,a) in enumerate([(2.3,.55,.05),(2.0,.2,-.02),(2.25,-.17,.03),(1.5,-.52,-.06)]):
            box((random.uniform(-.12,.12),y,.1),(l,.12 if i!=2 else .2,.2),brass if i!=2 else lead,.015,a+.18)
    if name=='brayer':
        cyl((0,.42,.36),.36,1.5,rubber,0,math.pi/2,0,.05)
        for sx in(-.86,.86): box((sx,.22,.36),(.09,.62,.14),steel,.03)
        box((0,-.1,.36),(1.8,.09,.11),steel,.03); cyl((0,-.3,.36),.09,.4,brass,math.pi/2)
        revolve([(.001,0),(.13,.02),(.17,.2),(.13,.55),(.19,.86),(.14,.98),(.001,1.0)],wood,seg=48).rotation_euler=(math.pi/2,0,0)
        o=bpy.context.scene.collection.objects[-1]; o.location=(0,-.45,.36)
    if name=='tin':     # an open ink tin and a palette knife
        revolve([(.82,0),(.86,.04),(.86,.5),(.89,.54),(.84,.57),(.79,.52),(.78,.3)],steel,loc=(-.2,.1,0))
        revolve([(.78,.28),(.7,.36),(.4,.39),(.001,.37)],ink,loc=(-.2,.1,0),lump=.012)
        box((.72,-.35,.62),(.2,1.25,.035),steel,.012,-.62); cyl((1.14,-.95,.64),.11,.6,wood,math.pi/2,0,-.62,.05)
    if name=='quoins':  # quoins and the key that locks a forme
        for x,y,a in[(-.62,.42,.3),(.18,.55,-.2),(-.3,-.2,1.2)]:
            box((x,y,.17),(.66,.3,.34),steel,.05,a); cyl((x,y,.35),.085,.05,ink,bev=.01)
        cyl((.62,-.3,.13),.09,1.3,steel,math.pi/2,0,-.5); box((.91,.24,.14),(.8,.17,.17),steel,.06,-.5); cyl((.33,-.82,.13),.12,.3,brass,math.pi/2,0,-.5)
    save(sc,'t-'+name)
what=sys.argv[2:] 
for k in what:
    if k.startswith('c-'): choc(k[2:])
    elif k.startswith('s-'): sorts(k[2:],{'a':['A','a','&'],'b':['7','2']}[k[2:]],1 if k=='s-a' else 2)
    else: tools(k[2:])
