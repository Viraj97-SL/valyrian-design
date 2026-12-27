"""Hoarfrost: an invented cold store built as a cutaway miniature. Cycles source for every picture.

  python scene.py --shot model --out renders      the miniature, transparent ground, plus model.json (room outlines)
  python scene.py --shot lights --out renders     one pass per room with only that room's lamps on
  python scene.py --shot plant --out renders      close view of the compressors
  python scene.py --shot frost --out renders      macro of rime on the evaporator pipes
  python scene.py --pack renders                  PNG renders to the WebP files in images/

Add --scale .4 --spp 16 to draft. 1 unit = 1 metre of the building.
"""
import bpy, bmesh, math, sys, os, json, random
from mathutils import Vector, Matrix, noise as mnoise
from bpy_extras.object_utils import world_to_camera_view

argv = sys.argv[1:]
def arg(n, d):
    return type(d)(argv[argv.index('--' + n) + 1]) if '--' + n in argv else d
HERE = os.path.dirname(os.path.abspath(__file__))

ROOMS = {  # x0, y0, x1, y1
    'A': (0, 9, 8, 18), 'B': (8, 9, 16, 18), 'C': (16, 9, 24, 18),
    'D': (0, 0, 8, 9), 'E': (8, 0, 15, 9), 'F': (15, 0, 21, 9), 'G': (21, 0, 30, 9),
}
PLANT = (24, 9, 30, 18)

# ------------------------------------------------------------------ packing
def pack(src):
    from PIL import Image
    out = os.path.join(HERE, 'images'); os.makedirs(out, exist_ok=True)
    def save(im, name, q):
        im.save(os.path.join(out, name + '.webp'), 'WEBP', quality=q, method=6, alpha_quality=80)
    def load(n):
        p = f'{src}/{n}.png'
        return Image.open(p) if os.path.exists(p) else None
    im = load('model')
    if im:
        im = im.convert('RGBA')
        meta = json.load(open(f'{src}/model.json'))
        W, H = im.size
        alpha = im.getchannel('A')
        solid = alpha.point(lambda a: 255 if a > 235 else 0).getbbox()          # the building itself
        px, py = round((solid[2] - solid[0]) * .055), round((solid[3] - solid[1]) * .08)
        box = (max(0, solid[0] - px), max(0, solid[1] - py), min(W, solid[2] + px), min(H, solid[3] + py))
        cw, ch = box[2] - box[0], box[3] - box[1]
        def remap(p):
            return [round((p[0] * W - box[0]) / cw, 4), round((p[1] * H - box[1]) / ch, 4)]
        for r in meta['rooms'].values():
            r['floor'] = [remap(p) for p in r['floor']]; r['top'] = [remap(p) for p in r['top']]; r['label'] = remap(r['label'])
        meta['plant'] = [remap(p) for p in meta['plant']]
        c = im.crop(box)
        import numpy as np
        a = np.asarray(c).astype('float32')
        ramp = lambda n, m: np.clip(np.minimum(np.arange(n), np.arange(n)[::-1]) / m, 0, 1) ** 1.6
        feather = ramp(c.height, py)[:, None] * ramp(c.width, px)[None, :]
        soft = a[..., 3] < 235                                                  # only the shadow fades
        a[..., 3] = np.where(soft, a[..., 3] * feather, a[..., 3])
        c = Image.fromarray(a.round().astype('uint8'), 'RGBA')
        for name, w, q in (('model', 1800, 84), ('model-s', 900, 78)):
            save(c.resize((w, round(w * ch / cw)), Image.LANCZOS), name, q)
        meta['ratio'] = round(cw / ch, 4)
        lw = 900; lh = round(lw * ch / cw); meta['lights'] = {}
        for k in ROOMS:
            li = load(f'light-{k}')
            if not li: continue
            g = li.convert('L').resize((W, H), Image.LANCZOS).crop(box).resize((lw, lh), Image.LANCZOS)
            g = g.point(lambda v: 0 if v < 10 else int((v - 10) * 255 / 245))
            b = g.point(lambda v: 255 if v > 5 else 0).getbbox()
            meta['lights'][k] = [round(b[0] / lw, 4), round(b[1] / lh, 4), round((b[2] - b[0]) / lw, 4), round((b[3] - b[1]) / lh, 4)]
            save(g.crop(b).convert('RGB'), f'light-{k}', 62)
        open(os.path.join(HERE, 'model.js'), 'w').write('// Written by scene.py --pack. Room outlines in fractions of model.webp.\nexport default ' + json.dumps(meta, separators=(',', ':')) + ';\n')
    for n, w, s, q in (('plant', 1400, 700, 80), ('frost', 1400, 700, 80)):
        im = load(n)
        if im:
            im = im.convert('RGB')
            save(im.resize((w, round(w * im.height / im.width)), Image.LANCZOS), n, q)
            save(im.resize((s, round(s * im.height / im.width)), Image.LANCZOS), n + '-s', q - 4)
    for n in ('panel-dark', 'panel-light'):
        im = load(n)
        if im: save(im.convert('RGBA').resize((384, 384), Image.LANCZOS), n, 88)
    total = sum(os.path.getsize(os.path.join(out, f)) for f in os.listdir(out))
    print('images', len(os.listdir(out)), 'files', round(total / 1024), 'KB')

if '--pack' in argv:
    pack(argv[argv.index('--pack') + 1]); sys.exit()

SHOT = arg('shot', 'model'); OUT = arg('out', 'renders'); SCALE = arg('scale', 1.0)
SIZE = {'model': (2400, 1700), 'lights': (900, 638), 'plant': (1600, 1100), 'frost': (1600, 1100), 'panel': (768, 768)}[SHOT]
W, H = round(SIZE[0] * SCALE), round(SIZE[1] * SCALE)
SPP = arg('spp', {'model': 72, 'lights': 32, 'plant': 72, 'frost': 80, 'panel': 48}[SHOT])
random.seed(11)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; c = sc.cycles
c.device = 'CPU'; c.samples = SPP; c.use_adaptive_sampling = True; c.adaptive_threshold = .02
c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 6; c.sample_clamp_indirect = 4
c.caustics_reflective = False; c.caustics_refractive = False; c.transparent_max_bounces = 12
sc.render.resolution_x, sc.render.resolution_y = W, H
sc.render.use_persistent_data = True
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - Medium High Contrast'

