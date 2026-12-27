import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../../../..'))
random.seed(7)
P = PORTRAIT

def shutters(z=18, sunvec=(-.55, .6, .58), at=(0, 0), ang=-.55, gap=2.6, wide=.34):
    """Window bars out of shot, so their soft shadow falls across the scene."""
    d = Vector(sunvec).normalized(); k = z / d.z
    m = M('000000', 1).m
    for off in (-gap, gap * 1.4):
        c = Vector((at[0], at[1], 0)) + d * k + Vector((math.cos(ang), math.sin(ang), 0)) * off
        o = box(c, (wide, 40, .1), m, 0, ang)
        o.visible_camera = False

def week():
    setup('dfe4ea', .42, exposure=.3)
    W = 8.2 if P else 16.0
    cam((0, 0, 0), 0, W)
    H = W * RES[1] / RES[0]
    oaks = [wood(a, b, 'x', .55 + .07 * i, .48, .22) for i, (a, b) in enumerate((('5a3d29', '3f2a1c'), ('63442e', '49311f'), ('523724', '38251a'), ('5e402b', '452e1e')))]
    n = 16 if P else 12
    ph = (H + 1) / n
    for i in range(n):
        y = -H / 2 - .5 + ph * (i + .5); x = -W / 2 - 1; 
        while x < W / 2 + 1:
            w = random.uniform(5, 11)
            box((x + w / 2, y, -.25), (w - .025, ph - .025, .5), random.choice(oaks), .018)
            x += w
    box((0, 0, -.6), (W + 4, H + 4, .1), M('140c07', .9).m, 0)
    x0, x1 = (-2.55, 3.55) if P else (-.3, 6.7)
    top, step = (1.25, .72) if P else (2.55, .82)
    hours = [None, (8, 17), (8, 17), (8, 17), (8, 19), (9, 16), (10, 14)]
    X = lambda h: x0 + (h - 7) / 14 * (x1 - x0)
    groove = wood('21150d', '170e09', 'x', 2, .7)
    br = brass(.24, 'dcb566')
    area((-7, 3, 5), 420, 6, 'fff1dc')
    area((8, -2, 4), 160, 3, 'dfe8ff')
    for i, h in enumerate(hours):
        y = top - i * step
        box(((x0 + x1) / 2, y, .004), (x1 - x0 + .16, .25, .012), groove, .005)
        if h:
            a, b = X(h[0]), X(h[1])
            box(((a + b) / 2, y, .055), (b - a, .19, .09), br, .035)
            for sx in (a + .11, b - .11):
                lathe([(0, 0), (.042, 0), (.036, .016), (0, .022)], brass(.45, 'a88547'), 24, (sx, y, .1))
        anchor(f'day{i}', (x0 - .26, y, .02))
    for h in (8, 11, 14, 17, 20):
        anchor(f'h{h}', (X(h), top + .66, 0))
    nx = X(14 + 20 / 60); ya, yb = top + .3, top - 6 * step - .34
    red = M('d8392c', .75).m
    for dx, mm in ((-.009, red), (.009, M('b82a1e', .8).m)):
        tube([(nx + dx, ya, .26), (nx - dx, (ya + yb) / 2, .2), (nx + dx, yb, .26)], .014, mm)
    for y in (ya, yb):
        lathe([(0, 0), (.13, 0), (.12, .03), (.045, .05), (.04, .24), (.085, .28), (.075, .32), (0, .335)], br, 40, (nx, y, 0))
    anchor('now', (nx, top + .66, 0))
    sun((-.55, .6, .5), 3.1, 'ffe7c4', 2.0)
    shutters(at=(-1, 0), wide=1.3, gap=3.4)

def rock(c, size, mat):
    o = box(c, size, mat, min(size[0], size[2]) * .09)
    return o

