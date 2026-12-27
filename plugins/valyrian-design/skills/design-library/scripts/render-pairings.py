#!/usr/bin/env python3
"""Puts the artwork of twelve pairings on real objects and renders them.

Usage: python render-pairings.py TEXTUREDIR OUTDIR [id ...] [--w 960] [--h 720] [--spp 56]
TEXTUREDIR comes from pairing-art.mjs. Needs bpy 5.3. No photographs or models from others.
"""
import bpy, math, random, json, os, sys, importlib.util
from mathutils import Vector, Matrix, noise as mn

HERE = os.path.dirname(os.path.abspath(__file__))


def load(name, file):
    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, file))
    mod = importlib.util.module_from_spec(spec); sys.modules[name] = mod; spec.loader.exec_module(mod); return mod


R = load('render_materials', 'render-materials.py')
M = load('materials', 'materials.py')
from render_materials import Mat, lin, obj, place, bevel, cube, loft, lathe, tube, ico, stone, inst, scene  # noqa: E402
from materials import rough_rock, gold  # noqa: E402

PALETTES = R.PALETTES
PAIRS = {p['id']: p for p in json.load(open(os.path.join(HERE, '..', 'assets', 'pairings.json')))['pairings']}
TEX = ''
BUILD = {}
TAU = math.tau


def scene_of(name):
    def add(f):
        BUILD[name] = f; return f
    return add


# ---------- textured surfaces ----------
def printed(name, rough=.6, grain=.15, coat=0.0, metallic=0.0):
    m = Mat((1, 1, 1), rough, Coat_Weight=coat, Coat_Roughness=.08, Metallic=metallic, Specular_IOR_Level=.3)
    tx = m.n('TexImage'); tx.image = bpy.data.images.load(os.path.join(TEX, name + '.png')); tx.extension = 'EXTEND'
    m.t.links.new(m.vec(source='UV'), tx.inputs['Vector']); m.set(Base_Color=tx.outputs['Color'])
    if grain: m.bump(m.noise(140, 4), grain, .006)
    return m


def surface(fn, mat, nu=80, nv=80, uv=(0, 0, 1, 1), smooth=True):
    """A grid whose points come from fn(u, v); uv maps it onto part of the artwork."""
    verts, faces, coords = [], [], []
    for j in range(nv + 1):
        for i in range(nu + 1):
            u, v = i / nu, j / nv; verts.append(fn(u, v)); coords.append((uv[0] + (uv[2] - uv[0]) * u, uv[1] + (uv[3] - uv[1]) * v))
    for j in range(nv):
        for i in range(nu):
            a = j * (nu + 1) + i; faces.append((a, a + 1, a + nu + 2, a + nu + 1))
    me = bpy.data.meshes.new('s'); me.from_pydata([tuple(p) for p in verts], [], faces); me.update()
    o = bpy.data.objects.new('s', me); scene().collection.objects.link(o); me.materials.append(mat.m)
    for p in me.polygons: p.use_smooth = smooth
    layer = me.uv_layers.new()
    for loop in me.loops: layer.data[loop.index].uv = coords[loop.vertex_index]
    return o


def flat(mat, w, h, z=0.0, wave=0.0, seed=0, **kw):
    return surface(lambda u, v: Vector(((u - .5) * w, (v - .5) * h, z + wave * mn.noise(Vector((u * 3 + seed, v * 3, 0))))), mat, **kw)


def group(*objs, loc=(0, 0, 0), rot=(0, 0, 0), scale=1):
    g = bpy.data.objects.new('g', None); scene().collection.objects.link(g)
    for o in objs: o.parent = g
    g.location = loc; g.rotation_euler = rot; g.scale = (scale,) * 3; return g


def card(mat, w, h, th, edge, **kw):
    """A slab of card with the artwork on top."""
    body = cube((w, h, th), edge); bevel(body, min(th * .3, .008), 2); body.location.z = th / 2
    top = flat(mat, w * .996, h * .996, th + .0012, **kw)
    return [body, top]