# ------------------------------------------------------------------ materials
def mat(name, color, rough=.5, metal=0.0, bump=0.0, bscale=30.0, vary=0.0, rvary=0.0, coat=0.0, vscale=1.3, stretch=(1, 1, 1)):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat
    geo = t.nodes.new('ShaderNodeNewGeometry'); mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch
    t.links.new(geo.outputs['Position'], mp.inputs[0])
    def noise(scale, detail=5):
        n = t.nodes.new('ShaderNodeTexNoise'); t.links.new(mp.outputs[0], n.inputs['Vector'])
        n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; return n.outputs[0]
    def remap(src, lo, hi):
        r = t.nodes.new('ShaderNodeMapRange'); t.links.new(src, r.inputs[0])
        r.inputs[1].default_value = .32; r.inputs[2].default_value = .68; r.inputs[3].default_value = lo; r.inputs[4].default_value = hi
        return r.outputs[0]
    if vary:
        mix = t.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'
        t.links.new(remap(noise(vscale), 0, 1), mix.inputs[0])
        mix.inputs[6].default_value = (*[x * (1 - vary) for x in color], 1); mix.inputs[7].default_value = (*[min(1, x * (1 + vary)) for x in color], 1)
        t.links.new(mix.outputs[2], b.inputs['Base Color'])
    if rvary:
        t.links.new(remap(noise(vscale * 2.2), max(.02, rough - rvary), min(1, rough + rvary)), b.inputs['Roughness'])
    if bump:
        bp = t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 1; bp.inputs['Distance'].default_value = bump
        t.links.new(noise(bscale, 3), bp.inputs['Height']); t.links.new(bp.outputs[0], b.inputs['Normal'])
    return m

panel = mat('panel', (.56, .58, .59), .34, bump=.002, bscale=25, rvary=.08, vary=.04)
cap = mat('cap', (.50, .52, .53), .30, 1, rvary=.08)
floorm = mat('floor', (.115, .125, .132), .30, bump=.004, bscale=9, vary=.22, rvary=.14, vscale=.5)
floorf = mat('floor frost', (.19, .215, .235), .36, bump=.012, bscale=5, vary=.35, rvary=.18, vscale=.6)
paint = mat('line', (.62, .42, .03), .45, vary=.25, vscale=3)
slab = mat('concrete', (.075, .072, .07), .7, bump=.02, bscale=6, vary=.25, rvary=.1, vscale=.7)
trim = mat('trim', (.35, .36, .37), .28, 1, rvary=.1)
upright = mat('upright', (.012, .06, .22), .38, bump=.001, bscale=40, rvary=.1)
beam = mat('beam', (.62, .15, .008), .4, rvary=.1)
woodm = mat('pallet', (.30, .165, .07), .68, bump=.006, bscale=14, vary=.4, vscale=3, stretch=(1, 1, 5))
cards = [mat(f'card{i}', col, .72, bump=.003, bscale=30, vary=.14, vscale=4) for i, col in enumerate(((.34, .19, .085), (.41, .25, .12), (.26, .145, .065)))]
tape = mat('tape', (.24, .12, .035), .18)
label = mat('label', (.72, .72, .70), .55)
crate = [mat(n, col, .34, rvary=.08, bump=.001, bscale=50) for n, col in (('crate blue', (.018, .11, .36)), ('crate green', (.025, .20, .085)), ('crate red', (.36, .03, .018)), ('crate grey', (.22, .24, .26)))]
eps = mat('polystyrene', (.74, .76, .77), .8, bump=.006, bscale=40)
steel = mat('galv', (.42, .44, .46), .36, 1, bump=.001, bscale=20, vary=.14, rvary=.14, vscale=4)
alu = mat('alu', (.62, .63, .64), .30, 1, rvary=.06)
copper = mat('copper', (.72, .27, .13), .28, 1, vary=.18, rvary=.14, vscale=7, bump=.0005, bscale=60)
black = mat('compressor black', (.012, .013, .015), .28, bump=.0012, bscale=55, rvary=.1, coat=.4)
dark = mat('dark', (.006, .007, .008), .5)
rubber = mat('rubber', (.015, .015, .016), .6)
yellow = mat('yellow', (.72, .43, .0), .35, rvary=.1, vary=.08)
red = mat('red', (.45, .012, .006), .3, coat=.3)
lime = mat('lime', (.50, .85, .01), .4)
brass = mat('brass', (.75, .52, .18), .3, 1, rvary=.1)

def emis(name, color, strength):
    m = mat(name, color, .5); b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Emission Color'].default_value = (*color, 1); b.inputs['Emission Strength'].default_value = strength
    return m
lamp = emis('lamp', (.85, .93, 1), 2.0)
led = emis('led', (.55, .9, .02), 6.0)

def glassy(name, color, alpha, rough):
    m = mat(name, color, rough, bump=.006, bscale=3)
    m.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = alpha
    return m
strip = glassy('pvc strip', (.55, .72, .75), .30, .08)
wrap = glassy('shrink wrap', (.72, .78, .82), .26, .09)

def frostm(name='rime', col=(.78, .85, .92), sss=.02, rough=.55):
    m = mat(name, col, rough, bump=.004, bscale=60, rvary=.2, vscale=9)
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Subsurface Weight'].default_value = .6; b.inputs['Subsurface Scale'].default_value = sss
    b.inputs['Coat Weight'].default_value = .4; b.inputs['Coat Roughness'].default_value = .12
    return m
rime = frostm()

# ------------------------------------------------------------------ geometry
MESHES = {}
def link(o):
    sc.collection.objects.link(o); return o

def from_bm(name, bm, m, smooth=False):
    me = bpy.data.meshes.new(name); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    me.materials.append(m)
    if smooth:
        for p in me.polygons: p.use_smooth = True
        me.set_sharp_from_angle(angle=math.radians(35))
    return me

def inst(me, loc, rot=(0, 0, 0), scale=(1, 1, 1), name='o'):
    o = bpy.data.objects.new(name, me); o.location = loc; o.rotation_euler = rot; o.scale = scale
    return link(o)

def box_mesh(sx, sy, sz, m, bevel):
    key = ('box', round(sx, 3), round(sy, 3), round(sz, 3), m.name, bevel)
    if key not in MESHES:
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        bmesh.ops.scale(bm, verts=bm.verts, vec=(sx, sy, sz))
        b = min(bevel, min(sx, sy, sz) * .35)
        if b > 0:
            bmesh.ops.bevel(bm, geom=bm.edges[:], offset=b, segments=2, affect='EDGES', profile=.7, clamp_overlap=True)
        MESHES[key] = from_bm('box', bm, m, True)
    return MESHES[key]

def box(x, y, z, sx, sy, sz, m, bevel=.02, rz=0.0):
    """Centre at x, y; bottom at z."""
    return inst(box_mesh(sx, sy, sz, m, bevel), (x, y, z + sz / 2), (0, 0, rz))

def cyl_mesh(r, h, m, seg=32, bevel=.012, r2=None):
    key = ('cyl', round(r, 4), round(h, 3), m.name, seg, bevel, r2)
    if key not in MESHES:
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
        if bevel:
            edges = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > 1.0]
            bmesh.ops.bevel(bm, geom=edges, offset=min(bevel, r * .3, h * .3), segments=2, affect='EDGES', profile=.6)
        MESHES[key] = from_bm('cyl', bm, m, True)
    return MESHES[key]

