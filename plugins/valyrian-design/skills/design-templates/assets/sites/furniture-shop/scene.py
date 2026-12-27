"""Tallow & Plank: every picture on the page, built and lit in Blender.

    python scene.py --shot hero --w 1600 --h 1040 --spp 96 --out hero.png

Shots: hero, herotall, joint, seam, above, product, floor, ortho-<piece>-<view>,
and dims, which prints the true sizes and outlines used by the room planner. Options: --wood oak|ash|walnut,
--fabric rust|forest|oat. Needs bpy 5.x, numpy and pillow. One unit is a metre.

Wood grain follows the parts: every wooden part carries its own coordinates
(along the grain, across, across) in the vertex attribute "gc", and the growth
rings are cylinders around the along axis. End grain shows rings by itself.
"""
import math, os, random, sys, tempfile

import bpy, bmesh
from mathutils import Vector, Matrix, noise
from PIL import Image, ImageDraw, ImageFilter

argv = sys.argv[1:]
def arg(n, d):
    return type(d)(argv[argv.index('--' + n) + 1]) if '--' + n in argv else d

SHOT = arg('shot', 'hero'); W = arg('w', 960); H = arg('h', 624); SPP = arg('spp', 32)
WOOD = arg('wood', 'oak'); FABRIC = arg('fabric', 'rust'); OUT = arg('out', 'still.png')
rnd = random.Random(7)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; cy = sc.cycles
cy.device = 'CPU'; cy.samples = SPP; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .015
cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.max_bounces = 7
cy.sample_clamp_indirect = 6; cy.caustics_reflective = False; cy.caustics_refractive = False
sc.render.resolution_x = W; sc.render.resolution_y = H
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - Medium High Contrast'


def lin(hexcol):
    def f(c):
        c /= 255
        return c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4
    return tuple(f(int(hexcol[i:i + 2], 16)) for i in (1, 3, 5))


def smooth(t):
    t = max(0.0, min(1.0, t)); return t * t * (3 - 2 * t)


# --------------------------------------------------------------- materials
class G:
    def __init__(s, name):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True
        s.t = s.m.node_tree; s.t.nodes.clear()
        s.out = s.n('OutputMaterial'); s.b = s.n('BsdfPrincipled')
        s.l(s.b.outputs[0], s.out.inputs[0])

    def n(s, kind, **kw):
        x = s.t.nodes.new('ShaderNode' + kind)
        for a, v in kw.items():
            setattr(x, a, v)
        return x

    def l(s, a, b):
        s.t.links.new(a, b)

    def math(s, op, a, b=None, c=None, clamp=False):
        x = s.n('Math', operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b, c)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                x.inputs[i].default_value = v
            else:
                s.l(v, x.inputs[i])
        return x.outputs[0]

    def scaled(s, vec, scale):
        x = s.n('VectorMath', operation='MULTIPLY'); s.l(vec, x.inputs[0])
        x.inputs[1].default_value = scale; return x.outputs[0]

    def noise(s, vec, scale, detail=4, rough=.55):
        x = s.n('TexNoise'); s.l(vec, x.inputs['Vector'])
        x.inputs['Scale'].default_value = scale; x.inputs['Detail'].default_value = detail
        x.inputs['Roughness'].default_value = rough; return x.outputs[0]

    def ramp(s, f, stops):
        x = s.n('ValToRGB'); s.l(f, x.inputs[0]); e = x.color_ramp.elements
        while len(e) < len(stops):
            e.new(.5)
        for i, (p, col) in enumerate(stops):
            e[i].position = p; e[i].color = (*col, 1)
        return x.outputs[0]

    def mix(s, fac, a, b, blend='MIX'):
        x = s.n('Mix', data_type='RGBA', blend_type=blend)
        for i, v in ((0, fac), (6, a), (7, b)):
            if isinstance(v, (int, float)):
                x.inputs[i].default_value = v
            elif isinstance(v, tuple):
                x.inputs[i].default_value = (*v, 1)
            else:
                s.l(v, x.inputs[i])
        return x.outputs[2]

    def bump(s, h, strength, dist, normal=None):
        x = s.n('Bump'); s.l(h, x.inputs['Height'])
        x.inputs['Strength'].default_value = strength; x.inputs['Distance'].default_value = dist
        if normal:
            s.l(normal, x.inputs['Normal'])
        return x.outputs[0]

    def set(s, **kw):
        for k, v in kw.items():
            s.b.inputs[k.replace('_', ' ')].default_value = v


# early wood, late wood, pore colour, ring spacing in metres
WOODS = {
    'oak': ('#c3925a', '#94653a', '#5e3d22', .0046),
    'ash': ('#dcc29a', '#b08c60', '#8a6a48', .0085),
    'walnut': ('#80553a', '#4a2e1f', '#2e1c12', .0070),
}