def tide():
    setup('c4d6e6', 1.1, exposure=.3)
    W = 8.6 if P else 16.0
    H = W * RES[1] / RES[0]
    zc = .5 if P else .35
    cam((0, 0, zc), 0, W, elev=5, lens=90)
    cols = [('8f8c84', '6c6a63'), ('9b968b', '77726a'), ('85847f', '605f5b'), ('a19a8c', '7d766a')]
    dry = [stone(a, b, 1.0) for a, b in cols]
    wet = [stone('4c5347', '2f372d', 1.4, .28), stone('575a4e', '3a3f33', 1.4, .3)]
    water_z = zc - H * (.23 if P else .27)
    z = water_z - 2.4; k = 0
    while z < zc + H / 2 + 1:
        h = random.uniform(.75, 1.3); x = -W / 2 - 1.5 + (k % 2) * .7
        while x < W / 2 + 1.5:
            w = random.uniform(1.1, 3.1)
            mm = random.choice(wet if z + h / 2 < water_z + 1.0 else dry)
            rock((x + w / 2, .35 + random.uniform(-.09, .07), z + h / 2), (w - random.uniform(.05, .12), .7, h - random.uniform(.05, .11)), mm).rotation_euler.y = random.uniform(-.012, .012)
            x += w
        z += h; k += 1
    box((0, .5, zc), (W + 4, .5, H + 6), M('5d584f', .95).m, 0)
    # water
    wm = M('14343a', .06, 0, IOR=1.33)
    wm.bump(wm.noise(1.6, 2, .5, (1, 2.2, 1)), .5, .12).bump(wm.noise(7, 2, .5, (1, 1.8, 1)), .22, .04)
    grid(1, 1, lambda u, v: (-40 + 80 * u, -40 + 40.4 * v, water_z), wm.m, False)
    # tide staff
    sx = 3.15 if P else 5.9
    zb, zt = water_z - .5, zc + H * (.20 if P else .36)
    enamel = M('ece9e0', .28).m
    box((sx, -.08, (zb + zt) / 2), (.86, .13, zt - zb), enamel, .03)
    black = M('121416', .3).m
    level = 1.6
    unit = (zt - .3 - water_z) / (5 - level)
    for m_ in range(0, 6):
        zz = water_z + (m_ - level) * unit
        for j in range(5):
            zz2 = zz + j * unit / 5
            if zz2 > zt - .12 or zz2 < zb + .08: continue
            wdt = .36 if j == 0 else .2
            box((sx - .39 + wdt / 2, -.155, zz2), (wdt, .02, unit / 10 if j else .055), black, .003)
        anchor(f'm{m_}', (sx + .14, -.16, zz))
    for zz in (zb + .7, zt - .14):
        for dx in (-.28, .28):
            o = lathe([(0, 0), (.055, 0), (.045, .03), (0, .04)], steel(.4), 24, (sx + dx, -.14, zz)); o.rotation_euler.x = math.pi / 2
    # notice board for the table
    if P: bx, bz, bw, bh = -.9, zc + .75, 6.1, 8.4
    else: bx, bz, bw, bh = -3.2, zc + .55, 7.6, 5.3
    box((bx, -.1, bz), (bw + .16, .12, bh + .16), paint('1d3a4a', .3), .04)
    box((bx, -.18, bz), (bw, .06, bh), paint('e9e4d6', .32, .06), .02)
    anchor('tl', (bx - bw / 2, -.22, bz + bh / 2)); anchor('br', (bx + bw / 2, -.22, bz - bh / 2))
    br = brass(.3)
    for dx in (-1, 1):
        for dz in (-1, 1):
            o = lathe([(0, 0), (.08, 0), (.065, .04), (0, .055)], br, 32, (bx + dx * (bw / 2 - .2), -.21, bz + dz * (bh / 2 - .2))); o.rotation_euler.x = math.pi / 2
    sun((-.5, -.62, .6), 2.6, 'fff0d8', 4.0)

def stroke(cx, cy, w, h, mat, seed, z=.075):
    from mathutils import noise
    n = lambda x, y: noise.noise(Vector((x + seed * 7.3, y, seed)))
    def fn(u, v):
        x = cx + (u - .5) * w * (1 + .05 * n(v * 3.1, 1) + .02 * n(v * 14, 2))
        y = cy + h / 2 - v * h + (.16 * n(u * 5, 3) + .07 * n(u * 19, 4)) * (1 - v) ** 5 + .06 * n(u * 6, 5) * v ** 8
        edge = min(1, min(u, 1 - u) * 16) ** .4
        lip = math.exp(-((v - .935 - .02 * n(u * 4, 6)) / .035) ** 2) * (.13 + .09 * n(u * 7, 7))
        streak = .022 * n(u * 17, v * 1.1) + .010 * n(u * 52, v * 3)
        t = (.035 + .025 * v + lip + streak + .03 * n(u * 3, v * 4)) * edge * min(1, v * 7 + .2) * min(1, (1 - v) * 16)
        return (x, y, z + max(t, 0))
    grid(130, 170, fn, mat)

def knife(loc, rot):
    parts = []
    st = steel(.22)
    pts = [(-.09, 0), (.09, 0), (.17, 1.0), (.15, 1.9), (.08, 2.13), (-.02, 2.17), (-.11, 2.05), (-.15, 1.0)]
    parts.append(prism(pts, .0, .025, st, .008))
    parts.append(prism([(-.07, -.45), (.07, -.45), (.085, .05), (-.085, .05)], -.01, .06, st, .015))
    h = lathe([(0, -2.2), (.12, -2.19), (.19, -2.0), (.2, -1.6), (.14, -1.0), (.15, -.55), (.12, -.44), (0, -.43)], wood('8a4f2c', '5a2f18', 'z', 1.6, .3, .12), 48)
    h.rotation_euler.x = -math.pi / 2; h.location.z = .09
    parts.append(h)
    e = bpy.data.objects.new('k', None); sc.collection.objects.link(e)
    for o in parts: o.parent = e
    e.location = loc; e.rotation_euler.z = rot

