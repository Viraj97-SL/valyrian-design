# The pictures of Hollin Yard Cycles, all built here: no downloaded models or textures.
#   python scene.py --shot hero|phone|nipple|bench|drive [--w 1600 --h 1000 --spp 64 --frames 24 --out dir]
# hero and phone with --frames N render the wheel turning through one 45 degree period (32 spokes,
# three cross: the pattern repeats every four spokes), cropped to the part that changes.
import bpy, bmesh, math, sys, os, random, json
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view

argv = sys.argv[1:]
def arg(n, d): return type(d)(argv[argv.index('--' + n) + 1]) if '--' + n in argv else d
SHOT, W, H, SPP = arg('shot', 'hero'), arg('w', 1600), arg('h', 1000), arg('spp', 64)
OUT, FRAMES = arg('out', 'out'), arg('frames', 0)
random.seed(7)
TAU = math.tau

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
c = sc.cycles
c.device = 'CPU'; c.samples = SPP; c.use_adaptive_sampling = True; c.adaptive_threshold = .025
c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 6; c.glossy_bounces = 4
c.caustics_reflective = False; c.caustics_refractive = False; c.sample_clamp_indirect = 3
sc.render.resolution_x, sc.render.resolution_y = W, H
sc.render.use_persistent_data = True
sc.view_settings.view_transform = 'AgX'
try: sc.view_settings.look = 'AgX - Medium High Contrast'
except Exception: pass

# ---------- materials ----------
def lin(h):
    return tuple(((int(h[i:i+2], 16)/255)/12.92) if int(h[i:i+2], 16) < 11 else (((int(h[i:i+2], 16)/255 + .055)/1.055) ** 2.4) for i in (0, 2, 4))

class M:
    def __init__(s, name, col, rough=.4, metal=0.0, **kw):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True
        s.t = s.m.node_tree; s.b = s.t.nodes['Principled BSDF']
        s.set('Base Color', (*lin(col), 1)); s.set('Roughness', rough); s.set('Metallic', metal)
        for k, v in kw.items(): s.set(k.replace('_', ' '), v)
    def set(s, k, v): s.b.inputs[k].default_value = v
    def n(s, k, **kw):
        x = s.t.nodes.new('ShaderNode' + k)
        for a, v in kw.items(): setattr(x, a, v)
        return x
    def l(s, a, b): s.t.links.new(a, b)
    def coords(s, scale=(1, 1, 1), world=False):
        mp = s.n('Mapping'); mp.inputs['Scale'].default_value = scale
        if world: s.l(s.n('NewGeometry').outputs['Position'], mp.inputs[0])
        else: s.l(s.n('TexCoord').outputs['Object'], mp.inputs[0])
        return mp.outputs[0]
    def noise(s, vec, scale, detail=5, rough=.6, dist=0.0):
        x = s.n('TexNoise'); s.l(vec, x.inputs['Vector'])
        x.inputs['Scale'].default_value = scale; x.inputs['Detail'].default_value = detail
        x.inputs['Roughness'].default_value = rough; x.inputs['Distortion'].default_value = dist
        return x.outputs['Fac']
    def ramp(s, f, stops):
        x = s.n('ValToRGB'); s.l(f, x.inputs[0]); e = x.color_ramp.elements
        while len(e) < len(stops): e.new(.5)
        for i, (p, col) in enumerate(stops):
            e[i].position = p; e[i].color = (*(lin(col) if isinstance(col, str) else col), 1)
        return x.outputs[0]
    def rrange(s, f, a, b):
        x = s.n('MapRange'); s.l(f, x.inputs[0])
        x.inputs['From Min'].default_value = .3; x.inputs['From Max'].default_value = .7
        x.inputs['To Min'].default_value = a; x.inputs['To Max'].default_value = b
        return x.outputs[0]
    def bump(s, h, strength, dist, prev=None):
        x = s.n('Bump'); s.l(h, x.inputs['Height'])
        x.inputs['Strength'].default_value = strength; x.inputs['Distance'].default_value = dist
        if prev: s.l(prev, x.inputs['Normal'])
        s.l(x.outputs[0], s.b.inputs['Normal'])
        return x.outputs[0]

def metal(name, col, rough, scale=40, var=.14, scratch=.12):
    g = M(name, col, rough, 1.0)
    n = g.noise(g.coords(), scale, 8, .7)
    g.l(g.rrange(n, max(.02, rough - var), rough + var), g.b.inputs['Roughness'])
    g.bump(g.noise(g.coords((1, 1, 14)), scale * 9, 2), scratch, .0004)
    return g.m

alu = metal('alu', 'dcdee0', .22, 30, .08, .06)
alu_brushed = metal('brushed', 'b9bcc0', .42, 80, .1, .35)
polished = metal('polished', 'e6e7e9', .13, 25, .08, .05)
steel = metal('steel', '8d9096', .34, 50, .18, .2)
spoke_m = metal('spoke', 'c9ccd1', .24, 60, .08, .03)
chrome = metal('chrome', 'd8dade', .17, 45, .12, .12)
brass = metal('brass', 'd9a95a', .27, 70, .16, .15)
black_ox = metal('blackox', '33353a', .38, 60, .15, .2)
oily = metal('oily', '6d6a64', .28, 35, .2, .25)