def wood(species):
    early, late, pore, spacing = WOODS[species]
    g = G('wood-' + species)
    at = g.n('Attribute', attribute_name='gc').outputs['Vector']
    sep = g.n('SeparateXYZ'); g.l(at, sep.inputs[0])
    wob = g.noise(g.scaled(at, (1.3, 16, 16)), 1.0, 3, .5)
    fine = g.noise(g.scaled(at, (7, 90, 90)), 1.0, 2, .5)
    y, z = sep.outputs['Y'], sep.outputs['Z']
    r = g.math('SQRT', g.math('ADD', g.math('MULTIPLY', y, y), g.math('MULTIPLY', z, z)))
    r = g.math('ADD', r, g.math('MULTIPLY_ADD', wob, .024, g.math('MULTIPLY', fine, .0016)))
    ring = g.math('FRACT', g.math('DIVIDE', r, spacing))
    col = g.ramp(ring, [(0, lin(late)), (.14, lin(early)), (.74, lin(early)), (.95, lin(late)), (1, lin(late))])
    broad = g.noise(g.scaled(at, (1.0, 20, 20)), 1.0, 2, .6)
    col = g.mix(g.math('MULTIPLY_ADD', broad, 2.4, -.9, clamp=True), col, lin(late))
    fibre = g.noise(g.scaled(at, (9, 620, 620)), 1.0, 2, .55)
    col = g.mix(g.math('MULTIPLY_ADD', fibre, 3.0, -1.35, clamp=True), col, lin(late))
    # pores: fine short lines along the grain, in the early wood of each ring
    dash = g.noise(g.scaled(at, (170, 1300, 1300)), 1.0, 1, .4)
    dash = g.math('MULTIPLY_ADD', dash, 12, -6.7, clamp=True)
    early_ = g.math('MULTIPLY_ADD', g.math('LESS_THAN', ring, .34), .65, .35)
    pores = g.math('MULTIPLY', dash, early_)
    col = g.mix(g.math('MULTIPLY', pores, .85), col, lin(pore))
    # end grain: where the surface cuts across the fibres
    vt = g.n('VectorTransform', vector_type='NORMAL', convert_from='WORLD', convert_to='OBJECT')
    g.l(g.n('NewGeometry').outputs['True Normal'], vt.inputs[0])
    dot = g.n('VectorMath', operation='DOT_PRODUCT'); g.l(vt.outputs[0], dot.inputs[0])
    g.l(g.n('Attribute', attribute_name='gt').outputs['Vector'], dot.inputs[1])
    end = g.math('MULTIPLY_ADD', g.math('ABSOLUTE', dot.outputs['Value']), 5, -3.4, clamp=True)
    endcol = g.ramp(ring, [(0, lin(pore)), (.12, lin(early)), (.7, lin(early)), (.9, lin(late)), (1, lin(pore))])
    ang = g.math('ARCTAN2', y, z)
    rv = g.n('CombineXYZ'); g.l(g.math('MULTIPLY', ang, 95), rv.inputs[0]); g.l(g.math('MULTIPLY', r, 90), rv.inputs[1])
    rays = g.math('MULTIPLY_ADD', g.noise(rv.outputs[0], 1.0, 1, .4), 12, -7.2, clamp=True)
    endcol = g.mix(g.math('MULTIPLY', rays, .7), endcol, lin('#e6c692' if species != 'walnut' else '#8d6247'))
    dots = g.math('MULTIPLY_ADD', g.noise(g.scaled(at, (0, 1500, 1500)), 1.0, 1, .3), 14, -8.0, clamp=True)
    dots = g.math('MULTIPLY', dots, g.math('LESS_THAN', ring, .36))
    endcol = g.mix(dots, endcol, lin(pore))
    col = g.mix(end, col, g.mix(.22, endcol, lin(late), 'MULTIPLY'))
    if species == 'oak':
        flk = g.math('MULTIPLY_ADD', g.noise(g.scaled(at, (60, 420, 110)), 1.0, 1, .4), 13, -8.4, clamp=True)
        col = g.mix(g.math('MULTIPLY', flk, .4), col, lin('#e0b67e'))
    g.l(col, g.b.inputs['Base Color'])
    g.l(g.math('ADD', g.math('MULTIPLY_ADD', pores, .2, g.math('MULTIPLY_ADD', fine, .10, .29)),
               g.math('MULTIPLY', end, .12)), g.b.inputs['Roughness'])
    g.l(g.bump(g.math('SUBTRACT', g.math('MULTIPLY', ring, .2), pores), .35, .00028), g.b.inputs['Normal'])
    g.set(Coat_Weight=.32, Coat_Roughness=.2)
    return g.m


FABRICS = {'rust': ('#bb4a2b', '#cf6844', '#97361f'),
           'forest': ('#24463a', '#356150', '#142b22'),
           'oat': ('#c9bda6', '#e2d8c4', '#a2937a')}


def fabric(name):
    base, light, dark = FABRICS[name]
    g = G('fabric-' + name)
    co = g.n('TexCoord').outputs['Object']
    mel = g.noise(co, 520, 2, .7)
    col = g.ramp(mel, [(.36, lin(dark)), (.5, lin(base)), (.66, lin(light))])
    slub = g.noise(g.scaled(co, (26, 260, 260)), 1.0, 2, .6)
    col = g.mix(g.math('MULTIPLY_ADD', slub, 3, -1.6, clamp=True), col, lin(light))
    g.l(col, g.b.inputs['Base Color'])
    # plain weave: threads of about 1.6 mm in the two surface directions
    sep = g.n('SeparateXYZ'); g.l(co, sep.inputs[0])
    k = 2 * math.pi / .0026
    x, y, z = (sep.outputs[i] for i in range(3))
    wx = g.math('SINE', g.math('MULTIPLY', g.math('ADD', x, g.math('MULTIPLY', z, .7)), k))
    wy = g.math('SINE', g.math('MULTIPLY', g.math('SUBTRACT', y, g.math('MULTIPLY', z, .7)), k))
    weave = g.math('MULTIPLY', wx, wy)
    fuzz = g.noise(co, 900, 3, .7)
    n1 = g.bump(weave, .55, .0007)
    g.l(g.bump(fuzz, .5, .0011, n1), g.b.inputs['Normal'])
    g.set(Roughness=.92, Sheen_Weight=.35, Sheen_Roughness=.45, Specular_IOR_Level=.2)
    g.b.inputs['Sheen Tint'].default_value = (*lin(light), 1)
    return g.m


def paint(name, hexcol, rough=.8, mottling=.04, bumps=.25, scale=140):
    g = G(name); co = g.n('TexCoord').outputs['Object']
    big = g.noise(co, 1.3, 5, .65)
    c = lin(hexcol)
    g.l(g.ramp(big, [(.3, tuple(v * (1 - mottling * 2) for v in c)), (.7, tuple(min(1, v * (1 + mottling)) for v in c))]),
        g.b.inputs['Base Color'])
    g.l(g.bump(g.noise(co, scale, 4, .6), bumps, .0016), g.b.inputs['Normal'])
    g.set(Roughness=rough)
    return g.m


# ------------------------------------------------------------ chalked floor
FLOOR_HALF = 3.0           # the drawn square is 6 m by 6 m
FLOOR_PX = 4096


