"""Paint shop: a whitewashed room, morning sun, six paint chips standing in an oak rail."""
import json
from lib import *
random.seed(4)
sc = scene(view='Standard', exposure=0.32)
world(srgb('#dfe6ee'), .55)
TALL = MODE == 'tall'

wall = mat('wall', (.8, .8, .8), .92); grain_bump(wall, 38, .35, .006, 8)
oak = wood('oak', '#d3ab7b', '#8a6038', 3, .42, 14, coat=.15)
floor = wood('floor', '#b98f63', '#75502f', 9, .5, 10)
white = mat('white', (.78, .76, .72), .6)

box('wall', (14, .2, 9), (0, .1, 2), wall, 0)
for i in range(16):
    box('plank%d' % i, (14, .24, .05), (random.uniform(-.3, .3), -.12 - i * .245, -.03), floor, .004)
box('skirt', (14, .03, .13), (0, -.015, .065), wall, .006)

# the table against the wall
TZ = .62
for i, (y, d) in enumerate([(-.16, .30), (-.465, .30)]):
    box('top%d' % i, (6, d, .045), (0, y, TZ - .0225), oak, .006, uvoff=(.13 * i, .4 * i))
box('apron', (5.6, .03, .10), (0, -.58, TZ - .095), oak, .005)

# six chips standing in a rail
COLOURS = [('Chalk', '#e9e4d8'), ('Butter', '#f0d692'), ('Clay', '#cf8a69'), ('Sage', '#a9b59a'), ('Harbour', '#7f9db0'), ('Fig', '#8c5f66')]
RY = -.47; CW, CH = .175, .27
step = .19 if TALL else .215
x0 = -step * 2.5 if TALL else -.83
card = mat('card', srgb('#f6f3ec'), .75); grain_bump(card, 260, .25, .001)
box('rail', (step * 6 + .06, .085, .05), (x0 + step * 2.5, RY, TZ + .025), oak, .008)
spots = []
for i, (name, hexv) in enumerate(COLOURS):
    x = x0 + i * step; tilt = -.16; cz = TZ + .03 + CH / 2
    paint = mat('p' + name, srgb(hexv), .78); grain_bump(paint, 300, .2, .001)
    lean = random.uniform(-.015, .015)
    box('card%d' % i, (CW, .006, CH), (x, RY + .006, cz), card, .002, rot=(tilt, lean, 0))
    box('paint%d' % i, (CW - .022, .002, CH - .085), (x - lean * .03, RY + .0015 - math.sin(tilt) * -.028, cz + .03), paint, .0008, rot=(tilt, lean, 0))
    spots.append({'name': name, 'hex': hexv, 'pts': [(x - CW / 2, RY, TZ + .05), (x + CW / 2, RY, TZ + CH + .02)]})

# vase with eucalyptus
VX = .38 if TALL else 1.12; VY = -.27
clay = mat('clay', srgb('#e6ddd0'), .38, Coat_Weight=.3, Coat_Roughness=.15); grain_bump(clay, 90, .12, .002)
lathe('vase', [(0, 0), (.07, 0), (.085, .012), (.135, .09), (.15, .17), (.125, .27), (.062, .35), (.048, .40), (.058, .43), (.05, .432), (.04, .40)], clay, (VX, VY, TZ), 128, sub=2)
stem = mat('stem', srgb('#6d5a40'), .7)
leafm = [mat('leaf%d' % i, srgb(c), .55) for i, c in enumerate(['#6f8468', '#8b9d83', '#5d7257'])]
for m in leafm: grain_bump(m, 70, .2, .002)
def leaf(c, r, m):
    n = 20; vs = [(0, 0, 0)]
    for k in range(n):
        a = 2 * math.pi * k / n; vs.append((math.cos(a) * r, math.sin(a) * r * .86, (math.cos(a) * r) ** 2 * 2.2 + (math.sin(a) * r) ** 2 * 1.2))
    o = mesh('leaf', vs, [(0, k + 1, (k + 1) % n + 1) for k in range(n)], m, smooth=True)
    o.location = c; o.rotation_euler = (random.uniform(.5, 1.5), random.uniform(-.7, .7), random.uniform(-1.2, 1.2))
    md = o.modifiers.new('s', 'SOLIDIFY'); md.thickness = .0012
