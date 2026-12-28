"""Hollin Yard: four glasses of cider on an ash board in low sun.

One picture of the flight as it stands, then for each glass two small crops with that glass moved
forward (half way and all the way). The page lays the crops over the picture.
Run for each shape:  python scene.py OUT wide   and   python scene.py OUT tall
Change CIDERS to change what is in the glasses.

Nothing is painted on: the glass and the drink refract, the drink absorbs, and behind each glass stands
a pale card that only bent light can see, as a photographer would place it."""
import json, math
from scene_lib import *
from mathutils import Vector, Euler
random.seed(12)
TALL = MODE == 'tall'
FORWARD = .11
sc = scene(view='AgX', look='AgX - Medium High Contrast', exposure=0.3)
sc.cycles.max_bounces = 16; sc.cycles.transmission_bounces = 16
world(srgb('#dcd8d0'), .7)
plaster = mat('plaster', srgb('#cfc3b0'), .9); grain_bump(plaster, 3.5, .5, .06, 9)
box('wall', (12, .2, 7), (0, 1.5, 1.5), plaster, 0)
oak = wood('oak', '#6d4a30', '#2a1b10', 5, .36, 12, coat=.2)
for i in range(9):
    box('plank%d' % i, (9, .34, .08), (random.uniform(-.2, .2), 1.3 - i * .345, -.04), oak, .006)
ash = wood('ash', '#e0bd8c', '#a5784a', 21, .45, 9)

# what is left of red, green and blue light after crossing one glass of each
CIDERS = [('Dry', (.93, .74, .20)), ('Orchard', (.88, .50, .05)), ('Vintage', (.62, .17, .008)), ('Perry', (.90, .86, .42))]
CARD = 1.02  # brightness of the hidden cards
BZ = .045
XS = [(-.342, 0), (-.114, -.012), (.114, -.012), (.342, 0)] if TALL else [(-.405, 0), (-.136, -.025), (.136, -.025), (.405, 0)]
box('board', (.98, .30, .045) if TALL else (1.18, .34, .045), (0, 0, .0225), ash, .016)
# ---- glass and drink by real light: every surface bends it, the drink absorbs it, nothing is painted ----
def nodes(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
    return m, t, t.nodes.new, t.nodes.new('ShaderNodeOutputMaterial')

def interface(name, ior, absorb=None):
    """A boundary between two clear things. ior is (behind the normal) / (in front of it).
    Shadow rays pass straight through, so the sun reaches the board, tinted by what it crossed."""
    m, t, N, out = nodes(name)
    g = N('ShaderNodeBsdfGlass'); g.inputs['IOR'].default_value = ior; g.inputs['Roughness'].default_value = 0; g.inputs['Color'].default_value = (1, 1, 1, 1)
    lp = N('ShaderNodeLightPath'); tr = N('ShaderNodeBsdfTransparent'); tr.inputs[0].default_value = (.97, .975, .97, 1); mx = N('ShaderNodeMixShader')
    t.links.new(lp.outputs['Is Shadow Ray'], mx.inputs[0]); t.links.new(g.outputs[0], mx.inputs[1]); t.links.new(tr.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], out.inputs['Surface'])
    if absorb:
        v = N('ShaderNodeVolumeAbsorption'); v.inputs['Color'].default_value = (*absorb[0], 1); v.inputs['Density'].default_value = absorb[1]
        t.links.new(v.outputs[0], out.inputs['Volume'])
    return m

DENSITY, ACROSS = 22.0, .15
def absorption(through):
    """Absorption that leaves this share of red, green and blue after one width of the glass."""
    return (tuple(max(0, 1 + math.log(max(v, .004)) / (DENSITY * ACROSS)) for v in through), DENSITY)

WALL = .0024
PROFILE = [(.006, .0665), (.08, .0752), (.185, .0912), (.265, .1018)]
def outer(z):
    for (z0, r0), (z1, r1) in zip(PROFILE, PROFILE[1:]):
        if z <= z1: return r0 + (r1 - r0) * (z - z0) / (z1 - z0)
    return PROFILE[-1][1]