def colophon():
    setup('e4e8ee', .55, look='None', exposure=.25)
    area((-6, 6, 6), 500, 4, 'fff4e6')
    W = 8.0 if P else 16.0
    H = W * RES[1] / RES[0]
    cam((0, 0, 0), 0, W)
    grid(1, 1, lambda u, v: (-20 + 40 * u, -20 + 40 * v, -.1), stone('c6c6c2', 'bbbbb7', .8, .55), False)
    inks = ['22345c', 'b4432b', 'd79a2b', '3f6b52', 'e9d9c3']
    card = paper('f4f1ea', .6, .8)
    if P: spots = [(-2.45, -.35), (0, -.35), (2.45, -.35), (-1.22, -3.95), (1.22, -3.95)]; cw, chh = 2.2, 3.3
    else: spots = [(-.95 + i * 1.93, .35) for i in range(5)]; cw, chh = 1.72, 4.6
    for i, ((x, y), c) in enumerate(zip(spots, inks)):
        rot = random.uniform(-.018, .018)
        box((x, y, .0), (cw, chh, .09), card, .012, rot)
        stroke(x + math.sin(rot) * .3, y + chh * .12, cw * .76, chh * .63, paint(c, .17, .03), 11 + i, .046)
        anchor(f'c{i}', (x - cw * .38, y - chh * .27, .05))
    if P: knife((1.3, -6.7, .03), math.pi / 2 - .1)
    else: knife((2.9, -3.3, .03), math.pi / 2 + .07)
    sun((-.6, .5, .55), 2.5, 'fff6ea', 9)

def prism_xz(pts, y0, y1, mat, bevel=.03):
    o = prism(pts, -y1, -y0, mat, bevel); o.rotation_euler.x = math.pi / 2; return o

def fogged(mat, near, far, color):
    t = mat.node_tree; N = t.nodes.new
    out = t.nodes['Material Output']; src = out.inputs[0].links[0].from_socket
    cd = N('ShaderNodeCameraData'); mr = N('ShaderNodeMapRange'); mr.interpolation_type = 'SMOOTHSTEP'
    t.links.new(cd.outputs['View Z Depth'], mr.inputs[0]); mr.inputs[1].default_value = near; mr.inputs[2].default_value = far
    em = N('ShaderNodeEmission'); em.inputs[0].default_value = (*lin(color), 1)
    mix = N('ShaderNodeMixShader'); t.links.new(mr.outputs[0], mix.inputs[0]); t.links.new(src, mix.inputs[1]); t.links.new(em.outputs[0], mix.inputs[2])
    t.links.new(mix.outputs[0], out.inputs[0])

