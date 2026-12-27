"""Oddwell Seven: an invented speaker that comes apart with one screwdriver. Cycles source for every picture.

  python scene.py --shot hero --finish tomato --out renders          one still (add --w --h --spp to draft)
  python scene.py --shot seq  --frames all --out renders             the exploded-view sequence
  python scene.py --pack renders                                     PNG renders to the WebP files in images/

Shots: hero, herotall, seq, seqtall, grille, dial, room, flat, flattall. 1 unit = 100 mm.
"""
import bpy, bmesh, math, sys, os, json, random
from mathutils import Vector, Matrix, noise as mnoise
from bpy_extras.object_utils import world_to_camera_view

argv = sys.argv[1:]
def arg(n, d):
    return type(d)(argv[argv.index('--' + n) + 1]) if '--' + n in argv else d
HERE = os.path.dirname(os.path.abspath(__file__))
SEQ_N, TALL_N = 40, 30
FINISH = {'tomato': (.70, .060, .022), 'saffron': (.82, .39, .012), 'chalk': (.66, .62, .53), 'graphite': (.050, .054, .060)}
COBALT = (.012, .045, .42)

# ------------------------------------------------------------------ packing
def pack(src):
    from PIL import Image
    import numpy as np
    out = os.path.join(HERE, 'images'); os.makedirs(out, exist_ok=True)
    def save(png, name, w, q):
        im = Image.open(png).convert('RGB')
        if w < im.width: im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
        im.save(os.path.join(out, name + '.webp'), 'WEBP', quality=q, method=6)
    for f in FINISH:
        save(f'{src}/hero-{f}.png', f'hero-{f}', 1600, 74); save(f'{src}/hero-{f}.png', f'hero-{f}-s', 960, 70)
        save(f'{src}/herotall-{f}.png', f'tall-{f}', 720, 70)
    for n, w, s, q in (('grille', 1400, 700, 70), ('dial', 1000, 560, 74), ('room', 1500, 720, 72), ('flat', 1600, 960, 74)):
        save(f'{src}/{n}.png', n, w, q); save(f'{src}/{n}.png', n + '-s', s, q - 4)
    save(f'{src}/flattall.png', 'flat-tall', 720, 72)
    for i in range(SEQ_N): save(f'{src}/seq-{i:02d}.png', f'seq-{i:02d}', 1440, 62)
    for i in range(TALL_N): save(f'{src}/seqtall-{i:02d}.png', f'seq-t-{i:02d}', 720, 62)
    total = sum(os.path.getsize(os.path.join(out, f)) for f in os.listdir(out))
    print('images', len(os.listdir(out)), 'files', round(total / 1024), 'KB')

if '--pack' in argv:
    pack(argv[argv.index('--pack') + 1]); sys.exit()

SHOT = arg('shot', 'hero'); FIN = arg('finish', 'tomato'); OUT = arg('out', 'renders'); FRAMES = arg('frames', 'all')
SIZE = {'hero': (1600, 1000), 'herotall': (720, 1280), 'seq': (1440, 900), 'seqtall': (720, 1280), 'grille': (1400, 930), 'dial': (1000, 1150),
        'room': (1500, 1000), 'flat': (1600, 1060), 'flattall': (720, 1270)}[SHOT]
W, H = arg('w', SIZE[0]), arg('h', SIZE[1]); SPP = arg('spp', 56)
random.seed(7)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; c = sc.cycles
c.device = 'CPU'; c.samples = SPP; c.use_adaptive_sampling = True; c.adaptive_threshold = .025
c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 6; c.sample_clamp_indirect = 4
c.caustics_reflective = False; c.caustics_refractive = False
sc.render.resolution_x, sc.render.resolution_y = W, H
sc.render.use_persistent_data = True
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - Medium High Contrast'

# ------------------------------------------------------------------ materials
def mat(name, color, rough=.5, metal=0.0, bump=0.0, bscale=30, vary=0.0, rvary=0.0, coat=0.0, stretch=(1, 1, 1)):
    """Principled with two sizes of noise: in the colour, in the shine and in the surface."""
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .15
    tc = t.nodes.new('ShaderNodeTexCoord'); mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch
    t.links.new(tc.outputs['Object'], mp.inputs[0])
    def noise(scale, detail=5):
        n = t.nodes.new('ShaderNodeTexNoise'); t.links.new(mp.outputs[0], n.inputs['Vector'])
        n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; return n.outputs[0]
    def remap(src, lo, hi):
        r = t.nodes.new('ShaderNodeMapRange'); t.links.new(src, r.inputs[0])
        r.inputs[1].default_value = .3; r.inputs[2].default_value = .7; r.inputs[3].default_value = lo; r.inputs[4].default_value = hi
        return r.outputs[0]
    if vary:
        mix = t.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'
        t.links.new(remap(noise(2.3), 0, 1), mix.inputs[0])
        mix.inputs[6].default_value = (*[x * (1 - vary) for x in color], 1); mix.inputs[7].default_value = (*[min(1, x * (1 + vary)) for x in color], 1)
        t.links.new(mix.outputs[2], b.inputs['Base Color'])
    if rvary:
        t.links.new(remap(noise(4.7), max(.02, rough - rvary), min(1, rough + rvary)), b.inputs['Roughness'])
    if bump:
        bp = t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 1; bp.inputs['Distance'].default_value = bump
        t.links.new(noise(bscale, 2), bp.inputs['Height']); t.links.new(bp.outputs[0], b.inputs['Normal'])
    return m