def chalk_digits(d, x, y, text, size):
    """Stroke digits by hand so the numbers look chalked, not typeset."""
    seg = {'0': '10 01 03 14 23 21 10', '1': '01 10 14', '2': '01 10 21 22 04 24', '3': '00 20 12 23 14 03',
           '4': '14 10 03 23', '5': '20 00 02 12 23 14 03', '6': '20 02 03 14 23 12 02', '7': '00 20 14',
           '8': '10 01 12 23 14 03 12 21 10', '9': '22 12 01 10 21 22 04'}
    for i, ch in enumerate(text):
        line = [(x + i * size * .82 + int(p[0]) * size * .28 + rnd.uniform(-1, 1) * size * .03,
                 y + int(p[1]) * size * .28 + rnd.uniform(-1, 1) * size * .03) for p in seg[ch].split()]
        d.line(line, fill=240, width=max(3, int(size * .17)), joint='curve')


def chalk_image():
    n = FLOOR_PX
    lines = Image.new('L', (n, n), 0); d = ImageDraw.Draw(lines)
    ppm = n / (2 * FLOOR_HALF)
    def px(m):
        return (m + FLOOR_HALF) * ppm
    for i in range(int(FLOOR_HALF * 2 / .1) + 1):
        m = -FLOOR_HALF + i * .1
        major = i % 5 == 0
        if major:
            for a in (True, False):
                prev = None
                for j in range(121):
                    t = -FLOOR_HALF + j * .05
                    p = (px(m) + rnd.uniform(-1.3, 1.3), px(t)) if a else (px(t), px(m) + rnd.uniform(-1.3, 1.3))
                    if prev:
                        d.line([prev, p], fill=rnd.randint(150, 225), width=8 if i % 10 == 0 else 5)
                    prev = p
    # 10 cm ticks along the major lines
    for i in range(0, int(FLOOR_HALF * 2 / .5) + 1):
        m = -FLOOR_HALF + i * .5
        for j in range(int(FLOOR_HALF * 2 / .1) + 1):
            t = -FLOOR_HALF + j * .1; L = .030
            d.line([(px(t), px(m - L)), (px(t), px(m + L))], fill=205, width=4)
            d.line([(px(m - L), px(t)), (px(m + L), px(t))], fill=205, width=4)
    # numbers are centimetres from one corner mark at x = -1.5 m, y = -1.0 m
    ox, oy = -1.5, -1.0
    for i in range(0, 8):
        chalk_digits(d, px(ox + i * .5) + 14, px(-oy) + 16, str(i * 50), 58)
    for i in range(1, 7):
        chalk_digits(d, px(ox) + 14, px(-(oy + i * .5)) + 16, str(i * 50), 58)
    # break the lines up like chalk on a rough floor
    grain = Image.effect_noise((n, n), 90).point(lambda v: 255 if v > 88 else int(max(0, v - 30) * 2.4))
    patch = Image.effect_noise((256, 256), 60).resize((n, n), Image.BICUBIC).point(lambda v: int(max(90, min(255, v * 2))))
    from PIL import ImageChops
    lines = ImageChops.multiply(ImageChops.multiply(lines, grain), patch)
    soft = lines.filter(ImageFilter.GaussianBlur(5)).point(lambda v: int(v * .5))
    lines = ImageChops.lighter(lines, soft)
    path = os.path.join(tempfile.gettempdir(), 'tp-chalk.png'); lines.save(path)
    return path


def floor_mat(chalk=True):
    g = G('floor'); co = g.n('TexCoord').outputs['Object']
    big = g.noise(co, 1.1, 6, .68)
    mid = g.noise(co, 7, 5, .7)
    col = g.ramp(big, [(.32, lin('#8d9b93')), (.5, lin('#9daaa2')), (.72, lin('#aab6ae'))])
    col = g.mix(g.math('MULTIPLY_ADD', mid, 2, -.9, clamp=True), col, lin('#86948c'))
    speck = g.math('MULTIPLY_ADD', g.noise(co, 320, 1, .5), 16, -10.4, clamp=True)
    col = g.mix(g.math('MULTIPLY', speck, .6), col, lin('#5f6b64'))
    tex = g.n('TexImage', interpolation='Cubic', extension='CLIP')
    tex.image = bpy.data.images.load(chalk_image()); tex.image.colorspace_settings.name = 'Non-Color'
    if not chalk:
        tex.image.scale(4, 4); tex.image.pixels = [0.0] * 64
    mp = g.n('Mapping'); g.l(co, mp.inputs[0])
    mp.inputs['Scale'].default_value = (1 / (2 * FLOOR_HALF),) * 3
    mp.inputs['Location'].default_value = (.5, .5, 0)
    g.l(mp.outputs[0], tex.inputs[0])
    col = g.mix(g.math('MULTIPLY', tex.outputs[0], .93), col, lin('#f8faf7'))
    g.l(col, g.b.inputs['Base Color'])
    g.l(g.math('MULTIPLY_ADD', mid, .25, .45), g.b.inputs['Roughness'])
    g.l(g.bump(g.noise(co, 90, 6, .7), .3, .002), g.b.inputs['Normal'])
    return g.m


# ----------------------------------------------------------------- geometry
def link(name, me, mat):
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
    me.materials.append(mat); return o


def mesh_from(name, verts, faces, mat, gc=None, sharp=35, gt=None):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    for p in me.polygons:
        p.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(sharp))
    if gc:
        a = me.attributes.new('gc', 'FLOAT_VECTOR', 'POINT')
        for i, v in enumerate(gc):
            a.data[i].vector = v
    if gt:
        a = me.attributes.new('gt', 'FLOAT_VECTOR', 'POINT')
        for i, v in enumerate(gt):
            a.data[i].vector = v
    return link(name, me, mat)


class Piece:
    """Collects parts in the piece's own frame, then places the whole thing."""
    def __init__(s, at=(0, 0, 0), turn=0.0):
        s.m = Matrix.Translation(at) @ Matrix.Rotation(math.radians(turn), 4, 'Z')

    def place(s, o):
        o.matrix_world = s.m @ o.matrix_world
        return o


def heart():
    """Where the pith of the tree lay, seen from this part."""
    a = rnd.uniform(0, 2 * math.pi); d = rnd.uniform(.035, .11)
    return d * math.cos(a), d * math.sin(a)


