"""Blender source for every picture on the homes-agent page: one flat, one set of dimensions.

    python scene.py --shots dollhouse-1000,living-am,living-pm --out /tmp/render --scale 1 --spp 64
    python scene.py --shots all --out /tmp/render
    python scene.py --plan images/plan.json          # dimensions and hotspots, no render

Needs `bpy` 5.3, numpy and pillow. Metres; x is east, y is north, z is up. Shots are
`<room>-<am|pm>[-empty]` and `dollhouse-<HHMM>[-empty]`. The plan on the page is drawn from
the same ROOMS, WINDOWS and DOORS tables below, so plan, pictures and figures agree.
Cloth (duvet, throws, towels) is simulated on each run with fixed seeds.
"""
import bpy, bmesh, math, random, sys, os, json
import numpy as np
from mathutils import Vector, Matrix, noise as mnoise

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
def arg(n, d): return type(d)(argv[argv.index('--' + n) + 1]) if '--' + n in argv else d
SHOTS, OUT, SCALE, SPP = arg('shots', 'living-am'), arg('out', 'render'), arg('scale', 1.0), arg('spp', 56)
PLAN = arg('plan', '')

# ---------------------------------------------------------------- the flat (single source of truth)
H, CUT = 2.55, 2.30      # ceiling height; height the roofless model is cut at
ROOMS = {  # id: (name, x0, y0, x1, y1)
    'living':  ('Living room', 0.0, 0.0, 4.9, 3.9),
    'bedroom': ('Main bedroom', 5.02, 0.0, 9.2, 3.9),
    'kitchen': ('Kitchen', 0.0, 4.02, 3.4, 7.2),
    'study':   ('Second bedroom', 6.3, 4.02, 9.2, 7.2),
    'bath':    ('Bathroom', 3.52, 5.62, 6.18, 7.2),
    'hall':    ('Hall', 3.52, 4.02, 6.18, 5.5),
}
WINDOWS = [  # wall side, position along the wall, width, sill, head
    ('S', 1.00, 1.50, .55, 2.18), ('S', 3.05, 1.00, .55, 2.18), ('W', 1.90, 1.50, .80, 2.18),
    ('S', 6.55, 1.50, .80, 2.18), ('E', 1.55, 1.30, .80, 2.18),
    ('W', 5.75, 1.20, 1.10, 2.18), ('N', 1.55, 1.20, 1.10, 2.18),
    ('E', 5.55, 1.30, .85, 2.18), ('N', 7.55, 1.00, .85, 2.18),
    ('N', 4.95, .80, 1.40, 2.10),
]
DOORS = [  # axis the wall runs along, wall centre line, start, end
    ('x', 3.96, 3.75, 4.75),   # hall - living
    ('x', 3.96, 5.15, 6.05),   # hall - bedroom
    ('y', 3.46, 4.30, 5.25),   # hall - kitchen
    ('y', 6.24, 4.30, 5.25),   # hall - second bedroom
    ('x', 5.56, 4.15, 5.05),   # hall - bathroom
]
INNER = [  # internal walls: (x0, y0, x1, y1)
    (0, 3.9, 9.2, 4.02), (4.9, 0, 5.02, 3.9), (3.4, 4.02, 3.52, 7.2), (6.18, 4.02, 6.3, 7.2), (3.52, 5.5, 6.18, 5.62),
]
BED = (1.60, 2.00)

# ---------------------------------------------------------------- scene
random.seed(11); rng = random.Random(5)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
def coll(n):
    c = bpy.data.collections.new(n); sc.collection.children.link(c); return c
SHELL, FURN, CEIL, OUTSIDE = coll('shell'), coll('furn'), coll('full'), coll('outside')
LOW = coll('low')      # walls cut for the model; CEIL holds the full-height walls and the ceiling
LEAVES = {}
CUR = SHELL
def link(o): CUR.objects.link(o); return o

# ---------------------------------------------------------------- materials
class Mat:
    def __init__(s, name):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True
        s.t = s.m.node_tree; s.t.nodes.clear()
        s.out = s.n('OutputMaterial'); s.b = s.n('BsdfPrincipled'); s.l(s.b.outputs[0], s.out.inputs[0])
    def n(s, k, **kw):
        x = s.t.nodes.new('ShaderNode' + k)
        for a, v in kw.items(): setattr(x, a, v)
        return x
    def l(s, a, b): s.t.links.new(a, b)
    def set(s, **kw):
        for k, v in kw.items(): s.b.inputs[k.replace('_', ' ')].default_value = v
    def coord(s, scale=(1, 1, 1), per_object=True):
        tc = s.n('TexCoord'); mp = s.n('Mapping'); s.l(tc.outputs['Object'], mp.inputs[0])
        mp.inputs['Scale'].default_value = scale
        if per_object:
            oi = s.n('ObjectInfo'); sh = s.n('VectorMath', operation='SCALE')
            sh.inputs[0].default_value = (13.7, 5.1, 9.3); s.l(oi.outputs['Random'], sh.inputs['Scale'])
            s.l(sh.outputs[0], mp.inputs['Location'])
        return mp.outputs[0]
    def noise(s, vec, scale, detail=4, rough=.55, dist=0.0):
        x = s.n('TexNoise'); s.l(vec, x.inputs['Vector'])
        for k, v in (('Scale', scale), ('Detail', detail), ('Roughness', rough), ('Distortion', dist)):
            x.inputs[k].default_value = v
        return x.outputs['Fac']
    def ramp(s, f, stops):
        x = s.n('ValToRGB'); s.l(f, x.inputs[0]); e = x.color_ramp.elements
        while len(e) < len(stops): e.new(.5)
        for i, (p, c) in enumerate(stops): e[i].position = p; e[i].color = (*c, 1)
        return x.outputs[0]
    def math(s, op, a, b):
        x = s.n('Math', operation=op)
        for i, v in enumerate((a, b)):
            if hasattr(v, 'links'): s.l(v, x.inputs[i])
            else: x.inputs[i].default_value = v
        return x.outputs[0]
    def bump(s, layers):
        prev = None
        for h, strength, dist in layers:
            x = s.n('Bump'); s.l(h, x.inputs['Height'])
            x.inputs['Strength'].default_value = strength; x.inputs['Distance'].default_value = dist
            if prev: s.l(prev, x.inputs['Normal'])
            prev = x.outputs[0]
        s.l(prev, s.b.inputs['Normal'])

def lin(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in c)
def mul(c, k): return tuple(min(1, v * k) for v in c)
_cache = {}
def memo(f):
    def g(*a, **k):
        key = (f.__name__, a, tuple(sorted(k.items())))
        if key not in _cache: _cache[key] = f(*a, **k)
        return _cache[key]
    return g

@memo
def plain(col, rough=.5, metal=0.0, bumps=.04, scale=40, coat=0.0, var=.12):
    m = Mat('plain'); v = m.coord(); n = m.noise(v, scale, 4, .6); big = m.noise(v, 2.5, 3, .6)
    c = lin(col)
    m.l(m.ramp(m.math('ADD', m.math('MULTIPLY', n, .5), m.math('MULTIPLY', big, .5)), [(.35, mul(c, 1 - var)), (.65, mul(c, 1 + var * .5))]), m.b.inputs['Base Color'])
    m.set(Metallic=metal, Coat_Weight=coat)
    m.l(m.math('ADD', m.math('MULTIPLY', big, .3), rough - .15), m.b.inputs['Roughness'])
    m.bump([(n, bumps, .004)])
    return m.m

@memo
def wall_paint(col, rough=.9):
    m = Mat('wall'); v = m.coord(per_object=False); c = lin(col)
    big = m.noise(v, .9, 5, .62, .6); mid = m.noise(v, 7, 3, .55, .8); fine = m.noise(v, 70, 3, .6)
    m.l(m.ramp(big, [(.3, mul(c, .93)), (.7, mul(c, 1.03))]), m.b.inputs['Base Color'])
    m.set(Roughness=rough, Specular_IOR_Level=.25)
    m.bump([(mid, .25, .008), (fine, .3, .002)])
    return m.m

@memo
def wood(col, rough=.4, axis=0, board_var=.22):
    m = Mat('wood'); s3 = [13, 13, 13]; s3[axis] = .9
    v = m.coord(tuple(s3)); c = lin(col)
    grain = m.noise(v, 2.0, 7, .66, 1.8); pore = m.noise(v, 22, 3, .6)
    r = m.ramp(grain, [(.30, mul(c, .62)), (.47, mul(c, 1.12)), (.56, mul(c, .82)), (.72, mul(c, 1.06))])
    oi = m.n('ObjectInfo'); hsv = m.n('HueSaturation'); m.l(r, hsv.inputs['Color'])
    m.l(m.math('ADD', m.math('MULTIPLY', oi.outputs['Random'], board_var), 1 - board_var / 2), hsv.inputs['Value'])
    m.l(hsv.outputs[0], m.b.inputs['Base Color'])
    wear = m.noise(m.coord(), 3.5, 4, .65)
    m.l(m.math('ADD', m.math('MULTIPLY', wear, .45), rough - .22), m.b.inputs['Roughness'])
    m.bump([(grain, .18, .002), (pore, .25, .001)])
    return m.m

@memo
def linen(col, weave=300, sheen=.4, trans=0.0, crease=1.0, slubs=.14):
    m = Mat('linen'); v = m.coord(); c = lin(col)
    a = m.noise(m.coord((1, 14, 14)), 7, 3, .6); b = m.noise(m.coord((14, 1, 14)), 7, 3, .6)
    wx = m.n('TexWave', bands_direction='X'); wy = m.n('TexWave', bands_direction='Y')
    for w in (wx, wy):
        m.l(v, w.inputs['Vector']); w.inputs['Scale'].default_value = weave / 6.28
        w.inputs['Distortion'].default_value = 3; w.inputs['Detail Scale'].default_value = 4
    cloth = m.math('MAXIMUM', wx.outputs['Fac'], wy.outputs['Fac'])
    tone = m.math('MULTIPLY', m.math('ADD', a, b), .5)
    m.l(m.ramp(tone, [(.40, mul(c, 1 - slubs)), (.60, mul(c, 1 + slubs * .4))]), m.b.inputs['Base Color'])
    m.set(Roughness=.93, Sheen_Weight=sheen, Sheen_Roughness=.4, Specular_IOR_Level=.15)
    creases = m.noise(v, 6, 3, .55, 1.4)
    m.bump([(creases, .45 * crease, .018), (tone, .5, .002), (cloth, .6, .0012)])
    if trans:
        t = m.n('BsdfTranslucent'); t.inputs['Color'].default_value = (*c, 1)
        tr = m.n('BsdfTransparent'); tr.inputs['Color'].default_value = (.95, .93, .9, 1)
        mix = m.n('MixShader'); mix.inputs[0].default_value = trans
        m.l(m.b.outputs[0], mix.inputs[1]); m.l(t.outputs[0], mix.inputs[2])
        mix2 = m.n('MixShader'); mix2.inputs[0].default_value = .18
        m.l(mix.outputs[0], mix2.inputs[1]); m.l(tr.outputs[0], mix2.inputs[2]); m.l(mix2.outputs[0], m.out.inputs[0])
    return m.m

@memo
def boucle(col, scale=130):
    m = Mat('boucle'); v = m.coord(); c = lin(col)
    vo = m.n('TexVoronoi'); m.l(v, vo.inputs['Vector']); vo.inputs['Scale'].default_value = scale
    n = m.noise(v, scale * .45, 3, .6); big = m.noise(v, 3, 3, .6)
    m.l(m.ramp(m.math('ADD', vo.outputs['Distance'], m.math('MULTIPLY', big, .4)), [(.2, mul(c, 1.08)), (.9, mul(c, .72))]), m.b.inputs['Base Color'])
    m.set(Roughness=.95, Sheen_Weight=.5, Sheen_Roughness=.5, Specular_IOR_Level=.15)
    m.bump([(n, .6, .006), (m.math('SUBTRACT', 1, vo.outputs['Distance']), .8, .006)])
    return m.m

