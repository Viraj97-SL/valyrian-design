"""Helpers for this hero's pictures. Needs the bpy module (pip install bpy numpy pillow).
Run: python scene.py OUT_DIR [wide|tall] [--spp N] [--scale F]
Frames are written as PNG; scene.py converts the ones the piece needs to WebP beside itself."""
import bpy, bmesh, math, sys, os, random
import numpy as np
from mathutils import Vector

argv = sys.argv[1:]
OUT = os.path.abspath(argv[0]); os.makedirs(OUT, exist_ok=True)
MODE = argv[1] if len(argv) > 1 else 'wide'
def opt(n, d): return type(d)(argv[argv.index('--' + n) + 1]) if '--' + n in argv else d
SCALE = opt('scale', 1.0); SPP = opt('spp', 64)
W, H = (1600, 1144) if MODE == 'wide' else (960, 1280)
HERE = os.path.dirname(os.path.abspath(sys.argv[0]))

def scene(view='AgX', look=None, exposure=0.0, transparent=False):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; c = sc.cycles
    c.device = 'CPU'; c.samples = SPP; c.use_adaptive_sampling = True; c.adaptive_threshold = .02
    c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 8; c.transparent_max_bounces = 16
    c.sample_clamp_indirect = 6; c.caustics_reflective = False
    sc.render.resolution_x = int(W * SCALE); sc.render.resolution_y = int(H * SCALE)
    sc.render.film_transparent = transparent
    sc.view_settings.view_transform = view; sc.view_settings.exposure = exposure
    if look: sc.view_settings.look = look
    sc.render.image_settings.file_format = 'PNG'
    sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True
    return sc

def world(color, strength):
    bg = bpy.context.scene.world.node_tree.nodes['Background']
    bg.inputs[0].default_value = (*color, 1); bg.inputs[1].default_value = strength

def srgb(h):
    """'#rrggbb' to linear RGB."""
    v = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in v)

# ---------- materials ----------
def mat(name, color, rough=.5, metal=0.0, **kw):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    for k, v in kw.items(): b.inputs[k.replace('_', ' ')].default_value = v
    return m

def grain_bump(m, scale=60, strength=.2, dist=.004, detail=6, stretch=(1, 1, 1)):
    t = m.node_tree; b = t.nodes['Principled BSDF']
    tc = t.nodes.new('ShaderNodeTexCoord'); mp = t.nodes.new('ShaderNodeMapping'); n = t.nodes.new('ShaderNodeTexNoise')
    bp = t.nodes.new('ShaderNodeBump')
    mp.inputs['Scale'].default_value = stretch
    n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail
    bp.inputs['Strength'].default_value = strength; bp.inputs['Distance'].default_value = dist
    t.links.new(tc.outputs['Object'], mp.inputs[0]); t.links.new(mp.outputs[0], n.inputs['Vector'])
    t.links.new(n.outputs[0], bp.inputs['Height']); t.links.new(bp.outputs[0], b.inputs['Normal'])
    return m

def _value_noise(h, w, cy, cx, rng):
    g = rng.random((cy + 2, cx + 2))
    y = np.linspace(0, cy, h, endpoint=False); x = np.linspace(0, cx, w, endpoint=False)
    yi = y.astype(int); xi = x.astype(int); fy = (y - yi)[:, None]; fx = (x - xi)[None, :]
    fy = fy * fy * (3 - 2 * fy); fx = fx * fx * (3 - 2 * fx)
    a = g[yi][:, xi]; b = g[yi][:, xi + 1]; c = g[yi + 1][:, xi]; d = g[yi + 1][:, xi + 1]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy

def wood(name, light, dark, seed=1, rough=.45, rings=15.0, coat=0.0, swirl=3.2):
    """Flat sawn timber painted with numpy. Grain runs along U."""
    rng = np.random.default_rng(seed); h, w = 768, 2048
    warp = _value_noise(h, w, 3, 3, rng) * 1.6 + _value_noise(h, w, 10, 8, rng) * .35
    v = np.linspace(0, 1, h)[:, None] + np.zeros((1, w))
    ph = (v * rings + warp * swirl) % 1.0
    late = np.clip((ph - .55) / .4, 0, 1) ** 1.6 * np.clip((1 - ph) / .05, 0, 1)
    pores = _value_noise(h, w, 420, 90, rng); pores = np.clip((pores - .66) * 4, 0, 1)
    fibre = _value_noise(h, w, 300, 14, rng); tone = _value_noise(h, w, 5, 3, rng)
    t = np.clip(late * .62 + pores * .28 + (fibre - .5) * .5 + (tone - .5) * .55 + .08, 0, 1)[..., None]
    a = np.array([int(light[i:i + 2], 16) for i in (1, 3, 5)]) / 255
    b = np.array([int(dark[i:i + 2], 16) for i in (1, 3, 5)]) / 255
    rgb = a * (1 - t) + b * t
    img = bpy.data.images.new(name, w, h, alpha=True)
    img.pixels.foreach_set(np.dstack([rgb[::-1], np.ones((h, w))]).astype(np.float32).ravel()); img.pack()
    m = mat(name, (1, 1, 1), rough, Coat_Weight=coat, Coat_Roughness=.25)
    nt = m.node_tree; bs = nt.nodes['Principled BSDF']
    tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = img; tx.extension = 'MIRROR'
    nt.links.new(tx.outputs[0], bs.inputs['Base Color'])
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .12; bp.inputs['Distance'].default_value = .003
    nt.links.new(tx.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs[0], bs.inputs['Normal'])
    return m

# ---------- geometry ----------
def link(o):
    bpy.context.scene.collection.objects.link(o); return o

def mesh(name, verts, faces, m, smooth=False, uvs=None):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    if uvs:
        layer = me.uv_layers.new()
        i = 0
        for f in faces:
            for vi in f: layer.data[i].uv = uvs[vi]; i += 1
    o = link(bpy.data.objects.new(name, me)); me.materials.append(m)
    if smooth:
        for p in me.polygons: p.use_smooth = True
    return o

def box(name, size, loc, m, bevel=.01, seg=3, rot=(0, 0, 0), uvoff=None):
    """Bevelled box. UVs follow the longest horizontal axis so wood grain runs along it."""
    sx, sy, sz = (s / 2 for s in size)
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=2)
    for v in bm.verts: v.co.x *= sx; v.co.y *= sy; v.co.z *= sz
    uv = bm.loops.layers.uv.new()
    off = uvoff if uvoff is not None else (random.random(), random.random())
    dims = (size[0], size[1], size[2]); long = dims.index(max(dims))
    for f in bm.faces:
        n = f.normal; axis = max(range(3), key=lambda i: abs(n[i]))
        rest = [i for i in range(3) if i != axis]
        u = long if long in rest else rest[0]; vv = [i for i in rest if i != u][0]
        for l in f.loops: l[uv].uv = (l.vert.co[u] * .45 + off[0], l.vert.co[vv] * 1.2 + off[1])
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = link(bpy.data.objects.new(name, me)); me.materials.append(m); o.location = loc; o.rotation_euler = rot
    if bevel:
        md = o.modifiers.new('b', 'BEVEL'); md.width = bevel; md.segments = seg
        for p in me.polygons: p.use_smooth = True
        md.harden_normals = True
    return o

def lathe(name, profile, m, loc=(0, 0, 0), seg=96, rot=(0, 0, 0), sub=0):
    """profile: list of (radius, z) from bottom to top."""
    verts = []; faces = []; n = len(profile)
    for r, z in profile:
        for j in range(seg):
            a = 2 * math.pi * j / seg; verts.append((r * math.cos(a), r * math.sin(a), z))
    for i in range(n - 1):
        for j in range(seg):
            a = i * seg + j; b = i * seg + (j + 1) % seg
            faces.append((a, b, b + seg, a + seg))
    o = mesh(name, verts, faces, m, smooth=True); o.location = loc; o.rotation_euler = rot
    o.data.set_sharp_from_angle(angle=math.radians(50))
    if sub:
        md = o.modifiers.new('s', 'SUBSURF'); md.levels = sub; md.render_levels = sub
    return o

