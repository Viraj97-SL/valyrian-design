"""Sortwell: a miniature parcel-label sorting machine. Cycles source for every picture.

  python scene.py --shot hero --out renders                 one still (add --w --h --spp to draft)

Shots: hero, tall, stamp, holes. Needs bpy, numpy, pillow, fonttools, brotli. 1 unit = 100 mm.
Label text is drawn here with fonts from design-library and put on real paper meshes.
"""
import bpy, bmesh, math, sys, os, random, tempfile
from mathutils import Vector, Matrix, noise as mnoise
from PIL import Image, ImageDraw, ImageFont
from fontTools.ttLib import TTFont

argv = sys.argv[1:]
def arg(n, d):
    return type(d)(argv[argv.index('--' + n) + 1]) if '--' + n in argv else d
HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = os.path.abspath(os.path.join(HERE, '../../../../design-library/fonts'))
SHOT = arg('shot', 'hero'); OUT = arg('out', 'renders')
SIZE = {'hero': (2200, 900), 'tall': (900, 1100), 'stamp': (1500, 1000), 'holes': (1200, 1300)}[SHOT]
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
sc.view_settings.exposure = arg('exp', -0.42)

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
tape = mat('tape', (.015, .08, .55), .28, coat=.3, bump=.001, bscale=40)
glass_blue = mat('blue lens', (.02, .09, .75), .05, coat=1)
def emit(name, col, s):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Emission Color'].default_value = (*col, 1); b.inputs['Emission Strength'].default_value = s
    return m
lamp = emit('blue lamp', (.02, .11, 1.0), 2.2)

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
LW, LH, PX = 1.55, 1.04, 800        # label size in units, texture pixels per unit
BLUE, INK = (45, 91, 255), (22, 22, 26)

ADDRESSES = {7: ('FLAT 2', '14 HARBOUR ROAD', 'BRINDLEMOOR', 'QX4 7TB'),
             1: ('UNIT 9', '3 KILN YARD', 'ASHCOMBE FEN', 'QX1 2LD'), 2: ('41 ORCHARD WAY', '', 'PENNY CROSS', 'QX2 9HA'),
             5: ('THE OLD DAIRY', 'MILL LANE', 'HOLLOWBY', 'QX5 1NE'), 6: ('FLAT 11', '8 TANNERY ST', 'WRENFORD', 'QX6 4PR'),
             8: ('27 BEACON HILL', '', 'SALTERGATE', 'QX8 3JU'), 9: ('SHOP 4', '60 CANAL SIDE', 'OSTLEY', 'QX9 6MW')}

def label_texture(kind, name, route=7):
    w, h = int(LW * PX), int(LH * PX); k = w / 1170
    base = {'hand': (233, 225, 205), 'read': (240, 236, 224), 'clean': (248, 247, 242), 'stamped': (248, 247, 242)}[kind]
    im = Image.new('RGB', (w, h), base); d = ImageDraw.Draw(im)
    S = lambda v: int(v * k)
    mono = lambda s, wg=500: font('jetbrainsmono', S(s), wg)
    if kind in ('hand', 'read'):
        d.text((S(60), S(40)), 'TO', font=font('archivo', S(54), 800, 112), fill=(120, 40, 30))
        d.rectangle((S(40), S(40), w - S(40), h - S(40)), outline=(150, 70, 55), width=S(5))
        for y in (285, 420, 555, 690): d.line((S(60), S(y), w - S(60), S(y)), fill=(176, 162, 140), width=S(3))
        for s, x, y, sz, ang in (('flat 2,  14 harbour rd', 95, 170, 112, 2.0), ('brindlemore', 180, 310, 118, -1.6),
                                 ('(blue door!)', 640, 440, 82, 4.0), ('qx4  7tb', 120, 540, 130, 1.2)):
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
                z = z * .11 * crumple + mnoise.noise(Vector((x * 5, y * 5, seed))) * .018 * crumple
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
BZ = 2.0                    # belt top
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
        o = cyl(.055, .09, (x + sx, -.20, BZ + 1.80), lamp if sx < 0 else glass_blue, 'z', .025)
    box(.045, 1.24, .006, (x + .02, 0, BZ + .012), lamp, 0)
    curve([(x + .35, .7, BZ + 1.66), (x + .55, .9, BZ + 2.25), (x + 1.2, 1.3, BZ + 1.7), (x + 1.25, 1.5, BZ - .4)], .035, rubber)
    curve([(x + .2, .7, BZ + 1.66), (x + .25, 1.1, BZ + 2.1), (x + .9, 1.5, BZ + 1.4), (x + .9, 1.6, BZ - .6)], .028, tape)

