"""Joiner: a beech bench seen from above, a drawing sheet for the headline, five tools."""
import json
from lib import *
from mathutils import Matrix
random.seed(8)
TALL = MODE == 'tall'
sc = scene(view='AgX', look='AgX - Medium High Contrast', exposure=0.4)
world(srgb('#d5dde8'), .5)
beech = wood('beech', '#e2bd8e', '#b4875a', 31, .46, 11, coat=.12, swirl=.9)
rose = wood('rose', '#7d3f22', '#2f160c', 8, .26, 16, coat=.5)
ash = wood('ashh', '#d2a466', '#8d5e30', 17, .3, 18, coat=.4)
box4 = wood('boxwood', '#eac56f', '#c4953f', 4, .3, 20, coat=.45)
steel = mat('steel', srgb('#b9bcc0'), .24, 1.0); grain_bump(steel, 30, .12, .002, 4, (.3, 9, 1))
dark = mat('dark', srgb('#4a4c52'), .42, 1.0); grain_bump(dark, 90, .2, .001)
brass = mat('brass', srgb('#d4ab63'), .27, 1.0); grain_bump(brass, 140, .1, .001)
ink = mat('ink', srgb('#2a2118'), .6)
paper = mat('paper', srgb('#fffdf6'), .88); grain_bump(paper, 130, .3, .0015)

for i in range(14):
    box('plank%d' % i, (5, .197, .08), (random.uniform(-.3, .3), -1.3 + i * .2, -.04), beech, .004, uvoff=(random.random(), i * .37))
if TALL: box('sheet', (.90, .80, .003), (0, .62, .002), paper, .001, rot=(0, 0, .012))
else: box('sheet', (.80, .92, .003), (-.47, .02, .002), paper, .001, rot=(0, 0, .022))

def place(objs, x, y, a):
    M = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(a, 4, 'Z')
    bpy.context.view_layer.update()
    for o in objs: o.matrix_world = M @ o.matrix_world
def built(fn):
    before = set(sc.collection.objects); fn(); return [o for o in sc.collection.objects if o not in before]

def mallet():
    # head: a wedge of beech-dark timber with slightly splayed striking faces
    prism('mhead', [(-.072, -.052), (.072, -.052), (.083, .052), (-.083, .052)], .082, ash, (0, .15, .004), .012)
    lathe('mhandle', [(0, 0), (.022, 0), (.028, .012), (.026, .05), (.018, .16), (.02, .25), (0, .25)], rose, (0, -.165, .033), 48, (-math.pi / 2, 0, 0))
    box('mwedge', (.034, .011, .004), (0, .2, .087), rose, .001)
def chisel():
    prism('blade', [(-.020, -.17), (.020, -.17), (.017, .0), (-.017, .0)], .009, steel, (0, 0, .008), .003)
    lathe('neck', [(0, 0), (.009, 0), (.010, .03), (.018, .04), (.019, .046)], steel, (0, -.004, .016), 40, (-math.pi / 2, 0, 0))
    lathe('ferrule', [(0, 0), (.0195, 0), (.0195, .028), (0, .028)], brass, (0, .040, .019), 48, (-math.pi / 2, 0, 0))
    lathe('grip', [(0, 0), (.018, 0), (.022, .04), (.026, .10), (.022, .14), (.012, .152), (0, .154)], ash, (0, .068, .022), 48, (-math.pi / 2, 0, 0))
def square():
    box('stock', (.055, .25, .028), (-.09, 0, .016), rose, .004)
    box('face', (.006, .25, .030), (-.061, 0, .016), brass, .0015)
    box('sblade', (.27, .048, .003), (.072, .10, .019), steel, .0006)
    for dy in (.085, .118):
        lathe('rivet', [(0, 0), (.0065, 0), (.005, .003), (0, .0034)], brass, (-.09, dy, .030), 24)
    for k in range(26):
        box('tick', (.0012, .014 if k % 5 == 0 else .008, .0004), (-.045 + k * .0095, .12 - (.0 if k % 5 == 0 else -.003), .0208), ink, 0)
def rule():
    for i, (dy, a) in enumerate([(0, 0), (.040, .035)]):
        z = .007 + i * .011
        box('leg%d' % i, (.40, .034, .010), (0, dy, z), box4, .0012, rot=(0, 0, a))
        for k in range(61):
            x = -.18 + k * .006; L = .014 if k % 10 == 0 else (.010 if k % 5 == 0 else .006)
            box('t', (.0009, L, .0003), (x * math.cos(a), dy + x * math.sin(a) - (.017 - L / 2) * math.cos(a), z + .0052), ink, 0, rot=(0, 0, a))
    lathe('hinge', [(0, 0), (.021, 0), (.021, .025), (.008, .028), (0, .028)], brass, (.205, .022, 0), 48)
    for s in (-.196, .19):
        box('tip', (.018, .036, .0112), (s, 0, .007), brass, .001)
