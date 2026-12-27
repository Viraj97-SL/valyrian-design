"""Pictures for calm-clinic. Run with Blender as a module (bpy 5.3):
   python scene.py --shot hero|heroP|tray0..tray4|sand0..sand8|timer|door|pencil --w 1600 --h 1000 --spp 160 --out out.png
Units are metres at real size, so the depth of field behaves like a real lens."""
import bpy, bmesh, math, sys, random
from mathutils import Vector, Matrix

argv = sys.argv[1:]
def arg(n, d): return type(d)(argv[argv.index('--' + n) + 1]) if '--' + n in argv else d
SHOT, W, H, SPP, OUT = arg('shot', 'hero'), arg('w', 800), arg('h', 500), arg('spp', 32), arg('out', 'out.png')
random.seed(7)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
c = sc.cycles
c.device = 'CPU'; c.samples = SPP; c.use_adaptive_sampling = True; c.adaptive_threshold = .015
c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'
c.max_bounces = 10; c.glossy_bounces = 6; c.transmission_bounces = 10; c.transparent_max_bounces = 12
c.sample_clamp_indirect = 6
sc.render.resolution_x, sc.render.resolution_y = W, H
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - Medium High Contrast'

def lin(hexs):
    f = lambda v: v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4
    return tuple(f(int(hexs[i:i + 2], 16) / 255) for i in (0, 2, 4))

# ---------- geometry ----------
def link(o, parent=None):
    sc.collection.objects.link(o)
    if parent: o.parent = parent
    return o
def mesh(name, bm, mat, angle=35, parent=None):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(mat)
    for p in me.polygons: p.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(angle))
    return link(bpy.data.objects.new(name, me), parent)
def loft(rings, cap=(True, True)):
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in r] for r in rings]
    for a, b in zip(vs, vs[1:]):
        n = len(a)
        for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    for r, on in ((vs[0], cap[0]), (vs[-1], cap[1])):
        if on: bm.faces.new(r)
    return bm
def lathe(name, prof, mat, seg=72, angle=35, cap=(True, True), parent=None):
    rings = [[(r * math.cos(2 * math.pi * j / seg), r * math.sin(2 * math.pi * j / seg), z) for j in range(seg)] for r, z in prof]
    return mesh(name, loft(rings, cap), mat, angle, parent)
def rrect(w, h, r, z, n=12):
    pts = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n); pts.append((cx + r * math.cos(a), cy + r * math.sin(a), z))
    return pts
def tube(name, pts, radii, mat, seg=20, parent=None):
    """A round bar along a path, radius per point."""
    pts = [Vector(p) for p in pts]; rings = []; up = Vector((0, 0, 1)); side = None
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        side = t.orthogonal().normalized() if side is None else (side - t * side.dot(t)).normalized()
        other = t.cross(side)
        rings.append([p + (side * math.cos(a) + other * math.sin(a)) * radii[i] for a in (2 * math.pi * j / seg for j in range(seg))])
    return mesh(name, loft(rings), mat, 40, parent)
def bez(p0, p1, p2, p3, n):
    P = [Vector(p) for p in (p0, p1, p2, p3)]
    return [P[0] * (1 - t) ** 3 + P[1] * 3 * t * (1 - t) ** 2 + P[2] * 3 * t * t * (1 - t) + P[3] * t ** 3 for t in (i / (n - 1) for i in range(n))]
def empty(name, loc=(0, 0, 0), rz=0):
    o = link(bpy.data.objects.new(name, None)); o.location = loc; o.rotation_euler.z = math.radians(rz); return o

# ---------- materials ----------
def mat(name, col, rough=.5, metal=0, **kw):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1)
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    for k, v in kw.items(): b.inputs[k.replace('_', ' ')].default_value = v
    return m
def nodes(m):
    t = m.node_tree; return t, t.nodes['Principled BSDF']
def noise(t, scale, detail=4, stretch=(1, 1, 1)):
    tc = t.nodes.new('ShaderNodeTexCoord'); mp = t.nodes.new('ShaderNodeMapping'); n = t.nodes.new('ShaderNodeTexNoise')
    t.links.new(tc.outputs['Object'], mp.inputs[0]); mp.inputs['Scale'].default_value = stretch
    t.links.new(mp.outputs[0], n.inputs['Vector']); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail
    return n.outputs['Fac']
def vary(m, scale, lo, hi, stretch=(1, 1, 1)):
    """Roughness that is not the same everywhere."""
    t, b = nodes(m); r = t.nodes.new('ShaderNodeMapRange')
    t.links.new(noise(t, scale, 5, stretch), r.inputs[0])
    r.inputs[1].default_value = .3; r.inputs[2].default_value = .7; r.inputs[3].default_value = lo; r.inputs[4].default_value = hi
    t.links.new(r.outputs[0], b.inputs['Roughness'])
    return m
