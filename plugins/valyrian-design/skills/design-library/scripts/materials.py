"""One builder for each material palette. Objects stand on z = 0 in a space about 3 units wide.

Each builder takes the palette and may return camera or studio settings for render-materials.py.
"""
import bpy, bmesh, math, random
from mathutils import Vector, Matrix, noise as mn
from render_materials import (Mat, lin, obj, from_bm, place, inst, bevel, displace, ico, cube, loft, lathe, tube,
                              poly_prism, stone, scene)

TAU = math.tau
BUILDERS = {}


def builder(name):
    def add(f):
        BUILDERS[name] = f; return f
    return add


def U(a, b): return random.uniform(a, b)


def gold(rough=.22): return Mat(lin('#e9bd6a'), rough, Metallic=1.0)


def rough_rock(color_a, color_b, rough=.75, scale=3.0, bump=.6):
    m = Mat(color_a, rough); v = m.vec()
    m.set(Base_Color=m.ramp(m.noise(scale, 9, .65, vec=v), [(.38, color_a), (.64, color_b)]))
    h = m.math('ADD', m.noise(scale * 5, 8, .6, vec=v), m.math('MULTIPLY', m.voronoi(scale * 14, vec=v), .35))
    m.bump(h, bump, .06); return m


# ---------------------------------------------------------------------------
@builder('iceland-spar')
def iceland_spar(p):
    """One printed line under a clear rhomb. A ray tracer has one refractive index, so the second image is a
    copy of the line that only rays which have passed through the crystal can see."""
    card = Mat(lin('#fbfaf6'), .75); card.bump(card.noise(120, 4), .18, .008)
    c = cube((4.2, 2.6, .012), card); c.location = (0, 0, .006)
    ink = Mat(lin(p['text']), .7, Specular_IOR_Level=.1)
    ruby = Mat(lin(p['accent']), .6)
    def line(dy, ghost):
        cu = bpy.data.curves.new('t', 'FONT'); cu.body = 'one line, seen twice'; cu.size = .31; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'
        o = bpy.data.objects.new('t', cu); scene().collection.objects.link(o); cu.materials.append(ink.m); o.location = (0, -.03 + dy, .0135 + (.0006 if ghost else 0))
        r = cube((3.3, .022, .002), ruby); r.location = (0, -.3 + dy, .013 + (.0006 if ghost else 0))
        if ghost:
            for x in (o, r):
                x.visible_camera = False; x.visible_diffuse = False; x.visible_shadow = False; x.visible_glossy = False
    line(0, False); line(.19, True)
    glass = Mat((.955, .985, .975), .006, Transmission_Weight=1.0, IOR=1.5)
    o = cube((1.5, 1.2, .5), glass)
    for v in o.data.vertices: v.co.x += v.co.z * .42; v.co.y += v.co.z * .16; v.co.z += .25
    o.data.update(); bevel(o, .022, 3); o.location = (-.12, .02, .016); o.rotation_euler.z = -.2
    return dict(key=(-3.5, 2.2, 5.0), cam=(0, -3.4, 5.6), look=(0, 0, .2), lens=78, fstop=1.2, exposure=-.3)


@builder('verdigris-copper')
def verdigris(p):
    m = Mat((.5, .2, .1), .4); v = m.vec()
    patina = m.ramp(m.noise(2.2, 12, .72, .6, v), [(.45, (0, 0, 0)), (.56, (1, 1, 1))])
    run = m.noise(1, 8, .7, vec=m.vec((9, 9, 1.2)))
    teal = m.ramp(m.noise(11, 8, .7, vec=v), [(.35, lin('#1f6b5c')), (.55, lin('#4fae94')), (.72, lin('#a9d9c2'))])
    cu = m.ramp(m.noise(5, 6, vec=v), [(.35, lin('#6e3318')), (.65, lin('#d9895a'))])
    mask = m.math('ADD', patina, m.math('MULTIPLY', m.math('SUBTRACT', run, .5), 1.6), True)
    m.set(Base_Color=m.mix(mask, cu, teal), Metallic=m.math('SUBTRACT', 1, mask, True),
          Roughness=m.math('MULTIPLY_ADD' if False else 'ADD', m.math('MULTIPLY', mask, .55), .25))
    m.bump(m.math('ADD', m.math('MULTIPLY', mask, m.noise(30, 6, vec=v)), m.noise(6, 4, vec=v)), .5, .03)
    # a length of half-round gutter with a rolled lip, and a ring bracket
    def shell(length, R, th):
        rings = []
        for i in range(81):
            x = -length / 2 + length * i / 80
            outer = [(x, math.cos(a) * R, R + math.sin(a) * R) for a in [math.pi + math.pi * j / 48 for j in range(49)]]
            inner = [(x, math.cos(a) * (R - th), R + math.sin(a) * (R - th)) for a in [TAU - math.pi * j / 48 for j in range(49)]]
            rings.append(outer + inner)
        o = loft(rings, m); return o
    g = shell(3.0, .62, .06); place(g, (-.05, .05, 0), (0, 0, -.42))
    rz = -.42
    d = Vector((math.cos(rz), math.sin(rz), 0)); n = Vector((-math.sin(rz), math.cos(rz), 0))
    for side in (-1, 1):
        c = Vector((-.05, .05, .62)) + n * side * .6
        tube([c - d * 1.5, c, c + d * 1.5], .06, m)
    brk = Mat(lin('#7a3d22'), .38, Metallic=1.0)
    for x in (-.8, .75):
        pts = [Vector((-.05, .05, .655)) + d * x + n * math.cos(a) * .655 + Vector((0, 0, math.sin(a) * .655))
               for a in [math.pi + math.pi * j / 12 for j in range(13)]]
        tube(pts, .035, brk)
        for q in (pts[0], pts[-1]):
            place(ico(.06, 3, brk), q + Vector((0, 0, .03)))
    return dict(look=(0, 0, .42))


@builder('gamboge-resin')
def gamboge(p):
    m = Mat((.9, .42, .01), .14, Transmission_Weight=.72, IOR=1.52, Coat_Weight=.4, Coat_Roughness=.05)
    v = m.vec()
    m.set(Base_Color=m.ramp(m.noise(2.5, 8, .65, .4, v), [(.36, lin('#c96a00')), (.52, lin('#f7ab00')), (.68, lin('#ffd84a'))]))
    m.bump(m.voronoi(5.5, 'SMOOTH_F1', vec=v), .22, .08)
    crust = Mat(lin('#d89a12'), .7); crust.bump(crust.noise(22, 7), .7, .05)
    for r, loc, seed, sq, mm in [(.78, (-.35, .15, .52), 3, (1.15, 1, .85), m), (.55, (.72, -.1, .34), 8, (1.1, .9, .75), m),
                                 (.3, (.15, -.85, .2), 5, (1.2, 1, .7), m), (.17, (1.25, -.55, .11), 11, (1, 1, .8), m),
                                 (.12, (-1.25, -.55, .08), 2, (1.1, 1, .7), crust), (.08, (-.85, -.85, .055), 12, (1, 1, .7), m)]:
        place(stone(r, mm, seed, sq, .28, 20), loc, (U(-.2, .2), U(-.2, .2), U(0, TAU)))
    powder = Mat(lin('#f5b700'), .95)
    g = ico(.014, 1, powder, False)
    for i in range(260):
        x, y = random.gauss(.6, .5), random.gauss(-.75, .2)
        inst(g, (x, y, .006), (U(0, 3), U(0, 3), 0), (U(.4, 1.6),) * 3)
    g.hide_render = True
    return dict(key=(-3, 3, 4.5))


@builder('net-float-glass')
def net_float(p):
    glass = Mat(lin('#8fd8cf'), .06, Transmission_Weight=1.0, IOR=1.5)
    glass.bump(glass.noise(3.5, 3), .18, .08)
    R = .9
    place(ico(R, 6, glass), (-.1, 0, R + .03))
    for i in range(90):  # seed bubbles in the old glass
        d = Vector((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, 1))).normalized() * U(.3, .82) * R
        place(ico(U(.004, .016), 2, Mat((1, 1, 1), .02, Transmission_Weight=1.0, IOR=1.0 / 1.5)), Vector((-.1, 0, R + .03)) + d)
    rope = Mat(lin('#c2410c'), .8)
    rope.bump(rope.math('SINE', rope.math('MULTIPLY', rope.math('ADD', rope.noise(9, 3), rope.noise(60, 2)), 60)), .6, .02)
    c = Vector((-.1, 0, R + .03))
    def on(th, ph, lift=1.025): return c + Vector((math.sin(th) * math.cos(ph), math.sin(th) * math.sin(ph), math.cos(th))) * R * lift
    N = 6
    for k in range(N):
        for sign in (-1, 1):
            pts = [on(.32 + (math.pi - .64) * i / 24, TAU * k / N + sign * (math.pi / N) * 2.0 * i / 24 + .2) for i in range(25)]
            tube(pts, .022, rope)
    for th in (.32, math.pi - .32):
        tube([on(th, TAU * i / 24, 1.035) for i in range(25)], .034, rope)
    tube([on(.32, 0, 1.04), c + Vector((.55, -.3, .98)), c + Vector((1.05, -.6, .1)), Vector((1.0, -1.0, .04)), Vector((.35, -1.12, .04)), Vector((-.5, -.95, .04)), Vector((-.9, -1.1, .04))], .034, rope)
    return dict(look=(0, 0, .85), cam=(0, -7.6, 3.6))


@builder('basalt-column')
def basalt(p):
    m = rough_rock(lin('#1c1d20'), lin('#4a4c50'), .62, 2.2, .75)
    r = .36
    cells = [(0, 0, 1.55), (1, 0, 1.15), (-1, 0, .85), (0, 1, 1.9), (-1, 1, 1.35), (0, -1, .55), (1, -1, .35), (1, 1, 1.05), (-2, 1, .45), (2, -1, .22)]
    for i, (q, s, h) in enumerate(cells):
        x = r * 1.74 * (q + s / 2) - .1; y = r * 1.5 * s
        o = poly_prism(6, r * .985, h, m, .05, random.Random(i), .08)
        bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=24, use_grid_fill=True); bm.to_mesh(o.data); bm.free()
        bevel(o, .02, 2); displace(o, .022, 3.5, i); place(o, (x, y, 0), (0, 0, math.pi / 6))
        for j in range(random.randint(0, 2)):  # horizontal cooling cracks
            z = U(.15, h - .15)
            cut = poly_prism(6, r * 1.02, .012, Mat((.004, .004, .004), 1), .02, random.Random(j))
            place(cut, (x, y, z), (0, 0, math.pi / 6))
    wet = Mat(lin('#ff6b4a'), .28)
    wet.bump(wet.noise(30, 4), .3, .02)
    o = stone(.13, wet, 4, (1.2, 1, .6), .15); place(o, (1.15, -.95, .075))
    return dict(look=(0, 0, .75), cam=(0, -7.6, 4.6), key=(-4.5, -1, 5))


