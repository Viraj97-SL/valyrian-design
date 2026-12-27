"""The pen, part by part: python scene.py <out dir> [samples] [part ...]. Blender 5.3 as a module. Writes <part>.png with alpha and its own shadow."""
import bpy, bmesh, math, sys, os
from mathutils import Vector
OUT, SPP = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 64
ONLY = sys.argv[3:]   # name parts to render only those
W, H, SPAN = 2400, 720, 24.0
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; c = sc.cycles; c.device = 'CPU'; c.samples = SPP; c.use_denoising = True; c.max_bounces = 8; c.transmission_bounces = 8; c.sample_clamp_indirect = 6
sc.render.resolution_x, sc.render.resolution_y = W, H
sc.render.film_transparent = True; c.film_transparent_glass = False
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'

def mat(name, col, rough, metal=0, coat=0, trans=0, ior=1.5, grain=0, scale=40):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']
    for k, v in (('Base Color', (*col, 1)), ('Roughness', rough), ('Metallic', metal), ('Coat Weight', coat), ('Coat Roughness', .04), ('Transmission Weight', trans), ('IOR', ior)):
        b.inputs[k].default_value = v
    if grain:
        tc = t.nodes.new('ShaderNodeTexCoord'); mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (.06, 1, 1)
        n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 3
        bu = t.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = grain; bu.inputs['Distance'].default_value = .02
        t.links.new(tc.outputs['Object'], mp.inputs[0]); t.links.new(mp.outputs[0], n.inputs['Vector']); t.links.new(n.outputs[0], bu.inputs['Height']); t.links.new(bu.outputs[0], b.inputs['Normal'])
    return m
lacquer = mat('lacquer', (.006, .006, .007), .2, coat=1, grain=.05, scale=25)
gold = mat('gold', (1.0, .60, .20), .18, metal=1, grain=.12)
brushed = mat('brushed', (.82, .55, .22), .34, metal=1, grain=.35, scale=90)
ebonite = mat('ebonite', (.008, .008, .008), .42)
glass = mat('glass', (.92, .96, 1), .02, trans=1, ior=1.12)
ink = mat('ink', (.008, .05, .38), .08, coat=1)
cut = mat('cut', (.16, .075, .012), .45, metal=1)
iridium = mat('iridium', (.75, .76, .78), .12, metal=1)

PARTS = {}
def add(part, name, me_or_obj, m):
    o = bpy.data.objects.new(name, me_or_obj); sc.collection.objects.link(o)
    if m: o.data.materials.append(m)
    PARTS.setdefault(part, []).append(o); return o
def lathe(part, prof, m, seg=96, angle=35):
    """prof: (x, radius) pairs along the pen's axis."""
    bm = bmesh.new()
    rings = [[bm.verts.new((x, r * math.cos(2 * math.pi * j / seg), r * math.sin(2 * math.pi * j / seg))) for j in range(seg)] for x, r in prof]
    for a, b in zip(rings, rings[1:]):
        for i in range(seg): bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
    for r in (rings[0], rings[-1]): bm.faces.new(r)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(part); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(angle))
    return add(part, part, me, m)
def band(part, x0, x1, r, m=gold):
    e = min(.05, (x1 - x0) / 3)
    lathe(part, [(x0, r - e), (x0 + e * .3, r - e * .3), (x0 + e, r), (x1 - e, r), (x1 - e * .3, r - e * .3), (x1, r - e)], m)
def round_end(x, r, depth, left, n=10):
    pts = [(x + (-1 if left else 1) * depth * math.sin(i / n * math.pi / 2), r * max(.06, math.cos(i / n * math.pi / 2)) ** .8) for i in range(n + 1)]
    return pts[::-1] if left else pts