def wood(dark, mid, light, scale=1.0, rough=.45):
    m = Mat(mid, rough); warp = m.noise(1.1, 4, vec=m.vec((.4, 2.2, 2)))
    y = m.n('SeparateXYZ', {'Vector': m.vec()}).outputs['Y']
    rings = m.math('SINE', m.math('ADD', m.math('MULTIPLY', y, 22 * scale), m.math('MULTIPLY', warp, 40)))
    fine = m.noise(1, 7, .65, vec=m.vec((2.5, 60, 60)))
    f = m.math('ADD', m.math('MULTIPLY', rings, .12), fine)
    m.set(Base_Color=m.ramp(f, [(.34, dark), (.52, mid), (.72, light)])); m.bump(fine, .35, .012); return m


def tabletop(material, z=0.0):
    o = flat(material, 14, 12, z, nu=2, nv=2); return o


def paper(col='#f2eee2'):
    m = Mat(lin(col), .85); m.bump(m.noise(90, 4), .2, .006); return m


# ---------- the twelve ----------
@scene_of('gelato-menu')
def gelato(p):
    tabletop(wood(lin('#3b2414'), lin('#6e4a2c'), lin('#96704a')))
    group(*card(printed('gelato-menu', .7), 1.65, 2.31, .025, paper()), loc=(-.35, .05, 0), rot=(0, 0, .09))
    china = Mat(lin('#f1efe8'), .08, Coat_Weight=.6)
    lathe([(.001, .03), (.3, .03), (.34, 0), (.4, .02), (.62, .08), (.64, .1), (.6, .1), (.38, .06), (.001, .055)], china, 96).location = (1.15, .35, 0)
    lathe([(.001, .07), (.25, .07), (.33, .14), (.36, .42), (.355, .5), (.33, .5), (.32, .42), (.28, .18), (.001, .14)], china, 96).location = (1.15, .35, 0)
    cream = Mat(lin('#c7d68a'), .5, Subsurface_Weight=.5, Subsurface_Scale=.08)
    scoop = ico(.3, 6, cream); R.displace(scoop, .06, 3.2, 3, 5); scoop.location = (1.15, .35, .52); scoop.scale = (1, 1, .85)
    nut = rough_rock(lin('#6b7a24'), lin('#aab74f'), .5, 20)
    for i in range(16):
        s = stone(.035, nut, i, (1.4, 1, .7), .2, 8); s.location = (1.15 + random.gauss(0, .1), .35 + random.gauss(0, .1), .775 - abs(random.gauss(0, .03)))
    steel = Mat((.62, .63, .65), .16, Metallic=1.0)
    tube([(1.0, -.95, .05), (1.25, -.55, .04), (1.45, -.2, .06)], .03, steel, taper=lambda t: .8 + t * .5)
    bowl = ico(.12, 4, steel); bowl.location = (.93, -1.06, .045); bowl.scale = (.75, 1.1, .28); bowl.rotation_euler.z = -.55
    return dict(cam=(0, -4.0, 4.9), look=(.15, -.05, .1), lens=70, fstop=1.0, key=(-4.5, .5, 4.2), exposure=-.45)