for s, (dx, h, dy) in enumerate([(-.3, .62, -.05), (.05, .82, .02), (.27, .55, -.07), (-.12, .48, -.12), (.17, .70, .05)]):
    p0 = Vector((VX, VY, TZ + .38)); p3 = p0 + Vector((dx, dy, h)); p1 = p0 + Vector((dx * .15, dy * .3, h * .55))
    tube('stem%d' % s, [p0, p1, p3], .0038, stem, taper=[1, .8, .35])
    for k in range(16):
        t = .2 + .8 * k / 15
        q = p0.lerp(p1, t * 2) if t < .5 else p1.lerp(p3, t * 2 - 1)
        side = 1 if k % 2 else -1
        leaf(q + Vector((side * .032, random.uniform(-.03, .02), random.uniform(-.015, .02))), .036 - .016 * t + random.uniform(-.004, .006), random.choice(leafm))

# books and a brush
BX = -.60 if TALL else -1.32
for i, (c, w, d, h, a) in enumerate([('#b7542f', .30, .22, .045, .05), ('#e8dfc9', .27, .20, .038, -.08)]):
    z = TZ + sum([.045, .038][:i]) + h / 2
    if TALL: continue
    box('pages%d' % i, (w - .012, d - .012, h - .012), (BX + .004, -.24, z), white, .002, rot=(0, 0, a))
    for dz in (h / 2 - .004, -h / 2 + .004):
        box('cov%d' % i, (w, d, .008), (BX, -.24, z + dz), mat('c%d%f' % (i, dz), srgb(c), .65), .003, rot=(0, 0, a))
    box('spine%d' % i, (w, .012, h), (BX + math.sin(a) * d / 2, -.24 - math.cos(a) * d / 2, z), mat('sp%d' % i, srgb(c), .65), .005, rot=(0, 0, a))

# window light: sun through a frame that is out of shot
SUN = Vector((.62, .55, -.56)).normalized()
def gobo():
    target = Vector((-.95, 0, 1.55) if not TALL else (-.1, 0, 1.55)); c = target - SUN * 3.2
    hw, hh = .50, .72
    frame = [(-hw - 1.6, 0, 3.2, 4.6), (hw + 1.6, 0, 3.2, 4.6)]
    black = mat('gobo', (0, 0, 0), 1)
    ax = Vector((-SUN.y, SUN.x, 0)).normalized(); up = ax.cross(SUN).normalized()
    if up.z < 0: up = -up
    def panel(u, v, w, h):
        pts = [c + ax * (u + du * w / 2) + up * (v + dv * h / 2) for du, dv in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        o = mesh('g', pts, [(0, 1, 2, 3)], black); o.visible_camera = False; o.visible_diffuse = False; o.visible_glossy = False
    panel(-hw - 2, 0, 4, 8); panel(hw + 2, 0, 4, 8); panel(0, hh + 2, hw * 2, 4); panel(0, -hh - 2, hw * 2, 4)
    panel(0, .06, .05, hh * 2); panel(0, .16, hw * 2, .05)
gobo()
sun(SUN, 2.0, (1, .9, .76), 1.1)
area((-2.6, -2.4, 2.2), (0, 0, 1), 2.2, 26, (.86, .91, 1))
area((2.2, -2.8, 2.6), (0, 0, 1), 2.6, 14, (1, .96, .9))

if TALL:
    camera((0, -4.6, 1.55), (0, 0, 1.55), 46, 2.8, (0, RY, .8), shift=(0, .055))
else:
    camera((0, -4.0, 1.45), (0, 0, 1.45), 42, 3.2, (0, RY, .8), shift=(0, -.052))
boxes = []
for s in spots:
    a, b = project(s['pts']); boxes.append({'name': s['name'], 'hex': s['hex'], 'box': [a[0], b[1], b[0] - a[0], a[1] - b[1]]})
json.dump(boxes, open(os.path.join(OUT, 'paint-%s.json' % MODE), 'w'))
render('paint-' + MODE)

# mask: the wall and skirting in white, everything else black
def flat(v):
    m = bpy.data.materials.new('f'); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
    o = t.nodes.new('ShaderNodeOutputMaterial'); e = t.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (v, v, v, 1)
    t.links.new(e.outputs[0], o.inputs[0]); return m
on, off = flat(1), flat(0)
for o in list(sc.objects):
    if o.type == 'LIGHT': bpy.data.objects.remove(o); continue
    if o.type == 'MESH' and o.name.startswith('g'): 
        if not o.visible_camera: bpy.data.objects.remove(o); continue
    if o.type in ('MESH', 'CURVE'):
        o.data.materials.clear(); o.data.materials.append(on if o.name in ('wall', 'skirt') else off)
world((0, 0, 0), 0); sc.cycles.samples = 24; sc.cycles.use_denoising = False; sc.view_settings.exposure = 0
render('paint-%s-mask' % MODE)
