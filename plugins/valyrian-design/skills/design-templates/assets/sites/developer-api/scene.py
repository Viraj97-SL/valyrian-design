"""Sortwell: a miniature parcel-label sorting machine. Cycles source for every picture.

  python scene.py --shot frames --out renders   the machine, its request frames (patches) and frames.js
  python scene.py --shot stamp  --out renders   macro of the stamp
  python scene.py --shot holes  --out renders   the pigeon-holes
  python scene.py --shot belt   --out renders   the seamless parcel conveyor
  python scene.py --pack renders                PNG renders to images/ and frames.js

Add --w --h --spp to draft, --only f00,r4a to redo some frames. Needs bpy, numpy, pillow, fonttools, brotli.
1 unit = 100 mm. In the request frames the labels are blank paper: the page draws the visitor's own address on them.
"""
import bpy, bmesh, math, sys, os, random, tempfile, json
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector, Matrix, noise as mnoise
from PIL import Image, ImageDraw, ImageFont
from fontTools.ttLib import TTFont

argv = sys.argv[1:]
def arg(n, d):
    return type(d)(argv[argv.index('--' + n) + 1]) if '--' + n in argv else d
HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = os.path.abspath(os.path.join(HERE, '../../../../design-library/fonts'))
def pack(src):
    from PIL import Image, ImageEnhance
    out = os.path.join(HERE, 'images'); os.makedirs(out, exist_ok=True)
    def save(im, name, q, **kw):
        im.save(os.path.join(out, name + '.webp'), 'WEBP', quality=q, method=6, **kw)
    meta = json.load(open(f'{src}/frames.json'))
    save(Image.open(f'{src}/hero.png').convert('RGB'), 'machine', 78)
    for name, f in meta['frames'].items():
        im = Image.open(f'{src}/{name}.png').convert('RGBA'); x, y, w, h = f['box']
        if im.size != (w, h): im = im.crop((x, y, x + w, y + h))
        a = Image.new('L', (w, h), 0); px = a.load(); F = 10
        for j in range(h):
            for i in range(w):
                d = min(i if x > 0 else F, w - 1 - i if x + w < meta['w'] else F, j if y > 0 else F, h - 1 - j if y + h < meta['h'] else F)
                px[i, j] = 255 if d >= F else int(255 * d / F)
        im.putalpha(a); save(im, name, 74, alpha_quality=80)
    for n, w, q in (('stamp', 1500, 76), ('holes', 1500, 74), ('belt', 2400, 74)):
        if not os.path.exists(f'{src}/{n}.png'): continue
        im = Image.open(f'{src}/{n}.png').convert('RGB')
        if n == 'belt': im = ImageEnhance.Brightness(ImageEnhance.Color(im).enhance(1.35)).enhance(1.07)
        save(im.resize((w, round(im.height * w / im.width)), Image.LANCZOS), n, q)
        save(im.resize((w // 2, round(im.height * w // 2 / im.width)), Image.LANCZOS), n + '-s', q - 4)
    with open(os.path.join(HERE, 'frames.js'), 'w') as fh:
        fh.write('// Written by scene.py --pack. Where each frame patch sits and where the label paper is in it.\n')
        fh.write('window.FRAMES=' + json.dumps(meta, separators=(',', ':')) + ';\n')
    print('images', round(sum(os.path.getsize(os.path.join(out, f)) for f in os.listdir(out)) / 1024), 'KB')

if '--pack' in argv:
    pack(argv[argv.index('--pack') + 1]); sys.exit()

SHOT = arg('shot', 'frames'); OUT = arg('out', 'renders')
SIZE = {'frames': (1920, 784), 'stamp': (1500, 1000), 'holes': (1500, 1150), 'belt': (2400, 420)}[SHOT]
W, H = arg('w', SIZE[0]), arg('h', SIZE[1]); SPP = arg('spp', 64)
TMP = tempfile.mkdtemp(prefix='sortwell-')
random.seed(11)

# ------------------------------------------------------------------ scene
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; c = sc.cycles
c.device = 'CPU'; c.samples = SPP; c.use_adaptive_sampling = True; c.adaptive_threshold = .02
c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 7; c.sample_clamp_indirect = 6
c.caustics_reflective = False; c.caustics_refractive = False
sc.render.resolution_x, sc.render.resolution_y = W, H
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - High Contrast'
sc.view_settings.exposure = arg('exp', -0.52)

def lin(h):
    v = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x < .04045 else ((x + .055) / 1.055) ** 2.4 for x in v)

# ------------------------------------------------------------------ materials
def mat(name, color, rough=.5, metal=0.0, bump=0.0, bscale=30, vary=0.0, rvary=0.0, coat=0.0, stretch=(1, 1, 1),
        wear=0.0, under=(.12, .11, .10), grime=0.0):
    """Principled with noise in colour, shine and surface; wear bares the metal on edges, grime darkens low frequency."""
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']
    L = t.links.new
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .12
    tc = t.nodes.new('ShaderNodeTexCoord'); mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch
    L(tc.outputs['Object'], mp.inputs[0])
    def noise(scale, detail=5):
        n = t.nodes.new('ShaderNodeTexNoise'); L(mp.outputs[0], n.inputs['Vector'])
        n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; return n.outputs[0]
    def remap(src, lo, hi, a=.3, z=.7):
        r = t.nodes.new('ShaderNodeMapRange'); L(src, r.inputs[0])
        r.inputs[1].default_value = a; r.inputs[2].default_value = z; r.inputs[3].default_value = lo; r.inputs[4].default_value = hi
        return r.outputs[0]
    def mix(fac, a, z):
        x = t.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'
        if isinstance(fac, float): x.inputs[0].default_value = fac
        else: L(fac, x.inputs[0])
        for i, v in ((6, a), (7, z)):
            if isinstance(v, tuple): x.inputs[i].default_value = (*v, 1)
            else: L(v, x.inputs[i])
        return x.outputs[2]
    col = color
    if vary:
        col = mix(remap(noise(2.1), 0, 1), tuple(x * (1 - vary) for x in color), tuple(min(1, x * (1 + vary)) for x in color))
    if grime:
        col = mix(remap(noise(.9, 9), 0, grime, .48, .75), col, tuple(x * .35 for x in color))
    if wear:
        bv = t.nodes.new('ShaderNodeBevel'); bv.samples = 4; bv.inputs['Radius'].default_value = .035
        geo = t.nodes.new('ShaderNodeNewGeometry')
        dot = t.nodes.new('ShaderNodeVectorMath'); dot.operation = 'DOT_PRODUCT'; L(bv.outputs[0], dot.inputs[0]); L(geo.outputs['True Normal'], dot.inputs[1])
        edge = remap(dot.outputs['Value'], 1, 0, .93, .995)
        mul = t.nodes.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; L(edge, mul.inputs[0]); L(remap(noise(17, 8), 0, wear, .50, .60), mul.inputs[1])
        col = mix(mul.outputs[0], col, under)
        L(mul.outputs[0], b.inputs['Metallic'])
    if col is not color: L(col, b.inputs['Base Color'])
    if rvary:
        L(remap(noise(4.7, 8), max(.02, rough - rvary), min(1, rough + rvary)), b.inputs['Roughness'])
    if bump:
        bp = t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 1; bp.inputs['Distance'].default_value = bump
        L(noise(bscale, 3), bp.inputs['Height']); L(bp.outputs[0], b.inputs['Normal'])
    return m

yellow = mat('yellow paint', (.95, .52, .0), .36, bump=.0016, bscale=55, vary=.05, rvary=.10, coat=.06, wear=1.0, grime=.22)
black = mat('black paint', (.012, .012, .013), .34, bump=.0010, bscale=70, rvary=.10, wear=.8, under=(.22, .21, .2))
belt = mat('belt', (.016, .016, .017), .55, bump=.0045, bscale=38, rvary=.14, stretch=(1, 3, 1), grime=.0, vary=.25)
rubber = mat('rubber', (.018, .018, .019), .42, bump=.0012, bscale=60, rvary=.10)
steel = mat('steel', (.56, .55, .54), .24, 1, bump=.0004, bscale=60, rvary=.10, stretch=(1, 1, 12), vary=.08)
brass = mat('brass', (.80, .55, .20), .28, 1, bump=.0007, bscale=40, vary=.14, rvary=.12, grime=.35)
ink = mat('ink', (.006, .006, .007), .5)
dark = mat('hole', (.020, .017, .010), .6, bump=.001, bscale=30)
floor_m = mat('concrete', (.42, .41, .385), .34, bump=.006, bscale=2.6, vary=.10, rvary=.14, grime=.30)
wall_m = mat('limewash', (.78, .78, .76), .72, bump=.012, bscale=5, vary=.04)
mortar = mat('mortar', (.66, .66, .64), .85, bump=.02, bscale=14)
kraft = mat('kraft', (.36, .21, .09), .72, bump=.004, bscale=22, vary=.16)
string = mat('string', (.62, .56, .44), .8, bump=.002, bscale=80)
tape = mat('tape', (.001, .012, .30), .28, coat=.3, bump=.001, bscale=40)
glass_blue = mat('blue lens', (.02, .09, .75), .05, coat=1)
def emit(name, col, s):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Emission Color'].default_value = (*col, 1); b.inputs['Emission Strength'].default_value = s
    return m
lamp = emit('blue lamp', (.02, .11, 1.0), 2.2)
red = mat('red enamel', (.55, .015, .008), .28, coat=.4, bump=.001, bscale=60, wear=.7)
press_lamp = emit('press lamp', (.05, .07, .10), .2)
read_lamp = emit('read lamp', (.02, .11, 1.0), 2.2)

# ------------------------------------------------------------------ geometry
def obj(name, bm, m, smooth=35, bevel=0.0, parent=None):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(m)
    for p in me.polygons: p.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(smooth))
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
    if parent: o.parent = parent
    if bevel:
        md = o.modifiers.new('bevel', 'BEVEL'); md.width = bevel; md.segments = 3; md.limit_method = 'ANGLE'; md.angle_limit = math.radians(34)
        md.harden_normals = False
    return o

def box(sx, sy, sz, loc, m, bevel=.03, rot=(0, 0, 0), parent=None):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    o = obj('box', bm, m, 30, bevel, parent); o.location = loc; o.rotation_euler = rot; return o

def cyl(r, depth, loc, m, axis='z', bevel=.015, seg=64, parent=None, rot=None):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=depth)
    o = obj('cyl', bm, m, 40, bevel, parent); o.location = loc
    o.rotation_euler = rot or {'z': (0, 0, 0), 'x': (0, math.pi / 2, 0), 'y': (math.pi / 2, 0, 0)}[axis]
    return o