def bump(m, height, strength, dist, normal=None):
    t, b = nodes(m); n = t.nodes.new('ShaderNodeBump'); n.inputs['Strength'].default_value = strength; n.inputs['Distance'].default_value = dist
    t.links.new(height, n.inputs['Height']); t.links.new(n.outputs[0], b.inputs['Normal']); return n
def clear(name, ior, tint=(1, 1, 1), rough=0.0):
    """Glass or water that lets light through to its own shadow."""
    m = mat(name, tint, rough, IOR=ior, Transmission_Weight=1.0)
    t, b = nodes(m); out = t.nodes['Material Output']
    lp = t.nodes.new('ShaderNodeLightPath'); tr = t.nodes.new('ShaderNodeBsdfTransparent'); mx = t.nodes.new('ShaderNodeMixShader')
    tr.inputs[0].default_value = (*[.5 + .5 * v for v in tint], 1)
    t.links.new(lp.outputs['Is Shadow Ray'], mx.inputs[0]); t.links.new(b.outputs[0], mx.inputs[1])
    t.links.new(tr.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], out.inputs[0])
    return m

steel = vary(mat('steel', (.6, .615, .625), .24, 1), 2600, .22, .27, (.02, 1, 1))
satin = vary(mat('satin', (.62, .63, .64), .32, 1), 1800, .29, .36, (.05, 1, 1))
chrome = mat('chrome', (.8, .81, .82), .08, 1)
silvering = mat('silvering', (.93, .94, .95), .01, 1)
paper = mat('paper', lin('8cc7bb'), .86)
t_, _ = nodes(paper); vor = t_.nodes.new('ShaderNodeTexVoronoi'); tc_ = t_.nodes.new('ShaderNodeTexCoord')
t_.links.new(tc_.outputs['Object'], vor.inputs['Vector']); vor.inputs['Scale'].default_value = 620
first = bump(paper, vor.outputs['Distance'], .5, .00035)
cotton = mat('cotton', (.84, .83, .8), 1.0, Sheen_Weight=.5, Sheen_Roughness=.6, Subsurface_Weight=.4, Subsurface_Scale=.003)
t_, _ = nodes(cotton); bump(cotton, noise(t_, 700, 9, (.3, 1, 1)), 1, .0022)
linen = mat('linen', lin('17655f'), .92, Sheen_Weight=.35, Sheen_Roughness=.5)
t_, _ = nodes(linen)
def wave(t, direction):
    w = t.nodes.new('ShaderNodeTexWave'); tc = t.nodes.new('ShaderNodeTexCoord'); t.links.new(tc.outputs['Object'], w.inputs['Vector'])
    w.bands_direction = direction; w.inputs['Scale'].default_value = 330; w.inputs['Distortion'].default_value = 1.6; w.inputs['Detail Scale'].default_value = 3
    return w.outputs['Fac']
add = t_.nodes.new('ShaderNodeMath'); t_.links.new(wave(t_, 'X'), add.inputs[0]); t_.links.new(wave(t_, 'Y'), add.inputs[1])
bump(linen, add.outputs[0], .5, .0004)
porcelain = mat('porcelain', (.82, .83, .8), .12, Coat_Weight=.6, Coat_Roughness=.05)
paste = mat('paste', lin('6cc3b4'), .3, Subsurface_Weight=.3, Subsurface_Scale=.004)
glass = clear('glass', 1.5, (.96, .99, .98))
water = clear('water', 1.333 / 1.0, (.93, .985, .975))
sand = mat('sand', lin('e0703f'), .9)
t_, _ = nodes(sand); bump(sand, noise(t_, 2600, 3), 1, .0006)
oak = mat('oak', (.4, .22, .1), .42, Coat_Weight=.2)
t_, b_ = nodes(oak); ramp = t_.nodes.new('ShaderNodeValToRGB'); n_ = noise(t_, 70, 9, (1, 9, 9))
t_.links.new(n_, ramp.inputs[0]); ramp.color_ramp.elements[0].position = .38; ramp.color_ramp.elements[0].color = (*lin('8a5a34'), 1)
ramp.color_ramp.elements[1].position = .66; ramp.color_ramp.elements[1].color = (*lin('c99a67'), 1)
t_.links.new(ramp.outputs[0], b_.inputs['Base Color']); bump(oak, n_, .2, .0003)
top = mat('worktop', lin('d2e1dd'), .5)
t_, b_ = nodes(top); ramp = t_.nodes.new('ShaderNodeValToRGB'); t_.links.new(noise(t_, 420, 2), ramp.inputs[0])
ramp.color_ramp.elements[0].position = .34; ramp.color_ramp.elements[0].color = (*lin('b4c6c1'), 1)
ramp.color_ramp.elements[1].position = .44; ramp.color_ramp.elements[1].color = (*lin('d2e1dd'), 1)
t_.links.new(ramp.outputs[0], b_.inputs['Base Color']); bump(top, noise(t_, 55, 4), .12, .001)

