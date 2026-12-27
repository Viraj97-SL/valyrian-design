# Paper plane. One unbroken shot: a written page, folded, leaves a window at dawn, climbs through cloud and
# unfolds into an aeroplane above it. The aircraft is invented: no real maker's shape or livery.
# The craft is one mesh from first frame to last, so the page, its writing and its crease are still there at the end.
# Needs: pip install bpy==5.3.1 numpy pillow numba. Run from this folder.
#   python scene.py --frames all --out raw/d --w 1280 --h 720        then  python grade.py raw/d frames/d
#   python scene.py --frames all --out raw/m --w 576 --h 1024        then  python grade.py raw/m frames/m
# Each picture is saved as linear light (.npy). Finished pictures are skipped, so a render can be carried on.
import bpy, bmesh, math, os, sys, time, random
import numpy as np
from mathutils import Vector, Matrix
from PIL import Image, ImageDraw, ImageFont
import sky

argv = sys.argv[1:]
def arg(n, d): return type(d)(argv[argv.index('--' + n) + 1]) if '--' + n in argv else d
W, H, SPP = arg('w', 1280), arg('h', 720), arg('spp', 40)
OUT, FR, N = arg('out', 'raw/d'), arg('frames', 'all'), 120
TALL = H > W
HERE = os.path.dirname(os.path.abspath(__file__))

def smooth(t): t = min(1., max(0., t)); return t * t * (3 - 2 * t)
def step(p, a, b): return smooth((p - a) / (b - a))
def lerp(a, b, t): return a + (b - a) * t

def track(keys, p):
    """smooth curve through (p, value...) keys (Hermite, flat at the ends)"""
    xs = [k[0] for k in keys]
    i = max(0, min(len(keys) - 2, sum(1 for x in xs if x <= p) - 1))
    x0, x1 = xs[i], xs[i + 1]; u = min(1., max(0., (p - x0) / (x1 - x0))); h = x1 - x0
    out = []
    for c in range(1, len(keys[0])):
        def slope(j):
            if j <= 0 or j >= len(keys) - 1: return 0.
            a = (keys[j][c] - keys[j - 1][c]) / (xs[j] - xs[j - 1]); b = (keys[j + 1][c] - keys[j][c]) / (xs[j + 1] - xs[j])
            return 0. if a * b <= 0 else 2 * a * b / (a + b)
        a, b = keys[i][c], keys[i + 1][c]; u2, u3 = u * u, u * u * u
        out.append((2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * h * slope(i) + (-2 * u3 + 3 * u2) * b + (u3 - u2) * h * slope(i + 1))
    return out if len(out) > 1 else out[0]

# ---------------------------------------------------------------- the writing
PW, PH = 2048, 1400                          # covers x in [-.5,.5] (nose to the right) and y in [-.34,.34]
def write_page():
    ink = Image.new('L', (PW, PH), 0); d = ImageDraw.Draw(ink)
    f = ImageFont.truetype(os.path.join(HERE, 'fonts', 'caveat.woff2'), 82)
    lines = ['Dear you,', 'the spare room is made up and the kettle works.', 'Come and see the sea before the summer goes.',
             'Take the early flight, sit by the window,', 'and watch for the sun over the clouds.',
             'I will be at the gate with two coffees.', 'You do not need to bring anything.', 'Only come. There is time, but not',
             'as much as we always think.', 'With love, and the porch light on,', 'M.']
    rnd = random.Random(7)
    for i, line in enumerate(lines):
        y = 190 + i * 98
        d.text((150 + rnd.randint(-20, 30), y), line, font=f, fill=232)
    ink = ink.rotate(1.1, resample=Image.BICUBIC)
    a = np.asarray(ink, np.float32) / 255.
    # creases: the two folds that make the dart, as soft dark lines in the green channel
    cr = Image.new('L', (PW, PH), 0); c = ImageDraw.Draw(cr)
    def P(x, y): return ((x + .5) * PW, (.34 - y) / .68 * PH)
    for s in (1, -1):
        c.line([P(.5, s * .006), P(-.5, s * .15)], fill=255, width=4)
        c.line([P(.5, s * .006), P(-.5, s * .036)], fill=255, width=4)
    g = np.asarray(cr, np.float32) / 255.
    img = np.stack([a, g, np.zeros_like(a), np.ones_like(a)], -1)[::-1]
    im = bpy.data.images.new('page', PW, PH, alpha=True, float_buffer=True)
    im.colorspace_settings.name = 'Non-Color'
    im.pixels.foreach_set(img.astype(np.float32).ravel()); im.pack()
    return im

def write_name():
    """one line of the letter, in the same hand, which the finished craft carries along its side"""
    im = Image.new('L', (1600, 150), 0); d = ImageDraw.Draw(im)
    f = ImageFont.truetype(os.path.join(HERE, 'fonts', 'caveat.woff2'), 132)
    d.text((800, 72), 'Come and see the sea', font=f, fill=255, anchor='mm', stroke_width=2, stroke_fill=255)
    a = np.asarray(im, np.float32)[::-1] / 255.
    out = bpy.data.images.new('name', 1600, 150, alpha=True, float_buffer=True); out.colorspace_settings.name = 'Non-Color'
    out.pixels.foreach_set(np.stack([a, a, a, np.ones_like(a)], -1).astype(np.float32).ravel()); out.pack()
    return out

# ---------------------------------------------------------------- materials
class G:
    def __init__(s, name):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.t.nodes.clear()
        s.out = s.n('OutputMaterial'); s.b = s.n('BsdfPrincipled'); s.l(s.b.outputs[0], s.out.inputs[0])
    def n(s, k, **kw):
        x = s.t.nodes.new('ShaderNode' + k)
        for a, v in kw.items(): setattr(x, a, v)
        return x
    def l(s, a, b): s.t.links.new(a, b)
    def math(s, op, a, b=None, clamp=False):
        x = s.n('Math', operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b)):
            if v is None: continue
            if hasattr(v, 'links'): s.l(v, x.inputs[i])
            else: x.inputs[i].default_value = v
        return x.outputs[0]
    def mix(s, f, a, b):
        x = s.n('Mix', data_type='RGBA')
        for i, v in ((0, f), (6, a), (7, b)):
            if hasattr(v, 'links'): s.l(v, x.inputs[i])
            else: x.inputs[i].default_value = v if i == 0 else (*v, 1)
        return x.outputs[2]
    def noise(s, vec, scale, detail=4, rough=.55):
        x = s.n('TexNoise'); s.l(vec, x.inputs['Vector']); x.inputs['Scale'].default_value = scale
        x.inputs['Detail'].default_value = detail; x.inputs['Roughness'].default_value = rough; return x.outputs[0]
    def attr(s, name): x = s.n('Attribute'); x.attribute_name = name; return x
    def set(s, **kw):
        for k, v in kw.items(): s.b.inputs[k.replace('_', ' ')].default_value = v