@scene_of('dry-gin')
def gin(p):
    g = Mat((.35, .62, .52), .02, Transmission_Weight=1.0, IOR=1.5)
    prof = [(.001, .05), (.5, .02), (.58, .05), (.6, .14), (.6, 1.55), (.56, 1.72), (.3, 1.95), (.2, 2.08), (.19, 2.45), (.23, 2.47), (.23, 2.55), (.17, 2.56), (.001, 2.56)]
    lathe(prof, g, 128, angle=50)
    spirit = Mat((.9, .97, .93), .0, Transmission_Weight=1.0, IOR=1.36)
    lathe([(.001, .09), (.55, .08), (.565, .16), (.565, 1.5), (.001, 1.5)], spirit, 96)
    label = printed('dry-gin', .55)
    surface(lambda u, v: Vector((.604 * math.sin((u - .5) * 2.0), -.604 * math.cos((u - .5) * 2.0), .24 + v * 1.33)), label, 96, 4)
    wax = Mat(lin(p['accent']), .3, Coat_Weight=.3); wax.bump(wax.noise(14, 4), .3, .03)
    lathe([(.195, 2.2), (.2, 2.21), (.235, 2.42), (.245, 2.57), (.2, 2.62), (.001, 2.62)], wax, 64)
    tabletop(rough_rock(lin('#141a1c'), lin('#333c3e'), .35, 1.6, .5), 0)
    berry = Mat(lin('#1b2450'), .42, Coat_Weight=.2)
    berry.set(Base_Color=berry.ramp(berry.noise(6, 6), [(.4, lin('#10152f')), (.65, lin('#5a6796'))]))
    b = ico(.085, 4, berry); b.hide_render = True
    for i in range(34):
        x, y = random.gauss(-.95, .3), random.gauss(-.55, .22)
        inst(b, (x, y, .08), (0, 0, 0), (random.uniform(.8, 1.15),) * 3).hide_render = False
    leaf = Mat(lin('#274a2a'), .5)
    for k in range(3):
        s0 = Vector((.55 + k * .25, -.75 + k * .1, .04))
        tube([s0, s0 + Vector((.5, .2, .06))], .014, leaf)
        for i in range(26):
            a = s0.lerp(s0 + Vector((.5, .2, .06)), i / 26); d = Vector((random.uniform(-.06, .12), random.uniform(-.16, .16), random.uniform(.0, .08)))
            tube([a, a + d], .008, leaf, taper=lambda t: 1 - t * .9)
    return dict(cam=(0, -7.0, 3.0), look=(0, 0, 1.22), lens=80, fstop=.7, key=(-4, -2.5, 4.5), sky=((.1, .12, .13), (.55, .68, .75)), sky_power=.7)


@scene_of('ferry-ticket')
def ticket(p):
    tabletop(wood(lin('#22343c'), lin('#3d5761'), lin('#5f7a83'), .8, .5))
    face = printed('ferry-ticket', .75, .25)
    def one(loc, rz, curl):
        o = surface(lambda u, v: Vector(((u - .5) * 2.75, (v - .5) * 1.17, .012 + curl * max(0, u - .72) ** 2 * 3 + .006 * mn.noise(Vector((u * 5, v * 3, 0))))), face, 120, 40)
        o.modifiers.new('s', 'SOLIDIFY').thickness = .008; o.location = loc; o.rotation_euler.z = rz; return o
    one((.15, .5, .0), .16, 0); one((-.1, -.28, .025), -.07, .9)
    brass = gold(.3)
    for x, y, z in [(1.45, -.85, .04), (1.72, -.55, .03)]:
        lathe([(.001, 0), (.2, 0), (.21, .025), (.19, .045), (.001, .05)], brass, 64).location = (x, y, 0)
    iron = Mat((.12, .11, .1), .35, Metallic=1.0)
    pts = [(-1.6, .9, .06), (-.6, 1.12, .06), (.3, 1.0, .06), (1.2, 1.25, .06), (2.0, 1.0, .06)]
    rope = Mat(lin('#c9a873'), .9); rope.bump(rope.math('SINE', rope.math('MULTIPLY', rope.math('ADD', rope.noise(8, 2), rope.noise(50, 2)), 70)), .8, .03)
    tube(pts, .075, rope)
    return dict(cam=(0, -3.2, 5.2), look=(0, .08, 0), lens=70, fstop=.9, key=(-4.5, 1.0, 3.6), exposure=-.1)


