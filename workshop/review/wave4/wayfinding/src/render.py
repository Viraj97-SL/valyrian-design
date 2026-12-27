"""Stage 1 plates. Top-down orthographic, 1 world unit = 100 CSS px, so live HTML lands where the object is.
usage: python render.py <menu|search|rule|map|stitch> <d|m> <outfile.png> [scale] [samples]"""
import bpy, bmesh, math, sys, json, os, random
import numpy as np
from mathutils import Vector

which, form, out = sys.argv[1:4]
SCALE = float(sys.argv[4]) if len(sys.argv) > 4 else 1.5
SPP = int(sys.argv[5]) if len(sys.argv) > 5 else 40
W, H = (1440, 900) if form == 'd' else (390, 844)
random.seed(7); rng = np.random.default_rng(11)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; c = sc.cycles; c.device = 'CPU'; c.samples = SPP
c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 5
sc.render.resolution_x = round(W * SCALE); sc.render.resolution_y = round(H * SCALE)
sc.view_settings.view_transform = 'Standard'
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = max(W, H) / 100
co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; co.location = (0, 0, 30)

def P(x, y, z=0.0):  # css px -> world
    return Vector(((x - W / 2) / 100, (H / 2 - y) / 100, z))
def lin(h):
    v = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in v)

def mat(name, col, rough=.8, metal=0.0, bump=0.0, scale=40.0, var=0.0, stretch=(1, 1, 1), col2=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']
    base = lin(col); b.inputs['Base Color'].default_value = (*base, 1)
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if metal == 0: b.inputs['Specular IOR Level'].default_value = .3
    if bump or var or col2:
        tc = t.nodes.new('ShaderNodeNewGeometry'); mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch
        t.links.new(tc.outputs['Position'], mp.inputs[0])
        nz = t.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = scale; nz.inputs['Detail'].default_value = 6; nz.inputs['Roughness'].default_value = .65
        t.links.new(mp.outputs[0], nz.inputs['Vector'])
        if var or col2:
            r = t.nodes.new('ShaderNodeValToRGB'); e = r.color_ramp.elements
            e[0].position = .35; e[1].position = .65
            e[0].color = (*(lin(col2) if col2 else tuple(x * (1 - var) for x in base)), 1); e[1].color = (*base, 1)
            t.links.new(nz.outputs[0], r.inputs[0]); t.links.new(r.outputs[0], b.inputs['Base Color'])
        if bump:
            bp = t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 1; bp.inputs['Distance'].default_value = bump
            t.links.new(nz.outputs[0], bp.inputs['Height']); t.links.new(bp.outputs[0], b.inputs['Normal'])
    return m

def add(name, verts, faces, m, smooth=False, bevel=0.0):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.update()
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); me.materials.append(m)
    if smooth:
        for p in me.polygons: p.use_smooth = True
        me.set_sharp_from_angle(angle=math.radians(40))
    if bevel:
        md = o.modifiers.new('b', 'BEVEL'); md.width = bevel; md.segments = 3; md.limit_method = 'ANGLE'; md.harden_normals = True
        for p in me.polygons: p.use_smooth = True
    return o

def slab(x, y, w, h, z0, z1, m, r=6, bevel=.012):
    pts = []
    for cx, cy, a0 in ((x + w - r, y + r, -90), (x + w - r, y + h - r, 0), (x + r, y + h - r, 90), (x + r, y + r, 180)):
        for i in range(7):
            a = math.radians(a0 + 15 * i); pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    pts = pts[::-1]; n = len(pts)
    v = [P(px, py, z0) for px, py in pts] + [P(px, py, z1) for px, py in pts]
    f = [list(range(n))[::-1], list(range(n, 2 * n))] + [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]
    return add('slab', v, f, m, bevel=bevel)