def plate(pts, depth, y, m, bevel=.025):
    """Extrude an (x, z) outline along +y."""
    bm = bmesh.new()
    a = [bm.verts.new((x, y, z)) for x, z in pts]; b = [bm.verts.new((x, y + depth, z)) for x, z in pts]
    bm.faces.new(a); bm.faces.new(b[::-1])
    for i in range(len(pts)):
        j = (i + 1) % len(pts); bm.faces.new((a[i], b[i], b[j], a[j]))
    return obj('plate', bm, m, 30, bevel)

def rrect(x0, z0, x1, z1, r, n=10, top_only=False):
    pts = []
    for cx, cz, a0, rr in ((x1 - r, z1 - r, 0, r), (x0 + r, z1 - r, 90, r), (x0 + r, z0 + r, 180, r), (x1 - r, z0 + r, 270, r)):
        if top_only and a0 >= 180: rr = .02; cx = x0 + rr if a0 == 180 else x1 - rr; cz = z0 + rr
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n); pts.append((cx + rr * math.cos(a), cz + rr * math.sin(a)))
    return pts

def curve(pts, r, m):
    cu = bpy.data.curves.new('c', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 6
    s = cu.splines.new('BEZIER'); s.bezier_points.add(len(pts) - 1)
    for p, q in zip(s.bezier_points, pts): p.co = q; p.handle_left_type = p.handle_right_type = 'AUTO'
    o = bpy.data.objects.new('c', cu); sc.collection.objects.link(o); cu.materials.append(m); return o

def screw(loc, r=.055, m=steel, axis='y'):
    cyl(r * 1.35, .012, loc, black if m is brass else steel, axis, .004, 32)
    d = Vector((0, -.025, 0)) if axis == 'y' else Vector((0, 0, .025))
    o = cyl(r, .04, Vector(loc) + d * .6, m, axis, .014, 32)
    a = random.uniform(0, math.pi)
    if axis == 'y': box(r * 1.5, .006, r * .26, Vector(loc) + d * 1.42, ink, .001, (0, a, 0))
    else: box(r * 1.5, r * .26, .006, Vector(loc) + d * 1.82, ink, .001, (0, 0, a))

def font_file(name, wght=None, wdth=None):
    p = os.path.join(TMP, f'{name}.ttf')
    if not os.path.exists(p):
        f = TTFont(os.path.join(FONTS, name + '.woff2')); f.flavor = None; f.save(p)
    return p

def font(name, size, wght=None, wdth=None):
    f = ImageFont.truetype(font_file(name), size)
    if wght is not None:
        axes = f.get_variation_axes()
        vals = []
        for a in axes:
            n = a['name'].decode() if isinstance(a['name'], bytes) else a['name']
            vals.append(wght if 'eight' in n else (wdth or 100) if 'idth' in n else a['default'])
        f.set_variation_by_axes(vals)
    return f

def text(s, size, loc, m, rot=(math.pi / 2, 0, 0), wght=800, wdth=112, extrude=.006, align='CENTER'):
    """Real type on the machine, in the site's own family."""
    p = os.path.join(TMP, f'archivo-{wght}-{wdth}.ttf')
    if not os.path.exists(p):
        from fontTools.varLib import instancer
        f = instancer.instantiateVariableFont(TTFont(os.path.join(FONTS, 'archivo.woff2')), {'wght': wght, 'wdth': wdth}); f.flavor = None; f.save(p)
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = s; cu.size = size; cu.align_x = align; cu.align_y = 'CENTER'; cu.extrude = extrude
    cu.font = bpy.data.fonts.load(p, check_existing=True)
    o = bpy.data.objects.new('t', cu); sc.collection.objects.link(o); cu.materials.append(m); o.location = loc; o.rotation_euler = rot; return o

# ------------------------------------------------------------------ paper labels
LW, LH, PX = 1.30, .85, 900        # label size in units, texture pixels per unit
BLUE, INK = (45, 91, 255), (22, 22, 26)

ADDRESSES = {7: ('FLAT 2', '14 HARBOUR ROAD', 'BRINDLEMOOR', 'QX7 4TB'),
             1: ('UNIT 9', '3 KILN YARD', 'ASHCOMBE FEN', 'QX1 2LD'), 2: ('41 ORCHARD WAY', '', 'PENNY CROSS', 'QX2 9HA'), 3: ('5 FOUNDRY LANE', '', 'MARLSTEAD', 'QX3 8KD'),
             4: ('22 STATION APPROACH', '', 'COBBLEFORD', 'QX4 6BN'),
             5: ('THE OLD DAIRY', 'MILL LANE', 'HOLLOWBY', 'QX5 1NE'), 6: ('FLAT 11', '8 TANNERY ST', 'WRENFORD', 'QX6 4PR'),
             8: ('27 BEACON HILL', '', 'SALTERGATE', 'QX8 3JU'), 9: ('SHOP 4', '60 CANAL SIDE', 'OSTLEY', 'QX9 6MW')}

def label_texture(kind, name, route=7):
    w, h = int(LW * PX), int(LH * PX); k = w / 1170
    if kind == 'blank':
        p = os.path.join(TMP, 'blank.png'); Image.new('RGB', (64, 64), (241, 237, 226)).save(p); return p
    base = {'hand': (233, 225, 205), 'read': (240, 236, 224), 'clean': (248, 247, 242), 'stamped': (248, 247, 242)}[kind]
    im = Image.new('RGB', (w, h), base); d = ImageDraw.Draw(im)
    S = lambda v: int(v * k)
    mono = lambda s, wg=500: font('jetbrainsmono', S(s), wg)
    if kind in ('hand', 'read'):
        d.text((S(60), S(40)), 'TO', font=font('archivo', S(54), 800, 112), fill=(120, 40, 30))
        d.rectangle((S(40), S(40), w - S(40), h - S(40)), outline=(150, 70, 55), width=S(5))
        for y in (285, 420, 555, 690): d.line((S(60), S(y), w - S(60), S(y)), fill=(176, 162, 140), width=S(3))
        for s, x, y, sz, ang in (('flat 2,  14 harbour rd', 95, 170, 112, 2.0), ('brindlemore', 180, 310, 118, -1.6),
                                 ('(blue door!)', 640, 440, 82, 4.0), ('qx7  4tb', 120, 540, 130, 1.2)):
            f = font('caveat', S(sz), 700); t = Image.new('L', (w, S(220)), 0)
            ImageDraw.Draw(t).text((S(x), S(30)), s, font=f, fill=235)
            t = t.rotate(ang, center=(S(x), S(110)), resample=Image.BICUBIC)
            im.paste((27, 36, 78), (0, S(y - 60)), t)
        rnd = random.Random(4)
        for _ in range(7):                       # creases and a coffee ring of handling
            x, y = rnd.randrange(w), rnd.randrange(h); d.line((x, y, x + rnd.randrange(-S(300), S(300)), y + rnd.randrange(-S(200), S(200))), fill=(214, 204, 182), width=S(4))
    else:
        d.rectangle((0, 0, w, S(130)), fill=INK)
        d.text((S(48), S(30)), 'SORTWELL', font=font('archivo', S(66), 900, 125), fill=(255, 210, 63))
        d.text((w - S(48), S(44)), 'SAMPLE', font=mono(48, 700), fill=(255, 255, 255), anchor='ra')
        for i, s in enumerate(ADDRESSES[route]):
            d.text((S(52), S(166 + i * 92)), s, font=mono(70, 800 if i == 3 else 600), fill=INK)
        d.rectangle((S(860), S(170), S(1122), S(452)), fill=INK)
        d.text((S(991), S(312)), str(route), font=font('archivo', S(230), 900, 112), fill=(255, 255, 255), anchor='mm')
        x = S(52); rnd = random.Random(9)
        while x < S(760):
            bw = rnd.choice((4, 4, 8, 13)); d.rectangle((x, S(580), x + S(bw), S(760)), fill=INK); x += S(bw + rnd.choice((5, 8, 11)))
        d.text((S(52), S(778)), 'SW 0427 ' + ADDRESSES[route][3].replace(' ', '') + ' 0' + str(route), font=mono(40), fill=INK)
        if kind == 'stamped':
            st = Image.new('L', (S(480), S(240)), 0); g = ImageDraw.Draw(st)
            g.rounded_rectangle((S(8), S(8), S(472), S(232)), S(30), outline=255, width=S(14))
            g.rounded_rectangle((S(30), S(30), S(450), S(210)), S(16), outline=255, width=S(4))
            g.text((S(240), S(105)), 'CHECKED', font=font('archivo', S(76), 900, 112), fill=255, anchor='mm')
            g.text((S(240), S(172)), f'ROUTE {route}', font=mono(40, 700), fill=255, anchor='mm')
            import numpy as np
            a = np.array(st, float); rs = np.random.default_rng(3)
            grain = np.array(Image.fromarray((rs.random((a.shape[0] // 4, a.shape[1] // 4)) * 255).astype('uint8')).resize(st.size, Image.BICUBIC), float) / 255
            st = Image.fromarray((a * np.clip(.45 + grain, 0, 1)).astype('uint8')).rotate(9, expand=True, resample=Image.BICUBIC)
            im.paste(BLUE, (S(640), S(505)), st)
    p = os.path.join(TMP, name + '.png'); im.save(p); return p

def paper(name, png):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']
    tx = t.nodes.new('ShaderNodeTexImage'); tx.image = bpy.data.images.load(png); tx.extension = 'EXTEND'
    t.links.new(tx.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .62
    n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 60
    tc = t.nodes.new('ShaderNodeTexCoord'); t.links.new(tc.outputs['Object'], n.inputs['Vector'])
    bp = t.nodes.new('ShaderNodeBump'); bp.inputs['Distance'].default_value = .0018
    t.links.new(n.outputs[0], bp.inputs['Height']); t.links.new(bp.outputs[0], b.inputs['Normal'])
    return m

def label(kind, loc, rot=(0, 0, 0), crumple=0.0, scale=1.0, seed=2, route=7):
    """A sheet with real creases: folded planes where the paper was crushed."""
    nx, ny = 120, 80; rnd = random.Random(seed)
    folds = [(rnd.uniform(-.6, .6), rnd.uniform(-.4, .4), rnd.uniform(0, math.pi), rnd.uniform(-1, 1), rnd.uniform(.14, .34)) for _ in range(16)]
    bm = bmesh.new(); uv = bm.loops.layers.uv.new('u'); vs = []
    for j in range(ny + 1):
        row = []
        for i in range(nx + 1):
            u, v = i / nx, j / ny; x, y = (u - .5) * LW, (v - .5) * LH; z = 0
            if crumple:
                for fx, fy, a, amp, wd in folds:
                    d = abs((x - fx) * math.sin(a) - (y - fy) * math.cos(a))
                    fade = max(0, 1 - math.hypot(x - fx, y - fy) / .75)
                    z += amp * max(0, 1 - d / wd) * fade
                z = z * .09 * crumple + mnoise.noise(Vector((x * 5, y * 5, seed))) * .018 * crumple
                z += crumple * .11 * max(0, u - .82) / .18 * max(0, v - .7) / .3
                x *= 1 - .03 * crumple * mnoise.noise(Vector((y * 4, seed, 0))); y *= 1 - .05 * crumple * mnoise.noise(Vector((x * 4, 0, seed)))
            row.append((bm.verts.new((x, y, z)), (u, v)))
        vs.append(row)
    for j in range(ny):
        for i in range(nx):
            q = (vs[j][i], vs[j][i + 1], vs[j + 1][i + 1], vs[j + 1][i])
            f = bm.faces.new([a[0] for a in q])
            for lp, a in zip(f.loops, q): lp[uv].uv = a[1]
    zmin = min(v.co.z for v in bm.verts)
    for v in bm.verts: v.co.z -= zmin
    name = f'{kind}-{seed}'
    o = obj(name, bm, paper(name, label_texture(kind, name, route)), 25 if crumple > .4 else 60)
    md = o.modifiers.new('sheet', 'SOLIDIFY'); md.thickness = .008; md.offset = 1
    o.location = loc; o.rotation_euler = rot; o.scale = (scale,) * 3
    return o

# ------------------------------------------------------------------ the machine
BZ = 2.75                   # belt top
X0, X1 = -5.9, 2.55         # drum centres
BR = .24

def belt_and_frame():
    # one closed loop of belt round the two drums
    prof = [(X0, BZ), (X1, BZ)]
    for i in range(1, 24): a = math.pi / 2 - math.pi * i / 24; prof.append((X1 + BR * math.cos(a), BZ - BR + BR * math.sin(a)))
    prof += [(X1, BZ - 2 * BR), (X0, BZ - 2 * BR)]
    for i in range(1, 24): a = -math.pi / 2 - math.pi * i / 24; prof.append((X0 + BR * math.cos(a), BZ - BR + BR * math.sin(a)))
    plate(prof, 1.36, -.68, belt, .02)
    for i in range(int((X1 - X0) / .42)):                 # lacing ribs
        box(.028, 1.30, .012, (X0 + .2 + i * .42, 0, BZ - .002), belt, .005)
    for x in (X0, X1):
        cyl(BR - .03, 1.52, (x, 0, BZ - BR), steel, 'y')
        for y in (-.93, .93):
            cyl(.15, .10, (x, y, BZ - BR), black, 'y', .03); screw((x, y - .06 * 1, BZ - BR), .07, brass)
    for y in (-.86, .74):                                 # side rails with lips
        box(X1 - X0 + .30, .12, .44, ((X0 + X1) / 2, y + .06, BZ - .27), yellow, .05)
        box(X1 - X0 + .30, .15, .055, ((X0 + X1) / 2, y + .06, BZ - .03), black, .02)
    for i in range(14):
        screw((X0 + .25 + i * (X1 - X0 - .5) / 13, -.865, BZ - .36), .045)
    for x in (-5.3, -2.6, -.3, 1.9):
        for y in (-.74, .74):
            box(.20, .16, BZ - .45, (x, y, (BZ - .45) / 2 + .06), black, .03)
            box(.42, .34, .06, (x, y, .03), black, .02); screw((x - .13, y, .06), .04, axis='z'); screw((x + .13, y, .06), .04, axis='z')
            box(.34, .04, .34, (x, y - .09, BZ - .66), yellow, .02); screw((x, y - .11, BZ - .58), .04); screw((x, y - .11, BZ - .74), .04)
        box(.14, 1.34, .12, (x, 0, .55), black, .025)
    box(7.3, .10, .12, (-1.7, .74, .55), black, .025)

def gear(x, y, z, r, teeth, m, phase=0):
    pts = []
    for i in range(teeth * 4):
        a = 2 * math.pi * i / (teeth * 4) + phase; rr = r if i % 4 in (1, 2) else r - .065
        pts.append((x + rr * math.cos(a), z + rr * math.sin(a)))
    plate(pts, .09, y, m, .012)
    cyl(r * .36, .14, (x, y + .02, z), brass, 'y'); screw((x, y - .055, z), r * .17, steel)
    for i in range(5):
        a = i * 2 * math.pi / 5 + phase; cyl(r * .13, .11, (x + r * .60 * math.cos(a), y + .03, z + r * .60 * math.sin(a)), ink, 'y', .006, 24)

def rollers(x=-2.75):
    for dx in (-.36, .36):
        cyl(.30, 1.46, (x + dx, 0, BZ + .34), steel, 'y', .03)
        cyl(.303, 1.10, (x + dx, 0, BZ + .34), rubber, 'y', .02)
    for y in (-1.02, .86):
        plate(rrect(x - .86, BZ - .50, x + .86, BZ + .93, .48, top_only=True), .16, y, yellow, .045)
        for sx in (-.68, .68):
            screw((x + sx, y - .002, BZ - .30), .05); screw((x + sx, y - .002, BZ + .50), .05)
    gear(x - .36, -1.14, BZ + .34, .36, 16, black)
    gear(x + .36, -1.14, BZ + .34, .36, 16, black, .2)
    box(1.05, .030, .20, (x, -1.035, BZ - .20), black, .008)
    text('1  PRESS', .125, (x, -1.055, BZ - .20), mat('enamel', (.82, .82, .80), .3))
    cyl(.06, 1.75, (x, .0, BZ + .80), steel, 'y')
    cyl(.19, .09, (x + .66, -.92, BZ + .98), black, 'z', .02); cyl(.15, .20, (x + .66, -.92, BZ + 1.09), press_lamp, 'z', .065)

def reader(x=-.50):
    box(.34, .20, 1.95, (x, 1.00, BZ + .60), black, .05)
    box(.56, .40, .09, (x, 1.00, BZ - .03), black, .025)
    plate(rrect(x - .74, BZ + 1.08, x + .74, BZ + 1.70, .20), 1.62, -.62, yellow, .06)
    plate(rrect(x - .60, BZ + 1.18, x + .60, BZ + 1.60, .09), .035, -.652, black, .012)
    text('2  READ', .17, (x, -.662, BZ + 1.39), mat('enamel2', (.82, .82, .80), .3))
    for sx in (-.66, .66):
        for sz in (1.06, 1.58): screw((x + sx, -.622, BZ + sz + .04), .038)
    cyl(.33, .14, (x, -.14, BZ + 1.03), black, 'z', .025)
    cyl(.28, .30, (x, -.14, BZ + .90), brass, 'z', .02)
    for k in range(5): cyl(.295, .022, (x, -.14, BZ + .80 + k * .05), brass, 'z', .006)
    cyl(.22, .12, (x, -.14, BZ + .72), black, 'z', .02)
    cyl(.165, .025, (x, -.14, BZ + .66), glass_blue, 'z', .01)
    for sx in (-.66, .66):
        cyl(.075, .09, (x + sx, -.20, BZ + 1.73), black, 'z', .012)
        cyl(.075, .11, (x + sx, -.20, BZ + 1.81), read_lamp, 'z', .03)
    box(.045, 1.24, .006, (x + .02, 0, BZ + .012), lamp, 0)
    curve([(x + .35, .7, BZ + 1.66), (x + .55, .9, BZ + 2.25), (x + 1.2, 1.3, BZ + 1.7), (x + 1.25, 1.5, BZ - .4)], .035, rubber)
    curve([(x + .2, .7, BZ + 1.66), (x + .25, 1.1, BZ + 2.1), (x + .9, 1.5, BZ + 1.4), (x + .9, 1.6, BZ - .6)], .028, tape)

def stamp_frame(x=1.55):
    plate([(x - .36, BZ - .5), (x + .36, BZ - .5), (x + .30, BZ + 1.65), (x + .16, BZ + 1.86), (x - .16, BZ + 1.86), (x - .30, BZ + 1.65)], .24, .92, yellow, .06)
    box(.56, 1.34, .34, (x, .42, BZ + 1.62), yellow, .11)
    cyl(.27, .46, (x, -.08, BZ + 1.62), yellow, 'z', .06)
    cyl(.31, .08, (x, -.08, BZ + 1.89), black, 'z', .025)
    cyl(.085, .50, (x, -.08, BZ + 2.10), steel, 'z', .02)
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=5, radius=.23)
    obj('knob', bm, black, 80).location = (x, -.08, BZ + 2.47)
    cyl(.11, .10, (x, -.08, BZ + 2.28), brass, 'z', .02)
    screw((x - .18, .918, BZ + .2), .05); screw((x + .18, .918, BZ + .2), .05)
    box(.78, .045, .22, (x, -.40, BZ + 1.62), black, .01)
    text('3  STAMP', .115, (x, -.428, BZ + 1.62), mat('enamel3', (.82, .82, .80), .3))

def stamp_head(x=1.55, lift=.66):
    cyl(.10, 1.10, (x, -.08, BZ + lift + .62), steel, 'z', .01)
    cyl(.17, .10, (x, -.08, BZ + lift + .30), brass, 'z', .02)
    box(.66, .46, .20, (x, -.08, BZ + lift + .15), black, .05)
    box(.60, .40, .06, (x, -.08, BZ + lift + .03), mat('pad', (.015, .06, .50), .55, bump=.002, bscale=30), .012)
    for i in range(9):                                     # return spring
        bpy.ops.mesh.primitive_torus_add(major_radius=.145, minor_radius=.022, location=(x, -.08, BZ + lift + .40 + i * (1.34 - lift - .40) / 8.6))
        o = bpy.context.object; o.data.materials.append(steel)
        for p in o.data.polygons: p.use_smooth = True

ROUTE = 7
# pigeon-holes: 3 x 3, numbered 1..9, open towards the camera
CX0, CZ0, HW, HH, CY, CD = 3.25, .16, 1.62, .82, -.55, 1.15
def hole(n):
    col, row = (n - 1) % 3, (n - 1) // 3
    return CX0 + HW / 2 + col * HW, CZ0 + (2 - row) * HH

def cabinet():
    w, h = 3 * HW, 3 * HH
    xm = CX0 + w / 2
    box(w, .10, h, (xm, CY + CD - .05, CZ0 + h / 2), dark, .01)
    for i in range(4):
        box(.09, CD, h + .09, (CX0 + i * HW, CY + CD / 2, CZ0 + h / 2), yellow, .028)
    for j in range(4):
        box(w + .09, CD, .09, (xm, CY + CD / 2, CZ0 + j * HH), yellow, .028)
    box(w + .34, CD + .2, .16, (xm, CY + CD / 2, CZ0 + h + .14), black, .05)
    for i in range(4):
        for j in range(4): screw((CX0 + i * HW, CY - .002, CZ0 + j * HH), .034, brass)
    for sx in (CX0 + .1, CX0 + w - .1):
        box(.30, CD - .2, CZ0 - .02, (sx, CY + CD / 2, CZ0 / 2 - .02), black, .02)
    for n in range(1, 10):
        x, z = hole(n)
        plate(rrect(x - .25, z - .105, x + .25, z + .105, .06), .032, CY - .062, brass, .010)
        text(str(n), .16, (x, CY - .068, z - .002), ink, wght=900)
        screw((x - .19, CY - .064, z), .016, steel); screw((x + .19, CY - .064, z), .016, steel)
    box(w * .62, .05, .30, (xm, CY + .02, CZ0 + h + .40), black, .02)
    text('4  ROUTE', .17, (xm, CY - .012, CZ0 + h + .40), mat('enamel4', (.82, .82, .80), .3))

def spout_path(n):
    """Bezier from the belt end to the mouth of hole n. None is the retracted lip."""
    a = Vector((X1 + .20, 0, BZ - .09))
    if n is None:
        return [a, Vector((X1 + .34, -.03, BZ - .12)), Vector((X1 + .46, -.08, BZ - .18)), Vector((X1 + .56, -.13, BZ - .27))]
    x, z = hole(n)
    d = Vector((x - .30, CY - .42, z + HH * .72))
    return [a, Vector((X1 + .55, -.20, BZ - .14)), Vector((d.x - (d.x - a.x) * .30, CY - .55, d.z + (a.z - d.z) * .42)), d]

def bez(path, t):
    a, b, c_, d = path; u = 1 - t
    return a * u ** 3 + b * 3 * u * u * t + c_ * 3 * u * t * t + d * t ** 3

def spout_frame_at(path, t):
    tg = (bez(path, min(1, t + .01)) - bez(path, max(0, t - .01))).normalized()
    side = tg.cross(Vector((0, 0, 1))).normalized(); up = side.cross(tg).normalized()
    q = Matrix.Rotation(math.radians(20 if t > 0 else 0) * min(1, t * 2.5), 3, tg)
    if (q @ up).y > 0: q = q.inverted()
    return bez(path, t), tg, q @ side, q @ up

def spout(n=None):
    """Sheet-steel slide on a hinge drum, with black rolled edges and rivets."""
    path = spout_path(n)
    cyl(.11, 1.52, (X1 + .22, 0, BZ - .20), black, 'y', .03)
    for y in (-.80, .80): screw((X1 + .22, y - .03, BZ - .20), .05, brass)
    prof = [(-.72, .10), (-.70, .01), (-.62, -.0), (0, 0), (.62, 0), (.70, .01), (.72, .10)]
    rings = []; lips = ([], [])
    N = 36
    for i in range(N + 1):
        p, tg, side, up = spout_frame_at(path, i / N)
        k = 1 - .10 * i / N
        ring = [p + side * (-u * k) + up * v for u, v in prof]
        rings.append(ring); lips[0].append(ring[0].copy()); lips[1].append(ring[-1].copy())
    bm = bmesh.new(); vs = [[bm.verts.new(p) for p in r] for r in rings]
    for a, b in zip(vs, vs[1:]):
        for i in range(len(a) - 1): bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    o = obj('spout', bm, yellow, 50)
    md = o.modifiers.new('t', 'SOLIDIFY'); md.thickness = .04; md.offset = 0
    bv = o.modifiers.new('b', 'BEVEL'); bv.width = .014; bv.segments = 3; bv.limit_method = 'ANGLE'
    for lip in lips:
        curve([lip[i] for i in range(0, N + 1, 6)], .032, black)
        if n is not None:
            for i in (3, 12, 21, 30):
                cyl(.028, .02, lip[i] + Vector((0, -.035, -.07)), steel, 'y', .008, 20)

PADX = -3.55
def paddle(drop=0.0):
    """Red stop paddle on a post behind the belt: raised at rest, dropped over the infeed when the limit is hit."""
    piv = Vector((PADX, .98, BZ + 1.30))
    box(.16, .14, 1.45, (PADX, .98, BZ + .66), black, .04)
    a = math.radians(drop); d = Vector((-math.sin(a), 0, math.cos(a)))
    cyl(.14, .24, piv, brass, 'y', .03); screw(piv + Vector((0, -.14, 0)), .06, steel)
    box(.10, .07, 1.20, piv + d * .56 + Vector((0, -.14, 0)), steel, .02, (0, -a, 0))
    c_ = piv + d * 1.28 + Vector((0, -.22, 0))
    cyl(.44, .09, c_, red, 'y', .025)
    cyl(.35, .02, c_ + Vector((0, -.052, 0)), mat('white ring', (.8, .8, .78), .3), 'y', .004)
    cyl(.29, .02, c_ + Vector((0, -.062, 0)), red, 'y', .004)
    text('429', .24, c_ + Vector((0, -.078, 0)), mat('white num', (.85, .85, .83), .3), wght=900)

def parcel(x, y, z, sx, sy, sz, rz):
    e = bpy.data.objects.new('p', None); sc.collection.objects.link(e); e.location = (x, y, z); e.rotation_euler = (0, 0, rz)
    box(sx, sy, sz, (0, 0, sz / 2), kraft, .035, parent=e)
    box(sx + .006, sy * .22, .006, (0, 0, sz + .001), tape, .001, parent=e)
    for o in (box(.022, sy + .014, sz + .014, (sx * .22, 0, sz / 2), string, .008, parent=e),):
        pass

def room():
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=2, y_segments=2, size=60)
    obj('floor', bm, floor_m)
    wy = 6.5
    box(60, .2, 30, (0, wy + .16, 14), mortar, 0)
    bw, bh, g = 1.30, .42, .035                    # painted brick
    me = None
    for row in range(22):
        off = bw / 2 * (row % 2)
        for i in range(-12, 13):
            x = i * bw + off
            if me is None:
                me = box(bw - g, .14, bh - g, (x, wy, row * bh + bh / 2), wall_m, .022)
            else:
                o = me.copy(); sc.collection.objects.link(o); o.location = (x, wy + random.uniform(-.012, .012), row * bh + bh / 2)

def props():
    parcel(-5.0, 2.0, 0, 1.6, 1.2, 1.05, .25); parcel(-5.1, 2.0, 1.06, 1.05, .85, .62, -.18); parcel(-3.4, 2.3, 0, .9, .8, .7, -.4)
    parcel(-4.1, -2.0, 0, 1.0, .72, .42, .5)
    cyl(.30, .46, (.55, 1.9, .23), black, 'z', .05); cyl(.18, .5, (.55, 1.9, .71), brass, 'z', .03)

def lights():
    wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True
    bg = wd.node_tree.nodes['Background']; bg.inputs[0].default_value = (.74, .80, .92, 1); bg.inputs[1].default_value = .55
    sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 5.2; sun.color = (1.0, .93, .80); sun.angle = math.radians(1.6)
    s = bpy.data.objects.new('sun', sun); sc.collection.objects.link(s)
    sd = Vector((-.55, -.62, .56)).normalized(); s.rotation_euler = sd.to_track_quat('Z', 'Y').to_euler()
    # a window frame out of shot, between sun and set, for the shadow of its bars
    ctr = Vector((0, 1.2, 1.8)) + sd * 24
    right = Vector((0, 0, 1)).cross(sd).normalized(); up = sd.cross(right)
    rot = sd.to_track_quat('Z', 'Y').to_euler()
    for u in (-12, -8.2, -4.4, -.6, 3.2, 7.0, 10.8):
        o = box(.55, 40, .1, ctr + right * u, ink, 0); o.rotation_euler = rot
        o.visible_camera = False; o.visible_glossy = False; o.visible_diffuse = False
    for v in (-2.4, 2.2, 6.8):
        o = box(60, .50, .1, ctr + up * v, ink, 0); o.rotation_euler = rot
        o.visible_camera = False; o.visible_glossy = False; o.visible_diffuse = False
    def area(loc, target, sx, sy, e, col=(1, 1, 1)):
        l = bpy.data.lights.new('a', 'AREA'); l.shape = 'RECTANGLE'; l.size = sx; l.size_y = sy; l.energy = e; l.color = col
        o = bpy.data.objects.new('a', l); sc.collection.objects.link(o); o.location = loc
        o.rotation_euler = (Vector(loc) - Vector(target)).to_track_quat('Z', 'Y').to_euler(); return o
    area((-2, -8, 8), (0, 0, 1.5), 9, 4, 380)
    area((10, -3, 4), (3, 0, 1.5), 1.2, 6, 260, (.86, .90, 1))
    area((0, 2.6, 7.5), (0, 0, 2), 12, 1.2, 160)

# ------------------------------------------------------------------ compose
cam = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co); sc.camera = co
def look(target, az, el, dist, lens, fstop=None, focus=None, shift=(0, 0)):
    a, e = math.radians(az), math.radians(el)
    off = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))) * dist
    co.location = Vector(target) + off; co.rotation_euler = off.to_track_quat('Z', 'Y').to_euler()
    cam.lens = lens; cam.sensor_width = 36; cam.sensor_fit = 'HORIZONTAL' if W >= H else 'VERTICAL'
    cam.shift_x, cam.shift_y = shift
    if fstop:
        cam.dof.use_dof = True; cam.dof.aperture_fstop = fstop
        cam.dof.focus_distance = (Vector(focus or target) - co.location).length

os.makedirs(OUT, exist_ok=True)
sc.render.image_settings.file_format = 'PNG'
def render(name):
    sc.render.filepath = os.path.abspath(f'{OUT}/{name}.png')
    bpy.ops.render.render(write_still=True)

def grab(fn):
    """Run a builder and return everything it added, so it can be taken away again."""
    before = set(sc.collection.objects)
    fn()
    return [o for o in sc.collection.objects if o not in before]

def drop(objs):
    for o in objs: bpy.data.objects.remove(o, do_unlink=True)

def belt_scene():
    """One period of a loaded conveyor, seen square on; everything repeats every P so the picture tiles."""
    global sc
    P = 24.0
    lights()
    for o in list(sc.collection.objects):
        if o.type == 'LIGHT' and o.data.type == 'AREA' or o.type == 'MESH': bpy.data.objects.remove(o, do_unlink=True)
    sc.world.node_tree.nodes['Background'].inputs[1].default_value = .75
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=2, y_segments=2, size=60)
    bg = obj('back', bm, mat('yellow wall', (.82, .36, .0), .55, bump=.004, bscale=9, vary=.04)); bg.location = (0, 4, 0); bg.rotation_euler = (math.pi / 2, 0, 0)
    box(P * 3, 2.3, .26, (0, 0, -.13), belt, .09)
    for i in range(-8, 32 + 8):                              # moulded ribs and the joint
        box(.05, 2.24, .02, (-P / 2 + i * P / 32 + .2, 0, .004), belt, .008)
    box(P * 3, .10, .34, (0, -1.16, -.50), black, .03)
    for i in range(-8, 24):
        x = -P / 2 + i * P / 16 + .5
        cyl(.34, 2.34, (x, .04, -.62), steel, 'y', .05)
        cyl(.15, .1, (x, -1.22, -.62), black, 'y', .03); screw((x, -1.29, -.62), .07, brass)
    items = [  # x, width, depth, height, turn, tape, label, small print
        (1.6, 2.5, 1.6, 1.55, .07, 'blue', 'UK', 'QX7 4TB'), (4.9, 1.6, 1.2, 2.2, -.11, 'white', 'US', '02134'),
        (7.9, 3.0, 1.7, 1.05, .05, 'black', 'CA', 'K1A 0B1'), (11.3, 2.0, 1.5, 1.8, .14, 'blue', 'NL', '1234 AB'),
        (14.3, 2.3, 1.3, 1.25, -.06, 'red', 'DE', '10115'), (17.6, 2.7, 1.6, 1.9, -.04, 'white', 'JP', '100-0001'),
        (20.9, 1.9, 1.4, 1.2, .12, 'black', 'PO', 'BOX 118'), (23.2, 1.25, 1.1, .9, -.2, 'blue', 'FL', 'FLAT 3B')]
    tapes = {'blue': tape, 'white': mat('paper tape', (.72, .70, .62), .6, bump=.001, bscale=90), 'black': rubber, 'red': red}
    krafts = [kraft, mat('kraft pale', (.48, .31, .15), .7, bump=.004, bscale=25, vary=.14), mat('kraft dark', (.24, .13, .05), .75, bump=.005, bscale=18, vary=.2)]
    for n, (x, w, d, h, rz, tp, cc, code) in enumerate(items):
        png = os.path.join(TMP, f'p{n}.png')
        lw, lh = min(w * .82, 2.0), min(h * .74, 1.05)
        im = Image.new('RGB', (int(lw * 300), int(lh * 300)), (248, 247, 242)); g = ImageDraw.Draw(im)
        iw, ih = im.size
        g.rectangle((0, 0, int(iw * .26), ih), fill=INK)
        g.text((iw * .13, ih * .5), cc, font=font('archivo', int(min(ih * .34, iw * .15)), 900, 112), fill=(255, 210, 63), anchor='mm')
        size = int(min(ih * .36, iw * .70 / max(5, len(code)) / .62))
        g.text((iw * .63, ih * .36), code, font=font('jetbrainsmono', size, 800), fill=INK, anchor='mm')
        rnd = random.Random(n); bx = iw * .32
        while bx < iw * .94:
            bw = rnd.choice((3, 5, 8)); g.rectangle((bx, ih * .62, bx + bw, ih * .9), fill=INK); bx += bw + rnd.choice((4, 6, 9))
        im.save(png); m = paper(f'pl{n}', png)
        for k in (-1, 0, 1):
            e = bpy.data.objects.new('p', None); sc.collection.objects.link(e)
            e.location = (x - P / 2 + k * P, 0, 0); e.rotation_euler = (0, 0, rz)
            box(w, d, h, (0, 0, h / 2 + .012), krafts[n % 3], .05, parent=e)
            box(w + .008, d * .2, .008, (0, 0, h + .014), tapes[tp], .001, parent=e)
            for sx in (-w / 2 - .003, w / 2 + .003): box(.008, d * .2, h * .35, (sx, 0, h * .83), tapes[tp], .001, parent=e)
            bm = bmesh.new(); uv = bm.loops.layers.uv.new('u')
            vs = [bm.verts.new(p) for p in ((-lw / 2, 0, -lh / 2), (lw / 2, 0, -lh / 2), (lw / 2, 0, lh / 2), (-lw / 2, 0, lh / 2))]
            f = bm.faces.new(vs)
            for lp, q in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))): lp[uv].uv = q
            o = obj('lab', bm, m, 30, 0, e); o.location = (rnd.uniform(-.04, .04) * w, -d / 2 - .006, h * .47)
    cam.type = 'ORTHO'; cam.ortho_scale = P
    tilt = math.radians(14)
    co.rotation_euler = (math.pi / 2 - tilt, 0, 0)
    co.location = Vector((0, -30 * math.cos(tilt), .80 + 30 * math.sin(tilt)))