# cap: covers the nib and the section
lathe('cap', round_end(-7.0, .76, .55, True) + [(-6.2, .765), (-1.25, .80), (-1.12, .77)], lacquer)
band('cap', -1.72, -1.30, .825); band('cap', -1.95, -1.84, .815); band('cap', -6.55, -6.38, .80)
cu = bpy.data.curves.new('clip', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = .075; cu.bevel_resolution = 6; cu.use_fill_caps = True
sp = cu.splines.new('BEZIER'); pts = [(-6.47, -.55, .57), (-6.25, -.72, .76), (-5.0, -.70, .74), (-2.9, -.66, .70), (-2.55, -.62, .66)]; sp.bezier_points.add(len(pts) - 1)
for bp, p, rad in zip(sp.bezier_points, pts, (1, 1.05, 1.0, .85, 1.6)):
    bp.co = p; bp.radius = rad; bp.handle_left_type = bp.handle_right_type = 'AUTO'
add('cap', 'clip', cu, gold)

# section with nib and feed
lathe('nib', [(-4.05, .40), (-3.92, .50), (-3.7, .52), (-3.0, .47), (-2.1, .48), (-1.55, .56), (-1.45, .56)], lacquer)
band('nib', -1.5, -1.3, .60)
lathe('nib', [(-1.3, .50)] + [(-1.3 + .045 * i, .50 if i % 2 else .545) for i in range(1, 14)] + [(-.66, .42)], brushed, angle=20)
band('nib', -4.12, -3.96, .47)
def nib():
    N, M = 240, 128; x0, x1 = -4.0, -6.15; bm = bmesh.new(); vs = {}
    def width(t): return .40 * (1 + .18 * math.sin(math.pi * min(1, t / .55))) if t < .42 else (.40 * 1.18 * math.sin(math.pi * .764 / 1) if False else max(.02, .455 * (1 - ((t - .42) / .58) ** 1.35) + .02))
    for i in range(N + 1):
        t = i / N; x = x0 + (x1 - x0) * t; w = width(t); R = .46 * (1 - .55 * t) + .06
        for j in range(M + 1):
            s = -1 + 2 * j / M; a = s * min(1.35, w / R)
            # the nib faces the viewer: wrapped round the axis, its back towards -y and a little up
            phi = math.radians(128) + a
            vs[i, j] = bm.verts.new((x, R * math.cos(phi), R * math.sin(phi) - .06 * t))
    for i in range(N):
        for j in range(M):
            t = (i + .5) / N; s = -1 + 2 * (j + .5) / M; x = x0 + (x1 - x0) * t; w = width(t)
            if j in (M // 2 - 1, M // 2) and .46 < t < .985: continue
            if ((x + 4.98) ** 2 + (s * w) ** 2) < .075 ** 2: continue
            bm.faces.new((vs[i, j], vs[i + 1, j], vs[i + 1, j + 1], vs[i, j + 1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('nib'); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    o = add('nib', 'blade', me, gold)
    so = o.modifiers.new('s', 'SOLIDIFY'); so.thickness = .045; so.offset = 0
    bv = o.modifiers.new('b', 'BEVEL'); bv.width = .012; bv.segments = 2; bv.limit_method = 'ANGLE'
    # engraving: two scrolls following the metal, cut as fine dark lines
    def on(t, s, lift=.026):
        w = width(t); R = .46 * (1 - .55 * t) + .06; a = s * min(1.35, w / R); phi = math.radians(128) + a
        return (x0 + (x1 - x0) * t, (R + lift) * math.cos(phi), (R + lift) * math.sin(phi) - .06 * t)
    def engrave(pts, depth=.0055):
        cu = bpy.data.curves.new('cut', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = depth; cu.bevel_resolution = 2; cu.use_fill_caps = True
        sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1)
        for p, q in zip(sp.points, pts): p.co = (*q, 1)
        add('nib', 'cut', cu, cut)
    for side in (-1, 1):
        engrave([on(.06 + .30 * u, side * (.82 - .10 * u)) for u in [i / 30 for i in range(31)]])
        engrave([on(.06 + .26 * u, side * (.66 - .10 * u)) for u in [i / 30 for i in range(31)]], .0035)
        engrave([on(.19 + .075 * (1 - i / 70) * math.cos(i / 70 * 9.5), side * (.34 + .24 * (1 - i / 70) * math.sin(i / 70 * 9.5))) for i in range(71)], .0042)
    # a turned rim round the breather hole
    hole = (-4.98 - x0) / (x1 - x0)
    engrave([on(hole + .078 / 2.15 * math.cos(q), .078 / width(hole) * math.sin(q), .02) for q in [i / 64 * 2 * math.pi for i in range(65)]], .016)
    engrave([on(.06, s) for s in [i / 20 * 1.64 - .82 for i in range(21)]])
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.046, location=(-6.16, -.037, -.01), segments=32, ring_count=16)
    b = bpy.context.object; b.data.materials.append(iridium); bpy.ops.object.shade_smooth(); PARTS['nib'].append(b)
nib()
lathe('nib', [(-5.75, .03), (-5.4, .15), (-4.6, .27), (-4.0, .34)], ebonite)
for k in range(9): band('nib', -5.0 + k * .11, -4.94 + k * .11, .24 + k * .012, ebonite)

# converter: brass collar, glass, ink, piston, knob
lathe('converter', [(-.75, .26), (-.62, .34), (.1, .34), (.18, .42), (.45, .42)], brushed)
lathe('converter', [(.45, .39), (3.2, .39)], glass)
lathe('converter', [(.5, .30), (1.75, .30)], ink)
lathe('converter', [(2.25, .36), (2.5, .36)], ebonite)
lathe('converter', [(2.5, .08), (3.6, .08)], brushed)
lathe('converter', [(3.2, .43), (3.3, .45), (3.55, .45), (3.6, .40)], gold)
for k in range(7): lathe('converter', [(3.6 + k * .1, .36), (3.62 + k * .1, .40), (3.68 + k * .1, .40), (3.7 + k * .1, .36)], brushed)

# barrel
lathe('barrel', [(-1.08, .70), (-1.0, .735), (1.0, .745), (5.6, .62), (6.2, .57)] + round_end(6.2, .57, .62, False), lacquer)
band('barrel', -1.06, -.84, .762); band('barrel', 5.85, 6.0, .625)

# floor for the shadow only
bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, -.86)); floor = bpy.context.object; floor.is_shadow_catcher = True
def area(loc, sx, sy, power, col, target=(0, 0, 0)):
    l = bpy.data.lights.new('a', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y, l.energy, l.color = sx, sy, power, col
    o = bpy.data.objects.new('a', l); sc.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False
area((-3, -5, 9), 26, 3.2, 1500, (1, .95, .88))      # the long softbox: the line of light down the lacquer
area((2, 6, 4), 30, 1.2, 900, (.85, .91, 1))          # cool strip behind, for the top edge
area((-14, -3, 3), 3, 6, 500, (1, .8, .55))           # warm end light
area((1, -9, .5), 22, .5, 120, (1, .97, .94))         # thin low kicker
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (.60, .50, .38, 1); bg.inputs[1].default_value = .22
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = SPAN
co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
el = math.radians(38); co.location = (0, -30 * math.cos(el), 30 * math.sin(el)); co.rotation_euler = (math.pi / 2 - el, 0, 0)
os.makedirs(OUT, exist_ok=True)
# x0, y0, x1, y1 in layout pixels (the W x H frame), and how many times sharper than the layout
REGION = {'cap': (320, 250, 1330, 720, 1.6), 'nib': (500, 270, 1320, 660, 4), 'converter': (990, 290, 1800, 610, 3), 'barrel': (900, 255, 2075, 680, 1.6)}
r = sc.render; r.use_border = r.use_crop_to_border = True
for part, obs_ in PARTS.items():
    if ONLY and part not in ONLY: continue
    for k, obs in PARTS.items():
        for o in obs: o.hide_render = k != part
    x0, y0, x1, y1, f = REGION[part]; r.resolution_x, r.resolution_y = round(W * f), round(H * f)
    r.border_min_x, r.border_max_x = x0 / W, x1 / W; r.border_min_y, r.border_max_y = 1 - y1 / H, 1 - y0 / H
    r.filepath = os.path.abspath(f'{OUT}/{part}.png'); bpy.ops.render.render(write_still=True)
