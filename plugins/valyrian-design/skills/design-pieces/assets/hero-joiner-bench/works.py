"""The five small pictures of finished work for the joiner's sheet.  Run once:  python works.py OUT
They are stand-ins: a client replaces them with photographs of their own work (4:3)."""
import math
from scene_lib import *
from mathutils import Vector

def stage(wall_col, floor_col):
    random.seed(5)
    sc = scene(view='AgX', look='AgX - Medium High Contrast', exposure=0.35)
    sc.render.resolution_x, sc.render.resolution_y = int(640 * SCALE), int(480 * SCALE)
    world(srgb('#dfe7f0'), .65)
    plaster = mat('plaster', srgb(wall_col), .92); grain_bump(plaster, 9, .35, .02, 8)
    return sc, plaster, mat('floor', srgb(floor_col), .8)
def light(): sun((.5, .65, -.58), 3.0, (1, .93, .82), 1.5); area((-2.5, -3, 2.5), (0, 0, 1), 2, 40, (.9, .94, 1))
def finish(name):
    render(name); webp(name, 'work-' + name, 74)
def paint(name, col): m = mat(name, srgb(col), .45); grain_bump(m, 90, .12, .002); return m
def wall_with_hole(m, w, z0, z1):
    for x in (-(w / 2 + 2), w / 2 + 2): box('wall', (4, .2, 6), (x, .1, 2), m, 0)
    box('wall', (w, .2, 3), (0, .1, z1 + 1.5), m, 0)
    if z0 > 0: box('wall', (w, .2, z0), (0, .1, z0 / 2), m, 0)

# a panelled front door
sc, plaster, ground = stage('#d9cdb8', '#8d8478')
wall_with_hole(plaster, 1.02, 0, 2.1); box('ground', (8, 4, .1), (0, -2, -.05), ground, 0)
door = paint('door', '#2f5563'); frame = paint('frame', '#ece7da'); brass = mat('brass', srgb('#cfa862'), .28, 1.0)
for x in (-.485, .485): box('jamb', (.07, .12, 2.1), (x, .02, 1.05), frame, .008)
box('head', (1.04, .12, .08), (0, .02, 2.11), frame, .008)
box('door', (.9, .05, 2.04), (0, .09, 1.02), door, .004)
for x in (-.21, .21):
    for z, h in ((.36, .46), (1.08, .66), (1.75, .38)):
        box('mould', (.3, .024, h), (x, .06, z), door, .011); box('panel', (.22, .02, h - .09), (x, .048, z), door, .008)
lathe('knob', [(0, 0), (.022, 0), (.014, .03), (.034, .05), (.028, .07), (0, .074)], brass, (.34, .06, 1.02), 32, (math.pi / 2, 0, 0))
box('step', (1.3, .34, .09), (0, -.17, .045), mat('stone', srgb('#b9b1a3'), .85), .012)
light(); camera((-.5, -4.2, 1.4), (0, 0, 1.08), 50); finish('plane')

# a field gate
sc, plaster, ground = stage('#cfdccb', '#6f7d49')
grain_bump(ground, 30, .9, .05); box('ground', (30, 30, .1), (0, 6, -.05), ground, 0)
oak = wood('oak', '#c89a62', '#7d5630', 3, .6, 14)
hedge = mat('hedge', srgb('#4c5f37'), .95); grain_bump(hedge, 14, 1, .12)
for i in range(90):
    x = -5 + i * .12 + random.uniform(-.05, .05)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=random.uniform(.25, .5), location=(x, 3.2 + random.uniform(-.3, .3), random.uniform(.1, .45))); bpy.context.object.data.materials.append(hedge)
for x in (-1.45, 1.45): box('post', (.17, .17, 1.45), (x, 0, .7), oak, .02)
for z, h in ((.24, .1), (.45, .08), (.64, .08), (.87, .09), (1.14, .11)): box('bar', (2.72, .045, h), (0, 0, z), oak, .008)
for x in (-1.3, 1.3): box('stile', (.1, .07, 1.04), (x, 0, .68), oak, .01)
box('brace', (2.72, .03, .085), (0, -.04, .69), oak, .006, rot=(0, -math.atan2(.86, 2.6), 0))
light(); camera((-1.3, -4.6, 1.5), (0, 0, .66), 52); finish('mallet')

# a sash window in a brick wall
sc, plaster, ground = stage('#a4593d', '#8d8478')
white = paint('white', '#f1ede3'); stone = mat('stone', srgb('#cfc6b3'), .85); grain_bump(stone, 30, .5, .02)
mortar = mat('mortar', srgb('#c9bda9'), .95)
bricks = [mat('brick%d' % i, srgb(c), .88) for i, c in enumerate(['#a4593d', '#93492f', '#b0684a', '#8a4632'])]
for m in bricks: grain_bump(m, 40, .6, .012)
wall_with_hole(mortar, 1.1, .7, 2.2)
for row in range(34):
    z = row * .086 + .04
    for i in range(-9, 10):
        x = i * .235 + (row % 2) * .117
        if abs(x) < .66 and .66 < z < 2.26: continue
        box('brick', (.222, .03, .072), (x, -.012, z), random.choice(bricks), .006)