if SHOT == 'belt':
    belt_scene(); sc.view_settings.exposure = -.28; render('belt'); sys.exit()

room(); belt_and_frame(); rollers(); reader(); stamp_frame(); cabinet(); props(); lights()

if SHOT == 'stamp':
    stamp_head(lift=.34); spout(None); paddle()
    label('stamped', (1.08, .08, BZ + .012), (0, 0, -.04), seed=7)
    look((1.40, -.15, BZ + .45), 19, 29, 8.4, 92, fstop=.15, focus=(1.45, -.2, BZ + .05))
    render('stamp'); sys.exit()

def in_hole(n, seed, kind='blank'):
    x, z = hole(n)
    return label(kind, (x, CY + .24, z + .405), (math.radians(55), math.radians((n % 3 - 1) * 2), 0), seed=seed, route=n)

if SHOT == 'holes':
    stamp_head(); spout(None); paddle()
    for n, k, sd in ((1, 'clean', 20), (2, 'stamped', 21), (3, 'stamped', 25), (4, 'clean', 26), (5, 'stamped', 8), (6, 'clean', 22), (7, 'stamped', 31), (8, 'stamped', 23), (9, 'stamped', 24)):
        in_hole(n, sd, k)
    x, z = hole(5)
    look((CX0 + 1.5 * HW, -.3, CZ0 + 1.5 * HH + .2), 18, 15, 16.0, 85)
    bpy.context.view_layer.update()
    pp = [Vector((px, py, pz)) for px in (CX0 - .12, CX0 + 3 * HW + .12) for py in (CY - .1, CY + CD) for pz in (CZ0 - .1, CZ0 + 3 * HH + .62)]
    for _ in range(3):
        bpy.context.view_layer.update()
        uv = [world_to_camera_view(sc, co, p) for p in pp]
        x0, x1 = min(p.x for p in uv), max(p.x for p in uv); y0, y1 = min(p.y for p in uv), max(p.y for p in uv)
        k = min(.96 / (x1 - x0), .92 / (y1 - y0)); cam.lens *= k
        cam.shift_x += ((x0 + x1) / 2 - .5) * k; cam.shift_y += ((y0 + y1) / 2 - .5) * k * H / W
    cam.dof.use_dof = True; cam.dof.aperture_fstop = .25; cam.dof.focus_distance = (Vector((hole(5)[0], CY, hole(5)[1] + .3)) - co.location).length
    render('holes'); sys.exit()