def box(piece, size, at, mat, grain='x', bevel=.004, rot=None, name='part'):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(bevel, min(size) * .45), segments=4, affect='EDGES', profile=.5)
    verts = [v.co.copy() for v in bm.verts]; bm.verts.index_update()
    faces = [[v.index for v in f.verts] for f in bm.faces]; bm.free()
    hy, hz = heart(); off = rnd.uniform(0, 9)
    order = {'x': (0, 1, 2), 'y': (1, 2, 0), 'z': (2, 0, 1)}[grain]
    gc = [(v[order[0]] + off, v[order[1]] + hy, v[order[2]] + hz) for v in verts]
    axis = [0, 0, 0]; axis[order[0]] = 1
    o = mesh_from(name, verts, faces, mat, gc, sharp=50, gt=[axis] * len(verts))
    o.matrix_world = Matrix.Translation(at) @ (rot or Matrix())
    return piece.place(o)


def sweep(piece, path, sect, mat, name='sweep', seg=40, steps=60, up=(0, 0, 1), cap_r=.004, pith=None):
    """A shaped stick: path(t) -> point, sect(t) -> (half width, half height, squareness)."""
    hy, hz = heart(); off = rnd.uniform(0, 9)
    if pith:
        hy, hz = pith
    verts, gc, faces, gt = [], [], [], []
    length = 0; prev = None
    ts = [i / steps for i in range(steps + 1)]
    total = sum((Vector(path(b)) - Vector(path(a))).length for a, b in zip(ts, ts[1:]))
    e = min(cap_r / total, .04)
    stations = [(0, .82), (e * .35, .95), (e, 1)] + [(t, 1) for t in ts if e * 1.6 < t < 1 - e * 1.6] + [(1 - e, 1), (1 - e * .35, .95), (1, .82)]
    for t, k in stations:
        p = Vector(path(t))
        d = (Vector(path(min(1, t + 1e-3))) - Vector(path(max(0, t - 1e-3)))).normalized()
        side = d.cross(Vector(up)).normalized(); top = side.cross(d).normalized()
        if prev:
            length += (p - prev).length
        prev = p
        a, b, q = sect(t)
        for j in range(seg):
            th = 2 * math.pi * j / seg
            c, s = math.cos(th), math.sin(th)
            x = math.copysign(abs(c) ** q, c) * (a - (1 - k) * .012)
            y = math.copysign(abs(s) ** q, s) * (b - (1 - k) * .012)
            verts.append(p + side * x + top * y)
            gc.append((length + off, x + hy, y + hz)); gt.append(d)
    n = len(stations)
    for i in range(n - 1):
        for j in range(seg):
            a = i * seg + j; b = i * seg + (j + 1) % seg
            faces.append((a, b, b + seg, a + seg))
    for ring, i0 in ((0, 0), (n - 1, (n - 1) * seg)):
        centre = sum((verts[i0 + j] for j in range(seg)), Vector()) / seg
        verts.append(centre); ci = len(verts) - 1
        g0 = gc[i0]; gc.append((g0[0], hy, hz)); gt.append(gt[i0])
        for j in range(seg):
            a, b = i0 + j, i0 + (j + 1) % seg
            faces.append((ci, b, a) if ring == 0 else (ci, a, b))
    return piece.place(mesh_from(name, verts, faces, mat, gc, sharp=40, gt=gt))


def tube(piece, pts, radius, mat, name='pipe', seg=10, closed=True):
    verts, faces = [], []
    n = len(pts)
    for i, p in enumerate(pts):
        d = (pts[(i + 1) % n] - pts[i - 1]).normalized()
        side = d.orthogonal().normalized()
        if i:
            side = (prev_side - d * prev_side.dot(d)).normalized()
        prev_side = side; top = d.cross(side)
        for j in range(seg):
            th = 2 * math.pi * j / seg
            verts.append(p + side * math.cos(th) * radius + top * math.sin(th) * radius)
    for i in range(n if closed else n - 1):
        for j in range(seg):
            a = i * seg + j; b = i * seg + (j + 1) % seg
            c = ((i + 1) % n) * seg
            faces.append((a, b, c + (j + 1) % seg, c + j))
    return piece.place(mesh_from(name, verts, faces, mat, sharp=80))