def rubber(name, col, rough, grain=1400, strength=.35):
    g = M(name, col, rough)
    g.bump(g.noise(g.coords(), grain, 2), strength, .0005)
    return g
tread = rubber('tread', '1a1a1c', .62).m
gum = rubber('gum', 'b58a58', .66, 900, .5)
gum.l(gum.ramp(gum.noise(gum.coords(), 55, 8, .75), [(.3, '9d7446'), (.7, 'c39a66')]), gum.b.inputs['Base Color'])
gum = gum.m

# oiled beech: long grain, darker pores, ring marks, a few oil stains
def beech(name, world_scale=1.0):
    g = M(name, 'a8733f', .42)
    v = g.coords((.9 * world_scale, 14 * world_scale, 14 * world_scale), True)
    grain = g.noise(v, 2.2, 9, .62, .6)
    col = g.ramp(grain, [(.30, '5a3d29'), (.45, '87603f'), (.56, 'a07a55'), (.70, '7a5537')])
    plank = g.n('TexWhiteNoise', noise_dimensions='1D')
    sep = g.n('SeparateXYZ'); g.l(g.n('NewGeometry').outputs['Position'], sep.inputs[0])
    mf = g.n('Math', operation='FLOOR'); md = g.n('Math', operation='DIVIDE'); md.inputs[1].default_value = .11
    g.l(sep.outputs['Y'], md.inputs[0]); g.l(md.outputs[0], mf.inputs[0]); g.l(mf.outputs[0], plank.inputs['W'])
    hv = g.n('HueSaturation'); g.l(col, hv.inputs['Color']); g.l(g.rrange(plank.outputs['Value'], .78, 1.16), hv.inputs['Value'])
    stain = g.ramp(g.noise(g.coords(world=True), 7, 6, .65), [(.46, (1, 1, 1)), (.68, (.38, .33, .28))])
    mx = g.n('Mix', data_type='RGBA', blend_type='MULTIPLY'); mx.inputs[0].default_value = 1
    g.l(hv.outputs[0], mx.inputs[6]); g.l(stain, mx.inputs[7]); g.l(mx.outputs[2], g.b.inputs['Base Color'])
    g.l(g.rrange(g.noise(g.coords(world=True), 11, 7, .7), .24, .55), g.b.inputs['Roughness'])
    pores = g.bump(g.noise(g.coords((8, 140, 140), True), 3, 3), .25, .0006)
    g.bump(g.noise(g.coords(world=True), 190, 2), .35, .0007, pores)
    return g.m

def paint(name, col, rough=.34, chips=True):
    g = M(name, col, rough, 0.0, Coat_Weight=.25, Coat_Roughness=.2)
    g.l(g.rrange(g.noise(g.coords(), 14, 8, .72), rough - .12, rough + .2), g.b.inputs['Roughness'])
    g.bump(g.noise(g.coords(), 420, 2), .12, .0005)
    if chips:
        n = g.noise(g.coords(), 34, 9, .72)
        f = g.ramp(n, [(.655, (0, 0, 0)), (.675, (1, 1, 1))])
        mx = g.n('Mix', data_type='RGBA'); g.l(f, mx.inputs[0]); mx.inputs[6].default_value = (*lin(col), 1)
        mx.inputs[7].default_value = (*lin('6f6c66'), 1); g.l(mx.outputs[2], g.b.inputs['Base Color'])
        g.l(f, g.b.inputs['Metallic'])
    return g.m

def plaster(name, col):
    g = M(name, col, .9)
    g.l(g.ramp(g.noise(g.coords(world=True), 3, 9, .68), [(.3, tuple(x * .86 for x in lin(col))), (.7, tuple(min(1, x * 1.07) for x in lin(col)))]), g.b.inputs['Base Color'])
    a = g.bump(g.noise(g.coords(world=True), 24, 6, .6), .5, .006)
    g.bump(g.noise(g.coords(world=True), 260, 3), .5, .0015, a)
    return g.m

# ---------- geometry ----------
def link(name, me, mat, parent=None):
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
    if mat: me.materials.append(mat)
    if parent: o.parent = parent
    return o

def finish(name, bm, mat, parent=None, sharp=34, bevel=0.0):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(sharp))
    o = link(name, me, mat, parent)
    if bevel:
        m = o.modifiers.new('b', 'BEVEL'); m.width = bevel; m.segments = 3; m.limit_method = 'ANGLE'
    return o

def revolve(name, profile, mat, seg=128, parent=None, sharp=34, closed=False, mats=None):
    """profile: (radius, axial) pairs turned about the Y axis."""
    bm = bmesh.new()
    rings = [[bm.verts.new((r * math.sin(TAU * i / seg), y, r * math.cos(TAU * i / seg))) for i in range(seg)] for r, y in profile]
    pairs = list(zip(rings, rings[1:])) + ([(rings[-1], rings[0])] if closed else [])
    for k, (a, b) in enumerate(pairs):
        for i in range(seg):
            f = bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
            if mats: f.material_index = mats[1](k)
    if not closed:
        for r in (rings[0], rings[-1]):
            try: bm.faces.new(r)
            except ValueError: pass
    o = finish(name, bm, mat, parent, sharp)
    if mats:
        for extra in mats[0]: o.data.materials.append(extra)
    return o

