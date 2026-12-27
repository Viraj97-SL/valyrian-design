# Bake for safe-dial: enamelled door plate, the dial (with its shadow), a three spoke handle through 120 degrees, and a bolt.
# Everything is seen straight on by an orthographic camera, so that turning and sliding stay true in the page.
import bpy, bmesh, math, sys, random
from mathutils import Vector
OUT = sys.argv[1]; PRE = '--preview' in sys.argv
random.seed(2)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
def link(o): sc.collection.objects.link(o); return o
def mat(name, base, metal=0.0, rough=0.5, spec=0.5, coat=0.0, aniso=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*base, 1); b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough; b.inputs['Specular IOR Level'].default_value = spec; b.inputs['Coat Weight'].default_value = coat
    if aniso:
        b.inputs['Anisotropic'].default_value = aniso
        t = nt.nodes.new('ShaderNodeTangent'); t.direction_type = 'RADIAL'; t.axis = 'Z'; nt.links.new(t.outputs['Tangent'], b.inputs['Tangent'])
    return m
def noise(m, scale, detail=4):
    nt = m.node_tree; co = nt.nodes.new('ShaderNodeNewGeometry')
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = scale; nz.inputs['Detail'].default_value = detail
    nt.links.new(co.outputs['Position'], nz.inputs['Vector']); return nz
def bump(m, src, strength, dist):
    nt = m.node_tree; b = nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = strength; b.inputs['Distance'].default_value = dist
    nt.links.new(src, b.inputs['Height']); nt.links.new(b.outputs['Normal'], nt.nodes['Principled BSDF'].inputs['Normal'])
def vary(m, src, lo, hi):
    nt = m.node_tree; mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = .35; mr.inputs['From Max'].default_value = .65
    mr.inputs['To Min'].default_value = lo; mr.inputs['To Max'].default_value = hi
    nt.links.new(src, mr.inputs['Value']); nt.links.new(mr.outputs['Result'], nt.nodes['Principled BSDF'].inputs['Roughness'])

enamel = mat('enamel', (.026,.040,.062), 0, .22, .55, .4)
bump(enamel, noise(enamel, 3.2, 2).outputs['Fac'], .10, .10)      # the slight orange peel of baked paint
vary(enamel, noise(enamel, .35, 6).outputs['Fac'], .20, .34)
nickel = mat('nickel', (.66,.63,.58), 1, .20); vary(nickel, noise(nickel, 1.6, 6).outputs['Fac'], .14, .30)
spun = mat('spun', (.68,.65,.60), 1, .24, aniso=.9)
brass = mat('brass', (.80,.55,.21), 1, .18); vary(brass, noise(brass, 1.2, 6).outputs['Fac'], .10, .30)
steel = mat('steel', (.42,.41,.40), 1, .30); bump(steel, noise(steel, 9, 3).outputs['Fac'], .06, .03)
black = mat('black', (.006,.006,.007), 0, .35)

def obj(name, bm, m, sharp=40):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(m)
    for p in me.polygons: p.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(sharp))
    return link(bpy.data.objects.new(name, me))
def lathe(name, profile, m, seg=192, sharp=40):
    bm = bmesh.new()
    vs = [bm.verts.new((max(r,1e-4), 0, z)) for r, z in profile]
    es = [bm.edges.new((vs[i], vs[i+1])) for i in range(len(vs)-1)]
    bmesh.ops.spin(bm, geom=vs+es, cent=(0,0,0), axis=(0,0,1), angle=math.tau, steps=seg, use_merge=True)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-4)
    return obj(name, bm, m, sharp)
def knurl(name, R, depth, z0, z1, teeth, m):
    bm = bmesh.new(); n = teeth*6
    def rad(i, k): return R - depth*[1, .55, 0, 0, .55, 1][i % 6] - k
    rings = [[bm.verts.new((rad(i,k)*math.cos(math.tau*i/n), rad(i,k)*math.sin(math.tau*i/n), z)) for i in range(n)] for z, k in ((z0,.05), (z0+.07,0), (z1-.07,0), (z1,.05))]
    for a, b in zip(rings, rings[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i+1)%n], b[(i+1)%n], b[i]))
    top = rings[-1]; inner = [bm.verts.new(((R-.55)*math.cos(math.tau*i/n), (R-.55)*math.sin(math.tau*i/n), z1+.03)) for i in range(n)]
    for i in range(n): bm.faces.new((top[i], top[(i+1)%n], inner[(i+1)%n], inner[i]))
    return obj(name, bm, m, 30)

# ---- the dial: a bezel fixed to the door, a knurled wheel, a sloped number ring and a hub. Radius 4 cm ----
bezel = lathe('bezel', [(4.02,.50), (4.30,.55), (4.62,.45), (4.80,.20), (4.86,0)], brass)
ring = knurl('knurl', 3.98, .17, .30, 1.15, 100, nickel)
dial = [ring,
    lathe('face', [(1.75,1.70), (3.30,1.36), (3.45,1.33), (3.55,1.27), (3.53,1.18)], spun),
    lathe('lip', [(3.38,1.30), (3.47,1.38), (3.55,1.32), (3.58,1.19)], nickel),
    lathe('well', [(1.45,1.55), (1.55,1.78), (1.68,1.80), (1.76,1.70)], brass),
    lathe('hub', [(0,2.75), (.55,2.72), (1.05,2.55), (1.30,2.30), (1.36,2.00), (1.45,1.55)], spun),
    lathe('under', [(3.50,1.18), (3.50,.30)], black)]