def cushion(piece, size, at, mat, rot=None, seed=1, puff=.026, sag=.0, name='cushion'):
    """A boxed, piped cushion: flat side band, puffed faces, puckers at the seams
    and folds that fan out of the corners."""
    a, b, c = (v / 2 for v in size)
    r = min(.045, c * .8, a * .5)
    rot = rot or Matrix()
    nz = Vector((seed * 3.1, seed * 1.7, seed * 5.3))
    m = Matrix.Translation(at) @ rot

    def shape(q):
        x, y, z = q
        core = Vector((max(-a + r, min(a - r, x)), max(-b + r, min(b - r, y)), max(-c + r, min(c - r, z))))
        d = Vector((x, y, z)) - core
        nrm = d.normalized() if d.length > 1e-9 else Vector((0, 0, 1))
        p = core + nrm * r
        u, v, w = p.x / a, p.y / b, p.z / c
        dome = max(0, 1 - u * u) ** .55 * max(0, 1 - v * v) ** .55
        face = smooth((abs(w) - .55) / .45)
        p.z += math.copysign(puff * dome * face, w)
        if w > 0 and sag:
            p.z -= sag * math.exp(-((u / .55) ** 2 + ((v + .1) / .55) ** 2)) * face
        band = max(0, 1 - w * w)
        p.x += .35 * puff * band * max(0, 1 - v * v) * smooth((abs(u) - .75) / .25) * (1 if u > 0 else -1)
        p.y += .35 * puff * band * max(0, 1 - u * u) * smooth((abs(v) - .75) / .25) * (1 if v > 0 else -1)
        # seam lines run round the top and bottom faces
        ex, ey = a - abs(p.x), b - abs(p.y)
        seam = min(abs(c - r * .35 - abs(p.z)) if min(ex, ey) < r else 9, 9)
        near = math.exp(-(seam / .016) ** 2)
        h = -.0045 * near
        s = math.atan2(p.y / b, p.x / a) * (a + b)
        h += .0030 * math.exp(-(seam / .030) ** 2) * math.sin(s * 190 + 6 * noise.noise(p * 9 + nz)) * max(0, noise.noise(p * 14 + nz) + .35)
        # folds fanning from the corners of each face
        for sx in (-1, 1):
            for sy in (-1, 1):
                dx, dy = p.x - sx * a, p.y - sy * b
                dist = math.hypot(dx, dy)
                if dist < .2:
                    ang = math.atan2(-sy * dy, -sx * dx)
                    ph = noise.noise(Vector((sx * 2.1 + seed, sy * 3.3, p.z * 4)))
                    ridge = math.sin(ang * 9 + ph * 5)
                    h += .0085 * ridge * abs(ridge) ** .5 * math.exp(-((dist - .075) / .05) ** 2) * face
        # slack in the cloth
        h += .0065 * noise.noise(p * 7.5 + nz) + .0016 * noise.noise(p * 24 + nz)
        return p + nrm * h

    def axis(h_, n):
        # denser towards the edges, where the shape turns
        out = []
        for i in range(n + 1):
            t = -1 + 2 * i / n
            out.append(h_ * (math.sin(t * math.pi / 2) * .55 + t * .45))
        return out

    nx, ny, nzs = max(30, int(a * 300)), max(30, int(b * 300)), max(14, int(c * 300))
    ax, ay, az = axis(a, nx), axis(b, ny), axis(c, nzs)
    index, verts, faces = {}, [], []

    def vid(i, j, k):
        if (i, j, k) not in index:
            index[(i, j, k)] = len(verts); verts.append(shape((ax[i], ay[j], az[k])))
        return index[(i, j, k)]

    for i in range(nx):
        for j in range(ny):
            for k in (0, nzs):
                faces.append((vid(i, j, k), vid(i + 1, j, k), vid(i + 1, j + 1, k), vid(i, j + 1, k)))
    for i in range(nx):
        for k in range(nzs):
            for j in (0, ny):
                faces.append((vid(i, j, k), vid(i + 1, j, k), vid(i + 1, j, k + 1), vid(i, j, k + 1)))
    for j in range(ny):
        for k in range(nzs):
            for i in (0, nx):
                faces.append((vid(i, j, k), vid(i, j + 1, k), vid(i, j + 1, k + 1), vid(i, j, k + 1)))
    o = mesh_from(name, verts, faces, mat, sharp=80)
    o.matrix_world = m
    piece.place(o)
    # piping
    for sgn in (1, -1):
        zz = sgn * (c - r * .35)
        lx, ly = a - r, b - r
        loop = []
        for cx_, cy_, a0 in ((lx, ly, 0), (-lx, ly, 90), (-lx, -ly, 180), (lx, -ly, 270)):
            for i in range(9):
                t = math.radians(a0 + i * 90 / 8)
                loop.append(Vector((cx_ + math.cos(t) * r, cy_ + math.sin(t) * r)))
        pts = []
        for p0, p1 in zip(loop, loop[1:] + loop[:1]):
            steps = max(1, int((p1 - p0).length / .006))
            for i in range(steps):
                p = p0.lerp(p1, i / steps)
                # sit the cord on the displaced surface
                q = shape((p.x * 1.0, p.y * 1.0, zz))
                out = Vector((p.x - max(-lx, min(lx, p.x)), p.y - max(-ly, min(ly, p.y)), 0))
                out = out.normalized() if out.length > 1e-9 else Vector((0, 0, 0))
                pts.append(q + (out * .8 + Vector((0, 0, sgn * .55))) * .0022)
        for _ in range(14):
            pts = [(pts[i - 1] + 2 * pts[i] + pts[(i + 1) % len(pts)]) / 4 for i in range(len(pts))]
        t = tube(Piece(), [m @ p for p in pts], .0044, mat)
        piece.place(t)
    return o


# -------------------------------------------------------------- the pieces
def armchair(piece, wd, fb, slats=True):
    """Frame armchair. 74 wide, 80 deep, 80 high. Front is -y.
    Legs pass through the arms and are wedged; rails are pegged."""
    dark = wood('walnut') if WOOD != 'walnut' else wood('ash')
    for sx in (-1, 1):
        X = sx * .323
        # front leg, through the arm
        sweep(piece, lambda t: (X, -.315, t * .575), lambda t: (.022 + .006 * smooth(t * 1.4), .022 + .006 * smooth(t * 1.4), .62), wd, up=(0, 1, 0))
        # back leg, raked
        sweep(piece, lambda t: (X, .315 + .075 * t * t, t * .76), lambda t: (.026, .032 - .010 * smooth((t - .5) * 2), .55), wd, up=(0, 1, 0))
        # arm: wide, flat, waisted
        sweep(piece, lambda t: (X + sx * .004, -.385 + .775 * t, .590 - .006 * math.sin(math.pi * t)),
              lambda t: (.043 - .009 * math.sin(math.pi * min(1, t * 1.1)) ** 2, .017, .42), wd, seg=56, pith=(.012 * sx, -.046))
        # tenon ends standing proud of the arm, each split by a wedge
        box(piece, (.0316, .0316, .0005), (X, -.315, .6054), paint('gap', '#2a1a0e', .9, 0, 0), 'z', .0001)
        box(piece, (.030, .030, .012), (X, -.315, .6095), wd, 'z', .0009)
        box(piece, (.0044, .0304, .0124), (X, -.315, .6098), wood('walnut' if WOOD != 'walnut' else 'ash'), 'z', .0003)
        # side rail, pegged
        box(piece, (.026, .66, .062), (X, .002, .265), wd, 'y', .006)
        for py, ph in ((-.315, .280), (-.315, .248), (.3300, .280), (.3300, .248)):
            sweep(piece, lambda t: (X + sx * (.012 + .019 * t), py, ph), lambda t: (.0075, .0075, 1), dark, seg=24, steps=3, cap_r=.002)
    box(piece, (.636, .030, .062), (0, -.315, .322), wd, 'x', .006)
    box(piece, (.636, .030, .062), (0, .322, .322), wd, 'x', .006)
    box(piece, (.636, .028, .070), (0, .385, .700), wd, 'x', .010, Matrix.Rotation(math.radians(-10), 4, 'X'))
    for i in range(7 if slats else 0):
        box(piece, (.60, .058, .014), (0, -.270 + i * .090, .320), wd, 'x', .004)
    for i in range(5):
        box(piece, (.040, .014, .36), (-.24 + i * .12, .355, .520), wd, 'z', .004, Matrix.Rotation(math.radians(-10), 4, 'X'))
    cushion(piece, (.585, .625, .125), (0, -.042, .405), fb, seed=2, puff=.024, sag=.030)
    # the back cushion is made lying down and stood up, so its faces puff forward
    stand = Matrix.Rotation(math.radians(78), 4, 'X')
    cushion(piece, (.575, .385, .110), (0, .268, .660), fb, stand, seed=9, puff=.034, sag=.010)