def mat(name, color, rough=.6, metal=0., coat=0., emit=None, es=0.):
    g = G(name); g.set(Base_Color=(*color, 1), Roughness=rough, Metallic=metal, Coat_Weight=coat)
    if emit: g.set(Emission_Color=(*emit, 1), Emission_Strength=es)
    return g.m

def craft_material(page, name):
    """paper where m = 0, painted metal where m = 1; the writing and the leading edge stay"""
    g = G('craft'); m = g.attr('m').outputs['Fac']; edge = g.attr('edge').outputs['Fac']; win = g.attr('win').outputs['Fac']
    pc = g.attr('pc').outputs['Vector']
    mp = g.n('Mapping'); g.l(pc, mp.inputs[0])
    mp.inputs['Scale'].default_value = (1., 1 / .68, 1.); mp.inputs['Location'].default_value = (.5, .5, 0)
    tex = g.n('TexImage'); tex.image = page; tex.extension = 'CLIP'; g.l(mp.outputs[0], tex.inputs[0])
    sep = g.n('SeparateColor'); g.l(tex.outputs['Color'], sep.inputs[0])
    top = g.attr('top').outputs['Fac']
    ink = g.math('MULTIPLY', sep.outputs[0], top, True)
    crease = g.math('MULTIPLY', sep.outputs[1], g.math('SUBTRACT', 1., m), True)
    tc = g.n('TexCoord')
    fib = g.noise(pc, 420, 5, .65); blot = g.noise(pc, 9, 3, .6)
    paper = g.mix(g.math('MULTIPLY_ADD', fib, .9, True), (.66, .60, .49), (.82, .77, .66))
    paper = g.mix(g.math('MULTIPLY', blot, .35), paper, (.70, .62, .47))
    paper = g.mix(g.math('MULTIPLY', crease, .45), paper, (.38, .32, .24))
    paint = g.mix(g.math('MULTIPLY', g.noise(pc, 26, 2, .5), .4), (.72, .72, .735), (.60, .62, .66))
    ps = g.n('SeparateXYZ'); g.l(pc, ps.inputs[0])
    seams = g.math('MAXIMUM', g.math('LESS_THAN', g.math('PINGPONG', ps.outputs[0], .047), .00075), g.math('LESS_THAN', g.math('PINGPONG', ps.outputs[1], .083), .0007))
    paint = g.mix(g.math('MULTIPLY', seams, .55), paint, (.30, .32, .36))
    base = g.mix(m, paper, paint)
    base = g.mix(g.math('MULTIPLY', ink, g.math('MULTIPLY_ADD', m, -.30, True) if False else g.math('SUBTRACT', 1., g.math('MULTIPLY', m, .04))), base, (.010, .018, .10))
    nt = g.n('TexImage'); nt.image = name; nt.extension = 'CLIP'; g.l(g.attr('lv').outputs['Vector'], nt.inputs[0])
    ns = g.n('SeparateColor'); g.l(nt.outputs['Color'], ns.inputs[0])
    base = g.mix(g.math('MULTIPLY', ns.outputs[0], m, True), base, (.008, .016, .10))
    # the crease becomes the wing's edge: polished metal along the leading edge
    le = g.math('MULTIPLY', edge, m, True)
    base = g.mix(le, base, (.80, .62, .42))
    base = g.mix(g.math('MULTIPLY', win, m, True), base, (.015, .018, .025))
    g.l(base, g.b.inputs['Base Color'])
    rough = g.math('MULTIPLY_ADD', m, -.56, False)
    rough = g.math('ADD', rough, .88)
    rough = g.math('SUBTRACT', rough, g.math('MULTIPLY', le, .16), True)
    g.l(rough, g.b.inputs['Roughness'])
    g.l(le, g.b.inputs['Metallic'])
    g.l(g.math('MULTIPLY', m, .45), g.b.inputs['Coat Weight']); g.b.inputs['Coat Roughness'].default_value = .12
    g.set(Specular_IOR_Level=.3)
    # paper lets a little of the sun through; a few windows are lit
    lit = g.math('MULTIPLY', g.attr('lit').outputs['Fac'], m, True)
    glow = g.mix(lit, (.82, .50, .24), (1., .62, .28))
    g.l(glow, g.b.inputs['Emission Color'])
    back = g.n('Value'); back.outputs[0].default_value = 0.
    es = g.math('MULTIPLY', g.math('SUBTRACT', 1., m), back.outputs[0])
    es = g.math('MULTIPLY', es, g.math('SUBTRACT', 1., g.math('MULTIPLY', ink, .85)))
    es = g.math('ADD', es, g.math('MULTIPLY', lit, 1.6))
    g.l(es, g.b.inputs['Emission Strength'])
    # bumps: paper fibres and a slight cockle, gone when it is metal
    hgt = g.math('ADD', g.math('MULTIPLY', fib, .25), g.math('MULTIPLY', g.noise(pc, 16, 2, .5), 1.0))
    hgt = g.math('SUBTRACT', hgt, g.math('MULTIPLY', crease, .5))
    bu = g.n('Bump'); g.l(hgt, bu.inputs['Height']); bu.inputs['Distance'].default_value = .006
    g.l(g.math('MULTIPLY_ADD', m, -.55), bu.inputs['Strength']) if False else g.l(g.math('MULTIPLY', g.math('SUBTRACT', 1., m), .55), bu.inputs['Strength'])
    g.l(bu.outputs[0], g.b.inputs['Normal'])
    return g.m, back

