"""Pictures for the engineer-portfolio site. Blender 5.3 as a module (bpy), Cycles CPU.

    python scene.py --shot hero --out images_raw [--scale 0.5 --spp 64]
    shots: hero hero_tall tray bead_red bead_cream gate scales cards counter beads all
Then: python scene.py --pack images_raw images   (crops and writes the WebP files)

The bead positions in the hero come from the samples in content.js.
The font for engraved numbers: set ENGRAVE=/path/to/besley.ttf (falls back to Blender's own).
"""
import sys, os, re, math, random

HERE = os.path.dirname(os.path.abspath(__file__))
argv = sys.argv[1:]
def arg(n, d): return type(d)(argv[argv.index('--' + n) + 1]) if '--' + n in argv else d

def content():
    """Read what the pictures need from content.js, without running it."""
    src = open(os.path.join(HERE, 'content.js'), encoding='utf-8').read()
    src = re.sub(r'/\*.*?\*/', '', src, flags=re.S)
    def array(key):
        i = src.index('[', re.search(r'\b%s:\s*\[' % key, src).start()); depth = 0
        for j in range(i, len(src)):
            depth += {'[': 1, ']': -1}.get(src[j], 0)
            if not depth: return src[i:j + 1]
    def string(key): return re.search(r'\b%s:\s*"((?:[^"\\]|\\.)*)"' % key, src).group(1)
    c = {k: string(k) for k in ('counter', 'counterPlate', 'drawerLabel', 'cardTab', 'cardTitle', 'cardFoot')}
    c.update({k: re.findall(r'"((?:[^"\\]|\\.)*)"', array(k)) for k in ('tabs', 'cardLines')})
    c['samples'] = [(float(a), int(b)) for a, b in re.findall(r'\[\s*([0-9]*\.?[0-9]+)\s*,\s*([01])\s*\]', array('samples'))]
    c['start'] = float(re.search(r'\bstart:\s*([0-9.]+)', src).group(1))
    return c

C = content()