def tube(name, pts, radius, mat, parent=None, res=8, smooth=False):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = radius
    cu.bevel_resolution = res; cu.use_fill_caps = True
    sp = cu.splines.new('BEZIER' if smooth else 'POLY')
    if smooth:
        sp.bezier_points.add(len(pts) - 1)
        for p, co in zip(sp.bezier_points, pts):
            p.co = co; p.handle_left_type = p.handle_right_type = 'AUTO'
    else:
        sp.points.add(len(pts) - 1)
        for p, co in zip(sp.points, pts): p.co = (*co, 1)
    o = bpy.data.objects.new(name, cu); sc.collection.objects.link(o); cu.materials.append(mat)
    if parent: o.parent = parent
    return o

def prism(name, outline, depth, mat, holes=(), parent=None, bevel=.0008, loc=(0, 0, 0), rz=0.0):
    """A flat part cut from plate: outline and holes are lists of (x, y); it lies in XY."""
    bm = bmesh.new(); edges = []
    for loop in (outline, *holes):
        vs = [bm.verts.new((x, y, 0)) for x, y in loop]
        edges += [bm.edges.new((vs[i], vs[(i + 1) % len(vs)])) for i in range(len(vs))]
    r = bmesh.ops.triangle_fill(bm, edges=edges, use_beauty=True)
    faces = [f for f in r['geom'] if isinstance(f, bmesh.types.BMFace)]
    ext = bmesh.ops.extrude_face_region(bm, geom=faces)
    bmesh.ops.translate(bm, verts=[v for v in ext['geom'] if isinstance(v, bmesh.types.BMVert)], vec=(0, 0, depth))
    o = finish(name, bm, mat, parent, 30, bevel)
    o.location = loc; o.rotation_euler.z = rz
    return o

def circle(cx, cy, r, n=32, a0=0.0, a1=TAU):
    full = a1 - a0 >= TAU - 1e-6
    return [(cx + r * math.cos(a0 + (a1 - a0) * i / (n if full else n - 1)), cy + r * math.sin(a0 + (a1 - a0) * i / (n if full else n - 1))) for i in range(n)]

def box(name, size, mat, loc=(0, 0, 0), bevel=.003, parent=None, rot=(0, 0, 0)):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    o = finish(name, bm, mat, parent, 40, bevel); o.location = loc; o.rotation_euler = rot
    return o

def empty(name, parent=None, loc=(0, 0, 0)):
    e = bpy.data.objects.new(name, None); sc.collection.objects.link(e); e.location = loc
    if parent: e.parent = parent
    return e