# ---------------------------------------------------------------- the craft: one mesh, two shapes
class Part:
    """grids of points, each with a paper place, an aircraft place and a few numbers that travel with it"""
    def __init__(s, name, material):
        s.name = name; s.mat = material; s.P = []; s.A = []; s.F = []; s.at = {k: [] for k in ('pc', 'lv', 'edge', 'win', 'lit', 'top', 'delay')}
    def grid(s, nu, nv, fn, flip=False, closed=False):
        base = len(s.P)
        for i in range(nu):
            for j in range(nv):
                d = fn(i / (nu - 1), j / (nv - 1))
                s.P.append(d['p']); s.A.append(d['a'])
                s.at['pc'].append(d.get('pc', (d['p'][0], d['p'][1], 0.)))
                s.at['lv'].append(d.get('lv', (-9., -9., 0.)))
                for k in ('edge', 'win', 'lit', 'top'): s.at[k].append(d.get(k, 0.))
                s.at['delay'].append(d.get('delay', (.5 - d['p'][0]) * .45))
        for i in range(nu - 1):
            for j in range(nv - 1):
                q = [base + i * nv + j, base + (i + 1) * nv + j, base + (i + 1) * nv + j + 1, base + i * nv + j + 1]
                s.F.append(q[::-1] if flip else q)
    def build(s, coll):
        me = bpy.data.meshes.new(s.name); me.from_pydata(s.P, [], s.F); me.update()
        me.materials.append(s.mat)
        for p in me.polygons: p.use_smooth = True
        me.set_sharp_from_angle(angle=math.radians(42))
        n = len(s.P)
        for k in ('edge', 'win', 'lit', 'top'):
            me.attributes.new(k, 'FLOAT', 'POINT').data.foreach_set('value', np.array(s.at[k], np.float32))
        me.attributes.new('pc', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', np.array(s.at['pc'], np.float32).ravel())
        me.attributes.new('lv', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', np.array(s.at['lv'], np.float32).ravel())
        me.attributes.new('m', 'FLOAT', 'POINT')
        o = bpy.data.objects.new(s.name, me); coll.objects.link(o)
        s.obj = o; s.P = np.array(s.P, np.float32); s.A = np.array(s.A, np.float32); s.delay = np.array(s.at['delay'], np.float32)
        return o
    def morph(s, T):
        t = np.clip((T * 1.45 - s.delay) / (1.45 - .45), 0, 1); m = t * t * (3 - 2 * t)
        co = s.P + (s.A - s.P) * m[:, None]
        me = s.obj.data
        me.vertices.foreach_set('co', co.astype(np.float32).ravel())
        me.attributes['m'].data.foreach_set('value', m.astype(np.float32))
        me.update()

def build_craft(coll, cm):
    parts = []
    def wing_p(sg, s, c, up):
        y = .004 + s * .33; xle = .5 - s * .965; xte = -.5
        x = xle + c * (xte - xle)
        y_ = sg * y
        z = .004 + .10 * y + .007 * math.sin(math.pi * c) * s + (max(0., s - .84) / .16) ** 2 * .022
        z += up * .0011
        return (x, y_, z)
    def wing_a(sg, s, c, up):
        y = .036 + s * .60
        xle = .17 - .50 * s + .17 * math.exp(-s * 8.5)
        ch = .235 * (1 - s) ** 1.6 + .052 + .14 * math.exp(-s * 8.5)
        ch *= 1. - .55 * max(0., (s - .93) / .07) ** 2
        x = xle - c * ch
        th = ch * .085 * (1 - .45 * s) * (1.4845 * math.sqrt(c) - .63 * c - 1.758 * c * c + 1.4215 * c ** 3 - .5075 * c ** 4) * 1.6
        tip = max(0., (s - .86) / .14)
        z = -.014 + .085 * s + .085 * tip ** 2 + (th if up > 0 else -th * .55)
        y -= .020 * tip ** 3
        return (x, sg * y, z)
    wing = Part('wing', cm)
    for sg in (1, -1):
        for up in (1, -1):
            def fn(u, v, sg=sg, up=up):
                c = v * v * (.6) + v * .4
                return {'p': wing_p(sg, u, c, up), 'a': wing_a(sg, u, c, up), 'top': 1. if up > 0 else 0.,
                        'edge': 1. - smooth((c - .045) / .04)}
            wing.grid(120, 56, fn, flip=(sg > 0) == (up > 0))
        # the trailing and root edges are thin enough to stay open
    parts.append(wing)
    # the two folded flaps of the dart, which sink into the wing as it becomes one surface
    flap = Part('flap', cm)
    for sg in (1, -1):
        def fn(u, v, sg=sg):
            # from the leading edge back to a straight fold line
            s0 = u * .80; lx, ly = .5 - s0 * .965, .004 + s0 * .33
            qx, qy = lerp(0., .5 - .8 * .965 - .01, u), lerp(.004, .004 + .8 * .33 - .006, u)
            x, y = lerp(lx, qx, v), lerp(ly, qy, v)
            s = max(0., (y - .004) / .33); xle = .5 - s * .965
            c = min(1., max(0., (xle - x) / (xle + .5)))
            p = wing_p(sg, s, c, 1); p = (p[0], p[1], p[2] + .0030 * (1 - .4 * v))
            a = wing_a(sg, s, c, 1); a = (a[0], a[1], a[2] - .0016)
            return {'p': p, 'a': a, 'top': 1., 'edge': 0.}
        flap.grid(60, 24, fn, flip=sg > 0)
    parts.append(flap)
    # the keel of the dart swells into the body
    body = Part('body', cm)
    def radius(v):                      # v: 0 tail, 1 nose
        r = .056
        if v > .70: r *= math.sqrt(max(0., 1 - ((v - .70) / .30) ** 1.75))
        if v < .36: r *= .16 + .84 * smooth(v / .36)
        return max(r, .0006)
    for sg in (1, -1):
        def fn(u, v, sg=sg):
            x = lerp(-.5, .5, u)
            zb = -.086 * min(1., (1 - u) * 2.2) ** .8 * (1. if u > .05 else .9 + 2 * u)
            p = (x, sg * (.0012 + .0030 * v), lerp(zb, .0050, v))
            r = radius(u); ang = math.radians(-90 + 180 * v)
            zc = .045 * (1 - smooth(u / .42)) - .006 * smooth((u - .84) / .16)
            a = (lerp(-.60, .60, u), sg * r * math.cos(ang), zc + r * math.sin(ang) * 1.04)
            win = lit = 0.
            if .30 < u < .80:
                k = ((u - .30) / .50 * 30) % 1
                if abs(v - .640) < .036 and abs(k - .5) < .27: win = 1.; lit = 1. if int((u - .30) / .50 * 30) % 3 != 1 else .25
            win = max(win, (1 - smooth((abs(u - .868 + .05 * (v - .76)) - .006 - .045 * (v - .76)) / .002)) * smooth((v - .755) / .015))
            tu = (u - .40) / .40
            lv = (tu if sg < 0 else 1 - tu, (v - .695) / .235, 0.)
            return {'p': p, 'a': a, 'win': win, 'lit': lit, 'lv': lv, 'pc': (x, sg * (.002 + v * .02), 0.), 'delay': (.5 - x) * .45}
        body.grid(520, 72, fn, flip=sg < 0)
    parts.append(body)
    # two tail fins, folded flat on the page until they unfold into a V
    fin = Part('fin', cm)
    for sg in (1, -1):
        for up in (1, -1):
            def fn(u, v, sg=sg, up=up):
                yb = .006 + u * .085
                xle = -.34 - u * .10; xte = -.497
                p = (lerp(xle, xte, v), sg * yb, .0085 + .10 * yb + up * .0006)
                ang = math.radians(48)
                L = u * .175
                th = .0042 * (1 - .6 * u) * math.sin(math.pi * min(1., v ** .6))
                axl = -.40 - u * .15; axt = -.55 - u * .075
                a = (lerp(axl, axt, v), sg * (.012 + L * math.sin(ang)) + up * th * math.cos(ang) * sg * -1,
                     .052 + L * math.cos(ang) + up * th * math.sin(ang))
                return {'p': p, 'a': a, 'top': 0., 'edge': 1. - smooth((v - .05) / .05), 'delay': .42}
            fin.grid(30, 24, fn, flip=(sg > 0) == (up > 0))
    parts.append(fin)
    # two engines above the tail, inside the V. In the page they are a hair inside the fold
    pod = Part('pod', cm)
    dark = Part('intake', mat('intake', (.012, .012, .016), .35, .6))
    for sg in (1, -1):
        def centre(x): return (x, sg * .050, .056)
        def fn(u, v, sg=sg):
            x = lerp(-.47, -.17, u); r = .030 * (.62 + .38 * math.sin(math.pi * min(1, u * .85 + .08)) ** .6)
            a = v * 2 * math.pi; c = centre(x)
            return {'p': (lerp(-.3, -.2, u), sg * .002, -.01), 'a': (c[0], c[1] + r * math.cos(a), c[2] + r * math.sin(a)), 'delay': .45,
                    'edge': 1. if u > .93 else 0.}
        pod.grid(30, 40, fn, flip=True)
        def lip(u, v, sg=sg):
            r0 = .030 * (.62 + .38 * math.sin(math.pi * .93) ** .6); r = r0 * (1 - u * .9) if u < 1 else .001
            a = v * 2 * math.pi; x = -.17 - .02 * min(1, u * 2.5)
            c = centre(x)
            return {'p': (-.2, sg * .002, -.01), 'a': (c[0], c[1] + r * math.cos(a), c[2] + r * math.sin(a)), 'delay': .45}
        dark.grid(8, 40, lip, flip=True)
    parts.append(pod); parts.append(dark)
    for p in parts: p.build(coll)
    return parts

# ---------------------------------------------------------------- the window and the town
def box(coll, name, size, loc, m, bevel=.01, rot=0.):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.)
    for v in bm.verts: v.co.x *= size[0]; v.co.y *= size[1]; v.co.z *= size[2]
    if bevel: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(bevel, min(size) * .3), segments=2, affect='EDGES', profile=.5)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(m)
    o = bpy.data.objects.new(name, me); coll.objects.link(o); o.location = loc; o.rotation_euler.z = rot
    return o