def stamp(x=1.55, lift=.66):
    plate([(x - .36, BZ - .5), (x + .36, BZ - .5), (x + .30, BZ + 1.65), (x + .16, BZ + 1.86), (x - .16, BZ + 1.86), (x - .30, BZ + 1.65)], .24, .92, yellow, .06)
    box(.56, 1.34, .34, (x, .42, BZ + 1.62), yellow, .11)
    cyl(.27, .46, (x, -.08, BZ + 1.62), yellow, 'z', .06)
    cyl(.31, .08, (x, -.08, BZ + 1.89), black, 'z', .025)
    cyl(.085, .50, (x, -.08, BZ + 2.10), steel, 'z', .02)
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=5, radius=.23)
    obj('knob', bm, black, 80).location = (x, -.08, BZ + 2.47)
    cyl(.11, .10, (x, -.08, BZ + 2.28), brass, 'z', .02)
    cyl(.10, 1.10, (x, -.08, BZ + lift + .62), steel, 'z', .01)
    cyl(.17, .10, (x, -.08, BZ + lift + .30), brass, 'z', .02)
    box(.66, .46, .20, (x, -.08, BZ + lift + .15), black, .05)
    box(.60, .40, .06, (x, -.08, BZ + lift + .03), mat('pad', (.015, .06, .50), .55, bump=.002, bscale=30), .012)
    for i in range(9):                                     # return spring
        bpy.ops.mesh.primitive_torus_add(major_radius=.145, minor_radius=.022, location=(x, -.08, BZ + lift + .40 + i * (1.34 - lift - .40) / 8.6))
        o = bpy.context.object; o.data.materials.append(steel)
        for p in o.data.polygons: p.use_smooth = True
    screw((x - .18, .918, BZ + .2), .05); screw((x + .18, .918, BZ + .2), .05)
    box(.78, .045, .22, (x, -.40, BZ + 1.62), black, .01)
    text('3  STAMP', .115, (x, -.428, BZ + 1.62), mat('enamel3', (.82, .82, .80), .3))

ROUTE = 7
# pigeon-holes: 3 x 3, numbered 1..9, open towards the camera
CX0, CZ0, HW, HH, CY, CD = 3.30, .34, 1.46, .98, -.55, 1.15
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
        box(.22, CD - .2, CZ0 - .02, (sx, CY + CD / 2, CZ0 / 2 - .02), black, .04)
    for n in range(1, 10):
        x, z = hole(n)
        plate(rrect(x - .27, z - .13, x + .27, z + .13, .075), .032, CY - .062, brass, .010)
        text(str(n), .185, (x, CY - .068, z - .002), ink, wght=900)
        screw((x - .21, CY - .064, z), .018, steel); screw((x + .21, CY - .064, z), .018, steel)
    box(w * .62, .05, .30, (xm, CY + .02, CZ0 + h + .40), black, .02)
    text('4  ROUTE', .17, (xm, CY - .012, CZ0 + h + .40), mat('enamel4', (.82, .82, .80), .3))