def cyl(p, r, h, m, rot=(0, 0, 0), **kw):
    """Centre at p."""
    return inst(cyl_mesh(r, h, m, **kw), p, rot)

def sphere(p, r, m, scale=(1, 1, 1), sub=3):
    key = ('sph', round(r, 4), m.name, sub)
    if key not in MESHES:
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
        MESHES[key] = from_bm('sph', bm, m, True)
    return inst(MESHES[key], p, scale=scale)

def pipe(points, r, m, bend=None):
    """A tube through the points with rounded corners."""
    pts = [Vector(p) for p in points]; path = [pts[0]]
    bend = bend or r * 3
    for a, b, d in zip(pts, pts[1:], pts[2:]):
        u, v = (a - b), (d - b); k = min(bend, u.length * .45, v.length * .45)
        s, e = b + u.normalized() * k, b + v.normalized() * k
        for i in range(7):
            t = i / 6
            path.append(s.lerp(b, t).lerp(b.lerp(e, t), t))
    path.append(pts[-1])
    cu = bpy.data.curves.new('pipe', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 5; cu.use_fill_caps = True
    sp = cu.splines.new('POLY'); sp.points.add(len(path) - 1)
    for i, p in enumerate(path): sp.points[i].co = (*p, 1)
    cu.materials.append(m)
    return link(bpy.data.objects.new('pipe', cu))

def torus(p, R, r, m, rot=(0, 0, 0), seg=36):
    pts = [(R * math.cos(i / seg * 6.2832), R * math.sin(i / seg * 6.2832), 0) for i in range(seg)]
    cu = bpy.data.curves.new('ring', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 4
    sp = cu.splines.new('POLY'); sp.points.add(seg - 1)
    for i, q in enumerate(pts): sp.points[i].co = (*q, 1)
    sp.use_cyclic_u = True; cu.materials.append(m)
    o = bpy.data.objects.new('ring', cu); o.location = p; o.rotation_euler = rot
    return link(o)

# Ice: a few crystal prototypes, scattered thousands of times as instances.
def crystal_protos(m, n=6):
    protos = []
    rnd = random.Random(5)
    for k in range(n):
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1)
        for v in bm.verts:
            d = v.co.normalized()
            s = 1 + .55 * mnoise.noise(d * 2.3 + Vector((k * 7, 0, 0)))
            v.co = d * s
            v.co.z *= rnd.uniform(1.1, 2.1) if v.co.z > 0 else .6
        protos.append(from_bm('crystal', bm, m, False))
    return protos
CRYSTALS = crystal_protos(rime)

def frost_on_segment(a, b, r, count, size, rnd, down_bias=.0):
    a, b = Vector(a), Vector(b); axis = (b - a).normalized()
    side = axis.orthogonal().normalized(); up = axis.cross(side)
    for _ in range(count):
        t = rnd.random(); ang = rnd.random() * 6.2832
        n = side * math.cos(ang) + up * math.sin(ang)
        p = a.lerp(b, t) + n * r * .96
        clump = .5 + 1.4 * max(0, mnoise.noise(p * 9))
        s = size * clump * rnd.uniform(.4, 1.3)
        d = (n + Vector((rnd.uniform(-.5, .5), rnd.uniform(-.5, .5), rnd.uniform(-.5, .5) - down_bias))).normalized()
        o = inst(rnd.choice(CRYSTALS), p, scale=(s, s, s))
        o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('Z', 'Y')

# ------------------------------------------------------------------ fittings
def pallet(x, y, z, rz=0):
    R = Matrix.Rotation(rz, 3, 'Z')
    def at(dx, dy, dz, sx, sy, sz):
        p = R @ Vector((dx, dy, 0)); box(x + p.x, y + p.y, z + dz, sx, sy, sz, woodm, .006, rz)
    for i in range(5): at(0, -.42 + i * .21, .11, 1.2, .14, .035)
    for dx in (-.53, 0, .53):
        for dy in (-.42, 0, .42): at(dx, dy, .025, .14, .14, .085)
    for dy in (-.42, 0, .42): at(0, dy, 0, 1.2, .14, .025)

def load(x, y, z, kind, rz=0, rnd=random):
    """Goods on a pallet. Top of the pallet is z + .145."""
    pallet(x, y, z, rz)
    z += .145
    R = Matrix.Rotation(rz, 3, 'Z')
    def place(dx, dy): p = R @ Vector((dx, dy, 0)); return x + p.x, y + p.y
    if kind in ('carton', 'wrapped'):
        m = rnd.choice(cards); tiers = rnd.choice((2, 2, 3))
        for t in range(tiers):
            for dx in (-.3, .3):
                for dy in (-.24, .24):
                    if t == tiers - 1 and rnd.random() < .22: continue
                    px, py = place(dx + rnd.uniform(-.012, .012), dy + rnd.uniform(-.012, .012))
                    a = rz + rnd.uniform(-.03, .03)
                    box(px, py, z + t * .31, .57, .45, .30, m, .018, a)
                    box(px, py, z + t * .31 + .297, .575, .07, .006, tape, 0, a)
                    if rnd.random() < .5:
                        qx, qy = place(dx - .08, dy - .228)
                        box(qx, qy, z + t * .31 + .08, .18, .006, .11, label, 0, a)
        if kind == 'wrapped':
            box(x, y, z - .02, 1.22, 1.0, tiers * .31 + .05, wrap, .09, rz)
    elif kind == 'crate':
        m = rnd.choice(crate)
        for t in range(rnd.choice((2, 3, 3))):
            for dx in (-.29, .29):
                for dy in (-.23, .23):
                    px, py = place(dx, dy); zz = z + t * .24
                    box(px, py, zz, .54, .42, .04, m, .012, rz)
                    for sx, sy, w, d in ((0, .2, .54, .03), (0, -.2, .54, .03), (.255, 0, .03, .42), (-.255, 0, .03, .42)):
                        qx, qy = place(dx + sx, dy + sy)
                        box(qx, qy, zz + .17, w, d, .045, m, .008, rz)
                    for sx in (-.25, 0, .25):
                        for sy in (-.195, .195):
                            qx, qy = place(dx + sx, dy + sy); box(qx, qy, zz + .03, .035, .025, .15, m, .006, rz)
                    for _ in range(4):
                        qx, qy = place(dx + rnd.uniform(-.16, .16), dy + rnd.uniform(-.1, .1))
                        sphere((qx, qy, zz + .12), .085, crate[rnd.choice((1, 2))] if m.name != 'crate grey' else paint, sub=2)
    elif kind == 'eps':
        for t in range(rnd.choice((3, 4))):
            for dx in (-.3, .3):
                px, py = place(dx + rnd.uniform(-.02, .02), rnd.uniform(-.02, .02))
                box(px, py, z + t * .2, .57, .9, .17, eps, .035, rz)
                box(px, py, z + t * .2 + .168, .6, .93, .032, eps, .012, rz)
                box(px, py, z + t * .2 + .2, .22, .3, .003, crate[0], 0, rz)
    elif kind == 'drum':
        for dx in (-.3, .3):
            for dy in (-.25, .25):
                px, py = place(dx, dy)
                cyl((px, py, z + .34), .25, .68, crate[0])
                for h in (.2, .48): torus((px, py, z + h), .252, .012, crate[0])
                cyl((px, py, z + .695), .2, .03, dark)

def rack(x0, y, length, kinds, levels=(0, 1.15, 2.3), rnd=random, depth=1.1, fill=.86):
    """A run of pallet racking along x."""
    bays = max(1, round(length / 1.4)); bw = length / bays
    for i in range(bays + 1):
        for dy in (-depth / 2 + .06, depth / 2 - .06):
            box(x0 + i * bw, y + dy, 0, .09, .08, levels[-1] + .5, upright, .012)
            box(x0 + i * bw, y + dy, 0, .16, .15, .015, upright, 0)
        for h in (.3, .9, 1.55, 2.1):
            if h < levels[-1] + .4: pipe([(x0 + i * bw, y - depth / 2 + .06, h), (x0 + i * bw, y + depth / 2 - .06, h + .3)], .012, upright)
    for i in range(bays):
        cx = x0 + (i + .5) * bw
        for li, z in enumerate(levels):
            if li:
                for dy in (-depth / 2 + .03, depth / 2 - .03):
                    box(cx, y + dy, z - .1, bw - .07, .06, .1, beam, .012)
            if rnd.random() < (fill if li < 2 else fill * .62):
                load(cx + rnd.uniform(-.04, .04), y + rnd.uniform(-.03, .03), z, rnd.choice(kinds), rnd.uniform(-.035, .035), rnd)

def fan(p, r, face=-math.pi / 2, guard=True):
    """A fan in a wall-facing unit. face is the X rotation that turns +Z outwards."""
    x, y, z = p
    rot = (-face, 0, 0)
    n = Matrix.Rotation(-face, 3, 'X') @ Vector((0, 0, 1))
    cyl(p, r, .02, dark, rot)
    torus(Vector(p) + n * .03, r, r * .09, alu, rot)
    for i in range(5):
        a = i * 1.2566
        q = Vector(p) + Matrix.Rotation(-face, 3, 'X') @ Vector((math.cos(a) * r * .5, math.sin(a) * r * .5, .025))
        o = box(q.x, q.y, q.z, r * .8, r * .36, .012, steel, .004)
        o.rotation_euler = (Matrix.Rotation(-face, 3, 'X') @ Matrix.Rotation(a, 3, 'Z') @ Matrix.Rotation(.45, 3, 'X')).to_euler()
    sphere(Vector(p) + n * .04, r * .2, black)
    if guard:
        for k in (.35, .62, .88): torus(Vector(p) + n * .09, r * k, .006, trim, rot)
        for i in range(8):
            a = i * .7854
            d = Matrix.Rotation(-face, 3, 'X') @ Vector((math.cos(a), math.sin(a), 0))
            pipe([Vector(p) + n * .095, Vector(p) + n * .095 + d * r * .96, Vector(p) + n * .03 + d * r], .006, trim)

def evaporator(cx, ywall, z, fans=3, frozen=False, rnd=random):
    """A ceiling cooler hung on the back wall (the wall face is at ywall, the unit sticks out towards -y)."""
    w = fans * .78 + .1; y = ywall - .42
    box(cx, y, z, w, .66, .72, panel, .06)
    box(cx, y - .34, z + .02, w - .06, .02, .68, steel, .006)
    for i in range(fans): fan((cx - w / 2 + .44 + i * .78, y - .355, z + .36), .29)
    for i in range(int(w / .06)):
        box(cx - w / 2 + .05 + i * .06, y + .03, z + .721, .02, .5, .022, alu, 0)
    for dx in (-w / 2 + .1, w / 2 - .1): box(cx + dx, ywall - .06, z + .5, .08, .14, .34, steel, .01)
    box(cx, y, z - .09, w + .08, .72, .05, steel, .012)
    if frozen:
        frost_on_segment((cx - w / 2, y - .34, z - .06), (cx + w / 2, y - .34, z - .06), .05, 520, .026, rnd, .6)
        frost_on_segment((cx - w / 2, y - .3, z + .73), (cx + w / 2, y - .3, z + .73), .03, 300, .02, rnd)
        for i in range(int(w * 9)):
            x = cx - w / 2 + rnd.uniform(0, w); ln = rnd.uniform(.06, .24)
            cyl((x, y - .34, z - .09 - ln / 2), .004, ln, rime, seg=8, bevel=0, r2=.018)
    return w

def sensor(x, y, z):
    box(x, y, z, .24, .09, .34, label, .03)
    cyl((x, y - .05, z + .24), .028, .02, led, (math.pi / 2, 0, 0))
    cyl((x + .08, y, z + .42), .012, .18, dark)

def strip_door(x, y, width, h=2.3, along_x=True, rnd=random):
    n = int(width / .2)
    for i in range(n):
        d = -width / 2 + (i + .5) * width / n
        px, py = (x + d, y) if along_x else (x, y + d)
        o = box(px, py, .03, .23 if along_x else .012, .012 if along_x else .23, h - .03, strip, .004)
        o.rotation_euler.x = rnd.uniform(-.015, .015)
    box(x, y, h, width + .25 if along_x else .2, .2 if along_x else width + .25, .18, steel, .03)

def wall(x0, y0, x1, y1, h=3.0, t=.24, doors=(), rnd=random):
    """Insulated panel wall from (x0,y0) to (x1,y1), axis aligned, with gaps at doors [(centre, width)]."""
    along_x = abs(x1 - x0) > abs(y1 - y0)
    a, b = (x0, x1) if along_x else (y0, y1)
    cuts = [a]
    for c_, w_ in doors: cuts += [c_ - w_ / 2, c_ + w_ / 2]
    cuts.append(b)
    for s, e in zip(cuts[::2], cuts[1::2]):
        if e - s < .05: continue
        n = max(1, round((e - s) / 1.15)); pw = (e - s) / n
        for i in range(n):
            m = s + (i + .5) * pw
            if along_x: box(m, y0, 0, pw - .012, t, h, panel, .022)
            else: box(x0, m, 0, t, pw - .012, h, panel, .022)
        m = (s + e) / 2
        if along_x:
            box(m, y0, h, e - s + .02, t + .05, .07, cap, .02); box(m, y0, 0, e - s, t + .06, .13, steel, .025)
        else:
            box(x0, m, h, t + .05, e - s + .02, .07, cap, .02); box(x0, m, 0, t + .06, e - s, .13, steel, .025)

# ------------------------------------------------------------------ the building
def hand_pallet_truck(x, y, rz):
    R = Matrix.Rotation(rz, 3, 'Z')
    def at(dx, dy, z, sx, sy, sz, m=yellow, b=.02):
        p = R @ Vector((dx, dy, 0)); box(x + p.x, y + p.y, z, sx, sy, sz, m, b, rz)
    for dy in (-.2, .2): at(.35, dy, .08, 1.15, .16, .06)
    at(-.3, 0, .06, .18, .58, .32); at(-.34, 0, .38, .14, .18, .26, dark)
    p0 = Vector((x, y, 0)) + R @ Vector((-.36, 0, .5)); p1 = Vector((x, y, 0)) + R @ Vector((-.78, 0, 1.12))
    pipe([p0, p1], .03, yellow)
    pipe([p1 + R @ Vector((0, -.17, 0)), p1 + R @ Vector((0, .17, 0))], .032, rubber)
    for dx, dy in ((-.33, -.22), (-.33, .22), (.85, -.2), (.85, .2)):
        p = R @ Vector((dx, dy, 0)); cyl((x + p.x, y + p.y, .075), .075, .09, rubber, (math.pi / 2, 0, rz))

def compressor(x, y, rnd=random, s=1.0):
    box(x, y, 0, .95 * s, .8 * s, .1 * s, steel, .02)
    for dx in (-.3, .3):
        for dy in (-.25, .25): cyl((x + dx * s, y + dy * s, .14 * s), .05 * s, .08 * s, rubber)
    cyl((x, y, .55 * s), .34 * s, .74 * s, black, bevel=.14 * s, seg=48)
    sphere((x, y, .9 * s), .325 * s, black, (1, 1, .55), 4)
    torus((x, y, .66 * s), .343 * s, .016 * s, black)
    cyl((x, y - .34 * s, .5 * s), .001, .001, black)
    box(x + .02 * s, y - .35 * s, .46 * s, .22 * s, .05 * s, .16 * s, label, .008)
    box(x - .3 * s, y - .18 * s, .5 * s, .16 * s, .2 * s, .24 * s, black, .03)
    pipe([(x + .12 * s, y, 1.05 * s), (x + .12 * s, y, 1.45 * s), (x + .12 * s, y + .75 * s, 1.45 * s), (x + .12 * s, y + .75 * s, 2.2 * s)], .045 * s, copper)
    pipe([(x - .3 * s, y + .12 * s, .72 * s), (x - .55 * s, y + .12 * s, .72 * s), (x - .55 * s, y + .12 * s, 1.2 * s), (x - .55 * s, y + .75 * s, 1.2 * s), (x - .55 * s, y + .75 * s, 2.0 * s)], .062 * s, rime if s else copper)
    frost_on_segment((x - .55 * s, y + .12 * s, .76 * s), (x - .55 * s, y + .12 * s, 1.15 * s), .062 * s, 260, .016 * s, rnd)
    frost_on_segment((x - .55 * s, y + .18 * s, 1.2 * s), (x - .55 * s, y + .7 * s, 1.2 * s), .062 * s, 260, .016 * s, rnd)
    for q in ((x + .12 * s, y, 1.1 * s), (x - .36 * s, y + .12 * s, .72 * s)):
        cyl(q, .065 * s, .07 * s, brass, (0, 0, 0) if q[0] > x else (0, math.pi / 2, 0), seg=6, bevel=.004)
    torus((x + .12 * s, y + .3 * s, 1.45 * s), .085 * s, .022 * s, red, (math.pi / 2, 0, 0))
    cyl((x + .12 * s, y + .3 * s, 1.56 * s), .008 * s, .14 * s, brass)

def plant_room(rnd):
    x0, y0, x1, y1 = PLANT
    for i, x in enumerate((25.1, 26.6, 28.1)): compressor(x, 11.2, rnd, 1.05)
    cyl((27.0, 13.5, .55), .38, 3.4, black, (0, math.pi / 2, 0), bevel=.2)
    for dx in (-1.2, 1.2): box(27 + dx, 13.5, 0, .2, .7, .28, steel, .02)
    for k in (-1.0, .9): torus((27 + k, 13.5, .55), .385, .014, steel, (0, math.pi / 2, 0))
    pipe([(25.4, 13.5, .9), (25.4, 13.5, 1.3), (24.6, 13.5, 1.3), (24.6, 16.8, 1.3), (24.6, 16.8, 2.9)], .06, copper)
    for x in (25.6, 27.9):
        box(x, 16.2, 0, 1.9, 1.3, 1.05, steel, .07)
        for i in range(18): box(x - .85 + i * .1, 15.54, .12, .035, .02, .82, dark, 0)
        for dx in (-.45, .45):
            cyl((x + dx, 16.2, 1.07), .42, .05, dark); torus((x + dx, 16.2, 1.11), .43, .035, alu)
            for i in range(5):
                a = i * 1.2566
                o = box(x + dx + math.cos(a) * .2, 16.2 + math.sin(a) * .2, 1.09, .34, .15, .012, steel, .004, a); o.rotation_euler.x = .35
            cyl((x + dx, 16.2, 1.13), .09, .07, black)
            for k in (.2, .3, .4): torus((x + dx, 16.2, 1.17), k, .006, trim)
    box(29.55, 12.4, .6, .28, 1.5, 1.5, panel, .05)
    for i, m in enumerate((led, led, red, led)):
        cyl((29.39, 11.9 + i * .3, 1.82), .04, .03, m, (0, math.pi / 2, 0))
    for i in range(3): box(29.4, 12.0 + i * .42, 1.0, .03, .26, .5, dark, .006)

def building():
    rnd = random.Random(23)
    # plinth
    box(15, 9, -.75, 31.4, 19.4, .55, slab, .09)
    box(15, 9, -.2, 30.7, 18.7, .08, trim, .02)
    box(15, 9, -.12, 30.5, 18.5, .12, floorm, .01)
    for k, (x0, y0, x1, y1) in ROOMS.items():
        frozen = k in 'ABC'
        box((x0 + x1) / 2, (y0 + y1) / 2, -.001, x1 - x0 - .3, y1 - y0 - .3, .004, floorf if frozen else floorm, 0)
        if frozen:
            for _ in range(2600):
                edge = rnd.random() < .93
                x = rnd.uniform(x0 + .15, x1 - .15); y = rnd.uniform(y0 + .15, y1 - .15)
                if edge:
                    if rnd.random() < .5: x = rnd.choice((x0 + .17, x1 - .17)) + rnd.gauss(0, .05)
                    else: y = rnd.choice((y0 + .17, y1 - .17)) + rnd.gauss(0, .05)
                s = rnd.uniform(.006, .022)
                inst(rnd.choice(CRYSTALS), (x, y, 0), scale=(s * 2, s * 2, s * .6))
    # outer walls: tall at the back and left, low at the front so the rooms read
    wall(-.0, 18, 30, 18, 3.3)
    wall(0, 0, 0, 18, 3.0)
    wall(30, 0, 30, 18, 1.5)
    wall(0, 0, 21, 0, 1.15)
    wall(21, 0, 30, 0, 1.15, doors=((23.3, 2.4), (27.4, 2.4)))
    # middle wall with a strip door into each back room
    wall(0, 9, 24, 9, 2.25, doors=((5.9, 1.7), (13.9, 1.7), (21.9, 1.7)))
    wall(24, 9, 30, 9, 1.3, doors=((25.4, 1.2),))
    for x in (5.9, 13.9, 21.9): strip_door(x, 9, 1.7, 2.1, True, rnd)
    for x in (8, 16, 24): wall(x, 9.12, x, 17.9, 2.7)
    for x in (8, 15):
        wall(x, .12, x, 8.9, 2.2, doors=((2.0, 1.7),)); strip_door(x, 2.0, 1.7, 2.0, False, rnd)
    wall(21, .12, 21, 8.9, 2.2, doors=((2.0, 1.7),)); strip_door(21, 2.0, 1.7, 2.0, False, rnd)
    # back rooms: two runs of racking and a cooler on the back wall
    for k in 'ABC':
        x0, y0, x1, y1 = ROOMS[k]
        kinds = {'A': ('carton', 'wrapped'), 'B': ('carton', 'carton', 'wrapped'), 'C': ('wrapped', 'carton', 'eps')}[k]
        rack(x0 + .55, 15.9, 6.9, kinds, rnd=rnd, levels=(0, 1.05, 2.1))
        rack(x0 + .55, 12.4, 4.2, kinds, rnd=rnd, levels=(0, 1.05), fill=.9)
        evaporator((x0 + x1) / 2, 17.86, 2.55, 4 if k == 'A' else 3, True, rnd)
        sensor(x0 + .8, 17.82, 2.2)
        frost_on_segment((x0 + .2, 17.8, 3.02), (x1 - .2, 17.8, 3.02), .035, 700, .024, rnd)
        for _ in range(2): load(x0 + rnd.uniform(5.4, 6.6), rnd.uniform(11.0, 12.6), 0, rnd.choice(kinds), rnd.uniform(-.4, .4), rnd)
    # pipe run along the back wall to the plant room, iced where it is cold
    for z, r, m in ((3.5, .09, rime), (3.72, .045, copper)):
        pipe([(.8, 17.8, z), (24.6, 17.8, z), (24.6, 16.8, z), (24.6, 16.8, 2.8)], r, m)
    frost_on_segment((.8, 17.8, 3.5), (24, 17.8, 3.5), .09, 2600, .022, rnd)
    for x in range(2, 24, 3): box(x, 17.86, 3.36, .08, .2, .48, steel, .01)
    for k in 'ABC':
        x0, _, x1, _ = ROOMS[k]; cx = (x0 + x1) / 2 + 1.5
        pipe([(cx, 17.8, 3.5), (cx, 17.45, 3.5), (cx, 17.45, 3.2)], .055, rime)
    # front rooms
    D, E, F = ROOMS['D'], ROOMS['E'], ROOMS['F']
    rack(D[0] + .55, 7.6, 6.9, ('crate', 'wrapped', 'drum'), rnd=rnd, levels=(0, 1.0, 2.0))
    rack(D[0] + .55, 4.6, 4.2, ('crate', 'crate', 'carton'), rnd=rnd, levels=(0, 1.0), fill=.9)
    for x, y in ((1.3, 1.6), (2.8, 1.7), (6.2, 4.4)): load(x, y, 0, 'drum' if x < 2 else 'crate', rnd.uniform(-.2, .2), rnd)
    evaporator(4, 8.86, 2.2, 2, False, rnd)
    rack(E[0] + .55, 7.6, 5.9, ('crate',), rnd=rnd, levels=(0, 1.0, 2.0))
    rack(E[0] + .55, 4.6, 4.2, ('crate',), rnd=rnd, levels=(0, 1.0), fill=.95)
    for x, y in ((9.5, 1.5), (11.0, 1.7), (12.5, 1.4), (13.6, 4.5)): load(x, y, 0, 'crate', rnd.uniform(-.2, .2), rnd)
    evaporator(11.5, 8.86, 2.2, 2, False, rnd)
    rack(F[0] + .5, 7.6, 4.9, ('eps',), rnd=rnd, levels=(0, 1.05, 2.1))
    for x, y in ((16.4, 4.6), (17.9, 4.5), (19.4, 4.7), (16.6, 1.6), (18.2, 1.5)):
        if rnd.random() < .85: load(x, y, 0, 'eps', rnd.uniform(-.12, .12), rnd)
    evaporator(18, 8.86, 2.2, 2, False, rnd)
    for x in (.8, 8.8, 15.8, 21.8): sensor(x, 8.82, 1.7)
    # loading bay
    for x in (23.3, 27.4):
        for dx in (-1.32, 1.32): box(x + dx, 0, 0, .16, .34, 2.5, dark, .03); box(x + dx, -.3, -.1, .24, .26, .7, rubber, .05)
        box(x, 0, 2.42, 2.8, .34, .2, steel, .03)
        for i in range(3): box(x, 0, 2.3 - i * .14, 2.4, .08, .135, panel, .015)
        for i in range(12): box(x - 1.1 + i * .2, -.05, .008, .11, .5, .006, paint if i % 2 else dark, 0)
    for x, y, k in ((22.4, 6.9, 'wrapped'), (23.9, 7.1, 'carton'), (28.8, 6.8, 'wrapped'), (28.6, 4.9, 'carton'), (22.3, 4.8, 'crate')):
        load(x, y, 0, k, rnd.uniform(-.15, .15), rnd)
    hand_pallet_truck(25.6, 4.0, .7)
    load(26.4, 4.7, .0, 'wrapped', .7, rnd)
    for x in (21.9, 25.6):
        box(x + 2, 3.0, .005, 3.0, .08, .002, paint, 0)
    for y in (1.0, 6.0): box(25.5, y, .005, 6.8, .08, .002, paint, 0)
    for y in (3.3, 6.0, 8.5): cyl((29.75, y, .45), .09, .9, yellow)
    for k in 'DEF':
        x0, y0, x1, y1 = ROOMS[k]
        box((x0 + x1) / 2, 3.0, .005, x1 - x0 - 1.4, .08, .002, paint, 0)
    plant_room(rnd)

# ------------------------------------------------------------------ light and camera
def area(name, loc, target, size, power, color=(1, 1, 1), size_y=None, spread=None):
    l = bpy.data.lights.new(name, 'AREA'); l.energy = power; l.color = color; l.size = size
    if size_y: l.shape = 'RECTANGLE'; l.size_y = size_y
    if spread: l.spread = spread
    o = bpy.data.objects.new(name, l); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    o.visible_camera = False
    return link(o)

def world(color, strength):
    w = bpy.data.worlds.new('w'); w.use_nodes = True; sc.world = w
    bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (*color, 1); bg.inputs[1].default_value = strength

def camera(target, az, el, dist, lens, fstop=None, focus=None):
    cam = bpy.data.cameras.new('cam'); cam.lens = lens; cam.sensor_width = 36
    cam.clip_start = .05; cam.clip_end = 1000
    a, e = math.radians(az), math.radians(el)
    o = bpy.data.objects.new('cam', cam)
    o.location = Vector(target) + Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))) * dist
    o.rotation_euler = (Vector(target) - o.location).to_track_quat('-Z', 'Y').to_euler()
    link(o); sc.camera = o
    if fstop:
        cam.dof.use_dof = True; cam.dof.aperture_fstop = fstop
        cam.dof.focus_distance = (Vector(focus or target) - o.location).length
    bpy.context.view_layer.update()
    return o

