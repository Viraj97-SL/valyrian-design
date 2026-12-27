"""A photography studio in code, for Blender as a Python module (bpy) on a CPU.

    import studio as st
    st.setup((1600, 1200), quality='final')
    jar = st.lathe([(0, 0), (.04, 0), (.04, .07), (0, .07)], st.glazed_ceramic('#d8cdbb'))
    st.backdrop('sweep', '#c9c0b4')
    st.light('softbox', [jar])
    st.camera('product', [jar])
    st.render('jar.webp')            # also writes jar-phone.webp, framed again for a phone

Units are metres, Z is up, and the camera looks roughly along +Y. Build products at
their real size: depth of field, material grain and light falloff all depend on it.
"""
import math
import os
import random
import tempfile

import bpy  # first: it provides bmesh and mathutils
import bmesh
import numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector, noise  # Vector is re-exported for scene scripts
from mathutils.bvhtree import BVHTree

FONT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'fonts', 'besley.woff2')  # SIL OFL
QUALITY = {'draft': (48, .05, .5), 'final': (128, .03, 1.0)}  # samples, noise threshold, size factor
_state = {}


# ---------------------------------------------------------------- scene

def _use_gpu():
    """Turn on the first kind of GPU that Cycles can find. Returns its name, or None."""
    try:
        prefs = bpy.context.preferences.addons['cycles'].preferences
    except KeyError:
        return None
    for kind in ('OPTIX', 'CUDA', 'HIP', 'METAL', 'ONEAPI'):
        try:
            prefs.compute_device_type = kind
        except TypeError:
            continue
        prefs.get_devices()
        found = [d for d in prefs.devices if d.type == kind]
        if found:
            for d in prefs.devices:
                d.use = d.type == kind
            return kind
    return None


def setup(size=(1600, 1200), samples=None, quality='draft', device=None):
    """Empty the file and prepare Cycles. `draft` renders at half size for quick looks.

    device is 'cpu' or 'gpu'; left out, the STUDIO_DEVICE environment variable decides,
    and then the CPU. Asking for a GPU that is not there falls back to the CPU and says so.
    """
    spp, threshold, factor = QUALITY[quality]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    c = sc.cycles
    c.device = 'CPU'
    if (device or os.environ.get('STUDIO_DEVICE', 'cpu')).lower() == 'gpu':
        kind = _use_gpu()
        if kind:
            c.device = 'GPU'
        print(f'studio: rendering on {kind or "the CPU (no GPU found)"}')
    c.samples = samples or spp
    c.use_adaptive_sampling = True
    c.adaptive_threshold = threshold
    c.use_denoising = True
    c.denoiser = 'OPENIMAGEDENOISE'
    c.max_bounces = 16
    c.diffuse_bounces = 4
    c.glossy_bounces = 8
    c.transmission_bounces = 16
    c.transparent_max_bounces = 16
    c.caustics_reflective = False
    c.caustics_refractive = False
    c.sample_clamp_indirect = 6
    c.blur_glossy = .5
    sc.render.resolution_x, sc.render.resolution_y = (int(v * factor) for v in size)
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Medium High Contrast'
    sc.view_settings.exposure = .8  # AgX sits low; this puts white paper near white
    _state.clear()
    _state.update(size=size, factor=factor)
    random.seed(7)
    return sc