@memo
def glow(col, strength):
    m = Mat('glow'); e = m.n('Emission'); e.inputs[0].default_value = (*lin(col), 1); e.inputs[1].default_value = strength
    m.l(e.outputs[0], m.out.inputs[0]); return m.m

@memo
def glass(rough=0.0, tint='#ffffff'):
    m = Mat('glass'); m.set(Base_Color=(*lin(tint), 1), Transmission_Weight=1.0, IOR=1.46, Roughness=rough)
    lp = m.n('LightPath'); tr = m.n('BsdfTransparent'); tr.inputs[0].default_value = (.9, .9, .9, 1)
    mix = m.n('MixShader'); m.l(lp.outputs['Is Shadow Ray'], mix.inputs[0])
    m.l(m.b.outputs[0], mix.inputs[1]); m.l(tr.outputs[0], mix.inputs[2]); m.l(mix.outputs[0], m.out.inputs[0])
    return m.m

def picture(name, rgb, rough=.8, bump=0.0, sheen=0.0):
    """A material from a numpy picture (sRGB, 0..1), mapped by UV."""
    h, w, _ = rgb.shape
    img = bpy.data.images.new(name, w, h, alpha=True)
    img.pixels = np.dstack([rgb[::-1], np.ones((h, w))]).astype(np.float32).ravel(); img.pack()
    m = Mat(name); t = m.n('TexImage', image=img, extension='REPEAT'); m.l(t.outputs[0], m.b.inputs['Base Color'])
    m.set(Roughness=rough, Sheen_Weight=sheen, Specular_IOR_Level=.3)
    if bump:
        n = m.noise(m.coord(), 160, 3, .7); m.bump([(n, 1, bump)])
    return m.m

def vnoise(h, w, cell, seed):
    r = np.random.default_rng(seed); g = r.random((h // cell + 2, w // cell + 2))
    y, x = np.mgrid[0:h, 0:w] / cell; yi, xi = y.astype(int), x.astype(int); fy, fx = y - yi, x - xi
    return (g[yi, xi] * (1 - fx) * (1 - fy) + g[yi, xi + 1] * fx * (1 - fy) + g[yi + 1, xi] * (1 - fx) * fy + g[yi + 1, xi + 1] * fx * fy)

def hexrgb(h): return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])

def rug_pic(base, ink, second, kind, seed):
    h, w = 700, 1000; a = np.zeros((h, w, 3)) + hexrgb(base); y, x = np.mgrid[0:h, 0:w].astype(float)
    wob = (vnoise(h, w, 24, seed) - .5) * 14
    u, v = x + wob, y + wob[::-1]
    def paint(mask, col): a[mask] = hexrgb(col)
    if kind == 'diamond':
        d = (np.abs((u % 200) - 100) + np.abs((v % 240) - 120) * .8)
        paint(np.abs(d - 92) < 7, ink); paint(np.abs(d - 30) < 5, second)
        paint((np.abs(v - 45) < 14) | (np.abs(v - h + 45) < 14), second); paint((np.abs(v - 80) < 5) | (np.abs(v - h + 80) < 5), ink)
    else:
        for cx, wid, col in ((90, 46, ink), (170, 8, second), (500, 120, second), (600, 10, ink), (840, 30, ink), (900, 60, second)):
            paint(np.abs(u - cx) < wid, col)
    weave = (np.sin(x * 1.3) * np.sin(y * 1.1)) * .05 + (vnoise(h, w, 3, seed + 1) - .5) * .28 + (vnoise(h, w, 60, seed + 2) - .5) * .16
    return np.clip(a * (1 + weave[..., None]), 0, 1)

def art_pic(seed, cols):
    h, w = 500, 400; r = np.random.default_rng(seed); a = np.zeros((h, w, 3)) + hexrgb('#e9e2d3'); y, x = np.mgrid[0:h, 0:w].astype(float)
    wob = (vnoise(h, w, 30, seed) - .5) * 26
    for i, c in enumerate(cols):
        cx, cy = r.uniform(100, 300), 110 + i * 110 + r.uniform(-30, 30); R = r.uniform(60, 130)
        if i % 2: m = (np.abs(x + wob - cx) < R) & (np.abs(y + wob - cy) < R * .55)
        else: m = (x + wob - cx) ** 2 + (y + wob - cy) ** 2 < R * R * .8
        a[m] = a[m] * .08 + hexrgb(c) * .92
    a *= 1 + (vnoise(h, w, 2, seed + 3) - .5)[..., None] * .12
    return np.clip(a, 0, 1)

# ---------------------------------------------------------------- geometry
def mesh_obj(name, bm, mat, smooth=True, angle=40):
    me = bpy.data.meshes.new(name); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    o = link(bpy.data.objects.new(name, me)); me.materials.append(mat)
    if smooth:
        for p in me.polygons: p.use_smooth = True
        me.set_sharp_from_angle(angle=math.radians(angle))
    return o

def box(size, loc, mat, bevel=.006, rot=(0, 0, 0), seg=2, name='box'):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    bevel = min(bevel, min(size) * .45)
    if bevel > 0: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=seg, affect='EDGES', profile=.5)
    o = mesh_obj(name, bm, mat); o.location = loc; o.rotation_euler = rot
    return o

def bx(x0, y0, z0, x1, y1, z1, mat, bevel=.004):
    return box((x1 - x0, y1 - y0, z1 - z0), ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), mat, bevel)

def soft(size, loc, mat, r=.05, puff=(0, 0, 0), rot=(0, 0, 0), wr=.004, n=16, seam=True, name='soft'):
    """An upholstered block: rounded corners, faces that belly out, small wrinkles."""
    h = [s / 2 for s in size]; r = min(r, min(h) * .98)
    bm = bmesh.new(); seed = rng.uniform(0, 50)
    for axis in range(3):
        a, b = [(1, 2), (0, 2), (0, 1)][axis]
        for sg in (-1, 1):
            vs = []
            for i in range(n + 1):
                row = []
                for j in range(n + 1):
                    u, w = math.sin((i / n - .5) * math.pi), math.sin((j / n - .5) * math.pi)
                    p = [0, 0, 0]; p[axis] = sg * h[axis]; p[a] = u * h[a]; p[b] = w * h[b]
                    c = [max(-(h[k] - r), min(h[k] - r, p[k])) for k in range(3)]
                    d = Vector([p[k] - c[k] for k in range(3)])
                    q = Vector(c) + (d.normalized() * r if d.length else d)
                    q[axis] += sg * puff[axis] * max(0, (1 - u * u) * (1 - w * w)) ** .5
                    row.append(bm.verts.new(q))
                vs.append(row)
            for i in range(n):
                for j in range(n): bm.faces.new((vs[i][j], vs[i + 1][j], vs[i + 1][j + 1], vs[i][j + 1]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    if wr:
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.normal_update()
        for v, nv in [(v, v.normal.copy()) for v in bm.verts]:
            v.co += nv * wr * (mnoise.noise(v.co * 6.5 + Vector((seed, seed, seed))) + .4 * mnoise.noise(v.co * 19))
    o = mesh_obj(name, bm, mat, angle=75); o.location = loc; o.rotation_euler = rot
    return o

def cushion(loc, mat, size=(.46, .46), thick=.14, rot=(0, 0, 0), wr=.008):
    """A scatter cushion or pillow: pinched at the corners, fat in the middle."""
    n = 26; bm = bmesh.new(); seed = rng.uniform(0, 90)
    def pt(i, j, s):
        u, v = 2 * i / n - 1, 2 * j / n - 1
        e = max(0, (1 - u ** 4) * (1 - v ** 4)) ** .55
        x = u * size[0] / 2 * (1 - .07 * (1 - v * v)); y = v * size[1] / 2 * (1 - .07 * (1 - u * u))
        z = s * thick / 2 * e
        nz = mnoise.noise(Vector((x * 8 + seed, y * 8, s))) + .5 * mnoise.noise(Vector((x * 22, y * 22 + seed, s)))
        return (x, y, z + wr * nz * (e ** .5))
    top = [[bm.verts.new(pt(i, j, 1)) for j in range(n + 1)] for i in range(n + 1)]
    bot = [[top[i][j] if i in (0, n) or j in (0, n) else bm.verts.new(pt(i, j, -1)) for j in range(n + 1)] for i in range(n + 1)]
    for i in range(n):
        for j in range(n):
            bm.faces.new((top[i][j], top[i + 1][j], top[i + 1][j + 1], top[i][j + 1]))
            bm.faces.new((bot[i][j], bot[i][j + 1], bot[i + 1][j + 1], bot[i + 1][j]))
    o = mesh_obj('cushion', bm, mat, angle=75); o.location = loc; o.rotation_euler = rot
    return o

def lathe(profile, mat, loc=(0, 0, 0), seg=40, wobble=0.0, angle=40, rot=(0, 0, 0), name='lathe'):
    bm = bmesh.new(); rings = []; ph = rng.uniform(0, 6)
    for r, z in profile:
        ring = []
        for j in range(seg):
            q = 2 * math.pi * j / seg; k = 1 + wobble * (math.sin(3 * q + z * 40 + ph) + .6 * math.sin(7 * q - z * 90))
            ring.append(bm.verts.new((r * k * math.cos(q), r * k * math.sin(q), z)))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for j in range(seg): bm.faces.new((a[j], a[(j + 1) % seg], b[(j + 1) % seg], b[j]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    o = mesh_obj(name, bm, mat, angle=angle); o.location = loc; o.rotation_euler = rot
    return o

def cyl(r, z0, z1, loc, mat, r2=None, edge=.006, seg=40):
    r2 = r if r2 is None else r2
    return lathe([(0, z0), (r - edge, z0), (r, z0 + edge), (r2, z1 - edge), (r2 - edge, z1), (0, z1)], mat, loc, seg)

def rod(a, b, r, mat, r2=None, seg=16):
    a, b = Vector(a), Vector(b); d = b - a; L = d.length; r2 = r if r2 is None else r2
    o = lathe([(0, 0), (r * .8, 0), (r, min(.004, L / 4)), (r2, L - min(.004, L / 4)), (r2 * .8, L), (0, L)], mat, a, seg=seg)
    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('Z', 'Y')
    return o

def grid(nx, ny, fn, mat, uv=False, name='grid', angle=80):
    bm = bmesh.new()
    vs = [[bm.verts.new(fn(i / nx, j / ny)) for j in range(ny + 1)] for i in range(nx + 1)]
    lay = bm.loops.layers.uv.new('UVMap') if uv else None
    for i in range(nx):
        for j in range(ny):
            f = bm.faces.new((vs[i][j], vs[i + 1][j], vs[i + 1][j + 1], vs[i][j + 1]))
            if uv:
                for lp, (a, b) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))): lp[lay].uv = (a / nx, b / ny)
    return mesh_obj(name, bm, mat, angle=angle)

def mod(o, type_, **kw):
    m = o.modifiers.new(type_.lower(), type_)
    for k, v in kw.items(): setattr(m, k, v)
    return m

def bake(o):
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg)
    o.modifiers.clear(); o.data = me
    return o