def table(piece, wd):
    """140 x 75 x 74. Boards with breadboard ends, pegged; splayed round legs."""
    dark = wood('walnut') if WOOD != 'walnut' else wood('ash')
    for i in range(5):
        box(piece, (1.26, .1492, .028), (0, -.30 + i * .150, .726), wd, 'x', .0016)
    for sx in (-1, 1):
        box(piece, (.068, .750, .029), (sx * .665, 0, .726), wd, 'y', .0022)
        for i in range(3):
            sweep(piece, lambda t: (sx * .652, -.27 + i * .27, .72 + .0215 * t), lambda t: (.007, .007, 1), dark, seg=24, steps=3, up=(0, 1, 0), cap_r=.0015)
        for sy in (-1, 1):
            sweep(piece, lambda t: (sx * (.60 - .07 * t), sy * (.335 - .065 * t), t * .715),
                  lambda t: (.019 + .014 * t, .019 + .014 * t, 1), wd, up=(0, 1, 0))
        box(piece, (.055, .60, .055), (sx * .545, 0, .682), wd, 'y', .008)
    for sy in (-1, 1):
        box(piece, (1.09, .024, .065), (0, sy * .268, .678), wd, 'x', .004)


def shelf(piece, wd, h=1.70):
    """90 x 34 x 170. Ladder sides; shelves tenoned through and wedged."""
    dark = wood('walnut') if WOOD != 'walnut' else wood('ash')
    for sx in (-1, 1):
        for sy in (-1, 1):
            box(piece, (.028, .050, h), (sx * .421, sy * .145, h / 2), wd, 'z', .006)
    for i, z in enumerate((.14, .53, .92, 1.31, 1.66)):
        box(piece, (.818, .330, .024), (0, 0, z), wd, 'x', .003)
        for sx in (-1, 1):
            for sy in (-1, 1):
                box(piece, (.018, .030, .018), (sx * .441, sy * .145, z), wd, 'x', .0012)
                box(piece, (.019, .0036, .0188), (sx * .4412, sy * .145, z), dark, 'x', .0004)


def lathe(piece, prof, at, mat, seg=72, name='pot'):
    verts, faces = [], []
    pr = [prof[0]] + list(prof) + [prof[-1]]
    fine = []
    for i in range(1, len(pr) - 2):
        p0, p1, p2, p3 = (Vector(v) for v in pr[i - 1:i + 3])
        for k in range(5):
            t = k / 5
            fine.append(.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    prof = [(max(.001, v.x), v.y) for v in fine] + [prof[-1]]
    for r, z in prof:
        for j in range(seg):
            th = 2 * math.pi * j / seg
            verts.append(Vector((r * math.cos(th), r * math.sin(th), z)) + Vector(at))
    for i in range(len(prof) - 1):
        for j in range(seg):
            a = i * seg + j; b = i * seg + (j + 1) % seg
            faces.append((a, b, b + seg, a + seg))
    return piece.place(mesh_from(name, verts, faces, mat, sharp=50))


def ceramic(name, hexcol, rough=.28):
    g = G(name); co = g.n('TexCoord').outputs['Object']
    sp = g.math('MULTIPLY_ADD', g.noise(co, 700, 1, .5), 18, -12, clamp=True)
    g.l(g.mix(g.math('MULTIPLY', sp, .7), lin(hexcol), lin('#4a3a2a')), g.b.inputs['Base Color'])
    g.l(g.bump(g.noise(co, 30, 3, .5), .2, .004), g.b.inputs['Normal'])
    g.set(Roughness=rough, Coat_Weight=.3, Coat_Roughness=.1)
    return g.m


def vase(piece, at, mat, s=1.0):
    prof = [(.001, 0), (.045, 0), (.062, .012), (.082, .07), (.078, .12), (.050, .165), (.028, .19), (.027, .215), (.036, .232), (.030, .233), (.022, .215), (.022, .19)]
    lathe(piece, [(r * s, z * s) for r, z in prof], at, mat)


def bowl(piece, at, mat, s=1.0):
    prof = [(.001, 0), (.05, 0), (.058, .008), (.11, .045), (.128, .078), (.122, .080), (.104, .050), (.055, .018), (.001, .016)]
    lathe(piece, [(r * s, z * s) for r, z in prof], at, mat)


def book(piece, at, w, d, h, hexcol, turn=0, lean=0):
    cover = paint('cover' + hexcol + str(rnd.random()), hexcol, .6, .03, .15, 600)
    rot = Matrix.Rotation(math.radians(turn), 4, 'Z') @ Matrix.Rotation(math.radians(lean), 4, 'Y')
    pg = paint('pages' + str(rnd.random()), '#e9e3d2', .85, .02, .4, 900)
    base = Matrix.Translation(at) @ rot
    for size, off, mat in (((w - .008, d - .008, h - .006), (.004, -.002, 0), pg),
                           ((w, d, .004), (0, 0, h / 2 - .002), cover),
                           ((w, d, .004), (0, 0, -h / 2 + .002), cover),
                           ((.005, d, h), (-w / 2 + .0025, 0, 0), cover)):
        o = box(Piece(), size, (0, 0, 0), mat, 'x', .0012)
        o.matrix_world = base @ Matrix.Translation(off)
        piece.place(o)


# --------------------------------------------------------------------- room
def plane(size, at, mat, rot=(0, 0, 0)):
    x, y = size[0] / 2, size[1] / 2
    o = mesh_from('plane', [(-x, -y, 0), (x, -y, 0), (x, y, 0), (-x, y, 0)], [(0, 1, 2, 3)], mat)
    o.location = at; o.rotation_euler = rot
    return o


def area(loc, target, sx, sy, power, col):
    l = bpy.data.lights.new('a', 'AREA'); l.shape = 'RECTANGLE'; l.size = sx; l.size_y = sy
    l.energy = power; l.color = col
    o = bpy.data.objects.new('a', l); sc.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    o.visible_camera = False
    return o


def room(wall_y=1.15, window=True):
    plane((14, 14), (0, 0, 0), floor_mat())
    wallm = paint('wall', '#dfe8e2', .9, .025, .5, 70)
    plane((14, 4), (0, wall_y, 2), wallm, (math.radians(90), 0, 0))
    skirt = paint('skirt', '#eef1ec', .45, .02, .1)
    box(Piece(), (14, .022, .085), (0, wall_y - .011, .0425), skirt, 'x', .004)
    # low morning sun through a window that is out of frame, upper left
    sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 3.2; sun.angle = math.radians(1.6); sun.color = (1, .93, .82)
    so = bpy.data.objects.new('sun', sun); sc.collection.objects.link(so)
    direction = Vector((.60, .58, -.46)).normalized()
    so.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    if window:
        # a wall with window panes, built across the path of the sun
        aim = Vector((.20, .15, .95))
        centre = aim - direction * 4.2
        side = direction.cross(Vector((0, 0, 1))).normalized(); top = side.cross(direction)
        black = paint('frame', '#202020', 1, 0, 0)
        ww, wh = 2.5, 2.1
        def slab(u0, u1, v0, v1):
            vs = [centre + side * u + top * v for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))]
            o = mesh_from('gobo', vs, [(0, 1, 2, 3)], black)
            o.visible_camera = False; o.visible_diffuse = False; o.visible_glossy = False
        slab(-5, -ww / 2, -5, 5); slab(ww / 2, 5, -5, 5)
        slab(-ww / 2, ww / 2, wh / 2, 5); slab(-ww / 2, ww / 2, -5, -wh / 2)
        slab(-.33, -.275, -wh / 2, wh / 2); slab(-ww / 2, ww / 2, .42, .475)
    wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True
    bg = wd.node_tree.nodes['Background']
    bg.inputs[0].default_value = (.80, .88, 1.0, 1); bg.inputs[1].default_value = .50
    area((-2.6, -1.2, 1.9), (0, 0, .5), 1.6, 1.6, 26, (.90, .94, 1))
    area((2.4, -2.2, 1.2), (0, 0, .5), 2.0, 1.4, 12, (1, .97, .94))
    area((0, -.2, 2.6), (0, .1, 0), 2.2, 1.6, 10, (1, 1, 1))