@scene_of('shop-sign')
def sign(p):
    brick = [Mat(lin(c), .85) for c in ('#5a2b1e', '#6f3624', '#4a2318', '#7a4530')]
    for m in brick: m.bump(m.math('ADD', m.noise(14, 7), m.noise(60, 3)), .8, .05)
    mortar = rough_rock(lin('#6a645a'), lin('#8b857a'), .95, 12)
    cube((12, .2, 9), mortar).location = (0, .72, 2)
    rnd = random.Random(5)
    for row in range(26):
        for k in range(-11, 12):
            b = cube((.47, .16, .19), rnd.choice(brick)); bevel(b, .018, 2)
            b.location = (k * .5 + (row % 2) * .25 + rnd.uniform(-.006, .006), .62 + rnd.uniform(-.012, .012), -1.4 + row * .225)
    board = wood(lin('#8a5c06'), lin('#c08a12'), lin('#d8a62a'), 1.0, .4)
    body = cube((2.9, .12, 1.66), board); bevel(body, .03, 3); body.location = (0, 0, 1.1)
    face = surface(lambda u, v: Vector(((u - .5) * 2.82, -.064, 1.1 + (v - .5) * 1.59)), printed('shop-sign', .32, .35, .25), 60, 40)
    iron = Mat((.03, .028, .026), .38, Metallic=.9)
    tube([(-1.8, .1, 2.3), (1.7, .1, 2.3)], .045, iron)
    for x in (-1.1, 1.1):
        for k in range(4):
            z = 1.96 + k * .09
            t = tube([(x + math.cos(a) * .032, .04 + (math.sin(a) * .018 if k % 2 else 0), z + math.sin(a) * .055) for a in [TAU * i / 14 for i in range(15)]], .011, iron)
    for x in (-1.75, 1.65):
        tube([(x, .6, 2.55), (x, .1, 2.3), (x, .55, 1.85)], .03, iron)
    bulb = Mat((1, .8, .5), .2); bulb.set(Emission_Color=(1, .62, .25, 1), Emission_Strength=14)
    for i in range(15):
        x = -2.1 + i * .3; z = 2.72 - .14 * math.sin(math.pi * (i % 5) / 4)
        ico(.045, 3, bulb).location = (x, .2, z)
    tube([(-2.1 + i * .3, .2, 2.77 - .14 * math.sin(math.pi * (i % 5) / 4)) for i in range(15)], .008, iron)
    return dict(floor=False, cam=(1.2, -6.6, .7), look=(0, 0, 1.45), lens=68, fstop=1.2, key=(-4, -4, 4), sky=((.03, .03, .05), (.12, .16, .28)), sky_power=.8, key_color=(1, .82, .6))


@scene_of('record-sleeve')
def sleeve(p):
    tabletop(wood(lin('#1c100a'), lin('#3a2416'), lin('#5a3b24'), 1.2, .3))
    vinyl = Mat((.004, .004, .005), .16, Coat_Weight=.4, Anisotropic=.7)
    r = vinyl.n('VectorMath', operation='LENGTH'); vinyl.t.links.new(vinyl.vec(), r.inputs[0])
    vinyl.bump(vinyl.math('SINE', vinyl.math('MULTIPLY', r.outputs['Value'], 420)), .35, .004)
    disc = lathe([(.001, 0), (.98, 0), (1.0, .008), (.98, .018), (.001, .018)], vinyl, 160); disc.location = (.72, .1, .012)
    lab = Mat(lin(p['accent']), .5)
    lathe([(.001, 0), (.34, 0), (.34, .003), (.001, .003)], lab, 96).location = (.72, .1, .03)
    lathe([(.001, 0), (.17, 0), (.001, .002)], Mat(lin(p['accent2']), .5), 64).location = (.72, .1, .034)
    lathe([(.001, 0), (.026, 0), (.001, .002)], Mat((0, 0, 0), .2), 32).location = (.72, .1, .038)
    group(*card(printed('record-sleeve', .42, .2, .2), 2.15, 2.15, .05, Mat(lin(p['ground']), .5)), loc=(-.38, 0, .03), rot=(0, 0, .05))
    return dict(cam=(0, -3.9, 5.6), look=(.1, -.03, 0), lens=68, fstop=.9, key=(-3.5, 2.5, 4.2))