# ---------- the wheel ----------
RIM_R = .311; HUB_X = .036; FLANGE = .0235
def wheel(parent):
    spin = empty('spin', parent)
    # tyre: tan walls, black tread
    n = 72; prof = []
    for i in range(n):
        a = TAU * i / n
        prof.append((.3325 + .0185 * math.cos(a) * 1.02, .0158 * math.sin(a)))
    revolve('tyre', prof, tread, 320, spin, closed=True, mats=([gum], lambda k: 1 if .62 < abs(math.atan2(math.sin(TAU * (k + .5) / n), math.cos(TAU * (k + .5) / n))) < 2.45 else 0))
    for dy in (-.0058, 0, .0058):  # moulded ribs in the tread
        revolve('rib', [(.3506, dy - .0012), (.3524, dy), (.3506, dy + .0012)], tread, 320, spin, closed=True)
    for s in (-1, 1):  # a fine line moulded into each wall
        revolve('bead', [(.3245, s * .0151), (.3252, s * .0160), (.3259, s * .0151)], gum, 320, spin, closed=True)
    # box section rim with a turned brake track
    half = [(.3165, .0102), (.3180, .0112), (.3178, .0122), (.3150, .0122), (.3060, .0120), (.3045, .0112), (.2990, .0070), (.2975, .0040)]
    prof = half + [(r, -y) for r, y in reversed(half)] + [(.3120, -.0070), (.3120, .0070)]
    revolve('rim', prof, alu, 320, spin, closed=True, sharp=28)
    for s in (-1, 1):
        for r in (.3070, .3087, .3104, .3121, .3138):
            revolve('track', [(r - .0004, s * .01205), (r, s * .01235), (r + .0004, s * .01205)], alu_brushed, 320, spin, closed=True)
    for i in range(32):
        a = TAU * i / 32; side = 1 if i % 2 else -1; lead = 1 if (i // 2) % 2 else -1
        h = a + lead * 6 * TAU / 32
        rimp = Vector((.2975 * math.sin(a), side * .0022, .2975 * math.cos(a)))
        hubp = Vector((FLANGE * math.sin(h), side * HUB_X, FLANGE * math.cos(h)))
        d = (rimp - hubp).normalized()
        nip0 = rimp - d * .0155
        tube('spoke', [hubp, hubp + d * .006, nip0], .00108, spoke_m, spin, 3)
        tube('nipple', [nip0 - d * .0016, nip0 + d * .0130], .0024, brass, spin, 1)  # round body
        tube('square', [nip0 + d * .0005, nip0 + d * .0065], .00295, brass, spin, 0)  # flats the key grips
        tube('seat', [rimp - d * .0035, rimp + d * .001], .0036, polished, spin, 4)
        tube('head', [hubp + Vector((0, side * .0026, 0)), hubp - Vector((0, side * .0012, 0))], .0022, spoke_m, spin, 3)
    for side in (-1, 1):
        y = side * HUB_X
        revolve('flange', [(.010, y - .0022), (.0265, y - .0022), (.0285, y - .0008), (.0285, y + .0008), (.0265, y + .0022), (.010, y + .0022)], polished, 96, spin, 25)
    revolve('shell', [(.012, -.035), (.0175, -.029), (.0135, -.018), (.0112, 0), (.0135, .018), (.0175, .029), (.012, .035)], polished, 96, spin, 50)
    for side in (-1, 1):
        revolve('cap', [(.0125, side * .038), (.0130, side * .044), (.0095, side * .047)], black_ox, 64, spin)
        revolve('locknut', [(.0100, side * .047), (.0100, side * .055), (.0085, side * .057)], steel, 6, spin, 10)
        tube('axle', [(0, side * .05, 0), (0, side * .078, 0)], .0047, chrome, spin, 6)
        revolve('axlenut', [(.0078, side * .0655), (.0092, side * .067), (.0092, side * .0735), (.0078, side * .075)], chrome, 6, spin, 10)
    return spin

# ---------- the truing stand ----------
enamel = paint('enamel', '1f4b45', .3)
def stand(parent, z_axle=.43):
    base_z = .030
    for s in (-1, 1):
        y = s * .092
        # one leg of the fork: a broad cast arm leaning back from the foot to the axle
        out = [(.112, 0), (.182, 0), (.030, .362), (.021, .418), (.012, .418), (.008, .405), (-.009, .405), (-.012, .430), (-.024, .430), (-.028, .392), (-.010, .352)]
        o = prism('arm', out, .017, enamel, parent=parent, bevel=.0045)
        o.rotation_euler = (math.pi / 2, 0, 0); o.location = (0, y + .0085, base_z + .012)
        tube('foot', [(.147, y - s * .015, base_z + .022), (.147, y + s * .022, base_z + .022)], .012, chrome, parent)
        revolve('knob', [(.006, s * .098), (.019, s * .101), (.019, s * .112), (.012, s * .116)], brass, 28, parent, 18).location = (0, 0, z_axle)
    box('plate', (.39, .245, .030), enamel, (.095, 0, .015), .008, parent)
    for x in (-.055, .225):
        for y in (-.085, .085):
            revolve('screw', [(.009, 0), (.0085, .004), (.004, .0055)], steel, 24, parent).matrix_parent_inverse = Matrix()
            o = sc.collection.objects[-1]; o.rotation_euler.x = math.pi / 2; o.location = (x, y, .031)
    # caliper: a post beside the rim and two pads that all but touch the brake track
    a = math.radians(122)
    px, pz = .3085 * math.sin(a), z_axle + .3085 * math.cos(a)
    tube('post', [(.238, .048, .03), (.238, .048, pz - .02), (px + .012, .048, pz)], .0085, chrome, parent)
    tube('postb', [(.238, -.048, .03), (.238, -.048, pz - .02), (px + .012, -.048, pz)], .0085, chrome, parent)
    for s in (-1, 1):
        tube('pin', [(px, s * .050, pz), (px, s * .0158, pz)], .0042, brass, parent)
        tube('tip', [(px, s * .0165, pz), (px, s * .0128, pz)], .0026, black_ox, parent)
        revolve('dial', [(.008, s * .056), (.017, s * .059), (.017, s * .070), (.01, s * .073)], brass, 30, parent, 18).location = (px, 0, pz)
        box('collar', (.024, .022, .026), enamel, (px + .006, s * .048, pz), .004, parent)

# ---------- hand tools ----------
def spoke_key(mat, parent=None):
    """Flat round key with a square slot, lying in XY with the slot opening towards +x at the origin."""
    j = .0019
    out = [(.0005, -j), (-.0045, -j), (-.0045, j), (.0005, j), (.0042, .0075)] + [(-.010 + .0162 * math.cos(t), .0162 * math.sin(t)) for t in [math.radians(32 + 296 * i / 40) for i in range(41)]] + [(.0042, -.0075)]
    return prism('key', out, .0052, mat, [circle(-.0158, 0, .0036, 20)], parent, .001)

def spanner(length, jaw, mat, loc, rz):
    """Combination spanner: open jaw one end, ring the other."""
    e = empty('spanner', loc=loc); e.rotation_euler.z = rz
    h = length / 2; R = jaw * 1.45; w = jaw * .62
    a = math.radians(20)
    head = [(h + R * math.cos(t), R * math.sin(t)) for t in [a + (TAU * .5 - .55 - a) * i / 14 for i in range(15)]]
    mouth_u = [(h + R * math.cos(a), R * math.sin(a)), (h - jaw * .15, jaw * .52), (h - jaw * .55, 0), (h - jaw * .15, -jaw * .52), (h + R * math.cos(-a), R * math.sin(-a))]
    upper = [(h + R * math.cos(t), R * math.sin(t)) for t in [a + (2.62 - a) * i / 14 for i in range(15)]]
    lower = [(h + R * math.cos(t), R * math.sin(t)) for t in [-2.62 + (2.62 - a) * i / 14 for i in range(15)]]
    ring = [(-h + R * .92 * math.cos(t), R * .92 * math.sin(t)) for t in [.52 + (TAU - 1.04) * i / 28 for i in range(29)]]
    out = lower + list(reversed(mouth_u))[1:-1] + upper + [(h - R - .004, w * .46), (0, w * .36)] + ring + [(0, -w * .36), (h - R - .004, -w * .46)]
    teeth = [(-h + jaw * (.56 if i % 2 else .66) * math.cos(TAU * i / 24), jaw * (.56 if i % 2 else .66) * math.sin(TAU * i / 24)) for i in range(24)]
    prism('body', out, .0065, mat, [teeth], e, .0018)
    return e

def allen(size, long, short, mat, loc, rz):
    e = empty('allen', loc=loc); e.rotation_euler.z = rz
    tube('l', [(0, 0, size), (long - size * 3, 0, size), (long - size, size * .8, size), (long, size * 3, size), (long, short, size)], size, mat, e, 0)
    return e

def chain(path, mat_plate, mat_roller, parent=None, pitch=.0127):
    """path: list of points; links are set along it, plates alternating outside and inside."""
    pts = [Vector(p) for p in path]; d = [0]
    for a, b in zip(pts, pts[1:]): d.append(d[-1] + (b - a).length)
    def at(s):
        for i in range(len(pts) - 1):
            if s <= d[i + 1]: return pts[i].lerp(pts[i + 1], (s - d[i]) / max(1e-9, d[i + 1] - d[i]))
        return pts[-1]
    return [at(i * pitch) for i in range(int(d[-1] / pitch) + 1)]

def plate_outline(L, r=.0043, waist=.0032):
    right = circle(L / 2, 0, r, 14, -math.radians(115), math.radians(115))
    left = circle(-L / 2, 0, r, 14, math.radians(65), math.radians(295))
    return right + [(0, waist)] + left + [(0, -waist)]

def chain_xy(points, z, parent=None):
    """A chain lying flat along a path in XY."""
    for i, (a, b) in enumerate(zip(points, points[1:])):
        mid = (a + b) / 2; ang = math.atan2((b - a).y, (b - a).x); outer = i % 2 == 0
        for s in (-1, 1):
            zz = z + s * (.0036 if outer else .0024)
            prism('plate', plate_outline((b - a).length), .0011, steel if outer else black_ox, parent=parent, bevel=.0004, loc=(mid.x, mid.y, zz - .00055), rz=ang)
        tube('roller', [(a.x, a.y, z - .0022), (a.x, a.y, z + .0022)], .0038, oily, parent, 6)
        tube('pinh', [(a.x, a.y, z - .0049), (a.x, a.y, z + .0049)], .0017, chrome, parent, 4)

# ---------- light ----------
def area(name, loc, target, size, power, col='ffffff', sy=None):
    l = bpy.data.lights.new(name, 'AREA'); l.energy = power; l.color = lin(col)
    l.shape = 'RECTANGLE'; l.size = size; l.size_y = sy or size
    o = bpy.data.objects.new(name, l); sc.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    o.visible_camera = False
    return o

def sun(direction, power, col, angle=1.2):
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = power; l.color = lin(col); l.angle = math.radians(angle)
    o = bpy.data.objects.new('sun', l); sc.collection.objects.link(o)
    o.rotation_euler = Vector(direction).normalized().to_track_quat('-Z', 'Y').to_euler()
    return o

def world(col, strength):
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (*lin(col), 1); bg.inputs[1].default_value = strength

def window(sun_dir, aim, dist=2.2, width=1.5, height=1.7):
    """Bars of a window standing between the sun and the scene, never in the picture."""
    d = Vector(sun_dir).normalized(); at = Vector(aim) - d * dist
    e = empty('window', loc=at); e.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    for x in (-width / 2, -width / 6 + .02, width / 6 + .06, width / 2):
        o = box('mull', (.055, height, .02), black_ox, (x, 0, 0), 0, e); o.visible_camera = False; o.visible_glossy = False
    for y in (-height / 2, .12, height / 2):
        o = box('tran', (width, .06, .02), black_ox, (0, y, 0), 0, e); o.visible_camera = False; o.visible_glossy = False
    for x, sx in ((-width * 1.1, width), (width * 1.1, width)):
        o = box('jamb', (sx, height * 3, .02), black_ox, (x, 0, 0), 0, e); o.visible_camera = False; o.visible_glossy = False

def camera(loc, target, lens, fstop=None, focus=None, shift=(0, 0)):
    cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
    co.location = loc; co.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    cam.lens = lens; cam.sensor_width = cam.sensor_height = 36; cam.sensor_fit = 'HORIZONTAL' if W >= H else 'VERTICAL'
    cam.shift_x, cam.shift_y = shift
    if fstop:
        cam.dof.use_dof = True; cam.dof.aperture_fstop = fstop
        cam.dof.focus_distance = ((Vector(focus or target)) - Vector(loc)).length
    return co

# ---------- shots ----------
AXLE = .43
def workshop_wheel(yaw):
    bench_m = beech('beech')
    box('bench', (3.4, 1.1, .08), bench_m, (.1, .02, -.04), .008)
    box('wall', (6, .1, 4), plaster('wall', 'b9bfb4'), (0, .72, .8), 0)
    rig = empty('rig'); rig.rotation_euler.z = math.radians(yaw)
    stand(rig, AXLE)
    spin = wheel(empty('hubpos', rig, (0, 0, AXLE)))
    return rig, spin

def props():
    k = spoke_key(brass); k.location = (-.175, -.02, 0); k.rotation_euler.z = 2.5; k.scale = (1.8, 1.8, 1.6)
    allen(.0045, .14, .055, black_ox, (-.43, -.005, 0), -.22)
    allen(.0034, .12, .045, black_ox, (-.44, .04, 0), -.05)
    spanner(.20, .012, chrome, (-.285, .15, 0), .16)
    for i, (x, y, r) in enumerate([(-.245, -.04, .0065), (-.222, -.058, .0065), (-.135, -.065, .008)]):
        o = revolve('washer', [(r * .5, 0), (r, 0), (r, .0018), (r * .5, .0018)], brass if i else steel, 32, closed=True)
        o.rotation_euler.x = math.pi / 2; o.location = (x, y, .0018)
    for o in (revolve('tin', [(.046, 0), (.048, .004), (.048, .046), (.050, .049), (.048, .052), (.043, .050), (.043, .038), (.0, .038)], chrome, 64),
              revolve('band', [(.0485, .010), (.049, .012), (.049, .038), (.0485, .040)], paint('tinred', '8f3421', .32, False), 64)):
        o.rotation_euler.x = math.pi / 2; o.location = (-.47, .19, 0)

LIGHT = Vector((.58, .68, -.34))  # late morning sun through the window, from the front left
def shot_hero(portrait=False):
    world('c9d2d8', .36)
    rig, spin = workshop_wheel(17)
    props()
    sun(LIGHT, 4.2, 'ffe4c2', .9)
    window(LIGHT, (0, .45, .55), 2.4, 1.7, 1.6)
    area('soft', (-1.5, -1.0, 1.1), (0, 0, .4), 1.0, 13, 'eef3ff')
    area('strip', (1.25, -.35, .75), (.1, 0, .45), .12, 9, 'fff2df', 1.3)
    area('rimlight', (.7, .45, 1.15), (0, 0, .5), .35, 8, 'ffd9a8')
    if portrait: camera((-.24, -2.3, .84), (.02, 0, .385), 80, 3.2, (.02, -.03, .47))
    else: camera((-.36, -2.34, .92), (-.235, 0, .405), 66, 3.2, (.02, -.03, .47), (0, -.018))
    return spin

def shot_nipple():
    world('c4ccd2', .3)
    rig, spin = workshop_wheel(0)
    # turn the wheel so one nipple near the top right faces the lens, and put the key on it
    i = 3; a = TAU * i / 32; side = 1 if i % 2 else -1; lead = 1 if (i // 2) % 2 else -1
    h = a + lead * 6 * TAU / 32
    rimp = Vector((.2975 * math.sin(a), side * .0022, .2975 * math.cos(a)))
    d = (rimp - Vector((FLANGE * math.sin(h), side * HUB_X, FLANGE * math.cos(h)))).normalized()
    pt = rimp - d * .0118
    k = spoke_key(brass, spin); x = Vector((0, -1, 0)).cross(d).normalized()
    if x.x < 0: x = -x
    xa = (x - d * x.dot(d)).normalized(); za = d; ya = za.cross(xa)
    k.matrix_parent_inverse = Matrix(); k.matrix_basis = Matrix((xa, ya, za)).transposed().to_4x4()
    k.location = pt - za * .0026; k.scale = (1.15, 1.15, 1.0)
    # the slot opens towards +x, so the handle reaches back towards -x
    bpy.context.view_layer.update()
    tgt = spin.matrix_world @ pt
    sun((.35, .75, -.55), 3.8, 'ffdfb6', 1.4)
    area('soft', (tgt.x - .35, tgt.y - .35, tgt.z + .25), tgt, .35, 2.6, 'eaf1ff')
    area('strip', (tgt.x + .28, tgt.y - .12, tgt.z - .02), tgt, .04, 1.3, 'ffe9c9', .5)
    area('back', (tgt.x + .1, tgt.y + .3, tgt.z + .2), tgt, .2, 2.4, 'ffd39c')
    camera((tgt.x - .045, tgt.y - .175, tgt.z - .185), (tgt.x - .012, tgt.y, tgt.z - .006), 82, 3.5, tgt)

def shot_bench():
    sc.view_settings.exposure = .45
    world('c4ccd2', .34)
    box('bench', (2, 1.4, .08), beech('beech'), (0, 0, -.04), .006)
    mat_m = rubber('mat', '2a2d2c', .72, 260, .8).m
    box('mat', (.60, .40, .006), mat_m, (.01, 0, .003), .012, rot=(0, 0, -.025))
    z = .0062
    for k, (L, j, x) in enumerate([(.232, .0125, -.235), (.214, .0115, -.183), (.197, .0105, -.134), (.180, .0095, -.089), (.165, .0085, -.047)]):
        spanner(L, j, chrome, (x, .175 - L / 2 - .02, z), math.pi / 2 + random.uniform(-.02, .02))
    for k, (s, L, sh) in enumerate([(.0050, .150, .062), (.0042, .135, .055), (.0034, .120, .048), (.0027, .104, .040), (.0021, .090, .034)]):
        allen(s, L, sh, black_ox, (.012 + k * .030, .155, z), -math.pi / 2)
    k = spoke_key(brass); k.location = (.215, .11, z); k.rotation_euler.z = 2.0; k.scale = (1.7, 1.7, 1.4)
    k = spoke_key(black_ox); k.location = (.252, .055, z); k.rotation_euler.z = 1.2; k.scale = (1.45, 1.45, 1.4)
    pts = [(-.262 + i * .0024, -.132 + .022 * math.sin(i * .045), 0) for i in range(150)]
    chain_xy(chain(pts, None, None), z + .0049)
    lever_m = paint('lever', 'c4551f', .42, False)
    for dx, rz in ((0, .10), (.036, .02)):
        out = [(-.062, -.0075), (.04, -.0065), (.056, -.003), (.064, .006), (.060, .010), (.052, .004), (.038, .0062), (-.062, .0075)] + circle(-.062, 0, .0075, 10, math.pi / 2, 3 * math.pi / 2)[1:-1]
        prism('lever', out, .0075, lever_m, [circle(-.052, 0, .0028, 14)], None, .0018, (.16 + dx * .4, -.075 - dx, z), rz)
    for i, (x, y, r) in enumerate([(.130, -.150, .009), (.155, -.162, .009), (.183, -.148, .0065), (.105, -.164, .0065), (.200, -.166, .005)]):
        revolve('washer', [(r * .52, 0), (r, 0), (r, .002), (r * .52, .002)], brass if i % 2 == 0 else steel, 40, closed=True).rotation_euler.x = math.pi / 2
        sc.collection.objects[-1].location = (x, y, z + .002)
    for x, y in ((.232, -.135), (.260, -.127), (.246, -.158)):  # hex nuts
        out = circle(0, 0, .0095, 6, .3, .3 + TAU)
        prism('nut', out, .007, steel, [circle(0, 0, .0048, 18)], None, .0012, (x, y, z), random.random())
    sun((.72, -.30, -.50), 6.0, 'ffe2bd', 1.6)
    window((.72, -.30, -.50), (.05, 0, 0), 1.6, 1.1, 1.2)
    area('soft', (-.2, .75, .65), (0, 0, 0), .7, 14, 'e6eeff')
    area('strip', (.7, .1, .28), (0, 0, 0), .08, 2.2, 'fff0da', .8)
    camera((0, -.10, 1.05), (0, -.004, 0), 62, 5.6)

def shot_drive():
    sc.view_settings.exposure = .3
    world('c4ccd2', .26)
    box('wall', (6, .1, 4), plaster('wall', '8f978d'), (0, .9, 0), 0)
    spin = empty('spin')
    def cog(teeth, y, mat, ph):
        R = teeth * .0127 / TAU
        out = []
        for t in range(teeth):
            for f, dr in ((0.00, -.0042), (.18, -.0036), (.30, .0016), (.42, .0040), (.58, .0040), (.70, .0016), (.82, -.0036)):
                a = TAU * (t + f) / teeth + ph
                out.append(((R + dr) * math.cos(a), (R + dr) * math.sin(a)))
        holes = []
        if teeth >= 17:
            for j in range(5):
                a0 = TAU * j / 5 + .22; a1 = TAU * (j + 1) / 5 - .22
                holes.append(circle(0, 0, R - .011, 14, a0, a1) + circle(0, 0, .024, 8, a0, a1)[::-1])
        o = prism('cog%d' % teeth, out, .0019, mat, holes + [circle(0, 0, .016, 30)], spin, .0005)
        o.rotation_euler.x = math.pi / 2; o.location.y = y
        return R
    sizes = [32, 28, 24, 21, 18, 16, 14, 12]
    for k, t in enumerate(sizes):
        cog(t, k * -.0072 + .030, chrome if k % 2 else steel, random.random())
        revolve('spacer', [(.022, k * -.0072 + .0235), (.022, k * -.0072 + .0280)], black_ox, 48, spin)
    revolve('lockring', [(.022, -.030), (.0215, -.025), (.022, -.022)], black_ox, 48, spin)
    revolve('lockface', [(.008, -.031), (.0135, -.031), (.0135, -.029)], polished, 14, spin, 15)
    tube('axle', [(0, -.06, 0), (0, .06, 0)], .0048, chrome, spin)
    # chain round the fourth sprocket, leaving to the lower left
    k = 3; T = sizes[k]; R = T * .0127 / TAU; y = k * -.0072 + .030 - .001
    pts = [Vector((-.34, y, R + .0))] + [Vector((R * math.cos(a), y, R * math.sin(a))) for a in [math.pi / 2 - TAU * .52 * i / 90 for i in range(91)]]
    pts.append(Vector((-.33, y, -R - .075)))
    links = chain([tuple(p) for p in pts], None, None)
    for i, (a, b) in enumerate(zip(links, links[1:])):
        mid = (a + b) / 2; ang = math.atan2((b - a).z, (b - a).x); outer = i % 2 == 0
        for s in (-1, 1):
            o = prism('plate', plate_outline((b - a).length), .0009, chrome if outer else black_ox, bevel=.0003)
            o.rotation_euler = (math.pi / 2, -ang, 0); o.location = (mid.x, y + s * (.0036 if outer else .0025) + .00045, mid.z)
        tube('roller', [(a.x, y - .0021, a.z), (a.x, y + .0021, a.z)], .0038, oily, None, 6)
        tube('pin', [(a.x, y - .0047, a.z), (a.x, y + .0047, a.z)], .0016, polished, None, 4)
    # the hub flange and spokes behind
    revolve('flange', [(.018, .052), (.034, .053), (.036, .056), (.018, .058)], polished, 64)
    for i in range(16):
        a = TAU * i / 16; h = a + (1 if i % 2 else -1) * .9
        tube('spoke', [(.033 * math.sin(a), .055, .033 * math.cos(a)), (.36 * math.sin(h), .075, .36 * math.cos(h))], .001, spoke_m)
    sun((.45, .70, -.55), 4.6, 'ffdcae', 1.0)
    window((.45, .70, -.55), (0, .5, -.1), 2.0, 1.4, 1.4)
    area('soft', (-.45, -.45, .30), (0, 0, 0), .45, 6.5, 'eaf1ff')
    area('strip', (.34, -.16, .02), (0, 0, 0), .05, 1.6, 'ffe6c2', .6)
    area('top', (.05, .02, .40), (0, 0, 0), .3, 2.0, 'ffd8a4')
    camera((-.17, -.47, .10), (-.040, 0, -.004), 85, 3.5, (-.02, -.001, .03))

os.makedirs(OUT, exist_ok=True)
sc.render.image_settings.file_format = 'PNG'
def render(path):
    sc.render.filepath = os.path.abspath(path); bpy.ops.render.render(write_still=True)

if SHOT in ('hero', 'phone'):
    spin = shot_hero(SHOT == 'phone')
    if not FRAMES:
        render(f'{OUT}/{SHOT}.png')
    else:
        # the box, in picture space, that the turning wheel and its shadows can touch
        bpy.context.view_layer.update()
        xs, ys = [], []
        for i in range(96):
            a = TAU * i / 96
            p = spin.matrix_world @ Vector((.357 * math.sin(a), 0, .357 * math.cos(a)))
            d = LIGHT.normalized()
            pts = [p, p + d * ((.67 - p.y) / d.y)]  # and its shadow on the wall
            if p.z > 0 and p.z / -d.z < (.67 - p.y) / d.y: pts[1] = p + d * (p.z / -d.z)  # or on the bench
            for q in pts:
                v = world_to_camera_view(sc, sc.camera, q); xs.append(v.x); ys.append(v.y)
        pad = .012
        x0, x1 = max(0, min(xs) - pad), min(1, max(xs) + pad)
        y0, y1 = max(0, min(ys) - pad), min(1, max(ys) + pad)
        px0, px1, py0, py1 = math.floor(x0 * W), math.ceil(x1 * W), math.floor(y0 * H), math.ceil(y1 * H)
        r = sc.render
        r.use_border = True; r.use_crop_to_border = True
        r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = px0 / W, px1 / W, py0 / H, py1 / H
        json.dump({'w': W, 'h': H, 'x': px0, 'y': H - py1, 'cw': px1 - px0, 'ch': py1 - py0, 'frames': FRAMES}, open(f'{OUT}/{SHOT}.json', 'w'))
        for f in range(FRAMES):
            path = f'{OUT}/{SHOT}-{f:02d}.png'
            if os.path.exists(path): continue
            spin.rotation_euler.y = math.radians(45) * f / FRAMES
            render(path)
else:
    {'nipple': shot_nipple, 'bench': shot_bench, 'drive': shot_drive}[SHOT]()
    render(f'{OUT}/{SHOT}.png')