def signpost():
    fog = 'b9c3c4'
    setup(fog, 1.0, 'Standard', 'None')
    W = 6.6 if P else 13.0
    H = W * RES[1] / RES[0]
    zc = 3.6 if P else 2.95
    c = cam((0, 0, zc), 0, W, elev=2, lens=70, fstop=.28)
    d0 = (c.location - Vector((0, 0, zc))).length
    post = wood('6b5a45', '463a2c', 'z', 1.6, .8, .7)
    boards = [wood('27383a', '1f2d2f', 'x', 1.4, .55, .5) for _ in range(3)]
    px = 0 if P else 2.3
    prism_xz([(px - .24, -.2), (px + .24, -.2), (px + .21, zc + 2.35), (px, zc + 2.55), (px - .21, zc + 2.35)], -.2, .2, post, .05)
    specs = [(1, 1.7, 3.9), (-1, .55, 3.7), (1, -.6, 3.5)] if not P else [(1, 1.85, 3.9), (-1, .7, 3.9), (1, -.45, 3.9)]
    for i, (side, dz, ln) in enumerate(specs):
        z = zc + dz - (.0 if not P else .2); hh = .42
        a = px - side * (.5 if not P else 1.45); b = a + side * ln
        pts = [(a, z - hh), (b - side * .5, z - hh), (b, z), (b - side * .5, z + hh), (a, z + hh)]
        if side < 0: pts = pts[::-1]
        prism_xz(pts, -.34, -.2, boards[i], .025)
        for dx in (-.1, .1):
            o = lathe([(0, 0), (.04, 0), (.03, .025), (0, .032)], M('2b2b2b', .4, 1.0).m, 20, (px + dx, -.345, z)); o.rotation_euler.x = math.pi / 2
        inner = a + side * .2; outer = b - side * .55
        anchor(f'arm{i}l', (min(inner, outer), -.35, z)); anchor(f'arm{i}r', (max(inner, outer), -.35, z))
    ground = stone('565a41', '37372a', 2.2, .95)
    grid(90, 90, lambda u, v: (-30 + 60 * u, -12 + 60 * v, .05 * math.sin(u * 190) * math.sin(v * 170) - .02), ground)
    blades = [M(col, .8).m for col in ('6f7443', '8a8350', '4f5a33', 'a39562')]
    rnd = random.Random(3)
    bv = [[] for _ in blades]; bf = [[] for _ in blades]
    for _ in range(2600):
        cx, cy = rnd.gauss(px, 4.5), rnd.uniform(-4.5, 8)
        k = rnd.randrange(4)
        for _ in range(6):
            x, y = cx + rnd.gauss(0, .1), cy + rnd.gauss(0, .1); h = rnd.uniform(.14, .5); lean = rnd.gauss(0, .14); n = len(bv[k])
            bv[k] += [(x - .012, y, 0), (x + .012, y, 0), (x + lean, y + rnd.gauss(0, .05), h)]; bf[k].append([n, n + 1, n + 2])
    for k, m in enumerate(blades): mesh(bv[k], bf[k], m, False)
    bark = M('3b3a36', .95).m
    def limb(p, direction, length, r, depth):
        q = p + direction * length
        tube([p, (p + q) / 2 + Vector((rnd.gauss(0, length * .08), 0, rnd.gauss(0, length * .08))), q], r, bark, 4)
        if depth:
            for _ in range(3):
                nd = (direction + Vector((rnd.uniform(-.9, .9), rnd.uniform(-.3, .3), rnd.uniform(-.2, .8)))).normalized()
                limb(p.lerp(q, rnd.uniform(.5, 1)), nd, length * .68, r * .52, depth - 1)
    for x, y in ((-9, 16), (-3.5, 27), (8.5, 20), (13, 34), (-14, 30), (3, 40)):
        limb(Vector((x, y, -.2)), Vector((rnd.uniform(-.1, .1), 0, 1)), 3.6, .2, 3)
    for m in list(bpy.data.materials):
        if m.use_nodes and m.node_tree.nodes.get('Material Output'): fogged(m, d0 + 1.5, d0 + 40, fog)
    sun((-.7, -.45, .55), 2.4, 'fff1dc', 8)