def chute():
    """Curved sheet-steel slide from the end of the belt down to the routed hole."""
    hx, hz = hole(ROUTE)
    path = [Vector((X1 + .18, 0, BZ - .09)), Vector((X1 + .43, -.27, hz + 1.39)), Vector((X1 + .68, -.54, hz + 1.19)), Vector((CX0 + .12, -.80, hz + 1.00))]
    def bez(t):
        a, b, c_, d = path; s = 1 - t
        return a * s ** 3 + b * 3 * s * s * t + c_ * 3 * s * t * t + d * t ** 3
    prof = [(-.70, .20), (-.64, .17), (-.58, .01), (0, 0), (.58, .01), (.64, .17), (.70, .20)]
    rings = []
    for i in range(33):
        t = i / 32; p = bez(t); tg = (bez(min(1, t + .01)) - bez(max(0, t - .01))).normalized()
        side = tg.cross(Vector((0, 0, 1))).normalized(); up = side.cross(tg).normalized()
        k = 1 - .30 * t
        rings.append([p + side * (-u * k) + up * v for u, v in prof])
    bm = bmesh.new(); vs = [[bm.verts.new(p) for p in r] for r in rings]
    for a, b in zip(vs, vs[1:]):
        for i in range(len(a) - 1): bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    o = obj('chute', bm, yellow, 50)
    md = o.modifiers.new('t', 'SOLIDIFY'); md.thickness = .045; md.offset = 0
    bv = o.modifiers.new('b', 'BEVEL'); bv.width = .016; bv.segments = 3; bv.limit_method = 'ANGLE'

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

room(); belt_and_frame(); rollers(); reader(); cabinet(); chute(); props(); lights()

if SHOT in ('hero', 'tall'):
    stamp(lift=.66)
    label('hand', (-4.55, -.02, BZ + .012), (0, 0, .13), crumple=1.7, seed=2)
    label('read', (-.62, -.10, BZ + .012), (0, 0, -.06), crumple=.12, seed=5)
    label('stamped', (1.50, -.04, BZ + .012), (0, 0, .03), seed=7)
    hx, hz = hole(ROUTE)
    label('stamped', (hx + .08, CY - .12, hz + .50), (math.radians(70), math.radians(-7), math.radians(-3)), scale=.86, seed=8)
    if SHOT == 'hero':
        look((.75, 0, 2.02), -16, 21, 40, 100, fstop=.13, focus=(.8, -.6, 2.3))
    else:
        look((-3.6, 0, 2.35), -24, 27, 17, 70, fstop=.4, focus=(-4.5, 0, 2.1))
elif SHOT == 'stamp':
    stamp(lift=.34)
    label('stamped', (1.08, .08, BZ + .012), (0, 0, -.04), seed=7)
    look((1.40, -.15, 2.45), 19, 29, 8.4, 92, fstop=.15, focus=(1.45, -.2, 2.05))
elif SHOT == 'holes':
    stamp(lift=.52)
    for n, k, sd in ((1, 'clean', 20), (2, 'stamped', 21), (5, 'stamped', 8), (6, 'clean', 22), (8, 'stamped', 23), (9, 'stamped', 24)):
        x, z = hole(n)
        label(k, (x + random.uniform(-.03, .03), CY + .34, z + .44), (math.radians(64), math.radians(random.uniform(-2.5, 2.5)), 0), scale=.75, seed=sd, route=n)
    hx, hz = hole(7)
    label('stamped', (hx + .05, CY - .16, hz + .52), (math.radians(60), math.radians(9), math.radians(-7)), scale=.79, seed=31)
    look((5.45, -.3, 1.95), 19, 15, 15.5, 85, fstop=.22, focus=(hx + 1.2, -.4, hz + .9))

os.makedirs(OUT, exist_ok=True)
sc.render.image_settings.file_format = 'PNG'
sc.render.filepath = os.path.abspath(f'{OUT}/{SHOT}.png')
bpy.ops.render.render(write_still=True)