def render(name):
    sc.render.image_settings.file_format = 'PNG'
    sc.render.filepath = os.path.abspath(f'{OUT}/{name}.png')
    bpy.ops.render.render(write_still=True)

def room_lamps():
    out = {}
    for k, (x0, y0, x1, y1) in ROOMS.items():
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        out[k] = area('lamp ' + k, (cx, cy + .5, 3.7), (cx, cy + .5, 0), (x1 - x0) * .72, 1, size_y=(y1 - y0) * .72, spread=math.radians(105))
    return out

MODEL_CAM = dict(target=(15, 8.6, 0), az=-17, el=50, dist=150, lens=132)

def model_shot():
    building()
    lamps = room_lamps()
    cam = camera(**MODEL_CAM)
    if SHOT == 'model':
        world((.14, .17, .23), .38)
        bpy.ops.mesh.primitive_plane_add(size=400, location=(15, 9, -.755))
        ground = bpy.context.object; ground.is_shadow_catcher = True
        sc.render.film_transparent = True
        sc.render.image_settings.color_mode = 'RGBA'
        area('key', (-16, -8, 30), (13, 9, 0), 9, 25000, (1.0, .91, .80))
        area('rim', (44, 30, 14), (16, 9, 1), 24, 13000, (.5, .72, 1.0), size_y=3)
        area('fill', (30, -24, 18), (15, 8, 0), 30, 1500, (.82, .88, 1.0))
        for k, l in lamps.items(): l.data.energy = 90; l.data.color = (.8, .9, 1)
        render('model')
        meta = {'rooms': {}, 'plant': []}
        def proj(x, y, z):
            v = world_to_camera_view(sc, cam, Vector((x, y, z))); return [round(v.x, 5), round(1 - v.y, 5)]
        for k, (x0, y0, x1, y1) in ROOMS.items():
            corners = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
            meta['rooms'][k] = {'floor': [proj(x, y, 0) for x, y in corners], 'top': [proj(x, y, 2.3) for x, y in corners],
                                'label': proj((x0 + x1) / 2, y0 + (y1 - y0) * .34, 1.2)}
        x0, y0, x1, y1 = PLANT
        meta['plant'] = [proj(x, y, 0) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
        os.makedirs(OUT, exist_ok=True)
        json.dump(meta, open(f'{OUT}/model.json', 'w'))
    else:
        world((0, 0, 0), 0)
        for m in (lamp, led):
            m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0
        sc.view_settings.look = 'None'
        for k in ROOMS:
            for j, l in lamps.items(): l.data.energy = 620 * (ROOMS[j][2] - ROOMS[j][0]) / 8 if j == k else 0
            render(f'light-{k}')

def plant_shot():
    building()
    world((.012, .018, .03), 1)
    area('key', (20, 4, 8), (27, 12, .5), 4, 900, (1.0, .9, .78))
    area('rim', (31, 19, 4.5), (26, 12, 1), 7, 1500, (.45, .72, 1.0), size_y=.8)
    area('top', (26, 12, 7), (26, 12, 0), 5, 250, (.75, .85, 1))
    camera(target=(26.25, 11.55, .82), az=-30, el=31, dist=7.0, lens=72, fstop=.3, focus=(26.55, 10.85, .7))
    render('plant')

def jacket_shell(x0, x1, y, z, r, thick, seed):
    """A continuous lumpy sleeve of ice over a pipe, thinning to nothing at its start."""
    nx, na = int((x1 - x0) / .006), 110
    bm = bmesh.new(); rows = []
    for i in range(nx + 1):
        x = x0 + (x1 - x0) * i / nx
        grow = min(1, (x - x0) / .5)
        row = []
        for j in range(na):
            a = j / na * 6.2832
            n = Vector((0, math.cos(a), math.sin(a)))
            q = Vector((x, y, z)) + n * r
            big = mnoise.fractal(q * 11 + Vector((seed, 0, 0)), 1, 2, 4)
            fine = mnoise.noise(q * 62)
            edge = mnoise.fractal(q * 17, 1, 2, 3)
            t = thick * max(0, .55 + .75 * big + .35 * fine) * grow
            if grow < 1 and edge > grow * 1.2 - .5: t = 0
            sag = 1 + .5 * max(0, -n.z)
            row.append(bm.verts.new(q + n * (t * sag - .004)))
        rows.append(row)
    for a_, b_ in zip(rows, rows[1:]):
        for j in range(na):
            bm.faces.new((a_[j], a_[(j + 1) % na], b_[(j + 1) % na], b_[j]))
    return from_bm('jacket', bm, rime, True)

def needles(m):
    protos = []
    rnd = random.Random(9)
    for k in range(7):
        bm = bmesh.new()
        for b_ in range(9):
            d = Vector((rnd.uniform(-.8, .8), rnd.uniform(-.8, .8), rnd.uniform(.3, 1.2))).normalized()
            ln = rnd.uniform(1.2, 3.2)
            geo = bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=.22, radius2=.015, depth=ln)
            R = d.to_track_quat('Z', 'Y').to_matrix()
            for v in geo['verts']: v.co = R @ (v.co + Vector((0, 0, ln / 2)))
        protos.append(from_bm('needle', bm, m, False))
    return protos