def tube(pts, radii, m, seg=14, name='tube'):
    """pts: world vectors; radii: one per point."""
    v = []; f = []; n = len(pts); prev = None
    for i, p in enumerate(pts):
        t = (pts[min(n - 1, i + 1)] - pts[max(0, i - 1)]).normalized()
        a = prev - t * prev.dot(t) if prev else t.orthogonal()
        a.normalize(); prev = a; b = t.cross(a)
        for j in range(seg):
            q = 2 * math.pi * j / seg; v.append(p + (a * math.cos(q) + b * math.sin(q)) * radii[i])
    for i in range(n - 1):
        for j in range(seg):
            f.append([i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j])
    f += [list(range(seg))[::-1], list(range((n - 1) * seg, n * seg))]
    return add(name, v, f, m, smooth=True)

def dome(x, y, r, h, z, m):
    v = []; f = []; S = 32; R = 9
    for i in range(R):
        a = i / R * math.pi / 2
        for j in range(S):
            q = 2 * math.pi * j / S; p = P(x, y, z); v.append(p + Vector((math.cos(q) * r / 100 * math.cos(a), math.sin(q) * r / 100 * math.cos(a), h / 100 * math.sin(a))))
    v.append(P(x, y, z + h / 100))
    for i in range(R - 1):
        for j in range(S): f.append([i * S + j, i * S + (j + 1) % S, (i + 1) * S + (j + 1) % S, (i + 1) * S + j])
    for j in range(S): f.append([(R - 1) * S + j, (R - 1) * S + (j + 1) % S, len(v) - 1])
    return add('dome', v, f, m, smooth=True)

def ground(col, **kw):
    s = max(W, H) / 100
    add('ground', [(-s, -s, 0), (s, -s, 0), (s, s, 0), (-s, s, 0)], [[0, 1, 2, 3]], mat('g', col, **kw))

def light(az, el, power, angle, col=(1, .95, .88), amb=.45, ambcol=(.8, .86, 1)):
    l = bpy.data.lights.new('s', 'SUN'); l.energy = power; l.angle = math.radians(angle); l.color = col
    o = bpy.data.objects.new('s', l); sc.collection.objects.link(o)
    a, e = math.radians(az), math.radians(el)   # az: 0 = from the right, 90 = from the top
    d = Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)))
    o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (*ambcol, 1); bg.inputs[1].default_value = amb

# ---------------------------------------------------------------- menu: one folded sheet
def sheet(x, y, w, h, axis, edges, heights, m, step=4, lift=34):
    """A creased sheet. edges: px positions of creases along axis; heights: z at each."""
    along = sorted(set([float(e) for e in edges] + list(np.arange(edges[0], edges[-1], step))))
    cross = np.arange(0, (h if axis == 'x' else w) + 1e-3, 8.0)
    v = []; f = []; n = len(cross)
    for a in along:
        z = float(np.interp(a, edges, heights))
        k_ = max(0, min(len(edges) - 2, np.searchsorted(edges, a, 'right') - 1)); u_ = (a - edges[k_]) / (edges[k_ + 1] - edges[k_])
        bow = math.sin(math.pi * u_) * (.07 if k_ % 2 else .045) * min(1, (edges[k_ + 1] - edges[k_]) / 200 + .35)
        z += bow
        for c_ in cross:
            px, py = (a, y + c_ - z * lift) if axis == 'x' else (x + c_ + (z - .1) * lift * (.55 if c_ < w / 2 else -.55), a)
            v.append(P(px, py, z + .004 * math.sin(c_ / 97 + a / 211)))
    for i in range(len(along) - 1):
        for j in range(n - 1):
            q = [i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j]
            f.append(q if axis == 'x' else q[::-1])
    o = add('sheet', v, f, m, smooth=True)
    md = o.modifiers.new('s', 'SOLIDIFY'); md.thickness = .02; md.offset = -1
    return o