def inner(z): return outer(z) - WALL

GLASS_IOR, DRINK_IOR = 1.5, 1.34
glass_air = interface('glass', GLASS_IOR)
glass_shell = glass_air
air_bubble = interface('bubble', 1 / DRINK_IOR)
foam = mat('foam', (.92, .88, .78), .25, Transmission_Weight=.6, IOR=1.2)

def bead(where, r, m):
    return lathe('b', [(0, -r), (r * .5, -r * .87), (r * .87, -r * .5), (r, 0), (r * .87, r * .5), (r * .5, r * .87), (0, r)], m, where, 12)

card_light = nodes('card')
m_, t_, N_, out_ = card_light
em = N_('ShaderNodeEmission'); em.inputs[0].default_value = (1, .91, .76, 1); em.inputs[1].default_value = CARD
geo_ = N_('ShaderNodeNewGeometry'); up = N_('ShaderNodeSeparateXYZ'); t_.links.new(geo_.outputs['Position'], up.inputs[0])
thick = N_('ShaderNodeMapRange'); thick.inputs[1].default_value = .045 + .16; thick.inputs[2].default_value = .045 + .24; thick.inputs[3].default_value = 1.0; thick.inputs[4].default_value = .32
t_.links.new(up.outputs['Z'], thick.inputs[0])
clear_ = N_('ShaderNodeBsdfTransparent'); mix_ = N_('ShaderNodeMixShader'); t_.links.new(thick.outputs[0], mix_.inputs[0])
t_.links.new(clear_.outputs[0], mix_.inputs[1]); t_.links.new(em.outputs[0], mix_.inputs[2]); t_.links.new(mix_.outputs[0], out_.inputs['Surface'])

GLASSES = []
for (name, through), (x, y) in zip(CIDERS, XS):
    level = .188 + random.uniform(-.005, .005)
    floor = .024
    # the glass: outside, lip, and the inside only where air touches it
    shell = [(0, 0), (.058, 0), (.0645, .002)] + [(outer(z), z) for z in (.006, .03, .055, .08, .11, .14, .185, .225, .265)]
    mid, half = (outer(.265) + inner(.265)) / 2, WALL / 2   # a fire-polished lip: a true half round
    shell += [(mid + half * math.cos(t), .265 + half * 1.25 * math.sin(t)) for t in [math.pi * k / 10 for k in range(1, 10)]] + [(inner(z), z) for z in (.264, .235, .21, level)]
    g = lathe('glass', shell, glass_air, (x, y, BZ), 160)
    # the drink: one closed body. Its sides and floor meet glass, its top meets air, and it absorbs.
    absorb = absorption(through)
    sides = [(0, floor), (inner(floor) - .008, floor), (inner(floor) - .002, floor + .002)] + [(inner(z), z) for z in (floor + .008, .055, .08, .11, .14, .165, level)]
    top = [(inner(level) - .0012, level + .0009), (inner(level) - .004, level + .0002), (inner(level) * .5, level), (0, level)]
    liquid = lathe('liquid', sides + top, interface('side' + name, DRINK_IOR / GLASS_IOR, absorb), (x, y, BZ), 160)
    liquid.data.materials.append(interface('top' + name, DRINK_IOR, absorb))
    for p in liquid.data.polygons:
        if p.index >= (len(sides) - 1) * 160: p.material_index = 1
    parts = [g, liquid]
    r = inner(level)
    a = random.uniform(0, 6.28)
    end = a + 6.28
    while a < end:  # a thin ring of foam at the glass, broken in places
        if random.random() < .12: a += random.uniform(.2, .5); continue
        size = .001 + random.random() ** 2 * .0019
        parts.append(bead((x + (r - size * .9) * math.cos(a), y + (r - size * .9) * math.sin(a), BZ + level + size * .25), size, foam))
        a += size * 1.7 / r
    for i in range(38):  # a few small bubbles of air against the wall, more of them low down
        a = random.uniform(-3.0, -.15); z = floor + .006 + random.random() ** 1.5 * (level - floor - .02)
        size = .00045 + random.random() ** 3 * .0014
        parts.append(bead((x + (inner(z) - size - .0004) * math.cos(a), y + (inner(z) - size - .0004) * math.sin(a), BZ + z), size, air_bubble))
    # the photographer's pale card, just behind: the camera never sees it, only light bent through the glass does
    card = mesh('card', [(x - .108, y + .135, BZ - .03), (x + .108, y + .135, BZ - .03), (x + .108, y + .17, BZ + .31), (x - .108, y + .17, BZ + .31)], [(0, 1, 2, 3)], card_light[0])
    card.visible_camera = card.visible_diffuse = card.visible_glossy = card.visible_shadow = card.visible_volume_scatter = False
    parts.append(card)
    extra = []  # more, and a little larger, for the glass that has been chosen
    for i in range(46):
        a = random.uniform(-2.8, -.35); z = floor + .008 + random.random() ** 1.3 * (level - floor - .02)
        size = .0009 + random.random() ** 2 * .0015
        extra.append(bead((x + (inner(z) - size - .0004) * math.cos(a), y + (inner(z) - size - .0004) * math.sin(a), BZ + z), size, air_bubble))
    for o in extra: o.hide_render = True
    GLASSES.append({'name': name, 'x': x, 'y': y, 'parts': parts + extra, 'extra': extra})