cardstock = mat('cardstock', (.82, .81, .77), .75)
t_, _ = nodes(cardstock); bump(cardstock, noise(t_, 1500, 6), .25, .0002)
inked = mat('inked', lin('10383a'), .6); faint = mat('faint', lin('8ea5a3'), .7)
lacquer = mat('lacquer', lin('d9643a'), .28, Coat_Weight=.5); graphite = mat('graphite', (.04, .04, .045), .35, .6)
# ---------- objects ----------
def plane(z, size, m):
    bm = bmesh.new(); s = size / 2
    bm.faces.new([bm.verts.new(p) for p in ((-s, -s, z), (s, -s, z), (s, s, z), (-s, s, z))])
    return mesh('plane', bm, m)

TW, TH = .30, .21
def tray(parent):
    prof = [(-.016, .0006, .03), (-.006, .0006, .03), (-.002, .0022, .03), (.004, .013, .03), (.0085, .0145, .031), (.012, .013, .032), (.009, .0112, .031), (.002, .0035, .028), (-.010, .0028, .024)]
    mesh('tray', loft([rrect(TW + 2 * d, TH + 2 * d, r + max(d, 0), z) for d, z, r in prof]), steel, 50, parent)
    bm = loft([rrect(TW - .05, TH - .045, .006, .0032), rrect(TW - .05, TH - .045, .006, .0038)])
    mesh('liner', bm, paper, 30, parent)

def handle(parent):
    """The part a mirror and a probe share: smooth end, knurled grip, neck. Lies along +x from -0.085."""
    prof = [(.0006, 0), (.0022, .0008), (.0027, .004), (.0027, .02), (.0022, .024), (.0031, .028)]
    z = .03
    while z < .074:
        prof += [(.0031, z), (.00345, z + .0006), (.00345, z + .0012), (.0031, z + .0018)]; z += .0022
    prof += [(.0031, .076), (.0022, .080), (.00205, .096), (.0015, .10), (.00135, .104)]
    o = lathe('handle', prof, satin, 40, 30, parent=parent); o.rotation_euler.y = math.pi / 2; o.location.x = -.085
    return .019

def mirror(loc, rz):
    e = empty('mirror', loc, rz); x = handle(e)
    neck = bez((x - .001, 0, 0), (x + .016, 0, 0), (x + .02, 0, -.0005), (x + .034, 0, -.0005), 16)
    tube('mneck', neck, [.00135 - .0004 * i / 15 for i in range(16)], chrome, parent=e)
    head = lathe('mhead', [(.001, -.0022), (.0095, -.0022), (.0112, -.0008), (.0112, .0012), (.0104, .0018), (.0101, .0012)], chrome, 96, 30, (True, False), e)
    face = lathe('mface', [(.0101, .0012), (.0001, .00121)], silvering, 96, 30, (False, True), e)
    for o in (head, face): o.location = (x + .044, 0, -.0005); o.rotation_euler.y = math.radians(-7); o.rotation_euler.x = math.radians(-4)

def probe(loc, rz):
    e = empty('probe', loc, rz); x = handle(e)
    pts = bez((x - .001, 0, 0), (x + .018, 0, 0), (x + .03, .0005, 0), (x + .036, .006, 0), 18) + bez((x + .036, .006, 0), (x + .042, .012, 0), (x + .036, .018, 0), (x + .029, .0135, 0), 18)[1:]
    tube('tip', pts, [.00135 - .00122 * (i / (len(pts) - 1)) ** .8 for i in range(len(pts))], chrome, parent=e)

def tweezers(loc, rz):
    e = empty('tweezers', loc, rz)
    for s in (1, -1):
        pts = bez((-.075, s * .0012, 0), (-.04, s * .007, 0), (.01, s * .0085, 0), (.044, s * .0035, 0), 30) + bez((.044, s * .0035, 0), (.056, s * .0016, 0), (.062, s * .0008, 0), (.074, s * .0007, -.0012), 14)[1:]
        n = len(pts)
        o = tube('arm', pts, [.0017 if i < 30 else .0017 - .0012 * (i - 30) / (n - 31) for i in range(n)], satin, parent=e)
        o.scale.z = .8
    b = tube('join', [(-.079, 0, 0), (-.072, 0, 0), (-.063, 0, 0)], [.0016, .0024, .0012], satin, parent=e); b.scale.z = .8