def paint_material(name, base, worn, rough=.55, grain=(2, 18, 18)):
    g = G(name); tc = g.n('TexCoord')
    n1 = g.noise(tc.outputs['Object'], 3.1, 8, .68); n2 = g.noise(tc.outputs['Object'], 40, 4, .6)
    chips = g.math('MULTIPLY', g.math('SUBTRACT', g.math('ADD', n1, g.math('MULTIPLY', n2, .18)), .66), 16, True)
    col = g.mix(g.math('MULTIPLY', n1, .6), base, tuple(c * .82 for c in base))
    col = g.mix(chips, col, worn)
    g.l(col, g.b.inputs['Base Color'])
    g.set(Roughness=rough)
    bu = g.n('Bump'); g.l(g.math('SUBTRACT', g.math('MULTIPLY', n2, .5), chips), bu.inputs['Height'])
    bu.inputs['Distance'].default_value = .012; bu.inputs['Strength'].default_value = .45; g.l(bu.outputs[0], g.b.inputs['Normal'])
    return g.m

def build_window(coll):
    """built facing +Y (outwards), sill top at z = 0"""
    wood = paint_material('wood', (.30, .34, .34), (.13, .075, .038), .48)
    cream = paint_material('cream', (.55, .50, .40), (.22, .14, .08), .5)
    plaster = paint_material('plaster', (.40, .30, .22), (.30, .22, .17), .9)
    brass = mat('brass', (.52, .33, .10), .32, 1.)
    black = mat('barrel', (.006, .007, .012), .16, 0., .6)
    box(coll, 'sill', (3.1, .92, .13), (0, .02, -.065), cream, .028)
    box(coll, 'apron', (2.9, .12, .16), (0, -.35, -.21), cream, .018)
    box(coll, 'wall', (3.4, .42, 2.6), (0, -.14, -1.6), plaster, .02)
    for s in (-1, 1):
        box(coll, 'jamb', (.20, .50, 3.3), (s * 1.27, .20, 1.6), wood, .02)
        box(coll, 'jamb2', (.07, .10, 3.3), (s * 1.12, .40, 1.6), cream, .012)
        box(coll, 'wallside', (1.6, .46, 4.6), (s * 2.17, .16, .9), plaster, .02)
    box(coll, 'head', (3.9, .50, .22), (0, .20, 3.3), wood, .02)
    box(coll, 'wallhead', (7.0, .46, 1.2), (0, .16, 4.0), plaster, .02)
    # an open casement, swung out on the left
    hinge = Vector((-1.11, .44, 0)); a = math.radians(70)
    def sash(name, size, u, z, m, bv=.012):
        o = box(coll, name, size, hinge + Vector((math.cos(a) * u, math.sin(a) * u, z)), m, bv, a)
        return o
    for u in (.05, 1.46): sash('stile', (.11, .075, 2.9), u, 1.50, cream)
    for z in (.10, 1.12, 2.02, 2.90): sash('rail', (1.45, .065, .10 if z in (.10, 2.90) else .055), .755, z, cream)
    sash('handle', (.05, .14, .24), 1.40, 1.25, brass, .02)
    # a fountain pen left on the sill
    def rod(name, r0, r1, x0, x1, m, at, ang):
        bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=40, radius1=r0, radius2=r1, depth=x1 - x0)
        me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(m)
        for p in me.polygons: p.use_smooth = True
        me.set_sharp_from_angle(angle=.5)
        o = bpy.data.objects.new(name, me); coll.objects.link(o)
        d = Vector((math.cos(ang), math.sin(ang), 0))
        o.location = Vector(at) + d * (x0 + x1) / 2; o.rotation_euler = (0, math.pi / 2, ang)
    at, ang = (.20, .30, .0215), math.radians(14)
    rod('barrel', .016, .022, -.23, -.02, black, at, ang)
    rod('band', .0228, .0228, -.02, .002, brass, at, ang)
    rod('cap', .022, .019, .002, .19, black, at, ang)
    rod('nose', .019, .008, .19, .215, black, at, ang)