def wood(name, dark, light, along=(1, 1, 1), rough=.42):
    """Grain from a stretched noise field, used for both colour and pores."""
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']
    tc = t.nodes.new('ShaderNodeTexCoord'); mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = along
    t.links.new(tc.outputs['Object'], mp.inputs[0])
    n = t.nodes.new('ShaderNodeTexNoise'); t.links.new(mp.outputs[0], n.inputs['Vector'])
    n.inputs['Scale'].default_value = 3.2; n.inputs['Detail'].default_value = 8; n.inputs['Roughness'].default_value = .68; n.inputs['Distortion'].default_value = .6
    r = t.nodes.new('ShaderNodeValToRGB'); t.links.new(n.outputs[0], r.inputs[0]); e = r.color_ramp.elements
    e[0].position = .36; e[0].color = (*dark, 1); e[1].position = .64; e[1].color = (*light, 1)
    mid = e.new(.47); mid.color = (*[(a + 2 * q) / 3 for a, q in zip(dark, light)], 1); streak = e.new(.52); streak.color = (*[(a * 1.4 + q) / 2.4 for a, q in zip(dark, light)], 1)
    t.links.new(r.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = rough
    bp = t.nodes.new('ShaderNodeBump'); bp.inputs['Distance'].default_value = .004
    t.links.new(n.outputs[0], bp.inputs['Height']); t.links.new(bp.outputs[0], b.inputs['Normal'])
    return m

col = FINISH[FIN]
paint = mat('powder', col, .35, bump=.0011, bscale=150, vary=.05, rvary=.07)
alu = mat('alu', (.56, .54, .51), .30, 1, bump=.0004, bscale=90, rvary=.10, stretch=(1, 9, 1))
alur = mat('alu turned', (.68, .64, .58), .30, 1, bump=.00025, bscale=260, rvary=.035)
brass = mat('brass', (.78, .53, .19), .27, 1, bump=.0004, bscale=80, vary=.14, rvary=.11)
steel = mat('steel', (.38, .38, .39), .33, 1, bump=.0004, bscale=120, rvary=.10)
dark = mat('dark', (.008, .008, .009), .55)
rubber = mat('rubber', (.014, .014, .015), .48, bump=.0012, bscale=90, rvary=.08)
paper = mat('cone paper', (.105, .092, .078), .66, bump=.005, bscale=48, vary=.3)
cell = mat('cell wrap', (.028, .030, .034), .34, bump=.0005, bscale=40, coat=.3, rvary=.08)
label = mat('label', (.66, .63, .55), .6, bump=.0006, bscale=200)
ink = mat('ink', (.02, .02, .022), .5)
def fine_oak():
    m = bpy.data.materials.new('oak'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']
    tc = t.nodes.new('ShaderNodeTexCoord')
    def grain(scale, detail):
        mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = scale; t.links.new(tc.outputs['Object'], mp.inputs[0])
        n = t.nodes.new('ShaderNodeTexNoise'); t.links.new(mp.outputs[0], n.inputs['Vector'])
        n.inputs['Scale'].default_value = 1; n.inputs['Detail'].default_value = detail; return n.outputs[0]
    def mul(a, b_, k):
        x = t.nodes.new('ShaderNodeMix'); x.data_type = 'FLOAT'; x.inputs[0].default_value = k
        t.links.new(a, x.inputs[2]); t.links.new(b_, x.inputs[3]); return x.outputs[0]
    lines = grain((.05, 1.0, 52), 1.0); pores = grain((9, 90, 210), 1); broad = grain((.1, .6, 9), 2)
    v = mul(mul(lines, pores, .22), broad, .26)
    r_ = t.nodes.new('ShaderNodeValToRGB'); t.links.new(v, r_.inputs[0]); e = r_.color_ramp.elements
    e[0].position = .39; e[0].color = (.165, .100, .037, 1); e[1].position = .61; e[1].color = (.450, .312, .130, 1)
    mid = e.new(.50); mid.color = (.310, .202, .082, 1)
    t.links.new(r_.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .46
    bp = t.nodes.new('ShaderNodeBump'); bp.inputs['Distance'].default_value = .0022
    t.links.new(pores, bp.inputs['Height']); t.links.new(bp.outputs[0], b.inputs['Normal'])
    return m
oak = fine_oak()
red = mat('red lead', (.45, .02, .012), .45, bump=.0004, bscale=100)

# ------------------------------------------------------------------ geometry
def obj(name, bm, m, parent=None, smooth=35, bevel=0.0):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(m)
    for p in me.polygons: p.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(smooth))
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
    if parent: o.parent = parent
    if bevel:
        md = o.modifiers.new('bevel', 'BEVEL'); md.width = bevel; md.segments = 3; md.limit_method = 'ANGLE'; md.angle_limit = math.radians(34)
    return o

def loft(rings, cap=False, closed=False):
    bm = bmesh.new(); vs = [[bm.verts.new(p) for p in r] for r in rings]
    pairs = list(zip(vs, vs[1:])) + ([(vs[-1], vs[0])] if closed else [])
    for a, b in pairs:
        for i in range(len(a)):
            bm.faces.new((a[i], a[(i + 1) % len(a)], b[(i + 1) % len(b)], b[i]))
    if cap:
        for r in (vs[0], vs[-1]): bm.faces.new(r)
    return bm

def lathe_y(prof, m, name, parent=None, seg=128, smooth=35, bevel=0.0, closed=True):
    """Profile of (y, r) turned about the Y axis, which is the speaker's front-to-back axis."""
    rings = [[(r * math.cos(2 * math.pi * j / seg), y, r * math.sin(2 * math.pi * j / seg)) for j in range(seg)] for y, r in prof]
    return obj(name, loft(rings, closed=closed), m, parent, smooth, bevel)

def lathe_z(prof, m, name, parent=None, seg=96, smooth=35, bevel=0.0, closed=False, cap=False):
    rings = [[(r * math.cos(2 * math.pi * j / seg), r * math.sin(2 * math.pi * j / seg), z) for j in range(seg)] for z, r in prof]
    return obj(name, loft(rings, cap=cap, closed=closed), m, parent, smooth, bevel)

def box(name, sx, sy, sz, m, parent=None, loc=(0, 0, 0), bevel=.02):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    o = obj(name, bm, m, parent, 30, bevel); o.location = loc; return o

def text(s, size, m, parent, loc, rot, align='CENTER'):
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = s; cu.size = size; cu.align_x = align; cu.align_y = 'CENTER'; cu.extrude = .0012
    o = bpy.data.objects.new('t', cu); sc.collection.objects.link(o); cu.materials.append(m)
    o.parent = parent; o.location = loc; o.rotation_euler = rot; return o

def empty(name, loc=(0, 0, 0), parent=None):
    o = bpy.data.objects.new(name, None); sc.collection.objects.link(o); o.location = loc; o.parent = parent; return o

# ------------------------------------------------------------------ the speaker
R, CZ = .80, .97                       # drum radius and height of its axis

def screw(parent, loc, axis='-y', r=.066, m=brass):
    """Pan-head cross screw: the only fixing in the product."""
    e = empty('screw', loc, parent)
    head = lathe_z([(-.022, r * .93), (-.006, r), (.008, r * .93), (.019, r * .68), (.024, r * .2)], m, 'head', e, 48, 40, cap=True)
    cutter = bmesh.new()
    for sx, sy in ((r * 1.25, r * .25), (r * .25, r * 1.25)):
        mtx = Matrix.Translation((0, 0, .022)) @ Matrix.Diagonal((sx, sy, .040, 1))
        bmesh.ops.create_cube(cutter, size=1, matrix=mtx)
    cm = bpy.data.meshes.new('x'); cutter.to_mesh(cm); cutter.free()
    cut = bpy.data.objects.new('cut', cm); sc.collection.objects.link(cut); cut.parent = e; cut.hide_render = True; cut.hide_viewport = True
    md = head.modifiers.new('cross', 'BOOLEAN'); md.operation = 'DIFFERENCE'; md.object = cut; md.solver = 'EXACT'; md.use_self = True
    lathe_z([(-.17, .004), (-.15, r * .36), (-.022, r * .36)], steel, 'shank', e, 20, cap=True)
    for i in range(7):
        lathe_z([(-.14 + i * .017, r * .36), (-.134 + i * .017, r * .5), (-.128 + i * .017, r * .36)], steel, 'thread', e, 20, 20)
    e.rotation_euler = (math.pi / 2, 0, 0) if axis == '-y' else (0, 0, 0)
    return e

def grille(parent):
    """Real perforated sheet: a hex grid of punched cells, domed, then given thickness."""
    pitch, hole, Rg = .058, .0212, .648
    bm = bmesh.new()
    dome = lambda x, z: -.070 * max(0, 1 - (x * x + z * z) / (Rg * Rg)) ** .8
    ny = int(Rg / (pitch * .866)) + 1; nx = int(Rg / pitch) + 1
    for row in range(-ny, ny + 1):
        for k in range(-nx - 1, nx + 1):
            cx = (k + .5 * (row & 1)) * pitch; cz = row * pitch * .866
            if math.hypot(cx, cz) > Rg - pitch * .3: continue
            plain = math.hypot(cx, cz) > .575
            hexr = pitch / math.sqrt(3)
            outer, inner = [], []
            for s in range(6):
                a0 = math.pi / 6 + s * math.pi / 3; a1 = a0 + math.pi / 3
                for u in (0, 1 / 3, 2 / 3):
                    px = cx + hexr * ((1 - u) * math.cos(a0) + u * math.cos(a1)); pz = cz + hexr * ((1 - u) * math.sin(a0) + u * math.sin(a1))
                    outer.append(bm.verts.new((px, dome(px, pz), pz)))
                    if not plain:
                        a = a0 + u * math.pi / 3
                        ix, iz = cx + hole * math.cos(a), cz + hole * math.sin(a)
                        inner.append(bm.verts.new((ix, dome(ix, iz), iz)))
            if plain:
                bm.faces.new(outer)
            else:
                for i in range(18):
                    j = (i + 1) % 18
                    bm.faces.new((outer[i], outer[j], inner[j], inner[i]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0005)
    o = obj('grille', bm, paint, parent, 50)
    md = o.modifiers.new('thick', 'SOLIDIFY'); md.thickness = .016; md.offset = 0
    bv = o.modifiers.new('punched edge', 'BEVEL'); bv.width = .0042; bv.segments = 2; bv.limit_method = 'ANGLE'; bv.angle_limit = math.radians(50)
    lathe_y([(-.014, .636), (-.016, .652), (-.008, .664), (.012, .664), (.016, .650), (.010, .636)], paint, 'grille hem', parent)

def clamp_ring(parent, screws):
    lathe_y([(.02, .625), (-.030, .625), (-.052, .640), (-.058, .660), (-.058, .768), (-.050, .786), (-.028, .794), (.02, .794)], alur, 'ring', parent, 160, 30, .004)
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2
        x, z = .715 * math.cos(a), .715 * math.sin(a)
        lathe_y([(-.0595, .070), (-.0603, .072), (-.0595, .076), (-.055, .070)], steel, 'seat', parent, 40).location = (x, 0, z)
        s = screw(screws, (x, -.076, z)); s.rotation_euler = (math.pi / 2, random.uniform(-.8, .8), 0)

def cone(parent):
    lathe_y([(.000, .665), (-.012, .645), (.000, .625), (.03, .625), (.03, .665)], steel, 'basket rim', parent, 128, 30, .003)
    roll = [(-.040 * math.sin(math.pi * i / 10), .615 - .085 * i / 10) for i in range(11)]
    lathe_y(roll + [(.012, .530), (.012, .615)], rubber, 'surround', parent)
    prof = [(.008 + .185 * (i / 14) ** .82, .532 - .372 * (i / 14)) for i in range(15)]
    lathe_y(prof + [(y + .012, r) for y, r in prof[::-1]], paper, 'cone', parent, 128, 50)
    for k in range(3):
        rr = .46 - k * .09; yy = .008 + .185 * ((.532 - rr) / .372) ** .82
        lathe_y([(yy, rr + .006), (yy - .006, rr), (yy, rr - .006)], paper, 'rib', parent)
    cap = [(.075 + .1 * (1 - math.cos(math.pi / 2 * i / 10)), .185 * math.sin(math.pi / 2 * i / 10) + .001) for i in range(11)]
    lathe_y(cap + [(.19, .180)], rubber, 'dust cap', parent, 96, 50, closed=False)
    for i in range(6):
        a = i * math.pi / 3 + .2
        o = box('spoke', .36, .03, .05, steel, parent, (math.cos(a) * .43, .20, math.sin(a) * .43), .008)
        o.rotation_euler = (0, -a, 0)
    lathe_y([(.19, .10), (.19, .30), (.205, .325), (.30, .325), (.315, .30), (.315, .10)], steel, 'magnet plate', parent, 96, 30, .006)
    lathe_y([(.315, .10), (.315, .29), (.33, .30), (.40, .30), (.415, .28), (.415, .10)], dark, 'ferrite', parent, 96, 30, .006)
    lathe_y([(.415, .001), (.415, .25), (.445, .24), (.455, .06), (.455, .001)], steel, 'back plate', parent, 96, 30, .006, closed=False)

def body(parent):
    """Open-fronted powder-coated drum, turned from one piece, with a battery hatch at the back."""
    lathe_y([(.02, .690), (.012, .760), (.022, .790), (.045, .800), (.90, .800), (.945, .792), (.975, .770), (.995, .730), (1.0, .640), (1.0, .002),
             (.955, .002), (.955, .66), (.93, .715), (.07, .718), (.05, .690)], paint, 'drum', parent, 180, 30, 0, closed=False)
    lathe_y([(.928, .71), (.928, .002)], dark, 'liner', parent, 96, closed=False)
    lathe_y([(.855, .8), (.855, .804), (.862, .804), (.862, .8)], dark, 'seam', parent, 180)
    lathe_y([(1.0, .355), (1.014, .345), (1.018, .325), (1.018, .002)], alur, 'hatch', parent, 96, 30, closed=False)
    for x in (-.26, .26):
        s = screw(parent, (x, 1.034, 0)); s.rotation_euler = (-math.pi / 2, .4 * x, 0)
    text('ODDWELL SEVEN\nREPAIR, DO NOT REPLACE', .040, ink, parent, (0, 1.0195, -.10), (math.pi / 2, 0, math.pi))
    lathe_z([(.780, .262), (.812, .262), (.822, .250), (.823, .002)], alur, 'dial seat', parent, 96, 30, cap=False).location.y = .46

def dial(parent):
    """Turned brass with a diamond knurl cut as geometry."""
    R0, h, n = .225, .20, 58
    seg, rows = n * 12, 84
    rings = []
    for i in range(rows + 1):
        z = h * i / rows; r = []
        end = min(1, min(z, h - z) / .016)
        for j in range(seg):
            a = 2 * math.pi * j / seg
            tri = lambda v: abs((v % 1) - .5) * 2
            tw = z * 14.5
            k = min(tri(a * n / (2 * math.pi) + tw), tri(a * n / (2 * math.pi) - tw))
            rr = R0 - .0115 * (1 - k) * end
            r.append((rr * math.cos(a), rr * math.sin(a), z))
        rings.append(r)
    obj('knurl', loft(rings), brass, parent, 20)
    top = [(h, R0), (h + .014, R0 - .004), (h + .024, R0 - .018)]
    for k in range(1, 40):
        rr = (R0 - .022) * (1 - k / 40)
        top.append((h + .024 + .0007 * (k % 2) - (.006 if rr < .075 else 0), max(rr, .001)))
    lathe_z(top, brass, 'cap', parent, 128, 30)
    lathe_z([(-.026, .002), (-.026, .20), (-.012, .212), (0, R0)], brass, 'foot', parent, 96)
    box('mark', .019, .085, .008, red, parent, (0, -.135, h + .0245), .003)

def battery(parent):
    lathe_y([(-.30, .001), (-.30, .30), (-.285, .325), (.245, .325), (.262, .30), (.262, .001)], cell, 'pack', parent, 96, 30, .006, closed=False)
    lathe_y([(-.20, .3262), (-.20, .328), (.12, .328), (.12, .3262)], label, 'band', parent, 96)
    lathe_y([(.262, .09), (.29, .085), (.295, .001)], brass, 'contact', parent, 48, closed=False)
    lathe_y([(-.335, .001), (-.335, .14), (-.30, .15)], alur, 'front cap', parent, 64, closed=False)
    a = math.radians(32); e = empty('lbl', (0, -.04, 0), parent); e.rotation_euler = (0, a, 0)
    text('BATTERY 18 Wh\nsample part OW7-B', .042, ink, e, (-.3295, 0, 0), (math.pi / 2, 0, -math.pi / 2))

def base(parent):
    """Oiled oak cradle cut to the drum's radius."""
    pts = [(-.66, 0), (.66, 0)]
    a0 = math.asin((.56 - CZ) / .806)
    xe = .806 * math.cos(a0)
    pts += [(.70, .50)]
    pts += [(xe, .56)]
    for i in range(1, 36):
        x = xe - 2 * xe * i / 36
        pts.append((x, CZ - math.sqrt(.806 ** 2 - x * x)))
    pts += [(-xe, .56), (-.70, .50)]
    bm = bmesh.new()
    front = [bm.verts.new((x, .10, z)) for x, z in pts]; back = [bm.verts.new((x, .84, z)) for x, z in pts]
    bm.faces.new(front); bm.faces.new(back[::-1])
    for i in range(len(pts)):
        j = (i + 1) % len(pts); bm.faces.new((front[i], back[i], back[j], front[j]))
    obj('cradle', bm, oak, parent, 40, .022)
    box('foot', 1.18, .60, .025, rubber, parent, (0, .47, -.004), .008)
    screw(parent, (-.55, .092, .16)); screw(parent, (.55, .092, .16))

def speaker():
    """Returns the movable groups, each with its resting place."""
    root = empty('root')
    g = {}
    for n, loc in (('grille', (0, -.004, CZ)), ('screws', (0, 0, CZ)), ('ring', (0, 0, CZ)), ('cone', (0, .045, CZ)), ('body', (0, 0, CZ)),
                   ('dial', (0, .46, CZ + .852)), ('battery', (0, .64, CZ)), ('base', (0, 0, 0))):
        g[n] = empty(n, loc, root)
    grille(g['grille']); clamp_ring(g['ring'], g['screws']); cone(g['cone']); body(g['body']); dial(g['dial']); battery(g['battery']); base(g['base'])
    return root, g

def screwdriver(parent_loc, rot_z=0.0):
    e = empty('driver', parent_loc); e.rotation_euler = (0, 0, rot_z)
    hw = wood('beech', (.30, .14, .055), (.66, .40, .19), (1.2, 9, 9), .33)
    lathe_y([(-.62, .002), (-.62, .07), (-.59, .105), (-.50, .118), (-.30, .10), (-.14, .082), (-.06, .088), (-.05, .075)], hw, 'handle', e, 64, 40, closed=False)
    lathe_y([(-.07, .076), (-.06, .080), (.05, .072), (.06, .045), (.06, .002)], brass, 'ferrule', e, 64, 30, closed=False)
    lathe_y([(.05, .034), (.56, .034), (.66, .006), (.665, .001)], steel, 'shaft', e, 32, closed=False)
    for i in range(4):
        o = box('flute', .012, .10, .05, steel, e, (0, .60, 0), .003); o.rotation_euler = (0, i * math.pi / 2 + .4, 0)
        o.location = (.014 * math.sin(i * math.pi / 2 + .4), .585, .014 * math.cos(i * math.pi / 2 + .4)); o.scale = (1, 1, .5)
    return e

# ------------------------------------------------------------------ light and set
def look(o, target):
    o.rotation_euler = (Vector(target) - o.location).to_track_quat('-Z', 'Y').to_euler()

def area(name, loc, target, sx, sy, power, color=(1, 1, 1)):
    li = bpy.data.lights.new(name, 'AREA'); li.shape = 'RECTANGLE'; li.size = sx; li.size_y = sy; li.energy = power; li.color = color
    o = bpy.data.objects.new(name, li); sc.collection.objects.link(o); o.location = loc; look(o, target); o.visible_camera = False; return o

def world(color, strength):
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (*color, 1); bg.inputs[1].default_value = strength

def sweep(m, back=4.0, radius=2.6, width=200):
    """Seamless paper: floor that curves up into the wall."""
    prof = [(-30, 0), (back - radius, 0)] + [(back - radius + radius * math.sin(a), radius - radius * math.cos(a)) for a in (math.pi / 2 * i / 24 for i in range(1, 25))] + [(back, 20)]
    bm = bmesh.new()
    a = [bm.verts.new((-width / 2, y, z - .02)) for y, z in prof]; b = [bm.verts.new((width / 2, y, z - .02)) for y, z in prof]
    for i in range(len(prof) - 1): bm.faces.new((a[i], b[i], b[i + 1], a[i + 1]))
    return obj('sweep', bm, m, None, 80)

def studio(floor=COBALT, k=1.0):
    fm = mat('seamless', floor, .72, bump=.0015, bscale=55, vary=.04)
    fm.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = .2
    world((.30, .36, .55), .18)
    area('softbox', (-3.9, -.5, 3.9), (0, .3, .7), 1.6, 1.6, 340 * k, (1, .95, .88))
    area('strip', (3.6, 1.6, 2.2), (0, .3, 1.0), .35, 3.4, 115 * k, (.80, .88, 1))
    area('fill', (.4, -4.6, 2.0), (0, 0, .9), 2.5, .8, 24 * k, (1, .97, .93))
    area('top', (.4, .4, 4.4), (0, .4, 1), 1.6, 1.0, 40 * k)
    area('paper glow', (-1.2, 1.6, 3.4), (.3, 4.0, .9), 1.0, 1.0, 62 * k, (.85, .9, 1))
    return fm

cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
cam.sensor_width = 36
def aim(target, az, el, dist, lens, fstop=None, focus=None, shift=(0, 0)):
    """Azimuth from the front (positive to the right), elevation, distance."""
    a, e = math.radians(az), math.radians(el)
    t = Vector(target)
    co.location = t + Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))) * dist
    look(co, t); cam.lens = lens; cam.shift_x, cam.shift_y = shift
    cam.dof.use_dof = fstop is not None
    if fstop:
        cam.dof.aperture_fstop = fstop; cam.dof.focus_distance = (Vector(focus or target) - co.location).length