def roll(loc, rz, L=.036, R=.0052, parent=None):
    rings = []; seg = 56; n = 34
    for i in range(n + 1):
        x = -L / 2 + L * i / n; end = min(i, n - i)
        k = (.55, .86, .97)[end] if end < 3 else 1
        rings.append([(x + random.uniform(-.0004, .0004), R * k * (1 + random.uniform(-.09, .09) + .05 * math.sin(j * 5 * 2 * math.pi / seg + i * .5)) * math.cos(a), R * k * (1 + random.uniform(-.09, .09)) * math.sin(a)) for j, a in ((j, 2 * math.pi * j / seg) for j in range(seg))])
    o = mesh('roll', loft(rings), cotton, 80, parent); o.location = loc; o.rotation_euler.z = math.radians(rz)
    fuzz = bpy.data.curves.new('fuzz', 'CURVE'); fuzz.dimensions = '3D'; fuzz.bevel_depth = .000035; fuzz.bevel_resolution = 0; fuzz.materials.append(cotton)
    for i in range(1500):
        x = random.uniform(-L / 2, L / 2); a = random.uniform(0, 2 * math.pi); p = Vector((x, R * .96 * math.cos(a), R * .96 * math.sin(a)))
        d = Vector((random.uniform(-1, 1), math.cos(a) * random.random(), math.sin(a) * random.random())).normalized() * random.uniform(.0005, .0016)
        sp = fuzz.splines.new('POLY'); sp.points.add(1); sp.points[0].co = (*p, 1); sp.points[1].co = (*(p + d), 1)
    f = link(bpy.data.objects.new('fuzz', fuzz), parent); f.location = loc; f.rotation_euler.z = math.radians(rz)

def dish(loc):
    e = empty('dish', loc)
    lathe('dish', [(.010, 0), (.0165, .001), (.019, .006), (.0196, .0145), (.0188, .0158), (.0174, .0152), (.0166, .009), (.012, .0055), (.001, .0048)], porcelain, 96, 40, parent=e)
    prof = [(.0168, .0090), (.0150, .0112), (.0118, .0118), (.0092, .0145), (.0062, .0142), (.004, .0172), (.0016, .0182), (.0003, .0205)]
    rings = [[((r * (1 + .09 * math.sin(3 * a + z * 700))) * math.cos(a), r * (1 + .09 * math.sin(3 * a + z * 700)) * math.sin(a), z) for a in (2 * math.pi * j / 72 for j in range(72))] for r, z in prof]
    mesh('paste', loft(rings), paste, 60, e)

def tumbler(loc, level=.062):
    e = empty('tumbler', loc)
    lathe('glass', [(.001, .0004), (.026, .0004), (.0292, .002), (.0303, .008), (.0345, .094), (.0346, .0962), (.0338, .0972), (.0328, .096), (.0287, .012), (.027, .0098), (.001, .0095)], glass, 96, 40, parent=e)
    r = lambda z: .02885 + (z - .012) * (.0329 - .0288) / .084
    lathe('water', [(.001, .0094), (.027, .0097), (r(.013), .013), (r(level), level), (r(level) - .0012, level - .0006), (.001, level - .0006)], water, 96, 40, parent=e)

def spline2(P, steps=10):
    """Catmull-Rom through (r, z) points."""
    P = [P[0]] + P + [P[-1]]
    return [tuple(.5 * (2 * P[i][k] + (P[i + 1][k] - P[i - 1][k]) * t + (2 * P[i - 1][k] - 5 * P[i][k] + 4 * P[i + 1][k] - P[i + 2][k]) * t * t + (3 * P[i][k] - P[i - 1][k] - 3 * P[i + 1][k] + P[i + 2][k]) * t ** 3) for k in (0, 1))
            for i in range(1, len(P) - 2) for t in (j / steps for j in range(steps))] + [P[-1]]
R = .0225
LOWER = [(.008, .009), (.017, .0105), (R, .02), (R, .030), (.019, .040), (.008, .0505), (.0032, .055), (.0029, .058)]
OUTER = spline2(LOWER + [(r, .116 - z) for r, z in LOWER[::-1]])
def inner(z):
    for (r0, z0), (r1, z1) in zip(OUTER, OUTER[1:]):
        if z0 <= z <= z1 and z1 > z0: return r0 + (r1 - r0) * (z - z0) / (z1 - z0) - .0011
    return R - .0011