def drape(x0, y0, x1, y1, z, mat, colliders, step=.035, thick=.02, frames=34, floor=None, wr=.006, rz=0.0):
    """Drop a sheet of cloth onto things and keep the result."""
    nx, ny = max(8, int((x1 - x0) / step)), max(8, int((y1 - y0) / step))
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    def f(u, v):
        px, py = (u - .5) * (x1 - x0), (v - .5) * (y1 - y0)
        return Vector((cx + px * math.cos(rz) - py * math.sin(rz), cy + px * math.sin(rz) + py * math.cos(rz),
                       z + .012 * mnoise.noise(Vector((px * 7, py * 7, z)))))
    o = grid(nx, ny, f, mat, uv=True, name='cloth')
    for c in colliders:
        mod(c, 'COLLISION'); c.collision.thickness_outer = .012; c.collision.cloth_friction = 25
    m = mod(o, 'CLOTH'); s = m.settings
    s.quality = 6; s.mass = .3; s.air_damping = 4; s.tension_stiffness = s.compression_stiffness = 14
    s.shear_stiffness = 6; s.bending_stiffness = .6
    m.collision_settings.use_self_collision = True; m.collision_settings.self_distance_min = .008
    m.collision_settings.distance_min = .012; m.point_cache.frame_end = frames
    sc.frame_start, sc.frame_end = 1, frames
    for fr in range(1, frames + 1): sc.frame_set(fr)
    bake(o); sc.frame_set(1)
    for c in colliders: c.modifiers.clear()
    o.data.update(); ns = [v.normal.copy() for v in o.data.vertices]
    for v, n in zip(o.data.vertices, ns):
        p = v.co
        v.co += n * (mnoise.noise(p * 9) * wr + mnoise.noise(Vector((p.x * 30, p.y * 14, p.z * 30))) * wr * .35)
    for p in o.data.polygons: p.use_smooth = True
    if thick: mod(o, 'SOLIDIFY', thickness=thick, offset=1)
    mod(o, 'SUBSURF', levels=1, render_levels=1)
    return o

def curtain(a, b, z0, z1, mat, folds=7, depth=.055, thick=.004):
    """Hanging cloth between two points on a plan, gathered into folds that open towards the floor."""
    a, b = Vector((*a, 0)), Vector((*b, 0)); d = b - a; n = Vector((-d.y, d.x, 0)).normalized(); seed = rng.uniform(0, 9)
    def f(u, v):
        h = 1 - v
        wob = mnoise.noise(Vector((u * folds * .7 + seed, h * 1.6, 0)))
        amp = depth * (.45 + .75 * h) * (1 + .6 * wob)
        off = math.sin(u * folds * 2 * math.pi + wob * 2.2 * h) * amp
        p = a + d * (u + .025 * wob * h) + n * off
        p.z = z0 + (z1 - z0) * v + (.006 * math.sin(u * folds * 6.28) if v == 0 else 0)
        return p
    o = grid(folds * 14, 34, f, mat)
    if thick: mod(o, 'SOLIDIFY', thickness=thick, offset=0)
    return o

# ---------------------------------------------------------------- small things
BOOKCOL = ['#e7e0cf', '#c8553d', '#2f2a6b', '#d9a441', '#46604f', '#b8b8ff', '#1c1b29', '#ff6f59', '#8d6e54', '#efe9dc', '#5b7a94', '#7d3340']
def book(x, y, z, t, d, h, col, rz=0.0, lean=0.0):
    """Stands on z: t thick along x, d deep along y, h tall."""
    g = link(bpy.data.objects.new('book', None)); g.location = (x, y, z); g.rotation_euler = (0, lean, rz)
    cov = plain(col, .65, bumps=.15, scale=200); paper = plain('#ece4d0', .85, scale=300)
    parts = [box((.0035, d, h), (-t / 2, 0, h / 2), cov, .0012), box((.0035, d, h), (t / 2, 0, h / 2), cov, .0012),
             box((t, .005, h), (0, -d / 2 + .002, h / 2), cov, .002), box((t - .005, d - .012, h - .008), (0, .002, h / 2), paper, .001)]
    if t > .022: parts.append(box((t * .75, .001, h * .14), (0, -d / 2 - .001, h * .72), plain('#f1ead9', .6), 0))
    for p in parts: p.parent = g
    return g

def stack(x, y, z, n, rz=0.0, w=.25):
    for i in range(n):
        t = rng.uniform(.018, .042); g = book(0, 0, 0, t, w * rng.uniform(.8, 1), w * rng.uniform(1.1, 1.35), rng.choice(BOOKCOL))
        g.rotation_euler = (0, math.pi / 2, rz + rng.uniform(-.18, .18))
        g.location = (x - .14 * math.cos(g.rotation_euler.z), y - .14 * math.sin(g.rotation_euler.z), z + t / 2 + .002); z += t + .006
    return z

def shelf_books(x0, y, z, x1, axis='x', face=0.0, hmax=.30):
    """Fill a shelf run with books, a few leaning, with gaps for objects."""
    p = x0
    while p < x1 - .04:
        if rng.random() < .10:
            gap = rng.uniform(.12, .22)
            if p + gap < x1:
                pos = (p + gap / 2, y) if axis == 'x' else (y, p + gap / 2)
                vessel(pos[0], pos[1], z, rng.choice(['vase', 'bowl', 'jar']), rng.choice(['#ff6f59', '#e8e0cd', '#2f2a6b', '#a8734c']), k=rng.uniform(.6, .85))
            p += gap; continue
        t = rng.uniform(.016, .045); h = rng.uniform(.6, 1.0) * hmax; d = rng.uniform(.15, .2)
        pos = (p + t / 2, y) if axis == 'x' else (y, p + t / 2)
        book(pos[0], pos[1], z, t, d, h, rng.choice(BOOKCOL), rz=face + rng.uniform(-.03, .03))
        p += t + .006

def vessel(x, y, z, kind, col, k=1.0):
    m = plain(col, .28, bumps=.08, scale=60, coat=.3)
    prof = {
        'vase': [(0, 0), (.05, 0), (.085, .05), (.09, .12), (.05, .19), (.028, .22), (.034, .265), (.026, .265), (.02, .22), (0, .2)],
        'bowl': [(0, 0), (.05, 0), (.10, .035), (.125, .085), (.118, .088), (.095, .045), (.045, .014), (0, .012)],
        'jar':  [(0, 0), (.055, 0), (.065, .012), (.065, .13), (.045, .155), (.045, .175), (0, .175)],
        'mug':  [(0, 0), (.035, 0), (.042, .008), (.043, .095), (.038, .097), (.036, .015), (0, .012)],
        'pot':  [(0, 0), (.11, 0), (.125, .015), (.165, .29), (.18, .30), (.18, .32), (.15, .32), (.145, .28), (0, .28)],
        'plate':[(0, 0), (.08, 0), (.135, .02), (.13, .026), (.08, .009), (0, .008)],
    }[kind]
    o = lathe([(r * k, zz * k) for r, zz in prof], m, (x, y, z), wobble=.01, angle=60)
    if kind == 'mug':
        pts = [(x + (.042 + .028 * math.sin(a)) * k, y, z + (.05 + .03 * math.cos(a)) * k) for a in [i * math.pi / 8 for i in range(9)]]
        for a, b in zip(pts, pts[1:]): rod(a, b, .006 * k, m, seg=10)
    return o

def fruit(x, y, z, col, r=.038):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=4, radius=r)
    seed = rng.uniform(0, 30)
    for v in bm.verts:
        v.co *= 1 + .05 * mnoise.noise(v.co * 25 + Vector((seed, 0, 0)))
        v.co.z *= .92
    o = mesh_obj('fruit', bm, plain(col, .42, bumps=.5, scale=260, var=.2)); o.location = (x, y, z + r * .9)
    o.rotation_euler = (rng.uniform(-.5, .5), rng.uniform(-.5, .5), 0)
    rod((x, y, z + r * 1.75), (x + .004, y, z + r * 2.0), .003, plain('#4a3a22', .8), seg=8)

def fruit_bowl(x, y, z, col='#e8862a', n=6, bowl='#2f2a6b'):
    vessel(x, y, z, 'bowl', bowl, 1.25)
    for i in range(n):
        a = i * 2 * math.pi / 5.0; rr = .068 if i < 5 else 0
        fruit(x + rr * math.cos(a), y + rr * math.sin(a), z + (.03 if i < 5 else .075), col)

def leaf(base, d, L, w, mat, curl=.25, roll=0.0):
    d = Vector(d).normalized(); side = d.cross(Vector((0, 0, 1)))
    side = side.normalized() if side.length > 1e-3 else Vector((1, 0, 0))
    side = Matrix.Rotation(roll, 3, d) @ side; up = side.cross(d).normalized(); base = Vector(base)
    def f(u, v):
        ww = w * math.sin(math.pi * min(1, u * .94 + .03)) ** .7 * (v - .5)
        return base + d * (L * u) + side * ww + up * (curl * L * (math.sin(u * 2.4) * .5 - u * u * .6) + abs(v - .5) * w * .35 + .006 * math.sin(u * 17) * (v - .5) * 2)
    grid(8, 6, f, mat)