def build_town(coll):
    """roofs far below the window, soft in the morning haze"""
    rnd = random.Random(11)
    def hazed(name, color, rough=.8, metal=0.):
        g = G(name); tc = g.n('TexCoord')
        n = g.noise(tc.outputs['Object'], 6, 3, .6)
        g.l(g.mix(g.math('MULTIPLY', n, .7), color, tuple(c * .6 for c in color)), g.b.inputs['Base Color'])
        g.set(Roughness=rough, Metallic=metal)
        cd = g.n('CameraData')
        f = g.math('SUBTRACT', 1., g.math('POWER', 2.718, g.math('MULTIPLY', cd.outputs['View Distance'], -.0075)), True)
        em = g.n('Emission'); em.inputs[0].default_value = (.36, .34, .43, 1)
        mx = g.n('MixShader'); g.l(f, mx.inputs[0]); g.l(g.b.outputs[0], mx.inputs[1]); g.l(em.outputs[0], mx.inputs[2]); g.l(mx.outputs[0], g.out.inputs[0])
        return g.m
    roofs = [hazed('slate', (.045, .055, .075), .45), hazed('tile', (.20, .065, .035), .75), hazed('tile2', (.13, .055, .04), .75), hazed('zinc', (.16, .18, .20), .38, .6)]
    walls = [hazed('w1', (.42, .34, .26)), hazed('w2', (.34, .22, .17)), hazed('w3', (.50, .47, .42))]
    glass = mat('lit', (.02, .02, .02), .3, 0., 0., (1., .55, .20), 2.6)
    dark = hazed('pane', (.015, .02, .03), .15)
    tree = hazed('tree', (.022, .040, .024), .95)
    ground = hazed('ground', (.035, .034, .038), .95)
    def house(x, y, z, w, d, h, rot):
        root = bpy.data.objects.new('h', None); coll.objects.link(root); root.location = (x, y, z); root.rotation_euler.z = rot
        wm = rnd.choice(walls); rm = rnd.choice(roofs)
        def add(o): o.parent = root
        add(box(coll, 'body', (w, d, h), (0, 0, h / 2), wm, .08))
        rh = d * rnd.uniform(.30, .48)
        V = [(-w / 2 - .2, -d / 2 - .3, h), (w / 2 + .2, -d / 2 - .3, h), (w / 2 + .2, 0, h + rh), (-w / 2 - .2, 0, h + rh), (-w / 2 - .2, d / 2 + .3, h), (w / 2 + .2, d / 2 + .3, h)]
        me = bpy.data.meshes.new('roof'); me.from_pydata(V, [], [(0, 1, 2, 3), (3, 2, 5, 4)]); me.update(); me.materials.append(rm)
        o = bpy.data.objects.new('roof', me); coll.objects.link(o); add(o)
        for sx in (-w / 2, w / 2):
            g = bpy.data.meshes.new('gable'); g.from_pydata([(sx, -d / 2, h), (sx, d / 2, h), (sx, 0, h + rh - .05)], [], [(0, 1, 2)]); g.materials.append(wm)
            o = bpy.data.objects.new('gable', g); coll.objects.link(o); add(o)
        for _ in range(rnd.randint(1, 3)):
            cx = rnd.uniform(-w / 2.6, w / 2.6)
            add(box(coll, 'chim', (.7, .5, 1.5), (cx, 0, h + rh + .35), rnd.choice(walls), .05))
            add(box(coll, 'pot', (.22, .22, .45), (cx - .13, 0, h + rh + 1.3), roofs[2], .04))
        for i in range(int(w // 1.5)):
            for k in range(int(h // 1.7)):
                for side in (-1, 1):
                    mm = glass if rnd.random() < .075 else dark
                    add(box(coll, 'win', (.55, .06, .85), (-w / 2 + .9 + i * 1.5, side * (d / 2 + .02), .9 + k * 1.7), mm, 0))
    for gx in range(-13, 14):
        for gy in range(0, 22):
            x = gx * 10.5 + rnd.uniform(-2, 2) + (gy % 2) * 4; y = 8 + gy * 9.5 + rnd.uniform(-1.5, 1.5)
            if rnd.random() < .12:
                for _ in range(5):
                    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=rnd.uniform(1.2, 2.6))
                    for v in bm.verts: v.co *= rnd.uniform(.82, 1.18)
                    me = bpy.data.meshes.new('t'); bm.to_mesh(me); bm.free(); me.materials.append(tree)
                    o = bpy.data.objects.new('t', me); coll.objects.link(o); o.location = (x + rnd.uniform(-3, 3), y + rnd.uniform(-3, 3), -27 + rnd.uniform(1, 2.5))
                continue
            house(x, y, -27, rnd.uniform(6, 9.5), rnd.uniform(4.8, 6.2), rnd.uniform(3.6, 6.8), rnd.uniform(-.14, .14) + (math.pi / 2 if rnd.random() < .2 else 0))
    # a church tower, one tall thing to look at
    box(coll, 'tower', (5, 5, 17), (34, 118, -18.5), walls[0], .15)
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=3.6, radius2=0, depth=11)
    me = bpy.data.meshes.new('spire'); bm.to_mesh(me); bm.free(); me.materials.append(roofs[0])
    o = bpy.data.objects.new('spire', me); coll.objects.link(o); o.location = (34, 118, -4.5)
    box(coll, 'ground', (1600, 1600, 1), (0, 500, -27.6), ground, 0)

# ---------------------------------------------------------------- the scene
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; c = sc.cycles
c.device = 'CPU'; c.samples = SPP; c.use_adaptive_sampling = True; c.adaptive_threshold = .025
c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.seed = 3
c.max_bounces = 5; c.sample_clamp_indirect = 4; c.caustics_reflective = False; c.caustics_refractive = False
sc.render.resolution_x, sc.render.resolution_y = W, H
sc.render.use_persistent_data = False; sc.render.film_transparent = True
sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.image_settings.color_depth = '16'

def collection(n):
    k = bpy.data.collections.new(n); sc.collection.children.link(k); return k
C_CRAFT, C_WIN, C_TOWN = collection('craft'), collection('window'), collection('town')
page = write_page()
cm, BACK = craft_material(page, write_name())
PARTS = build_craft(C_CRAFT, cm)
craft_root = bpy.data.objects.new('craftroot', None); sc.collection.objects.link(craft_root)
for part in PARTS: part.obj.parent = craft_root
build_window(C_WIN); build_town(C_TOWN)
def rooted(coll, name):
    r = bpy.data.objects.new(name, None); sc.collection.objects.link(r)
    for o in list(coll.objects):
        if o.parent is None: o.parent = r
    return r
win_root, town_root = rooted(C_WIN, 'winroot'), rooted(C_TOWN, 'townroot')

cam = bpy.data.cameras.new('cam'); cob = bpy.data.objects.new('cam', cam); sc.collection.objects.link(cob); sc.camera = cob
cam.sensor_width = 36; cam.sensor_fit = 'AUTO'; cam.clip_start = .02; cam.clip_end = 4000

def light(name, kind, energy, color, **kw):
    l = bpy.data.lights.new(name, kind); l.energy = energy; l.color = color
    for k, v in kw.items(): setattr(l, k, v)
    o = bpy.data.objects.new(name, l); sc.collection.objects.link(o); return o
def aim(o, d): o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = (-Vector(d)).to_track_quat('-Z', 'Y')
SUN = light('sun', 'SUN', 4., (1., .55, .27), angle=math.radians(1.2))
FILL = light('fill', 'AREA', 6., (.62, .72, 1.), size=1.6); FILL.visible_camera = False
world = bpy.data.worlds.new('w'); sc.world = world; world.use_nodes = True
wt = world.node_tree; wt.nodes.clear()
env = bpy.data.images.new('env', 384, 192, alpha=True, float_buffer=True)
en = wt.nodes.new('ShaderNodeTexEnvironment'); en.image = env
bg = wt.nodes.new('ShaderNodeBackground'); wo = wt.nodes.new('ShaderNodeOutputWorld')
wt.links.new(en.outputs[0], bg.inputs[0]); wt.links.new(bg.outputs[0], wo.inputs[0])

SKY = sky.Sky()

# ---------------------------------------------------------------- the move
# The craft stays near the middle of the world; the window and town travel away behind it.
# camera: p, azimuth (from the nose, anticlockwise), elevation, distance, look-at x y z, lens, roll
CAM = [
    (0.000, -112, 37, 1.95, .02, .05, .01, 42, 0),
    (0.085, -126, 30, 1.90, .04, .04, .00, 40, 0),
    (0.170, -150, 16, 1.55, .12, .02, -.04, 36, -4),
    (0.335, -163, 12, 1.70, .10, .00, .02, 40, 9),
    (0.505, -140, 8, 1.55, .02, .00, .00, 45, 7),
    (0.670, -118, 27, 1.95, -.02, .00, .00, 52, -7),
    (0.840, -64, 5, 2.60, .00, .00, .00, 64, -7),
    (1.000, -48, -1.5, 2.96, .00, .00, .02, 70, -4)]
CAM_TALL = [
    (0.000, -128, 32, 2.6, .02, .05, .03, 42, 0),
    (0.085, -134, 30, 1.85, .04, .03, -.02, 40, 0),
    (0.170, -158, 20, 2.20, .12, .02, -.05, 32, -4),
    (0.335, -167, 18, 2.30, .10, .00, .04, 36, 9),
    (0.505, -146, 14, 2.20, .02, .00, .00, 42, 10),
    (0.670, -122, 34, 2.90, -.02, .00, .00, 46, -12),
    (0.840, -42, 30, 3.60, .00, .00, .00, 55, -30),
    (1.000, -30, 26, 3.70, .00, .00, .00, 58, -34)]
# where on screen the craft sits: shift of the lens (negative x puts it to the right)
SHIFT = [(0, 0., .02), (.34, 0., 0.), (.67, -.04, 0.), (.84, -.09, -.01), (1, -.092, .0)]
SHIFT_TALL = [(0, 0., 0.), (.67, 0., -.04), (1, 0., -.12)]
# the craft's own attitude: p, pitch (nose up), roll (right bank)
ATT = [(0, 0, -15), (.075, 0, -15), (.14, 9, -3), (.25, 13, 8), (.35, 16, -10), (.50, 8, 6), (.67, 3, -10), (.84, 3, 27), (1, 3, 36)]
# how far the dart has flown from the sill, along the window's outward way
FLOWN = [(0, 0, 0), (.070, 0, 0), (.17, 3.6, -.25), (.26, 11, -2.2), (.36, 26, -9)]
# the sun: p, azimuth, elevation
SUNK = [(0, 46, 9), (.17, 40, 9), (.50, 62, 7), (.67, 50, 7), (.84, 128, 7), (1, 150, 6)]
# the cloud world: p, height in km, how much cloud, high thin cloud, distance travelled in km
AIR = [(0, .25, -1.0, .9, 0.0), (.22, .45, -1.0, .9, .2), (.285, 1.30, -.60, .9, .35), (.335, 1.62, .34, .8, .55),
       (.40, 1.74, .26, .8, .80), (.50, 2.62, .02, .9, 1.4), (.67, 3.00, -.04, 1.0, 2.6), (.84, 2.95, -.03, .8, 3.9), (1, 2.92, -.02, .62, 4.8)]
EXPO = [(0, .92), (.17, .82), (.34, .66), (.50, .60), (.67, .58), (1, .60)]
MORPH = [(0, 0), (.545, 0), (.835, 1), (1, 1)]

def direction(az, el):
    a, e = math.radians(az), math.radians(el)
    return Vector((math.cos(e) * math.cos(a), math.cos(e) * math.sin(a), math.sin(e)))

WIN_YAW = math.radians(-36)          # the window faces this much to the side of the dart's first heading
OUTWARD = Matrix.Rotation(WIN_YAW, 3, 'Z') @ Vector((0, 1, 0))

def setup(p):
    az, el, dist, tx, ty, tz, lens, roll = track(CAM_TALL if TALL else CAM, p)
    target = Vector((tx, ty, tz)); off = direction(az, el) * dist
    cob.location = target + off
    q = (-off).to_track_quat('-Z', 'Y') @ Matrix.Rotation(math.radians(roll), 3, 'Z').to_quaternion()
    cob.rotation_mode = 'QUATERNION'; cob.rotation_quaternion = q
    cam.lens = lens
    sx, sy = track(SHIFT_TALL if TALL else SHIFT, p); cam.shift_x, cam.shift_y = sx, sy
    cam.dof.use_dof = True; cam.dof.focus_distance = dist - .05
    cam.dof.aperture_fstop = track([(0, 1.3), (.10, 1.3), (.20, 3.2), (.34, 4.5), (1, 11)], p)
    pitch, bank = track(ATT, p)
    craft_root.rotation_euler = (math.radians(bank), math.radians(-pitch), 0)
    fly, drop = track(FLOWN, p)
    for root in (win_root, town_root):
        root.location = -OUTWARD * fly + Vector((0, 0, -.098 - drop)); root.rotation_euler.z = WIN_YAW
    for o in C_WIN.objects: o.hide_render = p > .20
    for o in C_TOWN.objects: o.hide_render = p > .30
    for part in PARTS: part.morph(track(MORPH, p))
    sa, se = track(SUNK, p)
    sun = direction(sa, se); aim(SUN, sun)
    SUN.data.energy = track([(0, 3.2), (.17, 3.4), (.34, 2.2), (.50, 4.2), (.84, 6.5), (1, 7.5)], p)
    # a soft sky light from the camera's side so shadows keep their colour
    side = cob.matrix_world if False else None
    fdir = (off.normalized() + Vector((0, 0, .9))).normalized()
    FILL.location = target + fdir * 3; aim(FILL, fdir)
    FILL.data.energy = track([(0, 9.), (.17, 14), (.5, 12), (.67, 12), (1, 7)], p)
    BACK.outputs[0].default_value = .055 * step(p, .40, .55)
    return R3(q), lens, sun

def R3(q): return np.array(q.to_matrix(), np.float64)

def noise2(w, h, scale, seed):
    R = np.random.default_rng(seed).random((int(h / scale) + 3, int(w / scale) + 3)).astype(np.float32)
    return np.asarray(Image.fromarray(R).resize((int(R.shape[1] * scale), int(R.shape[0] * scale)), Image.BICUBIC))[:h, :w]

def frame(f, path):
    t0 = time.time()
    p = f / (N - 1)
    R, lens, sun = setup(p)
    alt, cover, cirrus, dist = track(AIR, p)
    ro = (dist * .94, dist * .34, alt)
    s = np.array(sun)
    pano = SKY.panorama(ro, s, cover, cirrus, 384, 192)
    under = step(.30 - p, 0, .12)                        # near the ground the lower half of the sky is land, not cloud
    vv = np.linspace(1, -1, 192)[:, None, None]
    land = np.where(vv < 0, under * np.clip(-vv * 6, 0, 1), 0)
    pano = pano * (1 - land) + np.array((.07, .06, .065)) * land
    rgba = np.ones((192, 384, 4), np.float32); rgba[..., :3] = pano[::-1]
    rgba[..., :3] *= track([(0, 1.), (.67, 1.), (.84, .70), (1, .66)], p)
    env.pixels.foreach_set(rgba.ravel()); env.update()
    # ---- the sky behind, with the same camera (and lens shift)
    fpx = lens / 36. * max(W, H)
    x, y = np.meshgrid(np.arange(W) + .5 - W / 2 + cam.shift_x * max(W, H), H / 2 - (np.arange(H) + .5) + cam.shift_y * max(W, H))
    d = np.stack([x, y, np.full_like(x, -fpx)], -1).reshape(-1, 3); d /= np.linalg.norm(d, axis=1, keepdims=True)
    d = (d @ R.T).astype(np.float32)
    back = sky.smooth_march(ro, R, lens, W, H, (cam.shift_x, cam.shift_y), s, SKY, cover, cirrus)
    dz = d[:, 2].reshape(H, W, 1)
    if under > 0:                                        # the hazy land below the first horizon
        k = under * np.clip(-dz * 30, 0, 1)
        haze = np.array((.36, .34, .43), np.float32)
        back = back * (1 - k) + haze * k
    # near the window the far world is out of focus
    soft = track([(0, 5.0), (.09, 5.0), (.19, 0.6), (1, 0.)], p) * W / 1280
    if soft > .3: back = blur(back, soft)
    # ---- the window, town and craft
    sc.render.filepath = path + '.exr'
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(path + '.exr'); px = np.empty(W * H * 4, np.float32); im.pixels.foreach_get(px); bpy.data.images.remove(im)
    px = px.reshape(H, W, 4)[::-1]; os.remove(path + '.exr')
    comp = back * (1 - px[..., 3:]) + px[..., :3]
    # ---- cloud passing between us and the craft
    veil = track([(0, 0), (.27, 0), (.335, .42), (.385, .20), (.44, .30), (.50, 0), (1, 0)], p)
    if veil > 0:
        n = noise2(W * 2, H * 2, W / 5.5, 5) * .6 + noise2(W * 2, H * 2, W / 17., 6) * .3 + noise2(W * 2, H * 2, W / 48., 8) * .1
        zoom = 1 + (p * 9 % 1.0) * .0 + (p - .27) * 2.2
        ch, cw = int(H * 2 / zoom), int(W * 2 / zoom)
        ox, oy = int((W * 2 - cw) * .5), int((H * 2 - ch) * .5)
        n = np.asarray(Image.fromarray(n[oy:oy + ch, ox:ox + cw]).resize((W, H), Image.BICUBIC))
        a = np.clip((n - .36) * 2.6, 0, 1)[..., None] * veil * 1.5
        a = np.clip(a, 0, .85)
        # the sun is near: the cloud is warmer and brighter up and to one side, with darker hollows below
        gx, gy = np.meshgrid(np.linspace(0, 1, W, dtype=np.float32), np.linspace(0, 1, H, dtype=np.float32))
        sunny = np.clip(1 - np.hypot(gx - .80, (gy + .10) * .9) * .95, 0, 1)[..., None] ** 1.6
        deep = np.clip((gy - .45) * 1.6, 0, 1)[..., None]
        mist = blur(back, 40 * W / 1280) * .75 + np.array((.62, .52, .55), np.float32) * .35
        mist = mist * (1 - .30 * deep * np.array((1.1, 1.0, .7), np.float32)) + sunny * np.array((1.25, .72, .34), np.float32)
        comp = comp + sunny * veil * np.array((.55, .30, .14), np.float32)
        comp = comp * (1 - a) + mist * a
    np.save(path + '.npy', comp.astype(np.float16))
    np.save(path + '.meta.npy', np.array([track(EXPO, p), *sun_on_screen(R, lens, sun)], np.float32))
    print(f'frame {f}: {time.time() - t0:.1f}s', flush=True)

def sun_on_screen(R, lens, sun):
    v = R.T @ np.array(sun)
    if v[2] > -.05: return (-9., -9.)
    fpx = lens / 36. * max(W, H)
    x = v[0] / -v[2] * fpx - cam.shift_x * max(W, H) + W / 2
    y = H / 2 - (v[1] / -v[2] * fpx - cam.shift_y * max(W, H))
    return (x / W, y / H)

def blur(a, r):
    out = np.empty_like(a)
    for c in range(3):
        im = Image.fromarray(a[..., c].astype(np.float32))
        k = max(1, int(r / 2.5))
        sm = im.resize((max(2, a.shape[1] // k), max(2, a.shape[0] // k)), Image.BOX)
        from PIL import ImageFilter
        sm = np.asarray(sm)
        sig = r / k
        rad = int(sig * 3) + 1
        g = np.exp(-.5 * (np.arange(-rad, rad + 1) / sig) ** 2); g /= g.sum()
        for ax in (0, 1):
            pad = [(rad, rad) if i == ax else (0, 0) for i in range(2)]
            q = np.pad(sm, pad, mode='edge')
            sm = sum(g[i] * (q[i:i + q.shape[0] - 2 * rad, :] if ax == 0 else q[:, i:i + q.shape[1] - 2 * rad]) for i in range(2 * rad + 1))
        out[..., c] = np.asarray(Image.fromarray(sm.astype(np.float32)).resize((a.shape[1], a.shape[0]), Image.BICUBIC))
    return out

def frames():
    if FR == 'all': return range(N)
    if ':' in FR: a, b, s = map(int, FR.split(':')); return range(a, b, s)
    return [int(x) for x in FR.split(',')]

os.makedirs(OUT, exist_ok=True)
for f in frames():
    path = os.path.abspath(f'{OUT}/f{f:03d}')
    if FR == 'all' and os.path.exists(path + '.meta.npy'): continue
    frame(f, path)
