# Source of every picture on this site. Blender 5.3 as a Python module:
#   python scene.py --shot hero|hero-phone|macro|board|board-up|tray --w 1920 --h 1080 --spp 96 --out file.png [--map hero-map.js]
# The board layout here must match LAYOUT in board.js, so the page's needles sit on the photographed dials.
import bpy, bmesh, math, sys, random
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

argv = sys.argv[1:]
def arg(n, d): return type(d)(argv[argv.index('--' + n) + 1]) if '--' + n in argv else d
SHOT = arg('shot', 'hero'); W = arg('w', 960); H = arg('h', 540); SPP = arg('spp', 48); OUT = arg('out', 'shot.png')
rnd = random.Random(4)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; c = sc.cycles
c.device = 'CPU'; c.samples = SPP; c.use_adaptive_sampling = True; c.adaptive_threshold = .02
c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.sample_clamp_indirect = 5
c.max_bounces = 8; c.transmission_bounces = 8; c.caustics_reflective = False; c.caustics_refractive = False
sc.render.resolution_x = W; sc.render.resolution_y = H
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - Medium High Contrast'

# ---------- materials ----------
def lin(hexs):
    def f(v):
        v /= 255
        return v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4
    return tuple(f(int(hexs[i:i + 2], 16)) for i in (0, 2, 4))

def mat(name, col, rough=.5, metal=0.0, noise=0.0, scale=8, bump=0.0, bscale=60, rvar=0.0, **extra):
    m = bpy.data.materials.new(name); m.use_nodes = True
    t = m.node_tree; b = t.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    for k, v in extra.items(): b.inputs[k.replace('_', ' ')].default_value = v
    tc = t.nodes.new('ShaderNodeTexCoord')
    def tex(s, detail=6):
        n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = s; n.inputs['Detail'].default_value = detail
        t.links.new(tc.outputs['Object'], n.inputs['Vector']); return n.outputs['Fac']
    def remap(sock, lo, hi):
        r = t.nodes.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value = .3; r.inputs['From Max'].default_value = .7
        r.inputs['To Min'].default_value = lo; r.inputs['To Max'].default_value = hi; t.links.new(sock, r.inputs['Value']); return r.outputs['Result']
    if noise:
        x = t.nodes.new('ShaderNodeVectorMath'); x.operation = 'SCALE'; x.inputs[0].default_value = col
        t.links.new(remap(tex(scale), 1 - noise, 1 + noise), x.inputs['Scale']); t.links.new(x.outputs[0], b.inputs['Base Color'])
    if rvar: t.links.new(remap(tex(scale * 2.3), rough - rvar, rough + rvar), b.inputs['Roughness'])
    if bump:
        bp = t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 1; bp.inputs['Distance'].default_value = bump
        t.links.new(tex(bscale, 2), bp.inputs['Height']); t.links.new(bp.outputs[0], b.inputs['Normal'])
    return m

brass = mat('brass', (.72, .50, .18), .27, 1, noise=.18, scale=3, rvar=.10, bump=.0016, bscale=55)
brass_d = mat('brass_dark', (.34, .22, .08), .38, 1, noise=.3, scale=5, rvar=.12, bump=.002, bscale=40)
ivory = mat('ivory', lin('e9e1cb'), .52, noise=.07, scale=2.2, bump=.0012, bscale=45)
ink = mat('ink', lin('141c1a'), .55)
steel = mat('steel', (.035, .032, .03), .30, 1, rvar=.08, scale=6)
lino = mat('lino', lin('236b59'), .50, noise=.16, scale=.55, rvar=.09, bump=.006, bscale=26, Specular_IOR_Level=.3)
cord = mat('cord', lin('b9854a'), .85, noise=.2, scale=9, bump=.008, bscale=38, Sheen_Weight=.4)
opal = mat('opal', (.85, .78, .62), .12, Transmission_Weight=.5, IOR=1.45, Coat_Weight=.5, Emission_Color=(1, .62, .25, 1), Emission_Strength=.22)
glow = mat('glow', (.9, .62, .3), .3, Emission_Color=(1, .55, .18, 1), Emission_Strength=1.4)
oak = mat('oak', lin('a9763f'), .5, noise=.35, scale=1.4, bump=.004, bscale=30, rvar=.1)