def plant(x, y, z=0.0, height=1.3, leaves=40, L=.24, w=.15, pot='#e8e0cd', potk=1.0, col='#3d6b35'):
    vessel(x, y, z, 'pot', pot, potk)
    lm = plain(col, .38, bumps=.2, scale=30, var=.35); stem = plain('#5c4a30', .8)
    cyl(.14 * potk, 0, .012, (x, y, z + .28 * potk), plain('#2b1d12', .95, bumps=1, scale=90))
    for s in range(5):
        a = s * 1.3 + rng.random(); top = Vector((x + .16 * math.cos(a) * height, y + .16 * math.sin(a) * height, z + height * rng.uniform(.65, 1.0)))
        base = Vector((x, y, z + .27 * potk)); mid = base.lerp(top, .55) + Vector((0, 0, .08))
        rod(base, mid, .008, stem, .006, seg=8); rod(mid, top, .006, stem, .003, seg=8)
        for i in range(leaves // 5):
            t = (i + 1) / (leaves // 5); p = mid.lerp(top, t) if i % 2 else base.lerp(mid, .4 + .6 * t)
            aa = a + i * 2.4
            leaf(p, (math.cos(aa), math.sin(aa), rng.uniform(-.15, .7)), L * rng.uniform(.65, 1.1), w * rng.uniform(.7, 1.1), lm, curl=rng.uniform(.15, .5), roll=rng.uniform(-.5, .5))

def herb(x, y, z):
    vessel(x, y, z, 'pot', '#b5603c', .42)
    lm = plain('#4f7a34', .5, var=.35)
    for i in range(90):
        a, rr = rng.uniform(0, 6.28), rng.uniform(0, .06)
        leaf((x + rr * math.cos(a), y + rr * math.sin(a), z + .13 + rng.uniform(0, .09)), (math.cos(a), math.sin(a), rng.uniform(.0, 1)), .045, .028, lm)

def frame_art(wall, u, z, w, h, seed, cols, frame='#1c1b29'):
    """wall: ('x', y, sign) hangs on a wall running along x at that y, facing sign."""
    axis, at, sg = wall
    pm = picture(f'art{seed}', art_pic(seed, cols), .7, bump=.0008)
    fm = plain(frame, .35) if frame != 'oak' else wood('#a8784a', .4)
    def p(du, dz, off):
        return Vector((u + du, at + sg * off, z + dz)) if axis == 'x' else Vector((at + sg * off, u + du, z + dz))
    flip = -1 if (axis == 'x') == (sg > 0) else 1
    grid(2, 2, lambda a, b: p(flip * (a - .5) * w, (b - .5) * h, .018), pm, uv=True)
    for du, dz, sw, sh in ((0, h / 2, w + .03, .022), (0, -h / 2, w + .03, .022), (-w / 2, 0, .022, h), (w / 2, 0, .022, h)):
        sz = (sw, .032, sh) if axis == 'x' else (.032, sw, sh)
        box(sz, p(du, dz, .018), fm, .003)

def table_lamp(x, y, z, k=1.0, base='#ff6f59'):
    lathe([(r * k, zz * k) for r, zz in [(0, 0), (.06, 0), (.095, .07), (.085, .14), (.03, .19), (.012, .2), (.012, .26), (0, .26)]], plain(base, .2, coat=.5), (x, y, z), wobble=.012)
    lathe([(.155 * k, .22 * k), (.10 * k, .42 * k), (.097 * k, .42 * k), (.15 * k, .22 * k)], linen('#f2e3c2', 220, trans=.6), (x, y, z), wobble=.004)
    LAMPS.append((x, y, z + .31 * k, 9 * k))

def floor_lamp(x, y):
    br = plain('#b08a52', .3, metal=1)
    cyl(.14, 0, .025, (x, y, 0), br); rod((x, y, .02), (x, y, 1.42), .012, br)
    lathe([(.22, 1.34), (.16, 1.62), (.156, 1.62), (.215, 1.34)], linen('#f2e3c2', 220, trans=.6), (x, y, 0))
    LAMPS.append((x, y, 1.47, 30))

def chair(x, y, rz, col='#8a5a34', seat=None):
    g = link(bpy.data.objects.new('chair', None)); g.location = (x, y, 0); g.rotation_euler = (0, 0, rz)
    w = wood(col, .35, axis=2); parts = []
    for sx in (-.19, .19):
        parts += [rod((sx * 1.1, -.205, 0), (sx, -.17, .44), .015, w, .022), rod((sx * 1.08, .235, 0), (sx, .17, .45), .016, w, .022),
                  rod((sx, .17, .43), (sx * .98, .235, .86), .021, w, .015), rod((sx, -.185, .2), (sx, .2, .2), .009, w)]
    parts.append(soft((.45, .43, .045), (0, 0, .465), seat or w, r=.018, wr=.001, n=10))
    for z, hh, yy in ((.80, .10, .228), (.64, .045, .208)):
        s = grid(18, 4, lambda u, v: Vector(((u - .5) * .40, yy + .04 * math.sin(math.pi * u) - .015 * v, z + (v - .5) * hh)), w)
        mod(s, 'SOLIDIFY', thickness=.018, offset=0); parts.append(s)
    for p in parts: p.parent = g

LAMPS = []   # (x, y, z, watts): switched on in the evening

# ---------------------------------------------------------------- shell
WT = .28
def wall_segment(x0, y0, x1, y1, z0, z1, mat, col=None):
    if x1 - x0 < .01 or y1 - y0 < .01 or z1 - z0 < .01: return
    o = box((x1 - x0, y1 - y0, z1 - z0), ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), mat, 0, name='wall')
    return o

def split_runs(a, b, holes):
    """holes: (start, end, z0, z1). Yields (s, e, z0, z1) pieces of a wall from a to b."""
    cur = a
    for s, e, z0, z1 in sorted(holes):
        yield cur, s, 0, None; yield s, e, 0, z0; yield s, e, z1, None; cur = e
    yield cur, b, 0, None

def build_shell():
    global CUR
    white = wall_paint('#efe9df'); ext = wall_paint('#d9d2c6')
    # external walls, built twice: up to the model cut height, then the rest only for room pictures
    W, D = 9.2, 7.2
    sides = {'S': ('x', -WT, 0.0, -WT, W + WT), 'N': ('x', D, D + WT, -WT, W + WT), 'W': ('y', -WT, 0.0, 0, D), 'E': ('y', W, W + WT, 0, D)}
    for side, (axis, t0, t1, a, b) in sides.items():
        holes = [(u - w / 2, u + w / 2, sill, head) for s, u, w, sill, head in WINDOWS if s == side]
        for s, e, z0, z1 in split_runs(a, b, holes):
            for c, top in ((LOW, CUT), (CEIL, H)):
                CUR = c
                if axis == 'x': wall_segment(s, t0, e, t1, z0, top if z1 is None else z1, white)
                else: wall_segment(t0, s, t1, e, z0, top if z1 is None else z1, white)
    CUR = SHELL
    for x0, y0, x1, y1 in INNER:
        along_x = (x1 - x0) > (y1 - y0)
        centre = (y0 + y1) / 2 if along_x else (x0 + x1) / 2
        holes = [(s, e, 0, 2.1) for ax, c, s, e in DOORS if ax == ('x' if along_x else 'y') and abs(c - centre) < .05]
        a, b = (x0, x1) if along_x else (y0, y1)
        for s, e, z0, z1 in split_runs(a, b, holes):
            if z1 == 0: continue
            for c, top in ((LOW, CUT), (CEIL, H)):
                CUR = c
                if along_x: wall_segment(s, y0, e, y1, z0, top if z1 is None else z1, white)
                else: wall_segment(x0, s, x1, e, z0, top if z1 is None else z1, white)
    CUR = CEIL
    bx(-WT, -WT, H, 9.2 + WT, 7.2 + WT, H + .1, wall_paint('#f3efe8'), 0)
    CUR = SHELL
    # accent walls, a skin just proud of the white
    bx(5.022, 1.0e-3, 0, 5.03, 3.9, H - .002, wall_paint('#4a4484'), .001)        # bedroom, behind the bed
    bx(.001, 3.892, 0, 3.7, 3.899, H - .002, wall_paint('#d8735c'), .001)         # living, behind the shelves
    bx(6.3, 7.192, 0, 6.9, 7.199, H - .002, wall_paint('#b9b4e6'), .001)
    # skirting
    sk = plain('#f4f0e8', .4)
    for x0, y0, x1, y1 in (r[1:] for r in ROOMS.values()):
        for xa, ya, xb, yb in ((x0, y0, x1, y0 + .016), (x0, y1 - .016, x1, y1), (x0, y0, x0 + .016, y1), (x1 - .016, y0, x1, y1)):
            along_x = xb - xa > yb - ya; line = ya if along_x else xa
            holes = [(s, e, 0, 1) for ax, c, s, e in DOORS if ax == ('x' if along_x else 'y') and abs(c - line) < .1]
            for s, e, z0, z1 in split_runs(xa if along_x else ya, xb if along_x else yb, holes):
                if z1 is None:
                    if along_x: wall_segment(s, ya, e, yb, 0, .09, sk)
                    else: wall_segment(xa, s, xb, e, 0, .09, sk)
    floors()
    for w in WINDOWS: window(*w)
    door_leaves()
    CUR = OUTSIDE; outside(); CUR = SHELL

def floors():
    bx(-WT, -WT, -.3, 9.2 + WT, 7.2 + WT, -.045, plain('#3a2a1c', .9), 0)
    oak = wood('#b98552', .36)
    def boards(x0, x1, y0, y1, w=.145):
        y = y0
        while y < y1 - .005:
            x = x0 - rng.uniform(0, 1.2); yy = min(y + w, y1)
            while x < x1:
                L = rng.uniform(.9, 2.0); a, b = max(x, x0), min(x + L, x1)
                if b - a > .02: box((b - a - .0025, yy - y - .0025, .045), ((a + b) / 2, (y + yy) / 2, -.0225 + rng.uniform(-.0006, .0006)), oak, .0018, name='plank')
                x += L
            y += w
    boards(0, 4.9, 0, 3.96); boards(4.9, 9.2, 0, 3.96); boards(3.46, 6.24, 3.96, 5.56); boards(6.24, 9.2, 3.96, 7.2)
    def tiles(x0, x1, y0, y1, s, col, grout):
        bx(x0, y0, -.04, x1, y1, -.008, plain(grout, .9), 0)
        ms = [plain(col, .3, bumps=.1, scale=18, var=v) for v in (.08, .2)]
        nx, ny = math.ceil((x1 - x0) / s), math.ceil((y1 - y0) / s)
        for i in range(nx):
            for j in range(ny):
                a, b, c, d = x0 + i * s, y0 + j * s, min(x1, x0 + (i + 1) * s), min(y1, y0 + (j + 1) * s)
                if c - a > .02 and d - b > .02:
                    box((c - a - .006, d - b - .006, .012), ((a + c) / 2, (b + d) / 2, -.006), ms[(i + j) % 2], .0025)
    tiles(0, 3.46, 3.96, 7.2, .2, '#b4684a', '#d8cbb8')     # terracotta kitchen
    tiles(3.46, 6.24, 5.56, 7.2, .1, '#c9c8ee', '#efeade')  # lilac bathroom

def window(side, u, width, sill, head):
    paint = plain('#f2eee6', .4); oak = wood('#c99a62', .45)
    pane = glass(.0 if u != 4.95 else .35)
    axis = 'x' if side in 'NS' else 'y'
    out = {'S': -WT + .07, 'N': 7.2 + WT - .07, 'W': -WT + .07, 'E': 9.2 + WT - .07}[side]
    inner = {'S': 0.0, 'N': 7.2, 'W': 0.0, 'E': 9.2}[side]
    into = 1 if side in 'SW' else -1
    def b(u0, u1, z0, z1, depth, mat, at=out, bev=.004):
        if axis == 'x': bx(u0, at - depth / 2, z0, u1, at + depth / 2, z1, mat, bev)
        else: bx(at - depth / 2, u0, z0, at + depth / 2, u1, z1, mat, bev)
    a, c = u - width / 2, u + width / 2; f = .055
    b(a, c, sill, sill + f, .07, paint); b(a, c, head - f, head, .07, paint)
    n = 2 if width > 1.1 else 1
    for i in range(n + 1):
        p = a + (width - f) * i / n; b(p, p + f, sill, head, .07, paint)
    b(a, c, sill + (head - sill) * .68, sill + (head - sill) * .68 + .03, .045, paint)
    b(a + .03, c - .03, sill + .03, head - .03, .006, pane, bev=0)
    b(a - .02, c + .02, sill - .035, sill + .002, WT, oak, at=inner - into * (WT / 2 - .03), bev=.008)

def door_leaves():
    oakd = wood('#c08f58', .4, axis=2); br = plain('#b08a52', .28, metal=1); white = plain('#f4f0e8', .4)
    swing = [(3.75, 3.90, 1, -88), (6.05, 3.90, 2, -92), (3.40, 5.25, 3, 92), (6.30, 5.25, 4, -92), (5.05, 5.62, 5, 88)]
    for ax, c, s, e in DOORS:
        for p in (s - .03, e + .03):
            if ax == 'x': bx(p - .032, c - .07, 0, p + .032, c + .07, 2.1, white)
            else: bx(c - .07, p - .032, 0, c + .07, p + .032, 2.1, white)
    # leaves stand open flat against a wall of the room they serve
    for (x0, y0, x1, y1) in ((3.69, 2.98, 3.73, 3.88), (6.09, 3.0, 6.13, 3.88), (2.45, 5.27, 3.38, 5.31), (6.32, 5.27, 7.25, 5.31), (5.09, 5.64, 5.13, 6.52)):
        mine = []; before = set(CUR.objects)
        bx(x0, y0, .012, x1, y1, 2.06, oakd, .005)
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        along_y = y1 - y0 > x1 - x0
        px, py = (cx, y0 + .08) if along_y else ((x1 - .08 if x0 > 6 else x0 + .08), cy)
        for sg in (-1, 1):
            d = Vector((sg * .045, 0, 0)) if along_y else Vector((0, sg * .045, 0))
            rod(Vector((px, py, 1.0)), Vector((px, py, 1.0)) + d, .011, br)
        LEAVES[('living', 'bedroom', 'kitchen', 'study', 'bath')[len(LEAVES)]] = list(set(CUR.objects) - before)

def outside():
    """Rooftops and trees beyond the windows, so the glass is not a white hole."""
    brick = plain('#b0765c', .9, scale=3, var=.3); slate = plain('#525a6a', .7, scale=2); pane = plain('#2b3445', .15)
    cream = plain('#d8cbb2', .9, scale=3)
    for cx, cy, axis in ((2, -16, 'x'), (8, -19, 'x'), (-16, 3, 'y'), (22, 4, 'y'), (3, 24, 'x')):
        for i in range(-2, 3):
            p = i * 3.6; hh = rng.uniform(-1.6, .9); m = rng.choice([brick, cream, brick])
            x, y = (cx + p, cy) if axis == 'x' else (cx, cy + p)
            bx(x - 1.7, y - 1.7, -8, x + 1.7, y + 1.7, hh, m, .02)
            bx(x - 1.8, y - 1.8, hh, x + 1.8, y + 1.8, hh + .3, slate, .05)
            bx(x - .25, y - .25, hh, x + .25, y + .25, hh + 1.1, brick, .02)
            face = -1 if (cy if axis == 'x' else cx) > 0 else 1
            for k in (-.8, .5):
                for zz in (hh - 1.5, hh - 3.2):
                    if axis == 'x': bx(x + k - .28, y + face * 1.69, zz, x + k + .28, y + face * 1.73, zz + .9, pane, 0)
                    else: bx(x + face * 1.69, y + k - .28, zz, x + face * 1.73, y + k + .28, zz + .9, pane, 0)
    green = plain('#56743a', .7, var=.4); g2 = plain('#8a9444', .7, var=.4)
    for tx, ty, tz in ((-4.5, 1.2, .2), (-5.5, 6.2, 1.0), (.2, -6.5, -.6), (8.6, -7, -.2), (13.5, 2.5, .3), (13, 7, .9), (1.0, 12, .5), (8, 12.5, .2)):
        m = rng.choice([green, g2])
        for _ in range(1100):
            v = Vector((rng.gauss(0, .42), rng.gauss(0, .42), rng.gauss(0, .38)))
            leaf((tx + v.x, ty + v.y, tz + v.z), (rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-1, .5)), .28, .2, m)