def letter():
    setup('d5dde6', .5, exposure=.35)
    W = 7.6 if P else 16.0
    H = W * RES[1] / RES[0]
    cam((0, 0, 0), 0, W)
    top = M('5b7488', .7); top.bump(top.noise(6, 6, .7), .2, .02).bump(top.noise(60, 2), .15, .006)
    grid(1, 1, lambda u, v: (-20 + 40 * u, -20 + 40 * v, -.02), top.m, False)
    em_ = M('e4d5b2', .82); em_.bump(em_.noise(1.1, 2, .4, (1, 2.4, 1), 1.0), .3, .07).bump(em_.noise(38, 3), .3, .02).bump(em_.noise(150, 2), .4, .008); env = em_.m
    if P: ex, ey, ew, eh = 0, 1.15, 6.7, 4.6
    else: ex, ey, ew, eh = -1.9, .25, 9.6, 6.3
    rot = math.radians(2.2)
    R = lambda x, y, z=.0: (ex + x * math.cos(rot) - y * math.sin(rot), ey + x * math.sin(rot) + y * math.cos(rot), z)
    bulge = lambda u, v: .09 * (math.sin(math.pi * u) * math.sin(math.pi * v)) ** .6 + .015
    grid(120, 90, lambda u, v: R((u - .5) * ew, (v - .5) * eh, bulge(u, v)), env)
    grid(1, 1, lambda u, v: R((u - .5) * ew, (v - .5) * eh, .012), env, False)
    stripes = [paint('b4432b', .55, 0), paint('2b4a7a', .55, 0)]
    pitch = .42; band = .22
    for side in range(4):
        L = ew if side < 2 else eh; n = int((L - .4) / pitch)
        for i in range(n):
            t0 = -L / 2 + .2 + i * (L - .4) / n
            quad = []
            for dt, off in ((0, 0), (pitch * .5, 0), (pitch * .5 + band * .7, band), (band * .7, band)):
                t = t0 + dt
                if side < 2: x, y = t, (eh / 2 - .08 - off) * (1 if side == 0 else -1)
                else: x, y = (ew / 2 - .08 - off) * (1 if side == 2 else -1), t
                quad.append(R(x, y, bulge(x / ew + .5, y / eh + .5) + .004))
            mesh(quad, [[0, 1, 2, 3]], stripes[i % 2], False)
    # stamp with a perforated edge
    sw, sh = (1.0, 1.24) if P else (1.3, 1.6)
    sx, sy = ew / 2 - sw * .85, eh / 2 - sh * .72
    pts = []
    for (ax, ay), (bx, by) in zip([(-1, -1), (1, -1), (1, 1), (-1, 1)], [(1, -1), (1, 1), (-1, 1), (-1, -1)]):
        for i in range(64):
            t = i / 64; x = (ax + (bx - ax) * t) * sw / 2; y = (ay + (by - ay) * t) * sh / 2
            dent = .034 * max(0, math.sin(t * 8 * 2 * math.pi)) ** .5
            pts.append((x - dent * (x / (sw / 2) if abs(abs(x) - sw / 2) < 1e-6 else 0), y - dent * (y / (sh / 2) if abs(abs(y) - sh / 2) < 1e-6 else 0)))
    o = prism(pts, 0, .016, paper('f3efe4', .5), 0); o.location = R(sx, sy, .085); o.rotation_euler.z = rot
    o = box(R(sx, sy, .104), (sw * .76, sh * .8, .006), paint('2f5d62', .5, 0), 0, rot)
    for r, col in ((.34, 'e7dcc0'), (.29, '2f5d62'), (.2, 'c9784a')):
        q = lathe([(0, 0), (r * sw, 0), (r * sw * .97, .004), (0, .004 + (.34 - r) * .02)], paint(col, .5, 0), 64, R(sx, sy + sh * .06, .108))
    anchor('stamp', R(sx, sy - sh * .29, .11))
    anchor('addr', R(-ew * .34, eh * .02, .12)); anchor('addr_r', R(ew * .4, eh * .02, .12))
    anchor('nk', R(-ew * .13, eh * .29, .12))
    # redirect label, one corner lifting
    if P: lx, ly, lw, lh = .1, -3.15, 6.1, 3.0; lr = -.03; lz = .03
    else: lx, ly, lw, lh = 3.55, -1.95, 6.3, 3.5; lr = -.045; lz = .2
    cr, sr = math.cos(lr), math.sin(lr)
    def lab(u, v, dz=0):
        x, y = (u - .5) * lw, (v - .5) * lh
        curl = .32 * max(0, u + (1 - v) - 1.55) ** 2 / .2
        return (lx + x * cr - y * sr, ly + x * sr + y * cr, lz + curl + dz)
    grid(60, 40, lab, paper('f2d45c', .7, .6))
    anchor('lab_tl', lab(0, 1)); anchor('lab_br', lab(1, 0))
    sun((-.75, .55, .38), 3.3, 'ffedd0', 3)
    shutters(at=(1, 0), gap=3.4, wide=1.4)

def pencil(a, b, r=.17, body='d9a21b'):
    a, b = Vector(a), Vector(b); d = b - a; L = d.length
    hexa = [(r * math.cos(i * math.pi / 3), r * math.sin(i * math.pi / 3)) for i in range(6)]
    parts = [prism(hexa, .42, L - .75, paint(body, .24, .04), .02)]
    parts.append(lathe([(0, L - .75), (r * .93, L - .75), (r * .27, L - .2), (0, L - .2)], wood('dcb48a', 'c99a6c', 'z', 3, .7), 48))
    parts.append(lathe([(0, L - .2), (r * .27, L - .2), (.008, L), (0, L)], M('3a3d40', .28, .8).m, 32))
    parts.append(lathe([(0, .2), (r * 1.02, .2), (r * 1.02, .25), (r * .97, .27), (r * 1.02, .29), (r * 1.02, .42), (0, .42)], brass(.3, 'b9b6ac'), 48))
    parts.append(lathe([(0, 0), (r * .7, .0), (r * .95, .05), (r * .97, .2), (0, .2)], M('d6887c', .75).m, 48))
    e = bpy.data.objects.new('p', None); sc.collection.objects.link(e)
    for o in parts: o.parent = e
    e.location = a; e.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()