@scene_of('seed-packet')
def packet(p):
    tabletop(rough_rock(lin('#24170f'), lin('#4a3322'), .95, 5, .9))
    def pouch(u, v):
        fill = math.sin(math.pi * min(1, v / .86)) ** .7 * math.sin(math.pi * u) ** .45 if v < .86 else 0
        crimp = .006 * math.sin(u * 150) if v > .93 else 0
        return Vector(((u - .5) * 1.55 * (1 - .035 * fill), (v - .5) * 2.13, .05 + .2 * fill * (1 + .25 * mn.noise(Vector((u * 4, v * 5, 1)))) + crimp))
    a = surface(pouch, printed('seed-packet', .62, .3), 110, 150); a.location = (-.22, .08, 0); a.rotation_euler.z = .12
    seeds = []
    for c in ('#d9a514', '#b8860b', '#e8bd32'):
        m = Mat(lin(c), .4); o = ico(.045, 2, m); o.hide_render = True; seeds.append(o)
    for i in range(520):
        x, y = random.gauss(.95, .3), random.gauss(-.6, .26)
        inst(random.choice(seeds), (x, y, .05 + max(0, .09 - math.hypot(x - .95, y + .6) * .25) * random.random())).hide_render = False
    twine = Mat(lin('#cdb98d'), .9); twine.bump(twine.noise(80, 3), .8, .01)
    tube([(-1.5, -.7, .1), (-1.0, -1.15, .08), (-.2, -1.05, .08), (.3, -1.35, .08)], .022, twine)
    brass = gold(.34)
    lathe([(.001, 0), (.11, 0), (.12, .06), (.001, .075)], brass, 48).location = (1.1, .7, .05)
    return dict(cam=(0, -3.9, 5.0), look=(.12, -.05, .1), lens=68, fstop=.8, key=(-4.5, 1, 4), exposure=-.1)


@scene_of('spec-plate')
def plate(p):
    paint = Mat(lin('#24505a'), .38, Coat_Weight=.3); paint.bump(paint.noise(26, 5), .5, .03)
    paint.set(Base_Color=paint.ramp(paint.noise(2.4, 9, .7), [(.4, lin('#1d424b')), (.65, lin('#2e6370'))]))
    flat(paint, 14, 12, 0, nu=2, nv=2)
    alu = Mat((.7, .72, .74), .3, Metallic=1.0, Anisotropic=.6)
    tx = alu.n('TexImage'); tx.image = bpy.data.images.load(os.path.join(TEX, 'spec-plate.png'))
    alu.t.links.new(alu.vec(source='UV'), tx.inputs['Vector'])
    brushed = alu.noise(1, 6, .7, vec=alu.vec((1.5, 140, 140), 'Object'))
    metal = alu.ramp(brushed, [(.3, (.5, .52, .54)), (.7, (.84, .85, .86))])
    ink = alu.math('SUBTRACT', 1, alu.n('SeparateColor', {'Color': tx.outputs['Color']}).outputs['Red'])
    alu.set(Base_Color=alu.mix(ink, metal, (.008, .008, .009)), Metallic=alu.math('SUBTRACT', 1, ink), Roughness=alu.math('ADD', .24, alu.math('MULTIPLY', ink, .3)))
    alu.bump(alu.math('SUBTRACT', brushed, alu.math('MULTIPLY', ink, 1.5)), .25, .012)
    body = cube((2.9, 1.7, .08), Mat((.55, .57, .6), .34, Metallic=1.0)); bevel(body, .03, 3); body.location.z = .04
    flat(alu, 2.83, 1.66, .0815)
    brass = Mat((.55, .57, .6), .25, Metallic=1.0)
    for sx in (-1, 1):
        for sy in (-1, 1):
            lathe([(.001, 0), (.075, 0), (.068, .03), (.04, .05), (.001, .056)], brass, 48).location = (sx * 1.34, sy * .75, .082)
    for i in range(5):
        x = -1.5 + i * .75
        lathe([(.001, 0), (.13, 0), (.13, .08), (.09, .1), (.001, .1)], Mat((.3, .31, .33), .35, Metallic=1.0), 6, smooth=False).location = (x, 1.38, 0)
    tube([(-2.4, -1.3, .14), (0, -1.3, .14), (2.4, -1.3, .14)], .13, Mat((.62, .3, .16), .26, Metallic=1.0))
    return dict(floor=False, cam=(-.9, -3.6, 4.4), look=(0, 0, .05), lens=66, fstop=.9, key=(-4, 2.6, 3.4), sky=((.1, .1, .11), (.75, .8, .9)))