def colour(value):
    """'#rrggbb' (as seen on screen) or a linear (r, g, b) tuple, returned as linear RGB."""
    if not isinstance(value, str):
        return tuple(value)
    srgb = [int(value.lstrip('#')[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in srgb)


def _shade(value, factor):
    return tuple(min(1.0, v * factor) for v in colour(value))


def _link_object(name, data, material=None):
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    if material is not None:
        data.materials.append(material)
    return obj


# ---------------------------------------------------------------- shapes

def mesh(name, verts, faces, material=None, uvs=None, smooth=38):
    """Make an object from lists. `uvs` holds one (u, v) per face corner, in metres."""
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    if uvs:
        layer = me.uv_layers.new(name='UVMap')
        layer.data.foreach_set('uv', [c for face in uvs for uv in face for c in uv])
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    me.set_sharp_from_angle(angle=math.radians(smooth))
    return _link_object(name, me, material)


def rounded(profile, radius=.0015, steps=5):
    """Round every corner of a 2D polyline. Sharp edges are the first sign of a computer."""
    pts = [Vector((p[0], p[1])) for p in profile]
    out = [pts[0]]
    for a, b, c in zip(pts, pts[1:], pts[2:]):
        u, v = a - b, c - b
        cut = min(radius, u.length * .48, v.length * .48)
        if cut <= 0 or u.angle(v, math.pi) > math.radians(176):
            out.append(b)
            continue
        p, q = b + u.normalized() * cut, b + v.normalized() * cut
        for i in range(steps + 1):
            t = i / steps
            out.append(p * (1 - t) ** 2 + b * 2 * (1 - t) * t + q * t ** 2)
    out.append(pts[-1])
    clean = [out[0]]
    for p in out[1:]:
        if (p - clean[-1]).length > 1e-6:
            clean.append(p)
    return [(p.x, p.y) for p in clean]


def spline(points, steps=10):
    """A smooth curve through (radius, height) points, for bodies that should show no corners."""
    pts = [Vector((p[0], p[1])) for p in points]
    ends = [pts[0] * 2 - pts[1]] + pts + [pts[-1] * 2 - pts[-2]]
    out = []
    for p0, p1, p2, p3 in zip(ends, ends[1:], ends[2:], ends[3:]):
        for i in range(steps):
            t = i / steps
            q = .5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t
                      + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t)
            out.append((max(0.0, q.x), q.y))
    return out + [(pts[-1].x, pts[-1].y)]


def lathe(profile, material=None, at=(0, 0, 0), bevel=.0015, segments=192, name='lathe'):
    """Turn a (radius, height) profile round the Z axis: bottles, jars, cups, lids, candles.

    Start and end on the axis (radius 0) for a closed solid. For glass or ceramic with a
    wall, go up the outside, over the lip and down the inside.
    """
    prof = rounded(profile, bevel) if bevel else list(profile)
    fine = [prof[0]]
    for a, b in zip(prof, prof[1:]):  # long walls need rings of their own, or wobble() cannot bend them
        n = max(1, math.ceil(math.dist(a, b) / .004))
        fine += [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(1, n + 1)]
    prof = fine
    length = [0.0]
    for a, b in zip(prof, prof[1:]):
        length.append(length[-1] + math.dist(a, b))
    reach = max(r for r, _ in prof)
    verts, index = [], []
    for r, z in prof:
        if r < 1e-6:
            index.append([len(verts)] * segments)
            verts.append((0, 0, z))
        else:
            index.append([len(verts) + j for j in range(segments)])
            verts += [(r * math.cos(2 * math.pi * j / segments), r * math.sin(2 * math.pi * j / segments), z)
                      for j in range(segments)]
    faces, uvs = [], []
    step = 2 * math.pi * reach / segments
    for i in range(len(prof) - 1):
        for j in range(segments):
            k = (j + 1) % segments
            corners = [(index[i][j], (j * step, length[i])), (index[i][k], ((j + 1) * step, length[i])),
                       (index[i + 1][k], ((j + 1) * step, length[i + 1])), (index[i + 1][j], (j * step, length[i + 1]))]
            seen, face = set(), []
            for v, uv in corners:
                if v not in seen:
                    seen.add(v)
                    face.append((v, uv))
            if len(face) > 2:
                faces.append([v for v, _ in face])
                uvs.append([uv for _, uv in face])
    obj = mesh(name, verts, faces, material, uvs)
    obj.location = at
    return obj


def box(size, material=None, at=(0, 0, 0), bevel=.002, segments=5, name='box'):
    """A rounded block sitting on `at`: cartons, books, soap, plinths, tiles."""
    x, y, z = (s / 2 for s in size)
    verts = [(sx * x, sy * y, z + sz * z) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
    faces = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    w, d, h = size
    spans = {0: (d, h), 1: (w, h), 2: (w, d)}
    uvs = []
    for f in faces:
        fixed = next(a for a in range(3) if len({verts[i][a] for i in f}) == 1)
        a, b = [i for i in range(3) if i != fixed]
        sa, sb = spans[fixed]
        uvs.append([((verts[i][a] > min(verts[j][a] for j in f)) * sa,
                     (verts[i][b] > min(verts[j][b] for j in f)) * sb) for i in f])
    obj = mesh(name, verts, faces, material, uvs)
    obj.location = at
    if bevel:
        add_bevel(obj, bevel, segments)
    return obj


def add_bevel(obj, width=.0015, segments=4):
    """Bevel modifier for any hard-edged mesh, so that edges catch the light."""
    mod = obj.modifiers.new('bevel', 'BEVEL')
    mod.width, mod.segments, mod.limit_method = width, segments, 'ANGLE'
    mod.angle_limit = math.radians(35)
    mod.harden_normals = False
    return obj


def tube(points, radius, material=None, name='tube', taper=None):
    """A smooth rod through `points`: handles, wire, cord, pens, stems."""
    curve = bpy.data.curves.new(name, 'CURVE')
    curve.dimensions, curve.bevel_depth, curve.bevel_resolution = '3D', radius, 8
    curve.use_fill_caps = True
    spline = curve.splines.new('BEZIER')
    spline.bezier_points.add(len(points) - 1)
    for i, (bp, co) in enumerate(zip(spline.bezier_points, points)):
        bp.co = co
        bp.handle_left_type = bp.handle_right_type = 'AUTO'
        if taper:
            bp.radius = taper[i]
    # Curve objects report unreliable bounds, so turn the rod into a real mesh at once.
    temp = _link_object(name, curve, material)
    me = bpy.data.meshes.new_from_object(temp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(temp)
    bpy.data.curves.remove(curve)
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    me.set_sharp_from_angle(angle=math.radians(50))
    obj = _link_object(name, me)
    obj['studio'] = 'tube'
    return obj


def sheet(width, depth, material=None, at=(0, 0, 0), height=None, thickness=.0004, cuts=160, name='sheet'):
    """A thin surface with optional folds: paper, linen, leather. `height(u, v)` is in metres,
    with u and v running from 0 to 1."""
    nx = cuts
    ny = max(2, int(cuts * depth / width))
    verts, uvs, faces = [], [], []
    for j in range(ny + 1):
        for i in range(nx + 1):
            u, v = i / nx, j / ny
            verts.append(((u - .5) * width, (v - .5) * depth, height(u, v) if height else 0))
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i
            f = [a, a + 1, a + nx + 2, a + nx + 1]
            faces.append(f)
            uvs.append([(verts[k][0], verts[k][1]) for k in f])
    obj = mesh(name, verts, faces, material, uvs, smooth=60)
    if sum(p.normal.z for p in obj.data.polygons) < 0:
        obj.data.flip_normals()  # thickness must grow upwards, or the floor shows through
    obj.location = at
    obj['studio'] = 'sheet'
    if thickness:
        mod = obj.modifiers.new('solid', 'SOLIDIFY')
        mod.thickness, mod.offset = thickness, 1
    return obj


def wobble(obj, amount=.0004, scale=40.0, seed=0):
    """Imperfection: push each vertex along its normal by smooth noise. Real things are never true."""
    me = obj.data
    normals = [v.normal.copy() for v in me.vertices]
    offset = Vector((seed * 3.1, seed * 7.7, seed * 1.3))
    for v, n in zip(me.vertices, normals):
        v.co += n * noise.noise(v.co * scale + offset) * amount
    me.update()
    return obj


def scatter(centre, spread, count=60, size=(.0004, .0016), material=None, seed=3, flat=.5):
    """Imperfection: crumbs, grit or dust lying on the surface at height centre[2]."""
    rng = random.Random(seed)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1)
    for v in bm.verts:
        v.co *= rng.uniform(.55, 1.35)
    me = bpy.data.meshes.new('grit')
    bm.to_mesh(me)
    bm.free()
    if material:
        me.materials.append(material)
    out = []
    for _ in range(count):
        s = rng.uniform(*size) * rng.random() ** .5
        obj = bpy.data.objects.new('grit', me)
        bpy.context.scene.collection.objects.link(obj)
        obj.location = (centre[0] + rng.gauss(0, spread), centre[1] + rng.gauss(0, spread), centre[2] + s * flat * .6)
        obj.scale = (s, s * rng.uniform(.5, 1.2), s * flat)
        obj.rotation_euler.z = rng.uniform(0, 6.3)
        obj['studio'] = 'grit'
        out.append(obj)
    return out


def text(string, size, material=None, at=(0, 0, 0), font=None, wrap=0.0, flat=False, depth=.00002,
         spacing=1.0, name='text'):
    """Lettering as real geometry: labels, engraving, stationery. `size` is the letter size in metres.

    It stands upright facing the camera, or lies on a table with flat=True. wrap=radius bends
    it round a bottle of that radius (`at` is then the axis of the bottle). `font` is a
    .ttf, .otf or .woff2 file; left out, it is the serif that comes with this skill.
    """
    curve = bpy.data.curves.new(name, 'FONT')
    curve.body, curve.size, curve.extrude = string, size, depth
    curve.align_x, curve.align_y = 'CENTER', 'CENTER'
    curve.space_character = spacing
    curve.font = bpy.data.fonts.load(os.path.abspath(font or FONT), check_existing=True)
    temp = _link_object(name, curve)
    me = bpy.data.meshes.new_from_object(temp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(temp)
    bpy.data.curves.remove(curve)
    if wrap:
        bm = bmesh.new()
        bm.from_mesh(me)
        xs = [v.co.x for v in bm.verts]
        for i in range(int(min(xs) / .002) - 1, int(max(xs) / .002) + 1):
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(i * .002, 0, 0),
                                   plane_no=(1, 0, 0))
        for v in bm.verts:
            x, y, z = v.co
            r = wrap + z
            v.co = (r * math.sin(x / wrap), -r * math.cos(x / wrap), y)
        bm.to_mesh(me)
        bm.free()
    if material:
        me.materials.append(material)
    obj = _link_object(name, me)
    obj['studio'] = 'text'
    obj.location = at
    if not wrap and not flat:
        obj.rotation_euler.x = math.pi / 2
    return obj


# ---------------------------------------------------------------- loose goods

def dried(tint='#3a2414', other='#1b120b'):
    """For heap(): matt dried leaf or husk, each piece a little different from its neighbour."""
    g = Nodes('dried')
    info = g.node('ObjectInfo').outputs['Random']
    g.set(Base_Color=g.ramp(info, [(0, tint), (1, other)]), Roughness=.55, Specular_IOR_Level=.35)
    g.bump(g.noise(g.coords((1, 6, 6)), 500, 3), .00025, .8)
    return g.mat


def _leaf(rng, material, size):
    """One twisted, tapered, rolled strip, as a mesh to be shared by many objects."""
    length, width = rng.uniform(*size), rng.uniform(.0009, .0019)
    twist, bend, curl, phase = rng.uniform(1.5, 6), rng.uniform(-.28, .28), rng.uniform(-.14, .14), rng.uniform(0, 6.3)
    n, m = 16, 8
    verts, faces = [], []
    for a in range(n + 1):
        t = a / n
        w = width * math.sin(math.pi * (t * .94 + .03)) ** .6 * (1 + .3 * math.sin(t * 17 + phase))
        cy = bend * length * (t - .5) ** 2 * 4 + .0006 * math.sin(t * 9 + phase)
        cz = curl * length * math.sin(t * math.pi * 1.7) + .0004 * math.sin(t * 13 + 2 * phase)
        for b in range(m):
            angle = twist * t + b / (m - 1) * math.pi * 1.7
            r = w * (.75 + .35 * rng.random())
            verts.append(((t - .5) * length, cy + math.cos(angle) * r, cz + math.sin(angle) * r * .8))
    for a in range(n):
        for b in range(m - 1):
            k = a * m + b
            faces.append((k, k + 1, k + m + 1, k + m))
    obj = mesh('leaf', verts, faces, material, smooth=55)
    me = obj.data
    bpy.data.objects.remove(obj)
    return me


def heap(centre, radius, height, material=None, count=300, size=(.007, .016), tilt=.3, seed=5):
    """Loose dry goods: tea, herbs, petals, shavings. A mound of `count` rolled leaves.

    centre[2] is what the heap lies on; height=0 scatters them flat. `material` may be a list:
    the first is common, the last rare (golden tips among dark leaf). Returns the leaves, so
    they can go into the camera's subject. For crumbs and dust use scatter().
    """
    rng = random.Random(seed)
    mats = list(material) if isinstance(material, (list, tuple)) else [material or dried()]
    shares = [1] if len(mats) == 1 else [.95 * .7 ** i for i in range(len(mats) - 1)] + [.05]
    meshes = [[_leaf(rng, m, size) for _ in range(8)] for m in mats]
    out = []
    for _ in range(count):
        a, d = rng.uniform(0, 6.3), radius * rng.random() ** .6
        top = height * max(0.0, 1 - (d / radius) ** 1.6)
        obj = bpy.data.objects.new('leaf', rng.choice(rng.choices(meshes, shares)[0]))
        bpy.context.scene.collection.objects.link(obj)
        obj.location = (centre[0] + d * math.cos(a), centre[1] + d * math.sin(a),
                        centre[2] + .0014 + top * rng.random() ** .45)
        obj.rotation_euler = (rng.uniform(-3.1, 3.1), rng.gauss(0, tilt if height else .06), rng.uniform(0, 6.3))
        obj.scale = (rng.uniform(.75, 1.15),) * 3
        obj['studio'] = 'grit'
        out.append(obj)
    return out


def scoop(material, at=(0, 0, 0), turn=0.0, length=.12):
    """A measuring spoon lying on `at`, the handle pointing along +X before `turn` (degrees).

    Returns [bowl, handle]. Fill it with heap((at[0], at[1], at[2] + .003), .016, .008, ...).
    """
    k = length / .12
    a, b, depth, wall = .024 * k, .019 * k, .010 * k, .0022 * k
    n, m = 14, 64
    rings = [(math.sin(i / n * math.pi / 2), depth * (1 - math.cos(i / n * math.pi / 2))) for i in range(n + 1)]
    rings += [(.985, depth + .0008 * k), (.93, depth + .0008 * k)]
    rings += [(math.sin(i / n * math.pi / 2) * .9, wall + (depth - wall) * (1 - math.cos(i / n * math.pi / 2)))
              for i in range(n, -1, -1)]
    verts = [(a * max(r, .001) * math.cos(2 * math.pi * j / m), b * max(r, .001) * math.sin(2 * math.pi * j / m), z)
             for r, z in rings for j in range(m)]
    faces = [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j)
             for i in range(len(rings) - 1) for j in range(m)]
    bowl = mesh('scoop', verts, faces, material, smooth=50)
    handle = tube([(a * .93, 0, .0085 * k), (.040 * k, 0, .0088 * k), (.068 * k, 0, .0062 * k), (.096 * k, 0, .0052 * k)],
                  .0042 * k, material, taper=[1.0, .8, 1.0, 1.25], name='scoop-handle')
    for obj in (bowl, handle):
        obj.location = at
        obj.rotation_euler.z = math.radians(turn)
    return [bowl, handle]


# ---------------------------------------------------------------- node building

class Nodes:
    """Short-hand for a material: a Principled shader plus the helpers that feed it."""

    def __init__(self, name):
        self.mat = bpy.data.materials.new(name)
        self.mat.use_nodes = True
        self.tree = self.mat.node_tree
        self.tree.nodes.clear()
        self.out = self.node('OutputMaterial')
        self.bsdf = self.node('BsdfPrincipled')
        self.link(self.bsdf.outputs[0], self.out.inputs['Surface'])

    def node(self, kind, **props):
        n = self.tree.nodes.new('ShaderNode' + kind)
        for key, value in props.items():
            setattr(n, key, value)
        return n

    def link(self, a, b):
        self.tree.links.new(a, b)

    def put(self, socket, value):
        if hasattr(value, 'is_linked'):
            self.link(value, socket)
        else:
            socket.default_value = value

    def set(self, **inputs):
        """set(Base_Color=..., Roughness=...): underscores stand for spaces."""
        for key, value in inputs.items():
            socket = self.bsdf.inputs[key.replace('_', ' ')]
            if socket.type == 'RGBA' and not hasattr(value, 'is_linked'):
                value = (*colour(value), 1)
            self.put(socket, value)

    def math(self, op, a, b=0.0, c=0.0, clamp=False):
        n = self.node('Math', operation=op, use_clamp=clamp)
        for socket, value in zip(n.inputs, (a, b, c)):
            self.put(socket, value)
        return n.outputs[0]

    def coords(self, scale=(1, 1, 1), kind='Object', rotate=(0, 0, 0)):
        tc, mp = self.node('TexCoord'), self.node('Mapping')
        self.link(tc.outputs[kind], mp.inputs['Vector'])
        mp.inputs['Scale'].default_value = scale
        mp.inputs['Rotation'].default_value = rotate
        return mp.outputs[0]

    def noise(self, vector, scale, detail=3.0, rough=.55, distortion=0.0):
        n = self.node('TexNoise')
        self.link(vector, n.inputs['Vector'])
        for key, value in (('Scale', scale), ('Detail', detail), ('Roughness', rough), ('Distortion', distortion)):
            n.inputs[key].default_value = value
        return n.outputs['Fac']

    def voronoi(self, vector, scale, feature='F1'):
        n = self.node('TexVoronoi', feature=feature)
        self.link(vector, n.inputs['Vector'])
        n.inputs['Scale'].default_value = scale
        return n.outputs['Distance']

    def remap(self, value, low, high, to_low=0.0, to_high=1.0):
        """Linear map from low..high to to_low..to_high, clamped."""
        t = self.math('DIVIDE', self.math('SUBTRACT', value, low), high - low, clamp=True)
        return self.math('MULTIPLY_ADD', t, to_high - to_low, to_low)

    def ramp(self, value, stops):
        n = self.node('ValToRGB')
        self.link(value, n.inputs['Fac'])
        elements = n.color_ramp.elements
        while len(elements) < len(stops):
            elements.new(.5)
        for element, (position, col) in zip(elements, stops):
            element.position = position
            element.color = (*colour(col), 1)
        return n.outputs['Color']

    def mix(self, factor, a, b):
        n = self.node('Mix', data_type='RGBA')
        self.put(n.inputs[0], factor)
        for socket, value in ((n.inputs[6], a), (n.inputs[7], b)):
            self.put(socket, value if hasattr(value, 'is_linked') else (*colour(value), 1))
        return n.outputs[2]

    def bump(self, height, distance, strength=1.0, below=None):
        """Chain calls with `below` to stack a fine grain on a coarse one."""
        n = self.node('Bump')
        self.link(height, n.inputs['Height'])
        n.inputs['Distance'].default_value = distance
        n.inputs['Strength'].default_value = strength
        if below is not None:
            self.link(below, n.inputs['Normal'])
        self.link(n.outputs[0], self.bsdf.inputs['Normal'])
        return n.outputs[0]

    def smudges(self, base, amount=.12):
        """Roughness with faint patches, wipe marks and fingerprints. The cure for 'too clean'."""
        patches = self.remap(self.noise(self.coords(), 22, 5, .65), .45, .7, 0, amount)
        prints = self.remap(self.noise(self.coords((1, 1, 3)), 140, 2, .5, 1.6), .5, .68, 0, amount * .6)
        return self.math('ADD', base, self.math('ADD', patches, prints))


# ---------------------------------------------------------------- materials (18)

def brushed_metal(tint='#dedbd5', rough=.3, axis='ring'):
    """Satin steel or aluminium. axis='ring' brushes round a lathed part, 'x' brushes along X."""
    g = Nodes('brushed_metal')
    scale = (1, 1, 140) if axis == 'ring' else (1, 140, 140)
    fine = g.noise(g.coords(scale), 55, 3, .6)
    scratch = g.remap(g.noise(g.coords(scale), 110, 2), .66, .72)
    broad = g.noise(g.coords(), 30, 4, .6)
    g.set(Base_Color=g.ramp(fine, [(.35, _shade(tint, .88)), (.65, _shade(tint, 1.06))]), Metallic=1.0,
          Roughness=g.smudges(g.math('ADD', g.remap(fine, .35, .65, rough - .05, rough + .05),
                                     g.math('MULTIPLY', g.math('SUBTRACT', broad, .5), .16)), .08),
          Anisotropic=.85)
    if axis == 'ring':
        tangent = g.node('Tangent', direction_type='RADIAL', axis='Z')
        g.link(tangent.outputs[0], g.bsdf.inputs['Tangent'])
    g.bump(g.math('ADD', fine, g.math('MULTIPLY', scratch, .5)), .000018, .8)
    return g.mat


def polished_metal(tint='#f0d9a8', rough=.07):
    """Mirror metal: brass by default. Use '#e9e8e6' for chrome, '#e8b49a' for copper."""
    g = Nodes('polished_metal')
    g.set(Base_Color=tint, Metallic=1.0, Roughness=g.smudges(rough, .11))
    wave = g.noise(g.coords(), 34, 2)
    g.bump(g.noise(g.coords((1, 25, 1)), 300, 1), .000004, 1, below=g.bump(wave, .00025, .5))
    return g.mat


def aged_metal(tint='#b98a52', tarnish='#2e2418', verdigris=0.0):
    """Old brass or bronze: dark in patches and hollows, bright where hands go."""
    g = Nodes('aged_metal')
    broad = g.noise(g.coords(), 28, 8, .68, .4)
    geo = g.node('NewGeometry')
    worn = g.remap(geo.outputs['Pointiness'], .50, .60)
    hollow = g.remap(geo.outputs['Pointiness'], .50, .44)
    age = g.math('SUBTRACT', g.math('ADD', g.remap(broad, .46, .68, 0, .85), hollow), worn, clamp=True)
    col = g.mix(age, g.ramp(g.noise(g.coords(), 160, 4), [(.35, _shade(tint, .6)), (.7, tint)]), tarnish)
    if verdigris:
        green = g.math('MULTIPLY', g.remap(g.noise(g.coords(), 55, 9, .75), .56, .66), verdigris, clamp=True)
        col = g.mix(green, col, '#5f8b78')
        g.set(Metallic=g.math('SUBTRACT', 1.0, green, clamp=True))
    else:
        g.set(Metallic=1.0)
    g.set(Base_Color=col, Roughness=g.remap(age, 0, 1, .2, .62))
    pits = g.remap(g.voronoi(g.coords(), 700), 0, .35)
    g.bump(pits, .00012, .5, below=g.bump(broad, .0006, .5))
    return g.mat


def _glass_shadows(g, tint):
    """Let light pass through glass into its own shadow. Without this, shadows are solid black."""
    path, mix, clear = g.node('LightPath'), g.node('MixShader'), g.node('BsdfTransparent')
    clear.inputs['Color'].default_value = (*_shade(tint, .9), 1)
    g.link(path.outputs['Is Shadow Ray'], mix.inputs[0])
    g.link(g.bsdf.outputs[0], mix.inputs[1])
    g.link(clear.outputs[0], mix.inputs[2])
    g.link(mix.outputs[0], g.out.inputs['Surface'])


def clear_glass(tint='#f4faf8', density=0.0, ior=1.5):
    """Bottle and tumbler glass. Give it a wall (see lathe). density > 0 colours by thickness."""
    g = Nodes('clear_glass')
    g.set(Base_Color='#ffffff' if density else tint, Roughness=g.smudges(0.004, .06), IOR=ior, Transmission_Weight=1.0)
    g.bump(g.noise(g.coords((1, 1, .4)), 45, 2), .00012, .6)
    _glass_shadows(g, tint)
    if density:
        _absorb(g, tint, density)
    return g.mat


def frosted_glass(tint='#f1f5f3', rough=.38):
    """Acid-etched or sand-blasted glass."""
    g = Nodes('frosted_glass')
    g.set(Base_Color=tint, IOR=1.5, Transmission_Weight=1.0,
          Roughness=g.remap(g.noise(g.coords(), 60, 3), .3, .7, rough - .05, rough + .05))
    g.bump(g.noise(g.coords(), 2400, 2), .00006, .7)
    _glass_shadows(g, tint)
    return g.mat


def _absorb(g, tint, density):
    volume = g.node('VolumeAbsorption')
    volume.inputs['Color'].default_value = (*colour(tint), 1)
    volume.inputs['Density'].default_value = density
    g.link(volume.outputs[0], g.out.inputs['Volume'])


AMBER = (1.0, .79, .0)  # linear RGB: passes red, much of the green, almost no blue


def liquid(tint=AMBER, density=45.0, ior=1.36):
    """Oil, serum, whisky, juice. Colour deepens with thickness.

    Model it as its own solid, a hair (0.1 mm) wider than the inside of the glass.
    """
    g = Nodes('liquid')
    g.set(Base_Color='#ffffff', Roughness=0.0, IOR=ior, Transmission_Weight=1.0)
    _glass_shadows(g, tint)
    _absorb(g, tint, density)
    return g.mat


def glazed_ceramic(tint='#e9e2d4', speckle=.6):
    """Stoneware under a gloss glaze, with iron speckle and a slightly uneven surface."""
    g = Nodes('glazed_ceramic')
    pooled = g.ramp(g.noise(g.coords(), 17, 4, .6), [(.3, _shade(tint, .84)), (.7, _shade(tint, 1.07))])
    spots = g.math('MULTIPLY', g.remap(g.noise(g.coords(), 620, 2), .64, .7), speckle)
    g.set(Base_Color=g.mix(spots, pooled, _shade(tint, .12)), Roughness=g.smudges(.11, .14),
          Coat_Weight=.5, Coat_Roughness=.05)
    g.bump(g.noise(g.coords(), 260, 2), .00008, .5, below=g.bump(g.noise(g.coords(), 38, 2), .0008, .5))
    return g.mat


def raw_ceramic(tint='#b9a089'):
    """Unglazed stoneware or terracotta: matt, sandy, with grog specks."""
    g = Nodes('raw_ceramic')
    clay = g.ramp(g.noise(g.coords(), 30, 6, .65), [(.3, _shade(tint, .8)), (.7, _shade(tint, 1.12))])
    dark = g.remap(g.noise(g.coords(), 520, 2), .62, .68)
    light = g.remap(g.noise(g.coords((1, 1, 1.1)), 390, 2), .65, .7)
    g.set(Base_Color=g.mix(light, g.mix(dark, clay, _shade(tint, .28)), _shade(tint, 1.7)), Roughness=.82)
    grain = g.bump(g.noise(g.coords(), 700, 3), .00035, .8)
    g.bump(g.noise(g.coords((1, 1, 7)), 42, 2), .0007, .6, below=grain)  # throwing rings
    return g.mat


def marble(base='#e8e4dd', vein='#77736d', scale=1.0, polish=.12):
    """Veined stone. Try base='#1d1c1b', vein='#cfc6b4' for a black marble."""
    g = Nodes('marble')
    v = g.coords((scale, scale, scale), rotate=(.5, .3, .6))
    warp = g.noise(v, 7, 7, .66, 1.5)
    main = g.math('POWER', g.math('SUBTRACT', 1.0, g.math('ABSOLUTE', g.math('SUBTRACT', warp, .5)), clamp=True), 38)
    fine = g.math('POWER', g.math('SUBTRACT', 1.0, g.math('ABSOLUTE', g.math('SUBTRACT', g.noise(v, 19, 8, .7, 1.2), .5)),
                                  clamp=True), 70)
    patchy = g.remap(g.noise(v, 5, 3), .4, .65)
    veins = g.math('ADD', g.math('MULTIPLY', main, g.math('ADD', patchy, .15)),
                   g.math('MULTIPLY', fine, .45), clamp=True)
    cloud = g.ramp(g.noise(v, 11, 6, .7), [(.3, _shade(base, .82)), (.65, base)])
    g.set(Base_Color=g.mix(veins, cloud, vein), Roughness=g.smudges(polish, .14), Subsurface_Weight=.15,
          Subsurface_Scale=.004)
    g.bump(g.noise(v, 320, 3), .00002, 1)
    return g.mat


def concrete(tint='#8a867f'):
    """Cast concrete: cloudy and stained, with air holes of two sizes."""
    g = Nodes('concrete')
    v = g.coords()
    cloud = g.ramp(g.noise(v, 19, 10, .7, .8), [(.34, _shade(tint, .55)), (.48, _shade(tint, .95)), (.66, _shade(tint, 1.3))])
    holes = g.math('MULTIPLY', g.remap(g.voronoi(v, 130), .09, .17, 1, 0), g.remap(g.noise(v, 38, 2), .52, .62))
    small = g.math('MULTIPLY', g.remap(g.voronoi(v, 600), .14, .28, 1, 0), g.remap(g.noise(v, 75, 2), .5, .62))
    pits = g.math('ADD', holes, small, clamp=True)
    sand = g.remap(g.noise(v, 800, 2), .6, .7)
    col = g.mix(g.math('MULTIPLY', sand, .35), cloud, _shade(tint, .45))
    g.set(Base_Color=g.mix(pits, col, _shade(tint, .22)), Roughness=g.remap(g.noise(v, 25, 4), .35, .65, .45, .8))
    g.bump(g.math('SUBTRACT', g.math('MULTIPLY', g.noise(v, 240, 4), .22), pits), .0022, .9)
    return g.mat


def plaster(tint='#d9cfc0', relief=1.0):
    """Hand-trowelled lime plaster: soft overlapping sweeps and sand, one quiet colour, no veins."""
    g = Nodes('plaster')
    v = g.coords()
    soft = g.ramp(g.noise(v, 13, 3, .5), [(.35, _shade(tint, .94)), (.65, _shade(tint, 1.04))])
    g.set(Base_Color=soft, Roughness=.92, Specular_IOR_Level=.2)
    normal = None
    for angle, scale, depth in ((.5, 34, .0026), (-.9, 55, .0012)):  # two passes of the trowel
        laid = g.coords((1, 2.8, 2.8), rotate=(angle, angle * .6, angle))
        normal = g.bump(g.noise(laid, scale, 1, .4), depth * relief, .8, below=normal)
    pins = g.math('MULTIPLY', g.remap(g.voronoi(v, 260), .08, .17, 1, 0), g.remap(g.noise(v, 70, 2), .58, .68))
    sand = g.math('SUBTRACT', g.noise(v, 520, 3, .65), pins)
    g.bump(sand, .0005 * relief, .9, below=normal)
    return g.mat


TIMBERS = {  # body, late wood and pore colour; `pores` is how open the grain is
    'oak': ('#b08654', '#8a6138', '#5f3f24', 1.0),
    'ash': ('#cdb08a', '#ac8c66', '#8a6e50', .7),
    'walnut': ('#6a4631', '#452b1e', '#2a1910', .55),
}


def timber(species='oak', finish=.42, ring=190.0, colours=None):
    """Sawn and oiled wood: 'oak', pale 'ash' or 'walnut'. Grain runs along the object's X axis.

    The tree's centre lies below the piece, so the top is flat-sawn (arched figure), the long
    sides are nearly straight-grained and the X ends show darker end grain. Each object drifts
    a little in colour and figure, as separate boards do. `ring` is rings per metre;
    `colours` overrides the species with (body, late wood, pore).
    """
    body, late, pore, open_grain = TIMBERS[species]
    if colours:
        body, late, pore = colours
    g = Nodes('timber')
    info = g.node('ObjectInfo').outputs['Random']
    tc = g.node('TexCoord')
    sep, normal = g.node('SeparateXYZ'), g.node('SeparateXYZ')
    g.link(tc.outputs['Object'], sep.inputs[0])
    g.link(tc.outputs['Normal'], normal.inputs[0])
    end = g.remap(g.math('ABSOLUTE', normal.outputs['X']), .7, .95)
    y = g.math('ADD', sep.outputs['Y'], g.math('MULTIPLY', g.math('SUBTRACT', info, .5), .05))
    z = g.math('ADD', g.math('ADD', sep.outputs['Z'], .05), g.math('MULTIPLY', sep.outputs['X'], .11))
    radius = g.math('SQRT', g.math('ADD', g.math('POWER', y, 2), g.math('POWER', z, 2)))
    # wandering rings of uneven width: a slow sway along the trunk and a finer change across it
    for scale, amount, stretch in ((24, .012, .25), (110, .0036, .15)):
        sway = g.math('SUBTRACT', g.noise(g.coords((stretch, 1, 1)), scale, 2), .5)
        radius = g.math('ADD', radius, g.math('MULTIPLY', sway, amount))
    phase = g.math('FRACT', g.math('MULTIPLY', radius, ring))
    dense = g.math('MULTIPLY', g.remap(phase, .35, .85), g.remap(phase, .88, 1.0, 1, 0))
    along = g.coords((.05, 1, 1))
    figure = g.ramp(g.noise(along, 75, 4, .6), [(.3, _shade(body, .86)), (.5, body), (.72, _shade(body, 1.12))])
    col = g.mix(g.math('MULTIPLY', dense, .55), figure, late)
    # pores: short dashes along the grain (dots on the end), crowded in the spring wood
    dash = g.remap(g.noise(g.coords((.09, 1, 1)), 1250, 1, .4), .6, .67)
    crowd = g.remap(phase, .05, .4, 1.0, .3)
    pores = g.math('MULTIPLY', g.math('MULTIPLY', dash, crowd), open_grain)
    col = g.mix(g.math('MULTIPLY', pores, .75), col, pore)
    col = g.mix(g.math('MULTIPLY', end, .5), col, _shade(late, .55))
    drift = g.node('HueSaturation')
    g.link(col, drift.inputs['Color'])
    g.link(g.remap(info, 0, 1, .86, 1.12), drift.inputs['Value'])
    g.set(Base_Color=drift.outputs['Color'],
          Roughness=g.smudges(g.math('ADD', g.math('MULTIPLY_ADD', pores, .2, finish), g.math('MULTIPLY', end, .2)), .09))
    g.bump(g.math('SUBTRACT', g.math('MULTIPLY', dense, .15), pores), .00012, .7)
    return g.mat


def leather(tint='#6b3a1f', grain=1.0):
    """Full-grain leather: fine pebbles of uneven size, soft creases, a waxed sheen on the high points."""
    g = Nodes('leather')
    v = g.coords()
    warped = g.node('VectorMath', operation='ADD')
    jitter = g.node('TexNoise')
    jitter.inputs['Scale'].default_value = 330
    g.link(v, jitter.inputs['Vector'])
    small = g.node('VectorMath', operation='SCALE')
    g.link(jitter.outputs['Color'], small.inputs[0])
    small.inputs['Scale'].default_value = .0032
    g.link(v, warped.inputs[0])
    g.link(small.outputs[0], warped.inputs[1])
    cells = g.math('POWER', g.remap(g.voronoi(warped.outputs[0], 620 / grain, 'DISTANCE_TO_EDGE'), 0, .42), .5)
    pores = g.remap(g.voronoi(v, 1500 / grain), .1, .35, 1, 0)
    tone = g.ramp(g.noise(v, 24, 7, .68), [(.3, _shade(tint, .5)), (.5, tint), (.72, _shade(tint, 1.4))])
    g.set(Base_Color=g.mix(g.math('MULTIPLY', g.math('SUBTRACT', 1.0, cells), .22), tone, _shade(tint, .35)),
          Roughness=g.smudges(g.remap(g.noise(v, 70, 5), .35, .65, .27, .42), .08), Coat_Weight=.15, Coat_Roughness=.3)
    crease = g.bump(g.noise(g.coords((1, 2.6, 1)), 55, 4, .55, 1.4), .0026 * grain, .75)
    g.bump(g.math('SUBTRACT', cells, g.math('MULTIPLY', pores, .3)), .00022 * grain, .9, below=crease)
    return g.mat


def linen(tint='#c8bba4', threads=1100.0):
    """Plain-woven cloth with slubs. Needs UVs in metres: use sheet(), lathe() or box()."""
    g = Nodes('linen')
    sep = g.node('SeparateXYZ')
    g.link(g.coords(kind='UV'), sep.inputs[0])

    def wave(axis, other):
        wander = g.math('MULTIPLY', g.noise(g.coords((1, 1, 1), 'UV'), 95, 3), .0016)
        phase = g.math('MULTIPLY', g.math('ADD', sep.outputs[axis], wander), threads * math.pi)
        over = g.math('SIGN', g.math('SINE', g.math('MULTIPLY', sep.outputs[other], threads * math.pi)))
        return g.math('MULTIPLY_ADD', g.math('ABSOLUTE', g.math('SINE', phase)), g.math('MULTIPLY_ADD', over, .25, .75))

    weave = g.math('MAXIMUM', wave('X', 'Y'), wave('Y', 'X'))
    slub_x = g.noise(g.coords((1, 40, 1), 'UV'), 24, 2)
    slub_y = g.noise(g.coords((40, 1, 1), 'UV'), 24, 2)
    slubs = g.math('ADD', slub_x, slub_y)
    col = g.ramp(g.remap(slubs, .75, 1.25), [(0, _shade(tint, .72)), (.5, tint), (1, _shade(tint, 1.18))])
    g.set(Base_Color=g.mix(g.math('MULTIPLY', g.math('SUBTRACT', 1.0, weave), .5), col, _shade(tint, .35)),
          Roughness=.92, Sheen_Weight=.35, Sheen_Roughness=.4, Specular_IOR_Level=.2)
    g.bump(g.math('ADD', weave, g.math('MULTIPLY', slubs, .5)), .00045, 1)
    return g.mat


def paper(tint='#eee8da', tooth=1.0):
    """Uncoated, cotton-rich stock: fibres, flecks and a soft tooth."""
    g = Nodes('paper')
    v = g.coords()
    cloud = g.ramp(g.noise(v, 55, 6, .7), [(.3, _shade(tint, .92)), (.7, _shade(tint, 1.04))])
    fibre = g.math('ADD', g.remap(g.noise(g.coords((1, 7, 1)), 260, 2, .5, 2.5), .62, .7),
                   g.remap(g.noise(g.coords((7, 1, 1)), 250, 2, .5, 2.5), .63, .71), clamp=True)
    fleck = g.remap(g.noise(v, 900, 1), .7, .74)
    col = g.mix(g.math('MULTIPLY', fibre, .3), cloud, _shade(tint, .66))
    g.set(Base_Color=g.mix(g.math('MULTIPLY', fleck, .6), col, _shade(tint, .25)), Roughness=.86,
          Specular_IOR_Level=.25)
    base = g.bump(g.noise(v, 420, 4, .7), .0004 * tooth, .8)
    g.bump(g.math('ADD', fibre, g.noise(v, 1500, 2)), .00007 * tooth, 1, below=base)
    return g.mat


def wax(tint='#e9dcc0', depth=.012, shine=.3):
    """Candle, soap or sealing wax: light goes in and comes out nearby."""
    g = Nodes('wax')
    v = g.coords()
    col = g.ramp(g.noise(v, 24, 5, .6), [(.3, _shade(tint, .9)), (.7, _shade(tint, 1.05))])
    g.set(Base_Color=col, Roughness=g.smudges(shine, .18), Subsurface_Weight=1.0, Subsurface_Scale=depth,
          Subsurface_Radius=(1.0, .62, .4), IOR=1.45)
    drips = g.bump(g.noise(g.coords((1, 1, .25)), 75, 2), .0011, .5)
    g.bump(g.noise(v, 380, 3), .0001, .7, below=drips)
    return g.mat


def rubber(tint='#1f2021'):
    """Soft-touch silicone or moulded rubber, with mould grain and a dusty bloom."""
    g = Nodes('rubber')
    v = g.coords()
    bloom = g.remap(g.noise(v, 34, 7, .72), .5, .72)
    g.set(Base_Color=g.mix(g.math('MULTIPLY', bloom, .2), tint, _shade(tint, 3.5)),
          Roughness=g.smudges(.5, .16), Specular_IOR_Level=.45)
    g.bump(g.voronoi(v, 1100), .00012, .7)
    return g.mat


def painted_metal(tint='#7c2417', gloss=.16, chips=.5):
    """Enamelled steel: orange-peel gloss, with small sharp chips to dark primer and bare metal."""
    g = Nodes('painted_metal')
    v = g.coords()
    edge = g.remap(g.node('NewGeometry').outputs['Pointiness'], .50, .54)
    nick = g.noise(v, 190, 9, .72)
    near_edge = g.math('MULTIPLY', edge, g.remap(g.noise(v, 55, 3), .46, .6))
    level = g.math('ADD', nick, g.math('MULTIPLY', near_edge, .12))
    level = g.math('ADD', level, (chips - .5) * .08)
    primer = g.remap(level, .665, .672)
    bare = g.remap(level, .69, .697)
    col = g.ramp(g.noise(v, 18, 4), [(.3, _shade(tint, .86)), (.7, _shade(tint, 1.1))])
    col = g.mix(bare, g.mix(primer, col, '#2a2420'), '#a7a199')
    g.set(Base_Color=col, Metallic=bare, Roughness=g.smudges(g.math('MULTIPLY_ADD', primer, .3, gloss), .1),
          Coat_Weight=.5, Coat_Roughness=.04)
    peel = g.bump(g.noise(v, 260, 2), .00022, .7)
    g.bump(g.math('SUBTRACT', 1.0, primer), .0002, 1, below=peel)
    return g.mat


def matte(tint, rough=.6):
    """Plain surface for parts that should not draw the eye (backdrops use this)."""
    g = Nodes('matte')
    v = g.coords()
    g.set(Base_Color=g.ramp(g.noise(v, 3, 5, .65), [(.3, _shade(tint, .94)), (.7, _shade(tint, 1.04))]),
          Roughness=rough, Specular_IOR_Level=.3)
    g.bump(g.noise(v, 650, 3), .00025, .5)
    return g.mat


MATERIALS = ('brushed_metal polished_metal aged_metal clear_glass frosted_glass liquid glazed_ceramic '
             'raw_ceramic marble concrete plaster timber leather linen paper wax rubber painted_metal').split()


# ---------------------------------------------------------------- backdrops

def backdrop(kind='sweep', material='#cfc7bb', width=3.0, depth=1.6, wall=.35, radius=.18, height=1.4, ground=None):
    """'sweep' is a seamless paper roll, 'table' a surface with a wall behind, 'surface' a flat plane.

    `material` is a colour or a material. `wall` is the distance behind the origin where
    the backdrop rises. The ground goes under the lowest object made so far (z=0 when that
    is within 2 mm, or when there is nothing yet), so call this after building the product.
    `ground` sets the height yourself.
    """
    if ground is None:
        solid = _solids(kinds=('', 'tube', 'sheet'))
        ground = min((min(p.z for p in bounds([o])) for o in solid), default=0.0)
        if abs(ground) <= .002:
            ground = 0.0
    mat = matte(material) if isinstance(material, (str, tuple)) else material
    profile = [(-depth, 0)]
    if kind == 'sweep':
        n = 24
        profile += [(wall - radius, 0)]
        profile += [(wall - radius + radius * math.sin(i / n * math.pi / 2),
                     radius - radius * math.cos(i / n * math.pi / 2)) for i in range(1, n + 1)]
        profile += [(wall, height)]
    else:
        profile += [(wall if kind == 'table' else depth, 0)]

    def strip(points, name):
        verts = [(x, y, z) for y, z in points for x in (-width / 2, width / 2)]
        faces = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(points) - 1)]
        dist = [0.0]
        for a, b in zip(points, points[1:]):
            dist.append(dist[-1] + math.dist(a, b))
        uvs = [[(0, dist[i]), (width, dist[i]), (width, dist[i + 1]), (0, dist[i + 1])] for i in range(len(points) - 1)]
        return mesh(name, verts, faces, mat, uvs, smooth=40)

    floor = strip(profile, 'backdrop')
    floor['studio'] = 'ground'
    floor.location.z = ground - .0002
    if kind == 'table':
        back = strip([(wall, 0), (wall, height)], 'wall')
        back['studio'] = 'ground'
        back.location.z = ground
    _state['ground'] = floor
    return floor