# ---------------------------------------------------------------- packing
def pack(raw, out):
    from PIL import Image, ImageChops, ImageFilter
    os.makedirs(out, exist_ok=True)
    def save(name, src, width=None, q=82, alpha=False, shade=.82):
        if not os.path.exists(os.path.join(raw, src + '.png')): return
        im = Image.open(os.path.join(raw, src + '.png')).convert('RGBA' if alpha else 'RGB')
        if alpha:   # lift the faint haze the shadow catcher leaves, and soften the cut edges
            a = im.getchannel('A').point(lambda v: 0 if v < 14 else round((v - 14) * (255 / 241) * (1 if v > 245 else shade)))
            fade = Image.new('L', (im.width - 8, im.height - 8), 255); edge = Image.new('L', im.size, 0); edge.paste(fade, (4, 4))
            im.putalpha(ImageChops.multiply(a, edge.filter(ImageFilter.GaussianBlur(3))))
        if width and width < im.width:
            im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
        p = os.path.join(out, name + '.webp')
        im.save(p, 'WEBP', quality=q, method=6, alpha_quality=72)
        print(name, im.size, os.path.getsize(p) // 1024, 'KB')
    save('hero', 'hero', q=90); save('hero-1200', 'hero', 1200, q=84)
    save('hero-tall', 'hero_tall', q=87)
    save('tray', 'tray', q=84); save('tray-700', 'tray', 700, q=80)
    for n in ('bead-red', 'bead-cream'): save(n, n.replace('-', '_'), alpha=True, q=86)
    save('gate', 'gate', alpha=True, q=78, shade=.55)
    for n in ('scales', 'cards', 'counter'):
        save(n, n, q=84); save(n + '-600', n, 600, q=80)

if '--pack' in argv:
    i = argv.index('--pack'); pack(argv[i + 1], argv[i + 2]); sys.exit()

import bpy, bmesh
from mathutils import Vector, Matrix

SHOT = arg('shot', 'hero'); OUT = arg('out', 'images_raw'); SCALE = arg('scale', 1.0); SPP = arg('spp', 96)
os.makedirs(OUT, exist_ok=True)
rng = random.Random(3)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
c = sc.cycles
c.device = 'CPU'; c.samples = SPP; c.use_adaptive_sampling = True; c.adaptive_threshold = .015
c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_prefilter = 'ACCURATE'; c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'; c.max_bounces = 7; c.sample_clamp_indirect = 6
c.caustics_reflective = False; c.caustics_refractive = False
sc.view_settings.view_transform = 'AgX'
try: sc.view_settings.look = 'AgX - Medium High Contrast'
except Exception as e: print(e)
FONT = None
if os.environ.get('ENGRAVE'): FONT = bpy.data.fonts.load(os.environ['ENGRAVE'])

# ---------------------------------------------------------------- materials
def mat(name, color, rough=.4, metal=0.0, coat=0.0, noise=None, bump=None, rvar=0.0, color2=None, stretch=(1, 1, 1), sss=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    t = m.node_tree; b = t.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .08
    if sss:
        b.inputs['Subsurface Weight'].default_value = sss; b.inputs['Subsurface Scale'].default_value = .02
    tc = t.nodes.new('ShaderNodeTexCoord'); mp = t.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = stretch
    geo = t.nodes.new('ShaderNodeNewGeometry')
    t.links.new(geo.outputs['Position'], mp.inputs[0])
    def nz(scale, detail=5):
        n = t.nodes.new('ShaderNodeTexNoise'); t.links.new(mp.outputs[0], n.inputs['Vector'])
        n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail
        n.inputs['Roughness'].default_value = .62; return n.outputs[0]
    if color2:
        r = t.nodes.new('ShaderNodeValToRGB'); e = r.color_ramp.elements
        e[0].position = .36; e[0].color = (*color2, 1); e[1].position = .66; e[1].color = (*color, 1)
        t.links.new(nz(noise or 8, 8), r.inputs[0]); t.links.new(r.outputs[0], b.inputs['Base Color'])
    if rvar:
        mr = t.nodes.new('ShaderNodeMapRange')
        mr.inputs['From Min'].default_value = .3; mr.inputs['From Max'].default_value = .7
        mr.inputs['To Min'].default_value = max(.02, rough - rvar); mr.inputs['To Max'].default_value = rough + rvar
        t.links.new(nz(23), mr.inputs[0]); t.links.new(mr.outputs[0], b.inputs['Roughness'])
    if bump:
        scale, strength = bump
        bp = t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = strength; bp.inputs['Distance'].default_value = .004
        t.links.new(nz(scale, 8), bp.inputs['Height']); t.links.new(bp.outputs[0], b.inputs['Normal'])
    return m

BRASS   = mat('brass', (.80, .56, .24), .24, 1, noise=6, color2=(.52, .32, .12), rvar=.12, bump=(90, .08))
BRASS_D = mat('brass_dark', (.30, .19, .08), .38, 1, noise=12, color2=(.16, .09, .04), rvar=.14)
PLUM    = mat('plum', (.070, .014, .034), .30, 0, coat=.5, rvar=.08, bump=(260, .06))
FELT    = mat('felt', (.215, .245, .165), .95, 0, noise=34, color2=(.175, .205, .135), bump=(420, .9))
ASH     = mat('ash', (.60, .45, .30), .42, 0, noise=3.2, color2=(.36, .24, .14), stretch=(.55, 7, 7), rvar=.1, bump=(30, .18), coat=.12)
PLASTER = mat('plaster', (.74, .57, .45), .92, 0, noise=2.2, color2=(.66, .50, .39), bump=(38, .55))
PORC    = mat('porcelain', (.80, .73, .56), .16, 0, coat=.4, noise=60, color2=(.74, .66, .49), sss=.15)
LACQ    = mat('lacquer', (.46, .030, .012), .15, 0, coat=.6, noise=40, color2=(.32, .018, .010))
CARD    = mat('card', (.78, .69, .50), .85, 0, noise=14, color2=(.70, .60, .42), bump=(300, .4))
CARD_R  = mat('card_red', (.50, .09, .035), .8, 0, bump=(300, .3))
INK     = mat('ink', (.018, .008, .012), .55)
WHITE   = mat('enamel_white', (.76, .70, .56), .28, 0, coat=.3, rvar=.06)
OAK     = mat('oak', (.30, .17, .075), .36, 0, noise=4, color2=(.14, .07, .03), stretch=(.6, 9, 9), bump=(40, .15), coat=.25)

# ---------------------------------------------------------------- geometry
def link(o):
    sc.collection.objects.link(o); return o

def mesh(name, bm, m, parent=None, smooth=35):
    bm.normal_update(); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(m)
    for p in me.polygons: p.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(smooth))
    o = link(bpy.data.objects.new(name, me))
    if parent: o.parent = parent
    return o

def box(size, loc, m, bev=.004, parent=None, rot=(0, 0, 0)):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    o = mesh('box', bm, m, parent, 50); o.location = loc; o.rotation_euler = rot
    if bev:
        md = o.modifiers.new('b', 'BEVEL'); md.width = min(bev, min(size) * .45); md.segments = 3; md.harden_normals = False
        for p in o.data.polygons: p.use_smooth = True
    return o

def lathe(profile, loc, m, parent=None, seg=56, rot=(0, 0, 0), smooth=32):
    """profile: list of (radius, z)."""
    bm = bmesh.new()
    rings = [[bm.verts.new((r * math.cos(2 * math.pi * j / seg), r * math.sin(2 * math.pi * j / seg), z)) for j in range(seg)] for r, z in profile]
    for a, b in zip(rings, rings[1:]):
        for j in range(seg): bm.faces.new((a[j], a[(j + 1) % seg], b[(j + 1) % seg], b[j]))
    for r in (rings[0], rings[-1]): bm.faces.new(r)
    o = mesh('lathe', bm, m, parent, smooth); o.location = loc; o.rotation_euler = rot
    return o

def cyl(r, h, loc, m, parent=None, rot=(0, 0, 0), bev=None, seg=48):
    b = min(r, h) * .18 if bev is None else bev
    return lathe([(r - b, 0), (r, b), (r, h - b), (r - b, h)], loc, m, parent, seg, rot)

def rod(p, q, r, m, parent=None):
    p, q = Vector(p), Vector(q); d = q - p
    o = cyl(r, d.length, p, m, parent, bev=r * .2, seg=16)
    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('Z', 'Y')
    return o

def sphere(r, loc, m, parent=None):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=4, radius=r)
    o = mesh('ball', bm, m, parent, 80); o.location = loc
    return o