def scene_menu():
    ground('#9fb0a2', rough=.95, bump=.006, scale=38, var=.04)
    paper = mat('p', '#f1ebdd', rough=.9, bump=.0035, scale=70, var=.02)
    if form == 'd':
        xs = [40 + i * 272 for i in range(6)]
        sheet(40, 104, 1360, 640, 'x', xs, [.04, .5, .04, .5, .04, .5], paper)
        light(165, 34, 2.5, 6, amb=.5)
    else:
        sheet(12, 76, 366, 0, 'y', [76, 140, 640, 704, 768, 832], [.02, .3, .04, .28, .02, .3], paper)
        light(100, 36, 2.4, 7, amb=.56)

# ---------------------------------------------------------------- search: a card and a pencil
def pencil(x0, y0, x1, y1, z, r=13):
    a, b = P(x0, y0, z), P(x1, y1, z); d = (b - a); L = d.length; d.normalize(); s = d.cross(Vector((0, 0, 1))).normalized(); up = s.cross(d)
    def ring(t, rad, hexa):
        out_ = []
        for j in range(72):
            q = 2 * math.pi * j / 72 + math.pi / 6
            k = math.cos(math.pi / 6) / math.cos(((q) % (math.pi / 3)) - math.pi / 6) if hexa else 1
            out_.append(a + d * t + (s * math.cos(q) + up * math.sin(q)) * rad / 100 * k)
        return out_
    def loft(rings, m, ang=True):
        v = [p for rr in rings for p in rr]; f = []
        for i in range(len(rings) - 1):
            for j in range(72): f.append([i * 72 + j, i * 72 + (j + 1) % 72, (i + 1) * 72 + (j + 1) % 72, (i + 1) * 72 + j])
        f += [list(range(72))[::-1], list(range((len(rings) - 1) * 72, len(rings) * 72))]
        add('pc', v, f, m, smooth=True)
    paint = mat('paint', '#b33a24', rough=.28, bump=.0006, scale=300)
    wood = mat('wood', '#d9a873', rough=.75, bump=.003, scale=14, col2='#b98050', stretch=(1, 14, 14))
    lead = mat('lead', '#3a3d42', rough=.32, metal=.8)
    brass = mat('brass', '#d8b25a', rough=.26, metal=1)
    rubber = mat('rub', '#d9776c', rough=.8, bump=.002, scale=90)
    loft([ring(.34, r, True), ring(L - .62, r, True)], paint)
    loft([ring(L - .62, r * .985, True), ring(L - .17, r * .28, False)], wood)
    loft([ring(L - .17, r * .28, False), ring(L, .6, False)], lead)
    for i, t in enumerate(np.linspace(.17, .34, 8)):
        pass
    loft([ring(.13 + k * .0105, r * (1.0 + (.05 if k % 5 < 2 else 0)), False) for k in range(21)], brass)
    loft([ring(0, r * .55, False), ring(.03, r * .9, False), ring(.13, r * .93, False)], rubber)

def scene_search():
    ground('#aebccb', rough=.93, bump=.006, scale=36, var=.04)
    card = mat('card', '#f6f2e8', rough=.9, bump=.0025, scale=80, var=.015)
    edge = mat('edge', '#e6dfd0', rough=.92, bump=.002, scale=80)
    if form == 'd':
        for i, dx in enumerate((7, -4, 0)):
            slab(360 + dx, 96 + (2 - i) * 5, 720, 700, .03 + i * .07, .09 + i * .07, card if i == 2 else edge, r=10)
        pencil(1132, 708, 1262, 246, .15 + .13, r=15)
    else:
        for i, dx in enumerate((3, -2, 0)):
            slab(14 + dx, 70 + (2 - i) * 4, 362, 678, .03 + i * .06, .08 + i * .06, card if i == 2 else edge, r=10)
        pencil(36, 796, 350, 782, .13, r=11)
    light(132, 38, 2.4, 7, amb=.6)