def sheet():
    setup('e9eef3', .62, look='None', exposure=.3)
    W = 7.4 if P else 16.0
    H = W * RES[1] / RES[0]
    cam((0, 0, 0), 0, W)
    for i in range(int(H / 1.02) + 3):
        y = -H / 2 - .5 + 1.02 * i
        box((0, y, -.3), (W + 4, 1.0, .5), wood('cbb595', 'b79d7a', 'x', .8 + .07 * i, .5, .2), .012)
    if P: cx, cy, w, h = 0, .25, 6.3, 8.2; rot = -.022
    else: cx, cy, w, h = -.9, -.1, 10.6, 8.2; rot = -.028
    cr, sr = math.cos(rot), math.sin(rot)
    def R(x, y, z=0): return (cx + x * cr - y * sr, cy + x * sr + y * cr, z)
    lift = lambda u, v: .005 + .22 * max(0, u + v - 1.6) ** 2 / .16
    grid(80, 60, lambda u, v: R((u - .5) * w, (v - .5) * h, lift(u, v)), paper('f6f4ee', .5))
    ink = M('a9bfd0', .9).m; ink2 = M('7f9db5', .9).m
    step = .4
    for axis, ln, cross in (('x', w, h), ('y', h, w)):
        n = int(ln / step)
        for i in range(1, n):
            t = i * step - ln / 2
            def fn(u, s, t=t, axis=axis, cross=cross):
                q = (s - .5) * (cross - .5); off = (u - .5) * (.014 if i % 5 == 0 else .007)
                x, y = (t + off, q) if axis == 'x' else (q, t + off)
                return R(x, y, lift(x / w + .5, y / h + .5) + .002)
            grid(1, 40, fn, ink2 if i % 5 == 0 else ink, False)
    anchor('tl', R(-w / 2, h / 2, .01)); anchor('br', R(w / 2, -h / 2, .01)); anchor('tr', R(w / 2, h / 2, .01))
    if P:
        pencil((-2.3, -4.75, .17), (2.4, -4.35, .17), .19)
        box((2.55, 4.85, .2), (1.3, .75, .4), M('e8a49a', .8).m, .09, .35)
    else:
        pencil((5.4, -3.6, .2), (6.35, 2.9, .2), .22)
        box((6.0, -4.35, .22), (1.5, .85, .44), M('e8a49a', .8).m, .1, .45)
    sun((-.7, .55, .42), 3.0, 'ffecce', 2.5)
    shutters(at=(1, 0), gap=3.8, ang=.7, wide=1.5)

def rail():
    setup('f3e6d0', .55, exposure=.2)
    area((-6, -6, 5), 500, 5, 'fff3e0')
    area((7, -4, 1), 200, 1.5, 'ffffff')
    W = 7.6 if P else 16.0
    H = W * RES[1] / RES[0]
    zc = 0
    cam((0, 0, zc), 0, W, elev=1, lens=90)
    wall = M('b9803f', .9); wall.bump(wall.noise(1.4, 8, .7), .55, .1).bump(wall.noise(16, 4), .3, .02)
    wall.ramp(wall.noise(.5, 6, .65), [(.3, 'b57c3c'), (.7, 'c08846')])
    grid(1, 1, lambda u, v: (-20 + 40 * u, .5, -20 + 40 * v), wall.m, False)
    st = steel(.24)
    if P: rx, rz, rw = 0, 1.55, 6.6
    else: rx, rz, rw = 3.35, 2.6, 7.8
    box((rx, .2, rz), (rw, .28, .52), st, .05)
    box((rx, .03, rz - .2), (rw, .1, .13), st, .045)
    for dx in (-rw / 2 + .3, rw / 2 - .3):
        box((rx + dx, .34, rz), (.34, .34, .86), st, .08)
        for dz in (-.3, .3):
            o = lathe([(0, 0), (.08, 0), (.06, .045), (0, .055)], steel(.35), 24, (rx + dx, .16, rz + dz)); o.rotation_euler.x = math.pi / 2
    H2 = W * RES[1] / RES[0]
    box((0, -.3, -H2 / 2 + .25), (W + 3, 1.6, .22), st, .05)
    china = M('f1eee6', .12).m
    def plates(px, count, r):
        for k in range(count):
            z0 = -H2 / 2 + .36 + k * .13
            lathe([(0, z0), (r * .55, z0), (r * .62, z0 + .02), (r, z0 + .14), (r * 1.01, z0 + .165), (r * .97, z0 + .17), (r * .6, z0 + .07), (0, z0 + .065)], china, 80, (px + random.uniform(-.02, .02), -.55, 0))
    if not P:
        plates(6.3, 7, 1.05); plates(3.9, 3, .8)
    ball = steel(.12)
    n = int(rw / .62)
    for i in range(n):
        x = rx - rw / 2 + .75 + i * (rw - 1.5) / max(1, n - 1)
        lathe([(.002, -.1), (.07, -.07), (.1, 0), (.07, .07), (.002, .1)], ball, 24, (x, -.02, rz - .27))
    tx = rx - (.0 if P else .5); tw, th = (4.6, 5.6) if P else (4.3, 5.9)
    ztop = rz - .12
    teeth = 34
    pts = [(tx - tw / 2, ztop), (tx + tw / 2, ztop)]
    for i in range(teeth + 1):
        x = tx + tw / 2 - tw * i / teeth; pts.append((x, ztop - th - (.07 if i % 2 else 0)))
    tk = paper('f7f4ec', .5)
    def bend(u, v):
        x = tx + (u - .5) * tw; z = ztop - v * th - (.07 if v == 1 and round(u * teeth) % 2 else 0)
        return (x + .06 * v * v, -.1 - .3 * v ** 3 - .05 * math.sin(u * 3.1) * v, z)
    grid(teeth, 60, bend, tk)
    anchor('tl', bend(0, .02)); anchor('br', bend(1, .93)); anchor('tr', bend(1, .02))
    sun((-.6, -.55, .58), 3.0, 'ffe8c6', 3)

