"""Skerrow Ferries: a saloon window on four crossings.

Two layers for each sailing, so the sea can rise and fall behind a still cabin:
  view-<time>   what is outside (sky, sea, two islands, a lighthouse), cropped to the window
  cabin-<time>  the wall, frame, sill, mug and ticket, with the window left transparent
Run for each time and shape:  python scene.py OUT wide --time morning   (noon, afternoon, evening)
Add --views to render only what is outside.
To change the coast or the cabin, edit this file."""
import json, math
import numpy as np
from scene_lib import *
from mathutils import Vector
random.seed(7)
TOD = argv[argv.index('--time') + 1] if '--time' in argv else 'morning'
TALL = MODE == 'tall'
sc = scene(view='AgX', look='AgX - Medium High Contrast', exposure={'morning': .45, 'noon': .35, 'afternoon': .2, 'evening': 0.0}[TOD])

P = {'morning': dict(zen='#5f93c9', hor='#e9ddcf', sun=(.55, .83, .12), sc=(1, .86, .66), ss=2.6, cloud='#fff6ea', sea='#0e3a48', haze='#a9bccb', inside=(.9, .93, 1), ip=26, rock='#54695a', side=(.85, .1, -.35), side_s=2.0, cover=(.47, .74)),
     'noon': dict(zen='#2f72c4', hor='#cfe4f2', sun=(.2, .7, .68), sc=(1, .97, .92), ss=3.4, cloud='#ffffff', sea='#0a4a63', haze='#a7c6de', inside=(.96, .98, 1), ip=34, rock='#5f7446', side=(.45, .25, -.85), side_s=3.6, cover=(.54, .76)),
     'afternoon': dict(zen='#4f7fb8', hor='#f3d9a8', sun=(-.5, .83, .2), sc=(1, .73, .42), ss=3.2, cloud='#ffe9c4', sea='#123b4c', haze='#c4b39c', inside=(1, .88, .7), ip=22, rock='#7a6a3c', side=(-.9, .15, -.32), side_s=3.4, cover=(.48, .74)),
     'evening': dict(zen='#36508a', hor='#f2a466', sun=(-.35, .93, .055), sc=(1, .52, .22), ss=3.0, cloud='#f7b58c', sea='#122a3d', haze='#8d7590', inside=(1, .72, .48), ip=16, rock='#3a3040', side=(-.95, .1, -.14), side_s=2.2, cover=(.47, .74))}[TOD]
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
mr = N('ShaderNodeMapRange'); mr.inputs[1].default_value, mr.inputs[2].default_value = P['cover']; nt.links.new(no.outputs[0], mr.inputs[0])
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

# two islands with slopes, paler with distance, and a lighthouse on the near headland
def fbm(x, y, seed):
    g = np.random.default_rng(seed); out = 0
    for f, amp in ((3, .5), (7, .28), (16, .13), (37, .07), (80, .035)):
        t = g.random((f + 3, f + 3))
        u = np.clip((x + 1) / 2 * f, 0, f - 1e-6); v = np.clip((y + 1) / 2 * f, 0, f - 1e-6)
        i, j = u.astype(int), v.astype(int); a, b = u - i, v - j; a, b = a * a * (3 - 2 * a), b * b * (3 - 2 * b)
        out = out + amp * ((t[i, j] * (1 - a) + t[i + 1, j] * a) * (1 - b) + (t[i, j + 1] * (1 - a) + t[i + 1, j + 1] * a) * b)
    return out

def land(name, haze):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; N = t.nodes.new
    bs = t.nodes['Principled BSDF']; out = t.nodes['Material Output']
    geo = N('ShaderNodeNewGeometry'); sp = N('ShaderNodeSeparateXYZ'); t.links.new(geo.outputs['Normal'], sp.inputs[0])
    no = N('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = .12; no.inputs['Detail'].default_value = 10; t.links.new(geo.outputs['Position'], no.inputs['Vector'])
    add = N('ShaderNodeMath'); add.operation = 'MULTIPLY_ADD'; add.inputs[1].default_value = 1.6; t.links.new(no.outputs[0], add.inputs[0]); t.links.new(sp.outputs['Z'], add.inputs[2])
    rp = N('ShaderNodeValToRGB'); e = rp.color_ramp.elements
    e[0].position = .50; e[0].color = (*srgb('#6f665c'), 1); e[1].position = .72; e[1].color = (*srgb(P['rock']), 1)
    half = N('ShaderNodeMath'); half.operation = 'MULTIPLY'; half.inputs[1].default_value = .5; t.links.new(add.outputs[0], half.inputs[0])
    t.links.new(half.outputs[0], rp.inputs[0]); t.links.new(rp.outputs[0], bs.inputs['Base Color'])
    bs.inputs['Roughness'].default_value = .95
    bp = N('ShaderNodeBump'); bp.inputs['Distance'].default_value = 2.5; bp.inputs['Strength'].default_value = .7; t.links.new(no.outputs[0], bp.inputs['Height']); t.links.new(bp.outputs[0], bs.inputs['Normal'])
    em = N('ShaderNodeEmission'); em.inputs[0].default_value = (*srgb(P['haze']), 1); mx = N('ShaderNodeMixShader'); mx.inputs[0].default_value = haze
    t.links.new(bs.outputs[0], mx.inputs[1]); t.links.new(em.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], out.inputs[0])
    return m