SLOPE = .55
def pile(h, floor, sign, top):
    """Profile and volume of sand whose surface is z = h + sign * SLOPE * r, resting on `floor` inside the glass."""
    zs = [floor + (top - floor) * i / 240 for i in range(241)]
    wall = []
    for z in zs:
        if z > h + sign * SLOPE * inner(z): break
        wall.append((inner(z), z))
    if not wall: return None, 0
    edge = wall[-1][0]
    surf = [(r, h + sign * SLOPE * r) for r in (max(edge * (1 - i / 40), .0002) for i in range(41))]
    vol = sum(3.14159 * ((a[0] + b[0]) / 2) ** 2 * (b[1] - a[1]) for a, b in zip(wall, wall[1:]))
    vol += sum(3.14159 * ((a[0] + b[0]) / 2) ** 2 * (b[1] - a[1]) for a, b in zip([wall[-1]] + surf, surf))
    return [(.0002, floor)] + wall + surf, vol
def fill(share_v, floor, sign, top):
    lo, hi = floor - .03, top + .03
    for _ in range(40):
        mid = (lo + hi) / 2
        if pile(mid, floor, sign, top)[1] < share_v: lo = mid
        else: hi = mid
    return pile(hi, floor, sign, top)[0]
V = 1.0e-5 * 1.9

def timer(loc, rz=0, left=.62):
    """`left` is the share of the sand still in the top bulb."""
    e = empty('timer', loc, rz)
    for z0, z1 in ((0, .009), (.107, .116)):
        lathe('cap', [(.001, z0), (.031, z0), (.0325, z0 + .0015), (.0325, z1 - .0015), (.031, z1), (.001, z1)], oak, 96, 35, parent=e)
    for k in range(3):
        a = 2 * math.pi * k / 3 + .5
        lathe('post', [(.0024, .008), (.0024, .108)], satin, 20, parent=e).location = (.027 * math.cos(a), .027 * math.sin(a), 0)
    ins = [(r - .0008, min(max(z, .0098), .1062)) for r, z in OUTER]
    lathe('bulbs', OUTER + ins[::-1] + OUTER[:1], glass, 128, 60, (False, False), e)
    if left < .999: lathe('sandlow', fill(V * (1 - left), .0101, -1, .056), sand, 128, 80, parent=e)
    if left > .001: lathe('sandhigh', fill(V * left, .0592, 1, .105), sand, 128, 80, parent=e)
    if .001 < left < .999: lathe('stream', [(.00045, .016), (.0006, .0605)], sand, 12, parent=e)

def card(loc, rz, lines=True):
    """The plan you agree before anything is done: a printed card and a pencil."""
    e = empty('card', loc, rz)
    mesh('card', loft([rrect(.066, .086, .0025, 0), rrect(.066, .086, .0025, .0007)]), cardstock, 30, e)
    def stripe(y, x0, x1, t, m):
        mesh('rule', loft([rrect(x1 - x0, t, t / 2.2, .00072, 3), rrect(x1 - x0, t, t / 2.2, .00078, 3)]), m, 30, e).location.x = (x0 + x1) / 2
        e.children[-1].location.y = y
    stripe(.030, -.025, .006, .0042, inked)
    for i, y in enumerate((.014, .003, -.008, -.019) if lines else ()):
        stripe(y, -.025, (.004, .010, -.002, .007)[i], .0016, faint); stripe(y, .016, .025, .0016, faint)
    stripe(-.028, -.025, .025, .0006, inked); stripe(-.035, .012, .025, .0028, inked)

def pencil(loc, rz):
    e = empty('pencil', loc, rz); R = .0038
    def hexring(x, r, wob=0):
        pts = []
        for k in range(6):
            for j in range(8):
                t = j / 8; a0, a1 = math.pi / 3 * k, math.pi / 3 * (k + 1)
                y = math.cos(a0) * (1 - t) + math.cos(a1) * t; z = math.sin(a0) * (1 - t) + math.sin(a1) * t
                pts.append((x, y * r, z * r))
        return pts
    mesh('shaft', loft([hexring(-.058, R), hexring(.038, R)]), lacquer, 30, e)
    mesh('wood', loft([hexring(.038, R), hexring(.053, .0011)]), oak, 30, e)
    mesh('lead', loft([hexring(.053, .0011), hexring(.0572, .00008)]), graphite, 30, e)

# ---------- the set ----------
Z = .0038
LIFT = None   # the group raised for this step
def group(name):
    return empty(name, (0, 0, 0))
