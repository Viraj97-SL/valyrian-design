# Bake for tea-steep: one glass pot, once with clear water and once fully brewed. Same light, same seed.
import bpy, bmesh, math, sys, random
from mathutils import Vector, Matrix, noise as mnoise
OUT = sys.argv[1]; PRE = '--preview' in sys.argv
random.seed(12)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
def link(o): sc.collection.objects.link(o); return o
def mat(name, base, metal=0.0, rough=0.5, spec=0.5, trans=0.0, ior=1.45):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*base, 1); b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough; b.inputs['Specular IOR Level'].default_value = spec
    b.inputs['Transmission Weight'].default_value = trans; b.inputs['IOR'].default_value = ior
    return m
def noise(m, scale, stretch=(1,1,1), detail=4):
    nt = m.node_tree; co = nt.nodes.new('ShaderNodeNewGeometry'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = scale; nz.inputs['Detail'].default_value = detail
    nt.links.new(co.outputs['Position'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], nz.inputs['Vector']); return nz
def ramp(m, src, stops):
    nt = m.node_tree; r = nt.nodes.new('ShaderNodeValToRGB'); e = r.color_ramp.elements
    for el, (p, c) in zip(e, stops): el.position = p; el.color = (*c, 1)
    nt.links.new(src, r.inputs['Fac']); nt.links.new(r.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
def bump(m, src, strength, dist):
    nt = m.node_tree; b = nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = strength; b.inputs['Distance'].default_value = dist
    nt.links.new(src, b.inputs['Height']); nt.links.new(b.outputs['Normal'], nt.nodes['Principled BSDF'].inputs['Normal'])

def passes_light(m):
    """Let shadow rays through, or the table behind the glass goes black."""
    nt = m.node_tree; b = nt.nodes['Principled BSDF']; out = nt.nodes['Material Output']
    lp = nt.nodes.new('ShaderNodeLightPath'); tr = nt.nodes.new('ShaderNodeBsdfTransparent'); mx = nt.nodes.new('ShaderNodeMixShader')
    tr.inputs['Color'].default_value = (.93,.95,.94,1)
    nt.links.new(lp.outputs['Is Shadow Ray'], mx.inputs[0]); nt.links.new(b.outputs[0], mx.inputs[1]); nt.links.new(tr.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], out.inputs['Surface'])
    return tr
glass = mat('glass', (.985,.995,.99), 0, .0, .5, 1, 1.47); passes_light(glass)
water = mat('water', (1,1,1), 0, .0, .5, 1, 1.34); wt = passes_light(water)
leaf = mat('leaf', (.028,.033,.008), 0, .45)
ramp(leaf, noise(leaf, 3, detail=3).outputs['Fac'], [(.35, (.012,.014,.004)), (.7, (.07,.062,.012))])
steel = mat('steel', (.62,.60,.56), 1, .28)

wood = mat('oak', (.55,.38,.22), 0, .42, .4)
n1 = noise(wood, .5, (.25, 3.2, 3.2), 9)
ramp(wood, n1.outputs['Fac'], [(.36, (.36,.23,.125)), (.66, (.62,.45,.27))])
bump(wood, noise(wood, 5, (.3, 3, 3), 6).outputs['Fac'], .25, .06)
wall = mat('wall', (.72,.68,.61), 0, .9, .2)
ramp(wall, noise(wall, .14, detail=7).outputs['Fac'], [(.3, (.66,.62,.55)), (.72, (.76,.72,.65))])
bump(wall, noise(wall, 1.3, detail=9).outputs['Fac'], .5, .2)

def obj(name, bm, m, sharp=55):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(m)
    for p in me.polygons: p.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(sharp))
    return link(bpy.data.objects.new(name, me))
def smooth(pts, n=10):
    out = []; P = [pts[0]] + pts + [pts[-1]]
    for i in range(1, len(P)-2):
        for k in range(n):
            t = k/n; a, b, c, d = [Vector(P[j]) for j in (i-1, i, i+1, i+2)]
            out.append(tuple(.5*((2*b) + (c-a)*t + (2*a-5*b+4*c-d)*t*t + (3*b-a-3*c+d)*t*t*t)))
    out.append(pts[-1]); return out
def lathe(name, profile, m, seg=192, sharp=55):
    bm = bmesh.new()
    vs = [bm.verts.new((max(r,1e-4), 0, z)) for r, z in profile]
    es = [bm.edges.new((vs[i], vs[i+1])) for i in range(len(vs)-1)]
    bmesh.ops.spin(bm, geom=vs+es, cent=(0,0,0), axis=(0,0,1), angle=math.tau, steps=seg, use_merge=True)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-4)
    return obj(name, bm, m, sharp)