# ---------------------------------------------------------------- rooms
def living():
    rm = picture('rug-living', rug_pic('#d9d0bd', '#2f2a6b', '#d9664f', 'diamond', 3), .98, bump=.006, sheen=.3)
    r = grid(60, 44, lambda u, v: Vector((.55 + 2.75 * u, .55 + 2.0 * v, .011 + .002 * mnoise.noise(Vector((u * 30, v * 30, 0))))), rm, uv=True)
    mod(r, 'SOLIDIFY', thickness=.011, offset=-1)
    for i in range(130):
        for x, dx in ((.55, -1), (3.30, 1)):
            y = .56 + 1.98 * i / 129
            rod((x, y, .006), (x + dx * rng.uniform(.04, .07), y + rng.uniform(-.012, .012), .003), .0022, plain('#e6dcc6', .95), seg=5)
    # sofa under the west window, facing east
    fab = boucle('#e6dfd0'); oak = wood('#9a6a40', .4)
    for x in (.16, .96):
        for y in (.78, 2.82): cyl(.03, 0, .11, (x, y, 0), oak, r2=.04)
    base = soft((.98, 2.26, .22), (.56, 1.8, .21), fab, r=.05, wr=.002)
    seats = [soft((.74, .70, .17), (.68, y, .405), fab, r=.07, puff=(.008, .008, .035), wr=.006, rot=(0, 0, rng.uniform(-.012, .012))) for y in (1.095, 1.8, 2.505)]
    back = soft((.20, 2.26, .50), (.17, 1.8, .56), fab, r=.08, wr=.003)
    for y in (1.095, 1.8, 2.505):
        soft((.19, .68, .46), (.36, y, .70), fab, r=.085, puff=(.05, .01, .015), rot=(0, -.19, rng.uniform(-.03, .03)), wr=.008)
    arms = [soft((.98, .19, .42), (.56, y, .44), fab, r=.085, puff=(0, .012, .012), wr=.004) for y in (.555, 3.045)]
    cushion((.52, .93, .70), linen('#d9664f', 210), thick=.16, rot=(math.radians(68), 0, math.radians(64)))
    cushion((.56, 1.27, .66), linen('#2f2a6b', 210), size=(.40, .40), rot=(math.radians(62), 0, math.radians(82)))
    cushion((.53, 2.66, .70), linen('#b8b8ff', 210), thick=.17, rot=(math.radians(70), 0, math.radians(104)))
    cushion((.60, 2.36, .62), linen('#e8dfc8', 130, slubs=.3), size=(.55, .34), thick=.13, rot=(math.radians(58), 0, math.radians(92)))
    drape(.55, 2.35, 1.55, 3.3, .98, linen('#d99a3e', 120, slubs=.25, sheen=.8), [base, back, arms[1], *seats], thick=.014, wr=.008, rz=.35)
    # coffee table
    top = wood('#8c5a33', .28)
    cyl(.40, .375, .415, (1.95, 1.62, 0), top, edge=.012, seg=72)
    for a in (.5, 2.6, 4.7): rod((1.95 + .34 * math.cos(a), 1.62 + .34 * math.sin(a), 0), (1.95 + .22 * math.cos(a), 1.62 + .22 * math.sin(a), .38), .018, top, .032)
    z = stack(1.82, 1.74, .415, 3, rz=.4, w=.22)
    vessel(1.82, 1.74, z, 'bowl', '#e8e0cd', .55)
    fruit_bowl(2.08, 1.48, .415, n=5, bowl='#e8e0cd')
    vessel(1.78, 1.38, .415, 'mug', '#ff6f59')
    cyl(.043, .416, .42, (1.78, 1.38, .072), plain('#3a2012', .12))
    open_magazine(2.14, 1.82, .418, -.5)
    # armchair by the south windows
    g0 = set(FURN.objects)
    cf = linen('#c65a45', 160, sheen=.7, slubs=.2)
    for x in (-.29, .29):
        for y in (-.29, .29): rod((x * 1.12, y * 1.12, 0), (x, y, .22), .018, oak, .028)
    soft((.74, .74, .14), (0, 0, .27), cf, r=.06)
    soft((.54, .62, .14), (0, -.04, .40), cf, r=.065, puff=(0, 0, .035), wr=.007)
    soft((.72, .17, .56), (0, .32, .60), cf, r=.08, puff=(0, .035, .01), rot=(-.17, 0, 0), wr=.008)
    for x in (-.33, .33): soft((.12, .68, .24), (x, -.02, .45), cf, r=.055, wr=.004)
    cushion((0, .16, .62), linen('#e8dfc8', 130, slubs=.3), size=(.46, .32), thick=.13, rot=(math.radians(74), 0, 0))
    group(g0, (3.35, 1.15, 0), math.radians(-52))
    # side table and lamp
    cyl(.24, .50, .525, (.34, .26, 0), top); rod((.34, .26, 0), (.34, .26, .5), .025, top); cyl(.16, 0, .02, (.34, .26, 0), top)
    table_lamp(.34, .24, .525, 1.0, '#2f2a6b'); stack(.40, .36, .525, 1, w=.14)
    floor_lamp(4.45, .42)
    plant(4.45, 1.55, height=1.5, leaves=46, L=.26, w=.17, potk=1.1)
    # shelving on the coral wall
    ash = wood('#c69a68', .42)
    for x in (.14, 1.30, 2.46): bx(x, 3.60, 0, x + .03, 3.89, 2.0, ash)
    for z in (.08, .46, .84, 1.22, 1.60, 1.98):
        bx(.14, 3.60, z - .014, 2.49, 3.892, z + .014, ash)
    for z in (.474, .854, 1.234, 1.614):
        for a, b in ((.19, 1.28), (1.35, 2.44)): shelf_books(a, 3.76, z, b)
    for x in (.28, .72, 1.68, 2.1):
        soft((.34, .24, .25), (x + .08, 3.75, .22), linen('#b99c6c', 70, slubs=.4), r=.03, wr=.004, n=10)
    vessel(.5, 3.74, 2.0, 'vase', '#2f2a6b', 1.1); vessel(1.9, 3.74, 2.0, 'jar', '#e8e0cd', 1.0); stack(1.2, 3.74, 1.995, 3, rz=1.57, w=.2)
    frame_art(('x', 3.892, -1), 3.12, 1.5, .62, .82, 7, ['#ff6f59', '#2f2a6b', '#d9a441'], 'oak')
    # curtains: sheer behind, coral linen to the sides
    br = plain('#b08a52', .3, metal=1)
    rod((.05, .11, 2.26), (3.85, .11, 2.26), .011, br)
    linen_c = linen('#e9ddc6', 150, slubs=.22, trans=.22)
    for a, b in ((.06, .42), (1.66, 2.24), (3.46, 3.84)): curtain((a, .11), (b, .11), .02, 2.25, linen_c, folds=4, depth=.05)
    curtain((.42, .06), (.92, .06), .05, 2.3, linen('#f3efe4', 200, trans=.75), folds=6, depth=.02, thick=0)
    rod((.11, .95, 2.26), (.11, 2.85, 2.26), .011, br)
    for a, b in ((.96, 1.24), (2.56, 2.84)): curtain((.11, a), (.11, b), .55, 2.25, linen_c, folds=3, depth=.035)
    # sill things
    vessel(.85, -.04, .552, 'vase', '#ff6f59', .7); stack(1.55, -.02, .552, 2, rz=1.5, w=.15); herb(3.3, -.05, .552)
    # a basket with a second blanket, shoes of nobody: a folded stack
    lathe([(0, 0), (.19, 0), (.23, .06), (.245, .32), (.225, .33), (.21, .07), (0, .05)], linen('#a98b5c', 60, slubs=.5), (.45, 3.33, 0), wobble=.008)
    soft((.32, .28, .14), (.45, 3.33, .34), boucle('#9a96d8', 90), r=.065, wr=.012, rot=(.1, .08, .5))

def open_magazine(x, y, z, rz):
    g0 = set(FURN.objects)
    pa = picture('mag%d' % int(x * 100), art_pic(int(x * 100), ['#5b7a94', '#ff6f59', '#46604f']), .5)
    pb = plain('#f2ede0', .6)
    for sg, m in ((-1, pa), (1, pb)):
        grid(12, 2, lambda u, v: Vector((sg * u * .19, (v - .5) * .26, .004 + .022 * math.sin(u * 2.6) * (1 - u * .5))), m, uv=True)
    for i in range(9): bx(.025, .09 - i * .022, .023 - .001, .15, .097 - i * .022, .023, plain('#6a6660', .8), 0)
    group(g0, (x, y, z), rz)

def group(before, loc, rz):
    g = bpy.data.objects.new('group', None); CUR.objects.link(g); g.location = loc; g.rotation_euler = (0, 0, rz)
    for o in set(CUR.objects) - before - {g}:
        if o.parent is None: o.parent = g
    return g