def camera(at, look, lens, fstop=None, focus=None, shift=(0, 0)):
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); sc.collection.objects.link(o); sc.camera = o
    c.lens = lens; c.sensor_width = 36; c.sensor_fit = 'AUTO'; c.clip_start = .01
    o.location = at
    o.rotation_euler = (Vector(look) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    c.shift_x, c.shift_y = shift
    if fstop:
        c.dof.use_dof = True; c.dof.aperture_fstop = fstop
        c.dof.focus_distance = (Vector(focus or look) - Vector(at)).length
    return o


# -------------------------------------------------------------------- shots
W_ = wood(WOOD); F_ = fabric(FABRIC)


def still_life():
    armchair(Piece((0, -.05, 0), -30), W_, F_)
    sh = Piece((-1.02, .93, 0), 0); shelf(sh, W_)
    cream = ceramic('cream', '#e8e1d0'); green = ceramic('green', '#2f5a48', .18); terra = ceramic('terra', '#c2602f', .5)
    vase(sh, (-.22, 0, .932), green, 1.15)
    bowl(sh, (.16, -.01, .932), cream, .85)
    x = -.36
    for w_, hh, col, lean in ((.038, .25, '#1f3d32', 0), (.030, .22, '#e4572e', 0), (.046, .27, '#d9cfb8', 0), (.026, .23, '#9a6b3f', 0), (.034, .24, '#27495c', -11)):
        o_at = (x + w_ / 2 + (.02 if lean else 0), 0, 1.322 + hh / 2)
        book(sh, o_at, w_, .17, hh, col, 0, lean); x += w_ + .003
    vase(sh, (.24, 0, 1.322), terra, .75)
    book(sh, (.10, 0, .556), .23, .17, .034, '#e9e2cf', 4)
    book(sh, (.11, 0, .590), .21, .16, .030, '#e4572e', -3)
    bowl(sh, (-.2, 0, .152), terra, 1.05)
    # side table: a three-legged stool from the same workshop
    st = Piece((.66, .10, 0), 10)
    lathe(st, [(.001, .455), (.168, .455), (.176, .461), (.176, .481), (.168, .488), (.001, .488)], (0, 0, 0), ceramic('stooltop', '#1f3d32', .45), name='top')
    for i in range(3):
        th = math.radians(90 + i * 120)
        sweep(st, lambda t: (math.cos(th) * (.165 - .07 * t), math.sin(th) * (.165 - .07 * t), t * .458),
              lambda t: (.013 + .009 * t, .013 + .009 * t, 1), W_, up=(0, 1, 0))
    vase(st, (-.035, .02, .488), cream, .9)
    bowl(st, (.07, -.075, .488), terra, .55)


def one(piece_name, piece):
    if piece_name == 'chair':
        armchair(piece, W_, F_)
    elif piece_name == 'table':
        table(piece, W_)
    else:
        shelf(piece, W_)


def bounds():
    pts = []
    bpy.context.view_layer.update()
    for o in sc.objects:
        if o.type == 'MESH':
            pts += [o.matrix_world @ v.co for v in o.data.vertices]
    return pts


def hull(points):
    pts = sorted(set((round(a, 1), round(b, 1)) for a, b in points))
    def half(seq):
        out = []
        for p in seq:
            while len(out) > 1 and (out[-1][0] - out[-2][0]) * (p[1] - out[-2][1]) - (out[-1][1] - out[-2][1]) * (p[0] - out[-2][0]) <= 0:
                out.pop()
            out.append(p)
        return out[:-1]
    h = half(pts) + half(pts[::-1])
    # drop vertices that change the outline by less than 3 mm
    again = True
    while again and len(h) > 4:
        again = False
        for i in range(len(h)):
            a, b, c = Vector(h[i - 1]), Vector(h[i]), Vector(h[(i + 1) % len(h)])
            if abs((c - a).cross(b - a)) / max(1e-6, (c - a).length) < .3:
                h.pop(i); again = True; break
    return h


if SHOT in ('hero', 'herotall'):
    sc.view_settings.exposure = .18
    room()
    still_life()
    if SHOT == 'hero':
        camera((1.25, -4.05, 1.55), (-.18, .2, .62), 60, 3.5, (.0, -.3, .5), shift=(-.135, -.032))
    else:
        camera((1.0, -4.3, 1.75), (-.06, .2, .70), 76, 4.0, (.0, -.3, .5))
elif SHOT == 'joint':
    room(window=False)
    armchair(Piece((0, -.05, 0), -30), W_, F_, slats=False)
    m = Matrix.Translation((0, -.05, 0)) @ Matrix.Rotation(math.radians(-30), 4, 'Z')
    camera(m @ Vector((.56, -.80, .84)), m @ Vector((.322, -.325, .575)), 100, 2.2, m @ Vector((.325, -.33, .61)))
elif SHOT == 'seam':
    room(window=False)
    armchair(Piece((0, -.05, 0), -30), W_, F_)
    m = Matrix.Translation((0, -.05, 0)) @ Matrix.Rotation(math.radians(-30), 4, 'Z')
    camera(m @ Vector((-.05, -.95, .80)), m @ Vector((-.22, -.34, .43)), 105, 3.2, m @ Vector((-.24, -.345, .455)))
elif SHOT == 'product':
    sc.view_settings.exposure = .12
    room(wall_y=1.0)
    armchair(Piece((0, -.05, 0), -30), W_, F_)
    camera((.75, -3.0, 1.45), (0, -.05, .43), 78, 5.6, (0, -.3, .5))
elif SHOT == 'above':
    room(wall_y=2.1, window=False)
    armchair(Piece((-.55, -.05, 0), -28), W_, F_)
    table(Piece((.62, .28, 0), 90), W_)
    shelf(Piece((-.5, .92, 0), 0), W_)
    cream = ceramic('cream', '#e8e1d0'); green = ceramic('green', '#2f5a48', .18)
    t = Piece((.62, .28, 0), 90)
    bowl(t, (-.3, .05, .741), cream, 1.1); vase(t, (.22, -.06, .741), green, 1.0)
    book(t, (.45, .09, .757), .22, .16, .030, '#e4572e', 20)
    tg = Vector((-.09, .22, .28))
    camera(tg + (Vector((.02, -2.05, 3.75)) - tg) * 2.5, tg, 137)
elif SHOT == 'floor':
    plane((14, 14), (0, 0, 0), floor_mat(chalk=False))
    wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True
    wd.node_tree.nodes['Background'].inputs[0].default_value = (.9, .94, 1, 1)
    area((-2, 1, 1.5), (0, 0, 0), 1.5, 1.5, 40, (1, .96, .9))
    c = camera((0, 0, 5), (0, 0, 0), 50); c.data.type = 'ORTHO'; c.data.ortho_scale = 2.4
elif SHOT == 'dims':
    import json
    out = {}
    for name in ('chair', 'table', 'shelf'):
        for o in list(sc.objects):
            bpy.data.objects.remove(o)
        one(name, Piece())
        p = [v * 100 for v in bounds()]
        lo = [min(v[i] for v in p) for i in range(3)]; hi = [max(v[i] for v in p) for i in range(3)]
        q = [(v.x - lo[0], v.y - lo[1], v.z - lo[2]) for v in p]
        out[name] = {'size': [round(hi[i] - lo[i], 1) for i in range(3)],
                     'front': hull((a, c) for a, b, c in q), 'side': hull((b, c) for a, b, c in q),
                     'top': hull((a, b) for a, b, c in q)}
    print('DIMS', json.dumps(out, separators=(',', ':')))
    sys.exit()
elif SHOT.startswith('ortho-'):
    _, name, view = SHOT.split('-')
    sc.render.film_transparent = True
    sc.view_settings.exposure = .1
    one(name, Piece())
    p = bounds()
    lo = Vector([min(v[i] for v in p) for i in range(3)]); hi = Vector([max(v[i] for v in p) for i in range(3)])
    mid = (lo + hi) / 2; size = hi - lo
    across, up_ = {'front': (size.x, size.z), 'side': (size.y, size.z), 'top': (size.x, size.y)}[view]
    scale = H / up_ if up_ > across else W / across
    sc.render.resolution_x = max(8, round(across * scale)); sc.render.resolution_y = max(8, round(up_ * scale))
    away = {'front': Vector((0, -6, 0)), 'side': Vector((6, 0, 0)), 'top': Vector((0, 0, 6))}[view]
    c = camera(mid + away, mid, 50); c.data.type = 'ORTHO'; c.data.ortho_scale = max(across, up_)
    wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True
    bg = wd.node_tree.nodes['Background']; bg.inputs[0].default_value = (.85, .9, 1, 1); bg.inputs[1].default_value = .7
    sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 2.2; sun.angle = math.radians(20); sun.color = (1, .94, .86)
    so = bpy.data.objects.new('sun', sun); sc.collection.objects.link(so)
    so.rotation_euler = (-(away.normalized()) + Vector((.5, .25, -.5))).normalized().to_track_quat('-Z', 'Y').to_euler()

sc.render.image_settings.file_format = 'PNG'
sc.render.filepath = os.path.abspath(OUT)
bpy.ops.render.render(write_still=True)