@scene_of('departure-board')
def board(p):
    face = printed('departure-board', .42, .1)
    edge = Mat((.012, .012, .014), .5)
    # the header, then one strip of flaps for each row of the artwork
    H = 3.0; W_ = 4.8
    cuts = [1.0, .74, .615, .49, .365, .24, .115, .0]  # the row edges of the artwork
    for k in range(len(cuts) - 1):
        v1, v0 = cuts[k], cuts[k + 1]; z0, z1 = .35 + v0 * H, .35 + v1 * H
        surface(lambda u, v: Vector(((u - .5) * W_, -.02 * v, z0 + (z1 - z0 - .022) * v)), face, 40, 2, (0, v0, 1, v1), False)
        if k: cube((W_, .06, .012), edge).location = (0, .02, z1 - .011)
    cube((W_ + .1, .3, H + .1), edge).location = (0, .17, .35 + H / 2)
    frame = Mat((.2, .21, .22), .3, Metallic=1.0)
    for z in (.27, .43 + H):
        f = cube((W_ + .3, .42, .09), frame); bevel(f, .02, 2); f.location = (0, .12, z)
    for x in (-W_ / 2 - .1, W_ / 2 + .1):
        f = cube((.09, .42, H + .25), frame); bevel(f, .02, 2); f.location = (x, .12, .35 + H / 2)
    for x in (-1.6, 1.6):
        tube([(x, .15, H + .4), (x, .15, H + 2.5)], .05, frame)
    stonewall = rough_rock(lin('#3a3d40'), lin('#5d6064'), .8, 1.4, .5)
    cube((20, .2, 12), stonewall).location = (0, 1.5, 3)
    return dict(cam=(1.7, -10.4, 1.2), look=(0, 0, 1.85), lens=78, fstop=1.6, key=(-5, -5, 6), sky=((.1, .1, .12), (.4, .46, .58)), sky_power=.8)


@scene_of('tea-tin')
def tin(p):
    tabletop(wood(lin('#4a3526'), lin('#7c5d43'), lin('#a5866a'), .9, .4))
    label = printed('tea-tin', .3, .12, .3)
    def can(x, y, r, h, turn):
        metal = Mat((.75, .73, .68), .22, Metallic=1.0)
        lathe([(.001, .02), (r * .98, 0), (r, .03), (r, h), (r * .98, h + .02), (.001, h + .02)], metal, 128).location = (x, y, 0)
        surface(lambda u, v: Vector((x + (r + .003) * math.sin((u - .5) * TAU + turn), y - (r + .003) * math.cos((u - .5) * TAU + turn), .09 + v * (h - .18))), label, 200, 2)
        lathe([(.001, h + .02), (r * 1.025, h + .02), (r * 1.03, h + .24), (r * .99, h + .27), (r * .6, h + .275), (.001, h + .27)], metal, 128).location = (x, y, 0)
    can(-.15, .15, .66, 1.5, .0)
    china = Mat(lin('#8fbf9b'), .05, Coat_Weight=1.0)
    lathe([(.001, .05), (.22, .05), (.26, 0), (.3, .06), (.42, .3), (.44, .36), (.41, .36), (.28, .1), (.001, .08)], china, 96).location = (1.05, -.45, 0)
    tea = Mat(lin('#a8901f'), .0, Transmission_Weight=.85, IOR=1.34)
    lathe([(.001, .09), (.27, .11), (.385, .28), (.001, .28)], tea, 96).location = (1.05, -.45, 0)
    leaf = rough_rock(lin('#7d8a5a'), lin('#c3c9a0'), .7, 30)
    l0 = ico(.09, 3, leaf); l0.hide_render = True
    for i in range(150):
        x, y = random.gauss(-1.15, .2), random.gauss(-.6, .14)
        inst(l0, (x, y, .02 + random.random() * .05), (random.uniform(-.3, .3), random.uniform(-.3, .3), random.uniform(0, 6)), (random.uniform(.8, 1.7), .16, .14)).hide_render = False
    return dict(cam=(0, -6.0, 3.5), look=(0, 0, .72), lens=78, fstop=.7, key=(-4.5, -2, 4.5), exposure=-.1)