glass = mat('pane', srgb('#1c2b33'), .03, 0.0, Coat_Weight=1.0, Coat_Roughness=.02)
box('cill', (1.28, .2, .08), (0, -.03, .66), stone, .01); box('lintel', (1.32, .08, .16), (0, -.02, 2.28), stone, .01)
for x in (-.52, .52): box('frame', (.08, .14, 1.5), (x, .03, 1.45), white, .006)
box('frame', (1.12, .132, .07), (0, .038, 2.17), white, .006); box('frame', (1.12, .132, .07), (0, .038, .735), white, .006)
for z0, y in ((.77, .02), (1.45, .065)):
    box('glass', (.96, .01, .66), (0, y + .03, z0 + .34), glass, 0)
    for z in (z0 + .025, z0 + .34, z0 + .66): box('rail', (.96, .04, .048 if z != z0 + .34 else .022), (0, y, z), white, .004)
    for x in (-.455, -.152, .152, .455): box('bar', (.048 if abs(x) > .4 else .022, .032, .66), (x, y + .005, z0 + .34), white, .004)
light(); camera((-.55, -4.0, 1.6), (0, 0, 1.45), 58); finish('chisel')

# fitted cupboards in an alcove, open shelves above
sc, plaster, ground = stage('#e3d9c6', '#9a7350')
box('wall', (8, .2, 6), (0, .42, 2), plaster, 0)
for x in (-1.15, 1.15): box('breast', (.6, .42, 4), (x, .2, 2), plaster, .01)
box('ground', (8, 4, .1), (0, -1.6, -.05), ground, 0)
green = paint('green', '#6e7f66'); oak = wood('oak', '#c89a62', '#85603a', 3, .45, 14, coat=.2)
brass = mat('brass', srgb('#cfa862'), .28, 1.0)
box('carcass', (1.68, .46, .82), (0, .09, .45), green, .006); box('top', (1.72, .5, .04), (0, .08, .88), oak, .006)
for x in (-.42, .42):
    box('door', (.8, .024, .72), (x, -.15, .47), green, .004)
    for dx, dz, w, h in ((0, .31, .7, .07), (0, -.31, .7, .07), (-.33, 0, .07, .55), (.33, 0, .07, .55)): box('rail', (w, .016, h), (x + dx, -.168, .47 + dz), green, .004)
for x in (-.06, .06): lathe('knob', [(0, 0), (.012, 0), (.009, .016), (.022, .028), (0, .04)], brass, (x, -.175, .55), 24, (math.pi / 2, 0, 0))
for z in (1.28, 1.66, 2.04): box('shelf', (1.7, .26, .034), (0, .2, z), oak, .004)
for z in (.9, 1.3, 1.68):
    x = -.75
    while x < .7:
        if random.random() < .35: x += random.uniform(.1, .26); continue
        w, h = random.uniform(.025, .055), random.uniform(.18, .3)
        box('book', (w, .17, h), (x, .2, z + h / 2 + .02), mat('bk%d' % int(x * 1000 + z * 7), srgb(random.choice(['#8b3f32', '#d8cbb0', '#2f4d63', '#c6913f', '#41533d'])), .7), .004)
        x += w + .004
light(); camera((-.35, -4.1, 1.45), (0, 0, 1.12), 52); finish('square')

# a visit to measure: the sketch that comes out of it
sc, plaster, ground = stage('#d9cdb8', '#8d8478')
oak = wood('oak', '#d9b287', '#a87c50', 31, .5, 11, swirl=.8)
for i in range(8): box('plank', (3, .197, .08), (0, -.7 + i * .2, -.04), oak, .004)
paper = mat('paper', srgb('#fbf8ef'), .9); grain_bump(paper, 160, .3, .001)
graph = mat('graph', srgb('#3c3a36'), .7); faint = mat('faint', srgb('#9db8c4'), .8)
box('sheet', (.62, .46, .002), (-.02, .0, .002), paper, .0005, rot=(0, 0, .05))
def line(x0, y0, x1, y1, m=graph, w=.0034):
    a = math.atan2(y1 - y0, x1 - x0); L = math.hypot(x1 - x0, y1 - y0)
    box('line', (L, w, .0004), ((x0 + x1) / 2, (y0 + y1) / 2, .0034 + (0 if m == faint else .0003)), m, 0, rot=(0, 0, a))
for k in range(-13, 14): line(k * .022, -.2, k * .022, .2, faint, .0008)
for k in range(-9, 10): line(-.29, k * .022, .29, k * .022, faint, .0008)
for seg in [(-.22, -.13, .2, -.13), (.2, -.13, .2, .12), (.2, .12, .06, .12), (.06, .12, .06, .06), (.06, .06, -.22, .06), (-.22, .06, -.22, -.13)]: line(*seg, graph, .005)
line(-.22, -.17, .2, -.17); line(-.22, -.155, -.22, -.185); line(.2, -.155, .2, -.185)
cu = bpy.data.curves.new('t', 'FONT'); cu.body = '2 410'; cu.size = .034; cu.align_x = 'CENTER'; t = link(bpy.data.objects.new('t', cu)); cu.materials.append(graph); t.location = (-.01, -.2, .004)
yellow = paint('pencil', '#e0a526')
lathe('pencil', [(0, 0), (.011, 0), (.011, .26), (0, .26)], yellow, (.12, .03, .015), 6, (-math.pi / 2, 0, -.7))
lathe('tipw', [(.011, 0), (.002, .035)], mat('cedar', srgb('#d8a878'), .7), (.12 + .26 * math.sin(.7), .03 + .26 * math.cos(.7), .015), 6, (-math.pi / 2, 0, -.7))
sun((.55, -.45, -.6), 2.8, (1, .94, .85), 3); area((-1.5, 1, 1.5), (0, 0, 0), 1.2, 12, (.86, .91, 1))
camera((0, -.75, 1.6), (0, -.01, 0), 80); finish('rule')