# apples
def apple(loc, r, c1, c2, seed, tilt=(0, 0, 0)):
    n = 72; prof = []
    for i in range(n + 1):
        a = -math.pi / 2 + math.pi * i / n
        rad = math.cos(a) * r * (1 + .06 * math.sin(a))
        z = math.sin(a) * r * .86
        z += -r * .17 * math.exp(-((rad / (r * .3)) ** 2)) * (1 if a > 0 else -1)
        prof.append((max(rad, 0), z + r * .76))
    m = bpy.data.materials.new('apple%d' % seed); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; N = t.nodes.new
    tc = N('ShaderNodeTexCoord')
    def noise(scale, detail, stretch=(1, 1, 1)):
        mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch; mp.inputs['Location'].default_value = (seed, seed * 2, 0); no = N('ShaderNodeTexNoise')
        no.inputs['Scale'].default_value = scale; no.inputs['Detail'].default_value = detail
        t.links.new(tc.outputs['Object'], mp.inputs[0]); t.links.new(mp.outputs[0], no.inputs['Vector']); return no.outputs[0]
    def mixc(f, a, bb, lo, hi):
        mr = N('ShaderNodeMapRange'); mr.inputs[1].default_value = lo; mr.inputs[2].default_value = hi; t.links.new(f, mr.inputs[0])
        x = N('ShaderNodeMix'); x.data_type = 'RGBA'; t.links.new(mr.outputs[0], x.inputs[0])
        if isinstance(a, tuple): x.inputs[6].default_value = (*a, 1)
        else: t.links.new(a, x.inputs[6])
        x.inputs[7].default_value = (*bb, 1); return x.outputs[2]
    col = mixc(noise(14, 5), srgb(c1), srgb(c2), .44, .62)
    col = mixc(noise(9, 6, (6, 6, .8)), col, srgb(c2), .52, .68)
    col = mixc(noise(230, 1), col, srgb('#e8cf8a'), .66, .72)
    t.links.new(col, b.inputs['Base Color']); b.inputs['Roughness'].default_value = .34
    b.inputs['Coat Weight'].default_value = .25; b.inputs['Coat Roughness'].default_value = .2
    o = lathe('apple', prof, m, loc, 96, tilt)
    top = Vector((0, 0, prof[-1][1] - .004))
    from mathutils import Euler
    R = Euler(tilt).to_matrix(); p = Vector(loc) + R @ top
    tube('stalk', [p, p + R @ Vector((.006, 0, .025)), p + R @ Vector((.02, 0, .044))], .0038, mat('stalk', srgb('#4d3418'), .7))