# ---------------------------------------------------------------- timeline: a boxwood rule
def scene_rule():
    ground('#3f4a47', rough=.96, bump=.009, scale=30, var=.09)
    box = mat('box', '#e3bd7e', rough=.48, bump=.0012, scale=5, col2='#cc9c58', stretch=(1, 22, 22) if form == 'd' else (22, 1, 22))
    brass = mat('br', '#d9b565', rough=.3, metal=1, bump=.0008, scale=60, var=.12)
    steel = mat('st', '#c9ccd0', rough=.3, metal=1)
    tag = mat('tag', '#efe7d6', rough=.9, bump=.0025, scale=80, var=.02)
    data = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'timeline.json')))
    t0, t1 = data['from'], data['to']
    if form == 'd':
        a, b = 80, 1360
        slab(a - 26, 420, b - a + 52, 116, .02, .26, box, r=3, bevel=.022)
        for x in (a - 46, b + 12): slab(x, 416, 34, 124, .015, .285, brass, r=3, bevel=.02)
        for ex in (a - 29, b + 29):
            for ey in (438, 518): dome(ex, ey, 6, 3.5, .285, steel)
        for e in data['events']:
            x = a + (e['y'] - t0) / (t1 - t0) * (b - a); up = e['side'] == 'up'
            end = 420 - e['rise'] if up else 536 + e['rise']
            tube([P(x, 430 if up else 526, .285), P(x, end, .2)], [.012, .012], brass, seg=10)
            dome(x, 430 if up else 526, 8, 6, .262, brass)
            cx = min(max(x - 96, 24), W - 216)
            slab(cx, end - 74 if up else end + 2, 192, 72, .06, .1, tag, r=3, bevel=.005)
            dome(x, end, 5, 4, .18, brass)
    else:
        a, b = 96, 800
        slab(20, a - 14, 64, b - a + 28, .02, .2, box, r=3, bevel=.02)
        for y in (a - 30, b + 6): slab(17, y, 70, 24, .015, .22, brass, r=3, bevel=.015)
        for e in data['events']:
            y = a + (e['y'] - t0) / (t1 - t0) * (b - a)
            tube([P(72, y, .22), P(100, y, .16)], [.011, .011], brass, seg=10)
            dome(72, y, 6.5, 5, .202, brass)
            slab(100, y - 28, 270, 56, .05, .085, tag, r=3, bevel=.005)
    light(118, 34, 2.6, 6, col=(1, .9, .76), amb=.42)

# ---------------------------------------------------------------- map: a plaster relief
def vnoise(X, Y, f, seed):
    r = np.random.default_rng(seed).random((256, 256))
    x, y = X * f, Y * f; xi, yi = np.floor(x).astype(int), np.floor(y).astype(int); xf, yf = x - xi, y - yi
    u, v = xf * xf * (3 - 2 * xf), yf * yf * (3 - 2 * yf)
    g = lambda i, j: r[i % 256, j % 256]
    return (g(xi, yi) * (1 - u) + g(xi + 1, yi) * u) * (1 - v) + (g(xi, yi + 1) * (1 - u) + g(xi + 1, yi + 1) * u) * v
def height(X, Y, box):
    bx, by, bw, bh = box
    U, V = (X - bx) / bw, (Y - by) / bh
    n = sum(vnoise(U * bw / bh, V, f, s) * a for f, a, s in ((2.3, .5, 1), (5, .25, 2), (11, .14, 3), (23, .05, 4), (47, .012, 5)))
    ridge = 1 - np.abs(vnoise(U * bw / bh, V, 4.2, 9) * 2 - 1)
    d = np.sqrt(((U - .47) / .47) ** 2 + ((V - .5) / .5) ** 2)
    land = n + .12 * ridge - .6 * d ** 2.4 - .165
    inlet = np.exp(-(((U - .80 + (V - .5) * .5) / .07) ** 2)) * np.clip((V - .42) * 3, 0, 1)
    land -= .32 * inlet
    return np.clip(land, -.02, None), ridge