def corner(x, y, sx, sy, s, mat, fold):
    pts = [(x + sx * .08, y + sy * .08), (x - sx * s, y + sy * .08), (x + sx * .08, y - sy * s)]
    prism(pts, .05, .11, mat, .012)
    prism([(x - sx * s * .55, y + sy * .08), (x - sx * s, y + sy * .08), (x + sx * .08, y - sy * s), (x + sx * .08, y - sy * s * .55)], .11, .118, fold, 0)

def album():
    setup('dde3ea', .55, exposure=.35)
    W = 7.4 if P else 16.0
    H = W * RES[1] / RES[0]
    cam((0, 0, 0), 0, W)
    page = M('d9cdb4', .93); page.bump(page.noise(9, 6, .75), .5, .03).bump(page.noise(55, 3), .45, .012)
    page.ramp(page.noise(14, 6, .8), [(.38, 'd2c5aa'), (.62, 'dfd4bc')])
    grid(1, 1, lambda u, v: (-20 + 40 * u, -20 + 40 * v, 0), page.m, False)
    if P: fx, fy, fw, fh = 0, .9, 5.9, 4.4
    else: fx, fy, fw, fh = 2.55, .5, 8.0, 5.9
    black = paper('1c1b1c', 1.2, .55); fold = paper('39373a', 1.0, .4)
    for sx in (-1, 1):
        for sy in (-1, 1):
            corner(fx + sx * fw / 2, fy + sy * fh / 2, sx, sy, .85 if not P else .65, black, fold)
    anchor('tl', (fx - fw / 2, fy + fh / 2, .02)); anchor('br', (fx + fw / 2, fy - fh / 2, .02))
    # one loose print, waiting to go in
    img = bpy.data.images.load(os.path.join(ROOT, 'plugins/valyrian-design/skills/design-pieces/assets/perfume-bottle/still.webp'))
    pw, ph = (3.2, 2.45) if P else (4.3, 3.3)
    px, py, rot = (1.2, -2.9, .17) if P else (5.3, -2.55, .2)
    cr, sr = math.cos(rot), math.sin(rot)
    def R(u, v, dz=0):
        x, y = (u - .5) * pw, (v - .5) * ph
        return (px + x * cr - y * sr, py + x * sr + y * cr, .15 + .1 * (2 * u - 1) ** 2 + dz)
    grid(40, 2, lambda u, v: R(u, v), paper('f7f5f0', .3, .4))
    m = M('ffffff', .25)
    t = m.n('TexImage'); t.image = img; t.extension = 'CLIP'
    uvn = m.n('UVMap'); m.l(uvn.outputs[0], t.inputs[0]); m.l(t.outputs[0], m.b.inputs['Base Color'])
    o = grid(40, 1, lambda u, v: R(.05 + u * .9, .065 + v * .87, .004), m.m)
    uv = o.data.uv_layers.new()
    for p in o.data.polygons:
        for li in p.loop_indices:
            vi = o.data.loops[li].vertex_index
            uv.data[li].uv = ((vi % 41) / 40, vi // 41)
    sun((-.75, .55, .36), 3.1, 'ffedd2', 2.5)
    shutters(at=(-2, 0), gap=3.6, wide=1.4)

def wetpaint():
    setup('dfe7ee', .6, exposure=.25)
    W = 7.6 if P else 15.0
    H = W * RES[1] / RES[0]
    el = 52
    cam((0, 0, .6), 0, W, elev=el, lens=85, fstop=.9, focus=(0, 0, .8))
    bare = [wood('bd9468', '96704a', 'y', 1.0 + .13 * i, .62, .5) for i in range(4)]
    blue = [paint('1f48a8', .14 + .03 * i, .16) for i in range(3)]
    edge = .9 if P else .2
    bw = 1.15; x = -16
    rnd = random.Random(5)
    while x < 16:
        y = -16
        while y < 24:
            ln = rnd.uniform(5, 10)
            box((x + bw / 2, y + ln / 2, -.3), (bw - .03, ln - .03, .6), rnd.choice(bare), .02)
            y += ln
        if x < edge:
            x0, x1, m_ = x - .012, min(x + bw + .012, edge + .3), rnd.choice(blue)
            def fn(u, v, x0=x0, x1=x1):
                yy = -16 + 41 * v
                lim = edge + .17 * math.sin(yy * 2.1) + .09 * math.sin(yy * 5.3) + .05 * math.sin(yy * 13)
                xx = x0 + (min(x1, lim) - x0) * u if x1 > edge - .3 else x0 + (x1 - x0) * u
                return (max(x0, xx), yy, .006 + .016 * min(1, (1 - u) * 14))
            grid(24, 500, fn, m_)
        x += bw
    # open tin
    tx, ty = (.2, .6) if P else (3.9, .2)
    r = 1.15 if P else 1.45; hh = r * 1.35
    tin = steel(.3, 'y'); wetm = paint('1f48a8', .06, .03)
    lathe([(0, 0), (r * .98, 0), (r, .05), (r, hh * .1), (r * 1.015, hh * .13), (r, hh * .16), (r, hh * .84), (r * 1.015, hh * .87), (r, hh * .9), (r, hh), (r * 1.05, hh + .03), (r * 1.04, hh + .09), (r * .98, hh + .08), (r * .92, hh - .02), (r * .9, hh - .5), (0, hh - .5)], tin, 96, (tx, ty, 0))
    lathe([(0, hh - .17), (r * .9, hh - .17), (r * .925, hh - .08)], wetm, 96, (tx, ty, 0))
    for a, ln in ((-1.9, .75), (-1.45, .4), (-2.35, .25)):
        pts = [(tx + r * k * math.cos(a), ty + r * k * math.sin(a), z) for k, z in ((.9, hh), (1.03, hh + .08), (1.06, hh - ln * .5), (1.035, hh - ln))]
        tube(pts, .05, wetm)
        lathe([(.001, -.07), (.075, -.02), (.06, .05), (.001, .1)], wetm, 24, pts[-1])
    # brush laid across the rim
    parts = []
    parts.append(lathe([(0, -2.9), (.13, -2.88), (.17, -2.65), (.11, -1.7), (.19, -1.0), (.3, -.62), (0, -.6)], wood('c99f6b', 'a8794a', 'z', 2.4, .28, .15), 40))
    parts.append(box((0, 0, -.34), (.82, .26, .56), steel(.2), .05))
    for z in (-.5, -.18): parts.append(box((0, 0, z), (.86, .29, .045), steel(.3), .012))
    br = M('2a221b', .45).m
    for i in range(420):
        x0, y0 = rnd.uniform(-.38, .38), rnd.uniform(-.1, .1); l = rnd.uniform(.72, .9)
        parts.append(tube([(x0, y0, -.08), (x0 * 1.03, y0 * .9, l * .5), (x0 * .93, y0 * .45, l)], .013, br if i % 9 else wetm, 3))
    for i in range(260):
        x0, y0 = rnd.uniform(-.36, .36), rnd.uniform(-.09, .09)
        parts.append(tube([(x0, y0, .42), (x0 * .97, y0 * .7, .7), (x0 * .9, y0 * .35, rnd.uniform(.82, .96))], .02, wetm, 3))
    e = bpy.data.objects.new('b', None); sc.collection.objects.link(e)
    for o in parts: o.parent = e
    e.scale = (r / 1.45,) * 3
    e.location = (tx + .25, ty - .25, hh + .25); e.rotation_euler = Vector((.93, -.33, .0)).to_track_quat('Z', 'Y').to_euler()
    # card, turned to face the camera so live words sit flat on it
    cw, ch = (4.9, 2.8) if P else (5.4, 3.4)
    cx, cy = (0, -3.3) if P else (-1.1, -2.1)
    th = math.radians(90 - el)
    up = Vector((0, math.sin(th), math.cos(th))); nrm = Vector((0, -math.cos(th), math.sin(th)))
    base = Vector((cx, cy, .05))
    o = box(base + up * ch / 2, (cw, ch, .05), paper('f4f0e6', .5), .012); o.rotation_euler.x = th
    anchor('tl', base + up * ch - Vector((cw / 2, 0, 0)) + nrm * .04); anchor('br', base + Vector((cw / 2, 0, 0)) + nrm * .04)
    sun((-.6, .25, .6), 2.8, 'fff0da', 4)
    area((2, 6, 5), 250, 5, 'dfeaff')

SCENES = dict(week=week, tide=tide, colophon=colophon, signpost=signpost, letter=letter, sheet=sheet, rail=rail, album=album, wetpaint=wetpaint)
SCENES[NAME]()
render()
