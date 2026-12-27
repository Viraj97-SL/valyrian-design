import bpy, bmesh, math, sys, random
from mathutils import Vector
OUT = sys.argv[1]; only = sys.argv[2:] or ['roller','rule','tape']
random.seed(7)

def scene(w, h, scale, tilt=0.0, spp=64):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene; sc.render.engine='CYCLES'; c=sc.cycles; c.samples=spp; c.use_denoising=True
    sc.render.film_transparent=True; sc.render.resolution_x=w; sc.render.resolution_y=h
    sc.view_settings.view_transform='AgX'
    sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'
    cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=scale
    co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co
    d=10; co.location=(0,-d*math.sin(tilt),d*math.cos(tilt)); co.rotation_euler=(tilt,0,0)
    wd=bpy.data.worlds.new('w'); sc.world=wd; wd.use_nodes=True
    bg=wd.node_tree.nodes['Background']; bg.inputs[0].default_value=(.75,.77,.8,1); bg.inputs[1].default_value=.45
    return sc

def area(sc, loc, size, sy, power, col=(1,1,1)):
    l=bpy.data.lights.new('a','AREA'); l.shape='RECTANGLE'; l.size=size; l.size_y=sy; l.energy=power; l.color=col
    o=bpy.data.objects.new('a',l); sc.collection.objects.link(o); o.location=loc
    o.rotation_euler=(-Vector(loc)).to_track_quat('-Z','Y').to_euler()

def mat(name, base, rough, metal=0.0, nscale=None, bump=0.0, stretch=(1,1,1), var=0.0, aniso=0.0):
    m=bpy.data.materials.new(name); m.use_nodes=True; t=m.node_tree
    b=t.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*base,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if nscale:
        tc=t.nodes.new('ShaderNodeTexCoord'); mp=t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=stretch
        nz=t.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=nscale; nz.inputs['Detail'].default_value=6
        t.links.new(tc.outputs['Object'],mp.inputs[0]); t.links.new(mp.outputs[0],nz.inputs['Vector'])
        bp=t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=.02
        t.links.new(nz.outputs[0],bp.inputs['Height']); t.links.new(bp.outputs[0],b.inputs['Normal'])
        if var:
            r=t.nodes.new('ShaderNodeMapRange'); r.inputs[1].default_value=.3; r.inputs[2].default_value=.7
            r.inputs[3].default_value=1-var; r.inputs[4].default_value=1+var
            mu=t.nodes.new('ShaderNodeVectorMath'); mu.operation='SCALE'; mu.inputs[0].default_value=base
            t.links.new(nz.outputs[0],r.inputs[0]); t.links.new(r.outputs[0],mu.inputs['Scale']); t.links.new(mu.outputs[0],b.inputs['Base Color'])
    return m

def add(sc, name, bm, m, smooth=True, bevel=0):
    me=bpy.data.meshes.new(name); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    o=bpy.data.objects.new(name,me); sc.collection.objects.link(o); me.materials.append(m)
    for p in me.polygons: p.use_smooth=smooth
    if smooth: me.set_sharp_from_angle(angle=math.radians(35))
    if bevel:
        md=o.modifiers.new('b','BEVEL'); md.width=bevel; md.segments=4; md.limit_method='ANGLE'
    return o

def lathe_x(profile, seg=128, knurl=None):
    # profile: list of (x, r); axis along X
    bm=bmesh.new(); rings=[]
    for x,r in profile:
        ring=[]
        for j in range(seg):
            q=2*math.pi*j/seg; rr=r
            if knurl and knurl[0]<=x<=knurl[1]: rr=r*(1+0.045*(1 if j%4<2 else -1)*0.5)
            ring.append(bm.verts.new((x, rr*math.cos(q), rr*math.sin(q))))
        rings.append(ring)
    for a,b in zip(rings,rings[1:]):
        for i in range(seg): bm.faces.new((a[i],a[(i+1)%seg],b[(i+1)%seg],b[i]))
    bm.faces.new(rings[0]); bm.faces.new(rings[-1])
    return bm