@builder('roussillon-ochre')
def ochre(p):
    def powder(col):
        m = Mat(col, 1.0, Specular_IOR_Level=.15); m.bump(m.math('ADD', m.noise(90, 3), m.math('MULTIPLY', m.noise(14, 6), 1.6)), .9, .035)
        return m
    def mound(col, loc, R, H, seed):
        rings = []
        for i in range(60):
            t = i / 59; rr = R * (1 - t) + .004
            rings.append([(rr * math.cos(a) * (1 + .1 * mn.noise(Vector((math.cos(a) * 1.5, math.sin(a) * 1.5, seed)))),
                           rr * math.sin(a) * (1 + .1 * mn.noise(Vector((math.sin(a) * 1.5, t * 3, seed)))),
                           H * (t ** 1.15) * (1 - .12 * t)) for a in [TAU * j / 160 for j in range(160)]])
        o = loft(rings, powder(col), caps=False); displace(o, .045, 3.2, seed, 6); place(o, loc); return o
    mound(lin('#b0481c'), (-.45, .15, 0), 1.05, 1.0, 1)
    mound(lin('#e09a1e'), (.85, .35, 0), .72, .68, 7)
    mound(lin('#6e2a17'), (.65, -.65, 0), .55, .42, 3)
    for r, loc, seed in [(.3, (-.9, -.85, .18), 2), (.17, (-.35, -1.05, .1), 9), (.1, (1.5, -.5, .06), 5)]:
        place(stone(r, powder(lin('#c4621f')), seed, (1.2, 1, .7), .4), loc, (0, 0, U(0, 6)))
    crumb = ico(.02, 1, powder(lin('#c4621f')), False)
    for i in range(500):
        inst(crumb, (random.gauss(0, .8), random.gauss(-.6, .4), .008), (U(0, 3), U(0, 3), 0), (U(.2, 1.3),) * 3)
    crumb.hide_render = True
    return dict(look=(0, 0, .35), key=(-4.5, -1.5, 4))