def island(cx, cy, w, depth, h, haze, seed):
    nx, ny = 260, 90
    x = np.linspace(-1, 1, nx); y = np.linspace(-1, 1, ny); X, Y = np.meshgrid(x, y, indexing='ij')
    n = fbm(X, Y, seed)
    dome = np.clip(1 - (X * X + Y * Y), 0, 1) ** .75
    Z = SEA - 1.2 + h * dome * np.clip((n - .22) * 1.9, .42, 1.25) + 3.6 * np.clip(dome * 6, 0, 1)
    verts = np.stack([cx + X * w, cy + Y * depth, Z], -1).reshape(-1, 3).tolist()
    faces = [(i * ny + j, (i + 1) * ny + j, (i + 1) * ny + j + 1, i * ny + j + 1) for i in range(nx - 1) for j in range(ny - 1)]
    mesh('isle%d' % seed, verts, faces, land('land%d' % seed, haze), smooth=True)

def lighthouse(x, y, s):
    white_ = mat('tower', srgb('#f1eee6'), .6); red_ = mat('cap', srgb('#9c3326'), .5); dark_ = mat('gallery', srgb('#2a2c30'), .5)
    mound = [(9 * s, -1.0), (7.4 * s, 1.0 * s), (4.6 * s, 2.6 * s), (0, 3.0 * s)]
    lathe('rock', mound, mat('skerry', srgb('#4c463f'), .95), (x, y, SEA), 24)
    z = SEA + 2.6 * s
    lathe('tower', [(2.5 * s, 0), (1.55 * s, 13 * s), (0, 13 * s)], white_, (x, y, z), 32)
    lathe('gallery', [(2.2 * s, 0), (2.2 * s, .8 * s), (0, .8 * s)], dark_, (x, y, z + 13 * s), 32)
    lamp = mat('lamp', srgb('#ffe2a0'), .2, Emission_Color=(*srgb('#ffd27a'), 1), Emission_Strength=(6 if TOD == 'evening' else .3))
    lathe('lantern', [(1.15 * s, 0), (1.15 * s, 2.0 * s), (0, 2.0 * s)], lamp, (x, y, z + 13.8 * s), 24)
    lathe('roof', [(1.6 * s, 0), (.9 * s, .9 * s), (0, 1.6 * s)], red_, (x, y, z + 15.8 * s), 24)

if TALL:
    island(-14, 430, 52, 45, 22, .22 if TOD != 'noon' else .14, 3); island(55, 900, 190, 120, 62, .68, 5); lighthouse(31, 395, 1.0)
else:
    island(15, 430, 92, 60, 30, .22 if TOD != 'noon' else .14, 3); island(230, 900, 270, 150, 72, .68, 5); lighthouse(122, 395, 1.15)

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

inside_sun = sun((-SD.x * .2 - .55, -.62, -.5) if TOD == 'evening' else (-SD.x, -abs(SD.y), -SD.z - .25), P['ss'], P['sc'], 1.2)
lamps = [inside_sun, area((-2.6, -2.2, 2.6), (WX, 0, 1.2), 1.6, P['ip'], P['inside']), area((2.8, -2.6, 1.4), (WX, 0, 1.2), 2.4, P['ip'] * .35, P['inside'])]
if TALL: camera((0, -4.3, 1.72), (0, 0, 1.42), 56, 5.6, (WX, 0, 1.3), shift=(0, -.035))
else: camera((-.02, -3.6, 1.66), (-.02, 0, 1.45), 44, 5.6, (MX, -.19, SZ), shift=(0, -.01))
suffix = TOD + ('-t' if TALL else '')
pts = project([(x, .0, z) for x, z in rounded(WX, CZ2, WW, WH, .24)])
x0, x1 = min(p[0] for p in pts) - .006, max(p[0] for p in pts) + .006
y0, y1 = min(p[1] for p in pts) - .014, max(p[1] for p in pts) + .014
json.dump({'window': [x0, y0, x1, y1]}, open(os.path.join(OUT, 'geo%s.json' % ('-t' if TALL else '')), 'w'))
OUTSIDE = [o for o in sc.objects if o.name != 'seal' and o.name.startswith(('sea', 'farsea', 'isle', 'rock', 'tower', 'gallery', 'lantern', 'roof'))]
CABIN = [o for o in sc.objects if o not in OUTSIDE and o.type in ('MESH', 'CURVE')]

# pass 1: the cabin, with the outside lighting it but unseen
for o in OUTSIDE: o.visible_camera = False
sc.render.film_transparent = True
if '--views' not in argv: render('cabin-' + suffix)
# pass 2: the view, without the cabin, only as large as the window
for o in OUTSIDE: o.visible_camera = True
for o in CABIN + lamps: o.hide_render = True
sun(P['side'], P['side_s'], P['sc'], 2)
sc.render.film_transparent = False; sc.camera.data.dof.use_dof = False
r = sc.render; r.use_border = True; r.use_crop_to_border = True
r.border_min_x, r.border_max_x = x0, x1; r.border_min_y, r.border_max_y = 1 - y1, 1 - y0
render('view-' + suffix)
if '--views' not in argv: webp('cabin-' + suffix, 'cabin-' + suffix, 82)
webp('view-' + suffix, 'view-' + suffix, 80)