def catcher(sc, z, w=40, h=20):
    bm=bmesh.new(); vs=[bm.verts.new(p) for p in ((-w/2,-h/2,z),(w/2,-h/2,z),(w/2,h/2,z),(-w/2,h/2,z))]; bm.faces.new(vs)
    o=add(sc,'floor',bm,mat('f',(.8,.8,.8),.9),False); o.is_shadow_catcher=True

def roller():
  for phase in range(4):
    sc=scene(2000,230,20.0,tilt=math.radians(24),spp=64)
    rubber=mat('rubber',(.014,.014,.016),.46,0,nscale=38,bump=.22)
    steel=mat('steel',(.55,.55,.57),.27,1.0,nscale=8,bump=.05,stretch=(14,1,1))
    R=.72
    add(sc,'platen',lathe_x([(-8.5,.60),(-8.42,R),(8.42,R),(8.5,.60)]),rubber)
    for s in (-1,1):
        def p(a): return [(s*x,r) for x,r in a]
        add(sc,'collar',lathe_x(p([(8.5,.62),(8.55,.68),(8.72,.68),(8.77,.3),(9.0,.3)])),steel)
        add(sc,'knob',lathe_x(p([(9.0,.56),(9.06,.66),(9.62,.66),(9.68,.56),(9.74,.34),(9.82,.30),(9.86,.12)]),knurl=(min(s*9.06,s*9.62),max(s*9.06,s*9.62))),steel,smooth=False)
    for o in list(sc.collection.objects):
        if o.type=='MESH': o.rotation_euler=(phase*math.radians(11.25/4),0,0)
    catcher(sc,-.80)
    area(sc,(-1,-2.5,6),18,1.1,520,(1,.98,.95)); area(sc,(2,4,2.4),18,.5,260,(.86,.92,1)); area(sc,(-12,-1,3),2,2,220,(1,.9,.78))
    sc.render.filepath=f'{OUT}/roller{phase}.png'; bpy.ops.render.render(write_still=True)

def rule():
    sc=scene(1800,112,18.0,spp=64)
    steel=mat('steel',(.62,.62,.61),.34,1.0,nscale=6,bump=.12,stretch=(.35,22,1),var=.16)
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1)
    for v in bm.verts: v.co.x*=17.86; v.co.y*=1.0; v.co.z*=.12
    add(sc,'bar',bm,steel,bevel=.035)
    catcher(sc,-.062)
    area(sc,(0,5,6),24,3,900); area(sc,(-7,-3,5),6,4,240,(1,.93,.84)); area(sc,(8,-1,3),2,5,120,(.86,.92,1))
    sc.render.filepath=f'{OUT}/rule.png'; bpy.ops.render.render(write_still=True)

def tape():
    sc=scene(900,220,9.0,spp=72)
    kraft=mat('kraft',(.42,.27,.13),.74,0,nscale=14,bump=.55,var=.14)
    NX,NY=240,40; W,H=8.4,1.6; bm=bmesh.new()
    jl=[random.uniform(-.09,.09) for _ in range(NY+1)]; jr=[random.uniform(-.09,.09) for _ in range(NY+1)]
    from mathutils import noise
    grid=[]
    for i in range(NX+1):
        col=[]
        for j in range(NY+1):
            u=i/NX; v=j/NY
            x0=-W/2+jl[j]+.06*math.sin(j*1.9); x1=W/2+jr[j]+.05*math.sin(j*2.7+1)
            x=x0+(x1-x0)*u; y=(v-.5)*H
            z=.028*noise.noise(Vector((x*1.3,y*2.2,0)))+.012*noise.noise(Vector((x*7,y*7,1)))
            z+=.05*max(0,1-min(u,1-u)*14)  # ends lift a little
            col.append(bm.verts.new((x,y,z+.05)))
        grid.append(col)
    for i in range(NX):
        for j in range(NY): bm.faces.new((grid[i][j],grid[i+1][j],grid[i+1][j+1],grid[i][j+1]))
    add(sc,'tape',bm,kraft)
    catcher(sc,0)
    area(sc,(-4,3,5),5,3,330,(1,.96,.9)); area(sc,(5,-2,4),4,4,90,(.88,.93,1))
    sc.render.filepath=f'{OUT}/tape.png'; bpy.ops.render.render(write_still=True)

for n in only: {'roller':roller,'rule':rule,'tape':tape}[n]()