def render(path):
    sc.render.filepath = os.path.abspath(path); sc.render.image_settings.file_format = 'PNG'
    bpy.ops.render.render(write_still=True)

os.makedirs(OUT, exist_ok=True)
# Scale note: f-numbers are chosen for a 100 mm unit, so they read lower than on a real lens.

# ------------------------------------------------------------------ shots
ease = lambda t: (lambda x: x * x * (3 - 2 * x))(max(0, min(1, t)))
lerp = lambda a, b, t: tuple(x + (y - x) * t for x, y in zip(a, b))

# (start, end, offset): each part leaves in the order a repairer would take it off
WIDE_MOVE = {'screws': (.00, .42, (0, -2.75, 0)), 'grille': (.10, .60, (0, -2.05, 0)), 'ring': (.20, .70, (0, -1.38, 0)),
             'cone': (.30, .80, (0, -.66, 0)), 'dial': (.40, .84, (0, 0, .34)), 'battery': (.48, .94, (0, 1.28, 0)),
             'body': (.56, 1.0, (0, 0, 0)), 'base': (.56, 1.0, (0, 0, 0))}
# portrait screens: a steep diagonal, front parts climbing to the top, the cradle left on the floor
TALL_MOVE = {'screws': (.00, .42, (0, -1.6, 3.25)), 'grille': (.10, .60, (0, -1.4, 2.55)), 'ring': (.20, .70, (0, -.92, 1.62)),
             'cone': (.30, .80, (0, -.42, .70)), 'dial': (.40, .84, (-.80, .20, 1.15)), 'battery': (.48, .94, (-.75, .95, -1.05)),
             'body': (.56, 1.0, (0, 0, 0)), 'base': (.56, 1.0, (0, 0, 0))}