# ---- the handle: a boss and three spokes with round grips ----
def rod(name, p0, p1, r0, r1, m, n=32):
    p0, p1 = Vector(p0), Vector(p1); d = (p1-p0).normalized(); x = d.orthogonal().normalized(); y = d.cross(x)
    bm = bmesh.new()
    a = [bm.verts.new(p0 + (x*math.cos(math.tau*i/n) + y*math.sin(math.tau*i/n))*r0) for i in range(n)]
    b = [bm.verts.new(p1 + (x*math.cos(math.tau*i/n) + y*math.sin(math.tau*i/n))*r1) for i in range(n)]
    for i in range(n): bm.faces.new((a[i], a[(i+1)%n], b[(i+1)%n], b[i]))
    bm.faces.new(a); bm.faces.new(b); return obj(name, bm, m)
def ball(name, at, r, m):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=32, radius=r)
    o = obj(name, bm, m); o.location = at; return o
plate0 = lathe('boss', [(1.55,0), (1.50,.35), (1.20,.50), (1.05,.55)], brass)
spin = bpy.data.objects.new('spin', None); link(spin)
handle = [lathe('cap', [(0,2.35), (.45,2.30), (.80,2.10), (.95,1.80), (1.0,.55)], nickel)]
for k in range(3):
    a = math.radians(90 + 120*k); c, s = math.cos(a), math.sin(a)
    handle.append(rod('spoke', (c*.7, s*.7, 1.55), (c*3.7, s*3.7, 1.75), .36, .28, nickel))
    handle.append(rod('neck', (c*3.55, s*3.55, 1.74), (c*3.75, s*3.75, 1.75), .42, .42, brass))
    handle.append(ball('grip', (c*4.15, s*4.15, 1.76), .66, nickel))
for o in handle: o.parent = spin

def plane(w, m, z=0):
    bm = bmesh.new(); v = [bm.verts.new((x*w/2, y*w/2, z)) for x, y in ((-1,-1),(1,-1),(1,1),(-1,1))]; bm.faces.new(v); return obj('plane', bm, m)
door = plane(60, enamel)
def rivet(x, y): o = lathe('rivet', [(0,.34), (.20,.30), (.33,.16), (.36,0)], steel, 48); o.location = (x, y, 0); return o
bolt = [rod('bolt', (-2.6,0,.55), (2.6,0,.55), .62, .62, steel), rod('tip', (2.6,0,.55), (2.95,0,.55), .62, .42, steel)]

def area(pos, size, energy, col, sy=None):
    l = bpy.data.lights.new('a','AREA'); l.energy = energy; l.color = col; l.size = size
    if sy: l.shape = 'RECTANGLE'; l.size_y = sy
    o = link(bpy.data.objects.new('a', l)); o.location = pos; o.rotation_euler = (-Vector(pos)).to_track_quat('-Z','Y').to_euler(); return o
area((-16, 15, 17), 9, 5200, (1,.93,.82))
area((22, 3, 11), 2.2, 1500, (.80,.88,1), sy=26)
area((4, -20, 8), 16, 900, (1,.86,.66), sy=2.5)
area((-34, 30, 52), 30, 9000, (.96,.97,1))
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (.22,.21,.21,1); bg.inputs['Strength'].default_value = .8

cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'
co = link(bpy.data.objects.new('c', cam)); co.location = (0, 0, 60); sc.camera = co
sc.render.engine = 'CYCLES'; sc.cycles.use_denoising = True
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
sc.render.image_settings.file_format = 'PNG'
def render(name, wcm, px, samples, alpha):
    cam.ortho_scale = wcm; sc.render.resolution_x = sc.render.resolution_y = px; sc.cycles.samples = samples
    sc.render.film_transparent = alpha; sc.render.image_settings.color_mode = 'RGBA' if alpha else 'RGB'
    sc.render.filepath = f'{OUT}/{name}.png'; bpy.ops.render.render(write_still=True)
def show(*groups):
    for o in [bezel, plate0, door] + dial + handle + bolt: o.hide_render = True; o.is_shadow_catcher = False
    for g in groups:
        for o in g: o.hide_render = False
pre = .4 if PRE else 1; S = 24 if PRE else 96
PPC = 80
# the door, bare: 24 cm square
show([door]); render('door', 24, int(1400*pre), 20 if PRE else 48, False)
# the dial over a catcher, so its shadow comes with it: 12 cm square
show([door, bezel], dial); door.is_shadow_catcher = True
render('dial', 12, int(12*PPC*pre), S, True)
# the knurling at three in-between turns
for k in (1, 2, 3):
    ring.rotation_euler.z = k/4*math.tau/100; render(f'knurl{k}', 12, int(12*PPC*pre), 24 if PRE else 64, True)
ring.rotation_euler.z = 0
# the handle through a third of a turn, clockwise
show([door, plate0], handle); door.is_shadow_catcher = True
for k in range(1 if PRE else 12):
    spin.rotation_euler.z = -math.radians(10*k); render(f'handle{k:02d}', 11.4, int(11.4*48*pre), 24 if PRE else 48, True)
show([door], bolt); door.is_shadow_catcher = True
render('bolt', 7, int(7*PPC*pre), S, True)
