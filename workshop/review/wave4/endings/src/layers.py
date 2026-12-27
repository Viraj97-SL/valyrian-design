"""Stage 2 layers: backgrounds and cut-outs for the seven pieces. usage: layers.py <layer> --out <png without extension> [--spp N]"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib
from lib import *
import mathutils.noise as mn

random.seed(11)

def frame(px, py, world, strength, width, elev=90, target=(0, 0, 0), clear=False, exposure=.2, look='AgX - Medium High Contrast', lens=100, view='AgX'):
    setup(world, strength, view, look, exposure)
    sc.render.resolution_x, sc.render.resolution_y = px, py
    if clear:
        sc.render.film_transparent = True; sc.render.image_settings.color_mode = 'RGBA'
    return cam(target, 0, width, elev=elev, lens=lens)

def catcher(z=0, wall=None):
    o = grid(1, 1, lambda u, v: (-30 + 60 * u, -30 + 60 * v, z) if wall is None else (-30 + 60 * u, wall, -30 + 60 * v), M().m, False)
    o.is_shadow_catcher = True; return o

def done():
    sc.render.image_settings.file_format = 'PNG'
    if sc.render.film_transparent: sc.render.image_settings.color_mode = 'RGBA'
    sc.render.filepath = lib.OUT + '.png'; bpy.ops.render.render(write_still=True)

def flat_light(z=1.0): sun((-.55, .6, .55), 2.6 * z, 'fff0da', 3)

def rounded(w, h, r, n=6):
    pts = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        pts += [(cx + r * math.cos(math.radians(a0 + 90 * i / n)), cy + r * math.sin(math.radians(a0 + 90 * i / n))) for i in range(n + 1)]
    return pts

# ---------------- lost signpost ----------------
FOG = 'bfcacb'
def fogged(mat, near, far):
    t = mat.node_tree; N = t.nodes.new
    out = t.nodes['Material Output']; src = out.inputs[0].links[0].from_socket
    cd = N('ShaderNodeCameraData'); mr = N('ShaderNodeMapRange'); mr.interpolation_type = 'SMOOTHSTEP'
    t.links.new(cd.outputs['View Z Depth'], mr.inputs[0]); mr.inputs[1].default_value = near; mr.inputs[2].default_value = far
    em = N('ShaderNodeEmission'); em.inputs[0].default_value = (*lin(FOG), 1)
    mix = N('ShaderNodeMixShader'); t.links.new(mr.outputs[0], mix.inputs[0]); t.links.new(src, mix.inputs[1]); t.links.new(em.outputs[0], mix.inputs[2])
    t.links.new(mix.outputs[0], out.inputs[0])

def heath():
    c = frame(1600, 1200, FOG, 1.0, 13.0, elev=3, target=(0, 0, 3.6), lens=70, view='Standard', look='None', exposure=0)
    c.data.dof.use_dof = True; c.data.dof.focus_distance = (c.location - Vector((2, 0, 1))).length; c.data.dof.aperture_fstop = .35
    d0 = (c.location - Vector((0, 0, 3.6))).length
    ground = stone('5c6045', '3d3e2e', 2.2, .95)
    grid(120, 120, lambda u, v: (-40 + 80 * u, -16 + 80 * v, .06 * math.sin(u * 190) * math.sin(v * 170) - .02), ground)
    cols = ('71764a', '8f8852', '54603a', 'a89a66', '69804a')
    mats = [M(x, .75).m for x in cols]; rnd = random.Random(3)
    bv = [[] for _ in mats]; bf = [[] for _ in mats]
    for _ in range(5200):
        cx, cy = rnd.gauss(1, 6), rnd.uniform(-7, 10); k = rnd.randrange(len(mats))
        for _ in range(7):
            x, y = cx + rnd.gauss(0, .12), cy + rnd.gauss(0, .12); h = rnd.uniform(.12, .55); lean = rnd.gauss(0, .16); n = len(bv[k])
            bv[k] += [(x - .013, y, 0), (x + .013, y, 0), (x + lean * .5 + .006, y, h * .65), (x + lean * .5 - .006, y, h * .65), (x + lean, y + rnd.gauss(0, .05), h)]
            bf[k] += [[n, n + 1, n + 2, n + 3], [n + 3, n + 2, n + 4]]
    for k, m in enumerate(mats): mesh(bv[k], bf[k], m, False)
    # a few stones
    for _ in range(14):
        x, y, r = rnd.uniform(-7, 8), rnd.uniform(-4, 4), rnd.uniform(.12, .4)
        o = box((x, y, r * .25), (r * 2, r * 1.6, r), stone('8a877c', '6a675e', 2.5), r * .4, rnd.uniform(0, 3))
    bark = M('403e38', .95).m
    def limb(p, direction, length, r, depth):
        q = p + direction * length
        tube([p, (p + q) / 2 + Vector((rnd.gauss(0, length * .08), 0, rnd.gauss(0, length * .06))), q], r, bark, 4)
        if depth:
            for _ in range(3):
                nd = (direction + Vector((rnd.uniform(-.9, .9), rnd.uniform(-.3, .3), rnd.uniform(-.2, .7)))).normalized()
                limb(p.lerp(q, rnd.uniform(.45, 1)), nd, length * .68, r * .55, depth - 1)
    # low and far, so that no words ever cross them
    for x, y, s in ((5.5, 24, 1.3), (11, 30, 1.6), (16, 38, 1.7), (-17, 44, 1.5), (-9, 55, 1.4), (2, 60, 1.3)):
        limb(Vector((x, y, -.2)), Vector((rnd.uniform(-.1, .1), 0, 1)), s, .16, 4)
    for m in list(bpy.data.materials):
        if m.use_nodes and m.node_tree.nodes.get('Material Output'): fogged(m, d0 - 1, d0 + 36)
    sun((-.7, -.45, .55), 2.6, 'fff1dc', 8); done()

def worn(paint_hex, under_light, under_dark, amount=.62, rough=.6):
    """Old paint over wood: chips and hairline wear show the grain beneath."""
    m = M(paint_hex, rough)
    g = m.noise(2.4, 7, .62, (.12, 1.6, 1.6), 1.4)
    w = m.n('ValToRGB'); m.l(g, w.inputs[0]); e = w.color_ramp.elements
    e[0].position = .35; e[0].color = (*lin(under_dark), 1); e[1].position = .65; e[1].color = (*lin(under_light), 1)
    chips = m.noise(2.6, 9, .72, (.45, 1.5, 1.5), .6)
    mask = m.n('MapRange'); m.l(chips, mask.inputs[0]); mask.inputs[1].default_value = amount; mask.inputs[2].default_value = amount + .025
    mix = m.n('Mix', data_type='RGBA'); m.l(mask.outputs[0], mix.inputs[0])
    tone = m.n('Mix', data_type='RGBA'); m.l(m.noise(1.3, 5, .6), tone.inputs[0]); tone.inputs[6].default_value = (*lin(paint_hex), 1)
    tone.inputs[7].default_value = (*(c * .82 for c in lin(paint_hex)), 1)
    m.l(tone.outputs[2], mix.inputs[6]); m.l(w.outputs[0], mix.inputs[7]); m.l(mix.outputs[2], m.b.inputs['Base Color'])
    m.bump(g, .35, .03).bump(mask.outputs[0], -.5, .02).bump(m.noise(40, 3), .12, .01)
    return m.m

def arm():
    frame(1100, 230, 'cfd9da', .75, 6.3, clear=True)
    L, H = 6.0, 1.04
    pts = [(-L / 2, -H / 2), (L / 2 - .62, -H / 2), (L / 2, 0), (L / 2 - .62, H / 2), (-L / 2, H / 2)]
    pts = [(x, y + (random.uniform(-.012, .012) if abs(x) < 2 else 0)) for x, y in pts]
    prism(pts, -.1, .1, worn('e6e0cd', 'a58a66', '6e5940', .615), .045)
    for y in (-.27, .27):
        lathe([(0, 0), (.065, 0), (.05, .035), (0, .045)], M('4a4238', .45, 1.0).m, 24, (-L / 2 + .3, y, .1))
    sun((-.5, .55, .65), 2.8, 'fff2de', 8); done()

def postpiece():
    frame(220, 1400, 'cfd9da', .75, .84, clear=True)
    H = .84 * 1400 / 220
    wd = wood('8a7358', '584733', 'y', 1.5, .85, .9)
    top = H / 2 - .12
    prism([(-.33, -H / 2 - .2), (.33, -H / 2 - .2), (.3, top - .34), (0, top), (-.3, top - .34)], -.2, .2, wd, .08)
    sun((-.75, .35, .55), 3.0, 'fff2de', 6); done()

# ---------------- returned letter ----------------
def table():
    frame(1600, 1100, 'd5dde6', .55, 16, exposure=.25)
    top = M('587286', .62)
    top.ramp(top.noise(.7, 6, .65), [(.3, '52697c'), (.7, '60798d')])
    top.bump(top.noise(5, 7, .7), .25, .03).bump(top.noise(55, 2), .12, .006).bump(top.noise(3, 3, .5, (.04, 3, 1)), .25, .02)
    grid(1, 1, lambda u, v: (-20 + 40 * u, -20 + 40 * v, 0), top.m, False)
    sun((-.75, .55, .42), 3.0, 'ffedd0', 3)
    d = Vector((-.75, .55, .42)).normalized(); k = 18 / d.z
    for off in (-3.4, 5.2):
        o = box(Vector((1, 0, 0)) + d * k + Vector((math.cos(-.55), math.sin(-.55), 0)) * off, (1.5, 40, .1), M('000000', 1).m, 0, -.55); o.visible_camera = False
    done()

def envelope():
    W, H = 9.0, 6.0
    frame(1350, 930, 'd5dde6', .55, 9.3, clear=True, exposure=.25)
    env = M('e6d8b8', .82); env.bump(env.noise(1.1, 2, .4, (1, 2.4, 1), 1.0), .22, .06).bump(env.noise(38, 3), .28, .02).bump(env.noise(150, 2), .4, .008)
    bulge = lambda u, v: .02 + .05 * (min(1, min(u, 1 - u) * 6) * min(1, min(v, 1 - v) * 4))
    grid(90, 60, lambda u, v: ((u - .5) * W, (v - .5) * H, bulge(u, v)), env.m)
    stripes = [paint('b4432b', .6, 0), paint('2b4a7a', .6, 0)]
    pitch, band = .45, .23
    for side in range(4):
        L = W if side < 2 else H
        n = int(round((L - .3) / pitch)); step = (L - .3) / n
        for i in range(n):
            t0 = -L / 2 + .15 + i * step; quad = []
            for dt, off in ((0, 0), (step * .5, 0), (step * .5 + band * .7, band), (band * .7, band)):
                t = t0 + dt
                x, y = (t, (H / 2 - .07 - off) * (1 if side == 0 else -1)) if side < 2 else ((W / 2 - .07 - off) * (1 if side == 2 else -1), t)
                quad.append((x, y, bulge(x / W + .5, y / H + .5) + .004))
            mesh(quad, [[0, 1, 2, 3]], stripes[i % 2], False)
    catcher(0); sun((-.75, .55, .5), 3.0, 'ffedd0', 3); done()

def label():
    frame(900, 500, 'd5dde6', .55, 6.45, clear=True, exposure=.25)
    lw, lh = 6.0, 3.2
    def lab(u, v):
        x, y = (u - .5) * lw, (v - .5) * lh
        return (x, y, .03 + .2 * max(0, u + (1 - v) - 1.72) ** 2 / .08)
    grid(60, 40, lab, paper('f2d768', .7, .6))
    catcher(0); sun((-.75, .55, .5), 3.0, 'ffedd0', 3); done()

def stamp():
    sw, sh = 1.3, 1.6
    frame(260, 320, 'd5dde6', .55, 1.45, clear=True, exposure=.25)
    pts = []
    for (ax, ay), (bx, by) in zip([(-1, -1), (1, -1), (1, 1), (-1, 1)], [(1, -1), (1, 1), (-1, 1), (-1, -1)]):
        for i in range(64):
            t = i / 64; x = (ax + (bx - ax) * t) * sw / 2; y = (ay + (by - ay) * t) * sh / 2
            dent = .034 * max(0, math.sin(t * 8 * 2 * math.pi)) ** .5
            pts.append((x - (dent * math.copysign(1, x) if abs(abs(x) - sw / 2) < 1e-6 else 0), y - (dent * math.copysign(1, y) if abs(abs(y) - sh / 2) < 1e-6 else 0)))
    prism(pts, .02, .036, paper('f3efe4', .5), 0)
    box((0, 0, .04), (sw * .76, sh * .8, .006), paint('2f5d62', .5, 0), 0)
    for r, col, z in ((.34, 'e7dcc0', .046), (.29, '2f5d62', .05), (.2, 'c9784a', .054)):
        lathe([(0, 0), (r * sw, 0), (r * sw * .97, .004), (0, .006)], paint(col, .5, 0), 64, (0, sh * .06, z))
    catcher(0); sun((-.75, .55, .5), 3.0, 'ffedd0', 3); done()

# ---------------- wet paint ----------------
def brushfloor(W, H, px, py, edge):
    frame(px, py, 'dfe7ee', .6, W, exposure=.2)
    rnd = random.Random(5)
    bare = [wood('bd9468', '96704a', 'y', 1.0 + .13 * i, .62, .5) for i in range(4)]
    bw = 1.15; x = -12
    while x < 12:
        y = -14
        while y < 14:
            ln = rnd.uniform(5, 10); box((x + bw / 2, y + ln / 2, -.3), (bw - .03, ln - .03, .6), rnd.choice(bare), .02); y += ln
        x += bw
    # brush strokes, laid left to right: each ends where the bristles ran dry
    blue = paint('1f48a8', .13, .05)
    fibres = [rnd.uniform(0, 1) for _ in range(64)]
    box(((-W / 2 - 1 + edge - 1.6) / 2, 0, .006), (edge - 1.6 + W / 2 + 1, H + 3, .006), blue, 0)
    y = -H / 2 - 1; k = 0
    while y < H / 2 + 1:
        hh = rnd.uniform(1.25, 1.9); x0 = -W / 2 - 1
        end = edge + (-.75, .45, -.15, .7, -.5, .15)[k % 6] + rnd.uniform(-.15, .15)
        tilt = rnd.uniform(-.035, .035)
        n = 58
        for b in range(n):                                  # one narrow ribbon per bristle clump
            f = (b + .5) / n; q = 2 * f - 1
            tail = -.42 * abs(q) ** 2.6 + mn.noise(Vector((b * .16, k * 3.1, 0))) * .28 + mn.noise(Vector((b * .9, k * 1.3, 4))) * .12 + (rnd.random() ** 9) * .55
            x1 = end + tail
            yy = y + f * hh; th = hh / n * rnd.uniform(.95, 1.25)
            def fn(u, v, yy=yy, th=th, x1=x1, b=b, x0=x0, k=k, tilt=tilt):
                xx = x0 + (x1 - x0) * u ** .6                # more points near the end
                dry = max(0, (xx - (x1 - 1.15)) / 1.15)
                wob = tilt * (xx - edge) + .045 * mn.noise(Vector((xx * .5, k * 2.0, 7)))
                width = th * (1.15 - 1.12 * dry ** 1.15)
                z = .012 + .004 * (k % 3) + .006 * max(0, mn.noise(Vector((b * .23, k * 5.0, 1)))) * (1 - dry) + .001 * math.sin(math.pi * v)
                return (xx, yy + wob + (v - .5) * width, z)
            grid(70, 2, fn, blue)
        y += hh * .9; k += 1
    sun((-.6, .25, .6), 2.8, 'fff0da', 4); area((2, 6, 5), 250, 5, 'dfeaff'); done()

def floor_wide(): brushfloor(16.0, 10.0, 1600, 1000, 1.2)
def floor_tall(): brushfloor(8.0, 16.0, 780, 1560, 1.3)

def card():
    frame(900, 600, 'dfe7ee', .7, 6.3, clear=True, exposure=.2)
    prism(rounded(6.0, 3.9, .08), .05, .1, paper('f5f1e7', .7), .012)
    for x in (-2.7, 2.7):
        lathe([(0, 0), (.09, 0), (.07, .05), (0, .065)], brass(.3), 32, (x, 1.65, .1))
    catcher(0); sun((-.6, .5, .6), 2.8, 'fff0da', 4); done()

def tin():
    el = 52
    frame(760, 700, 'dfe7ee', .65, 5.4, elev=el, target=(0, -.1, .9), clear=True, exposure=.2, lens=85)
    r = 1.45; hh = r * 1.35; rnd = random.Random(9)
    st = steel(.3, 'y'); wetm = paint('1f48a8', .06, .03)
    lathe([(0, 0), (r * .98, 0), (r, .05), (r, hh * .1), (r * 1.015, hh * .13), (r, hh * .16), (r, hh * .84), (r * 1.015, hh * .87), (r, hh * .9), (r, hh), (r * 1.05, hh + .03), (r * 1.04, hh + .09), (r * .98, hh + .08), (r * .92, hh - .02), (r * .9, hh - .5), (0, hh - .5)], st, 96)
    lathe([(0, hh - .17), (r * .9, hh - .17), (r * .925, hh - .08)], wetm, 96)
    # the film of paint that pouring leaves on the rim and down one side
    def film(u, v):
        a = -2.75 + 1.9 * u
        top = hh + .085
        low = hh - (.12 + .95 * max(0, mn.noise(Vector((u * 7.0, 2.2, 0))) + .35) * math.sin(math.pi * u) ** .6 + .25 * max(0, mn.noise(Vector((u * 23.0, 5.0, 0)))) * math.sin(math.pi * u))
        z = top + (low - top) * v
        rr = r * (1.052 if z > hh else 1.0) + .02 * math.sin(math.pi * min(1, v * 1.02)) + .012
        if abs(z - hh * .87) < .05: rr = max(rr, r * 1.03)
        return (rr * math.cos(a), rr * math.sin(a), z)
    grid(160, 40, film, wetm)
    lathe([(r * .9, hh + .02), (r * .99, hh + .1), (r * 1.06, hh + .075)], wetm, 96).rotation_euler.z = 0
    for u in (.22, .5, .71):
        p = film(u, 1); tube([film(u, .7), p, (p[0], p[1], p[2] - .09)], .035, wetm)
        lathe([(.001, -.07), (.06, -.02), (.05, .04), (.001, .09)], wetm, 24, (p[0], p[1], p[2] - .1))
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
    e.location = (.25, -.25, hh + .25); e.rotation_euler = Vector((.93, -.33, .0)).to_track_quat('Z', 'Y').to_euler()
    catcher(0); sun((-.6, .25, .6), 2.8, 'fff0da', 4); area((2, 6, 5), 250, 5, 'dfeaff'); done()

# ---------------- tide ----------------
def worn_stone(c, size, mat, seed):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(size[0], size[2]) * .12, segments=2, affect='EDGES', profile=.6)
    bmesh.ops.subdivide_edges(bm, edges=list(bm.edges), cuts=5, use_grid_fill=True)
    for v in bm.verts:
        p = v.co * 1.7 + Vector((seed * 3.7, seed, 0))
        v.co += Vector((mn.noise(p), mn.noise(p + Vector((9, 1, 2))) * 1.5, mn.noise(p + Vector((2, 8, 5))))) * .075
    me = bpy.data.meshes.new('s'); bm.normal_update(); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(50))
    o = link('s', me, mat); o.location = c; return o

def wall():
    frame(1600, 1200, 'c4d6e6', 1.1, 16, elev=0, lens=90, exposure=.25)
    rnd = random.Random(4)
    cols = [('918e85', '69675f'), ('a09a8c', '756f63'), ('7f807b', '595a55'), ('a79e8e', '80786a'), ('8d8478', '655d52')]
    dry = [stone(a, b, 1.3) for a, b in cols]
    z = -7.5; k = 0
    while z < 7.5:
        h = rnd.choice((.7, .95, 1.25, 1.55)); x = -10 - rnd.uniform(0, 2)
        while x < 10:
            w = rnd.uniform(.8, 3.4)
            if h > 1.1 and rnd.random() < .25:           # two small stones where one would not fit
                for j in (0, 1): worn_stone((x + w / 2, .35 + rnd.uniform(-.08, .08), z + h * (.25 + .5 * j)), (w - .08, .7, h / 2 - .08), rnd.choice(dry), k * 41 + x)
            else:
                worn_stone((x + w / 2, .35 + rnd.uniform(-.1, .08), z + h / 2), (w - rnd.uniform(.06, .12), .7, h - rnd.uniform(.05, .1)), rnd.choice(dry), k * 41 + x)
            x += w
        z += h; k += 1
    box((0, .55, 0), (24, .5, 18), M('6a655a', .95).m, 0)
    sun((-.5, -.62, .6), 2.6, 'fff0d8', 4); done()

def water():
    frame(1600, 700, 'c4d6e6', 1.1, 16, elev=7, target=(0, 0, -2.6), clear=True, lens=90, exposure=.25)
    wm = M('14343a', .06, 0, IOR=1.33)
    wm.bump(wm.noise(1.6, 2, .5, (1, 2.2, 1)), .5, .12).bump(wm.noise(7, 2, .5, (1, 1.8, 1)), .22, .04)
    grid(1, 1, lambda u, v: (-40 + 80 * u, -40 + 40.0 * v, 0), wm.m, False)
    # something above for the water to hold: the wall it reflects
    o = box((0, .6, 4), (40, .2, 8), stone('8d887c', '5d5950', 1.2), 0); o.visible_camera = False
    sun((-.5, -.62, .6), 2.6, 'fff0d8', 4); done()

def plate(px, py, W, H, border, face, holes=True):
    frame(px, py, 'c4d6e6', 1.0, W + .3, clear=True, exposure=.25)
    prism(rounded(W, H, .12), .02, .14, border, .03)
    prism(rounded(W - .2, H - .2, .08), .14, .17, face, .012)
    if holes:
        for sx in (-1, 1):
            for sy in (-1, 1):
                lathe([(0, 0), (.09, 0), (.07, .05), (0, .065)], brass(.3), 32, (sx * (W / 2 - .28), sy * (H / 2 - .28), .17))
    catcher(0); sun((-.5, .62, .6), 2.5, 'fff0d8', 4); done()

def board(): plate(900, 760, 6.0, 5.0, paint('1d3a4a', .3), paint('ece8da', .34, .05))
def staff(): plate(200, 1200, 1.0, 7.2, paint('cfccc2', .3), paint('efece3', .28, .06), False)

# ---------------- hours ----------------
def bar():
    frame(900, 90, 'e8ddcc', .5, 4.1, clear=True, exposure=.2)
    box((0, 0, .1), (3.9, .25, .12), brass(.27, 'd8b164'), .05)
    for sx in (-1.78, 1.78):
        lathe([(0, 0), (.055, 0), (.048, .02), (0, .03)], brass(.45, 'a88547'), 24, (sx, 0, .16))
    catcher(0); area((-4, 3, 3), 160, 4, 'fff1dc'); sun((-.55, .6, .55), 2.4, 'ffe7c4', 3); done()

def pin():
    frame(120, 120, 'e8ddcc', .55, .42, clear=True, exposure=.2)
    lathe([(0, .02), (.13, .02), (.12, .05), (.045, .07), (.04, .16), (.085, .2), (.075, .24), (0, .255)], brass(.26), 40)
    catcher(0); area((-2, 1.5, 2), 45, 2, 'fff1dc'); sun((-.55, .6, .55), 2.4, 'ffe7c4', 3); done()

# ---------------- order rail ----------------
def plaster():
    frame(1600, 1200, 'f3e6d0', .6, 16, exposure=.15)
    w = M('ba8546', .92); w.bump(w.noise(1.4, 8, .7), .45, .1).bump(w.noise(16, 4), .25, .02)
    w.ramp(w.noise(.45, 6, .65), [(.3, 'b88042'), (.7, 'c28c4d')])
    grid(1, 1, lambda u, v: (-20 + 40 * u, -20 + 40 * v, 0), w.m, False)
    sun((-.6, .55, .58), 2.8, 'ffe8c6', 3); done()

def rail():
    frame(1400, 190, 'f3e6d0', .55, 8.2, clear=True, exposure=.2)
    st = steel(.24); rw = 7.8
    box((0, 0, .2), (rw, .52, .28), st, .05)
    box((0, -.2, .37), (rw, .13, .1), st, .045)
    for dx in (-rw / 2 + .3, rw / 2 - .3):
        box((dx, 0, .2), (.34, .86, .34), st, .08)
        for dy in (-.3, .3): lathe([(0, 0), (.08, 0), (.06, .045), (0, .055)], steel(.35), 24, (dx, dy, .37))
    for i in range(13):
        x = -rw / 2 + .75 + i * (rw - 1.5) / 12
        lathe([(.002, 0), (.08, .03), (.11, .1), (.08, .17), (.002, .2)], steel(.14), 24, (x, -.27, .3))
    catcher(0); sun((-.6, .55, .58), 3.0, 'ffe8c6', 3); area((-6, 6, 5), 500, 5, 'fff3e0'); done()

def ticket():
    frame(640, 880, 'f3e6d0', .65, 4.6, clear=True, exposure=.15)
    tw, th = 4.2, 5.9; teeth = 30
    pts = [(-tw / 2, th / 2), (tw / 2, th / 2)]
    for i in range(teeth + 1): pts.append((tw / 2 - tw * i / teeth, -th / 2 - (.08 if i % 2 else 0)))
    o = prism(pts, .06, .075, paper('f8f5ed', .5), 0)
    catcher(0); sun((-.6, .55, .7), 2.8, 'ffe8c6', 3); done()

def plates():
    frame(760, 420, 'f3e6d0', .6, 4.6, elev=8, target=(0, 0, .55), clear=True, exposure=.2, lens=90)
    china = M('f1eee6', .12).m
    def stack(px, count, r):
        for k in range(count):
            z0 = k * .13
            lathe([(0, z0), (r * .55, z0), (r * .62, z0 + .02), (r, z0 + .14), (r * 1.01, z0 + .165), (r * .97, z0 + .17), (r * .6, z0 + .07), (0, z0 + .065)], china, 80, (px + random.uniform(-.02, .02), 0, 0))
    stack(.85, 7, 1.05); stack(-1.25, 3, .8)
    catcher(0); sun((-.6, -.5, .6), 2.8, 'ffe8c6', 4); area((-4, -4, 3), 180, 3, 'ffffff'); done()

# ---------------- colophon ----------------
def chalk():
    frame(1600, 1100, 'e4e8ee', .55, 16, look='None', exposure=.3)
    grid(1, 1, lambda u, v: (-20 + 40 * u, -20 + 40 * v, 0), stone('cbcbc7', 'bfbfbb', .8, .55), False)
    sun((-.6, .5, .55), 2.5, 'fff6ea', 9); area((-6, 6, 6), 500, 4, 'fff4e6'); done()

def swatchcard():
    frame(360, 960, 'e4e8ee', .6, 1.95, clear=True, look='None', exposure=.25)
    box((0, 0, .06), (1.72, 4.6, .09), paper('f5f2eb', .6, .8), .012)
    catcher(0); sun((-.6, .5, .55), 2.5, 'fff6ea', 9); done()

def smear():
    """The paint alone in mid grey, so the page can colour it with the client's own ink."""
    frame(320, 720, 'e4e8ee', .5, 1.42, clear=True, view='Standard', look='None', exposure=0)
    w, h = 1.31, 2.9
    def fn(u, v):
        n = lambda x, y: mn.noise(Vector((x + 80, y, 11)))
        x = (u - .5) * w * (1 + .05 * n(v * 3.1, 1) + .02 * n(v * 14, 2))
        y = h / 2 - v * h + (.16 * n(u * 5, 3) + .07 * n(u * 19, 4)) * (1 - v) ** 5 + .06 * n(u * 6, 5) * v ** 8
        edge = min(1, min(u, 1 - u) * 16) ** .4
        lip = math.exp(-((v - .935 - .02 * n(u * 4, 6)) / .035) ** 2) * (.13 + .09 * n(u * 7, 7))
        streak = .022 * n(u * 17, v * 1.1) + .010 * n(u * 52, v * 3)
        t = (.035 + .025 * v + lip + streak + .03 * n(u * 3, v * 4)) * edge * min(1, v * 7 + .2) * min(1, (1 - v) * 16)
        return (x, y, max(t, 0))
    grid(130, 170, fn, paint('808080', .2, .03))
    sun((-.6, .5, .55), 2.2, 'ffffff', 9); area((-2, 3, 3), 60, 2, 'ffffff'); done()