def frame_at(p, tall):
    """Camera for progress p. At p = 0 it is exactly the hero picture."""
    q = ease((p - .02) / .93)
    if tall:
        aim(lerp((0, .35, 1.0), (0, -.1, 3.12), q), -30 - 3 * q, 13, 11.6 + 9.2 * q, 85, .5 + .8 * q, (-.3, -.05, 1.1) if q < .001 else lerp((-.3, -.05, 1.1), (0, -.2, 3.1), q), (0, -.17 + .165 * q))
    else:
        aim(lerp((0, .35, .98), (0, -.62, 1.40), q), -33 - 20 * q, 13 + 2 * q, 9.6 + 6.0 * q, 85, .5 + .8 * q, lerp((-.3, -.05, 1.1), (0, 0, 1.4), q), (-.175 * (1 - q), .02 * (1 - q)))

if SHOT in ('hero', 'herotall'):
    speaker(); sweep(studio()); frame_at(0, SHOT == 'herotall')
    render(f'{OUT}/{SHOT}-{FIN}.png')

elif SHOT in ('seq', 'seqtall'):
    tall = SHOT == 'seqtall'; n_frames = TALL_N if tall else SEQ_N
    root, g = speaker(); sweep(studio())
    rest = {n: o.location.copy() for n, o in g.items()}
    MOVE = TALL_MOVE if tall else WIDE_MOVE
    lift_by = 1.5 if tall else .40
    anchors = {'grille': (0, -.06, .66), 'screws': (.51, -.08, .51), 'ring': (0, -.03, -.79), 'cone': (0, .03, .665),
               'dial': (0, 0, .23), 'battery': (0, .0, .33), 'body': (0, .55, -.80), 'base': (.66, .10, .08)}
    # extra light for the small parts, linked to the product only, so the seamless stays as it is in the hero
    bpy.context.view_layer.update()
    product = bpy.data.collections.new('product')
    for o in root.children_recursive:
        if o.type in ('MESH', 'FONT'): product.objects.link(o)
    reveal = []
    for nm, loc, tgt, sx, sy, power, colr in (('reveal front', (-1.0, -6.0, 3.6), (0, -.5, 1.8), 2.0, 2.0, 280, (1, .96, .9)),
                                              ('reveal left', (-5.0, 2.0, 3.0), (0, 1.0, 1.6), .6, 3.0, 240, (.85, .92, 1)),
                                              ('reveal top', (1.0, -1.0, 7.0), (0, -.2, 2.0), 2.5, 1.0, 260, (1, .97, .92))):
        li = area(nm, loc, tgt, sx, sy, 0, colr); li.light_linking.receiver_collection = product; reveal.append((li, power))
    frames = range(n_frames) if FRAMES == 'all' else [int(x) for x in FRAMES.split(',')]
    for f in frames:
        p = f / (n_frames - 1)
        for n, (a, b, d) in MOVE.items():
            g[n].location = rest[n] + Vector(d) * ease((p - a) / (b - a))
        lift = lift_by * ease((p - .50) / .50)       # the body and everything still fixed to it rise off the cradle
        for n in ('screws', 'grille', 'ring', 'cone', 'dial', 'battery', 'body'): g[n].location.z += lift
        for i, s_ in enumerate(g['screws'].children):
            s_.rotation_euler.y = ease(p / .4) * 9 + i
        spread = 1 + .48 * ease(p / .42); g['screws'].scale = (spread, 1, spread)     # clear of the grille's outline
        for s_ in g['screws'].children: s_.scale = (1.05, 1.05, 1.05)
        for li, power in reveal: li.data.energy = power * ease((p - .15) / .75)
        frame_at(p, tall)
        bpy.context.view_layer.update()
        if f == n_frames - 1:
            pos = {}
            for n, a in anchors.items():
                v = world_to_camera_view(sc, co, g[n].matrix_world @ Vector(a)); pos[n] = [round(v.x * 100, 1), round((1 - v.y) * 100, 1)]
            print('ANCHORS', SHOT, json.dumps(pos))
        render(f'{OUT}/{SHOT}-{f:02d}.png')