def paper_sheet(mat, w, h, curl=.0, n=60, th=.006, wave=.012, seed=0):
    verts, faces = [], []
    for j in range(n + 1):
        for i in range(n + 1):
            u, v = i / n - .5, j / n - .5
            corner = max(0, (u + v) - .55)
            z = wave * mn.noise(Vector((u * 4 + seed, v * 4, 0))) + curl * corner ** 2 * 4
            verts.append((u * w - corner ** 2 * curl * .6, v * h - corner ** 2 * curl * .6, z + th))
    for j in range(n):
        for i in range(n):
            a = j * (n + 1) + i; faces.append((a, a + 1, a + n + 2, a + n + 1))
    o = obj('paper', verts, faces, mat, True, 80)
    uv = o.data.uv_layers.new()
    for loop in o.data.loops:
        k = loop.vertex_index; uv.data[loop.index].uv = ((k % (n + 1)) / n, (k // (n + 1)) / n)
    return o


def fern_image(size=900, seed=1):
    """A white-on-black picture of fronds, drawn in code, used as the sun print mask."""
    import numpy as np
    a = np.zeros((size, size), dtype=np.float32); rnd = random.Random(seed)
    yy, xx = np.mgrid[0:size, 0:size]
    def blob(cx, cy, ang, L, Wd):
        x0, x1 = max(0, int(cx - L)), min(size, int(cx + L) + 1); y0, y1 = max(0, int(cy - L)), min(size, int(cy + L) + 1)
        if x1 <= x0 or y1 <= y0: return
        dx = xx[y0:y1, x0:x1] - cx; dy = yy[y0:y1, x0:x1] - cy
        u = dx * math.cos(ang) + dy * math.sin(ang); v = -dx * math.sin(ang) + dy * math.cos(ang)
        d = (u / L) ** 2 + (v / (Wd * np.clip(1 - .5 * u / L, .2, 1.4))) ** 2
        a[y0:y1, x0:x1] = np.maximum(a[y0:y1, x0:x1], np.clip((1 - d) * 4, 0, 1))
    def frond(x, y, ang, length, curve):
        n = 30
        for i in range(n):
            t = i / n; ang2 = ang + curve * t
            x += math.cos(ang2) * length / n; y += math.sin(ang2) * length / n
            blob(x, y, ang2, length / n * .9, 2.2 * (1 - t) + 1)
            if i > 1 and i % 2 == 0:
                for side in (-1, 1):
                    la = ang2 + side * (1.15 - .4 * t); L = length * .17 * (1 - t * .85) + 5
                    lx, ly = x + math.cos(la) * L, y + math.sin(la) * L
                    blob(lx, ly, la, L, L * .2)
                    for k in range(1, 5):
                        for s2 in (-1, 1):
                            px = x + math.cos(la) * L * k * .4; py = y + math.sin(la) * L * k * .4
                            blob(px + math.cos(la + s2 * 1.2) * L * .14, py + math.sin(la + s2 * 1.2) * L * .14, la + s2 * 1.1, L * .17 * (1 - k * .15), L * .06)
    frond(size * .34, size * .04, 1.35, size * .84, .5)
    frond(size * .6, size * .03, 1.05, size * .6, -.55)
    frond(size * .22, size * .03, 2.0, size * .4, .4)
    img = bpy.data.images.new('fern', size, size, alpha=True, float_buffer=False)
    rgba = np.ones((size, size, 4), dtype=np.float32); rgba[..., :3] = a[..., None]
    img.pixels.foreach_set(rgba.ravel()); return img


@builder('cyanotype-paper')
def cyanotype(p):
    def sheet(seed, loc, rz, w=1.9, h=2.35, curl=0):
        m = Mat((.02, .08, .2), .86)
        tx = m.n('TexImage', image=fern_image(seed=seed)); m.t.links.new(m.vec(source='UV'), tx.inputs['Vector'])
        blue = m.ramp(m.noise(2.0, 9, .7, .5), [(.36, lin('#0a2a52')), (.52, lin('#10406e')), (.7, lin('#2a6597'))])
        col = m.mix(m.math('MULTIPLY', tx.outputs['Color'], .93), blue, lin('#dfeaf0'))
        # the brushed, uneven edge of hand coated paper
        uv = m.n('SeparateXYZ', {'Vector': m.vec(source='UV')})
        def edge(o): return m.math('SUBTRACT', .5, m.math('ABSOLUTE', m.math('SUBTRACT', o, .5)))
        e = m.math('MINIMUM', edge(uv.outputs['X']), edge(uv.outputs['Y']))
        e = m.math('ADD', e, m.math('MULTIPLY', m.math('SUBTRACT', m.noise(9, 8, .75, vec=m.vec((1, 6, 1))), .5), .12))
        m.set(Base_Color=m.mix(m.math('GREATER_THAN', e, .07), lin('#ece6d8'), col))
        m.bump(m.noise(70, 5), .35, .012)
        o = paper_sheet(m, w, h, curl, seed=seed); place(o, loc, (0, 0, rz)); return o
    sheet(4, (-.85, .45, .002), .32, 1.7, 2.1)
    sheet(9, (.95, .3, .014), -.22, 1.7, 2.1)
    sheet(1, (.02, -.15, .03), .03, 1.75, 2.2, .35)
    brass = gold(.3)
    for x, y, r in [(-.62, .78, .1), (.72, -.98, .085)]:
        lathe([(.001, 0), (r, 0), (r * 1.02, .03), (r * .85, .07), (r * .3, .085), (.001, .088)], brass).location = (x, y, .05)
    return dict(cam=(0, -5.0, 6.6), look=(0, -.02, 0), key=(-4.5, 0, 4))


@builder('pistachio-shell')
def pistachio(p):
    shell = Mat(lin('#d9c396'), .48); v = shell.vec()
    shell.set(Base_Color=shell.ramp(shell.noise(3, 10, .7, .3, v), [(.38, lin('#c8a873')), (.55, lin('#e3cfa4')), (.72, lin('#efe2c2'))]))
    shell.bump(shell.noise(26, 6, vec=v), .25, .02)
    skin = Mat(lin('#7d8f2c'), .55, Subsurface_Weight=.25, Subsurface_Scale=.05); v2 = skin.vec()
    skin.set(Base_Color=skin.ramp(skin.noise(3.5, 9, .65, .5, v2), [(.38, lin('#5c2f45')), (.47, lin('#8a9a2e')), (.66, lin('#c3cf6a'))]))
    skin.bump(skin.noise(18, 5, vec=v2), .35, .03)
    def egg(L, W_, H_, open_angle=0, inside=False, mat=shell, cut=None):
        rings = []
        for i in range(41):
            t = i / 40; a = math.pi * t; x = -math.cos(a) * L; r = max(.002, math.sin(a) ** .85 * (1 - .1 * t))
            rings.append([(x, math.cos(q) * r * W_, math.sin(q) * r * H_) for q in [TAU * j / 56 for j in range(56)]])
        return loft(rings, mat)
    def half_shell(loc, rot):
        rings = []
        for i in range(41):
            t = i / 40; a = math.pi * t; x = -math.cos(a) * .42; r = max(.01, math.sin(a) ** .8 * (1 - .1 * t))
            outer = [(x, math.cos(q) * r * .27, -math.sin(q) * r * .23) for q in [math.pi * j / 32 for j in range(33)]]
            inner = [(x * .95, math.cos(q) * r * .24, -math.sin(q) * r * .195) for q in [math.pi * (32 - j) / 32 for j in range(33)]]
            rings.append(outer + inner)
        o = loft(rings, shell); place(o, loc, rot); return o
    def nut(loc, rz, tilt=0, gap=.16):
        g = bpy.data.objects.new('nut', None); scene().collection.objects.link(g); g.location = loc; g.rotation_euler = (tilt, 0, rz)
        k = egg(.37, .2, .18, mat=skin); displace(k, .008, 6, int(loc[0] * 9) % 7); k.parent = g
        a = half_shell((0, 0, .0), (0, 0, 0)); a.parent = g
        b = half_shell((0, 0, .03), (math.pi - gap * 2.6, 0, 0)); b.parent = g
    rnd = [(-.95, -.2, .5), (-.1, .35, -.7), (.8, -.05, 2.4), (-.45, -.85, 1.2), (.45, -.75, -.25), (1.3, -.75, .9), (-1.35, .55, -1.9), (.3, 1.1, .2)]
    for i, (x, y, rz) in enumerate(rnd):
        nut((x, y, .235), rz, U(-.12, .25), U(.12, .32))
    for x, y, rz in [(.0, -.3, .7), (-1.25, -.95, 2.2)]:
        k = egg(.35, .19, .17, mat=skin); displace(k, .008, 6, 3); place(k, (x, y, .17), (0, 0, rz))
    for x, y, rz in [(1.45, .35, .3), (-.55, 1.0, -1), (.95, .75, 2.0)]:
        half_shell((x, y, .23), (0, 0, rz))
    return dict(look=(0, 0, .18), cam=(0, -5.6, 4.6))


@builder('carrara-marble')
def carrara(p):
    m = Mat((.82, .82, .8), .16, Subsurface_Weight=.15, Subsurface_Scale=.08); v = m.vec()
    def vein(scale, width, dist, col, base):
        n = m.noise(scale, 9, .62, dist, v)
        d = m.math('ABSOLUTE', m.math('SUBTRACT', n, .5))
        return m.mix(m.ramp(d, [(0, (1, 1, 1)), (width, (0, 0, 0))]), base, col)
    base = m.ramp(m.noise(1.3, 8, .7, vec=v), [(.35, lin('#cfd0d0')), (.62, lin('#f4f3ef'))])
    c = vein(.9, .03, 1.2, lin('#4b5056'), base)
    c = vein(2.6, .012, 1.0, lin('#777c80'), c)
    m.set(Base_Color=c)
    def slab(pts, h, loc, rot):
        o = loft([[(x, y, 0) for x, y in pts], [(x, y, h) for x, y in pts]], m, smooth=False)
        bevel(o, .012, 2); place(o, loc, rot); return o
    slab([(-1.2, -.6), (.55, -.85), (1.15, -.1), (.85, .75), (-.35, .95), (-1.05, .45)], .34, (-.15, .1, 0), (0, 0, .1))
    slab([(-.5, -.35), (.45, -.45), (.55, .25), (-.15, .5)], .2, (.05, .2, .34), (0, 0, -.55))
    for r, loc, seed in [(.17, (1.3, -.7, .1), 6), (.09, (1.0, -1.0, .05), 3), (.05, (1.55, -.35, .03), 1)]:
        place(stone(r, m, seed, (1.2, 1, .7), .2, 18), loc)
    steel = Mat((.25, .25, .27), .3, Metallic=1.0)
    pts = [Vector((-1.35, -1.05, .06)), Vector((-.1, -1.2, .06))]
    tube(pts, .05, steel); lathe([(.001, 0), (.052, .0), (.02, .26), (.001, .3)], steel).matrix_world = Matrix.Translation(pts[1]) @ Matrix.Rotation(math.pi / 2 - .0, 4, 'Y') @ Matrix.Rotation(.12, 4, 'X')
    return dict(look=(0, -.1, .25), cam=(0, -5.6, 3.5), key=(-4.5, 1, 4.0), exposure=-.2)


@builder('indigo-cloth')
def indigo(p):
    def cloth(seed, loc, rz, w=2.2, d=1.5, resist=True):
        m = Mat(lin('#1e2a5a'), .86, Sheen_Weight=.35, Sheen_Tint=(.3, .4, .8, 1))
        v = m.vec()
        weave = m.math('MULTIPLY', m.math('SINE', m.math('MULTIPLY', m.n('SeparateXYZ', {'Vector': m.vec(source='UV')}).outputs['X'], 900)),
                       m.math('SINE', m.math('MULTIPLY', m.n('SeparateXYZ', {'Vector': m.vec(source='UV')}).outputs['Y'], 650)))
        dye = m.ramp(m.noise(2.4, 9, .72, .7, v), [(.34, lin('#0d1338')), (.52, lin('#1c2a63')), (.72, lin('#3d56a0'))])
        if resist:  # tie resist: rings of undyed cloth
            cells = m.voronoi(3.3, vec=m.vec((w, d, 0), 'UV'), rand=.15)
            wob = m.math('ADD', cells, m.math('MULTIPLY', m.math('SUBTRACT', m.noise(16, 6, vec=v), .5), .16))
            rings = m.math('GREATER_THAN', m.math('SINE', m.math('MULTIPLY', wob, 34)), .55)
            rings = m.math('MULTIPLY', rings, m.math('LESS_THAN', wob, .42))
            dye = m.mix(rings, dye, lin('#dfe1e8'))
        m.set(Base_Color=dye); m.bump(m.math('ADD', weave, m.math('MULTIPLY', m.noise(55, 4, vec=v), 2)), .6, .008)
        n = 130; verts, faces, uvs = [], [], []
        for j in range(n + 1):
            for i in range(n + 1):
                u, t = i / n, j / n
                x = (u - .5) * w; y = (t - .5) * d
                edge = min(u, 1 - u, t, 1 - t)
                z = .085 + .07 * mn.noise(Vector((u * 3 + seed, t * 2.4, 0))) + .03 * mn.noise(Vector((u * 9, t * 8, seed)))
                z *= min(1, (edge * 14) ** .45)
                verts.append((x + .04 * mn.noise(Vector((t * 4, seed, 0))), y + .05 * mn.noise(Vector((u * 4, seed, 1))), z + .012)); uvs.append((u, t))
        for j in range(n):
            for i in range(n):
                a = j * (n + 1) + i; faces.append((a, a + 1, a + n + 2, a + n + 1))
        o = obj('cloth', verts, faces, m, True, 80); layer = o.data.uv_layers.new()
        for loop in o.data.loops: layer.data[loop.index].uv = uvs[loop.vertex_index]
        s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .045; s.offset = 1
        place(o, loc, (0, 0, rz)); return o
    cloth(2, (.05, .2, 0), .12, 2.5, 1.8, False)
    cloth(5, (-.05, .15, .16), -.08, 2.2, 1.55)
    cloth(8, (-.15, .1, .32), .2, 1.85, 1.3, False)
    cloth(11, (.0, .0, .48), -.18, 1.55, 1.1)
    thread = Mat(lin('#e8a33d'), .5, Sheen_Weight=.5)
    pts = [(math.cos(a * 1.02) * (.3 + .012 * math.sin(a * 7)) + 1.3, math.sin(a) * (.22 + .012 * math.cos(a * 5)) - .85, .03 + .004 * a) for a in [i * .45 for i in range(140)]]
    tube([(1.45, -.55, .02), (1.0, -.95, .02), (.3, -.8, .02), (-.4, -1.05, .02), (-1.3, -.95, .02)], .016, thread, res=3)
    lathe([(.001, 0), (.2, 0), (.2, .05), (.09, .07), (.09, .3), (.2, .32), (.2, .37), (.001, .37)], rough_rock(lin('#6a4526'), lin('#a87a4a'), .5, 6, .2)).location = (1.45, -.45, 0)
    lathe([(.095, .07), (.17, .09), (.18, .19), (.17, .29), (.095, .31)], thread).location = (1.45, -.45, 0)
    return dict(look=(0, 0, .3), cam=(0, -6.4, 4.8), key=(-4.5, .5, 4))


@builder('madder-root')
def madder(p):
    bark = Mat(lin('#8c2b1d'), .72); v = bark.vec()
    bark.set(Base_Color=bark.ramp(bark.noise(9, 9, .7, .4, v), [(.34, lin('#4a150f')), (.52, lin('#9a2f1e')), (.72, lin('#c96a48'))]))
    bark.bump(bark.math('ADD', bark.noise(30, 8, vec=v), bark.math('MULTIPLY', bark.voronoi(18, vec=v), .6)), .8, .04)
    cutm = Mat(lin('#e0653a'), .6)
    def root(start, direction, length, radius, seed, depth=0):
        rnd = random.Random(seed); pos = Vector(start); d = Vector(direction).normalized(); pts = [pos.copy()]
        for i in range(12):
            d = (d + Vector((rnd.uniform(-.38, .38), rnd.uniform(-.38, .38), rnd.uniform(-.1, .12)))).normalized()
            pos += d * length / 12; pos.z = max(radius * .5, pos.z * .93); pts.append(pos.copy())
            if depth < 2 and i in (3, 6, 8) and rnd.random() < .75:
                side = d.cross(Vector((0, 0, 1))).normalized() * rnd.choice((-1, 1))
                root(pos, d + side * .9, length * .5, radius * .5, seed * 13 + i, depth + 1)
        tube(pts, radius, bark, taper=lambda t: max(.08, 1 - t * .85 + .12 * mn.noise(Vector((t * 9, seed, 0)))), res=5)
    for k in range(9):
        root((-1.15 + U(-.08, .08), -.25 + k * .06, .12 + U(0, .14)), (1, U(-.35, .35) + (k - 4) * .06, U(-.02, .05)), U(1.8, 2.5), U(.055, .105), k + 3)
    twine = Mat(lin('#d8c6a0'), .9); twine.bump(twine.noise(80, 3), .8, .01)
    for j in range(5):
        x = -.82 + j * .045
        tube([(x + U(-.01, .01), -.05 + math.cos(a) * .36, .17 + math.sin(a) * .2) for a in [TAU * i / 16 for i in range(17)]], .016, twine)
    for x, y in [(1.15, -.95), (.75, -1.05)]:
        o = lathe([(.001, 0), (.13, 0), (.13, .12), (.001, .122)], bark, 40); place(o, (x, y, .0), (0, 0, U(0, 3)))
        o2 = lathe([(.001, 0), (.108, 0), (.001, .004)], cutm, 40); place(o2, (x, y, .122))
    return dict(look=(0, 0, .15), cam=(0, -5.6, 5.0), key=(-4.5, 0, 4))


@builder('larch-shingle')
def larch(p):
    """Weathered larch after rain: silver grey with the old brown still in the grain, a wet sheen and drops."""
    def wood(seed):
        m = Mat(lin('#8a8078'), .4)
        warp = m.noise(1.4, 4, vec=m.vec((2.4, .35, 2)))
        sx = m.n('SeparateXYZ', {'Vector': m.vec()}).outputs['X']
        rings = m.math('SINE', m.math('ADD', m.math('MULTIPLY', sx, 55 + seed % 29), m.math('MULTIPLY', warp, 44)))
        fine = m.noise(1, 5, .55, vec=m.vec((48, 2.2, 48)))
        grain = m.math('ADD', m.math('MULTIPLY', rings, .12), fine)
        silver = ['#6f6a62', '#847d73', '#605a52', '#79736a'][seed % 4]
        col = m.ramp(grain, [(.24, lin('#3a322b')), (.52, lin(silver)), (.86, lin('#a29c90'))])
        brown = m.ramp(m.noise(1.2 + seed % 5 * .15, 7, .7, vec=m.vec((2.5, .7, 1))), [(.5, (0, 0, 0)), (.68, (1, 1, 1))])
        col = m.mix(m.math('MULTIPLY', brown, .75), col, lin('#4a2f1f'))
        wet = m.ramp(m.noise(1.6, 5, vec=m.vec((1, 1, 1))), [(.4, (0, 0, 0)), (.62, (1, 1, 1))])
        m.set(Base_Color=col, Roughness=m.math('SUBTRACT', .42, m.math('MULTIPLY', wet, .34)), Coat_Weight=m.math('MULTIPLY', wet, .7), Coat_Roughness=.04)
        m.bump(m.math('ADD', m.math('MULTIPLY', rings, .2), m.math('MULTIPLY', fine, 2.2)), .75, .02)
        return m
    W_ = .5
    drop = Mat((1, 1, 1), 0, Transmission_Weight=1.0, IOR=1.33)
    for row in range(5):
        for k in range(-4, 5):
            s_ = row * 13 + k + 40; rnd = random.Random(s_)
            w = W_ * rnd.uniform(.9, .975); L = 1.0; n = 16
            pts = [(-w / 2, -L / 2 + .12)] + [(-w / 2 + w * i / n, -L / 2 + .12 - math.sin(math.pi * i / n) * .14 + .012 * mn.noise(Vector((i * .7, s_, 0)))) for i in range(1, n)] + [(w / 2, -L / 2 + .12), (w / 2, L / 2), (-w / 2, L / 2)]
            th = lambda y: .095 - (y + .5) * .065
            o = loft([[(x, y, 0) for x, y in pts], [(x, y, th(y)) for x, y in pts]], wood(s_), smooth=False)
            bevel(o, .01, 2)
            loc = (k * W_ + (row % 2) * W_ / 2 - .1 + rnd.uniform(-.008, .008), -row * .5 + 1.15 + rnd.uniform(-.03, .03), row * .078 + .02)
            place(o, loc, (.09, rnd.uniform(-.014, .014), rnd.uniform(-.016, .016)))
            for i in range(rnd.randint(8, 20)):
                r = rnd.uniform(.012, .036) if rnd.random() < .88 else rnd.uniform(.042, .065)
                y = rnd.uniform(-.48, -.02)
                d = ico(r, 3, drop); d.location = (loc[0] + rnd.uniform(-.4, .4) * w, loc[1] + y, loc[2] + th(y) + .09 * y + r * .42); d.scale = (1, 1.15, .6)
    return dict(look=(-.05, -.35, .2), cam=(.7, -3.7, 3.5), lens=66, fstop=.6, key=(-4.5, 2.2, 2.4), key_color=(.92, .95, 1), sky=((.14, .16, .18), (.6, .7, .85)), sky_power=.8, exposure=-.1)


@builder('salt-crust')
def salt(p):
    """A crust seen close: pressure ridges, grains, and stepped crystals under a blue sky and a low sun."""
    crust = Mat(lin('#e9e8e4'), .62, Subsurface_Weight=.15, Subsurface_Scale=.03)
    crust.bump(crust.math('ADD', crust.noise(38, 8, .75), crust.math('MULTIPLY', crust.voronoi(55), .9)), 1.0, .03)
    rnd = random.Random(4)
    seeds = [(gx * .9 + rnd.uniform(-.34, .34), gy * .9 + rnd.uniform(-.34, .34)) for gx in range(-6, 7) for gy in range(-6, 9)]
    n, half = 460, 4.2
    verts, faces = [], []
    for j in range(n + 1):
        for i in range(n + 1):
            x = (i / n - .5) * half * 2; y = (j / n - .35) * half * 2
            wx = x + .1 * mn.noise(Vector((x * 2.4, y * 2.4, 0))); wy = y + .1 * mn.noise(Vector((x * 2.4, y * 2.4, 5)))
            d1 = d2 = 9
            for sx, sy in seeds:
                if abs(sx - wx) > 1.6 or abs(sy - wy) > 1.6: continue
                d = math.hypot(sx - wx, sy - wy)
                if d < d1: d1, d2 = d, d1
                elif d < d2: d2 = d
            ridge = math.exp(-((d2 - d1) / .06) ** 2)
            z = ridge * (.1 + .08 * mn.noise(Vector((x * 7, y * 7, 2)))) + .014 * mn.fractal(Vector((x * 11, y * 11, 0)), 1, 2, 4) + .02
            verts.append((x, y, max(.002, z)))
    for j in range(n):
        for i in range(n):
            a = j * (n + 1) + i; faces.append((a, a + 1, a + n + 2, a + n + 1))
    obj('salt', verts, faces, crust, True, 40)
    clear = Mat((.93, .97, 1.0), .025, Transmission_Weight=.93, IOR=1.54, Coat_Weight=.3)
    milk = Mat((.9, .92, .93), .3, Transmission_Weight=.5, IOR=1.54)
    def hopper(loc, s_, rot, mat):
        g = bpy.data.objects.new('g', None); scene().collection.objects.link(g); g.location = loc; g.rotation_euler = rot
        body = cube((s_, s_, s_ * .86), mat); bevel(body, s_ * .018, 1); body.parent = g
        for k in range(1, 4):  # the hollow stepped faces that salt grows
            w = s_ * (1 - k * .22)
            for dx, dy in ((0, 1), (0, -1), (1, 0), (-1, 0)):
                bar = cube((w if dy else s_ * .075, s_ * .075 if dy else w, s_ * .05), mat); bevel(bar, s_ * .008, 1); bar.parent = g
                bar.location = (dx * w / 2, dy * w / 2, s_ * .43 + (3 - k) * s_ * .045)
    hopper((-.12, -.1, .38), .78, (.08, -.06, .55), clear)
    hopper((.6, -.34, .24), .44, (-.1, .12, -.35), clear)
    hopper((-.72, -.42, .19), .34, (.14, .1, .9), milk)
    hopper((.34, .42, .26), .46, (-.08, -.1, .2), milk)
    for i in range(150):
        r, a = abs(rnd.gauss(0, .55)) + .5, rnd.uniform(0, TAU); w = rnd.uniform(.02, .085)
        c = cube((w, w, w), clear if i % 3 else milk); bevel(c, w * .08, 1)
        c.location = (r * math.cos(a) * 1.2, -.15 + r * math.sin(a) * .7, .04 + w * .4); c.rotation_euler = (rnd.uniform(-.5, .5), rnd.uniform(-.5, .5), rnd.uniform(0, 3))
    return dict(floor=False, look=(0, -.1, .25), cam=(0, -3.7, 2.3), lens=70, fstop=.3, dof_at=(0, -.4, .45), exposure=-.35,
                sky=((.12, .2, .34), (.16, .42, .95)), sky_power=.9, key=(-5, 1.6, 2.2), key_color=(1, .9, .76))


@builder('aventurine-glass')
def aventurine(p):
    def av(base):
        m = Mat(base, .03, Coat_Weight=1.0, Coat_Roughness=.02, IOR=1.55)
        v = m.vec()
        flake = m.voronoi(48, out='Color', vec=v)
        sep = m.n('SeparateColor', {'Color': flake}).outputs
        cloud = m.noise(2.4, 8, .7, 1.2, v)
        mask = m.math('MULTIPLY', m.math('GREATER_THAN', sep['Red'], .62), m.ramp(cloud, [(.44, (0, 0, 0)), (.62, (1, 1, 1))]))
        deep = m.ramp(cloud, [(.35, lin('#021a12')), (.65, lin('#0e4a37'))])
        m.set(Base_Color=m.mix(mask, deep, lin('#e2a04a')), Metallic=mask, Roughness=m.math('ADD', m.math('MULTIPLY', mask, .16), .03))
        nm = m.n('Bump', {'Height': sep['Green'], 'Strength': .25, 'Distance': .02})
        return m
    m = av((0, .05, .03))
    def cab(r, loc, sq, seed):
        o = ico(r, 6, m); displace(o, r * .08, 1.3 / r, seed, 2); place(o, loc, (U(-.1, .1), U(-.1, .1), U(0, 6)), sq); return o
    cab(.82, (-.3, .1, .52), (1.25, 1.0, .66), 1)
    cab(.45, (.95, -.25, .29), (1.15, 1, .66), 4)
    cab(.24, (.25, -.95, .16), (1.1, 1, .68), 7)
    g = gold(.18)
    tube([(math.cos(a) * 1.05 - .3 + 0, math.sin(a) * .86 + .1, .5) for a in [TAU * i / 40 for i in range(0)]] or [(-2, 3, -1), (-2, 3, -1.1)], .01, g)
    wire = [(-1.6, -.75, .03), (-.9, -1.05, .03), (-.3, -.8, .03), (.45, -1.2, .03), (1.2, -.9, .03), (1.7, -.45, .03)]
    tube(wire, .022, g)
    for x, y in [(-1.6, -.75), (1.7, -.45)]: place(ico(.07, 4, g), (x, y, .07))
    return dict(look=(0, 0, .35), key=(-3, -1, 5.5))


@builder('signal-enamel')
def enamel(p):
    red = Mat(lin('#b3261e'), .07, Coat_Weight=1.0, Coat_Roughness=.03)
    red.bump(red.noise(2.2, 2), .12, .08)
    cream = Mat(lin('#fff1dc'), .09, Coat_Weight=1.0)
    iron = rough_rock(lin('#150d0a'), lin('#5a2c14'), .65, 14, .5)
    yellow = Mat(lin('#ffd23f'), .1, Coat_Weight=1.0)
    def rounded(w, h, r, n=12):
        pts = []
        for cx, cy, a0 in [(w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 1), (-w / 2 + r, -h / 2 + r, 2), (w / 2 - r, -h / 2 + r, 3)]:
            pts += [(cx + r * math.cos((a0 + i / n) * math.pi / 2), cy + r * math.sin((a0 + i / n) * math.pi / 2)) for i in range(n + 1)]
        return pts
    g = bpy.data.objects.new('sign', None); scene().collection.objects.link(g)
    def plate(w, h, r, z0, z1, m, bev=.02):
        o = loft([[(x, y, z0) for x, y in rounded(w, h, r)], [(x, y, z1) for x, y in rounded(w, h, r)]], m, angle=40)
        bevel(o, bev, 4); o.parent = g; return o
    plate(2.55, 1.75, .18, 0, .09, iron)
    plate(2.49, 1.69, .16, .05, .125, red, .035)
    plate(2.22, 1.42, .1, .115, .133, cream, .006)
    plate(2.12, 1.32, .07, .12, .137, red, .006)
    def text(body, size, loc, m, ext=.008, spacing=1.0):
        cu = bpy.data.curves.new('t', 'FONT'); cu.body = body; cu.size = size; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.extrude = ext; cu.bevel_depth = .004; cu.space_character = spacing
        cu.font = bpy.data.fonts.load(FONT) if FONT else cu.font
        o = bpy.data.objects.new('t', cu); scene().collection.objects.link(o); o.location = loc; o.parent = g; cu.materials.append(m.m); return o
    import os
    fp = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'fonts', 'leaguegothic.woff2')
    FONT = None
    try:
        import tempfile
        from fontTools.ttLib import TTFont
        t = TTFont(fp); t.flavor = None
        FONT = os.path.join(tempfile.gettempdir(), 'vd-sign.ttf'); t.save(FONT)
    except ImportError:
        pass
    text('14', 1.08, (0, .07, .14), cream)
    text('SIGNAL  BOX', .2, (0, -.52, .14), yellow, spacing=1.2)
    chip = rough_rock(lin('#120b08'), lin('#3c1b0c'), .5, 25)
    for x, y, r, s in [(-1.2, .72, .07, 3), (1.17, -.62, .05, 4), (.55, .83, .03, 5)]:
        o = stone(r, chip, s, (1.3, 1, .12), .6); o.parent = g; o.location = (x, y, .124)
    brass = gold(.28)
    for sx in (-1, 1):
        for sy in (-1, 1):
            o = lathe([(.001, 0), (.075, 0), (.07, .03), (.04, .048), (.001, .052)], brass); o.parent = g; o.location = (sx * .96, sy * .53, .135)
            c = cube((.11, .016, .012), Mat((.03, .02, .01), .4)); c.parent = g; c.location = (sx * .96, sy * .53, .188); c.rotation_euler.z = U(0, 3)
    g.location = (0, .1, .86); g.rotation_euler = (math.radians(74), 0, -.2)
    return dict(look=(0, 0, .82), cam=(0, -7.4, 3.0), key=(-4, -3.5, 4.5))


@builder('sloe')
def sloe(p):
    skin = Mat(lin('#1c1440'), .25, Coat_Weight=.3); v = skin.vec()
    bloom = skin.math('MULTIPLY', skin.ramp(skin.noise(2.0, 3, .5, 0, v), [(.36, (0, 0, 0)), (.56, (1, 1, 1))]), skin.math('ADD', skin.noise(38, 6, .75, 0, v), .3), True)
    skin.set(Base_Color=skin.mix(bloom, lin('#120a2a'), lin('#5d6a9c')), Roughness=skin.math('ADD', skin.math('MULTIPLY', bloom, .6), .16))
    skin.bump(skin.noise(45, 4, vec=v), .12, .012)
    twig = rough_rock(lin('#2a1a12'), lin('#6b4a34'), .7, 12)
    leaf = Mat(lin('#4c6a26'), .42, Subsurface_Weight=.2, Subsurface_Scale=.03)
    leaf.bump(leaf.math('ADD', leaf.noise(16, 6), leaf.voronoi(9, 'DISTANCE_TO_EDGE')), .5, .02)
    for i, (x, y, z, r) in enumerate([(-.75, .1, .4, .4), (-.05, -.15, .37, .37), (.62, .15, .4, .4), (-.38, .48, .78, .36), (.28, .45, .8, .34), (.3, -.75, .3, .3), (1.25, -.5, .29, .29), (-1.2, -.65, .27, .27), (-.02, .2, .97, .31)]):
        o = ico(r, 5, skin); place(o, (x, y, z), (U(0, 3), U(0, 3), U(0, 3)), (1, 1, .96))
        d = Vector((U(-.3, .3), U(-.7, -.2), 1)).normalized()
        place(ico(.022, 2, twig), Vector((x, y, z)) + d * r * .96)
    stem = [(-1.75, .55, .08), (-1.0, .65, .5), (-.3, .75, 1.05), (.4, .8, 1.15), (1.15, .65, 1.35), (1.75, .7, 1.6)]
    tube(stem, .055, twig, taper=lambda t: 1 - t * .7)
    for a in [(1, 2), (3, 4)]:
        s = Vector(stem[a[0]]); tube([s, s + Vector((.15, -.35, -.2)), s + Vector((.1, -.5, -.35))], .022, twig)
    def leafmesh(base, ang, L, tilt):
        rings = []
        for i in range(25):
            t = i / 24; w = math.sin(math.pi * min(1, t ** .85)) ** .9 * L * .27 * (1 + .04 * math.sin(t * 90))
            rings.append([(t * L, (j / 8 - 1) * w, .12 * L * math.sin(math.pi * t * .8) + abs(j / 8 - 1) * w * .35) for j in range(17)])
        o = loft(rings, leaf, closed=False, caps=False); o.modifiers.new('s', 'SOLIDIFY').thickness = .012
        place(o, base, (tilt, -.15, ang))
    leafmesh(Vector(stem[2]), 2.3, 1.0, .5); leafmesh(Vector(stem[4]), -.4, .9, .9); leafmesh(Vector((-1.0, .65, .5)), 3.6, .8, .7); leafmesh(Vector((1.0, -.9, .02)), -.6, .75, .0)
    drop = Mat((1, 1, 1), 0, Transmission_Weight=1, IOR=1.33)
    for loc, r in [((-.2, -.5, .5), .045), ((.62, -.23, .52), .03), ((-.85, -.27, .55), .028), ((.6, -1.1, .02), .06)]:
        place(ico(r, 4, drop), loc, scale=(1, 1, .72))
    return dict(look=(0, 0, .6), cam=(0, -6.8, 3.8), key=(-4, 0, 4.5))


@builder('cuttlefish-ink')
def cuttle(p):
    bone = Mat(lin('#e9e1ce'), .72, Subsurface_Weight=.2, Subsurface_Scale=.06)
    sv = bone.n('SeparateXYZ', {'Vector': bone.vec()})
    chevron = bone.math('SINE', bone.math('MULTIPLY', bone.math('ADD', sv.outputs['X'], bone.math('ABSOLUTE', sv.outputs['Y'])), 60))
    bone.bump(bone.math('ADD', bone.math('MULTIPLY', chevron, .7), bone.noise(40, 6)), .45, .025)
    bone.set(Base_Color=bone.ramp(bone.noise(2.5, 8), [(.38, lin('#d5c7a8')), (.62, lin('#f2ecdc'))]))
    def body(L, W_, H_, m):
        rings = []
        for i in range(81):
            t = i / 80; x = (t - .5) * 2 * L; r = max(.004, math.sin(math.pi * t) ** .7 * (.75 + .35 * t))
            rings.append([(x, math.cos(q) * r * W_, max(-.25, math.sin(q)) * r * H_) for q in [TAU * j / 64 for j in range(64)]])
        o = loft(rings, m); return o
    o = body(1.25, .5, .2, bone); place(o, (-.4, .25, .1), (0, 0, .42))
    ink = Mat((.004, .003, .003), .02, Coat_Weight=.6)
    def pool(cx, cy, R, seed, h=.045):
        rings = []
        for i in range(14):
            t = i / 13
            rings.append([((1 - t ** 3 * .98) * R * (1 + .42 * mn.fractal(Vector((math.cos(a) * 1.7, math.sin(a) * 1.7, seed)), 1, 2, 4)) * math.cos(a) + cx,
                           (1 - t ** 3 * .98) * R * (1 + .42 * mn.fractal(Vector((math.cos(a) * 1.7, math.sin(a) * 1.7, seed)), 1, 2, 4)) * math.sin(a) + cy,
                           h * math.sin(min(1, t * 1.6) * math.pi / 2)) for a in [TAU * j / 180 for j in range(180)]])
        return loft(rings, ink, caps=False)
    pool(.75, -.45, .7, 3)
    for k in range(34):
        a, d = U(-1.5, .9), U(.75, 1.35)
        place(ico(U(.008, .045) * (1.4 - d * .6), 3, ink), (.75 + math.cos(a) * d, -.45 + math.sin(a) * d * .8, .006), scale=(1, 1, .4))
    wood = rough_rock(lin('#2a1c14'), lin('#5c3d27'), .35, 4, .2)
    s, e = Vector((.3, -.6, .13)), Vector((1.75, .55, .3))
    tube([s, s.lerp(e, .5), e], .06, wood, taper=lambda t: 1 - t * .65)
    nib = gold(.2); d = (s - e).normalized()
    rings = [[tuple(s + d * (t * .34) + Vector((0, 0, -t * .06)) + Vector((-d.y, d.x, 0)) * math.cos(q) * .062 * (1 - t ** 2) + Vector((0, 0, math.sin(q) * .04 * (1 - t ** 2) + 0))) for q in [TAU * j / 20 for j in range(20)]] for t in [i / 12 * .995 for i in range(13)]]
    loft(rings, nib)
    return dict(look=(0, -.1, .15), cam=(0, -5.6, 4.4), key=(-3.5, 2.0, 4.5))


@builder('glacier-flour')
def glacier(p):
    def flask(loc, R, H, fill, seed):
        glass = Mat((.97, .99, .99), .015, Transmission_Weight=1.0, IOR=1.45)
        neck = R * .62
        prof = [(.001, .03), (R * .92, .03), (R, .1), (R, H * .78), (R * .93, H * .84), (neck, H * .9), (neck, H * 1.0), (neck * 1.1, H * 1.02), (neck * 1.1, H * 1.045), (neck * .9, H * 1.045), (neck * .9, H * .9), (R * .9, H * .82), (R * .955, H * .76), (R * .955, .12), (R * .86, .07), (.001, .07)]
        lathe(prof, glass, 128, angle=50).location = loc
        milk = Mat(lin('#7fd0d0'), .25, Transmission_Weight=.42, IOR=1.34, Subsurface_Weight=.6, Subsurface_Scale=.35)
        sz = milk.n('SeparateXYZ', {'Vector': milk.vec()}).outputs['Z']
        z = milk.math('ADD', sz, milk.math('MULTIPLY', milk.noise(2.4, 8, .7, 1.5), .22))
        milk.set(Base_Color=milk.ramp(milk.math('DIVIDE', z, H * fill), [(.14, lin('#a7aa9c')), (.28, lin('#5fb4ba')), (.75, lin('#8fd6d4')), (1.1, lin('#c2ebe6'))]))
        lathe([(.001, .075), (R * .86, .075), (R * .952, .125), (R * .952, H * fill), (R * .93, H * fill + .004), (.001, H * fill)], milk, 128).location = loc
        cork = rough_rock(lin('#8a5f38'), lin('#c79a67'), .85, 14, .7)
        lathe([(.001, H * .98), (neck * .88, H * .98), (neck * 1.02, H * 1.14), (neck * .95, H * 1.155), (.001, H * 1.16)], cork, 64).location = loc
    flask((-.35, .15, 0), .62, 1.85, .66, 1)
    flask((.82, -.35, 0), .36, 1.0, .5, 2)
    grit = rough_rock(lin('#5a6668'), lin('#aab5b4'), .6, 7)
    for r, loc, s in [(.3, (-1.35, -.45, .17), 2), (.16, (-.95, -.85, .09), 5), (.09, (.3, -.9, .05), 8)]:
        place(stone(r, grit, s, (1.3, 1, .65), .2), loc, (0, 0, U(0, 6)))
    return dict(look=(0, 0, .9), cam=(0, -7.6, 3.4), key=(-4, 2.0, 5))


@builder('mustard-seed')
def mustard(p):
    seeds = []
    for c in ('#d9a514', '#b8860b', '#e8bd32', '#8a5a0a'):
        m = Mat(lin(c), .38); m.bump(m.noise(40, 3), .4, .008)
        o = ico(.042, 2, m); o.hide_render = True; seeds.append(o)
    def drop(x, y, z): inst(random.choice(seeds[:3] * 3 + seeds[3:]), (x, y, z), (U(0, 3), U(0, 3), U(0, 3)), (U(.85, 1.12),) * 3).hide_render = False
    wood = Mat(lin('#8a5a32'), .42)
    wood.set(Base_Color=wood.ramp(wood.noise(1, 7, .6, 2.0, wood.vec((1.4, 9, 9))), [(.38, lin('#4a2a14')), (.55, lin('#8a5630')), (.7, lin('#b37b49'))]))
    wood.bump(wood.noise(1, 6, vec=wood.vec((3, 40, 40))), .2, .02)
    # turned bowl
    bowl = lathe([(.001, .02), (.55, .02), (.82, .2), (.96, .52), (.98, .6), (.93, .625), (.88, .6), (.74, .3), (.48, .17), (.001, .16)], wood, 128, angle=60)
    bowl.location = (-.35, .25, 0)
    for i in range(7000):
        r = math.sqrt(random.random()) * .88; a = U(0, TAU)
        top = .5 + .3 * max(0, 1 - (r / .8) ** 2) + .03 * mn.noise(Vector((r * 5, a * 2, 0)))
        if r > .8: top = min(top, .56)
        depth = U(0, 1) ** 4 * .12
        drop(-.35 + r * math.cos(a), .25 + r * math.sin(a), top - depth)
    for i in range(1500):
        x = random.gauss(.85, .4); y = random.gauss(-.65, .25)
        drop(x, y, .04 + max(0, .1 - math.hypot(x - .85, y + .65) * .3) * U(0, 1))
    spoon = [(1.75, .35, .09), (1.45, .0, .09), (1.1, -.35, .1), (.95, -.55, .15)]
    tube(spoon, .055, wood, taper=lambda t: 1 - .3 * math.sin(t * math.pi))
    place(lathe([(.001, .03), (.18, .05), (.27, .15), (.29, .17), (.25, .165), (.15, .09), (.001, .075)], wood, 64), (.8, -.72, .02), (.0, .1, 0))
    for i in range(400):
        drop(.8 + random.gauss(0, .1), -.72 + random.gauss(0, .1), U(.1, .2))
    return dict(look=(0, 0, .35), cam=(0, -5.8, 4.4), key=(-4.5, 0, 4))


@builder('portland-stone')
def portland(p):
    m = Mat(lin('#d9d3c2'), .82); v = m.vec()
    m.set(Base_Color=m.ramp(m.noise(2.4, 9, .72, vec=v), [(.36, lin('#bdb5a0')), (.54, lin('#ddd7c7')), (.72, lin('#ece8dc'))]))
    pits = m.ramp(m.voronoi(22, vec=v), [(.0, (0, 0, 0)), (.3, (1, 1, 1))])
    m.bump(m.math('ADD', pits, m.math('MULTIPLY', m.noise(34, 8, vec=v), 1.4)), .7, .03)
    # an ovolo and fillet moulding cut along the front of a block
    prof = [(-.62, 0), (.62, 0), (.62, 1.0), (-.28, 1.0), (-.28, .9)] + [(-.28 - .26 * math.sin(a), .64 + .26 * math.cos(a)) for a in [i / 12 * math.pi / 2 for i in range(13)]] + [(-.62, .64), (-.62, .5), (-.55, .5), (-.55, .2), (-.62, .2)]
    rings = [[(x, y, z) for y, z in prof] for x in [-1.05 + 2.1 * i / 60 for i in range(61)]]
    o = loft(rings, m, smooth=True, angle=30); bevel(o, .012, 2); place(o, (-.1, .25, 0), (0, 0, .3))
    # fossil shells standing proud of the top bed
    shell = Mat(lin('#c3b79a'), .7); shell.bump(shell.noise(20, 5), .5, .02)
    def fossil(loc, R, turns, rz):
        pts = [(math.cos(a) * R * math.exp(.18 * (a - turns)), math.sin(a) * R * math.exp(.18 * (a - turns)), 0) for a in [turns * i / 90 for i in range(91)]]
        t = tube(pts, R * .2, shell, taper=lambda t: .15 + t); place(t, loc, (0, 0, rz))
        for k in range(12, 91, 4):
            c = Vector(pts[k]); n = c.normalized(); r = R * .2 * (.15 + k / 90)
            tube([c - n * r + Vector((0, 0, .0)), c + Vector((0, 0, r * 1.15)), c + n * r], r * .18, shell).parent = t
    fossil((-.35, .1, 1.0), .24, 13, .5); fossil((.42, .35, .99), .12, 13, 2.4)
    chips = rough_rock(lin('#cfc8b5'), lin('#eae5d8'), .85, 8)
    for r, loc, s in [(.19, (1.15, -.55, .1), 6), (.1, (.8, -.85, .06), 2), (.06, (1.4, -.9, .03), 9)]:
        place(stone(r, chips, s, (1.3, 1, .6), .35), loc, (0, 0, U(0, 6)))
    iron = Mat((.1, .09, .085), .42, Metallic=1.0)
    tube([(-1.55, -.75, .07), (-.55, -.95, .07)], .055, iron)
    place(cube((.3, .03, .14), iron), (-.42, -.978, .07), (0, 0, -.197))
    return dict(look=(0, 0, .45), key=(-5, -1.0, 3.6))


@builder('tamarillo-skin')
def tamarillo(p):
    skin = Mat(lin('#8a0f14'), .12, Coat_Weight=.5, Subsurface_Weight=.25, Subsurface_Scale=.08); v = skin.vec()
    skin.set(Base_Color=skin.ramp(skin.noise(1.6, 9, .68, .3, skin.vec((3, 3, .7))), [(.36, lin('#4f030c')), (.52, lin('#a5141a')), (.68, lin('#e04a1a'))]))
    skin.bump(skin.noise(60, 3, vec=v), .07, .01)
    stemm = Mat(lin('#5c7a22'), .55); stemm.bump(stemm.noise(30, 5), .5, .02)
    def profile(L, R):
        return [(max(.001, R * math.sin(math.pi * t) ** .72 * (1 - .22 * t ** 3)), -L + 2 * L * t) for t in [i / 40 for i in range(41)]]
    def whole(loc, rot, s=1):
        o = lathe(profile(.82, .52), skin, 96); place(o, loc, rot, (s,) * 3)
        top = Vector((0, 0, .8))
        t = tube([top, top + Vector((.02, 0, .22)), top + Vector((.2, 0, .45)), top + Vector((.45, -.05, .5))], .035, stemm, taper=lambda t: 1.2 - t * .5); t.parent = o
        for k in range(5):
            a = TAU * k / 5
            tube([top + Vector((0, 0, .02)), top + Vector((math.cos(a) * .12, math.sin(a) * .12, -.02)), top + Vector((math.cos(a) * .2, math.sin(a) * .2, -.1))], .045, stemm, taper=lambda t: 1 - t * .9).parent = o
    whole((-.55, .35, .52), (0, math.pi / 2, .35))
    whole((.55, .75, .45), (0, math.pi / 2, -.75), .86)
    # one cut in half, face up
    half = profile(.8, .52)
    n = 96
    rings = []
    for r, z in half:
        rings.append([(math.cos(a) * r, math.sin(a) * r, z) for a in [math.pi * j / n for j in range(n + 1)]])
    g = bpy.data.objects.new('half', None); scene().collection.objects.link(g)
    s = loft(rings, skin, closed=False, caps=False); s.parent = g
    flesh = Mat(lin('#f08a1c'), .16, Coat_Weight=.5, Subsurface_Weight=.4, Subsurface_Scale=.06)
    sep = flesh.n('SeparateXYZ', {'Vector': flesh.vec()})
    rr = flesh.math('ADD', flesh.math('POWER', flesh.math('DIVIDE', sep.outputs['X'], .46), 2), flesh.math('POWER', flesh.math('DIVIDE', sep.outputs['Z'], .72), 2))
    rr = flesh.math('ADD', rr, flesh.math('MULTIPLY', flesh.math('SUBTRACT', flesh.noise(7, 6), .5), .28))
    flesh.set(Base_Color=flesh.ramp(rr, [(.05, lin('#ffd36a')), (.22, lin('#ff9b2b')), (.34, lin('#a51430')), (.6, lin('#c4301e')), (.68, lin('#f6a23c')), (.92, lin('#ffc766')), (.99, lin('#8a0f14'))]))
    flesh.bump(flesh.noise(18, 4), .35, .03)
    face = [(x, -.0, z) for x, z in [(r, z) for r, z in half]] + [(-r, .0, z) for r, z in half[::-1]]
    obj('face', [(x, 0, z) for x, _, z in face], [tuple(range(len(face)))], flesh, False).parent = g
    seed = Mat(lin('#1d0a0c'), .14, Coat_Weight=.6); halo = Mat(lin('#f7c873'), .25)
    for side in (-1, 1):
        for k in range(14):
            t = k / 13; z = -.42 + t * .84; x = side * (.07 + .17 * math.sin(math.pi * (t * .86 + .07))) + U(-.015, .015)
            o = ico(.047, 3, seed); o.parent = g; place(o, (x, -.012, z), (0, side * (t - .5) * 1.3, 0), (.82, .35, 1.1))
            o2 = ico(.064, 3, halo); o2.parent = g; place(o2, (x, .004, z), (0, side * (t - .5) * 1.3, 0), (.82, .2, 1.1))
    g.location = (.3, -.78, .4)
    g.rotation_euler = (Matrix.Rotation(.25, 3, 'Z') @ Matrix.Rotation(math.radians(-56), 3, 'X') @ Matrix.Rotation(math.radians(80), 3, 'Y')).to_euler()
    return dict(look=(0, 0, .4), cam=(0, -5.6, 4.6), key=(-4, -1, 5))


@builder('kingfisher-feather')
def kingfisher(p):
    def mats(stops):
        m = Mat((.1, .4, .6), .28, Metallic=.55, Coat_Weight=.3)
        sx = m.n('SeparateXYZ', {'Vector': m.vec()}).outputs['X']
        f = m.math('ADD', m.math('DIVIDE', m.math('ADD', sx, 1.4), 2.8), m.math('MULTIPLY', m.math('SUBTRACT', m.noise(5, 5), .5), .25))
        m.set(Base_Color=m.ramp(f, stops)); return m
    blue = mats([(.1, lin('#0b1b2e')), (.3, lin('#043c7c')), (.55, lin('#008fbf')), (.75, lin('#3ce0d2')), (.95, lin('#0b5f86'))])
    orange = mats([(.1, lin('#e9d9c0')), (.3, lin('#c25300')), (.6, lin('#ff9f1c')), (.85, lin('#a23b00')), (1, lin('#2a1206'))])
    quillm = Mat(lin('#e8dcc0'), .25, Coat_Weight=.4)
    def feather(mat, origin, rz, L, W_, lift, seed):
        rnd = random.Random(seed)
        def spine(t): return Vector((-L / 2 + L * t, .14 * L * math.sin(t * 2.2) - .1 * L, lift + .1 * math.sin(t * math.pi)))
        verts, faces = [], []
        N = 190
        for side in (-1, 1):
            gap = 0
            for i in range(N):
                t = .09 + .9 * i / N
                if rnd.random() < .045: gap = rnd.uniform(.03, .09) * side
                gap *= .92
                w = W_ * (math.sin(math.pi * min(1, (t - .06) / .96) ** .8) ** .55) * (1 if side > 0 else .68)
                base = spine(t)
                k = len(verts)
                for s in range(9):
                    u = s / 8
                    q = base + Vector((u * w * .75 + gap * u ** 2 * L, side * u * w * (1 - .16 * u), .09 * math.sin(u * math.pi * .9) * w / W_ - .06 * u * u))
                    q.z += rnd.uniform(-.003, .003) + .0015 * side
                    hw = L * .9 / N * (1 - u * .5) * 1.2
                    verts += [q + Vector((-hw / 2, 0, 0)), q + Vector((hw / 2, 0, .004))]
                for s in range(8):
                    a = k + s * 2; faces.append((a, a + 1, a + 3, a + 2))
        o = obj('vane', verts, faces, mat, False); place(o, origin, (0, 0, rz))
        q = tube([spine(i / 20) + Vector((0, 0, .012)) for i in range(0, 21)], .024, quillm, taper=lambda t: max(.06, 1 - t)); place(q, origin, (0, 0, rz))
        q = tube([spine(0) + Vector((-.3, -.05, 0)), spine(0) + Vector((0, 0, .012))], .024, quillm); place(q, origin, (0, 0, rz))
    feather(blue, (-.1, .2, 0), .34, 2.8, .46, .12, 1)
    feather(orange, (.35, -.5, 0), .06, 1.9, .3, .07, 2)
    feather(blue, (-.6, -.75, 0), -.12, 1.1, .17, .05, 3)
    return dict(look=(0, -.1, .1), cam=(0, -5.2, 5.0), key=(-3, 2.5, 4))


@builder('galvanised-steel')
def galvanised(p):
    m = Mat((.55, .58, .6), .3, Metallic=1.0); v = m.vec()
    cells = m.voronoi(9, out='Color', vec=v)
    tone = m.n('SeparateColor', {'Color': cells}).outputs
    m.set(Base_Color=m.ramp(m.math('ADD', m.math('MULTIPLY', tone['Red'], .8), m.math('MULTIPLY', m.noise(30, 4, vec=v), .25)), [(.1, lin('#99a1a7')), (.55, lin('#b2babf')), (.95, lin('#d0d6d9'))]),
          Roughness=m.math('ADD', .24, m.math('MULTIPLY', tone['Green'], .2)))
    m.bump(m.noise(3, 3, vec=v), .15, .05)
    prof = [(.001, .09), (.62, .09), (.64, .0), (.69, .0), (.69, .1), (.705, .13)]
    def wall(z): return .7 + (z - .1) * .2
    for z in [.2 + i * .06 for i in range(20)]:
        rib = .022 if abs(z - .44) < .04 or abs(z - 1.04) < .04 else 0
        prof.append((wall(z) + rib, z))
    top = 1.42
    prof += [(wall(top), top)] + [(wall(top) + .035 * math.sin(a), top + .035 - .035 * math.cos(a)) for a in [i / 10 * math.pi * 1.6 for i in range(11)]]
    prof += [(wall(top) - .035, top - .03), (wall(.3) - .035, .3), (.62, .13), (.001, .13)]
    g = bpy.data.objects.new('pail', None); scene().collection.objects.link(g)
    lathe(prof, m, 160, angle=50).parent = g
    R = wall(top)
    wire = Mat((.45, .47, .5), .22, Metallic=1.0)
    for s in (-1, 1):
        ear = lathe([(.001, -.015), (.08, -.015), (.085, 0), (.08, .015), (.001, .02)], m, 48); ear.parent = g; place(ear, (s * (R - .03), 0, top - .13), (0, s * math.pi / 2, 0))
    pts = [(math.cos(a) * (R + .05), -math.sin(a) * 1.0, top - .13 - math.sin(a) * .42) for a in [math.pi * i / 20 for i in range(21)]]
    tube([(R - .02, 0, top - .13)] + pts + [(-R + .02, 0, top - .13)], .026, wire).parent = g
    wood = rough_rock(lin('#6a4526'), lin('#a87a4a'), .5, 6, .2)
    mid = Vector(pts[10]); h = tube([mid + Vector((-.22, 0, 0)), mid + Vector((.22, 0, 0))], .06, wood); h.parent = g
    g.location = (-.2, .25, 0); g.rotation_euler.z = .25
    for i, (x, y) in enumerate([(.95, -.6), (1.2, -.35), (1.05, -.95), (.62, -.85)]):
        n = lathe([(.001, 0), (.014, .04), (.022, .42), (.06, .43), (.055, .455), (.001, .46)], m, 24); place(n, (x, y, .03), (math.pi / 2, 0, U(0, 6)))
    return dict(look=(0, 0, .72), cam=(0, -7.4, 4.2), key=(-4, -2, 5))


@builder('sichuan-peppercorn')
def pepper(p):
    husks = []
    for k, c in enumerate(('#a5121a', '#7a0d14', '#c2301c', '#8c2a18')):
        m = Mat(lin(c), .42); m.bump(m.math('ADD', m.voronoi(30), m.noise(30, 3)), 1.0, .025)
        inner = Mat(lin('#f0cfa8'), .6)
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=4, radius=.13)
        axis = Vector((0, -.2 * k, 1)).normalized()
        gone = [v for v in bm.verts if v.co.normalized().dot(axis) > .62]
        bmesh.ops.delete(bm, geom=gone, context='VERTS')
        for v in bm.verts:
            v.co *= 1 + .2 * max(0, .5 - mn.noise(v.co * 22 + Vector((k, 0, 0)))) * .7 - .06
        o = from_bm(bm, m, True, 60); o.data.materials.append(inner.m)
        s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .014; s.offset = -1; s.material_offset = 1
        o.hide_render = True; husks.append(o)
    seed = Mat((.006, .005, .006), .07, Coat_Weight=.6); sd = ico(.075, 4, seed); sd.hide_render = True
    twig = rough_rock(lin('#4a2a14'), lin('#8a5a30'), .7, 16)
    def one(x, y, z):
        o = inst(random.choice(husks), (x, y, z), (U(-1.0, .9), U(-.9, .9), U(0, TAU)), (U(.85, 1.15),) * 3); o.hide_render = False
        if random.random() < .5:
            tube([(x, y, z - .1), (x + U(-.1, .1), y + U(-.1, .1), z - .18), (x + U(-.2, .2), y + U(-.2, .2), max(.01, z - .2))], .011, twig)
    for i in range(330):
        r = abs(random.gauss(0, .5)); a = U(0, TAU)
        h = max(0, .62 * (1 - (r / 1.05) ** 1.4))
        one(-.1 + r * math.cos(a) * 1.15, .15 + r * math.sin(a) * .8, .11 + h * U(.55, 1))
    for x, y in [(1.2, -.75), (1.45, -.4), (-1.35, -.7), (.55, -1.05), (-.75, -1.0), (1.55, .3)]:
        one(x, y, .11)
    for i in range(45):
        inst(sd, (random.gauss(.2, .8), random.gauss(-.6, .35), .065), scale=(U(.7, 1),) * 3).hide_render = False
    return dict(look=(0, -.05, .25), cam=(0, -5.4, 3.9), key=(-4, 0, 4.5))


