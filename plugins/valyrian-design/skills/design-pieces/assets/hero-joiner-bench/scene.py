"""Orrin and Vale: a beech bench from above, a drawing sheet for the words, five hand tools.

Layers, so that a tool can lift off the bench when it is chosen:
  bench              the bench, the sheet, shavings and screws
  tool-<name>        the tool alone on transparency
  shade-<name>       its shadow alone
Run for each shape:  python scene.py OUT wide   and   python scene.py OUT tall
The small pictures of the finished work are made by works.py."""
import json, math
from scene_lib import *
from mathutils import Vector, Matrix
random.seed(8)
TALL = MODE == 'tall'
sc = scene(view='AgX', look='AgX - Medium High Contrast', exposure=0.4)
world(srgb('#d5dde8'), .5)
beech = wood('beech', '#e4c29a', '#b98f66', 31, .46, 11, coat=.12, swirl=.9)
ash = wood('ash', '#cfa670', '#80582f', 17, .36, 20, coat=.3, swirl=.8)
walnut = wood('walnut', '#76513a', '#33200f', 8, .32, 18, coat=.4, swirl=1.2)
boxw = wood('boxwood', '#efd082', '#cfa556', 4, .3, 22, coat=.45, swirl=.5)

def worn(m, grime='#3b2815', amount=.75, scale=16):
    """Hands darken and polish a handle in patches."""
    t = m.node_tree; b = t.nodes['Principled BSDF']; N = t.nodes.new
    src = b.inputs['Base Color'].links[0].from_socket
    tc = N('ShaderNodeTexCoord'); no = N('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = scale; no.inputs['Detail'].default_value = 8; no.inputs['Roughness'].default_value = .68
    t.links.new(tc.outputs['Object'], no.inputs['Vector'])
    mr = N('ShaderNodeMapRange'); mr.inputs[1].default_value = .46; mr.inputs[2].default_value = .72; mr.inputs[4].default_value = amount; t.links.new(no.outputs[0], mr.inputs[0])
    mix = N('ShaderNodeMix'); mix.data_type = 'RGBA'; t.links.new(mr.outputs[0], mix.inputs[0]); t.links.new(src, mix.inputs[6]); mix.inputs[7].default_value = (*srgb(grime), 1)
    t.links.new(mix.outputs[2], b.inputs['Base Color'])
    r = N('ShaderNodeMapRange'); r.inputs[1].default_value = .4; r.inputs[2].default_value = .7; r.inputs[3].default_value = .52; r.inputs[4].default_value = .2
    t.links.new(no.outputs[0], r.inputs[0]); t.links.new(r.outputs[0], b.inputs['Roughness'])
    return m
ash_h = worn(wood('ashh', '#d2aa74', '#8a6034', 23, .3, 20, coat=.3, swirl=.6))
walnut_h = worn(wood('walh', '#7a5238', '#351f10', 12, .28, 18, coat=.4, swirl=1.0), '#1c1008', .7, 22)
mallet_w = worn(wood('mbeech', '#d3a877', '#94653a', 29, .45, 24, coat=.1, swirl=.7), '#5a3c22', .65, 30)

def metal(name, col, rough, brush=(.25, 14, 1), bump=.16):
    m = mat(name, srgb(col), rough, 1.0); grain_bump(m, 40, bump, .0012, 5, brush); return m
steel = metal('steel', '#c3c6ca', .2)
iron = metal('iron', '#45484d', .46, (1, 1, 1), .3)
brass = metal('brass', '#d2ab66', .26, (1, 1, 1), .1)
ink = mat('ink', srgb('#1f1912'), .6)
paper = mat('paper', srgb('#fffdf6'), .88); grain_bump(paper, 130, .3, .0015)

for i in range(16):
    box('plank%d' % i, (6, .197, .08), (random.uniform(-.3, .3), -1.5 + i * .2, -.04), beech, .004, uvoff=(random.random(), i * .37))
SHEET = (0.0, .405, .96, 1.03) if TALL else (-.455, 0.0, .80, 1.0)
box('sheet', (SHEET[2], SHEET[3], .003), (SHEET[0], SHEET[1], .002), paper, .001)

def taper_prism(name, outline_bottom, outline_top, z0, z1, m, bevel):
    n = len(outline_bottom)
    verts = [(x, y, z0) for x, y in outline_bottom] + [(x, y, z1) for x, y in outline_top]
    faces = [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
    o = mesh(name, verts, faces, m, uvs=[(v[0] * .45, v[1] * 1.2) for v in verts])
    md = o.modifiers.new('b', 'BEVEL'); md.width = bevel; md.segments = 2; md.limit_method = 'ANGLE'
    return o
def turned(name, profile, m, y, z, seg=48, sx=1.0, sz=1.0):
    """A lathe laid along +y, optionally flattened into an oval."""
    o = lathe(name, profile, m, (0, y, z), seg, (-math.pi / 2, 0, 0)); o.scale = (sx, sz, 1); return o

def mallet():
    outline = [(-.062, -.038), (.062, -.038), (.07, .038), (-.07, .038)]
    taper_prism('mhead', outline, [(x * .97, y * .95) for x, y in outline], .004, .066, mallet_w, .009).location.y = .13
    turned('mhandle', [(0, 0), (.017, 0), (.0205, .01), (.019, .045), (.0135, .13), (.0125, .2), (.0145, .265), (0, .265)], ash_h, -.175, .03, sz=.78)
    box('mwedge', (.028, .006, .003), (0, .168, .067), walnut, .001)
def chisel():
    w = .0135
    base = [(-w, -.19), (w, -.19), (w * .86, -.01), (-w * .86, -.01)]
    top = [(-w * .6, -.172), (w * .6, -.172), (w * .5, -.01), (-w * .5, -.01)]   # ground bevels on the edge and both sides
    taper_prism('blade', base, top, .006, .0135, steel, .0006)
    turned('neck', [(0, 0), (.0065, 0), (.0055, .012), (.0085, .026), (.0125, .034), (.0135, .05)], steel, -.012, .0135)
    turned('ferrule', [(0, 0), (.0143, 0), (.0146, .003), (.0143, .02), (0, .02)], brass, .037, .0165)
    turned('grip', [(0, 0), (.0132, 0), (.0152, .03), (.0172, .085), (.0158, .118), (.0118, .132), (.0128, .14), (.0095, .148), (0, .149)], ash_h, .057, .0175, 8, sz=.92)
def square():
    box('stock', (.04, .235, .024), (-.09, 0, .014), walnut_h, .0022)
    box('face', (.0035, .235, .0255), (-.0682, 0, .014), brass, .0006)
    for dy in (.074, .1, .086):
        lathe('rivet', [(0, 0), (.0048, 0), (.0038, .0018), (0, .0022)], brass, (-.09 + (.009 if dy == .086 else -.006), dy, .026), 24)
    box('sblade', (.255, .037, .0022), (.0605, .092, .0185), steel, .0003)
    for k in range(48):
        long = .012 if k % 10 == 0 else (.009 if k % 5 == 0 else .006)
        box('tick', (.0007, long, .0003), (-.058 + k * .005, .1105 - long / 2, .0198), ink, 0)

def number(text, where, angle, size):
    cu = bpy.data.curves.new('n', 'FONT'); cu.body = text; cu.size = size; cu.align_x = cu.align_y = 'CENTER'
    o = link(bpy.data.objects.new('num', cu)); cu.materials.append(ink); o.location = where; o.rotation_euler.z = angle; return o
def rule():
    """A two-fold boxwood rule: two 30 cm legs on one round brass joint, marked 0 to 60."""
    L, W = .30, .031
    pivot = Vector((L / 2, 0, 0))
    for leg, (angle, z) in enumerate(((0.0, .006), (-.17, .0146))):
        R = Matrix.Rotation(angle, 3, 'Z')
        def at(along, across, up):                # along: metres from the joint; across: from the leg's middle
            return pivot + R @ Vector((-along, across, 0)) + Vector((0, 0, up))
        box('leg%d' % leg, (L, W, .0082), at(L / 2, 0, z), boxw, .0009, rot=(0, 0, angle))
        box('tip', (.011, W + .0012, .0092), at(L - .0055, 0, z), brass, .0006, rot=(0, 0, angle))
        box('strap', (.04, W + .001, .0009), at(.022, 0, z + .0043), brass, .0003, rot=(0, 0, angle))
        for k in range(1, 60):                    # every half centimetre, clear of the joint and the tip
            along = k * .005
            if along < .046 or along > L - .014: continue
            long = .0095 if k % 2 == 0 else .0055
            box('t', (.00055, long, .0002), at(along, W / 2 - long / 2 - .001, z + .0043), ink, 0, rot=(0, 0, angle))
        first = 0 if leg == 0 else 30
        for cm in range(5, 30, 5):
            along = L - cm / 100 if leg == 0 else cm / 100
            number(str(first + cm), at(along, -.0065, z + .0046), angle, .0105)
    lathe('joint', [(0, 0), (.0175, 0), (.0178, .016), (.0145, .0182), (0, .0182)], brass, (pivot.x, pivot.y, .001), 48)
    lathe('pin', [(0, 0), (.0042, 0), (.003, .0016), (0, .002)], steel, (pivot.x, pivot.y, .019), 24)
def plane():
    """A small iron bench plane: polished sides, brass wheel, walnut knob and tote."""
    box('sole', (.076, .262, .008), (0, 0, .005), steel, .0012)
    for s in (-1, 1):
        side = [(-.129, .009), (-.08, .03), (-.03, .046), (.035, .046), (.085, .028), (.129, .009)]
        vs = [(s * .034 + dx, y, z) for dx in (-.0028, .0028) for y, z in side] ; n = len(side)
        fs = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
        o = mesh('cheek', vs, fs, steel); md = o.modifiers.new('b', 'BEVEL'); md.width = .0012; md.limit_method = 'ANGLE'
    box('bed', (.062, .24, .006), (0, 0, .011), iron, .001)
    box('frog', (.056, .05, .022), (0, -.022, .024), iron, .004)
    box('blade', (.048, .105, .0035), (0, -.004, .044), steel, .0006, rot=(-.6, 0, 0))
    box('cap', (.042, .078, .006), (0, -.01, .05), metal('nickel', '#d9d7d2', .14), .0025, rot=(-.6, 0, 0))
    box('lever', (.02, .022, .007), (0, -.036, .072), brass, .003, rot=(-.6, 0, 0))
    lathe('wheel', [(0, 0), (.0155, 0), (.0165, .003), (.0155, .006), (0, .006)], brass, (0, -.062, .03), 40, (math.pi / 2 - .4, 0, 0))
    lathe('knob', [(0, 0), (.015, 0), (.0095, .012), (.0185, .032), (.0165, .046), (0, .051)], walnut_h, (0, .088, .013), 48)
    tube('tote', [(0, -.07, .018), (0, -.084, .056), (0, -.104, .086), (0, -.128, .084)], .012, walnut_h, taper=[1.2, .95, 1.05, .85])

def shaving(x, y, a, turns, r, w, seed, m):
    g = random.Random(seed); n = 150; vs = []; uv = []; fs = []
    for i in range(n):
        t = i / (n - 1); th = t * turns * 2 * math.pi; rr = r * (1 - .5 * t)
        for s in (-.5, .5):
            vs.append((t * .16 - .08 + s * w * .5 + .0015 * math.sin(th * 3.1 + seed), rr * math.sin(th) + s * w * .7, rr * (1 - math.cos(th)) * .9 + .003 + g.uniform(-.0003, .0003))); uv.append((t * 1.4, s + .5))
    for i in range(n - 1): fs.append((2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1))
    o = mesh('shaving', vs, fs, m, smooth=True, uvs=uv); o.location = (x, y, 0); o.rotation_euler.z = a
    o.modifiers.new('s', 'SOLIDIFY').thickness = .00045
curl = wood('curl', '#f6dfb6', '#d8ac78', 44, .55, 7)
curl.node_tree.nodes['Principled BSDF'].inputs['Transmission Weight'].default_value = .12
if TALL:
    curls = [(-.36, -.83, .5), (.36, -.42, 2.2), (.02, -.45, 1.1)]; screws = [(-.04, -.79), (-.005, -.82), (.03, -.785)]
    where = {'mallet': (-.29, -.35, .2), 'plane': (.01, -.33, -.1), 'chisel': (.29, -.33, .14), 'square': (-.19, -.72, -.1), 'rule': (.2, -.70, .5)}
else:
    curls = [(.66, .41, .4), (.57, -.06, 2.3), (.09, -.2, 1.2), (.86, -.12, -.6)]; screws = [(.40, -.075), (.43, -.045), (.46, -.075)]
    where = {'mallet': (.12, .15, .42), 'plane': (.45, .14, -.2), 'chisel': (.74, .12, .24), 'square': (.32, -.29, .1), 'rule': (.70, -.29, -.3)}
for i, (x, y, a) in enumerate(curls): shaving(x, y, a, 1.2 + i % 3 * .45, .016 + .005 * (i % 2), .03, i, curl)
for i, (x, y) in enumerate(screws):
    lathe('screw', [(0, 0), (.0085, 0), (.0085, .0025), (.006, .0048), (0, .0048)], brass, (x, y, 0), 32)
    box('slot', (.014, .0016, .0008), (x, y, .005), ink, 0, rot=(0, 0, random.random() * 3))

TOOLS = [('plane', plane), ('mallet', mallet), ('chisel', chisel), ('square', square), ('rule', rule)]
groups = {}
for name, fn in TOOLS:
    before = set(sc.collection.objects); fn()
    groups[name] = [o for o in sc.collection.objects if o not in before]
    x, y, a = where[name]; M = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Scale(1.2, 4)
    bpy.context.view_layer.update()
    for o in groups[name]: o.matrix_world = M @ o.matrix_world

sun((.55, -.48, -.6), 2.7, (1, .95, .87), 3.0)
area((-1.6, 1.2, 1.6), (0, 0, 0), 1.4, 16, (.84, .9, 1))
area((1.8, -.6, 1.3), (0, 0, 0), 1.6, 7, (1, .93, .84))
area((.4, .9, .7), (.4, 0, 0), 2.0, 9, (.96, .98, 1), sy=.12)   # a strip, so that steel has an edge to show
if TALL: camera((0, -.35, 6.0), (0, 0, 0), 101, 4.0, (0, -.45, .03))
else: camera((0, -.55, 5.0), (0, 0, 0), 100, 4.0, (.4, 0, .04))

def bounds(objs, pad=0.0):
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); pts = []
    for o in objs:
        e = o.evaluated_get(dg)
        pts += [e.matrix_world @ Vector(c) for c in e.bound_box]
    p = project(pts); xs = [q[0] for q in p]; ys = [q[1] for q in p]
    return [min(xs) - pad, min(ys) - pad, max(xs) + pad, max(ys) + pad]
suffix = '-t' if TALL else ''
sx, sy, sw, sh = SHEET
corners = project([(sx - sw / 2, sy + sh / 2, .004), (sx + sw / 2, sy - sh / 2, .004)])
geo = {'sheet': [*corners[0], *corners[1]], 'tools': {}, 'crops': {}}
for name, _ in TOOLS:
    hit = bounds(groups[name], .004)
    geo['tools'][name] = hit
    geo['crops'][name] = [max(0, hit[0] - .012), max(0, hit[1] - .012), min(1, hit[2] + .065), min(1, hit[3] + .07)]
json.dump(geo, open(os.path.join(OUT, 'geo%s.json' % suffix), 'w'))

tools = [o for objs in groups.values() for o in objs]
for o in tools: o.hide_render = True
render('bench' + suffix); webp('bench' + suffix, 'bench' + suffix, 72)
for o in tools: o.hide_render = False

from PIL import Image
ground = [o for o in sc.collection.objects if o.type in ('MESH', 'CURVE', 'FONT') and o not in tools]
bpy.ops.mesh.primitive_plane_add(size=8); catcher = bpy.context.object; catcher.is_shadow_catcher = True
sc.render.film_transparent = True
r = sc.render; r.use_border = True; r.use_crop_to_border = True
def crop_render(file, box_):
    r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = box_[0], box_[2], 1 - box_[3], 1 - box_[1]
    render(file)
    return Image.open(os.path.join(OUT, file + '.png')).convert('RGBA')
for name, _ in TOOLS:
    for o in tools: o.hide_render = o not in groups[name]
    # the tool alone: the bench still bounces light up at it but is not seen
    catcher.hide_render = True
    for o in ground: o.visible_camera = False
    crop_render('tool-%s%s' % (name, suffix), geo['crops'][name]).save(os.path.join(HERE, 'tool-%s%s.webp' % (name, suffix)), 'WEBP', quality=80, method=6)
    # its shadow alone
    catcher.hide_render = False
    for o in ground: o.hide_render = True
    for o in groups[name]: o.visible_camera = False
    im = crop_render('shade-%s%s' % (name, suffix), geo['crops'][name])
    im.putalpha(im.getchannel('A').point(lambda v: max(0, v - 16) * 255 // 239))
    im.save(os.path.join(HERE, 'shade-%s%s.webp' % (name, suffix)), 'WEBP', quality=60, method=6)
    for o in groups[name]: o.visible_camera = True
    for o in ground: o.hide_render = False; o.visible_camera = True
