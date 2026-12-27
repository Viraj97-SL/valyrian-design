# Backplates for the stage 1 stills. Top-down ortho, 1 unit = 100 CSS px, y down, so HTML text lands on the objects.
# /tmp/bpy/bin/python scenes.py <outDir> <name> [...]   names: diary folder drawers cloth stone slate, each -d or -m
import bpy, bmesh, math, random, sys, os
from mathutils import Vector
OUT, NAMES = sys.argv[1], sys.argv[2:]
random.seed(4)

def reset(w, h, scale):
    global sc, W, H, MATS
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene; W, H, MATS = w, h, {}
    sc.render.engine = 'CYCLES'; c = sc.cycles; c.device = 'CPU'; c.samples = 32; c.use_adaptive_sampling = True; c.adaptive_threshold = .03
    c.use_denoising = True; c.max_bounces = 5
    sc.render.resolution_x, sc.render.resolution_y = int(w * scale), int(h * scale)
    sc.view_settings.view_transform = 'Standard'
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = max(w, h) / 100
    o = bpy.data.objects.new('c', cam); sc.collection.objects.link(o); o.location = (w / 200, -h / 200, 30); sc.camera = o

def sun(dirx, diry, strength, col, soft, world, wcol):
    l = bpy.data.lights.new('s', 'SUN'); l.energy = strength; l.color = col; l.angle = soft
    o = bpy.data.objects.new('s', l); sc.collection.objects.link(o)
    o.rotation_euler = Vector((dirx, diry, -1)).to_track_quat('-Z', 'Y').to_euler()
    wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True
    bg = wd.node_tree.nodes['Background']; bg.inputs[0].default_value = (*wcol, 1); bg.inputs[1].default_value = world