@builder('whitby-jet')
def jet(p):
    j = Mat((.004, .0035, .003), .02, IOR=1.66, Coat_Weight=.5, Coat_Roughness=.01)
    def gem(r, rz, loc, sx, sy, mat):
        N = 8
        def ring(rad, z, off): return [(math.cos(TAU * (i + off) / N) * rad * sx, math.sin(TAU * (i + off) / N) * rad * sy, z) for i in range(N)]
        rows = [ring(r * .93, 0, .5), ring(r, r * .12, .5), ring(r * .82, r * .36, 0), ring(r * .52, r * .5, .5)]
        verts = [v for row in rows for v in row]; faces = [tuple(range(N))[::-1]]
        for k in range(3):
            a, b = k * N, (k + 1) * N
            for i in range(N):
                i2 = (i + 1) % N
                if k == 0: faces.append((a + i, a + i2, b + i2, b + i))
                elif k == 1: faces += [(a + i, a + i2, b + i2), (a + i, b + i2, b + i)]
                else: faces += [(a + i, b + i, a + i2) if False else (a + i, a + i2, b + i), (a + i2, b + i2, b + i)]
        faces.append(tuple(range(3 * N, 4 * N)))
        o = obj('gem', verts, faces, mat, False); bevel(o, r * .012, 2); place(o, loc, (0, 0, rz)); return o
    g = gold(.2)
    def bezel(r, loc, sx, sy, rz):
        lathe([(r * .9, 0), (r * 1.1, 0), (r * 1.12, r * .14), (r * 1.04, r * .2), (r * .98, r * .13), (r * .9, r * .1)], g, 128).matrix_world = Matrix.Translation(loc) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Diagonal((sx, sy, 1, 1))
        for i in range(44):
            a = TAU * i / 44; q = Matrix.Rotation(rz, 3, 'Z') @ Vector((math.cos(a) * r * 1.12 * sx, math.sin(a) * r * 1.12 * sy, r * .12))
            place(ico(r * .055, 3, g), Vector(loc) + q)
    bezel(.72, (-.3, .2, .02), 1.25, .98, .25); gem(.72, .25, (-.3, .2, .1), 1.25, .98, j)
    gem(.34, -.5, (1.0, -.3, .02), 1.2, 1, j); gem(.2, .9, (.5, -.9, .015), 1.15, .9, j)
    for i in range(24):  # a short string of turned beads
        t = i / 23; x = -1.75 + 2.4 * t * .72; y = -.75 - .38 * math.sin(t * 2.6)
        place(ico(.1, 4, j), (x, y, .1))
        if i % 6 == 5: place(ico(.04, 3, g), (x + .09, y - .015, .1))
    return dict(look=(0, -.1, .25), cam=(0, -5.6, 4.4), key=(-3, 0, 5.5))