# ---------------------------------------------------------- the request frames
look((.75, 0, 2.3), -14, 18, 40, 100)
bpy.context.view_layer.update()
def fit(points, mx=.015, mt=.03, mb=.02):
    """Lens and shift so that the whole machine is in the frame, nothing clipped."""
    for _ in range(3):
        bpy.context.view_layer.update()
        uv = [world_to_camera_view(sc, co, Vector(p)) for p in points]
        x0, x1 = min(p.x for p in uv), max(p.x for p in uv); y0, y1 = min(p.y for p in uv), max(p.y for p in uv)
        k = min((1 - 2 * mx) / (x1 - x0), (1 - mt - mb) / (y1 - y0))
        cam.lens *= k
        cx, cy = (x0 + x1) / 2 - .5, (y0 + y1) / 2 - .5
        cam.shift_x += cx * k; cam.shift_y += (cy * k - (mb - mt) / 2) * H / W
pts = [(X0 - .3, -1, BZ - .5), (X0 - .3, .9, BZ), (X0, -1, 0), (CX0 + 3 * HW + .2, -.6, CZ0 + 3 * HH + .25), (CX0 + 3 * HW + .2, .7, CZ0 + 3 * HH + .25),
       (CX0 + 3 * HW, -.6, 0), (1.55, -.3, BZ + 2.72), (-.5, 1, BZ + 2.45), (-2.6, -1, 0), (X0 + .5, -1, 0)]