@scene_of('field-book')
def book(p):
    tabletop(rough_rock(lin('#b9ab92'), lin('#d9cdb4'), .9, 2.2, .35))
    cloth = printed('field-book', .8, 0)
    weave = cloth.math('MULTIPLY', cloth.math('SINE', cloth.math('MULTIPLY', cloth.n('SeparateXYZ', {'Vector': cloth.vec()}).outputs['X'], 700)),
                       cloth.math('SINE', cloth.math('MULTIPLY', cloth.n('SeparateXYZ', {'Vector': cloth.vec()}).outputs['Y'], 700)))
    cloth.bump(weave, .5, .004)
    boards = Mat(lin('#7c1524'), .8); boards.bump(boards.noise(200, 2), .5, .006)
    pages = Mat(lin('#efe6d0'), .85); pages.bump(pages.math('SINE', pages.math('MULTIPLY', pages.n('SeparateXYZ', {'Vector': pages.vec()}).outputs['Z'], 520)), .5, .006)
    w, h = 1.62, 2.3
    def b(size, loc, m, bv=.012):
        o = cube(size, m); bevel(o, bv, 2); o.location = loc; return o
    parts = [b((w, h, .04), (0, 0, .02), boards), b((w - .1, h - .09, .26), (.025, 0, .17), pages, .004), b((w, h, .04), (0, 0, .32), boards), b((.07, h, .34), (-w / 2 + .02, 0, .17), boards, .03)]
    parts.append(flat(cloth, w * .985, h * .99, .3415))
    ribbon = Mat(lin('#d8a62a'), .45, Sheen_Weight=.5)
    parts.append(surface(lambda u, v: Vector((.3 + (u - .5) * .11 + .05 * math.sin(v * 3), -h / 2 - v * .5, max(.01, .25 - v * .6))), ribbon, 3, 30))
    group(*parts, loc=(-.15, .12, 0), rot=(0, 0, .16))
    brass = gold(.3)
    glass = Mat((1, 1, 1), 0, Transmission_Weight=1.0, IOR=1.5)
    g = lathe([(.001, -.04), (.3, -.015), (.36, 0), (.3, .015), (.001, .04)], glass, 96); g.location = (1.15, -.45, .07)
    tube([(1.15 + math.cos(a) * .38, -.45 + math.sin(a) * .38, .07) for a in [TAU * i / 32 for i in range(33)]], .035, brass)
    tube([(1.42, -.72, .07), (1.85, -1.15, .06)], .06, wood(lin('#22130a'), lin('#4a2c18'), lin('#6b4426')))
    return dict(cam=(0, -3.9, 5.2), look=(.1, -.05, .15), lens=68, fstop=.9, key=(-4.5, 1.5, 4), exposure=-.2)