def into(g, fn, *a):
    before = set(sc.collection.objects)
    fn(*a)
    for o in set(sc.collection.objects) - before:
        if o.parent is None: o.parent = g
def table():
    plane(0, 6, top)
if SHOT.startswith('tray'):
    table(); tray(empty('t'))
    G_ = {k: group(k) for k in ('look', 'check', 'clean', 'plan')}
    into(G_['look'], mirror, (-.022, .052, Z + .0032), 0)
    into(G_['check'], probe, (-.022, .019, Z + .0036), 0)
    into(G_['clean'], tweezers, (-.032, -.016, Z + .0022), 0)
    into(G_['clean'], dish, (-.078, -.055, Z))
    for x, a in ((-.022, 86), (-.007, 93), (.008, 89)): into(G_['clean'], roll, (x, -.053, Z + .0052), a)
    into(G_['plan'], card, (.082, -.003, Z), -3)
    into(G_['plan'], pencil, (.121, -.012, Z + .0036), 92)
    LIFT = (None, 'look', 'check', 'clean', 'plan')[int(SHOT[4])]
    if LIFT: G_[LIFT].location.z = .022
elif SHOT.startswith('hero'):
    table()
    tray(empty('t', (.02, -.012, 0), -7))
    mirror((-.022, -.058, Z + .0032), 12)
    card((.075, .004, Z), -10)
    pencil((.122, -.012, Z + .0036), 80)
    tumbler((-.062, .148, 0))
    timer((.082, .148, 0), 20)
elif SHOT == 'timer':
    table()
    tray(empty('t', (.02, -.02, 0), 0))
    timer((.085, .142, 0), 20)
elif SHOT.startswith('sand'):
    timer((0, 0, 0), 24, 1 - int(SHOT[4:]) / 8)
    pl = plane(0, 1, top); pl.is_shadow_catcher = True
elif SHOT == 'pencil':
    pencil((0, 0, .0036), 0)
    pl = plane(0, 1, top); pl.is_shadow_catcher = True