# ---------------------------------------------------------------- environment and lights

def _environment(base, panels, size=(1024, 512)):
    """Paint an equirectangular studio: a dim room with glowing softboxes. Reflections come from this.

    base = (floor, horizon, ceiling) radiances; each panel is
    (azimuth, elevation, width, height, radiance, tint), angles in degrees, azimuth 0 behind the camera.
    """
    w, h = size
    az = (np.linspace(0, 1, w, endpoint=False) * 360 - 180).astype(np.float32)
    el = (np.linspace(0, 1, h) * 180 - 90).astype(np.float32)
    az, el = np.meshgrid(az, el)
    level = np.interp(el, (-90, -5, 8, 90), (base[0], base[0], base[1], base[2]))
    img = np.repeat(level[..., None], 3, axis=2).astype(np.float32)
    ce, se = np.cos(np.radians(el)), np.sin(np.radians(el))
    dirs = np.stack([ce * np.sin(np.radians(az)), -ce * np.cos(np.radians(az)), se], axis=2)
    for p_az, p_el, p_w, p_h, radiance, tint in panels:
        a, e = math.radians(p_az), math.radians(p_el)
        n = np.array((math.cos(e) * math.sin(a), -math.cos(e) * math.cos(a), math.sin(e)), np.float32)
        right = np.array((math.cos(a), math.sin(a), 0), np.float32)
        up = np.cross(n, right)
        if up[2] < 0:
            up = -up
        front = dirs @ n
        x = np.degrees(np.arctan2(dirs @ right, front))
        y = np.degrees(np.arctan2(dirs @ up, front))
        edge = np.clip((p_w / 2 - np.abs(x)) / (p_w * .18) + .5, 0, 1) * np.clip((p_h / 2 - np.abs(y)) / (p_h * .18) + .5, 0, 1)
        hot = 1 - .35 * np.clip((x / p_w) ** 2 * 4 + (y / p_h) ** 2 * 4, 0, 1) / 1.4
        mask = (edge * edge * (3 - 2 * edge) * hot * (front > 0))[..., None]
        img = img * (1 - mask) + np.array(tint, np.float32) * radiance * mask
    return img