@builder('gentian-petal')
def gentian(p):
    def petalmat(throat):
        m = Mat(lin('#2438a8'), .45, Sheen_Weight=.3, Subsurface_Weight=.3, Subsurface_Scale=.04)
        sep = m.n('SeparateXYZ', {'Vector': m.vec(source='UV')})
        t = sep.outputs['Y']; u = sep.outputs['X']
        col = m.ramp(t, [(.04, lin('#c8d08a')), (.2, lin('#4a5aa8')), (.5, lin('#1c2c9a')), (.85, lin('#2440c4')), (1.0, lin('#4a68e0'))])
        lobe = m.math('ABSOLUTE', m.math('SINE', m.math('MULTIPLY', u, math.pi * 5)))
        stripes = m.math('LESS_THAN', lobe, .16)
        col = m.mix(m.math('MULTIPLY', stripes, .75), col, lin('#0b0f48'))
        speck = m.math('MULTIPLY', m.math('LESS_THAN', m.voronoi(42, vec=m.vec((2.2, 1, 1), 'UV')), .2), m.math('LESS_THAN', t, .62))
        col = m.mix(m.math('MULTIPLY', speck, .7), col, lin('#dfe8b0'))
        m.set(Base_Color=col); m.bump(m.math('ADD', m.math('MULTIPLY', lobe, 2.5), m.noise(30, 4)), .4, .015); return m
    leafm = Mat(lin('#2f5a24'), .4); leafm.bump(leafm.noise(12, 6), .4, .02)
    def flower(loc, rot, s, seed):
        nu, nv = 150, 40; verts, faces, uvs = [], [], []
        for j in range(nv + 1):
            t = j / nv
            for i in range(nu + 1):
                u = i / nu; a = TAU * u
                lobe = abs(math.sin(u * math.pi * 5))
                r = .09 + .22 * min(1, t * 2.2) ** .8 + .09 * t ** 2
                z = t * 1.0
                if t > .68:
                    k = (t - .68) / .32
                    r += k ** 1.6 * .34 * lobe; z = .68 + (t - .68) * (.35 + lobe ** 1.5 * .95) - k ** 3 * .1 * lobe
                r *= 1 + .05 * math.cos(a * 10) * t
                verts.append((math.cos(a) * r, math.sin(a) * r, z)); uvs.append((u, t))
        for j in range(nv):
            for i in range(nu):
                a = j * (nu + 1) + i; faces.append((a, a + 1, a + nu + 2, a + nu + 1))
        o = obj('flower', verts, faces, petalmat(0), True, 80); layer = o.data.uv_layers.new()
        for l in o.data.loops: layer.data[l.index].uv = uvs[l.vertex_index]
        o.modifiers.new('s', 'SOLIDIFY').thickness = .014
        g = bpy.data.objects.new('g', None); scene().collection.objects.link(g); o.parent = g; g.location = loc; g.rotation_euler = rot; g.scale = (s,) * 3
        for k in range(5):
            a = TAU * k / 5
            tube([(math.cos(a) * .1, math.sin(a) * .1, -.02), (math.cos(a) * .2, math.sin(a) * .2, .25), (math.cos(a) * .3, math.sin(a) * .3, .52)], .045, leafm, taper=lambda t: 1 - t * .95).parent = g
        pol = Mat(lin('#ffd84d'), .5)
        for k in range(5):
            a = TAU * k / 5 + .6
            tube([(0, 0, .1), (math.cos(a) * .06, math.sin(a) * .06, .6), (math.cos(a) * .12, math.sin(a) * .12, .78)], .012, Mat(lin('#e8ecc0'), .5)).parent = g
            b = ico(.035, 3, pol); b.parent = g; place(b, (math.cos(a) * .125, math.sin(a) * .125, .81), scale=(1, 1, 1.8))
        stem = tube([(0, 0, .0), (0, 0, -.3), (.06, 0, -.75)], .055, leafm); stem.parent = g
    flower((-.35, .1, .55), (math.radians(52), .1, -.35), 1.18, 1)
    flower((.85, .35, .42), (math.radians(48), .5, .65), .86, 2)
    def leafmesh(base, ang, L):
        rings = []
        for i in range(25):
            t = i / 24; w = math.sin(math.pi * t) ** .8 * L * .2 + .004
            rings.append([(t * L, (j / 6 - 1) * w, abs(j / 6 - 1) * w * .5 + .1 * math.sin(t * 2.6)) for j in range(13)])
        o = loft(rings, leafm, closed=False, caps=False); o.modifiers.new('s', 'SOLIDIFY').thickness = .018; place(o, base, (0, 0, ang))
    for a, L in [(3.5, 1.15), (4.3, .9), (-.45, 1.05), (.3, .9), (2.6, .9), (-1.5, .7)]:
        leafmesh((.05, -.05, .03), a, L)
    return dict(look=(0, 0, .65), cam=(0, -6.6, 3.6), key=(-4, -3, 5))