def text(s, size, loc, m, parent=None, rot=(0, 0, 0), depth=.0006, align='CENTER'):
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = s; cu.size = size; cu.align_x = align; cu.align_y = 'CENTER'; cu.extrude = depth
    if FONT: cu.font = FONT
    cu.materials.append(m)
    o = link(bpy.data.objects.new('t', cu)); o.location = loc; o.rotation_euler = rot
    if parent: o.parent = parent
    return o

def empty(loc, rz=0.0):
    e = link(bpy.data.objects.new('e', None)); e.location = loc; e.rotation_euler = (0, 0, rz); return e

# ---------------------------------------------------------------- instrument 1: the sorting tray
R = .0228
def bead(loc, red, parent=None):
    o = sphere(R, loc, LACQ if red else PORC, parent); o.scale = (1, 1, .94); return o

def bead_slots(data):
    cols = {}
    for s, y in data: cols.setdefault(min(19, int(s * 20 + 1e-6)), []).append(y)
    for i, ys in sorted(cols.items()):
        ys.sort(reverse=True)  # red beads at the front, where they are easy to count
        for k, y in enumerate(ys):
            yield (-.475 + i * .05 + rng.uniform(-.0012, .0012), -.292 + k * .0462 + rng.uniform(-.0012, .0012), .040 + R * .9), y

