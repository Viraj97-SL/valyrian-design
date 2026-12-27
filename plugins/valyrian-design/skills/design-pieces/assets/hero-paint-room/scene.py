"""Limewell Paint: a whitewashed room in morning sun, six cards on an oak shelf.

The wall is rendered twice, black and white. Light adds up, so for any paint colour
    picture = black + (white - black) * colour / white_albedo      (in linear light)
which repaints the wall AND everything its colour bounces on to: the shelf, the vase, the cards.
The cards are rendered white and tinted by the page, so a client's own colours need no new render.
To change the props or the room, edit this file and run it twice:  wide, then tall."""
import json, math, random
import numpy as np
from scene_lib import *
from mathutils import Vector
random.seed(4)
TALL = MODE == 'tall'
ALBEDO = .8
sc = scene(view='Standard', exposure=opt('exposure', 0.18))
sc.render.film_transparent = False
world(srgb('#dfe6ee'), .55)

wall = mat('wall', (ALBEDO,) * 3, .92); grain_bump(wall, 38, .35, .006, 8)
oak = wood('oak', '#d3ab7b', '#8a6038', 3, .42, 14, coat=.15, swirl=2.2)
floor = wood('floor', '#b98f63', '#75502f', 9, .5, 10, swirl=1.4)
white = mat('white', (.78, .76, .72), .6)
box('wall', (14, .2, 9), (0, .1, 2), wall, 0)
for i in range(16):
    box('plank%d' % i, (14, .24, .05), (random.uniform(-.3, .3), -.12 - i * .245, -.03), floor, .004)
box('skirt', (14, .03, .13), (0, -.015, .065), wall, .006)

TZ = .62
for i, (y, d) in enumerate([(-.16, .30), (-.465, .30)]):
    box('top%d' % i, (6, d, .045), (0, y, TZ - .0225), oak, .006, uvoff=(.13 * i, .4 * i))
if TALL: box('apron', (5.6, .03, .52), (0, -.60, TZ - .31), oak, .006)
else: box('apron', (5.6, .03, .10), (0, -.58, TZ - .095), oak, .005)

card = mat('card', srgb('#f6f3ec'), .75); grain_bump(card, 260, .25, .001)
blank = mat('blank', (ALBEDO,) * 3, .78); grain_bump(blank, 300, .2, .001)
brass = mat('brass', srgb('#cfa862'), .3, 1.0)
RY = -.47
if TALL:
    CW, CH, FOOT = .34, .40, .075
    places = [(-.40 + .40 * i, RY, TZ + .05, -.14) for i in range(3)] + [(-.40 + .40 * i, -.628, TZ - .50, 0) for i in range(3)]
    box('rail', (1.26, .085, .05), (0, RY, TZ + .025), oak, .008)
else:
    CW, CH, FOOT = .19, .29, .06
    places = [(-.87 + .228 * i, RY, TZ + .03, -.16) for i in range(6)]
    box('rail', (1.40, .085, .05), (-.87 + .228 * 2.5, RY, TZ + .025), oak, .008)
quads = []
for i, (x, y, z, tilt) in enumerate(places):
    cz = z + CH / 2
    c = box('card%d' % i, (CW, .006, CH), (x, y + .006, cz), card, .002, rot=(tilt, 0, 0))
    pw, ph = CW - .024, CH - FOOT - .014
    off = (FOOT - .014) / 2 + .002
    p = box('paint%d' % i, (pw, .0012, ph), (x, y + .006 + off * -math.sin(tilt) - .0042 * math.cos(tilt), cz + off * math.cos(tilt)), blank, 0, rot=(tilt, 0, 0))
    if TALL and i > 2:
        lathe('pin', [(0, 0), (.013, 0), (.011, .007), (0, .009)], brass, (x, y - .004, z + CH - .02), 32, (math.pi / 2, 0, 0))
    bpy.context.view_layer.update()
    quads.append([p.matrix_world @ Vector((sx * pw / 2, -.0007, sz * ph / 2)) for sx, sz in ((-1, 1), (1, 1), (1, -1), (-1, -1))])

VX = .56 if TALL else 1.12; VY = -.22
clay = mat('clay', srgb('#e6ddd0'), .38, Coat_Weight=.3, Coat_Roughness=.15); grain_bump(clay, 90, .12, .002)
lathe('vase', [(0, 0), (.07, 0), (.088, .012), (.122, .05), (.145, .11), (.15, .17), (.138, .23), (.11, .29), (.075, .335), (.053, .37), (.048, .40), (.056, .428), (.05, .433), (.041, .41)], clay, (VX, VY, TZ), 128, sub=2)
stem = mat('stem', srgb('#6d5a40'), .7)
leafm = [mat('leaf%d' % i, srgb(c), .55) for i, c in enumerate(['#6f8468', '#8b9d83', '#5d7257'])]
for m in leafm: grain_bump(m, 70, .2, .002)
def leaf(c, r, m):
    n = 20; vs = [(0, 0, 0)]
    for k in range(n):
        a = 2 * math.pi * k / n; vs.append((math.cos(a) * r, math.sin(a) * r * .86, (math.cos(a) * r) ** 2 * 2.2 + (math.sin(a) * r) ** 2 * 1.2))
    o = mesh('leaf', vs, [(0, k + 1, (k + 1) % n + 1) for k in range(n)], m, smooth=True)
    o.location = c; o.rotation_euler = (random.uniform(.5, 1.5), random.uniform(-.7, .7), random.uniform(-1.2, 1.2))
    o.modifiers.new('s', 'SOLIDIFY').thickness = .0012