def bedroom():
    oak = wood('#9a6a40', .4)
    rm = picture('rug-bed', rug_pic('#e4dccb', '#d9664f', '#8f8ac4', 'stripe', 9), .98, bump=.006, sheen=.3)
    r = grid(50, 40, lambda u, v: Vector((6.0 + 2.5 * u, .55 + 2.55 * v, .01)), rm, uv=True); mod(r, 'SOLIDIFY', thickness=.01, offset=-1)
    # bed: 160 x 200, head against the indigo wall
    bw, bl = BED; x0 = 5.12; cy = 1.95
    for x in (x0 + .08, x0 + bl - .08):
        for y in (cy - bw / 2 + .08, cy + bw / 2 - .08): cyl(.035, 0, .14, (x, y, 0), oak, r2=.045)
    bx(x0, cy - bw / 2 - .03, .12, x0 + bl + .04, cy + bw / 2 + .03, .30, oak, .012)
    hb = soft((.11, bw + .16, .72), (5.09, cy, .70), linen('#d9664f', 140, sheen=.8, slubs=.22), r=.05, puff=(.02, 0, 0), wr=.003)
    matt = soft((bl, bw, .22), (x0 + bl / 2 + .01, cy, .41), linen('#f0ece2', 500, slubs=.04), r=.07, puff=(0, 0, .008), wr=.002)
    white = linen('#f4f0e6', 420, slubs=.05, crease=1.5, sheen=.25)
    pil = []
    for dy, s in ((-.39, 1), (.39, -1)):
        pil.append(cushion((5.43, cy + dy, .63), white, size=(.46, .70), thick=.20, rot=(0, math.radians(20), s * .04), wr=.012))
        cushion((5.34, cy + dy * .96, .78), linen('#d9d4f4', 260), size=(.44, .64), thick=.17, rot=(0, math.radians(62), -s * .05), wr=.012)
    cushion((5.57, cy - .06, .72), linen('#2f2a6b', 180), size=(.32, .56), thick=.15, rot=(0, math.radians(48), .08))
    duvet = drape(5.78, cy - bw / 2 - .30, 7.33, cy + bw / 2 + .30, .60, white, [matt], step=.04, thick=.04, frames=38, wr=.008)
    bx(5.70, cy - bw / 2 - .035, .51, 5.92, cy + bw / 2 + .035, .575, white, .03)
    drape(6.55, cy - 1.12, 7.02, cy + 1.12, .68, linen('#8f8ac4', 110, slubs=.3, sheen=.8), [matt, duvet], step=.033, thick=.016, frames=28, wr=.01, rz=.04)
    # bedside tables
    for y, lamp in ((cy - bw / 2 - .34, '#ff6f59'), (cy + bw / 2 + .34, '#ff6f59')):
        bx(5.06, y - .23, .24, 5.48, y + .23, .50, oak, .012); bx(5.479, y - .2, .30, 5.486, y + .2, .46, wood('#8a5a34', .35), .002)
        rod((5.49, y - .05, .39), (5.49, y + .05, .39), .007, plain('#b08a52', .3, metal=1))
        for dx in (.04, .36):
            for dy in (-.18, .18): rod((5.06 + dx, y + dy, 0), (5.06 + dx, y + dy, .26), .012, oak, .018)
        table_lamp(5.22, y, .50, .95, lamp)
    stack(5.38, cy - bw / 2 - .22, .50, 2, rz=.3, w=.14); vessel(5.38, cy + bw / 2 + .22, .50, 'mug', '#e8e0cd', .9)
    frame_art(('y', 5.03, 1), cy - .40, 1.58, .46, .60, 21, ['#ff6f59', '#b8b8ff', '#d9a441'], 'oak')
    frame_art(('y', 5.03, 1), cy + .28, 1.62, .58, .46, 33, ['#e8e0cd', '#ff6f59', '#8d6e54'], 'oak')
    # bench at the foot with folded things
    for y in (cy - .5, cy + .5):
        for x in (7.33, 7.58): rod((x, y, 0), (x, y, .40), .016, oak, .022)
    soft((.34, 1.16, .09), (7.455, cy, .43), linen('#d99a3e', 160, slubs=.25), r=.035, puff=(0, 0, .012), wr=.004)
    soft((.28, .34, .07), (7.45, cy + .3, .51), linen('#2f2a6b', 140), r=.03, wr=.008, rot=(0, 0, .2))
    stack(7.45, cy - .32, .475, 2, rz=1.3, w=.2)
    # chair with a shirt over it, by the east window
    chair(8.62, 3.0, math.radians(-135))
    plant(8.75, .50, height=1.35, leaves=50, L=.16, w=.10, pot='#b5603c', col='#4a7a40')
    # wardrobe on the north wall
    wm = plain('#ece6da', .45, scale=8)
    bx(6.55, 3.34, 0, 8.05, 3.89, 2.2, wm, .01)
    for i in range(3):
        bx(6.57 + i * .495, 3.322, .09, 6.57 + i * .495 + .475, 3.342, 2.18, wm, .006)
        rod((6.99 + i * .495 - .05, 3.31, .95), (6.99 + i * .495 - .05, 3.31, 1.2), .008, oak)
    soft((.5, .36, .24), (6.9, 3.6, 2.25), linen('#b99c6c', 70, slubs=.4), r=.04, n=10)
    br = plain('#b08a52', .3, metal=1); lc = linen('#c9c4ee', 150, slubs=.2, trans=.3)
    rod((5.6, .11, 2.26), (7.55, .11, 2.26), .011, br)
    for a, b in ((5.55, 5.93), (7.2, 7.6)): curtain((a, .11), (b, .11), .02, 2.25, lc, folds=4)
    rod((9.09, .75, 2.26), (9.09, 2.35, 2.26), .011, br)
    for a, b in ((.72, .98), (2.12, 2.38)): curtain((9.09, a), (9.09, b), .02, 2.25, lc, folds=3, depth=.04)
    curtain((9.14, .95), (9.14, 1.55), .82, 2.3, linen('#f3efe4', 200, trans=.75), folds=7, depth=.02, thick=0)
    herb(6.1, -.05, .802); vessel(6.9, -.04, .802, 'vase', '#2f2a6b', .7)
    vessel(9.24, 1.9, .802, 'jar', '#ff6f59', .7)

def kitchen():
    indigo = plain('#2f2a6b', .38, scale=6, var=.08); top = wood('#c29560', .3); br = plain('#b08a52', .25, metal=1)
    white = plain('#f4f0e8', .2, coat=.5); steel = plain('#c9c9c6', .22, metal=1)
    # run along the west wall and along the north wall
    bx(0, 4.62, .09, .6, 7.2, .87, indigo, .006); bx(.6, 6.6, .09, 2.75, 7.2, .87, indigo, .006)
    bx(0, 4.62, 0, .54, 7.2, .09, plain('#1c1b29', .6)); bx(.54, 6.66, 0, 2.75, 7.2, .09, plain('#1c1b29', .6))
    bx(0, 4.60, .87, .63, 7.2, .91, top, .006); bx(.63, 6.57, .87, 2.77, 7.2, .91, top, .006)
    for i in range(3):
        a = 4.64 + i * .645
        bx(.598, a + .008, .11, .618, a + .637, .69, indigo, .006); bx(.598, a + .008, .70, .618, a + .637, .855, indigo, .006)
        rod((.632, a + .22, .80), (.632, a + .42, .80), .007, br); rod((.632, a + .22, .63), (.632, a + .42, .63), .007, br)
    for i in range(3):
        a = .66 + i * .70
        bx(a + .008, 6.582, .11, a + .692, 6.602, .855, indigo, .006); rod((a + .24, 6.567, .80), (a + .46, 6.567, .80), .007, br)
    # sink under the west window, hob on the north run
    bx(.10, 5.45, .905, .53, 6.05, .917, white, .02); bx(.14, 5.49, .912, .49, 6.01, .918, plain('#b9b6ad', .15), .02)
    pts = [(.09, 5.75, .91), (.09, 5.75, 1.17), (.13, 5.75, 1.23), (.22, 5.75, 1.25), (.29, 5.75, 1.21), (.30, 5.75, 1.15)]
    for a, b in zip(pts, pts[1:]): rod(a, b, .013, br)
    bx(1.55, 6.63, .908, 2.15, 7.1, .918, plain('#111014', .06), .004)
    for x, y in ((1.70, 6.76), (2.0, 6.76), (1.70, 6.98), (2.0, 6.98)): lathe([(.075, 0), (.08, .001), (.075, .002)], steel, (x, y, .918))
    cyl(.11, .92, 1.03, (2.0, 6.96, 0), plain('#ff6f59', .15, coat=.6)); cyl(.115, 1.03, 1.045, (2.0, 6.96, 0), plain('#ff6f59', .15, coat=.6)); cyl(.02, 1.045, 1.07, (2.0, 6.96, 0), br)
    lathe([(0, 0), (.09, 0), (.11, .04), (.095, .14), (.05, .17), (0, .175)], plain('#e8e0cd', .2, coat=.5), (1.70, 6.76, .92))
    rod((1.79, 6.76, 1.0), (1.86, 6.76, 1.08), .012, br); 
    for a, b in (((1.62, 6.76, 1.08), (1.66, 6.76, 1.14)), ((1.66, 6.76, 1.14), (1.74, 6.76, 1.14)), ((1.74, 6.76, 1.14), (1.78, 6.76, 1.08))): rod(a, b, .009, plain('#1c1b29', .4))
    # zellige: hand-set, every tile a little off true
    cols = ['#f1e9da', '#ece3d2', '#f4eee2', '#e8dcc8']
    ms = [plain(c, .14, bumps=.5, scale=9, coat=.5, var=.1) for c in cols]
    def tile(u, z, west):
        rot = (rng.uniform(-.03, .03), rng.uniform(-.03, .03), rng.uniform(-.006, .006))
        if west: box((.012, .096, .096), (.008, u, z), rng.choice(ms), .004, rot=rot)
        else: box((.096, .012, .096), (u, 7.192, z), rng.choice(ms), .004, rot=rot)
    for k in range(6):
        z = .962 + k * .1
        u = 4.66
        while u < 7.15:
            if not (5.12 < u < 6.38 and z > 1.02): tile(u, z, True)
            u += .1
        u = .06
        while u < 2.75:
            if not (.92 < u < 2.18 and z > 1.02): tile(u, z, False)
            u += .1
    # shelves with plates, mugs and jars
    for z in (1.55, 1.92):
        bx(.0, 6.45, z - .018, .24, 7.15, z + .018, top); bx(2.28, 6.96, z - .018, 3.38, 7.19, z + .018, top)
        for y in (6.55, 6.75, 6.95): vessel(.12, y, z + .018, rng.choice(['jar', 'mug', 'vase']), rng.choice(['#e8e0cd', '#ff6f59', '#b8b8ff', '#2f2a6b']), .8)
    for i, x in enumerate((2.42, 2.62, 2.84, 3.06, 3.25)):
        vessel(x, 7.06, 1.568, ['jar', 'mug', 'bowl', 'mug', 'jar'][i], ['#e8e0cd', '#ff6f59', '#f4f0e8', '#2f2a6b', '#d9a441'][i], .85)
    for x in (2.5, 2.85):
        for k in range(4): vessel(x, 7.05, 1.938 + k * .012, 'plate', '#f4f0e8', .85)
    vessel(3.2, 7.06, 1.938, 'vase', '#2f2a6b', 1.0)
    rod((.05, 4.66, 1.45), (.05, 5.05, 1.45), .008, br)
    drape(.02, 4.70, .24, 4.98, 1.50, linen('#d9664f', 170, slubs=.3), [], step=.02) if False else curtain((.075, 4.72), (.075, 4.98), 1.02, 1.455, linen('#d9664f', 170, slubs=.3), folds=2, depth=.022, thick=.008)
    # worktop clutter
    bx(.08, 6.2, .91, .46, 6.55, .935, wood('#a8784a', .45), .008)
    for x, y in ((.2, 6.3), (.31, 6.38), (.22, 6.47)): fruit(x, y, .935, '#f2c11f', .034)
    for x, s, c in ((.75, 1.3, '#e8e0cd'), (.92, 1.1, '#e8e0cd'), (1.07, .9, '#b5603c')): vessel(x, 7.03, .91, 'jar', c, s)
    lathe([(0, 0), (.055, 0), (.065, .01), (.072, .16), (.066, .162), (.06, .02), (0, .018)], plain('#b5603c', .7, bumps=.4), (1.33, 6.98, .91))
    for i in range(6):
        a = i * 1.1; rod((1.33, 6.98, .93), (1.33 + .06 * math.cos(a), 6.98 + .05 * math.sin(a), 1.22 + rng.uniform(0, .07)), .006, top, .012)
    vessel(.3, 4.85, .91, 'pot', '#f4f0e8', .5); herb(.28, 6.9, .91); herb(.07, 5.3, 1.117); vessel(.0, 6.2, 1.117, 'vase', '#ff6f59', .55)
    stack(2.45, 6.88, .91, 3, rz=1.2, w=.2)
    # fridge
    soft((.62, .62, 1.9), (3.07, 6.88, .95), plain('#e9e4da', .25, coat=.4), r=.05, wr=0); rod((2.84, 6.55, 1.0), (2.84, 6.55, 1.5), .012, br)
    frame_art(('y', 3.399, -1), 6.05, 1.5, .4, .52, 41, ['#46604f', '#d9a441', '#ff6f59'], 'oak')
    # table and chairs
    tx, ty = 1.95, 5.25; tw = wood('#a8743f', .26)
    cyl(.48, .715, .75, (tx, ty, 0), tw, edge=.012, seg=80); rod((tx, ty, 0), (tx, ty, .72), .055, tw, .045); cyl(.28, 0, .035, (tx, ty, 0), tw)
    chair(tx - .66, ty + .05, math.radians(90)); chair(tx + .1, ty + .66, math.radians(-8), seat=linen('#d9664f', 120))
    chair(tx + .12, ty - .66, math.radians(172))
    fruit_bowl(tx + .06, ty + .08, .75, '#d9472f', 6, '#b8b8ff')
    for dx, dy, c in ((-.26, -.1, '#f4f0e8'), (.2, -.26, '#f4f0e8')):
        vessel(tx + dx, ty + dy, .75, 'plate', c, .9)
    vessel(tx - .2, ty + .16, .75, 'mug', '#ff6f59'); vessel(tx + .29, ty - .1, .75, 'mug', '#f4f0e8')
    soft((.2, .13, .09), (tx - .25, ty - .11, .80), plain('#b9763a', .75, bumps=1, scale=45, var=.35), r=.05, puff=(0, 0, .025), wr=.006, rot=(0, 0, .5))
    lathe([(0, 2.02), (.05, 2.01), (.2, 1.9), (.24, 1.76), (.23, 1.76), (.19, 1.89), (0, 1.97)], plain('#ff6f59', .3, coat=.4), (tx, ty, 0))
    rod((tx, ty, 2.0), (tx, ty, H), .006, plain('#1c1b29', .5))
    LAMPS.append((tx, ty, 1.80, 28))