def plane():
    prism('sole', [(-.047, -.15), (.047, -.15), (.047, .15), (-.047, .15)], .03, rose, (0, 0, 0), .006)
    prism('back', [(-.046, -.148), (.046, -.148), (.046, -.035), (-.046, -.035)], .045, ash, (0, 0, .028), .014)
    prism('front', [(-.046, .048), (.046, .048), (.046, .148), (-.046, .148)], .042, ash, (0, 0, .028), .014)
    box('iron', (.052, .12, .006), (0, .000, .074), dark, .001, rot=(-.55, 0, 0))
    box('wedge', (.046, .09, .012), (0, -.004, .066), rose, .003, rot=(-.55, 0, 0))
    lathe('knob', [(0, 0), (.02, 0), (.014, .012), (.025, .034), (.02, .05), (0, .054)], rose, (0, .105, .066), 48)
    tube('tote', [(0, -.068, .068), (0, -.085, .112), (0, -.11, .142), (0, -.135, .132)], .016, rose, taper=[1.15, 1, 1, .9])

def shaving(x, y, a, turns=1.6, r=.022, w=.036, seed=0):
    g = random.Random(seed); n = 130; vs = []; uv = []; fs = []
    for i in range(n):
        t = i / (n - 1); th = t * turns * 2 * math.pi; rr = r * (1 - .55 * t)
        lx = t * .15 - .075
        for s in (-.5, .5):
            px = lx + s * w * .55 + .002 * math.sin(th * 3.1 + seed); py = rr * math.sin(th) + s * w * .75
            vs.append((px, py, rr * (1 - math.cos(th)) * .9 + .004 + g.uniform(-.0004, .0004))); uv.append((t * 1.4, s + .5))
    for i in range(n - 1): fs.append((2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1))
    o = mesh('shaving', vs, fs, curl, smooth=True, uvs=uv); o.location = (x, y, 0); o.rotation_euler.z = a
    md = o.modifiers.new('s', 'SOLIDIFY'); md.thickness = .0006
curl = wood('curl', '#f4d9ac', '#d3a56d', 44, .55, 7)
curl.node_tree.nodes['Principled BSDF'].inputs['Transmission Weight'].default_value = .12

TOOLS = [('mallet', mallet), ('chisel', chisel), ('plane', plane), ('square', square), ('rule', rule)]
if TALL:
    where = {'mallet': (-.29, .0, .2), 'chisel': (-.02, -.02, -.12), 'plane': (.27, -.02, .16), 'square': (-.18, -.46, -.12), 'rule': (.17, -.60, .42)}
    curls = [(-.32, -.69, .5), (.33, -.35, 2.2), (.06, -.33, 1.1)]
else:
    where = {'mallet': (.13, .17, .42), 'plane': (.47, .13, -.20), 'chisel': (.75, .11, .24), 'square': (.33, -.29, .10), 'rule': (.72, -.28, -.34)}
    curls = [(.64, .40, .4), (.55, -.05, 2.3), (.10, -.19, 1.2), (.84, -.10, -.6)]
spots = []
for name, fn in TOOLS:
    x, y, a = where[name]; place(built(fn), x, y, a); spots.append((name, x, y))
for i, (x, y, a) in enumerate(curls): shaving(x, y, a, 1.3 + i % 3 * .45, .02 + .006 * (i % 2), .036, i)
for i in range(3):
    sx, sy = ((.40 + i * .03, -.075 + (i % 2) * .03) if not TALL else (-.02 + i * .03, -.73 + (i % 2) * .02))
    lathe('screw', [(0, 0), (.011, 0), (.011, .003), (.008, .006), (0, .006)], brass, (sx, sy, 0), 32)
    box('slot', (.018, .0022, .001), (sx, sy, .0062), ink, 0, rot=(0, 0, random.random() * 3))

sun((.55, -.48, -.62), 2.7, (1, .95, .87), 3.5)
area((-1.6, 1.2, 1.6), (0, 0, 0), 1.4, 16, (.84, .9, 1))
area((1.8, -.6, 1.3), (0, 0, 0), 1.6, 7, (1, .93, .84))
if TALL: camera((0, -.35, 6.0), (0, 0, 0), 101, 2.0 * 2, (0, -.1, .04))
else: camera((0, -.55, 5.0), (0, 0, 0), 100, 4.0, (.3, 0, .05))
json.dump([{'name': n, 'at': project([(x, y, .06)])[0]} for n, x, y in spots], open(os.path.join(OUT, 'bench-%s.json' % MODE), 'w'))
render('bench-' + MODE)