def _world(pixels, strength=1.0, turn=0.0):
    h, w = pixels.shape[:2]
    image = bpy.data.images.new('studio-env', w, h, alpha=True, float_buffer=True)
    rgba = np.ones((h, w, 4), np.float32)
    rgba[..., :3] = pixels
    image.pixels.foreach_set(rgba.ravel())
    image.pack()
    world = bpy.data.worlds.new('studio')
    bpy.context.scene.world = world
    world.use_nodes = True
    tree = world.node_tree
    tree.nodes.clear()
    out, bg = tree.nodes.new('ShaderNodeOutputWorld'), tree.nodes.new('ShaderNodeBackground')
    env, tc, mp = (tree.nodes.new(k) for k in ('ShaderNodeTexEnvironment', 'ShaderNodeTexCoord', 'ShaderNodeMapping'))
    env.image = image
    # Blender's environment map puts u=0 behind -X; this turns it so azimuth 0 sits at -Y.
    mp.inputs['Rotation'].default_value.z = math.radians(-90 - turn)
    tree.links.new(tc.outputs['Generated'], mp.inputs['Vector'])
    tree.links.new(mp.outputs[0], env.inputs['Vector'])
    tree.links.new(env.outputs[0], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = strength
    tree.links.new(bg.outputs[0], out.inputs['Surface'])


def _direction(azimuth, elevation):
    a, e = math.radians(azimuth), math.radians(elevation)
    return Vector((math.cos(e) * math.sin(a), -math.cos(e) * math.cos(a), math.sin(e)))


def _aim(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat('-Z', 'Y').to_euler()


def bounds(objects):
    """World-space corners of the objects, modifiers included."""
    bpy.context.view_layer.update()
    graph = bpy.context.evaluated_depsgraph_get()
    points = []
    for obj in objects:
        ev = obj.evaluated_get(graph)
        points += [ev.matrix_world @ Vector(c) for c in ev.bound_box]
    return points


def _subject(objects):
    if not objects:
        return Vector((0, 0, .05)), .08
    pts = bounds(objects)
    low = Vector(map(min, zip(*pts)))
    high = Vector(map(max, zip(*pts)))
    return (low + high) / 2, max((high - low).length / 2, .01)


def area_light(centre, reach, azimuth, elevation, distance, size, power, tint=(1, 1, 1), name='area', spread=180):
    """A softbox. distance and size are in multiples of the subject radius; `power` 1 lights a
    white surface to white at any scale."""
    light = bpy.data.lights.new(name, 'AREA')
    light.shape = 'RECTANGLE'
    d = distance * reach
    light.size, light.size_y = size[0] * reach, size[1] * reach
    light.energy, light.color = 10 * power * d * d, tint
    light.spread = math.radians(spread)
    obj = _link_object(name, light)
    obj.location = centre + _direction(azimuth, elevation) * d
    _aim(obj, centre)
    obj.visible_camera = False
    obj.visible_glossy = False  # reflections come from the environment panels, which look like softboxes
    return obj


def sun(azimuth, elevation, strength, angle=.5, tint=(1, .95, .88)):
    """Parallel light. `angle` in degrees sets how soft the shadow edge is (real sun 0.5)."""
    light = bpy.data.lights.new('sun', 'SUN')
    light.energy, light.angle, light.color = strength, math.radians(angle), tint
    obj = _link_object('sun', light)
    obj.location = _direction(azimuth, elevation) * 3
    _aim(obj, (0, 0, 0))
    return obj


def _gobo(centre, reach, azimuth, elevation, distance, columns=2, rows=3):
    """A window frame that casts its shadow but is never seen."""
    toward = _direction(azimuth, elevation)
    pos = centre + toward * distance * reach
    right = toward.cross(Vector((0, 0, 1))).normalized()
    up = right.cross(toward).normalized()
    w, h, bar = 5.0 * reach, 6.0 * reach, .18 * reach
    bars = [(-w / 2 + i * w / columns, 0, bar, h) for i in range(columns + 1)]
    bars += [(0, -h / 2 + j * h / rows, w, bar) for j in range(rows + 1)]
    bars += [(-w, 0, w, 3 * h), (w, 0, w, 3 * h), (0, h, 3 * w, h), (0, -h, 3 * w, h)]  # the wall around it
    verts, faces = [], []
    for x, y, bw, bh in bars:
        n = len(verts)
        verts += [pos + right * (x + sx * bw / 2) + up * (y + sy * bh / 2) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        faces.append((n, n + 1, n + 2, n + 3))
    obj = mesh('window-frame', verts, faces, matte('#000000'))
    obj.visible_camera = obj.visible_glossy = obj.visible_transmission = obj.visible_diffuse = False
    obj['studio'] = 'hidden'
    return obj


WARM, COOL, WHITE = (1.0, .86, .68), (.76, .86, 1.0), (1.0, .98, .95)


def light(name='softbox', subject=(), turn=0.0, level=1.0):
    """Set up one of LIGHTS round the subject. `turn` rotates the whole rig (degrees);
    `level` scales its brightness. Call after building the subject."""
    centre, r = _subject(subject)
    # A mirror shows the room. For polished metal, hang broad white cards in front of it.
    cards = []
    if any(slot.material and slot.material.name.startswith('polished_metal')
           for obj in subject for slot in obj.material_slots):
        cards = [(-28, 14, 58, 70, 2.2, WHITE), (38, 6, 34, 64, 1.3, WARM), (0, 58, 120, 30, 1.0, WHITE)]

    def environment(base, panels):
        return _environment(base, panels + cards)

    def box_light(az, el, dist, size, power, tint=WHITE, **kw):
        return area_light(centre, r, az + turn, el, dist, size, power * level, tint, **kw)

    if name == 'softbox':
        _world(environment((.14, .34, .16), [(-55, 25, 55, 65, 4.5, WHITE), (78, 8, 14, 80, 2.6, COOL),
                                              (0, 72, 70, 40, 1.4, WHITE), (175, 30, 40, 25, .8, WARM),
                                              (-8, 12, 10, 55, 1.5, WHITE), (30, 4, 34, 46, .5, WARM), (-118, 8, 10, 60, 1.8, WHITE)]), level, turn)
        box_light(-55, 38, 5, (3.4, 3.4), .75)
        box_light(70, 15, 6, (2.0, 4.0), .1, COOL)
        box_light(135, 42, 5, (.8, 3.5), .28, WARM)
    elif name == 'window':
        _world(environment((.12, .2, .24), [(-78, 14, 55, 58, 5.0, (.9, .95, 1.0)), (60, 10, 80, 60, .5, WARM),
                                             (0, 75, 90, 40, .5, WHITE)]), level, turn)
        sun(-68 + turn, 30, 2.6 * level, 2.2, (1.0, .93, .83))
        _gobo(centre, r, -68 + turn, 30, 7)
        box_light(-80, 22, 6, (4.5, 5), .32, (.86, .92, 1.0))
        box_light(65, 12, 6, (4, 4), .07, WARM)
    elif name == 'hard_sun':
        _world(environment((.16, .3, .34), [(-62, 38, 9, 9, 18.0, WARM), (70, 45, 120, 90, .42, COOL)]), level, turn)
        sun(-62 + turn, 36, 4.6 * level, .6, (1.0, .9, .76))
        box_light(60, 8, 7, (6, 4), .05, WARM)
    elif name == 'rim_dark':
        _world(environment((.003, .006, .01), [(-128, 12, 14, 95, 7.0, COOL), (122, 12, 18, 95, 6.0, WARM),
                                                (-30, 50, 45, 25, .55, WHITE), (20, 5, 5, 60, .5, WHITE)]), level, turn)
        box_light(-132, 30, 4.5, (.9, 4.5), 1.1, COOL)
        box_light(128, 24, 4.5, (1.2, 4.5), .9, WARM)
        box_light(-20, 68, 5, (1.6, 1.6), .22)
        box_light(25, 12, 8, (3, 3), .025)
    elif name == 'flat_lay':
        _world(environment((.3, .36, .3), [(-50, 45, 60, 45, 2.6, WHITE), (110, 35, 70, 50, .9, COOL),
                                            (0, 65, 50, 30, .9, WARM)]), level, turn)
        sun(-52 + turn, 46, 2.3 * level, 14, (1.0, .95, .9))
        box_light(120, 40, 6, (5, 5), .08, COOL)
    else:
        raise ValueError(f'unknown light set-up {name!r}; choose from {LIGHTS}')


LIGHTS = ('softbox', 'window', 'hard_sun', 'rim_dark', 'flat_lay')


# ---------------------------------------------------------------- camera

CAMERAS = {  # lens mm, azimuth, elevation, f-stop, share of the frame the subject fills
    'product': (85, 0, 14, 5.6, .72),
    'hero': (70, -18, 8, 4.0, .76),
    'detail': (105, -10, 24, 4.0, 1.05),
    'table': (65, 8, 34, 6.3, .72),
    'top': (80, 0, 90, 8.0, .8),
}


def camera(preset='product', subject=(), focus=None, fill=None, fstop=None, lens=None,
           azimuth=None, elevation=None, place=(.5, .5), phone_place=(.5, .5), phone_fill=None):
    """Frame the subject. The distance is solved from the lens so that it fills `fill` of the frame.

    `focus` is a point or object to keep sharp. `place` is where the subject's centre sits
    (0..1 from the left and bottom): move it to leave room for words. The phone framing is
    solved again for the portrait shape, so it is never a crop.
    """
    mm, az, el, stop, share = CAMERAS[preset]
    cam = bpy.data.cameras.new('camera')
    cam.lens, cam.sensor_width, cam.sensor_fit = lens or mm, 36, 'AUTO'
    cam.clip_start = .005
    cam.dof.use_dof = True
    cam.dof.aperture_fstop = fstop or stop
    cam.dof.aperture_blades = 9
    obj = _link_object('camera', cam)
    bpy.context.scene.camera = obj
    _state['camera'] = dict(obj=obj, subject=list(subject), focus=focus, fill=fill or share,
                            phone_fill=phone_fill or min(1.0, (fill or share) * 1.12),
                            direction=_direction(az if azimuth is None else azimuth, el if elevation is None else elevation),
                            place=place, phone_place=phone_place)
    frame()
    return obj


def frame(portrait=False):
    """Place the camera for the scene's current resolution."""
    s = _state['camera']
    obj, sc = s['obj'], bpy.context.scene
    fill = s['phone_fill'] if portrait else s['fill']
    place = s['phone_place'] if portrait else s['place']
    towards = s['direction']
    rotation = (-towards).to_track_quat('-Z', 'Y')
    if abs(towards.z) > .999:
        rotation = Vector((0, 0, -1)).to_track_quat('-Z', 'Y')
    right = rotation @ Vector((1, 0, 0))
    up = rotation @ Vector((0, 1, 0))
    points = bounds(s['subject']) if s['subject'] else [Vector((0, 0, .05))]
    centre = (Vector(map(min, zip(*points))) + Vector(map(max, zip(*points)))) / 2
    w, h = sc.render.resolution_x, sc.render.resolution_y
    tan_long = obj.data.sensor_width / 2 / obj.data.lens
    tan_x, tan_y = (tan_long, tan_long * h / w) if w >= h else (tan_long * w / h, tan_long)
    distance = .1
    for p in points:
        q = p - centre
        depth = q.dot(towards)
        distance = max(distance, depth + abs(q.dot(right)) / (tan_x * fill), depth + abs(q.dot(up)) / (tan_y * fill))
    obj.location = centre + towards * distance
    obj.rotation_euler = rotation.to_euler()
    long_side = max(w, h)
    obj.data.shift_x = (.5 - place[0]) * w / long_side
    obj.data.shift_y = (.5 - place[1]) * h / long_side
    focus = s['focus']
    point = centre if focus is None else (focus.matrix_world.translation if hasattr(focus, 'matrix_world') else Vector(focus))
    obj.data.dof.focus_distance = (point - obj.location).dot(-towards)


# ---------------------------------------------------------------- checks

def _solids(objects=None, kinds=('', 'tube', 'sheet', 'text')):
    """The meshes a viewer can see, leaving out ground, grit and studio kit."""
    bpy.context.view_layer.update()
    return [o for o in (objects or bpy.context.scene.objects)
            if o.type == 'MESH' and o.visible_camera and o.get('studio', '') in kinds]


def _box(obj):
    pts = bounds([obj])
    return Vector(map(min, zip(*pts))), Vector(map(max, zip(*pts)))


def _shrunk_tree(obj, graph, by=.0006):
    """The object's surface pulled in by `by`, so that things which only touch do not count."""
    ev = obj.evaluated_get(graph)
    me = ev.to_mesh()
    verts = [ev.matrix_world @ v.co for v in me.vertices]
    low, high = _box(obj)
    mid = (low + high) / 2
    scale = [max(0.0, 1 - 2 * by / max(high[i] - low[i], 1e-6)) for i in range(3)]
    verts = [Vector([mid[i] + (v[i] - mid[i]) * scale[i] for i in range(3)]) for v in verts]
    faces = [list(p.vertices) for p in me.polygons]
    ev.to_mesh_clear()
    return BVHTree.FromPolygons(verts, faces)


def check(objects=None):
    """Look for placing mistakes and print a warning for each. render() calls this.

    Finds things under the ground, floating, cutting into each other, or out of the frame.
    Parts on one vertical axis (lids, liquid, collars, label bands) are taken to be one
    product; lettering, sheets, rods and grit are not tested against each other. It is a
    rough test: a warning asks you to look, and silence does not mean the picture is good.
    """
    solid = _solids(objects)
    boxes = {o: _box(o) for o in solid}
    every = {o: _box(o) for o in _solids()}
    found = []
    floor = _state.get('ground')
    ground = floor.location.z + .0002 if floor else None
    for o, (low, high) in boxes.items():
        if ground is None or o.get('studio') == 'text':
            continue
        if low.z < ground - .001:
            found.append(f'{o.name} is {1000 * (ground - low.z):.0f} mm under the ground')
        elif low.z > ground + .002 and not any(
                p is not o and pl.z < low.z - .0005 and
                all(pl[i] <= high[i] + .002 and ph[i] >= low[i] - .002 for i in range(3))
                for p, (pl, ph) in every.items()):
            found.append(f'{o.name} floats {1000 * (low.z - ground):.0f} mm above the ground with nothing under it')
    graph = bpy.context.evaluated_depsgraph_get()
    plain = [o for o in solid if o.get('studio', '') == '']
    trees = {}
    for i, a in enumerate(plain):
        for b in plain[i + 1:]:
            (al, ah), (bl, bh) = boxes[a], boxes[b]
            if any(al[k] >= bh[k] or bl[k] >= ah[k] for k in range(3)):
                continue
            if a.name.split('-')[0] == b.name.split('-')[0] == 'scoop':
                continue
            if math.hypot((al.x + ah.x - bl.x - bh.x) / 2, (al.y + ah.y - bl.y - bh.y) / 2) < .004:
                continue
            for o in (a, b):
                if o not in trees:
                    trees[o] = _shrunk_tree(o, graph)
            if trees[a].overlap(trees[b]):
                found.append(f'{a.name} cuts into {b.name}')
    sc = bpy.context.scene
    camera_state = _state.get('camera')
    if sc.camera and camera_state:
        subject = set(camera_state['subject'])
        for o in solid:
            seen = [world_to_camera_view(sc, sc.camera, p) for p in bounds([o])]
            xs, ys = [p.x for p in seen], [p.y for p in seen]
            low, high = boxes[o]
            if (max(xs) < 0 or min(xs) > 1 or max(ys) < 0 or min(ys) > 1) and max(high - low) < .6:  # not a table top
                found.append(f'{o.name} is out of the frame')
            elif o in subject and (min(xs) < -.01 or max(xs) > 1.01 or min(ys) < -.01 or max(ys) > 1.01):
                found.append(f'{o.name} is cut off by the edge of the frame')
    for line in found:
        print(f'studio warning: {line}', flush=True)
    return found


# ---------------------------------------------------------------- render

def save_webp(pixels, path, quality=90, max_kb=None):
    """Write an (height, width, 4) array of display values, first row at the bottom, as WebP.
    With max_kb, quality steps down until the file fits."""
    h, w = pixels.shape[:2]
    image = bpy.data.images.new('out', w, h, alpha=True)
    image.pixels.foreach_set(np.ascontiguousarray(pixels, np.float32).ravel())
    image.file_format = 'WEBP'
    while True:
        image.save(filepath=os.path.abspath(path), quality=quality)
        if not max_kb or os.path.getsize(path) <= max_kb * 1024 or quality <= 30:
            break
        quality -= 6
    bpy.data.images.remove(image)
    if max_kb and os.path.getsize(path) > max_kb * 1024:
        raise RuntimeError(f'{path} will not fit in {max_kb} KB; render it smaller')
    return path


def load_pixels(path):
    """Read any image back as an (height, width, 4) array, first row at the bottom."""
    image = bpy.data.images.load(os.path.abspath(path))
    w, h = image.size
    pixels = np.empty(w * h * 4, np.float32)
    image.pixels.foreach_get(pixels)
    bpy.data.images.remove(image)
    return pixels.reshape(h, w, 4)


def _finish(png, path, quality, max_kb, vignette, grain):
    """A little lens fall-off and film grain, then WebP."""
    px = load_pixels(png)
    h, w = px.shape[:2]
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    r2 = ((x / w - .5) ** 2 + (y / h - .5) ** 2) * 2
    px[..., :3] *= (1 - vignette * r2 * r2)[..., None]
    noise_field = np.random.default_rng(11).standard_normal((h, w), np.float32)
    px[..., :3] = np.clip(px[..., :3] + (noise_field * grain)[..., None], 0, 1)
    save_webp(px, path, quality, max_kb)


def render(path, phone=True, quality=90, max_kb=None, vignette=.22, grain=.008):
    """Render to WebP. With phone=True also render `<name>-phone.webp` in portrait, framed again.

    `phone` may be a function: it runs before the portrait shot, to stack a wide arrangement.
    """
    sc = bpy.context.scene
    w, h = sc.render.resolution_x, sc.render.resolution_y
    shots = [(path, (w, h), False)]
    if phone:
        stem, ext = os.path.splitext(path)
        short = min(w, h)
        shots.append((f'{stem}-phone{ext}', (int(short * .8), int(short * .8 * 16 / 9)), True))
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    written = []
    with tempfile.TemporaryDirectory() as tmp:
        for target, size, portrait in shots:
            sc.render.resolution_x, sc.render.resolution_y = size
            if portrait and callable(phone):
                phone()
            if 'camera' in _state:
                frame(portrait)
                check()
            png = os.path.join(tmp, 'render.png')
            sc.render.filepath = png
            sc.render.image_settings.file_format = 'PNG'
            bpy.ops.render.render(write_still=True)
            _finish(png, target, quality, max_kb, vignette, grain)
            written.append(target)
    sc.render.resolution_x, sc.render.resolution_y = w, h
    return written