def frost_shot():
    """Three rimed refrigerant pipes through a fin pack, close enough to count the crystals."""
    rnd = random.Random(3)
    wallm = mat('dim panel', (.035, .06, .085), .35, rvary=.1)
    box(0, 2.2, -2, 12, .1, 5, wallm, 0)
    for i in range(52):
        box(-2.6 + i * .085, .55, -.95, .008, .8, 2.3, alu, .002)
    pipes = ((.36, -.02, .105, .05, .045), (-.02, .05, .13, -.75, .065), (-.45, -.01, .085, -2.6, .04))
    spikes = needles(frostm('needle ice', (.86, .91, .97), .006, .3))
    for k, (z, y, r, x0, th) in enumerate(pipes):
        pipe([(-3, y, z), (3, y, z)], r, copper)
        inst(jacket_shell(max(x0, -1.7), 2.6, y, z, r, th, k * 13.7), (0, 0, 0))
        for _ in range(int((2.6 - max(x0, -1.7)) * 2100)):
            x = rnd.uniform(max(x0, -1.7), 2.6); a = rnd.random() * 6.2832
            n = Vector((0, math.cos(a), math.sin(a)))
            grow = min(1, (x - max(x0, -1.7)) / .5)
            q = Vector((x, y, z)) + n * r
            big = mnoise.fractal(q * 11 + Vector((k * 13.7, 0, 0)), 1, 2, 4)
            p = Vector((x, y, z)) + n * (r + th * max(0, .55 + .75 * big) * grow - .008)
            sz = rnd.uniform(.002, .0095) * (.35 + grow) * (1.7 if rnd.random() < .03 else 1)
            o = inst(rnd.choice(spikes), p, scale=(sz, sz, sz))
            d = n + Vector((rnd.uniform(-.7, .7), rnd.uniform(-.4, .4), rnd.uniform(-.4, .4)))
            o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('Z', 'Y')
        frost_on_segment((x0 - .3, y, z), (max(x0, -1.7) + .25, y, z), r, 500, .0045, rnd)
    ice = mat('clear ice', (.82, .92, 1), .08, bump=.004, bscale=40)
    b_ = ice.node_tree.nodes['Principled BSDF']; b_.inputs['Transmission Weight'].default_value = .92; b_.inputs['IOR'].default_value = 1.31
    for _ in range(34):
        x = rnd.uniform(-.5, 1.9); ln = rnd.uniform(.03, .13) * (2.1 if rnd.random() < .15 else 1)
        bm = bmesh.new(); seg = 14; rings = []
        base = rnd.uniform(.009, .019); yy = .03 + rnd.uniform(-.04, .03)
        for i in range(13):
            t = i / 12
            rr = base * (1 - t) ** .8 * (1 + .25 * math.sin(t * 17 + x * 40)) + .0018
            rings.append([bm.verts.new((x + rr * math.cos(j / seg * 6.2832) + .004 * math.sin(t * 9 + x), yy + rr * math.sin(j / seg * 6.2832), -.185 - ln * t)) for j in range(seg)])
        for a_, c_ in zip(rings, rings[1:]):
            for j in range(seg): bm.faces.new((a_[j], a_[(j + 1) % seg], c_[(j + 1) % seg], c_[j]))
        bm.faces.new(rings[-1])
        inst(from_bm('icicle', bm, ice, True), (0, 0, 0))
    pipe([(-.95, -.02, .36), (-.95, -.02, .95), (-.95, .5, .95)], .05, copper)
    cyl((-.95, -.02, .36), .13, .17, brass, (0, math.pi / 2, 0), seg=6, bevel=.012)
    world((.02, .035, .06), 1)
    area('key', (-1.8, -2.0, 2.2), (0, 0, 0), 1.0, 135, (1.0, .93, .84))
    area('rim', (2.4, .7, 1.2), (.2, 0, 0), .35, 130, (.45, .75, 1.0), size_y=2.2)
    area('under', (.6, -.7, -1.3), (0, 0, -.1), 1.6, 28, (.4, .7, 1.0))
    area('back', (-.4, 1.7, -.3), (0, 2.2, -.3), 1.4, 55, (.3, .65, 1.0))
    area('through', (.6, 1.2, -.3), (.4, 0, -.25), .9, 30, (.55, .8, 1.0))
    camera(target=(-.06, 0, -.02), az=-24, el=9, dist=3.1, lens=85, fstop=.45, focus=(-.02, -.12, 0))
    render('frost')