def tray(parent, data=None, gate_at=None):
    box((1.12, .68, .028), (0, 0, .026), FELT, .002, parent)
    for k in range(21):
        box((.0042, .63, .006), (-.5 + k * .05, .004, .042), BRASS, .002, parent)
    for x in (-.548, .548):
        box((.036, .76, .086), (x, -.012, .043), PLUM, .009, parent)
    box((1.132, .036, .086), (0, .346, .043), PLUM, .009, parent)
    box((1.132, .072, .070), (0, -.362, .035), PLUM, .009, parent)
    box((1.05, .052, .006), (0, -.362, .072), BRASS, .002, parent)        # the ruler
    for k in range(21):
        big = k % 5 == 0
        box((.0028, .016 if big else .009, .0012), (-.5 + k * .05, -.343 - (0 if big else -.0035), .0756), INK, 0, parent)
    for k, s in ((0, '0'), (5, '.25'), (10, '.5'), (15, '.75'), (20, '1')):
        text(s, .027, (-.5 + k * .05, -.373, .0755), INK, parent)
    for x in (-.548, .548):
        for y in (-.362, .346):
            cyl(.011, .006, (x, y, .085), BRASS, parent)
    if data:
        for p, y in bead_slots(data): bead(p, y, parent)
    if gate_at is not None: gate(parent, gate_at)

def gate(parent, x):
    g = empty((x, 0, 0)); g.parent = parent
    box((.009, .760, .046), (0, -.008, .112), BRASS, .0035, g)   # a tall fence, easy to read
    box((.013, .760, .009), (0, -.008, .139), BRASS_D, .003, g)
    for y in (-.362, .346):
        box((.034, .040, .022), (0, y, .097), BRASS, .006, g)
    lathe([(.012, 0), (.015, .008), (.008, .016), (.008, .03), (.022, .04), (.024, .052), (.016, .063), (.003, .066)], (0, -.388, .140), BRASS, g)
    return g

# ---------------------------------------------------------------- instrument 2: the balance
def balance(parent, tilt=.07):
    cyl(.17, .030, (0, 0, 0), PLUM, parent, bev=.008)
    cyl(.145, .008, (0, 0, .030), BRASS, parent)
    lathe([(.05, .038), (.052, .052), (.028, .075), (.017, .11), (.014, .46), (.024, .49), (.017, .505), (.012, .60), (.006, .61)], (0, 0, 0), BRASS, parent)
    H = .555; L = .30; dz = L * math.sin(tilt); dx = L * math.cos(tilt)
    rod((-dx, 0, H - dz), (dx, 0, H + dz), .0085, BRASS, parent)
    sphere(.022, (0, -.012, H), BRASS_D, parent)
    rod((0, -.028, H), (math.sin(tilt) * .17, -.028, H - math.cos(tilt) * .17), .0032, INK, parent)
    pts = [(math.sin(a) * .185, -.022, H - math.cos(a) * .185) for a in [i / 40 * .8 - .4 for i in range(41)]]
    for p, q in zip(pts, pts[1:]): rod(p, q, .0032, BRASS, parent)
    for i in range(-5, 6):
        a = i * .07; l = .026 if i == 0 else .013
        rod((math.sin(a) * .185, -.024, H - math.cos(a) * .185), (math.sin(a) * (.185 + l), -.024, H - math.cos(a) * (.185 + l)), .0016, INK, parent)
    for side in (-1, 1):
        top = Vector((side * dx, 0, H + side * dz))
        sphere(.012, top, BRASS, parent)
        pz = top.z - .36
        for k in range(3):
            a = 2 * math.pi * k / 3 + .5
            rod(top, (top.x + .115 * math.cos(a), .115 * math.sin(a), pz + .022), .0019, BRASS, parent)
        lathe([(.02, 0), (.09, .004), (.122, .018), (.128, .026), (.123, .028), (.088, .013), (.02, .010)], (top.x, 0, pz), BRASS, parent)
        if side < 0:  # the reference weights
            for x, y, r, h in ((-.035, .01, .042, .062), (.048, -.02, .031, .046), (.02, .06, .022, .034)):
                cyl(r, h, (top.x + x, y, pz + .011), BRASS_D, parent, bev=.006)
                lathe([(r * .28, 0), (r * .2, .009), (r * .38, .017), (r * .34, .026), (r * .1, .030)], (top.x + x, y, pz + .011 + h), BRASS_D, parent)
        else:         # the candidate, weighed as porcelain beads
            for x, y, z in ((-.045, 0, 0), (0, -.035, 0), (.045, .005, 0), (.004, .038, 0), (-.01, .004, .034), (.026, .012, .033)):
                bead((top.x + x, y, pz + .033 + z), False, parent)
    for x, r in ((-.27, .034), (-.20, .027), (-.145, .021)):    # spare weights on the bench
        cyl(r, r * 1.5, (x, -.15, 0), BRASS, parent, bev=.005)
        lathe([(r * .28, 0), (r * .2, .008), (r * .38, .015), (r * .1, .024)], (x, -.15, r * 1.5), BRASS, parent)