if TALL:
    apple((-.56, .30, 0), .098, '#d8a32e', '#a32a1c', 1, (.1, -.2, 0))
    apple((.57, .26, 0), .09, '#b8a23c', '#8c2318', 4, (-.3, .2, 1))
else:
    apple((-.76, .16, 0), .112, '#d8a32e', '#a32a1c', 1, (.12, -.25, 0))
    apple((-.66, -.17, 0), .095, '#b9a93e', '#96291a', 4, (-.3, .3, 1.4))
    apple((.73, .10, 0), .105, '#cf8a28', '#8f1f18', 6, (.2, .22, 2))

sun((.70, .36, -.40), 4.4, (1, .80, .55), 1.0)
area((-1.6, -1.6, 1.4), (0, 0, .15), 1.4, 9, (.82, .88, 1))
area((1.3, .9, 1.0), (0, 0, .15), .5, 14, (1, .86, .66))
area((-1.3, .5, .35), (0, 0, .15), .25, 6, (1, .95, .88), sy=1.0)
area((1.4, -.3, .35), (0, 0, .15), .25, 6, (.95, .97, 1), sy=1.0)
area((0, .6, 1.5), (0, 1.5, .7), 1.2, 5, (1, .9, .76))
if TALL: camera((0, -2.55, .80), (0, 0, .25), 44, 2.8, (0, -.1, .18), shift=(0, .10))
else: camera((0, -2.5, .72), (0, 0, .2), 66, 2.8, (0, -.08, .18), shift=(0, .075))

suffix = '-t' if TALL else ''
def outline(x, y): return project([(x - .104, y, BZ), (x + .104, y, BZ), (x - .104, y, BZ + .27), (x + .104, y, BZ + .27)])
geo = {'glasses': [], 'crops': []}
for g in GLASSES:
    a, b = outline(g['x'], g['y']), outline(g['x'], g['y'] - FORWARD)
    xs = [p[0] for p in a + b]; ys = [p[1] for p in a + b]
    geo['glasses'].append([min(p[0] for p in b), min(p[1] for p in b), max(p[0] for p in b), max(p[1] for p in b)])
    # the crop takes in the glass in both places and the near part of its shadow
    geo['crops'].append([max(0, min(xs) - .03), max(0, min(ys) - .04), min(1, max(xs) + (.12 if TALL else .09)), min(1, max(ys) + .035)])
json.dump(geo, open(os.path.join(OUT, 'geo%s.json' % suffix), 'w'))

render('flight' + suffix)
webp('flight' + suffix, 'flight' + suffix, 74)
r = sc.render; r.use_border = True; r.use_crop_to_border = False
for i, g in enumerate(GLASSES):
    x0, y0, x1, y1 = geo['crops'][i]
    r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = x0, x1, 1 - y1, 1 - y0
    for o in g['extra']: o.hide_render = False
    for step, amount in enumerate((.5, 1.0)):
        for o in g['parts']: o.location.y -= FORWARD * amount
        name = 'g%d-%d%s' % (i, step + 1, suffix)
        render(name)
        for o in g['parts']: o.location.y += FORWARD * amount
        if step == 1:
            for o in g['extra']: o.hide_render = True
        # lay the crop over the full picture and feather its edge, so no seam can show
        from PIL import Image, ImageDraw, ImageFilter
        full = Image.open(os.path.join(OUT, 'flight%s.png' % suffix)).convert('RGB')
        part = Image.open(os.path.join(OUT, name + '.png')).convert('RGBA')
        px = (round(x0 * full.width), round(y0 * full.height), round(x1 * full.width), round(y1 * full.height))
        w, h = px[2] - px[0], px[3] - px[1]
        soft = Image.new('L', (w, h), 0); ImageDraw.Draw(soft).rectangle((10, 10, w - 11, h - 11), fill=255)
        soft = soft.filter(ImageFilter.GaussianBlur(4))
        piece = part.crop(px).convert('RGB'); piece.putalpha(soft)
        piece.save(os.path.join(HERE, name + '.webp'), 'WEBP', quality=68, method=6)