elif SHOT == 'door':
    plaster = mat('plaster', lin('e3e6df'), .92)
    t_, _ = nodes(plaster); bump(plaster, noise(t_, 45, 9), .25, .006)
    painted = vary(mat('painted', lin('1c5f58'), .38), 9, .32, .46)
    stone = mat('stone', lin('b9b5aa'), .8)
    t_, b_ = nodes(stone); ramp = t_.nodes.new('ShaderNodeValToRGB'); t_.links.new(noise(t_, 60, 8), ramp.inputs[0])
    ramp.color_ramp.elements[0].position = .38; ramp.color_ramp.elements[0].color = (*lin('9d998f'), 1); ramp.color_ramp.elements[1].position = .62; ramp.color_ramp.elements[1].color = (*lin('c9c5ba'), 1)
    t_.links.new(ramp.outputs[0], b_.inputs['Base Color']); bump(stone, noise(t_, 90, 9), .3, .004)
    mortar = mat('mortar', lin('8c897f'), .95)
    mattex = mat('doormat', lin('57524a'), 1.0)
    t_, _ = nodes(mattex); bump(mattex, noise(t_, 260, 3), 1, .012)
    brass = vary(mat('brass', lin('d8b06a'), .25, 1), 30, .2, .34)
    frost = clear('frost', 1.45, (.9, .97, .96), .32)
    room = mat('room', lin('d9d2c3'), .9)
    def box(x0, x1, y0, y1, z0, z1, m, bev=.004):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts: v.co = Vector(((x0 + x1) / 2 + v.co.x * (x1 - x0), (y0 + y1) / 2 + v.co.y * (y1 - y0), (z0 + z1) / 2 + v.co.z * (z1 - z0)))
        o = mesh('box', bm, m, 30)
        md = o.modifiers.new('bv', 'BEVEL'); md.width = bev; md.segments = 3
        return o
    # wall with a doorway from x -0.55 to 0.55, 2.25 high
    box(-4, -.62, 0, .24, 0, 3.4, plaster); box(.62, 4, 0, .24, 0, 3.4, plaster); box(-.62, .62, 0, .24, 2.32, 3.4, plaster)
    for x0, x1 in ((-.62, -.54), (.54, .62)): box(x0, x1, .02, .2, 0, 2.32, painted)
    box(-.54, .54, .02, .2, 2.24, 2.32, painted)
    # the door: a frame of painted wood round a tall frosted pane
    box(-.536, -.38, .08, .13, .008, 2.235, painted); box(.38, .536, .08, .13, .008, 2.235, painted)
    box(-.38, .38, .08, .13, .008, .30, painted); box(-.38, .38, .08, .13, 2.07, 2.235, painted)
    box(-.38, .38, .102, .112, .30, 2.07, frost, .001)
    box(-.7, .7, .9, .94, 0, 2.6, room)
    for z in (.82, 1.36): box(.395, .425, .02, .085, z - .012, z + .012, brass)
    lathe('pull', [(.001, .76), (.019, .765), (.019, 1.415), (.001, 1.42)], brass, 40).location = (.41, .015, 0)
    # number and a small sandglass mark on the wall
    cu = bpy.data.curves.new('n', 'FONT'); cu.body = '3'; cu.size = .24; cu.extrude = .008; cu.bevel_depth = .0015; cu.align_x = 'CENTER'
    n3 = link(bpy.data.objects.new('n', cu)); n3.location = (.9, -.012, 1.52); n3.rotation_euler.x = math.pi / 2; cu.materials.append(brass)
    # paving flush with the threshold: no step
    box(-4, 4, -3, .24, -.2, -.012, mortar, 0)
    random.seed(3)
    for row in range(7):
        y1 = -row * .42 + .02; x = -3.6 + (row % 2) * .34
        while x < 3.6:
            if row == 0 and -.68 < x + .34 < .68: x += .68; continue
            box(x + .004, x + .676, y1 - .415, y1 - .004, -.05, 0 + random.uniform(-.0012, .0012), stone, .006); x += .68
    box(-.876, .476, -.40, .235, -.05, .001, stone, .004)
    box(-.46, .46, -.36, -.04, 0, .007, mattex, .003)
    # a slatted bench to the left and a plain pot of grasses to the right
    for k in range(4): box(-1.95, -.92, -.40 + k * .085, -.33 + k * .085, .43, .47, oak, .008)
    for x in (-1.85, -1.04): box(x, x + .045, -.38, -.09, 0, .43, satin, .008)
    lathe('pot', [(.001, 0), (.13, .002), (.19, .34), (.195, .37), (.175, .37), (.165, .33), (.001, .32)], porcelain, 80).location = (1.3, -.22, 0)
    leaf = mat('leaf', lin('5f7d55'), .6, Subsurface_Weight=.3, Subsurface_Scale=.01)
    for i in range(520):
        a = random.uniform(0, 6.283); rr = random.random() ** .5 * .12; lean = random.uniform(.05, .34); h = random.uniform(.3, .72)
        p0 = Vector((1.3 + rr * math.cos(a), -.22 + rr * math.sin(a), .33)); d = Vector((math.cos(a), math.sin(a), 0))
        pts = bez(p0, p0 + Vector((0, 0, h * .5)), p0 + d * lean * .4 + Vector((0, 0, h)), p0 + d * lean + Vector((0, 0, h * .92)), 9)
        tube('blade', pts, [.0026 * (1 - j / 9) + .0003 for j in range(9)], leaf, 5)

# ---------- light ----------
def area(loc, target, sx, sy, power, col=(1, 1, 1)):
    l = bpy.data.lights.new('a', 'AREA'); l.shape = 'RECTANGLE'; l.size = sx; l.size_y = sy; l.energy = power; l.color = col
    o = link(bpy.data.objects.new('a', l)); o.location = loc; o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False
    return o
sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 4.6; sun.angle = math.radians(1.6); sun.color = (1, .86, .66)
so = link(bpy.data.objects.new('sun', sun)); SUNDIR = Vector((-.55, .42, .72)).normalized(); so.rotation_euler = SUNDIR.to_track_quat('Z', 'Y').to_euler()
if SHOT.startswith(('hero', 'tray', 'timer')):
    blocker = mat('blk', (0, 0, 0), 1)
    def bar(at, width, length, rz):
        mid = Vector(at) + SUNDIR * 1.4
        bm = bmesh.new(); ax = Vector((math.cos(rz), math.sin(rz), 0)); ay = Vector((-ax.y, ax.x, 0))
        bm.faces.new([bm.verts.new(mid + ax * sx * length / 2 + ay * sy * width / 2) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
        o = mesh('bar', bm, blocker); o.visible_camera = False; o.visible_glossy = False; o.visible_diffuse = False
    bar((-.30, .06, 0), .03, 1.6, math.radians(58))
    bar((-.36, -.09, 0), .075, 1.6, math.radians(58))
    bar((-.22, .31, 0), .07, 1.6, math.radians(58))
lights = [sun]
if SHOT == 'door':
    SUNDIR = Vector((-.5, -.62, .6)).normalized(); so.rotation_euler = SUNDIR.to_track_quat('Z', 'Y').to_euler()
    sun.energy = 3.6; sun.angle = math.radians(.8)
    area((0, .55, 1.4), (0, 0, 1.2), .8, 1.6, 14, (1, .9, .74))
    area((2.5, -2.0, 1.8), (0, 0, 1), 1.5, 1.5, 18, (.9, .96, 1))
else:
    lights += [area((-.7, -.15, .45), (0, 0, 0), .5, .7, 2.0, (.9, .96, 1)), area((.15, .65, .5), (0, 0, 0), .9, .25, 4.0, (.93, .97, 1)),
               area((.6, -.25, .3), (0, 0, 0), .08, .6, 1.2), area((0, -.1, .9), (0, 0, 0), .7, .5, 1.6, (1, .98, .95))]
if SHOT.startswith('tray'):
    # seen only in polished surfaces: gives the small mirror something bright to show
    card_ = area((-.185, .14, .55), (-.052, .064, 0), .2, .2, .32, (.95, .98, 1)); card_.visible_diffuse = False
wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True
bg = wd.node_tree.nodes['Background']; bg.inputs[0].default_value = (*lin('cfdcda'), 1); bg.inputs[1].default_value = .7 if SHOT == 'door' else .36
# ---------- camera ----------
if SHOT.startswith('tray'): sc.view_settings.exposure = -.25
cam = bpy.data.cameras.new('c'); co = link(bpy.data.objects.new('c', cam)); sc.camera = co; cam.sensor_width = 36; cam.clip_start = .01
def look(target, azim, elev, dist, lens, fstop, focus=None, shift=(0, 0)):
    t = Vector(target); a, e = math.radians(azim), math.radians(elev)
    off = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))) * dist
    co.location = t + off; co.rotation_euler = (-off).to_track_quat('-Z', 'Y').to_euler()
    cam.lens = lens; cam.shift_x, cam.shift_y = shift
    cam.dof.use_dof = True; cam.dof.aperture_fstop = fstop
    cam.dof.focus_distance = (Vector(focus) - co.location).length if focus else dist
if SHOT == 'hero':
    look((.022, .05, .025), -10, 33, .99, 70, 4.0, (.05, .01, .006), (-.222, .01))
elif SHOT == 'heroP':
    look((.03, .055, .035), -6, 36, .93, 70, 4.5, (.06, .02, .01))
elif SHOT.startswith('tray'):
    look((0, 0, 0), 0, 89.9, .86, 85, 8)
elif SHOT == 'timer':
    look((.085, .142, .056), -20, 9, .40, 85, 3.2, (.085, .12, .05), (-.16, 0))
elif SHOT.startswith('sand'):
    SUNDIR = Vector((-.3, -.25, .92)).normalized(); so.rotation_euler = SUNDIR.to_track_quat('Z', 'Y').to_euler()
    look((.004, 0, .058), 0, 9, .42, 85, 11)
    sc.render.film_transparent = True; c.film_transparent_glass = True
elif SHOT == 'pencil':
    sun.angle = math.radians(40); sun.energy = 2.2
    look((0, 0, 0), 0, 89.9, .30, 85, 11)
    sc.render.film_transparent = True
elif SHOT == 'door':
    look((.02, 0, 1.05), -17, 11, 5.4, 52, 5.6, (.2, 0, 1.0))
sc.render.image_settings.color_mode = 'RGBA' if sc.render.film_transparent else 'RGB'
sc.render.image_settings.file_format = 'PNG'
sc.render.filepath = OUT
bpy.ops.render.render(write_still=True)

if LIFT:
    # Second pass: the rest of the tray dims, the thing in hand stays in the light. Boxes are metres on the tray.
    from PIL import Image, ImageDraw, ImageEnhance, ImageFilter
    l, r, b, t = {'look': (-.112, .066, .037, .072), 'check': (-.112, .040, .004, .037), 'clean': (-.112, .040, -.070, -.002), 'plan': (.043, .130, -.052, .048)}[LIFT]
    fw, fh = .86 * 36 / 85, .86 * 36 / 85 * H / W
    im = Image.open(OUT).convert('RGB')
    mask = Image.new('L', im.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle(((.5 + l / fw) * W, (.5 - t / fh) * H, (.5 + r / fw) * W, (.5 - b / fh) * H), radius=W * .022, fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(W * .009))
    dim = ImageEnhance.Color(ImageEnhance.Brightness(im).enhance(.74)).enhance(.65)
    Image.composite(ImageEnhance.Brightness(im).enhance(1.07), dim, mask).save(OUT)