pts += [(PADX, .7, BZ + 3.05)]
fit(pts, .012, .025, .012)
cam.dof.use_dof = True; cam.dof.aperture_fstop = .16; cam.dof.focus_distance = (Vector((.6, -.6, BZ)) - co.location).length
bpy.context.view_layer.update()
sc.render.use_persistent_data = True
HOME = 7

def crumple_at(x): return 1.7 if x < -3.9 else 1.3 if x < -3.3 else .55 if x < -2.5 else .16 if x < -1.0 else .05

# name: (label spec or None, stamp lift, spout route or None, paddle angle, lamp state)
def on_belt(x, kind='blank', cr=None, rz=None):
    cr = crumple_at(x) if cr is None else cr
    return dict(kind=kind, loc=(x, -.04, BZ + .012), rot=(0, 0, .13 * min(1, cr) if rz is None else rz), crumple=cr, seed=2)
STATES = {}
def state(name, lab=None, lift=.66, route=None, pad=0, lamp_=None):
    STATES[name] = (lab, lift, route, pad, lamp_)
XS = [-4.55, -4.15, -3.75, -3.35, -2.95, -2.55, -2.15, -1.7, -1.25, -.85, -.50, -.05, .45, .95, 1.55]
for i, x in enumerate(XS):
    state(f'f{i:02d}', on_belt(x), lamp_='read' if abs(x + .5) < .4 else None)
