"""Ferry: a saloon window on a morning crossing (and an evening one), a mug and a ticket on the sill."""
from lib import *
random.seed(7)
TOD = argv[argv.index('--time') + 1] if '--time' in argv else 'morning'
TALL = MODE == 'tall'
sc = scene(view='AgX', look='AgX - Medium High Contrast', exposure=0.45 if TOD == 'morning' else 0.0)

P = {'morning': dict(zen='#5f93c9', hor='#e9ddcf', sun=(.55, .83, .12), sc=(1, .86, .66), ss=2.6, cloud='#fff6ea', sea='#0e3a48', haze='#8ba0b4', inside=(.9, .93, 1), ip=26),
     'evening': dict(zen='#36508a', hor='#f2a466', sun=(-.35, .93, .055), sc=(1, .52, .22), ss=3.0, cloud='#f7b58c', sea='#122a3d', haze='#8d7590', inside=(1, .72, .48), ip=16)}[TOD]
SD = Vector(P['sun']).normalized()

# sky: gradient, soft cloud and a sun glow, all in the world shader
nt = sc.world.node_tree; nt.nodes.clear()
N = nt.nodes.new
out = N('ShaderNodeOutputWorld'); bg = N('ShaderNodeBackground'); tc = N('ShaderNodeTexCoord'); sep = N('ShaderNodeSeparateXYZ')
nt.links.new(tc.outputs['Generated'], sep.inputs[0])
ramp = N('ShaderNodeValToRGB'); e = ramp.color_ramp.elements
e[0].position = 0.0; e[0].color = (*srgb(P['hor']), 1); e[1].position = .32; e[1].color = (*srgb(P['zen']), 1)
nt.links.new(sep.outputs['Z'], ramp.inputs[0])
mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1, 1, 5.5); nt.links.new(tc.outputs['Generated'], mp.inputs[0])
no = N('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 3.2; no.inputs['Detail'].default_value = 9; no.inputs['Roughness'].default_value = .62
nt.links.new(mp.outputs[0], no.inputs['Vector'])
mr = N('ShaderNodeMapRange'); mr.inputs[1].default_value = .47; mr.inputs[2].default_value = .74; nt.links.new(no.outputs[0], mr.inputs[0])
mix = N('ShaderNodeMix'); mix.data_type = 'RGBA'; nt.links.new(mr.outputs[0], mix.inputs[0])
nt.links.new(ramp.outputs[0], mix.inputs[6]); mix.inputs[7].default_value = (*srgb(P['cloud']), 1)
dot = N('ShaderNodeVectorMath'); dot.operation = 'DOT_PRODUCT'; nt.links.new(tc.outputs['Generated'], dot.inputs[0]); dot.inputs[1].default_value = SD
pw = N('ShaderNodeMath'); pw.operation = 'POWER'; nt.links.new(dot.outputs['Value'], pw.inputs[0]); pw.inputs[1].default_value = 60
ml = N('ShaderNodeVectorMath'); ml.operation = 'SCALE'; ml.inputs[0].default_value = tuple(v * 1.6 for v in P['sc']); nt.links.new(pw.outputs[0], ml.inputs['Scale'])
add = N('ShaderNodeVectorMath'); add.operation = 'ADD'; nt.links.new(mix.outputs[2], add.inputs[0]); nt.links.new(ml.outputs[0], add.inputs[1])
nt.links.new(add.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = .95; nt.links.new(bg.outputs[0], out.inputs[0])

CZ = 1.5  # window centre height
SEA = -5.0
# sea: a fan shaped grid, dense near the ship, displaced by a sum of waves
water = mat('water', srgb(P['sea']), .09, IOR=1.33)
grain_bump(water, 1.6, .45, .22, 5, (1, 1.6, 1))
rng = np.random.default_rng(2)
waves = [(rng.uniform(1.5, 11), rng.uniform(-.7, .7) + math.pi / 2.6, rng.uniform(0, 6.3)) for _ in range(26)]
NR, NA = 420, 300
r = 6 * (900 / 6) ** (np.linspace(0, 1, NR)); a = np.linspace(-1.1, 1.1, NA)
X = np.outer(r, np.sin(a)); Y = np.outer(r, np.cos(a)); Z = np.full_like(X, SEA)
for L, d, ph in waves:
    k = 2 * math.pi / L
    Z += L * .0075 * np.sin(k * (X * math.cos(d) + Y * math.sin(d)) + ph) * np.clip(1 - r[:, None] / (L * 90), 0, 1)
verts = np.stack([X, Y, Z], -1).reshape(-1, 3).tolist()
faces = [(i * NA + j, i * NA + j + 1, (i + 1) * NA + j + 1, (i + 1) * NA + j) for i in range(NR - 1) for j in range(NA - 1)]
mesh('sea', verts, faces, water, smooth=True)
box('farsea', (20000, 9000, .1), (0, 5300, SEA - .1), water, 0)

# two islands, paler with distance
def island(cx, cy, w, h, col, seed):
    g = np.random.default_rng(seed); n = 260
    x = np.linspace(-1, 1, n)
    prof = np.clip(1 - x * x, 0, 1) ** .8
    bumps = sum(np.interp(x, np.linspace(-1, 1, k), g.random(k)) * amp for k, amp in ((5, .7), (13, .28), (40, .1), (110, .035)))
    z = SEA + h * prof * (.35 + bumps * .8)
    vs = []; fs = []
    for i in range(n):
        px = cx + x[i] * w
        vs += [(px, cy - 25 * prof[i], SEA - 1), (px, cy, float(z[i]))]
    for i in range(n - 1): fs.append((2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1))
    m = bpy.data.materials.new('isle%d' % seed); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
    o = t.nodes.new('ShaderNodeOutputMaterial'); em = t.nodes.new('ShaderNodeEmission'); nz = t.nodes.new('ShaderNodeTexNoise'); tc2 = t.nodes.new('ShaderNodeTexCoord')
    t.links.new(tc2.outputs['Object'], nz.inputs['Vector']); nz.inputs['Scale'].default_value = .09; nz.inputs['Detail'].default_value = 9
    rp = t.nodes.new('ShaderNodeValToRGB'); base = srgb(col); el = rp.color_ramp.elements
    el[0].position = .38; el[0].color = (*(v * .78 for v in base), 1); el[1].position = .68; el[1].color = (*(min(1, v * 1.2) for v in base), 1)
    t.links.new(nz.outputs[0], rp.inputs[0]); t.links.new(rp.outputs[0], em.inputs[0]); t.links.new(em.outputs[0], o.inputs[0])
    mesh('isle', vs, fs, m)
near = {'morning': '#56727f', 'evening': '#3d3453'}[TOD]; far = P['haze']
if TALL:
    island(-12, 420, 70, 17, near, 3); island(60, 800, 150, 34, far, 5)
else:
    island(35, 420, 90, 20, near, 3); island(215, 800, 210, 38, far, 5)

# the cabin wall with a rounded window
paint = mat('cabin', srgb('#efe8d8'), .4); grain_bump(paint, 14, .09, .01, 2)
def rounded(cx, cz, w, h, rad, n=24):
    pts = []
    for (sx, sz, a0) in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for k in range(n + 1):
            a = math.radians(a0 + 90 * k / n)
            pts.append((cx + sx * (w / 2 - rad) + rad * math.cos(a), cz + sz * (h / 2 - rad) + rad * math.sin(a)))
    return pts
if TALL: WX, WW, WH, CZ2 = 0, 1.22, 1.50, 1.42
else: WX, WW, WH, CZ2 = .50, 1.68, 1.24, 1.52
def ring(name, inner, outer, y0, y1, m, bevel):
    n = len(inner); vs = []
    for y in (y0, y1):
        vs += [(x, y, z) for x, z in inner] + [(x, y, z) for x, z in outer]
    fs = []
    for i in range(n):
        j = (i + 1) % n
        fs += [(i, j, n + j, n + i), (2 * n + i, 3 * n + i, 3 * n + j, 2 * n + j), (i, 2 * n + i, 2 * n + j, j), (n + i, n + j, 3 * n + j, 3 * n + i)]
    o = mesh(name, vs, fs, m, smooth=True)
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
    o.data.set_sharp_from_angle(angle=math.radians(40))
    if bevel:
        md = o.modifiers.new('b', 'BEVEL'); md.width = bevel; md.segments = 4; md.limit_method = 'ANGLE'
    return o
hole = rounded(WX, CZ2, WW, WH, .24)
def radial(pts, R=12):
    out = []
    for x, z in pts:
        dx, dz = x - WX, z - CZ2; d = math.hypot(dx, dz); out.append((WX + dx / d * R, CZ2 + dz / d * R))
    return out
ring('wall', hole, radial(hole), 0, .16, paint, 0)
ring('reveal', rounded(WX, CZ2, WW - .09, WH - .09, .2), rounded(WX, CZ2, WW + .02, WH + .02, .25), -.012, .15, paint, .012)
brass = mat('brass', srgb('#c9a268'), .3, 1.0); grain_bump(brass, 120, .08, .002)
ring('frame', rounded(WX, CZ2, WW - .10, WH - .10, .195), rounded(WX, CZ2, WW + .03, WH + .03, .255), -.04, .0, brass, .014)
rubber = mat('rubber', (.012, .012, .012), .5)
ring('seal', rounded(WX, CZ2, WW - .13, WH - .13, .18), rounded(WX, CZ2, WW - .09, WH - .09, .2), -.018, .02, rubber, .006)
for i in range(16):
    pts = rounded(WX, CZ2, WW - .035, WH - .035, .225, 60); p = pts[int((i + .5) * len(pts) / 16) % len(pts)]
    lathe('screw', [(0, 0), (.014, 0), (.012, .006), (.006, .009), (0, .0095)], brass, (p[0], -.04, p[1]), 24, (math.pi / 2, 0, 0))

# sill
oak = wood('oak', '#b98755', '#6a4424', 11, .34, 13, coat=.35)
SZ = CZ2 - WH / 2 - .085
box('sill', (WW + .16, .34, .05), (WX, -.17, SZ - .025), oak, .012)
box('rail2', (WW + .16, .03, .03), (WX, -.34, SZ + .002), brass, .012)
# enamel mug
enamel = mat('enamel', srgb('#f4f1e8'), .14, Coat_Weight=.6, Coat_Roughness=.05)
blue = mat('blue', srgb('#1f3a66'), .16, Coat_Weight=.6)
MX = WX + (WW * .27)
lathe('mug', [(0, .001), (.052, .001), (.058, .01), (.06, .105), (.061, .111), (.056, .112), (.054, .105), (.052, .016), (0, .012)], enamel, (MX, -.19, SZ))
lathe('rim', [(.0565, .108), (.0625, .110), (.0615, .116), (.056, .114), (.0565, .108)], blue, (MX, -.19, SZ))
tube('handle', [(MX + .056, -.19, SZ + .09), (MX + .10, -.19, SZ + .082), (MX + .098, -.19, SZ + .038), (MX + .057, -.19, SZ + .026)], .0085, enamel)
lathe('tea', [(0, .086), (.0535, .086)], mat('tea', srgb('#7a3f14'), .08), (MX, -.19, SZ))
# ticket stubs
tick = mat('ticket', srgb('#f1d9a2'), .7); grain_bump(tick, 200, .2, .001)
red = mat('red', srgb('#a8432f'), .7)
TX = WX - WW * .22
box('ticket', (.27, .125, .002), (TX, -.22, SZ + .002), tick, .0005, rot=(0, 0, .24))
box('band', (.044, .126, .0007), (TX - .062, -.235, SZ + .0032), red, 0, rot=(0, 0, .24))

sun((-SD.x * .2 - .55, -.62, -.5) if TOD == 'evening' else (-SD.x, -SD.y, -SD.z - .25), P['ss'], P['sc'], 1.2)
area((-2.6, -2.2, 2.6), (WX, 0, 1.2), 1.6, P['ip'], P['inside'])
area((2.8, -2.6, 1.4), (WX, 0, 1.2), 2.4, P['ip'] * .35, P['inside'])

if TALL: camera((0, -4.3, 1.72), (0, 0, 1.42), 56, 5.6, (WX, 0, 1.3), shift=(0, -.035))
else: camera((-.02, -3.6, 1.66), (-.02, 0, 1.45), 44, 5.6, (MX, -.19, SZ), shift=(0, -.01))
render('ferry-%s-%s' % (MODE, TOD))