def tube(name, pts, radius, m, res=8, taper=None):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = radius; cu.bevel_resolution = 6
    cu.use_fill_caps = True; cu.resolution_u = res
    sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts) - 1)
    for i, p in enumerate(pts):
        b = sp.bezier_points[i]; b.co = p; b.handle_left_type = b.handle_right_type = 'AUTO'
        if taper: b.radius = taper[i]
    o = link(bpy.data.objects.new(name, cu)); cu.materials.append(m); return o

def prism(name, outline, depth, m, loc=(0, 0, 0), bevel=.01, rot=(0, 0, 0)):
    """Extrude a 2D outline (x, y) upwards by depth."""
    n = len(outline)
    verts = [(x, y, 0) for x, y in outline] + [(x, y, depth) for x, y in outline]
    faces = [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))]
    faces += [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
    o = mesh(name, verts, faces, m, uvs=[(v[0] * .45, v[1] * 1.2) for v in verts]); o.location = loc; o.rotation_euler = rot
    if bevel:
        md = o.modifiers.new('b', 'BEVEL'); md.width = bevel; md.segments = 3; md.limit_method = 'ANGLE'
        for p in o.data.polygons: p.use_smooth = True
        md.harden_normals = True
    return o

# ---------- light and camera ----------
def area(loc, target, size, power, color=(1, 1, 1), sy=None, name='area', camera=False):
    l = bpy.data.lights.new(name, 'AREA'); l.energy = power; l.color = color; l.size = size
    if sy: l.shape = 'RECTANGLE'; l.size_y = sy
    o = link(bpy.data.objects.new(name, l)); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = camera
    return o

def sun(direction, strength, color=(1, .95, .88), angle=.6):
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = strength; l.color = color; l.angle = math.radians(angle)
    o = link(bpy.data.objects.new('sun', l)); o.rotation_euler = Vector(direction).to_track_quat('-Z', 'Y').to_euler(); return o

def camera(loc, target, lens, fstop=None, focus=None, shift=(0, 0)):
    c = bpy.data.cameras.new('c'); o = link(bpy.data.objects.new('c', c)); bpy.context.scene.camera = o
    o.location = loc; o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    c.lens = lens; c.sensor_width = 36; c.sensor_fit = 'AUTO'; c.shift_x, c.shift_y = shift
    if fstop:
        c.dof.use_dof = True; c.dof.aperture_fstop = fstop
        c.dof.focus_distance = (Vector(focus or target) - Vector(loc)).length
    return o

def project(points):
    """World points to 0..1 screen coordinates (origin top left), for placing HTML over the picture."""
    from bpy_extras.object_utils import world_to_camera_view
    sc = bpy.context.scene; bpy.context.view_layer.update()
    out = []
    for p in points:
        v = world_to_camera_view(sc, sc.camera, Vector(p)); out.append([round(v.x, 4), round(1 - v.y, 4)])
    return out

def render(name):
    sc = bpy.context.scene; sc.render.filepath = os.path.join(OUT, name + '.png'); bpy.ops.render.render(write_still=True)
    print('rendered', name, MODE, flush=True)

def webp(name, out, quality=80, box=None, size=None):
    """PNG frame to WebP beside this script. box crops in 0..1 coordinates."""
    from PIL import Image
    im = Image.open(os.path.join(OUT, name + '.png'))
    if box: im = im.crop((round(box[0] * im.width), round(box[1] * im.height), round(box[2] * im.width), round(box[3] * im.height)))
    if size: im = im.resize(size, Image.LANCZOS)
    im.save(os.path.join(HERE, out + '.webp'), 'WEBP', quality=quality, method=6)