def study():
    oak = wood('#b0804e', .34); br = plain('#b08a52', .3, metal=1)
    # desk under the east window
    bx(8.55, 4.85, .72, 9.17, 6.25, .755, oak, .008)
    for x in (8.6, 9.12):
        for y in (4.9, 6.2): rod((x, y, 0), (x, y, .72), .016, oak, .025)
    bx(8.85, 5.35, .755, 9.08, 5.68, .764, plain('#8f8f96', .3, metal=1), .003)
    bx(9.075, 5.35, .763, 9.092, 5.68, .99, plain('#8f8f96', .3, metal=1), .003); bx(9.07, 5.365, .775, 9.074, 5.665, .975, glow('#c9d4ff', .35), 0)
    stack(8.95, 5.0, .755, 3, rz=1.7, w=.18); vessel(8.72, 5.8, .755, 'mug', '#ff6f59'); open_magazine(8.78, 5.2, .758, 1.4)
    vessel(9.0, 6.08, .755, 'jar', '#2f2a6b', .7)
    for i in range(7): rod((9.0, 6.08, .80), (9.0 + rng.uniform(-.05, .05), 6.08 + rng.uniform(-.05, .05), .99), .004, plain(rng.choice(BOOKCOL), .5), seg=8)
    bm_ = plain('#2f2a6b', .3, coat=.3)
    cyl(.075, .755, .775, (8.73, 6.14, 0), bm_); rod((8.73, 6.14, .77), (8.67, 6.14, 1.1), .008, br); rod((8.67, 6.14, 1.1), (8.82, 6.02, 1.19), .008, br)
    lathe([(.015, .06), (.085, -.04), (.078, -.042), (.01, .045)], bm_, (8.84, 6.0, 1.17), rot=(0, .3, 0)); LAMPS.append((8.85, 5.99, 1.10, 6))
    chair(8.3, 5.45, math.radians(-78), seat=linen('#8f8ac4', 130))
    # daybed along the north wall
    frame = wood('#8a5a34', .4)
    bx(6.95, 6.3, .14, 8.95, 7.17, .3, frame, .012)
    for x in (7.02, 8.88):
        for y in (6.37, 7.1): cyl(.03, 0, .15, (x, y, 0), frame, r2=.04)
    matt = soft((1.96, .84, .17), (7.95, 6.735, .385), linen('#e8dfc8', 180, slubs=.2), r=.06, puff=(0, 0, .02), wr=.004)
    for x, c in ((7.2, '#d9664f'), (7.68, '#e8dfc8'), (8.16, '#2f2a6b'), (8.66, '#b8b8ff')):
        cushion((x, 7.03, .68), linen(c, 170, slubs=.22), size=(.48, .44), thick=.16, rot=(math.radians(73), 0, rng.uniform(-.1, .1)))
    cushion((8.68, 6.68, .56), linen('#d99a3e', 150), size=(.36, .5), thick=.14, rot=(0, math.radians(-12), .1))
    drape(6.9, 6.15, 7.75, 6.95, .62, linen('#8f8ac4', 110, slubs=.35, sheen=.8), [matt], thick=.016, frames=26, wr=.01, rz=-.15)
    for z in (1.45, 1.82):
        bx(7.0, 4.02, z - .015, 8.55, 4.27, z + .015, oak)
        shelf_books(7.05, 4.14, z + .015, 8.5, face=math.pi, hmax=.27)
        for x in (7.15, 8.4): bx(x, 4.02, z - .12, x + .012, 4.2, z - .014, br, .002)
    frame_art(('x', 7.192, -1), 6.68, 1.55, .42, .56, 51, ['#2f2a6b', '#ff6f59', '#b8b8ff'])
    frame_art(('x', 4.02, 1), 7.75, .95, .5, .4, 63, ['#ff6f59', '#8f8ac4', '#1c1b29'])
    rm = picture('rug-study', rug_pic('#c9604a', '#e8dfc8', '#2f2a6b', 'diamond', 17), .98, bump=.006, sheen=.3)
    r = grid(40, 40, lambda u, v: Vector((7.0 + 1.55 * u, 4.55 + 1.65 * v, .01)), rm, uv=True); mod(r, 'SOLIDIFY', thickness=.01, offset=-1)
    plant(6.65, 6.85, height=1.35, leaves=42, L=.22, w=.14, pot='#2f2a6b')
    lc = linen('#d9664f', 150, slubs=.22, trans=.3)
    rod((9.09, 4.75, 2.26), (9.09, 6.35, 2.26), .011, br)
    for a, b in ((4.72, 4.98), (6.12, 6.4)): curtain((9.09, a), (9.09, b), .8, 2.25, lc, folds=3, depth=.04)
    herb(9.22, 5.2, .852); vessel(9.23, 5.95, .852, 'vase', '#e8e0cd', .6)
    lathe([(0, 0), (.14, 0), (.17, .3), (.155, .3), (.13, .03), (0, .02)], linen('#a98b5c', 60, slubs=.5), (8.95, 4.6, 0))