def tube(name, pts, radii, m, n=40, wall_=0.0):
    bm = bmesh.new()
    def shell(off, flip):
        rings = []; prevx = None
        for k, (p, r) in enumerate(zip(pts, radii)):
            p = Vector(p); d = (Vector(pts[min(k+1, len(pts)-1)]) - Vector(pts[max(k-1, 0)])).normalized()
            x = d.orthogonal().normalized() if prevx is None else (prevx - d*prevx.dot(d)).normalized()
            prevx = x; y = d.cross(x)
            rings.append([bm.verts.new(p + (x*math.cos(math.tau*i/n) + y*math.sin(math.tau*i/n))*(r-off)) for i in range(n)])
        for a, b in zip(rings, rings[1:]):
            for i in range(n): bm.faces.new((a[i], a[(i+1)%n], b[(i+1)%n], b[i]))
        return rings
    o = shell(0, False)
    if wall_:
        i_ = shell(wall_, True)
        for end in (0, -1):
            for i in range(n): bm.faces.new((o[end][i], o[end][(i+1)%n], i_[end][(i+1)%n], i_[end][i]))
    else:
        bm.faces.new(o[0]); bm.faces.new(o[-1])
    return obj(name, bm, m)

# ---- the pot. Centimetres, table at z = 0 ----
outer = [(0,.05), (2.6,.05), (3.9,.22), (5.0,1.0), (5.55,2.4), (5.6,3.8), (5.25,5.4), (4.45,6.8), (3.55,7.7), (3.15,8.25), (3.2,8.6)]
inner = [(3.04,8.6), (2.99,8.22), (3.40,7.62), (4.30,6.72), (5.09,5.36), (5.43,3.8), (5.38,2.44), (4.85,1.1), (3.80,.38), (2.55,.22), (0,.22)]
lathe('body', smooth(outer, 8) + smooth(inner, 8), glass)
# the liquid meets the inside of the glass, a hair into it
liq = smooth([(0,.215), (2.56,.215), (3.82,.375), (4.875,1.095), (5.405,2.44), (5.455,3.8), (5.115,5.365), (4.325,6.725), (3.86,7.2)], 8) + [(3.6,7.26), (0,7.26)]
lathe('liquid', liq, water, sharp=40)
lathe('foot', smooth([(2.7,.0), (3.1,.02), (3.2,.14), (3.0,.24)], 8), glass)
# lid and knob
lathe('lid', smooth([(0,9.62), (1.6,9.46), (2.8,9.02), (3.35,8.72), (3.38,8.6), (3.1,8.6), (2.7,8.84), (1.55,9.24), (0,9.40)], 8), glass)
lathe('knob', smooth([(0,11.0), (.6,10.92), (.95,10.55), (.85,10.1), (.48,9.85), (.42,9.55), (0,9.55)], 8), glass)
# spout to the left, hollow
sp = smooth([(-4.6,0,2.4), (-6.0,0,3.2), (-6.9,0,4.9), (-7.55,0,6.8), (-8.35,0,8.05)], 10)
rad = [1.05 - .68*min(1, i/(len(sp)-1)*1.15) for i in range(len(sp))]
tube('spout', sp, rad, glass, wall_=.14)
# handle to the right
hp = smooth([(4.3,0,6.9), (5.9,0,8.0), (7.6,0,7.4), (8.15,0,5.4), (7.4,0,3.3), (5.45,0,2.2)], 12)
tube('handle', hp, [.46]*len(hp), glass)
# infuser: a glass sleeve hung from the lid, with the leaves in it
lathe('infuser', smooth([(0,4.05), (1.5,4.1), (1.95,4.45), (2.05,5.0), (2.15,8.5), (2.55,8.62)], 8) + smooth([(2.5,8.70), (2.05,8.58), (1.97,5.0), (1.87,4.5), (1.46,4.19), (0,4.14)], 8), glass)
for z in (8.5,):
    tube('band', [(2.2*math.cos(math.tau*i/48), 2.2*math.sin(math.tau*i/48), z) for i in range(49)], [.07]*49, steel, n=10)

def a_leaf(at, size, m):
    bm = bmesh.new(); n = 10; rows = []
    curl = random.uniform(1.0, 3.6); twist = random.uniform(-2.5, 2.5)
    for i in range(n+1):
        t = i/n; w = size*.28*math.sin(math.pi*min(.98, max(.04, t)))**.8
        row = []
        for j in (-2,-1,0,1,2):
            u = j/2; a = u*curl*.6 + twist*t
            x = (t-.5)*size; y = math.cos(a)*u*w; z = math.sin(a)*w*.7 + .12*size*math.sin(t*5+twist)
            row.append(bm.verts.new((x, y, z)))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for j in range(4): bm.faces.new((a[j], a[j+1], b[j+1], b[j]))
    o = obj('leaf', bm, m, 80); o.location = at; o.rotation_euler = (random.uniform(-1.2,1.2), random.uniform(-1.2,1.2), random.uniform(0, 6.3))
for i in range(150):
    z = 4.28 + abs(random.gauss(0, .48)); r = 1.65*math.sqrt(random.random())*(1 if z > 4.6 else .75); a = random.uniform(0, 6.3)
    a_leaf((r*math.cos(a), r*math.sin(a), z), random.uniform(.55, 1.15), leaf)