def glass(name, col):
    return mat(name, col, .06, Transmission_Weight=.55, IOR=1.5, Coat_Weight=.6, Coat_Roughness=.03)

# ---------- mesh helpers ----------
def obj(name, me_or_data, m):
    o = bpy.data.objects.new(name, me_or_data); sc.collection.objects.link(o)
    if m: o.data.materials.append(m)
    return o

def lathe(name, profile, m, at=(0, 0, 0), seg=96, angle=32):
    bm = bmesh.new(); rings = []
    for r, z in profile:
        rings.append([bm.verts.new((r * math.cos(2 * math.pi * i / seg), r * math.sin(2 * math.pi * i / seg), z)) for i in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for i in range(seg): bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
    if profile[0][0] > 0: bm.faces.new(rings[0][::-1])
    if profile[-1][0] > 0: bm.faces.new(rings[-1])
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(angle))
    o = obj(name, me, m); o.location = at; return o

def box(name, size, at, m, bev=.01, rz=0.0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = obj(name, me, m); o.location = at; o.rotation_euler.z = rz
    if bev:
        md = o.modifiers.new('b', 'BEVEL'); md.width = min(bev, min(size) * .4); md.segments = 3
    return o

def text(s, at, size, m, extrude=.002):
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = s; cu.size = size; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.extrude = extrude
    o = obj('t', cu, m); o.location = at; return o

def wire(pts, r=.055):
    """A twisted three-strand cloth cord laid along the points (Catmull-Rom through them)."""
    P = [Vector(p) for p in pts]; Q = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
    path = []
    for i in range(1, len(Q) - 2):
        p0, p1, p2, p3 = Q[i - 1:i + 3]
        n = max(2, int((p2 - p1).length / .025))
        for k in range(n):
            t = k / n
            path.append(.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    path.append(P[-1])
    cu = bpy.data.curves.new('w', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r * .66; cu.bevel_resolution = 4; cu.use_fill_caps = True
    for strand in range(3):
        sp = cu.splines.new('POLY'); sp.points.add(len(path) - 1); run = 0.0
        for i, p in enumerate(path):
            if i: run += (p - path[i - 1]).length
            d = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
            side = d.cross(Vector((0, 0, 1))).normalized(); up = side.cross(d)
            a = run * 2 * math.pi / .36 + strand * 2 * math.pi / 3
            q = p + (side * math.cos(a) + up * math.sin(a)) * r * .48
            sp.points[i].co = (*q, 1)
    obj('w', cu, cord)

def sphere(at, r, m, seg=64):
    prof = [(max(0, r * math.sin(math.pi * i / 32)), -r * math.cos(math.pi * i / 32)) for i in range(33)]
    prof[0] = (0, -r); prof[-1] = (0, r)
    return lathe('s', prof, m, at, seg, 60)

# ---------- the board: keep in step with board.js ----------
IN = [(-4.6, 1.6), (-4.6, -1.6)]
HID = [(0, 2.5), (0, 0), (0, -2.5)]
OUTN = (4.4, 0)
# parameter index -> dial centre (same order as net.js)
DIALS = [(-2.3, 2.05), (-1.47, 1.19), (-2.94, 1.02), (-2.94, -1.02), (-1.47, -1.19), (-2.3, -2.05),
         (1.05, 3.05), (1.05, -.72), (1.05, -3.05), (2.2, 1.25), (2.2, 0), (2.2, -1.25), (4.4, -1.45)]
TRAINED = [3.38, -4.89, -2.72, -4.99, 6.25, -.12, 2.28, -2.36, -2.32, 6.83, -6.73, -6.82, -11.58]

def angle_of(v):  # radians clockwise from twelve o'clock
    return math.copysign(math.sqrt(min(abs(v), 12) / 12), v) * math.radians(140)

def polar(x, y, a, r, z): return (x + r * math.sin(a), y + r * math.cos(a), z)

def dial(x, y, R, value=None):
    k = R / .52
    at = (x, y, 0)
    lathe('rim', [(R * 1.02, 0), (R * 1.02, .05 * k), (R * .985, .075 * k), (R * .93, .15 * k), (R * .885, .162 * k), (R * .845, .15 * k), (R * .83, .098 * k), (R * .0, .098 * k)], brass, at)
    lathe('face', [(R * .825, .099 * k), (R * .825, .112 * k), (R * .815, .116 * k), (0, .116 * k)], ivory, at)
    z = .1185 * k
    for i in range(-12, 13):
        a = math.radians(140) * i / 12; big = i % 3 == 0
        px, py, _ = polar(x, y, a, R * (.70 if big else .73), z)
        box('tick', (R * (.022 if big else .010), R * (.13 if big else .065), .004), (px, py, z), ink, 0, -a)
    for v, s in ((0, '0'), (1, '1'), (-1, '1'), (4, '4'), (-4, '4'), (9, '9'), (-9, '9')):
        a = angle_of(v); px, py, _ = polar(x, y, a, R * .53, z)
        text(s, (px, py, z), R * .15, ink)
    text('\u2212', (x - R * .24, y - R * .50, z), R * .24, ink); text('+', (x + R * .24, y - R * .50, z), R * .24, ink)
    for i in range(3):
        px, py, _ = polar(x, y, math.radians(60 + 120 * i), R * .935, .15 * k)
        lathe('screw', [(R * .045, 0), (R * .045, .008 * k), (R * .03, .018 * k), (0, .02 * k)], brass_d, (px, py, .147 * k), 24)
        box('slot', (R * .07, R * .012, .006 * k), (px, py, .1665 * k), ink, 0, rnd.random() * 3)
    # knurled hub
    lathe('hub', [(R * .2, .116 * k), (R * .2, .14 * k), (R * .17, .15 * k), (R * .155, .235 * k), (R * .135, .25 * k), (0, .252 * k)], brass, at)
    for i in range(36):
        a = 2 * math.pi * i / 36
        box('knurl', (R * .018, R * .022, .07 * k), (x + R * .162 * math.cos(a), y + R * .162 * math.sin(a), .19 * k), brass, .003, a + math.pi / 2)
    if value is not None:
        a = angle_of(value); zz = .265 * k
        bm = bmesh.new()
        ax = Vector((math.sin(a), math.cos(a), 0)); side = Vector((ax.y, -ax.x, 0))
        base = Vector((x, y, zz))
        pts = [base - ax * R * .24 + side * R * .07, base - ax * R * .24 - side * R * .07, base - side * R * .095, base + ax * R * .77 - side * R * .012, base + ax * R * .77 + side * R * .012, base + side * R * .095]
        vs = [bm.verts.new(p) for p in pts]; bm.faces.new(vs)
        ext = bmesh.ops.extrude_face_region(bm, geom=bm.faces[:])
        for v in [e for e in ext['geom'] if isinstance(e, bmesh.types.BMVert)]: v.co.z += .016 * k
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        me = bpy.data.meshes.new('needle'); bm.to_mesh(me); bm.free(); obj('needle', me, steel)
        lathe('pin', [(R * .07, 0), (R * .065, .02 * k), (R * .035, .036 * k), (0, .04 * k)], brass, (x, y, zz + .016 * k), 32)

def lamp(x, y, R, lit):
    at = (x, y, 0)
    lathe('seat', [(R * 1.28, 0), (R * 1.28, .06), (R * 1.18, .1), (R * 1.0, .11), (R * .98, .2), (R * .86, .23), (R * .8, .18), (0, .18)], brass, at)
    prof = [(R * .8 * math.cos(math.pi / 2 * i / 24), .18 + R * .72 * math.sin(math.pi / 2 * i / 24)) for i in range(25)]
    prof[-1] = (0, .18 + R * .72)
    lathe('dome', prof, glow if lit else opal, at, 96, 60)

def post(x, y):
    at = (x, y, 0)
    lathe('pb', [(.42, 0), (.42, .07), (.38, .1), (.22, .12), (.2, .34), (.27, .36), (.28, .46), (.24, .49), (.1, .5), (.09, .58), (.06, .6), (0, .6)], brass, at, 72)
    for i in range(48):
        a = 2 * math.pi * i / 48
        box('kn', (.014, .022, .09), (x + .272 * math.cos(a), y + .272 * math.sin(a), .41), brass, .003, a + math.pi / 2)

def board(needles, lit, T=lambda p: p, small=.42):
    IN, HID, OUTN = [T(p) for p in globals()['IN']], [T(p) for p in globals()['HID']], T(globals()['OUTN'])
    DIALS = [T(p) for p in globals()['DIALS']]
    ends = []
    for j, h in enumerate(HID):
        for i, s in enumerate(IN): ends.append((2 * j + i, s, h))
        ends.append((9 + j, h, OUTN))
    for k, a, b in ends:
        d = Vector((*DIALS[k], 0))
        a3, b3 = Vector((*a, .075)), Vector((*b, .075))
        u, v = (a3 - d).normalized(), (b3 - d).normalized()
        wire([a3, a3.lerp(d + u * .75, .5) + Vector((0, 0, -.01)), d + u * .62 + Vector((0, 0, .002)), d + u * .3])
        wire([d + v * .3, d + v * .62 + Vector((0, 0, .002)), b3.lerp(d + v * .75, .5) + Vector((0, 0, -.01)), b3])
    for k, (node) in zip((6, 7, 8, 12), HID + [OUTN]):
        wire([Vector((*DIALS[k], .06)), Vector((*node, .06))], .03)
    for k, (x, y) in enumerate(DIALS):
        dial(x, y, small if k in (6, 7, 8, 12) else .565, TRAINED[k] if needles else None)
    for x, y in IN: post(x, y)
    for x, y in HID: lamp(x, y, .42, False)
    lamp(*OUTN, .62, lit)
    for label, (x, y) in (('x\u2081', IN[0]), ('x\u2082', IN[1])):
        box('plate', (.62, .34, .03), (x - .84, y, .015), brass, .012)
        text(label, (x - .84, y, .033), .25, ink)

# ---------- the tray of beads: the same points as Net.beads() ----------
def beads():
    state = [7]
    def r():
        a = (state[0] + 0x6D2B79F5) & 0xFFFFFFFF; state[0] = a
        t = ((a ^ (a >> 15)) * (a | 1)) & 0xFFFFFFFF
        t ^= (t + (((t ^ (t >> 7)) * (t | 61)) & 0xFFFFFFFF)) & 0xFFFFFFFF
        return ((t ^ (t >> 14)) & 0xFFFFFFFF) / 4294967296
    out = []
    for k in range(80):
        y = k % 2; turn = (k // 2 + r() * .6) / 40 * 2 * math.pi
        radius = .40 * math.sqrt(r()) if y else .70 + .22 * r()
        out.append((radius * math.cos(turn), radius * math.sin(turn), y))
    return out

def tray():
    S = 3.6
    box('floor', (2 * S + .2, 2 * S + .2, .12), (0, 0, .06), ivory, .02)
    for dx, dy, sx, sy in ((0, S + .25, 2 * S + .8, .34), (0, -S - .25, 2 * S + .8, .34), (S + .25, 0, .34, 2 * S + .16), (-S - .25, 0, .34, 2 * S + .16)):
        box('side', (sx, sy, .62), (dx, dy, .31), oak, .07)
    blue = glass('blue', lin('1f57c8')); red = glass('red', lin('d8412a'))
    for x, y, cls in beads():
        sphere((x * S, y * S, .12 + .155), .155, blue if cls else red, 48)

# ---------- light and camera ----------
def area(loc, target, size, power, col, sy=None):
    l = bpy.data.lights.new('a', 'AREA'); l.energy = power; l.color = col; l.size = size
    if sy: l.shape = 'RECTANGLE'; l.size_y = sy
    o = bpy.data.objects.new('a', l); sc.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False
    return o

def sun(direction, strength, col, soft):
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = strength; l.color = col; l.angle = math.radians(soft)
    o = bpy.data.objects.new('sun', l); sc.collection.objects.link(o)
    o.rotation_euler = (-Vector(direction)).to_track_quat('-Z', 'Y').to_euler()

def window(toward, dist, centre):
    """Window bars between the sun and the bench: they draw soft stripes and are never seen."""
    d = Vector(toward).normalized(); c = Vector(centre) + d * dist
    q = d.to_track_quat('Z', 'Y')
    def bar(u, v, su, sv):
        o = box('bar', (su, sv, .05), c + q @ Vector((u, v, 0)), ink, 0)
        o.rotation_euler = q.to_euler(); o.visible_camera = False; o.visible_glossy = False; o.visible_diffuse = False
    for u in (-12.5, -7.6, -2.9, 6.8, 11.5): bar(u, 0, .5, 26)
    bar(0, 6.2, 30, 3.0); bar(0, -8.5, 30, 3.0)

wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True
bg = wd.node_tree.nodes['Background']; bg.inputs[0].default_value = (.55, .66, .72, 1); bg.inputs[1].default_value = .22

cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
def look(target, azim, elev, dist, lens, fstop=None, focus=None):
    a, e = math.radians(azim), math.radians(elev)
    off = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))) * dist
    co.location = Vector(target) + off
    co.rotation_euler = (-off).to_track_quat('-Z', 'Y').to_euler(); cam.lens = lens; cam.sensor_width = 36
    cam.clip_end = 400
    if fstop:
        cam.dof.use_dof = True; cam.dof.aperture_fstop = fstop
        cam.dof.focus_distance = (Vector(focus or target) - co.location).length

if SHOT != 'tray':
    box('bench', (90, 70, .4), (0, 0, -.2), lino, 0)
else:
    box('bench', (90, 70, .4), (0, 0, -.2), lino, 0)

SUN = (-.62, .50, .60)
sun(SUN, 4.6, (1.0, .90, .76), 1.6)
area((9, -7, 8), (0, 0, 0), 9, 260, (.82, .90, 1.0))
area((-3, 11, 5), (0, 0, 0), 2.0, 320, (1.0, .93, .82), 12)

def fit(rect):
    """Zoom and shift the camera until the whole network fills rect (x0, y0, x1, y1 in output pixels)."""
    pts = [Vector((x + dx, y + dy, .2)) for x, y in DIALS + HID for dx in (-.6, .6) for dy in (-.6, .6)]
    pts += [Vector((OUTN[0] + dx, dy, .6)) for dx in (-.8, .8) for dy in (-.8, .8)]
    pts += [Vector((x + dx, y + dy, .1)) for x, y in IN for dx in (-1.2, .45) for dy in (-.45, .45)]
    x0, y0, x1, y1 = rect
    for _ in range(12):
        bpy.context.view_layer.update()
        q = [world_to_camera_view(sc, co, p) for p in pts]
        xs = [v.x * W for v in q]; ys = [(1 - v.y) * H for v in q]
        cam.lens *= min((x1 - x0) / (max(xs) - min(xs)), (y1 - y0) / (max(ys) - min(ys)))
        bpy.context.view_layer.update()
        q = [world_to_camera_view(sc, co, p) for p in pts]
        xs = [v.x * W for v in q]; ys = [(1 - v.y) * H for v in q]
        cam.shift_x += ((max(xs) + min(xs)) / 2 - (x0 + x1) / 2) / max(W, H)
        cam.shift_y += ((y0 + y1) / 2 - (max(ys) + min(ys)) / 2) / max(W, H)

def mapping():
    """Where each dial face and lamp falls in the picture, so that the page can draw live needles on the photograph."""
    bpy.context.view_layer.update()
    def px(p):
        v = world_to_camera_view(sc, co, Vector(p)); return (v.x * W, (1 - v.y) * H)
    dials = []
    for k, (x, y) in enumerate(DIALS):
        R = .42 if k in (6, 7, 8, 12) else .565
        z = .265 * R / .52
        o, ax, ay = px((x, y, z)), px((x + 1, y, z)), px((x, y - 1, z))
        dials.append([round(v, 4) for v in ((ax[0] - o[0]) / 100, (ax[1] - o[1]) / 100, (ay[0] - o[0]) / 100, (ay[1] - o[1]) / 100)] + [round(o[0], 1), round(o[1], 1)])
    lamps = []
    for (x, y), R in [(h, .42) for h in HID] + [(OUTN, .62)]:
        o = px((x, y, .18 + R * .45)); e = px((x + R * .95, y, .18 + R * .45))
        r = math.hypot(e[0] - o[0], e[1] - o[1])
        lamps.append([round(o[0], 1), round(o[1], 1), round(r, 1), round(r * .9, 1)])
    return {'w': W, 'h': H, 'dials': dials, 'lamps': lamps}

if SHOT in ('hero', 'hero-phone'):
    board(False, False); window(SUN, 22, (0, 0, 0))
    if SHOT == 'hero':
        look((-.4, 0, .2), -13, 50, 36, 80, .14, (-1.2, -.8, .3)); fit((860, 140, 1830, 950))
    else:
        look((-.3, 0, .2), -82, 60, 36, 80, .3, (-.6, 0, .3)); fit((28, 30, 772, 690))
    MAP = arg('map', '')
    if MAP:
        import json, os
        head = "/* Written by scene.py --map: where the dials and lamps fall in the two first-screen pictures. */\nglobalThis.HERO = "
        old = open(MAP).read() if os.path.exists(MAP) else ''
        both = json.loads(old.split('globalThis.HERO = ')[1].rstrip().rstrip(';')) if 'globalThis.HERO = ' in old else {}
        both['wide' if SHOT == 'hero' else 'narrow'] = mapping()
        open(MAP, 'w').write(head + json.dumps(both, separators=(',', ':')) + ';\n')
elif SHOT == 'board-up':
    board(False, False, lambda p: (-p[1], p[0]), .47)
    cam.type = 'ORTHO'; cam.ortho_scale = 11.4; co.location = (0, -.275, 30); co.rotation_euler = (0, 0, 0)
elif SHOT == 'macro':
    board(True, True); window(SUN, 22, (-6, 3, 0))
    look((-2.55, -1.12, .1), -26, 40, 7.4, 90, .09, (-2.94, -1.02, .25))
elif SHOT == 'board':
    board(False, False)
    cam.type = 'ORTHO'; cam.ortho_scale = 12.8; co.location = (0, 0, 30); co.rotation_euler = (0, 0, 0)
elif SHOT == 'tray':
    tray(); window(SUN, 22, (3, -1, 0))
    look((-.15, -.25, .2), -20, 50, 27, 90, .2, (0, -1, .3))

sc.render.image_settings.file_format = 'PNG'
sc.render.filepath = OUT if OUT.startswith('/') else __import__('os').path.abspath(OUT)
bpy.ops.render.render(write_still=True)