state('down', on_belt(1.55), lift=.03)
state('up', on_belt(1.55))
state('end', on_belt(2.30))
state('held', on_belt(-.50), lamp_='held')
for i, (x, z, ry, rz) in enumerate(((-3.40, .10, -.28, .35), (-3.52, .26, -.62, .55), (-3.50, .22, -.52, .45))):
    d = on_belt(x, cr=2.0 + .4 * i, rz=rz); d['loc'] = (x, -.30, BZ + z); d['rot'] = (.35, ry, rz)
    state(f'jam{i}', d, lamp_='jam')
for i, a in enumerate((55, 105, 138)):
    state(f'stop{i}', on_belt(-4.55), pad=a)
for n in range(1, 10):
    p = spout_path(n)
    loc, tg, side, up = spout_frame_at(p, .66)
    rot = Matrix((tg, up.cross(tg), up)).transposed().to_euler()
    state(f'r{n}a', dict(kind='blank', loc=tuple(loc + up * .035), rot=tuple(rot), crumple=.03, seed=2), route=n)
    x, z = hole(n)
    state(f'r{n}b', dict(kind='blank', loc=(x, CY + .24, z + .405), rot=(math.radians(55), 0, 0), crumple=.03, seed=2))

def box_of(objs):
    bpy.context.view_layer.update()
    out = []
    for o in objs:
        if o.type not in ('MESH', 'CURVE', 'FONT'): continue
        for c_ in o.bound_box:
            p = world_to_camera_view(sc, co, o.matrix_world @ Vector(c_)); out.append((p.x * W, (1 - p.y) * H))
    return out