# ---------------------------------------------------------------- instrument 3: the card index
def card(parent, y, z, lean, m=CARD, tab=None, label=None, w=.34, h=.205):
    e = empty((rng.uniform(-.004, .004), y, z)); e.parent = parent; e.rotation_euler = (lean, rng.uniform(-.006, .006), 0)
    box((w, .0028, h), (0, 0, h / 2), m, .0008, e)
    if tab is not None:
        box((.07, .0028, .036), (tab, 0, h + .012), m, .006, e)
        if label: text(label, .022, (tab, -.0022, h + .013), INK, e, (math.pi / 2, 0, 0))
    return e

def card_index(parent):
    W, D, H = .42, .50, .14
    box((W, D, .022), (0, 0, .022), OAK, .004, parent)
    for x in (-W / 2 + .012, W / 2 - .012): box((.024, D, H), (x, 0, .011 + H / 2), OAK, .006, parent)
    box((W, .030, H + .012), (0, -D / 2, .011 + (H + .012) / 2), OAK, .006, parent)
    box((W, .024, H + .03), (0, D / 2, .011 + (H + .03) / 2), OAK, .006, parent)
    for x in (-W / 2 + .012, W / 2 - .012):
        for y in (-D / 2, D / 2): box((.03, .05, .012), (x, y, .006), BRASS, .003, parent)
    fy = -D / 2 - .0165
    box((.17, .005, .062), (0, fy, .105), BRASS, .002, parent)
    box((.148, .006, .042), (0, fy - .001, .105), CARD, .001, parent)
    text(C['drawerLabel'], .016, (0, fy - .0048, .105), INK, parent, (math.pi / 2, 0, 0))
    lathe([(.030, 0), (.028, .007), (.012, .012), (.012, .022), (.022, .028), (.019, .038), (.004, .042)], (0, -D / 2 - .014, .047), BRASS, parent, rot=(math.pi / 2, 0, 0))
    y = -.205; i = 0
    while y < .21:
        tab = (-.11, 0, .11)[i % 3] if i % 4 == 1 else None
        lab = C['tabs'][(i // 4) % len(C['tabs'])] if tab is not None else None
        card(parent, y, .032, -.10 + rng.uniform(-.03, .03) - (.12 if y < -.03 else -.04), CARD, tab, lab, h=.150 + rng.uniform(-.004, .004))
        y += .0125; i += 1
    p = card(parent, -.028, .165, -.05, CARD, -.10, C['cardTab'], h=.228)
    def line(words, size, z, m=INK):   # shrinks a long line so that it stays on the card
        o = text(words, size, (-.153, -.0024, z), m, p, (math.pi / 2, 0, 0), depth=.0002, align='LEFT')
        bpy.context.view_layer.update()
        if o.dimensions.x > .306: o.data.size = size * .306 / o.dimensions.x
    line(C['cardTitle'], .029, .198)
    box((.306, .0008, .0028), (0, -.0022, .178), CARD_R, 0, p)
    for k, words in enumerate(C['cardLines'][:5]): line(words, .0182, .155 - k * .0235)
    line(C['cardFoot'], .0125, .036, CARD_R)

# ---------------------------------------------------------------- the cost counter
def counter(parent, value=None):
    value = (value or C['counter'])[-5:].rjust(5, '0')
    box((.46, .17, .030), (0, 0, .015), OAK, .006, parent)
    for x in (-.195, .195):
        box((.040, .14, .17), (x, 0, .115), PLUM, .016, parent)
        cyl(.028, .018, (x + (.020 if x > 0 else -.038), 0, .118), BRASS, parent, rot=(0, math.pi / 2, 0))
    rod((-.20, 0, .118), (.20, 0, .118), .008, BRASS_D, parent)
    r = .066; cz = .118
    for i, ch in enumerate(value):
        x = -.132 + i * .066
        cyl(r, .060, (x - .030, 0, cz), INK if i == 4 else WHITE, parent, rot=(0, math.pi / 2, 0), bev=.003, seg=96)
        d = int(ch); turn = 0 if i < 4 else .22
        for off in (-2, -1, 0, 1, 2):
            a = off * math.radians(36) + turn
            t = text(str((d + off) % 10), .058, (x, -(r + .0008) * math.cos(a), cz - (r + .0008) * math.sin(a)), WHITE if i == 4 else INK, parent, (math.pi / 2 + a, 0, 0))
        for e in (-.0315, .0315):
            cyl(r + .004, .004, (x + e - .002, 0, cz), BRASS, parent, rot=(0, math.pi / 2, 0), bev=.001, seg=96)
    for z in (.156, .080):   # the reading window: two brass lips
        box((.35, .007, .030), (0, -r - .007, z), BRASS, .002, parent)
    box((.19, .006, .030), (0, -.088, .016), BRASS, .002, parent)
    text(C['counterPlate'], .0105, (0, -.0915, .016), INK, parent, (math.pi / 2, 0, 0))

# ---------------------------------------------------------------- room and light
def room(wall=True, bench_front=-.80):
    x = -4.0
    k = 0
    for y0 in [bench_front + .26 * i for i in range(12)]:        # planks
        if y0 > .62: break
        o = box((9, .256, .08), (x + 4.0 + rng.uniform(-.2, .2), y0 + .13, -.04), ASH, .0045); k += 1
    if wall: box((12, .1, 7), (0, .92, .5), PLASTER, 0)

def sun_and_sky(window=True, strength=5.2):
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (.66, .71, .84, 1); bg.inputs[1].default_value = .34
    d = Vector((.56, .50, -.66)).normalized()                    # morning, from the left
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = strength; l.color = (1.0, .90, .76); l.angle = math.radians(.55)
    o = link(bpy.data.objects.new('sun', l)); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('-Z', 'Y')
    a = bpy.data.lights.new('soft', 'AREA'); a.shape = 'RECTANGLE'; a.size = 1.6; a.size_y = 1.1; a.energy = 14; a.color = (.92, .93, 1.0)
    s = link(bpy.data.objects.new('soft', a)); s.location = (-1.9, -1.2, 1.3); s.visible_camera = False
    s.rotation_euler = (Vector((0, 0, .2)) - s.location).to_track_quat('-Z', 'Y').to_euler()
    a = bpy.data.lights.new('strip', 'AREA'); a.shape = 'RECTANGLE'; a.size = .14; a.size_y = 1.6; a.energy = 9; a.color = (1.0, .78, .55)
    s = link(bpy.data.objects.new('strip', a)); s.location = (1.7, -.1, .8); s.visible_camera = False
    s.rotation_euler = (Vector((0, 0, .2)) - s.location).to_track_quat('-Z', 'Y').to_euler()
    if window:
        # a window frame between the sun and the wall: it is what says "morning"
        u = d.cross(Vector((0, 0, 1))).normalized(); v = u.cross(d).normalized()
        centre = Vector((.20, .80, .80)) - d * 3.2
        def bar(cu, cv, wu, wv):
            bm = bmesh.new()
            pts = [centre + u * (cu + sx * wu / 2) + v * (cv + sy * wv / 2) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            bm.faces.new([bm.verts.new(p) for p in pts])
            o = mesh('gobo', bm, INK); o.visible_camera = False; o.visible_diffuse = False; o.visible_glossy = False
        # mullions (upright and slightly leaning) and a transom; panes about .5 wide
        for cu in (-.86, -.30, .26, .82): bar(cu, .2, .085, 2.2)
        bar(0, .50, 2.6, .085)
        bar(0, 1.20, 3.6, .55)
        bar(1.70, .2, .8, 2.4)

def camera(pos, look, lens, res, fstop=None, focus=None, ortho=None, shift=(0, 0)):
    cam = bpy.data.cameras.new('c'); o = link(bpy.data.objects.new('c', cam)); sc.camera = o
    o.location = pos; o.rotation_euler = (Vector(look) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    cam.sensor_width = 36; cam.lens = lens; cam.shift_x, cam.shift_y = shift
    if ortho: cam.type = 'ORTHO'; cam.ortho_scale = ortho
    if fstop:
        cam.dof.use_dof = True; cam.dof.aperture_fstop = fstop
        cam.dof.focus_distance = (Vector(focus or look) - Vector(pos)).length
    sc.render.resolution_x = round(res[0] * SCALE); sc.render.resolution_y = round(res[1] * SCALE)

def render(name):
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA' if sc.render.film_transparent else 'RGB'
    sc.render.filepath = os.path.abspath(os.path.join(OUT, name + '.png'))
    bpy.ops.render.render(write_still=True)

# ---------------------------------------------------------------- shots
TOP_W, TOP_RES = 1.24, (1400, 992)

def shot(name):
    if name == 'hero':
        room(bench_front=-2.36); sun_and_sky()
        c.adaptive_threshold = .006
        tray(empty((-.34, -.27, 0), -.15), C['samples'], C['start'] - .5)
        balance(empty((.53, .17, 0), -.12))
        card_index(empty((.93, -.30, 0), -.34))
        counter(empty((-.22, .42, 0), .05))
        camera((.05, -3.55, 1.62), (.11, 0, .335), 58, (2400, 1412), fstop=2.6, focus=(-.15, -.25, .15))
    elif name == 'hero_tall':   # its own arrangement: close on the tray, the balance behind it
        room(bench_front=-2.36); sun_and_sky()
        c.adaptive_threshold = .008
        tray(empty((0, -.34, 0), -.05), C['samples'], C['start'] - .5)
        balance(empty((.02, .36, 0), -.04))
        camera((.06, -3.05, 2.20), (.0, -.08, .20), 76, (1000, 1120), fstop=2.4, focus=(0, -.2, .1))
    elif name in ('tray', 'bead_red', 'bead_cream', 'gate'):
        sun_and_sky(window=False, strength=3.6)
        root = empty((0, 0, 0))
        if name == 'tray':
            box((3, 3, .1), (0, 0, -.05), ASH, 0); tray(root)
            camera((0, 0, 3), (0, 0, 0), 50, TOP_RES, ortho=TOP_W)
        else:
            # sprites: same light, transparent film, a catcher that keeps only the shadow
            sc.render.film_transparent = True
            floor = box((1, 1, .02), (0, 0, .030 if name != 'gate' else .075), FELT, 0); floor.is_shadow_catcher = True
            px = TOP_RES[0] / TOP_W
            if name == 'gate':
                gate(root, 0); w, h = .20, .92
            else:
                bead((0, 0, .040 + R * .9), name == 'bead_red', root); w = h = .128
            camera((0, 0, 3), (0, 0, 0), 50, (round(w * px), round(h * px)), ortho=max(w, h))   # same pixels per unit as the tray
    elif name == 'scales':
        room(); sun_and_sky(); balance(empty((0, 0, 0), -.18))
        camera((-.55, -2.05, .78), (-.01, 0, .29), 70, (1000, 1200), fstop=.9, focus=(0, 0, .35))
    elif name == 'cards':
        room(); sun_and_sky(); card_index(empty((0, 0, 0), -.30)); counter(empty((-.62, .42, 0), .25))
        camera((-.34, -1.28, .80), (.0, -.02, .22), 70, (1000, 1200), fstop=2.2, focus=(0, -.04, .31))
    elif name == 'counter':
        room(); sun_and_sky(); counter(empty((0, 0, 0), -.16))
        camera((-.20, -.98, .36), (.012, 0, .100), 70, (1600, 800), fstop=.8, focus=(0, -.07, .11))

if SHOT == 'all':
    import subprocess
    for s in ('hero', 'hero_tall', 'tray', 'bead_red', 'bead_cream', 'gate', 'scales', 'cards', 'counter'):
        subprocess.run([sys.executable, os.path.abspath(__file__), '--shot', s, '--out', OUT, '--scale', str(SCALE), '--spp', str(SPP)], check=True)
elif ',' in SHOT:
    import subprocess
    for one in SHOT.split(','):
        subprocess.run([sys.executable, os.path.abspath(__file__), '--shot', one, '--out', OUT, '--scale', str(SCALE), '--spp', str(SPP)], check=True)
else:
    shot(SHOT); render(SHOT)