@scene_of('ale-carton')
def carton(p):
    tabletop(rough_rock(lin('#c9c4ba'), lin('#e6e2da'), .35, 1.2, .2))
    board_ = Mat(lin(p['surface']), .62); board_.bump(board_.noise(120, 4), .25, .008)
    face = printed('ale-carton', .55, .25)
    w, d, h = 2.3, 1.48, .5
    def b(size, loc, m, bv=.02):
        o = cube(size, m); bevel(o, bv, 2); o.location = loc; return o
    parts = [b((w, d, h), (0, 0, h / 2), board_), b((w + .05, d + .05, .12), (0, 0, h + .02), board_), flat(face, w * .99, d * .99, h + .0815)]
    string = Mat(lin(p['accent']), .6); string.bump(string.noise(90, 2), .6, .008)
    x = .86
    parts.append(tube([(x, -d / 2 - .04, .02), (x, -d / 2 - .045, h + .09), (x, 0, h + .115), (x, d / 2 + .045, h + .09), (x, d / 2 + .04, .02)], .018, string))
    for s in (-1, 1):
        parts.append(tube([(x, -.02, h + .115), (x + s * .22, -.2, h + .15), (x + s * .1, -.3, h + .12), (x, -.02, h + .12)], .016, string))
    group(*parts, loc=(-.2, .2, 0), rot=(0, 0, .12))
    skin = Mat(lin('#8a0f14'), .14, Coat_Weight=.5, Subsurface_Weight=.2, Subsurface_Scale=.05)
    skin.set(Base_Color=skin.ramp(skin.noise(2.2, 8, .65, .3, skin.vec((3, 3, .8))), [(.38, lin('#54040c')), (.55, lin('#a9161a')), (.7, lin('#dc4a1a'))]))
    for (x, y, rz) in [(1.3, -.65, .5), (1.55, -.15, 2.0)]:
        o = lathe([(max(.001, .22 * math.sin(math.pi * i / 30) ** .72 * (1 - .22 * (i / 30) ** 3)), -.34 + .68 * i / 30) for i in range(31)], skin, 64)
        o.location = (x, y, .22); o.rotation_euler = (math.pi / 2, 0, rz)
        stem = Mat(lin('#5c7a22'), .55); d_ = Matrix.Rotation(rz, 3, 'Z') @ Vector((0, -1, 0)); s0 = Vector((x, y, .22)) + d_ * .33
        tube([s0, s0 + d_ * .12 + Vector((0, 0, .06)), s0 + d_ * .2 + Vector((.06, 0, .1))], .018, stem)
    return dict(cam=(0, -4.6, 4.4), look=(.1, -.05, .25), lens=70, fstop=.8, key=(-4.5, -.5, 4.2), exposure=-.25)


@scene_of('street-poster')
def poster(p):
    wall = rough_rock(lin('#6d6a64'), lin('#a19d94'), .92, 1.3, .7)
    cube((16, .2, 12), wall).location = (0, .16, 2)
    art = printed('street-poster', .5, 0, .08)
    art.bump(art.math('ADD', art.math('MULTIPLY', art.noise(5.5, 3), 2.0), art.noise(70, 4)), .45, .018)
    def sheet_(x, z, rz, curl, depth):
        o = surface(lambda u, v: Vector(((u - .5) * 1.7, depth - .012 * mn.noise(Vector((u * 7, v * 9, x))) - curl * max(0, u + (1 - v) - 1.55) ** 2 * 2.2, (v - .5) * 2.414)), art, 90, 130)
        o.location = (x, 0, z); o.rotation_euler.y = rz; return o
    sheet_(-1.62, 1.55, .025, .0, .052); sheet_(1.66, 1.45, -.03, .25, .05); sheet_(0, 1.5, -.008, .75, .035)
    pave = rough_rock(lin('#2a2b2c'), lin('#4a4b4c'), .55, 3, .6)
    cube((16, 6, .2), pave).location = (0, -2.9, -.1)
    return dict(floor=False, cam=(1.0, -7.2, 1.35), look=(0, 0, 1.42), lens=70, fstop=.9, key=(-5, -3, 4.6), sky=((.1, .1, .11), (.62, .7, .86)), sky_power=.8)


def main():
    global TEX
    argv = sys.argv[1:]
    def opt(n, d):
        if '--' + n in argv:
            i = argv.index('--' + n); v = type(d)(argv[i + 1]); del argv[i:i + 2]; return v
        return d
    w, h, spp = opt('w', 960), opt('h', 720), opt('spp', 56)
    TEX, out = os.path.abspath(argv[0]), argv[1]
    os.makedirs(out, exist_ok=True)
    for i in argv[2:] or list(BUILD):
        bpy.ops.wm.read_factory_settings(use_empty=True); random.seed(i)
        p = PALETTES[PAIRS[i]['palette']]
        view = {"floor": False, **(BUILD[i](p) or {})}  # every scene brings its own table or wall
        R.studio(p, w, h, spp, **view)
        s = scene(); s.cycles.adaptive_threshold = .03
        s.render.image_settings.file_format = 'WEBP'; s.render.image_settings.quality = 86
        s.render.filepath = os.path.abspath(os.path.join(out, i + '.webp'))
        bpy.ops.render.render(write_still=True); print('RENDERED', i, flush=True)


if __name__ == '__main__':
    main()