def palette_knife():
    frame(760, 130, 'e4e8ee', .55, 4.7, clear=True, look='None', exposure=.25)
    st = steel(.22)
    pts = [(-.09, 0), (.09, 0), (.17, 1.0), (.15, 1.9), (.08, 2.13), (-.02, 2.17), (-.11, 2.05), (-.15, 1.0)]
    parts = [prism(pts, .0, .025, st, .008), prism([(-.07, -.45), (.07, -.45), (.085, .05), (-.085, .05)], -.01, .06, st, .015)]
    h = lathe([(0, -2.2), (.12, -2.19), (.19, -2.0), (.2, -1.6), (.14, -1.0), (.15, -.55), (.12, -.44), (0, -.43)], wood('8a4f2c', '5a2f18', 'z', 1.6, .3, .12), 48)
    h.rotation_euler.x = -math.pi / 2; h.location.z = .09; parts.append(h)
    e = bpy.data.objects.new('k', None); sc.collection.objects.link(e)
    for o in parts: o.parent = e
    e.rotation_euler.z = math.pi / 2; e.location = (0, 0, .2)
    catcher(0); sun((-.6, .5, .55), 2.5, 'fff6ea', 9); done()

def shelf():
    frame(1400, 90, 'f3e6d0', .55, 14, clear=True, exposure=.2)
    st = steel(.26)
    box((0, 0, .1), (13.8, .55, .2), st, .05); box((0, -.3, .1), (13.8, .14, .3), st, .06)
    catcher(0); sun((-.6, .55, .58), 3.0, 'ffe8c6', 3); area((-6, 6, 5), 500, 5, 'fff3e0'); done()

globals()[lib.NAME]()