for i in range(9):
    a = random.uniform(0, 6.3); r = 1.4*math.sqrt(random.random()); a_leaf((r*math.cos(a), r*math.sin(a), random.uniform(5.6, 7.0)), random.uniform(.5, .9), leaf)
# a few dry leaves on the table
for x, y, a in ((-7.2,-4.0, 1), (-6.2,-4.7, 2), (-7.9,-5.1, 3), (6.9,-4.4, 4), (-5.6,-4.1, 5)):
    a_leaf((x, y, .14), random.uniform(.8, 1.2), leaf); sc.collection.objects[-1].rotation_euler = (0, 0, a)

def plane(w, h, loc, rot, m):
    bm = bmesh.new(); v = [bm.verts.new((x*w/2, y*h/2, 0)) for x, y in ((-1,-1),(1,-1),(1,1),(-1,1))]; bm.faces.new(v)
    o = obj('plane', bm, m); o.location = loc; o.rotation_euler = rot; return o
plane(160, 70, (0, -20, -.01), (0,0,0), wood)
plane(160, 90, (0, 15, 20), (math.radians(90),0,0), wall)

def glow(col, k):
    m = bpy.data.materials.new('glow'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    e = nt.nodes.new('ShaderNodeEmission'); e.inputs['Color'].default_value = (*col,1); e.inputs['Strength'].default_value = k
    out = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(e.outputs[0], out.inputs['Surface']); return m
def card(w, h, pos, m, target=(0,0,5)):
    q = (Vector(target) - Vector(pos)).to_track_quat('Z','Y'); o = plane(w, h, pos, q.to_euler(), m); o.visible_camera = False; return o
card(10, 26, (-28, -6, 15), glow((1,.97,.92), 3.4))         # window on the left
card(4, 28, (24, -12, 14), glow((.93,.96,1), 2.4))          # strip on the right
card(1.6, 30, (-16, 10, 12), glow((1,1,1), 2.0))
dk = mat('dk', (.05,.035,.022), 0, .9)
card(3.5, 30, (-15, -16, 8), dk); card(5, 30, (15, -4, 8), dk)     # what gives glass its black edges

sun = bpy.data.lights.new('s','SUN'); sun.energy = 2.8; sun.color = (1,.90,.72); sun.angle = math.radians(1.6)
so = link(bpy.data.objects.new('s', sun)); S = Vector((-.62,-.36,.60)).normalized(); so.rotation_euler = S.to_track_quat('Z','Y').to_euler()
right = Vector((-S.y, S.x, 0)).normalized(); up = S.cross(right).normalized()
def bar(u, v, w, h):
    o = plane(w, h, S*60 + right*u + up*v + Vector((0,0,5)), S.to_track_quat('Z','Y').to_euler(), dk); o.visible_camera = o.visible_glossy = o.visible_diffuse = o.visible_transmission = False
for u in (-16, -9.5, 13): bar(u, 0, 1.4, 80)
bar(0, 13, 80, 1.6)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (.56,.55,.54,1); bg.inputs['Strength'].default_value = .72

TILT, DIST, HALF, AIM = math.radians(12), 90.0, 11.0, Vector((-.1,0,5.6))
cam = bpy.data.cameras.new('c'); cam.lens_unit = 'FOV'; cam.angle = 2*math.atan(HALF/DIST)
co = link(bpy.data.objects.new('c', cam)); co.location = AIM + Vector((0, -math.cos(TILT)*DIST, math.sin(TILT)*DIST)); co.rotation_euler = (math.radians(90)-TILT, 0, 0); sc.camera = co
sc.render.engine = 'CYCLES'; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 24; sc.cycles.transmission_bounces = 24; sc.cycles.transparent_max_bounces = 24
sc.cycles.sample_clamp_indirect = 8
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
sc.render.image_settings.file_format = 'PNG'
N = 1600
sc.render.resolution_x = sc.render.resolution_y = 600 if PRE else N; sc.cycles.samples = 32 if PRE else 120
from bpy_extras.object_utils import world_to_camera_view as w2c
bpy.context.view_layer.update()
for k, p in (('bottom', (0,0,.22)), ('top', (0,0,7.26)), ('leaves', (0,0,4.6)), ('wide', (5.45,0,3.8)), ('spout', (-8.35,0,8.05)), ('lid', (0,0,11)), ('foot', (0,-3.2,0))):
    q = w2c(sc, co, Vector(p)); print('PT', k, round(q.x,4), round(q.y,4))
def shot(name):
    sc.render.filepath = f'{OUT}/{name}.png'; bpy.ops.render.render(write_still=True)
shot('clear')
# brewed: the same water, now taking light out of whatever passes through it
nt = water.node_tree
va = nt.nodes.new('ShaderNodeVolumeAbsorption'); va.inputs['Color'].default_value = (.93,.50,.055,1); va.inputs['Density'].default_value = .30
nt.links.new(va.outputs[0], nt.nodes['Material Output'].inputs['Volume'])
wt.inputs['Color'].default_value = (.92,.55,.16,1)
shot('brew')