def scene_map():
    ground('#e9e4da', rough=.95, bump=.004, scale=60, var=.02)
    box = (40, 92, 900, 768) if form == 'd' else (12, 78, 366, 360)
    bx, by, bw, bh = box; step = 1.0 if form == 'd' else .8
    xs = np.arange(bx, bx + bw + .1, step); ys = np.arange(by, by + bh + .1, step); X, Y = np.meshgrid(xs, ys)
    land, ridge = height(X, Y, box)
    k = bw / 900
    lv = .048
    layer = np.where(land > 0, np.floor(land / lv) + 1, 0)
    z = np.where(land > 0, .035 + layer * .062 * k + (land % lv) * .12, .035)
    ny, nx = X.shape
    v = np.stack([(X - W / 2) / 100, (H / 2 - Y) / 100, z], -1).reshape(-1, 3)
    f = [[j * nx + i, (j + 1) * nx + i, (j + 1) * nx + i + 1, j * nx + i + 1] for j in range(ny - 1) for i in range(nx - 1)]
    m = bpy.data.materials.new('relief'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .88; b.inputs['Specular IOR Level'].default_value = .25
    at = t.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'col'; t.links.new(at.outputs['Color'], b.inputs['Base Color'])
    geo = t.nodes.new('ShaderNodeNewGeometry'); nz = t.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 30; nz.inputs['Detail'].default_value = 8; t.links.new(geo.outputs['Position'], nz.inputs['Vector'])
    bp = t.nodes.new('ShaderNodeBump'); bp.inputs['Distance'].default_value = .012; t.links.new(nz.outputs[0], bp.inputs['Height']); t.links.new(bp.outputs[0], b.inputs['Normal'])
    o = add('relief', v, f, m, smooth=False)
    for p in o.data.polygons: p.use_smooth = True
    sea = np.array(lin('#5d8a92')); deep = np.array(lin('#86a9ae'))
    stops = [0, .02, .10, .22, .34, .5]; cols = np.array([lin(c_) for c_ in ('#e6d5ac', '#b5bd93', '#c6c59d', '#e0d2b6', '#eee6d6', '#fbf8f1')])
    colr = np.stack([np.interp(land, stops, cols[:, i]) for i in range(3)], -1)
    colr[land <= 0] = sea
    ca = o.data.color_attributes.new('col', 'FLOAT_COLOR', 'POINT')
    ca.data.foreach_set('color', np.concatenate([colr, np.ones((*land.shape, 1))], -1).astype(np.float32).ravel())
    # sides of the model block
    wood = mat('frame', '#8a5f3c', rough=.5, bump=.0015, scale=6, col2='#70492c', stretch=(1, 18, 18))
    t_ = 12 if form == 'd' else 7
    for x, y, w, h in ((bx - t_, by - t_, bw + 2 * t_, t_), (bx - t_, by + bh, bw + 2 * t_, t_), (bx - t_, by, t_, bh), (bx + bw, by, t_, bh)):
        slab(x, y, w, h, 0, .16, wood, r=1, bevel=.014)
    # pins, placed on land, written out for the page
    want = [(.37, .31), (.55, .24), (.47, .56), (.26, .62), (.65, .46), (.47, .82)]
    pins = []; red = mat('red', '#b23520', rough=.22); ink = mat('ink', '#1f2b36', rough=.22); steel = mat('st', '#c9ccd0', rough=.25, metal=1)
    for n_, (u, vv) in enumerate(want):
        px, py = bx + u * bw, by + vv * bh
        for rad in range(0, 160, 6):
            found = None
            for q in range(0, 360, 30):
                qx, qy = px + rad * math.cos(math.radians(q)), py + rad * math.sin(math.radians(q))
                if height(np.array([qx]), np.array([qy]), box)[0][0] > .03: found = (qx, qy); break
            if found: break
        px, py = found or (px, py)
        j, i = int((py - by) / step), int((px - bx) / step); zz = float(z[j, i])
        r = (9 if n_ else 12) * (1 if form == 'd' else .75)
        tube([P(px, py, zz), P(px, py - r * .4, zz + .2)], [.01, .013], steel, seg=8)
        dome(px, py - r * .4, r, r * .95, zz + .2, ink if n_ else red)
        pins.append([round(px, 1), round(py - r * .4, 1)])
    json.dump(pins, open(out + '.json', 'w'))
    light(135, 34, 2.9, 3, amb=.46)

# ---------------------------------------------------------------- contents: stitches down the margin
def stitch(a, b, z, m, r=2.3):
    TW = 17
    A, B = P(*a, z), P(*b, z); d = B - A; L = d.length; s = d.cross(Vector((0, 0, 1))).normalized(); up = Vector((0, 0, 1))
    for ph in (0, math.pi):
        pts = []; rad = []
        for i in range(41):
            t = i / 40; q = t * L * TW + ph; arch = math.sin(math.pi * min(1, max(0, t))) ** .45
            pts.append(A + d * t + up * (arch * .045 - .012) + (s * math.cos(q) + up * math.sin(q)) * r * .48 / 100)
            rad.append(r * .66 / 100)
        tube(pts, rad, m, seg=10)
def hole(x, y, z, dark, r=2.1):
    dome(x, y, r, .25, z, dark)
def needle(x0, y0, x1, y1, z, steel):
    a, b = P(x0, y0, z), P(x1, y1, z); d = b - a
    pts = [a + d * t for t in np.linspace(.13, 1, 30)]; rad = [.042 * min(1, (1 - t) * 3.2 + .03) for t in np.linspace(.13, 1, 30)]
    tube(pts, rad, steel)
    s = d.cross(Vector((0, 0, 1))).normalized(); e = d * .13
    for sign in (1, -1):
        tube([a + e * t + s * sign * .05 * math.sin(math.pi * min(.93, .07 + t * .86)) for t in np.linspace(0, 1, 16)], [.017] * 16, steel, seg=8)
def scene_stitch():
    ground('#c8b39a', rough=.96, bump=.008, scale=34, var=.06)
    paper = mat('p', '#f7f2e6', rough=.92, bump=.003, scale=75, var=.018)
    under = mat('u', '#e9e1d0', rough=.92)
    thread = mat('th', '#a4271c', rough=.62, bump=.0015, scale=200)
    dark = mat('h', '#8d7a63', rough=.9)
    steel = mat('st', '#8f949c', rough=.24, metal=1)
    if form == 'd':
        for i, dx in enumerate((9, 0)): slab(200 + dx, 40 + (1 - i) * 7, 1120, 940, .02 + i * .06, .075 + i * .06, paper if i else under, r=3, bevel=.006)
        z = .137
        ys = np.arange(150, 832, 30.0); now = 438
        for y in ys:
            hole(520, y, z, dark); hole(520, y + 19, z, dark)
            if y + 19 <= now: stitch((520, y - 1), (520, y + 21), z + .004, thread, r=3.3)
        # thread from the last stitch to the needle
        last = max(y for y in ys if y + 19 <= now) + 19
        pts = [P(520 + 30 * math.sin(t * math.pi) * t, last + (38) * t, z + .03 + .03 * math.sin(math.pi * t)) for t in np.linspace(0, 1, 30)]
        tube(pts, [.022] * 30, thread, seg=10)
        needle(516, last + 39, 600, last + 82, z + .05, steel)
    else:
        slab(-10, -20, 410, 900, .03, .1, paper, r=3, bevel=.006)
        z = .104; now = 212
        for x in np.arange(18, 370, 17.0):
            hole(x, 96, z, dark, r=2); hole(x + 10, 96, z, dark, r=2)
            if x + 10 <= now: stitch((x, 96), (x + 10, 96), z + .003, thread, r=2.7)
        last = max(x for x in np.arange(18, 370, 17.0) if x + 10 <= now) + 10
        needle(last + 5, 99, last + 58, 112, z + .05, steel)
    light(125, 36, 2.5, 6, col=(1, .92, .8), amb=.55)

{'menu': scene_menu, 'search': scene_search, 'rule': scene_rule, 'map': scene_map, 'stitch': scene_stitch}[which]()
sc.render.filepath = os.path.abspath(out); bpy.ops.render.render(write_still=True)