def round_slab(half, r, z0, z1, m, bevel):
    bm = bmesh.new(); ring = []
    for cx, cy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for i in range(10):
            a = math.radians(a0 + i * 10)
            ring.append((cx * (half - r) + r * math.cos(a), cy * (half - r) + r * math.sin(a)))
    lo = [bm.verts.new((x, y, z0)) for x, y in ring]; hi = [bm.verts.new((x, y, z1)) for x, y in ring]
    bm.faces.new(hi); bm.faces.new(lo)
    for i in range(len(ring)): bm.faces.new((lo[i], lo[(i + 1) % len(ring)], hi[(i + 1) % len(ring)], hi[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    top = [e for e in bm.edges if all(abs(v.co.z - z1) < 1e-6 for v in e.verts)]
    bmesh.ops.bevel(bm, geom=top, offset=bevel, segments=4, affect='EDGES', profile=.6)
    return inst(from_bm('slab', bm, m, True), (0, 0, 0))

def panel_shot():
    """One insulated panel seen square on, used as a nine-slice frame. 192 css px wide, 1 unit = 1 px."""
    for name, sheet, seal, capc in (('panel-dark', (.0052, .0085, .0145), (.011, .014, .019), (.035, .048, .068)),
                                    ('panel-light', (.72, .76, .81), (.075, .085, .1), (.45, .49, .55))):
        for o in list(sc.collection.objects): bpy.data.objects.remove(o)
        MESHES.clear()
        round_slab(95, 8, 0, 3.6, mat(name + 'seal', seal, .5, rvary=.06), 2.2)
        round_slab(90.6, 5, 3.0, 5.2, mat(name + 'sheet', sheet, .42), 1.1)
        capm = mat(name + 'cap', capc, .34)
        for x in (-83, 83):
            for y in (-83, 83):
                cyl((x, y, 5.5), 3.4, 1.0, capm, bevel=.45)
                cyl((x, y, 6.05), 1.25, .1, dark, seg=6, bevel=0)
        sc.render.film_transparent = True; sc.render.image_settings.color_mode = 'RGBA'
        sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'
        world((1, 1, 1) if 'light' in name else (.45, .65, 1), .8 if 'light' in name else .4)
        area('key', (-160, 190, 220), (0, 0, 0), 120, 480000 if 'light' in name else 240000, (1, .97, .94))
        cam = camera((0, 0, 0), 0, 90, 600, 50); cam.data.type = 'ORTHO'; cam.data.ortho_scale = 192
        render(name)

os.makedirs(OUT, exist_ok=True)
{'panel': panel_shot, 'model': model_shot, 'lights': model_shot, 'plant': plant_shot, 'frost': frost_shot}[SHOT]()