@builder('celadon-glaze')
def celadon(p):
    m = Mat(lin('#8fbf9b'), .05, Coat_Weight=1.0, Coat_Roughness=.02); v = m.vec()
    crack = m.math('LESS_THAN', m.voronoi(6.5, 'DISTANCE_TO_EDGE', vec=m.vec((1, 1, 1))), .011)
    fine = m.math('LESS_THAN', m.voronoi(17, 'DISTANCE_TO_EDGE', vec=v), .014)
    glaze = m.ramp(m.noise(1.6, 8, .65, .5, v), [(.36, lin('#6fa384')), (.55, lin('#9cc7a6')), (.72, lin('#c2dcc0'))])
    glaze = m.mix(m.math('MULTIPLY', crack, .65), glaze, lin('#41503c'))
    glaze = m.mix(m.math('MULTIPLY', fine, .3), glaze, lin('#7a6a48'))
    m.set(Base_Color=glaze); m.bump(m.noise(5, 3, vec=v), .1, .05)
    clay = rough_rock(lin('#8a5a38'), lin('#b98a62'), .9, 9)
    def bowl(loc, s):
        outer = [(.001, .12), (.42, .12), (.46, .0), (.55, .0), (.56, .12), (.82, .24), (1.02, .48), (1.12, .8), (1.14, .9)]
        inner = [(1.115, .925), (1.085, .9), (1.05, .76), (.94, .5), (.72, .32), (.4, .23), (.001, .21)]
        o = lathe(outer + inner, m, 160, angle=60); place(o, loc, scale=(s,) * 3)
        foot = lathe([(.459, .015), (.47, -.001), (.545, -.001), (.556, .03), (.548, .04), (.46, .02)], clay, 128); place(foot, loc, scale=(s * 1.004,) * 3)
        lathe([(1.142, .895), (1.138, .928), (1.113, .933), (1.108, .92)], Mat(lin('#6b4a2e'), .25), 160).matrix_world = Matrix.Translation(loc) @ Matrix.Diagonal((s, s, s, 1))
    bowl((-.35, .15, 0), 1.0)
    bowl((1.05, -.55, 0), .42)
    leaf = rough_rock(lin('#1f2e14'), lin('#4f6328'), .65, 20)
    lm = ico(.09, 3, leaf); lm.hide_render = True
    for i in range(90):
        x, y = random.gauss(-1.0, .28), random.gauss(-.85, .13)
        inst(lm, (x, y, .014 + U(0, .02)), (U(-.2, .2), U(-.2, .2), U(0, 6)), (U(.8, 1.8), U(.18, .3), U(.12, .2))).hide_render = False
    return dict(look=(0, 0, .42), cam=(0, -6.6, 4.4), key=(-4, -1, 4.5))