def lin(h):
    return tuple(((int(h[i:i+2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (0, 2, 4))

def mat(name, a, b=None, rough=.8, metal=0, stretch=(1, 1, 1), scale=3, bump=.2, dist=.02, coat=0, weave=0, pits=0):
    key = (name, a, b)
    if key in MATS: return MATS[key]
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; bs = t.nodes['Principled BSDF']
    bs.inputs['Roughness'].default_value = rough; bs.inputs['Metallic'].default_value = metal
    bs.inputs['Coat Weight'].default_value = coat; bs.inputs['Coat Roughness'].default_value = .08
    N = lambda k: t.nodes.new(k); L = t.links.new
    tc = N('ShaderNodeTexCoord'); mp = N('ShaderNodeMapping'); L(tc.outputs['Object'], mp.inputs[0]); mp.inputs['Scale'].default_value = stretch
    nz = N('ShaderNodeTexNoise'); L(mp.outputs[0], nz.inputs['Vector']); nz.inputs['Scale'].default_value = scale; nz.inputs['Detail'].default_value = 8; nz.inputs['Roughness'].default_value = .65
    rp = N('ShaderNodeValToRGB'); L(nz.outputs[0], rp.inputs[0]); e = rp.color_ramp.elements
    e[0].position, e[0].color = .35, (*lin(a), 1); e[1].position, e[1].color = .68, (*lin(b or a), 1)
    L(rp.outputs[0], bs.inputs['Base Color'])
    height = nz.outputs[0]
    if weave:
        hs = []
        for axis in ('X', 'Y'):
            wv = N('ShaderNodeTexWave'); wv.bands_direction = axis; wv.inputs['Scale'].default_value = weave; wv.inputs['Distortion'].default_value = 2.5; wv.inputs['Detail'].default_value = 2
            L(tc.outputs['Object'], wv.inputs['Vector']); hs.append(wv.outputs[0])
        add = N('ShaderNodeMath'); add.operation = 'MULTIPLY'; L(hs[0], add.inputs[0]); L(hs[1], add.inputs[1]); height = add.outputs[0]
    if pits:
        vo = N('ShaderNodeTexVoronoi'); L(mp.outputs[0], vo.inputs['Vector']); vo.inputs['Scale'].default_value = pits
        r2 = N('ShaderNodeMapRange'); L(vo.outputs['Distance'], r2.inputs[0]); r2.inputs[2].default_value = .22
        mu = N('ShaderNodeMath'); mu.operation = 'MULTIPLY'; L(height, mu.inputs[0]); L(r2.outputs[0], mu.inputs[1]); height = mu.outputs[0]
    bp = N('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = dist; L(height, bp.inputs['Height']); L(bp.outputs[0], bs.inputs['Normal'])
    MATS[key] = m; return m

def link(name, me, m):
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); me.materials.append(m); return o

def slab(x, y, w, h, z0, z1, m, r=6, bev=2, rot=0):
    """A rounded-corner slab given in CSS px: corner radius r, edge bevel bev, rot in degrees about its centre."""
    w2, h2, r = w / 200, h / 200, max(.1, min(r, w / 2, h / 2)) / 100
    pts = []
    for cx, cy, a0 in ((w2 - r, h2 - r, 0), (-w2 + r, h2 - r, 90), (-w2 + r, -h2 + r, 180), (w2 - r, -h2 + r, 270)):
        for i in range(9):
            a = math.radians(a0 + i * 90 / 8); pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    bm = bmesh.new(); vs = [bm.verts.new((px, py, z0 / 100)) for px, py in pts]; f = bm.faces.new(vs)
    ex = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, verts=[v for v in ex['geom'] if isinstance(v, bmesh.types.BMVert)], vec=(0, 0, (z1 - z0) / 100))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('s'); bm.to_mesh(me); bm.free(); o = link('slab', me, m)
    o.location = ((x + w / 2) / 100, -(y + h / 2) / 100, 0); o.rotation_euler.z = math.radians(-rot)
    if bev:
        md = o.modifiers.new('b', 'BEVEL'); md.width = min(bev, (z1 - z0) * .48) / 100; md.segments = 3; md.limit_method = 'ANGLE'
    return o

def tube(points, rad, m, cyclic=False, res=4):
    cu = bpy.data.curves.new('t', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = rad / 100; cu.bevel_resolution = res; cu.use_fill_caps = True
    sp = cu.splines.new('POLY'); sp.points.add(len(points) - 1); sp.use_cyclic_u = cyclic
    for p, (x, y, z) in zip(sp.points, points): p.co = (x / 100, -y / 100, z / 100, 1)
    o = bpy.data.objects.new('t', cu); sc.collection.objects.link(o); cu.materials.append(m); return o

def disc(x, y, r, z0, z1, m, bev=2):
    return slab(x - r, y - r, 2 * r, 2 * r, z0, z1, m, r, bev)

def brass(): return mat('brass', 'b08a45', 'd9b974', rough=.34, metal=1, scale=14, bump=.08)
def paper(c='f3eee2', d='ece5d5'): return mat('paper' + c, c, d, rough=.92, scale=38, bump=.25, dist=.006)

def planks(c1, c2, pw):
    slab(-60, -60, W + 120, H + 120, -60, -28, mat('gap', '3c2616', rough=.9), 1, 0)
    x = -40
    i = 0
    while x < H + 40:
        m = mat(f'oak{i%4}', c1[i % len(c1)], c2[i % len(c2)], rough=.5, stretch=(.22, 5, 1), scale=1.6 + .17 * (i % 4), bump=.18, dist=.012)
        slab(-60 - random.random() * 80, x, W + 200, pw - 1.5, -30, 0, m, 1, 1.2); x += pw; i += 1

def pencil(x, y, length, rot, col):
    a = math.radians(rot); ux, uy = math.cos(a), math.sin(a)
    P = lambda d: (x + ux * d, y + uy * d, 8)
    tube([P(0), P(length)], 7, mat('lacq', col, col, rough=.28, coat=.6, scale=2, bump=.02), res=1)
    tube([P(length), P(length + 16)], 6.6, mat('bare', 'c99a66', 'ddb684', rough=.7, stretch=(1, 9, 1)), res=2)
    tube([P(length + 16), P(length + 24)], 2.6, mat('lead', '26262a', '3a3a40', rough=.35, metal=.6), res=3)
    tube([P(-20), P(0)], 7.6, brass(), res=4)
    tube([P(-34), P(-20)], 7, mat('rub', 'b4685c', 'bf776a', rough=.75), res=4)

def page(x, y, w, h, z, gutter):
    """An open page: rises from the outer edge and dives into the gutter."""
    nx, ny = 64, 4; vs, fs = [], []
    for j in range(ny + 1):
        for i in range(nx + 1):
            u = i / nx; g = u if gutter == 'right' else 1 - u     # 1 at the gutter
            lift = 10 * math.sin(min(1, g / .86) * math.pi / 2) - 22 * max(0, (g - .86) / .14) ** 1.6
            vs.append(((x + u * w) / 100, -(y + j / ny * h) / 100, (z + lift) / 100))
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i; fs.append((a, a + nx + 1, a + nx + 2, a + 1))
    me = bpy.data.meshes.new('p'); me.from_pydata(vs, [], fs)
    for p in me.polygons: p.use_smooth = True
    link('page', me, paper())

def diary(phone):
    sun(.55, -.75, 2.7, (1.0, .9, .76), .09, .46, (.72, .8, .95))
    planks(['8a5d37', '7d5230', '93653d', '845934'], ['b08055', 'a4744a', 'b88a5e', 'aa7a50'], 190 if not phone else 130)
    cloth = mat('linen', '23384a', '2c455a', rough=.95, scale=26, bump=.55, dist=.012, weave=2.4)
    if phone:
        slab(6, 100, 378, 620, 0, 13, cloth, 12, 4)
        for k in range(5): slab(14 + k * .7, 110 + k * .5, 362 - k * 1.4, 600 - k, 13 + k * 2.4, 15 + k * 2.4, paper('e8e0cd', 'ded5c0'), 3, .5)
        slab(14, 110, 362, 598, 25, 27, paper(), 4, .7)
        slab(14, 740, 362, 420, 0, 4, paper(), 8, 1, -.0)
        ribbon = [(374, 100, 29), (376, 400, 29), (373, 714, 29), (376, 726, 14), (380, 742, 6)]
    else:
        slab(70, 120, 1010, 725, 0, 13, cloth, 16, 5)
        for k in range(5):
            s = paper('e8e0cd', 'ded5c0')
            slab(84 + k * 1.1, 136 + k * .6, 490, 692 - k * 1.2, 13 + k * 2.2, 15 + k * 2.2, s, 3, .5)
            slab(576, 136 + k * .6, 490 - k * 1.1, 692 - k * 1.2, 13 + k * 2.2, 15 + k * 2.2, s, 3, .5)
        page(92, 140, 483, 682, 26, 'right'); page(575, 140, 483, 682, 26, 'left')
        ribbon = [(575, 126, 30), (578, 400, 16), (572, 700, 18), (576, 826, 30), (586, 850, 12), (604, 892, 5), (598, 930, 5)]
        slab(1112, 140, 282, 600, 0, 4, paper(), 8, 1, .5)
        pencil(1150, 812, 200, -6, '2f5a45')
    rm = mat('ribbon', '9a3b22', 'ad4a2c', rough=.6, stretch=(60, 1, 1), scale=4, bump=.3, dist=.006)
    for dx in range(-6, 7, 2): tube([(px + dx, py, pz) for px, py, pz in ribbon], 1.3, rm, res=2)

def folder(phone):
    sun(-.5, -.6, 2.5, (1.0, .95, .88), .25, .75, (.82, .86, .92))
    slab(-50, -50, W + 100, H + 100, -20, 0, mat('lino', '8f9c90', '9aa79b', rough=.68, scale=9, bump=.22, dist=.012), 1, 0)
    kraft = mat('kraft', 'c4a066', 'cfae76', rough=.9, scale=30, bump=.35, dist=.008)
    x, y, w, h = (10, 96, 370, H - 130) if phone else (150, 110, 1140, 740)
    slab(x + 24, y - 30, 190 if not phone else 150, 60, 0, 3, kraft, 14, .7)
    slab(x, y, w, h, 0, 3.4, kraft, 14, .8)
    if phone:
        slab(22, 116, 346, 190, 4, 8, paper(), 6, 1, -.6)
        for i, yy in enumerate((330, 456, 604)):
            slab(24, yy, 342, 112 if i != 2 else 136, 4 + i, 7 + i, paper('f6f2e8', 'efe9da'), 4, .8, (-.5, .4, -1.1)[i])
    else:
        slab(186, 140, 470, 680, 4, 9, paper(), 8, 1.2, -.5)
        for i, (yy, hh) in enumerate(((150, 150), (318, 150), (486, 176))):
            slab(700 + (0, 4, 14)[i], yy, 560, hh, 4 + i * 1.5, 7 + i * 1.5, paper('f6f2e8', 'efe9da'), 4, .8, (-.5, .35, -1.0)[i])
        cx, cy = 690, 178
        tube([(cx + 26, cy - 34, 13), (cx + 26, cy + 26, 13), (cx + 14, cy + 36, 13), (cx + 4, cy + 26, 13), (cx + 4, cy - 22, 13), (cx + 14, cy - 28, 13), (cx + 19, cy - 20, 13), (cx + 19, cy + 18, 13)], 2.2, brass())
        pencil(470, 868, 210, -3, '8a2f25')

def drawers(phone):
    sun(.45, -.9, 3.0, (1.0, .92, .8), .12, .6, (.75, .83, .95))
    case = mat('sage', '64765f', '6d7f68', rough=.46, scale=5, bump=.12, dist=.02, coat=.15)
    face = mat('sagef', '748770', '7c8f77', rough=.42, scale=6, bump=.14, dist=.02, coat=.2)
    slab(-60, -60, W + 120, H + 120, -20, 0, case, 1, 0)
    if phone:
        rows = [(14, 110 + i * 168, 362, 154) for i in range(5)]
    else:
        rows = [(x, y, 424, 196) for y in (86, 296, 506, 716) for x in (68, 508, 948)]
    for x, y, w, h in rows:
        slab(x, y, w, h, 0, 14, face, 7, 6)
        cx = x + w / 2; hy = y + 24
        hw = w - 72
        slab(cx - hw / 2, hy, hw, 66, 14, 19, brass(), 8, 3)
        slab(cx - hw / 2 + 9, hy + 9, hw - 18, 48, 19, 20, paper(), 3, .3)
        for sx in (cx - hw / 2 - 11, cx + hw / 2 + 11): disc(sx, hy + 33, 6, 14, 20, brass(), 4)
        py = y + h - 56
        tube([(cx - 56, py, 14), (cx - 52, py + 6, 30), (cx - 30, py + 24, 36), (cx, py + 29, 37), (cx + 30, py + 24, 36), (cx + 52, py + 6, 30), (cx + 56, py, 14)], 8, brass(), res=6)
        slab(cx - 72, py - 12, 144, 18, 14, 19, brass(), 8, 3)
    if not phone:
        slab(68, 172, 424, 420, 40, 46, paper(), 10, 2)
        slab(508, 172, 424, 560, 40, 46, paper(), 10, 2)
        slab(980, 172, 392, 470, 40, 45, mat('kraft', 'c4a066', 'cfae76', rough=.9, scale=30, bump=.35, dist=.008), 10, 1.5, .6)
    else:
        slab(14, 196, 362, 340, 40, 46, paper(), 10, 2)
        slab(20, 716, 350, 228, 40, 45, mat('kraft', 'c4a066', 'cfae76', rough=.9, scale=30, bump=.35, dist=.008), 10, 1.5, .5)

def cloth(phone):
    sun(-.6, -.7, 2.9, (1.0, .93, .82), .16, .65, (.8, .85, .95))
    slab(-50, -50, W + 100, H + 100, -20, 0, mat('flax', 'b7a382', 'c6b494', rough=.95, scale=22, bump=.7, dist=.016, weave=1.9), 1, 0)
    if phone:
        slab(12, 92, 366, 520, 3, 9, paper(), 10, 1.5, .0)
        slab(12, 628, 366, 364, 3, 8, paper(), 10, 1.5, .0)
    else:
        slab(86, 150, 640, 560, 3, 10, paper(), 12, 2, -.3)
        slab(770, 150, 590, 560, 3, 10, paper(), 12, 2, .3)
        pencil(330, 770, 220, -2, '1f3a63')

def stone(phone):
    sun(.7, -.5, 2.3, (.96, .97, 1.0), .07, .7, (.72, .82, 1.0))
    slab(-50, -50, W + 100, H + 100, -20, 0, mat('lime', 'b9bcbc', 'cfd0cc', rough=.7, scale=2.4, bump=.45, dist=.05, pits=13), 1, 0)
    walnut = mat('walnut', '3a2416', '5c3a22', rough=.4, stretch=(.3, 5, 1), scale=2.2, bump=.15, dist=.012, coat=.25)
    porc = mat('porc', 'f1efe8', 'ebe9e0', rough=.16, scale=3, bump=.04, dist=.01, coat=.7)
    hole = mat('hole', '1c100a', '2a190f', rough=.7)
    if phone:
        slab(8, 318, 374, 132, 0, 26, walnut, 10, 6)
        for i in range(6):
            x = 18 + i * 60
            slab(x, 332, 54, 98, 26, 27, hole, 7, .3)
            if i < 4: slab(x + 2, 334, 50, 94, 27, 40, porc, 8, 6)
        slab(14, 92, 362, 172, 0, 5, paper(), 8, 1)
        slab(14, 478, 362, 240, 0, 5, paper(), 8, 1)
    else:
        slab(236, 396, 968, 214, 0, 30, walnut, 14, 8)
        for i in range(6):
            x = 264 + i * 154
            slab(x, 418, 142, 170, 30, 31, hole, 12, .3)
            if i < 4: slab(x + 3, 421, 136, 164, 31, 52, porc, 14, 10, random.uniform(-.7, .7))
        for sx in (250, 1190): disc(sx, 503, 5.5, 30, 34, brass(), 3)
        slab(390, 74, 660, 270, 0, 5, paper(), 10, 1.2, -.25)
        slab(470, 662, 500, 180, 0, 5, paper(), 10, 1.2, .25)

def slate(phone):
    sun(-.7, -.55, 3.4, (1.0, .8, .56), .06, .34, (.55, .68, 1.0))
    slab(-50, -50, W + 100, H + 100, -20, 0, mat('slate', '2b2f33', '3b4045', rough=.62, stretch=(1, 1.7, 1), scale=1.5, bump=1, dist=.16, pits=5), 1, 0)
    card = mat('cotton', 'b9492a', 'c25232', rough=.88, scale=34, bump=.4, dist=.007)
    edge = mat('gilt', 'c49a52', 'dfbd7c', rough=.3, metal=1, scale=20, bump=.05)
    def the_card(x, y, w, h, rot):
        k = w / 560
        slab(x, y, w, h, 8, 13, edge, 26 * k, 1.5, rot); slab(x + 1, y + 1, w - 2, h - 2, 9, 15, card, 25 * k, 1, rot)
        cx, cy = x + 46 * k, y + 108 * k
        slab(cx, cy, 82 * k, 62 * k, 15, 17, mat('chip', 'd8b566', 'e6c87c', rough=.28, metal=1, scale=3, bump=.02), 11 * k, 1.5, rot)
        for dy in (21, 41): tube([(cx + 3, cy + dy * k, 17.4), (cx + 27 * k, cy + dy * k, 17.4)], .8, mat('g', '5c4520', rough=.5, metal=1))
        for dx in (27, 55): tube([(cx + dx * k, cy + 3, 17.4), (cx + dx * k, cy + 62 * k - 3, 17.4)], .8, mat('g', '5c4520', rough=.5, metal=1))
    if phone:
        the_card(16, 96, 358, 226, -1.2)
        slab(12, 350, 366, 456, 0, 6, paper(), 10, 1.5)
    else:
        the_card(120, 230, 640, 404, -2)
        slab(850, 170, 500, 520, 0, 8, paper(), 12, 2, .3)

SCENES = dict(diary=(diary, 900, 1180), folder=(folder, 900, 900), drawers=(drawers, 900, 960), cloth=(cloth, 900, 1010), stone=(stone, 900, 740), slate=(slate, 900, 820))
for n in NAMES:
    base, kind = n.rsplit('-', 1)
    fn, hd, hm = SCENES[base]; phone = kind == 'm'
    w, h = (390, hm) if phone else (1440, hd)
    reset(w, h, 2 if phone else 1.25); fn(phone)
    sc.render.filepath = os.path.abspath(f'{OUT}/{n}.png'); bpy.ops.render.render(write_still=True)