tall_h = 1.12 if TALL else 1.0
for s, (dx, h, dy) in enumerate([(-.3, .62, -.05), (.05, .82, .02), (.27, .55, -.07), (-.12, .48, -.12), (.17, .70, .05)]):
    p0 = Vector((VX, VY, TZ + .38)); p3 = p0 + Vector((dx, dy, h * tall_h)); p1 = p0 + Vector((dx * .15, dy * .3, h * .55))
    tube('stem%d' % s, [p0, p1, p3], .0038, stem, taper=[1, .8, .35])
    for k in range(16):
        t = .2 + .8 * k / 15
        q = p0.lerp(p1, t * 2) if t < .5 else p1.lerp(p3, t * 2 - 1)
        leaf(q + Vector(((1 if k % 2 else -1) * .032, random.uniform(-.03, .02), random.uniform(-.015, .02))), .036 - .016 * t + random.uniform(-.004, .006), random.choice(leafm))
if not TALL:
    for i, (c, w, d, h, a) in enumerate([('#b7542f', .30, .22, .045, .05), ('#e8dfc9', .27, .20, .038, -.08)]):
        z = TZ + sum([.045, .038][:i]) + h / 2; BX = -1.33
        box('pages%d' % i, (w - .012, d - .012, h - .012), (BX + .004, -.24, z), white, .002, rot=(0, 0, a))
        cloth = mat('cloth%d' % i, srgb(c), .65)
        for dz in (h / 2 - .004, -h / 2 + .004): box('cover', (w, d, .008), (BX, -.24, z + dz), cloth, .003, rot=(0, 0, a))
        box('spine%d' % i, (w, .012, h), (BX + math.sin(a) * d / 2, -.24 - math.cos(a) * d / 2, z), cloth, .005, rot=(0, 0, a))

# morning sun through a window that is out of the picture
SUN = Vector((.62, .55, -.56)).normalized()
def window_frame():
    c = Vector((-.1, 0, 2.0) if TALL else (-.95, 0, 1.55)) - SUN * 3.2
    hw, hh = (.6, .85) if TALL else (.50, .72)
    black = mat('gobo', (0, 0, 0), 1)
    ax = Vector((-SUN.y, SUN.x, 0)).normalized(); up = ax.cross(SUN).normalized()
    if up.z < 0: up = -up
    def panel(u, v, w, h):
        o = mesh('gobo', [c + ax * (u + du * w / 2) + up * (v + dv * h / 2) for du, dv in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(0, 1, 2, 3)], black)
        o.visible_camera = o.visible_diffuse = o.visible_glossy = False
    panel(-hw - 2, 0, 4, 8); panel(hw + 2, 0, 4, 8); panel(0, hh + 2, hw * 2, 4); panel(0, -hh - 2, hw * 2, 4)
    panel(0, .06, .05, hh * 2); panel(0, .16, hw * 2, .05)
window_frame()
sun(SUN, 2.0, (1, .9, .76), 1.1)
area((-2.6, -2.4, 2.2), (0, 0, 1), 2.2, 26, (.86, .91, 1))
area((2.2, -2.8, 2.6), (0, 0, 1), 2.6, 14, (1, .96, .9))

if TALL: camera((0, -4.6, 1.56), (0, 0, 1.56), 46, 3.2, (0, RY, .8))
else: camera((0, -4.0, 1.45), (0, 0, 1.45), 42, 3.2, (0, RY, .8), shift=(0, -.052))

suffix = '-t' if TALL else ''
geo = {'quads': [project(q) for q in quads]}
for k, a in ((0, 0.0), (1, ALBEDO)):
    wall.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (a, a, a, 1)
    render('w%d%s' % (k, suffix))
json.dump(geo, open(os.path.join(OUT, 'geo%s.json' % suffix), 'w'))

# pictures the piece loads: black wall, white wall, and the default colour ready for the first paint
from PIL import Image
lin = lambda x: np.where(x <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4)
enc = lambda x: np.where(x <= .0031308, x * 12.92, 1.055 * np.maximum(x, 0) ** (1 / 2.4) - .055)
read = lambda n: np.asarray(Image.open(os.path.join(OUT, n + '.png')).convert('RGB'), np.float32) / 255
a, b = read('w0' + suffix), read('w1' + suffix)
k = lin(np.array([int('a9b59a'[i:i + 2], 16) / 255 for i in (0, 2, 4)])) / ALBEDO
out = enc(np.clip(lin(a) + (lin(b) - lin(a)) * k, 0, 1))
Image.fromarray((out * 255 + .5).astype(np.uint8)).save(os.path.join(HERE, 'sage%s.webp' % suffix), 'WEBP', quality=80, method=6)
for n in ('w0', 'w1'): webp(n + suffix, n + suffix, 76)
print('clipped', float((b.max(axis=2) > .996).mean()), 'p99.9', float(np.quantile(b, .999)))