@builder('orpiment-crystal')
def orpiment(p):
    m = Mat(lin('#f7b500'), .09, Metallic=.25, IOR=2.4, Coat_Weight=.6, Transmission_Weight=.25)
    v = m.vec()
    m.set(Base_Color=m.ramp(m.noise(2.6, 9, .7, .6, v), [(.36, lin('#d96a00')), (.5, lin('#ffb400')), (.68, lin('#ffe14d'))]))
    m.bump(m.math('SINE', m.math('MULTIPLY', m.noise(1.3, 3, vec=m.vec((1, 1, 6))), 90)), .25, .02)
    rock = rough_rock(lin('#2c2824'), lin('#6e655a'), .85, 4, .9)
    base = stone(1.05, rock, 5, (1.35, 1.0, .42), .5, 24); place(base, (-.05, .15, .28))
    rnd = random.Random(9)
    for i in range(58):
        a = rnd.uniform(0, TAU); r = abs(rnd.gauss(0, .42))
        pos = Vector((-.1 + math.cos(a) * r * 1.3, .1 + math.sin(a) * r, .5 - r * .12))
        L = rnd.uniform(.28, 1.05) * max(.35, 1 - r * .7); w = rnd.uniform(.07, .17)
        d = Vector((math.cos(a) * r * .9 + rnd.uniform(-.25, .25), math.sin(a) * r * .9 + rnd.uniform(-.25, .25), 1)).normalized()
        pts = [(-w, -w * .45), (w * .4, -w * .55), (w, 0), (w * .5, w * .5), (-w * .7, w * .42)]
        o = loft([[(x, y, 0) for x, y in pts], [(x, y, L * .84) for x, y in pts], [(x * .25 + w * .3, y * .9, L) for x, y in pts]], m, smooth=False)
        bevel(o, .006, 2)
        o.location = pos; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('Z', 'Y') @ Matrix.Rotation(rnd.uniform(0, 3), 4, 'Z').to_quaternion()
    for r, loc, s in [(.11, (1.45, -.7, .08), 3), (.07, (1.1, -1.0, .05), 8), (.05, (-1.5, -.7, .04), 2)]:
        place(stone(r, m, s, (1.5, 1, .6), .1, 9), loc, (0, 0, U(0, 6)))
    return dict(look=(0, 0, .65), cam=(0, -6.8, 3.8), key=(-4, -1.5, 5))