def bath():
    white = plain('#f6f3ec', .12, coat=.6, var=.04); br = plain('#b08a52', .22, metal=1); oak = wood('#b0804e', .4)
    ms = [plain(c, .12, bumps=.5, scale=10, coat=.5, var=.14) for c in ('#d9664f', '#e27a62', '#cf5a46', '#e88a70')]
    for k in range(24):
        z = .03 + k * .052
        u = 3.55
        while u < 6.16:
            if k < 23 and not (4.55 < u < 5.35 and z > 1.38): box((.148, .012, .048), (u + .05, 7.192, z), rng.choice(ms), .004, rot=(rng.uniform(-.03, .03), rng.uniform(-.02, .02), 0))
            u += .153
    # tub along the north wall
    bm = bmesh.new(); seg = 80; rings = []
    for sx, sy, z in ((.0, .0, .06), (.66, .27, .06), (.76, .34, .14), (.84, .385, .56), (.87, .40, .58), (.82, .355, .585), (.78, .32, .55), (.68, .24, .18), (0, 0, .16)):
        ring = []
        for j in range(seg):
            q = 2 * math.pi * j / seg; c, s = math.cos(q), math.sin(q)
            ring.append(bm.verts.new((math.copysign(abs(c) ** .55, c) * sx, math.copysign(abs(s) ** .65, s) * sy, z)))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for j in range(seg): bm.faces.new((a[j], a[(j + 1) % seg], b[(j + 1) % seg], b[j]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    o = mesh_obj('tub', bm, white, angle=60); o.location = (5.25, 6.74, 0)
    for x in (4.65, 5.85):
        for y in (6.52, 6.96): cyl(.035, 0, .09, (x, y, 0), br)
    for a, b in (((6.02, 7.16, .72), (6.02, 7.02, .72)), ((6.02, 7.02, .72), (6.02, 6.98, .66))): rod(a, b, .014, br)
    bx(4.95, 6.34, .585, 5.13, 7.14, .605, oak, .006)
    vessel(5.04, 6.5, .605, 'jar', '#2f2a6b', .55); soft((.14, .2, .06), (5.04, 6.82, .635), linen('#f4f0e8', 260), r=.028, wr=.006)
    for x, h, c in ((5.6, .2, '#8a5a34'), (5.72, .14, '#e8e0cd'), (5.83, .17, '#46604f')):
        vessel(x, 7.13, .0, 'jar', c, .01)
    bx(5.45, 7.06, 1.20, 6.15, 7.19, 1.225, oak, .004)
    for x, k, c, kind in ((5.55, .55, '#2f2a6b', 'vase'), (5.72, .7, '#e8e0cd', 'jar'), (5.9, .55, '#b5603c', 'jar'), (6.05, .8, '#b8b8ff', 'mug')):
        vessel(x, 7.125, 1.225, kind, c, k)
    herb(4.6, 7.19, 1.402); vessel(5.3, 7.2, 1.402, 'vase', '#ff6f59', .55)
    lathe([(0, 0), (.15, 0), (.19, .34), (.175, .34), (.14, .03), (0, .02)], linen('#a98b5c', 60, slubs=.5), (3.72, 5.82, 0))
    soft((.26, .24, .12), (3.72, 5.82, .34), linen('#d9664f', 130, sheen=.9), r=.05, wr=.02, rot=(.2, .1, .4))
    # vanity on the west wall
    bx(3.52, 5.95, .55, 3.98, 6.33, .84, oak, .01); bx(3.978, 5.98, .6, 3.986, 6.30, .8, wood('#8a5a34', .35), .002); rod((3.995, 6.09, .76), (3.995, 6.19, .76), .006, br)
    vessel(3.77, 6.14, .84, 'bowl', '#f6f3ec', 1.5)
    for a, b in (((3.55, 6.14, 1.1), (3.70, 6.14, 1.1)), ((3.70, 6.14, 1.1), (3.70, 6.14, 1.05))): rod(a, b, .012, br)
    vessel(3.62, 6.02, .84, 'jar', '#b5603c', .5); vessel(3.62, 6.27, .84, 'mug', '#b8b8ff', .85)
    for i in range(2): rod((3.62, 6.27, .86), (3.66 + i * .02, 6.3 - i * .04, 1.05), .006, plain(['#ff6f59', '#2f2a6b'][i], .4), seg=8)
    cyl(.26, 0, .02, (0, 0, 0), plain('#dfe6ea', .02, metal=1)).matrix_world = Matrix.Translation((3.535, 6.14, 1.52)) @ Matrix.Rotation(math.pi / 2, 4, 'Y')
    lathe([(.26, 0), (.285, .004), (.285, .03), (.262, .034)], br, (3.525, 6.14, 1.52), rot=(0, math.pi / 2, 0), seg=72)
    # towels, loo, mat, plant
    rod((6.10, 5.75, 1.25), (6.10, 6.35, 1.25), .012, br)
    curtain((6.075, 5.8), (6.075, 6.05), .55, 1.27, linen('#f4f0e8', 120, slubs=.3, sheen=.9), folds=2, depth=.02, thick=.022)
    curtain((6.07, 6.09), (6.07, 6.3), .68, 1.27, linen('#2f2a6b', 120, slubs=.3, sheen=.9), folds=2, depth=.018, thick=.022)
    for k, c in enumerate(('#f4f0e8', '#d9664f', '#f4f0e8')): soft((.26, .3, .075), (5.98, 5.82, .08 + k * .08), linen(c, 120, sheen=.9), r=.035, wr=.005, rot=(0, 0, rng.uniform(-.1, .1)))
    soft((.62, .42, .018), (4.95, 6.05, .014), boucle('#e8e0cd', 70), r=.008, wr=.003)
    plant(3.75, 6.95, height=.9, leaves=30, L=.14, w=.09, pot='#e8e0cd', potk=.75, col='#4a7a40')
    lathe([(0, 0), (.14, 0), (.16, .03), (.18, .36), (.2, .40), (0, .40)], white, (5.85, 5.86, 0), wobble=0)

def hall():
    oak = wood('#9a6a40', .4); br = plain('#b08a52', .3, metal=1)
    soft((1.9, .7, .012), (4.75, 4.75, .009), picture('runner', rug_pic('#2f2a6b', '#d9664f', '#e8dfc8', 'stripe', 29), .98, bump=.005), r=.005, wr=0) if False else None
    r = grid(30, 14, lambda u, v: Vector((3.9 + 1.9 * u, 4.55 + .65 * v, .009)), picture('runner', rug_pic('#8f8ac4', '#2f2a6b', '#e8dfc8', 'diamond', 29), .98, bump=.005), uv=True)
    mod(r, 'SOLIDIFY', thickness=.009, offset=-1)
    bx(5.4, 4.02, .40, 6.1, 4.34, .44, oak, .008)
    for x in (5.45, 6.05): rod((x, 4.08, 0), (x, 4.08, .41), .018, oak); rod((x, 4.29, 0), (x, 4.29, .41), .018, oak)
    soft((.32, .25, .1), (5.6, 4.18, .49), linen('#d9664f', 130), r=.045, wr=.012)

# ---------------------------------------------------------------- light and cameras
sc.render.engine = 'CYCLES'; cy_ = sc.cycles; cy_.device = 'CPU'
cy_.use_adaptive_sampling = True; cy_.adaptive_threshold = .025; cy_.use_denoising = True; cy_.denoiser = 'OPENIMAGEDENOISE'
cy_.max_bounces = 7; cy_.diffuse_bounces = 4; cy_.glossy_bounces = 3; cy_.transmission_bounces = 6; cy_.transparent_max_bounces = 12
cy_.caustics_reflective = False; cy_.caustics_refractive = False; cy_.sample_clamp_indirect = 6
sc.render.use_persistent_data = True
sc.view_settings.view_transform = 'AgX'

world = bpy.data.worlds.new('sky'); sc.world = world; world.use_nodes = True
wt = world.node_tree; wt.nodes.clear()
def sky(zenith, horizon, strength, ground):
    wt.nodes.clear(); n = wt.nodes.new
    tc = n('ShaderNodeTexCoord'); sep = n('ShaderNodeSeparateXYZ'); wt.links.new(tc.outputs['Generated'], sep.inputs[0])
    rmp = n('ShaderNodeValToRGB'); e = rmp.color_ramp.elements
    mr = n('ShaderNodeMapRange'); mr.inputs[1].default_value = -1; wt.links.new(sep.outputs['Z'], mr.inputs[0]); wt.links.new(mr.outputs[0], rmp.inputs[0])
    while len(e) < 4: e.new(.5)
    for i, (p, c) in enumerate(((.40, ground), (.50, horizon), (.62, horizon), (.9, zenith))): e[i].position = p; e[i].color = (*lin(c), 1)
    bg = n('ShaderNodeBackground'); wt.links.new(rmp.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = strength
    out = n('ShaderNodeOutputWorld'); wt.links.new(bg.outputs[0], out.inputs[0])

def light(name, type_, **kw):
    l = bpy.data.lights.new(name, type_)
    for k, v in kw.items(): setattr(l, k, v)
    o = bpy.data.objects.new(name, l); sc.collection.objects.link(o); return o
sun = light('sun', 'SUN')
fills = []
for side, u, width, sill, head in WINDOWS:
    a = light('fill', 'AREA', shape='RECTANGLE', size=width - .1, size_y=head - sill - .1)
    z = (sill + head) / 2
    pos, d = {'S': ((u, -.10, z), (0, 1, 0)), 'N': ((u, 7.30, z), (0, -1, 0)), 'W': ((-.10, u, z), (1, 0, 0)), 'E': ((9.30, u, z), (-1, 0, 0))}[side]
    a.location = pos; a.rotation_euler = Vector(d).to_track_quat('-Z', 'Y').to_euler(); a.visible_camera = False; a.visible_glossy = False
    fills.append((a, side, width * (head - sill)))
bounce = light('bounce', 'AREA', shape='RECTANGLE', size=1.6, size_y=1.2); bounce.visible_camera = False; bounce.visible_glossy = False
lamp_objs = []

TIMES = {  # sun azimuth (from north), elevation, sun colour, sun strength, sky zenith, horizon, sky strength, fill colour, fill W/m2, lamps
    '0730': (95, 14, (1.0, .74, .50), 5.5, '#8fb0e8', '#f7dcc4', .9, (.80, .86, 1.0), 9, .15),
    '1000': (128, 36, (1.0, .90, .76), 5.0, '#7aa6ea', '#e4ecf6', 1.2, (.86, .91, 1.0), 13, 0),
    '1230': (180, 52, (1.0, .96, .90), 4.6, '#6e9ce8', '#e6eefa', 1.3, (.88, .92, 1.0), 14, 0),
    '1530': (228, 30, (1.0, .84, .62), 5.2, '#7b9fdc', '#f2e2cc', 1.0, (.92, .90, .96), 11, 0),
    '1830': (262, 10, (1.0, .52, .24), 5.0, '#5c6cb8', '#ffb987', .75, (.62, .64, 1.0), 6, 1.0),
    'am':   (146, 30, (1.0, .82, .60), 10.0, '#8db2ee', '#f4e6d6', 1.1, (.86, .91, 1.0), 12, 0),
    'pm':   (248, 14, (1.0, .48, .20), 9.0, '#4a569c', '#ff9f6e', .65, (.56, .58, 1.0), 6, 1.0),
}

def set_time(key, room=None):
    az, el, col, st, zen, hor, sks, fc, fw, lk = TIMES[key]
    a, e = math.radians(az), math.radians(el)
    d = Vector((math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)))
    sun.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    sun.data.energy = st; sun.data.color = col; sun.data.angle = math.radians(1.2)
    sky(zen, hor, sks, '#6d665e')
    for o, side, area in fills:
        facing = {'S': (0, -1), 'N': (0, 1), 'W': (-1, 0), 'E': (1, 0)}[side]
        lit = max(0, facing[0] * d.x + facing[1] * d.y)
        o.data.energy = area * fw * (.7 + .8 * lit); o.data.color = fc
    for o in lamp_objs: bpy.data.objects.remove(o)
    lamp_objs.clear()
    if lk:
        for x, y, z, w in LAMPS:
            l = light('lamp', 'POINT', energy=w * lk * 1.6, color=(1.0, .62, .30), shadow_soft_size=.045); l.location = (x, y, z); lamp_objs.append(l)

# room: camera position, point looked at, lens (mm), exposure am / pm
CAMS = {
    'living':  ((4.45, 3.34, 1.50), (1.50, 1.05, .72), 17.5, .2, .6),
    'bedroom': ((8.62, 3.20, 1.52), (6.05, 1.20, .68), 18.0, .2, .55),
    'kitchen': ((3.28, 4.40, 1.55), (.95, 6.30, .82), 17.0, .3, .6),
    'study':   ((6.40, 4.58, 1.50), (8.60, 6.20, .72), 16.0, .3, .55),
    'bath':    ((4.45, 5.64, 1.55), (5.02, 7.0, .80), 14.0, .65, .8),
}
ORDER = ['living', 'kitchen', 'bedroom', 'study', 'bath', 'hall']

cam = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co); sc.camera = co

def aim(pos, look):
    co.location = pos; co.rotation_euler = (Vector(look) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()

def dollhouse_cam(w, h):
    tilt = math.radians(27); centre = Vector((4.6, 3.55, .7)); dist = 34
    aim(centre + Vector((0, -math.sin(tilt), math.cos(tilt))) * dist, centre)
    cam.lens = 112; cam.sensor_width = 36; cam.sensor_fit = 'HORIZONTAL'; cam.shift_x = cam.shift_y = 0; cam.dof.use_dof = False

def hotspots(w, h):
    from bpy_extras.object_utils import world_to_camera_view
    sc.render.resolution_x, sc.render.resolution_y = w, h
    dollhouse_cam(w, h); bpy.context.view_layer.update()
    out = {}
    for k, (n, x0, y0, x1, y1) in ROOMS.items():
        pts = [world_to_camera_view(sc, co, Vector(p)) for p in ((x0, y0, .9), (x1, y0, .9), (x1, y1, .9), (x0, y1, .9))]
        out[k] = [[round(p.x * 100, 2), round((1 - p.y) * 100, 2)] for p in pts]
    return out

def plan():
    cams = {k: {'at': [c[0][0], c[0][1]], 'to': [c[1][0], c[1][1]], 'fov': round(2 * math.degrees(math.atan(18 / c[2])))} for k, c in CAMS.items()}
    return {'rooms': {k: {'name': n, 'x0': a, 'y0': b, 'x1': c, 'y1': d} for k, (n, a, b, c, d) in ROOMS.items()},
            'windows': WINDOWS, 'doors': DOORS, 'inner': INNER, 'cams': cams, 'bed': BED, 'hot': hotspots(1600, 1200)}

def render(shot):
    parts = shot.split('-'); name, time = parts[0], parts[1]; empty = 'empty' in parts
    FURN.hide_render = empty
    for k, objs in LEAVES.items():
        for o in objs: o.hide_render = k == name     # the camera stands where this door swings
    OUTSIDE.hide_render = name == 'dollhouse'; LOW.hide_render = name != 'dollhouse'; sc.render.film_transparent = name == 'dollhouse'
    if name == 'dollhouse':
        w, h = 1600, 1200; CEIL.hide_render = True; dollhouse_cam(w, h); set_time(time)
        sc.view_settings.exposure = {'0730': .25, '1000': .05, '1230': 0, '1530': .1, '1830': .35}[time]
        for o, *_ in fills: o.data.energy *= .35
        bounce.hide_render = True
    else:
        w, h = 1440, 1080; CEIL.hide_render = False; pos, look, lens, eam, epm = CAMS[name]; set_time(time)
        d = Vector(look) - Vector(pos)
        # level camera with shift, as an interiors photographer would: verticals stay vertical
        flat = Vector((d.x, d.y, 0))
        aim(pos, Vector(pos) + flat); cam.lens = lens; cam.sensor_width = 36; cam.sensor_fit = 'HORIZONTAL'
        cam.shift_y = lens / 36 * d.z / flat.length * .85; cam.dof.use_dof = False
        sc.view_settings.exposure = eam if time == 'am' else epm
        rx0, ry0, rx1, ry1 = ROOMS[name][1:]
        bounce.hide_render = False; bounce.location = ((rx0 + rx1) / 2, (ry0 + ry1) / 2, H - .06)
        bounce.data.energy = (rx1 - rx0) * (ry1 - ry0) * (.7 if time == 'am' else .35); bounce.data.color = (1.0, .93, .84)
    sc.view_settings.look = 'AgX - Medium High Contrast'
    sc.render.resolution_x, sc.render.resolution_y = int(w * SCALE), int(h * SCALE)
    cy_.samples = SPP
    sc.render.image_settings.file_format = 'PNG'
    sc.render.filepath = os.path.abspath(f'{OUT}/{shot}.png')
    bpy.ops.render.render(write_still=True)
    print('DONE', shot, flush=True)

def build():
    global CUR
    CUR = SHELL; build_shell()
    CUR = FURN
    for f in (living, bedroom, kitchen, study, bath, hall):
        random.seed(f.__name__); rng.seed(f.__name__); f()
    CUR = SHELL

if PLAN:
    with open(PLAN, 'w') as f: json.dump(plan(), f, separators=(',', ':'))
    sys.exit()
build()
if SHOTS == 'all':
    shots = [f'dollhouse-{t}{e}' for t in ('0730', '1000', '1230', '1530', '1830') for e in ('', '-empty')]
    shots += [f'{r}-{t}{e}' for r in CAMS for t in ('am', 'pm') for e in ('', '-empty')]
else:
    shots = SHOTS.split(',')
for s in shots:
    if s: render(s)