elif SHOT == 'grille':
    speaker(); sweep(studio(k=.55))
    area('rake', (-2.6, -1.0, 1.9), (-.3, 0, 1.2), .25, 2.2, 60, (1, .9, .78))
    aim((-.34, -.06, 1.42), -24, 16, 3.0, 85, .16, (-.36, -.085, 1.40))
    render(f'{OUT}/grille.png')

elif SHOT == 'dial':
    speaker(); sweep(studio(k=.75))
    area('card', (-1.8, -.8, 2.2), (0, .46, 1.93), .5, 1.6, 30, (1, .9, .76))
    area('card2', (1.7, .2, 2.0), (0, .46, 1.93), .15, 1.6, 22, (.75, .85, 1))
    aim((.03, .42, 1.86), 24, 27, 3.25, 100, .2, (.03, .27, 1.95))
    render(f'{OUT}/dial.png')

elif SHOT in ('flat', 'flattall'):  # parts laid out in the order they come off, seen from above
    root, g = speaker()
    fm = studio()
    bpy.data.objects.remove(bpy.data.objects['paper glow'])
    area('overhead', (-1.5, 1.0, 6.0), (0, 0, 0), 4.0, 3.0, 130, (1, .97, .93))
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=60); obj('table', bm, fm).location.z = -.02
    flatten = (-math.pi / 2, 0, 0)     # turns the front face to the sky
    order = ['screws', 'grille', 'ring', 'cone', 'dial', 'battery', 'body', 'base']
    if SHOT == 'flat':
        cells = [(x, y) for y in (.98, -.98) for x in (-2.85, -.95, .95, 2.85)]; drv = (.0, -2.34)
    else:
        cells = [(x, y) for y in (2.75, .92, -.92, -2.75) for x in (-.90, .90)]; drv = (.0, -4.15)
    for n, (x, y) in zip(order, cells):
        o = g[n]; o.parent = None
        if n == 'screws':
            o.location = (0, 0, 0)
            for i, s_ in enumerate(o.children):
                s_.location = (x - .22 + (i % 2) * .44, y - .22 + (i // 2) * .44, .035); s_.rotation_euler = (0, 0, .3 + i * .5)
            continue
        o.location, o.rotation_euler = {
            'grille': ((x, y, .06), flatten), 'ring': ((x, y, .06), flatten), 'cone': ((x, y, .46), flatten),
            'dial': ((x, y, .03), (0, 0, .5)), 'battery': ((x, y, .34), (0, 0, math.radians(64))),
            'body': ((x, y, 1.0), flatten), 'base': ((x, y - .28, .86), flatten)}[n]
        if n == 'dial': o.scale = (1.45, 1.45, 1.45)
    screwdriver((drv[0], drv[1], .10), -math.pi / 2)
    mid = (0, -.22, 0) if SHOT == 'flat' else (0, -.62, 0)
    aim(mid, 0, 68, 24 if SHOT == 'flat' else 30, 112 if SHOT == 'flat' else 116)
    bpy.context.view_layer.update()
    pts = {n: world_to_camera_view(sc, co, Vector((x - .66, y + .62, .2))) for n, (x, y) in zip(order, cells)}
    print('CELLS', json.dumps({n: [round(v.x * 100, 1), round((1 - v.y) * 100, 1)] for n, v in pts.items()}))
    render(f'{OUT}/{SHOT}.png')

elif SHOT == 'room':  # on a desk in the corner by a window
    root, g = speaker(); root.rotation_euler = (0, 0, math.radians(24)); root.location = (.15, 0, .0)
    plaster = mat('plaster', (.62, .50, .38), .9, bump=.014, bscale=9, vary=.07)
    plank = wood('table oak', (.075, .032, .013), (.30, .16, .068), (.45, 4.2, 4.2), .34)
    for i in range(7):
        box('plank', 14, .618, .2, plank, None, (random.uniform(-2, 2), -2.4 + i * .625, -.125), .008)
    box('wall back', 16, .3, 9, plaster, None, (0, 2.45, 3.6), 0)
    box('wall side', .3, 10, 9, plaster, None, (-3.55, -2.4, 3.6), .03)
    # glazed vase with dry stems
    glaze = mat('glaze', (.030, .085, .075), .16, vary=.45, rvary=.09, coat=.6, bump=.006, bscale=7)
    lathe_z([(0, .001), (0, .26), (.04, .31), (.30, .44), (.62, .46), (.95, .34), (1.15, .17), (1.30, .13), (1.42, .165), (1.44, .15), (1.40, .125), (1.28, .105)], glaze, 'vase', None, 96, 50).location = (-1.85, 1.35, -.02)
    straw = mat('straw', (.50, .34, .15), .8, vary=.3)
    seed = mat('seed', (.56, .40, .20), .85, vary=.3)
    for i in range(11):
        pts = [Vector((-1.85, 1.35, 1.0))]
        d = Vector((random.uniform(-.5, .6), random.uniform(-.4, .3), 1)).normalized()
        for s in range(6):
            d = (d + Vector((d.x * .12, d.y * .12, -.04))).normalized(); pts.append(pts[-1] + d * random.uniform(.24, .34))
        cu = bpy.data.curves.new('stem', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = .007; sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1)
        for k, p in enumerate(pts): sp.points[k].co = (*p, 1); sp.points[k].radius = 1 - k * .1
        o = bpy.data.objects.new('stem', cu); sc.collection.objects.link(o); cu.materials.append(straw)
        for k in range(34):
            bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1)
            o = obj('grain', bm, seed); t = random.uniform(0, 1)
            o.location = pts[-2].lerp(pts[-1], t) + Vector((random.gauss(0, .035), random.gauss(0, .035), random.gauss(0, .03)))
            o.scale = (.016, .016, .05); o.rotation_euler = (random.gauss(0, .5), random.gauss(0, .5), 0)
    # two books and a cup, so there is something for scale
    pages = mat('pages', (.66, .58, .44), .85, bump=.004, bscale=60, stretch=(1, 1, 40))
    for z, wdt, dp, rz, cm in ((.0, 1.65, 1.15, -.16, (.20, .035, .018)), (.22, 1.45, 1.02, .05, (.035, .06, .05))):
        e = empty('book', (2.3, .95, z - .02)); e.rotation_euler = (0, 0, rz)
        cover = mat('cloth', cm, .75, bump=.004, bscale=40, vary=.12)
        box('pages', wdt - .06, dp - .05, .15, pages, e, (0, -.01, .105), .01)
        box('lower', wdt, dp, .03, cover, e, (0, 0, .015), .008); box('upper', wdt, dp, .03, cover, e, (0, 0, .195), .008)
        box('spine', wdt, .04, .21, cover, e, (0, dp / 2, .105), .012)
    stone = mat('stoneware', (.55, .47, .36), .35, vary=.18, bump=.004, bscale=35, coat=.3, rvary=.1)
    cup = empty('cup', (2.25, .9, .41))
    lathe_z([(0, .001), (0, .24), (.03, .27), (.48, .31), (.50, .295), (.48, .28), (.06, .25), (.05, .001)], stone, 'cup', cup, 72, 50)
    handle = lathe_y([(-.03, .11), (-.03, .165), (.03, .165), (.03, .11)], stone, 'handle', cup, 40, 30, .012); handle.location = (.33, 0, .26)
    screwdriver((1.35, -.95, .10), math.radians(112))
    world((.35, .42, .55), .42)
    sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 4.6; sun.color = (1, .83, .60); sun.angle = math.radians(1.6)
    so = bpy.data.objects.new('sun', sun); sc.collection.objects.link(so)
    sdir = Vector((.62, -.52, .55)).normalized(); so.location = sdir * 12; look(so, (0, 0, 0))
    # a window frame out of shot, between the sun and the desk, to throw its bars across the wall
    mid = Vector((-.1, 1.1, 1.0)) + sdir * 6.5
    frame = empty('gobo', mid); frame.rotation_euler = sdir.to_track_quat('Z', 'Y').to_euler()
    for x in (-2.35, -.75, .95, 2.55):
        o = box('bar', .13 if abs(x) < 2 else 1.6, 4.4, .05, dark, frame, (x if abs(x) < 2 else x * 1.32, 0, 0), 0); o.visible_camera = False
    for y in (-2.9, -.15, 2.45):
        o = box('bar', 8, .12 if abs(y) < 2 else 1.3, .05, dark, frame, (0, y, 0), 0); o.visible_camera = False
    area('window bounce', (3.5, -3.5, 2.5), (0, 0, 1), 2.0, 2.0, 45, (.78, .86, 1))
    area('warm wall', (-2.8, -2.0, 1.5), (0, 0, 1), 1.0, 1.0, 9, (1, .8, .6))
    aim((.15, .25, 1.12), 12, 12, 11.2, 70, .55, (-.1, -.2, 1.1))
    render(f'{OUT}/room.png')