@builder('lichen-on-slate')
def lichen(p):
    slate = Mat(lin('#3a4446'), .46); v = slate.vec()
    slate.set(Base_Color=slate.ramp(slate.noise(1.8, 10, .7, .8, v), [(.36, lin('#20282c')), (.54, lin('#3d484b')), (.72, lin('#66706c'))]))
    strata = slate.noise(1.0, 9, .7, .4, slate.vec((1.5, 4, 14)))
    slate.bump(slate.math('ADD', strata, slate.math('MULTIPLY', slate.noise(14, 6, vec=v), .5)), .7, .05)
    def shard(pts, h, loc, rz, seed):
        dense = []
        for i, a in enumerate(pts):
            b = pts[(i + 1) % len(pts)]
            for k in range(14):
                t = k / 14
                dense.append((a[0] + (b[0] - a[0]) * t + .05 * mn.noise(Vector((i + t * 4, seed, 0))), a[1] + (b[1] - a[1]) * t + .05 * mn.noise(Vector((i + t * 4, seed, 3)))))
        rings = [[(x * (1 - .03 * (k % 2)), y * (1 - .03 * (k % 2)), h * k / 4) for x, y in dense] for k in range(5)]
        o = loft(rings, slate, smooth=False); bevel(o, .006, 1); place(o, loc, (0, 0, rz)); return o
    shard([(-1.45, -.65), (.7, -.9), (1.5, -.2), (.95, .85), (-.8, .95), (-1.35, .2)], .16, (0, .1, 0), .06, 1)
    shard([(-1.15, -.5), (.55, -.7), (1.0, .1), (.55, .65), (-.75, .7)], .14, (-.1, .18, .16), -.12, 2)
    def rosette(cx, cy, z, R, col, col2, seed):
        m = Mat(col, .9); m.set(Base_Color=m.ramp(m.noise(9, 6, .7), [(.4, col), (.62, col2)])); m.bump(m.voronoi(28), .9, .025)
        rnd = random.Random(seed); o = ico(.019, 2, m); o.hide_render = True
        for i in range(int(R * R * 9000)):
            a = rnd.uniform(0, TAU); lim = R * (1 + .25 * mn.noise(Vector((math.cos(a) * 3, math.sin(a) * 3, seed))) + .08 * math.sin(a * 13 + seed))
            r = math.sqrt(rnd.random()) * lim; edge = r / lim
            s = rnd.uniform(.5, 1.3) * (1.05 if edge > .7 else .75)
            inst(o, (cx + math.cos(a) * r, cy + math.sin(a) * r, z + (.012 if edge > .8 else 0) + rnd.uniform(0, .008)), (0, 0, a), (s * 1.2, s * .9, s * .34)).hide_render = False
        cup = Mat(lin('#d8771f'), .6)
        for i in range(int(R * 70)):
            a = rnd.uniform(0, TAU); r = rnd.uniform(0, R * .5); s = rnd.uniform(.018, .04)
            q = lathe([(.001, .006), (s * .7, .008), (s, .03), (s * .85, .038), (s * .62, .022), (.001, .02)], cup, 24); q.location = (cx + math.cos(a) * r, cy + math.sin(a) * r, z + .012)
    top = .302
    rosette(-.42, .2, top, .48, lin('#c5d65a'), lin('#e4ee9c'), 1)
    rosette(.3, -.15, top, .27, lin('#9fb8a4'), lin('#d3dfcf'), 5)
    rosette(.28, .46, top, .17, lin('#e58a4a'), lin('#ffb38a'), 8)
    rosette(1.05, -.25, .162, .2, lin('#c5d65a'), lin('#e4ee9c'), 3)
    return dict(look=(-.05, .05, .25), cam=(0, -4.6, 4.0), key=(-4.5, 1, 3.0))


@builder('sea-lavender')
def lavender(p):
    stemm = Mat(lin('#6f7a4a'), .8); calyx = Mat(lin('#cfc3e0'), .75, Sheen_Weight=.4)
    blooms = []
    for c in ('#6f4fa8', '#8c6cc4', '#a98fd4'):
        m = Mat(lin(c), .65, Sheen_Weight=.5, Subsurface_Weight=.2, Subsurface_Scale=.02)
        verts, faces = [(0, 0, 0)], []
        for k in range(5):
            a = TAU * k / 5; base = len(verts)
            verts += [(math.cos(a - .5) * .03, math.sin(a - .5) * .03, .022), (math.cos(a) * .048, math.sin(a) * .048, .032), (math.cos(a + .5) * .03, math.sin(a + .5) * .03, .022)]
            faces.append((0, base, base + 1, base + 2))
        o = obj('bloom', verts, faces, m, True, 80); o.hide_render = True; blooms.append(o)
    cup = lathe([(.001, -.03), (.012, -.02), (.022, .012), (.001, .006)], calyx, 12); cup.hide_render = True
    def sprig(base, direction, L, seed):
        rnd = random.Random(seed); base = Vector(base); d = Vector(direction).normalized()
        pts = [base + d * L * t + Vector((0, 0, .1 * math.sin(t * 3))) + Vector((rnd.uniform(-.04, .04), rnd.uniform(-.04, .04), 0)) * t for t in [i / 8 for i in range(9)]]
        tube(pts, .018, stemm, taper=lambda t: 1 - t * .5)
        side = d.cross(Vector((0, 0, 1))).normalized()
        for i in range(3, 9):
            for s in (-1, 1):
                if rnd.random() < .12: continue
                a = pts[i]; bd = (d * .7 + side * s * rnd.uniform(.5, 1.0) + Vector((0, 0, rnd.uniform(-.1, .5)))).normalized()
                bl = L * rnd.uniform(.12, .27) * (1 - (i - 3) / 12)
                q = [a, a + bd * bl * .6, a + (bd + Vector((0, 0, .45)) + d * .3).normalized() * bl]
                tube(q, .008, stemm)
                for k in range(38):
                    t = rnd.uniform(.35, 1.05)
                    pos = q[0].lerp(q[1], t * 2) if t < .5 else q[1].lerp(q[2], (t - .5) * 2)
                    pos = pos + Vector((rnd.gauss(0, .032), rnd.gauss(0, .032), rnd.gauss(.02, .022)))
                    rot = (rnd.uniform(-.8, .8), rnd.uniform(-.8, .8), rnd.uniform(0, 6)); sc = (rnd.uniform(.7, 1.15),) * 3
                    inst(rnd.choice(blooms), pos, rot, sc).hide_render = False
                    inst(cup, pos, rot, sc).hide_render = False
    for k in range(7):
        sprig((-1.45, -.4 + k * .035, .06 + (k % 3) * .05), (1, (k - 3) * .17 + .12, .045 + (k % 3) * .03), 2.4 + (k % 2) * .35, k + 2)
    paper = Mat(lin('#d8ccb0'), .9); paper.bump(paper.noise(30, 6), .5, .02)
    rings = [[(x, -.34 + math.cos(a) * r, .14 + math.sin(a) * r * .75) for a in [TAU * j / 40 for j in range(40)]] for x, r in [(-1.25, .13), (-.95, .17), (-.62, .25)]]
    loft(rings, paper, caps=False)
    tw = Mat(lin('#00665a'), .7)
    for j in range(3):
        x = -.95 + j * .05
        tube([(x, -.34 + math.cos(a) * (.175 + .02 * j), .14 + math.sin(a) * (.135 + .015 * j)) for a in [TAU * i / 20 for i in range(21)]], .012, tw)
    return dict(look=(0, .05, .25), cam=(0, -5.6, 4.6), key=(-4, -2, 5))