def project(o):
    """Where the label paper is: a 9 by 7 grid of screen points, and which cells something stands in front of."""
    dg = bpy.context.evaluated_depsgraph_get()
    base = [v.co.copy() for v in o.data.vertices]
    nx, ny = 120, 80
    def at(i, j): return o.matrix_world @ (base[j * (nx + 1) + i] + Vector((0, 0, .009)))
    def scr(p):
        q = world_to_camera_view(sc, co, p); return [round(q.x * W, 1), round((1 - q.y) * H, 1)]
    grid = [scr(at(round(i * nx / 8), round(j * ny / 6))) for j in range(7) for i in range(9)]
    eye = co.location
    bits = ''
    for j in range(16):
        for i in range(24):
            p = at(round((i + .5) * nx / 24), round((j + .5) * ny / 16))
            d = p - eye; dist = d.length
            hit, loc, _, _, ob, _ = sc.ray_cast(dg, eye, d.normalized(), distance=dist + .1)
            bits += '1' if (not hit or ob.name == o.name or (loc - eye).length > dist - .03) else '0'
    return grid, bits

def set_lamps(kind):
    def lampset(m, col, s):
        b = m.node_tree.nodes['Principled BSDF']
        for k in ('Base Color', 'Emission Color'): b.inputs[k].default_value = (*col, 1)
        b.inputs['Emission Strength'].default_value = s
    lampset(read_lamp, (1.0, .02, .0), 3.0) if kind == 'held' else lampset(read_lamp, (.02, .11, 1.0), 9.0 if kind == 'read' else .6)
    lampset(press_lamp, (1.0, .02, .0), 3.0) if kind == 'jam' else lampset(press_lamp, (.05, .07, .10), .2)

only = arg('only', '')
only = only.split(',') if only else None
meta = {'w': W, 'h': H, 'frames': {}}
if only and os.path.exists(f'{OUT}/frames.json'): meta = json.load(open(f'{OUT}/frames.json'))

# the picture shown before scripts run: the sample label, handwriting and all, waiting at the infeed
rest = grab(lambda: (stamp_head(), spout(None), paddle()))
if not only or 'hero' in only:
    set_lamps(None)
    spec = on_belt(-4.55, 'hand'); hl = grab(lambda: label(**spec)); render('hero'); drop(hl)
rest_box = box_of(rest)
drop(rest)

def build(st):
    lab, lift, route, pad, lamp_ = st
    set_lamps(lamp_)
    objs = grab(lambda: (stamp_head(lift=lift), spout(route), paddle(pad)))
    paper_ = None
    if lab:
        before = set(sc.collection.objects); paper_ = label(**lab); objs += [o for o in sc.collection.objects if o not in before]
    return objs, paper_

def patch(name, st, extra):
    """Render only the part of the picture that differs from the resting machine."""
    objs, paper_ = build(st)
    lab, lift, route, pad, lamp_ = st
    moving = [paper_] if paper_ else []
    if lift != .66 or route is not None or pad or name == 'clear':
        for o in objs:
            if o is not paper_ and (name != 'clear'): moving.append(o)
    pts_ = box_of(moving) + extra
    if lift != .66: pts_ += box_of([o for o in objs if o is not paper_ and abs(o.location.x - 1.55) < .5 and o.location.z > BZ])
    if route is not None: pts_ += rest_box_spout
    if pad: pts_ += rest_box_pad
    if lamp_ in ('read', 'held'): pts_ += lamp_box['read']
    if lamp_ == 'jam': pts_ += lamp_box['jam']
    xs = [p[0] for p in pts_]; ys = [p[1] for p in pts_]
    x0, y0 = max(0, int(min(xs)) - 26), max(0, int(min(ys)) - 22); x1, y1 = min(W, int(max(xs)) + 30), min(H, int(max(ys)) + 34)
    r = sc.render; r.use_border = True; r.use_crop_to_border = True
    r.border_min_x, r.border_max_x = x0 / W, x1 / W; r.border_min_y, r.border_max_y = 1 - y1 / H, 1 - y0 / H
    render(name)
    im = Image.open(f'{OUT}/{name}.png'); w, h = im.size
    info = {'box': [x0, y0, w, h]}
    if paper_:
        bpy.context.view_layer.update()
        info['grid'], info['see'] = project(paper_)
    meta['frames'][name] = info
    r.use_border = False
    drop(objs)

def points_of(fn):
    o = grab(fn); p = box_of(o); drop(o); return p
rest_box_spout = points_of(lambda: spout(None))
rest_box_pad = points_of(lambda: paddle())
lamp_box = {'read': points_of(lambda: [cyl(.2, .2, (-.5 + sx, -.2, BZ + 1.81), ink) for sx in (-.66, .66)]),
            'jam': points_of(lambda: cyl(.25, .35, (-2.09, -.92, BZ + 1.09), ink))}
# "clear" wipes the sample label from the still picture before any frame is laid on it
spec0 = on_belt(-4.55)
tmp = grab(lambda: label(**spec0)); clear_pts = box_of(tmp); drop(tmp)
if not only or 'clear' in only: patch('clear', (None, .66, None, 0, None), clear_pts)
for name, st in STATES.items():
    if only and name not in only: continue
    patch(name, st, [])
json.dump(meta, open(f'{OUT}/frames.json', 'w'))
