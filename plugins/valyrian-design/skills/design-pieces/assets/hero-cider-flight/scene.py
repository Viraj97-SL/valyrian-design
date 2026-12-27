"""Hollin Yard: four glasses of cider on an ash board in low sun.

One picture of the flight as it stands, then for each glass two small crops with that glass moved
forward (half way and all the way). The page lays the crops over the picture.
Run for each shape:  python scene.py OUT wide   and   python scene.py OUT tall
Change CIDERS to change what is in the glasses."""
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

def glass_mat(name, col, ior, rough=0.0, density=None):
    """Glass that lets tinted light through its shadow, so liquid throws coloured light."""
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); N = t.nodes.new
    o = N('ShaderNodeOutputMaterial'); g = N('ShaderNodeBsdfGlass'); g.inputs['Color'].default_value = (*col, 1); g.inputs['IOR'].default_value = ior; g.inputs['Roughness'].default_value = rough
    lp = N('ShaderNodeLightPath'); tr = N('ShaderNodeBsdfTransparent'); tr.inputs[0].default_value = (*(min(1, c * .93) for c in col), 1); mx = N('ShaderNodeMixShader')
    t.links.new(lp.outputs['Is Shadow Ray'], mx.inputs[0]); t.links.new(g.outputs[0], mx.inputs[1]); t.links.new(tr.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], o.inputs['Surface'])
    return m
glass = glass_mat('glass', (.985, .99, .985), 1.47)
CIDERS = [('Dry', '#fbeb9c'), ('Orchard', '#f6c85a'), ('Vintage', '#e79a34'), ('Perry', '#f8f3c4')]
BZ = .045
XS = [(-.342, 0), (-.114, -.012), (.114, -.012), (.342, 0)] if TALL else [(-.405, 0), (-.136, -.025), (.136, -.025), (.405, 0)]
box('board', (.98, .30, .045) if TALL else (1.18, .34, .045), (0, 0, .0225), ash, .016)
air = glass_mat('air', (1, 1, 1), 1 / 1.36)
pearl = glass_mat('pearl', (.99, .97, .9), 1.1)
def bead(where, r, m):
    return lathe('b', [(0, -r), (r * .75, -r * .65), (r, 0), (r * .75, r * .65), (0, r)], m, where, 10)
GLASSES = []
for (name, col), (x, y) in zip(CIDERS, XS):
    parts = [lathe('glass', [(0, 0), (.06, 0), (.067, .006), (.0755, .08), (.092, .185), (.103, .262), (.1022, .268), (.099, .268), (.097, .261), (.086, .185), (.070, .08), (.062, .028), (.052, .022), (0, .021)], glass, (x, y, BZ), 128)]
    level = .19 + random.uniform(-.006, .006)
    wall_r = .0857 + (level - .185) * .145
    # the drink reaches a hair INTO the glass: a gap of air between them would mirror instead of showing through
    parts.append(lathe('liquid', [(0, .0213), (.0527, .0223), (.0629, .0283), (.0709, .08), (.0869, .185), (wall_r + .0012, level), (0, level + .0004)], glass_mat('l' + name, srgb(col), 1.36), (x, y, BZ), 128))
    for i in range(170):  # the collar of fine bubbles where the drink meets the glass
        a = random.uniform(0, 6.283); r = wall_r - .0022 - random.random() ** 4 * .016
        parts.append(bead((x + r * math.cos(a), y + r * math.sin(a), BZ + level + .0012), .0014 + random.random() ** 2 * .002, pearl))
    for i in range(46):  # a few clinging to the front wall, rising
        a = random.uniform(-2.6, -.5); z = .04 + random.random() * (level - .05)
        r = (.0709 + (z - .08) * .1524 if z > .08 else .056 + (z - .028) * .28) - .003
        parts.append(bead((x + r * math.cos(a), y + r * math.sin(a), BZ + z), .0009 + random.random() ** 2 * .0016, air))
    GLASSES.append({'name': name, 'x': x, 'y': y, 'parts': parts})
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
    for step, amount in enumerate((.5, 1.0)):
        for o in g['parts']: o.location.y -= FORWARD * amount
        name = 'g%d-%d%s' % (i, step + 1, suffix)
        render(name)
        for o in g['parts']: o.location.y += FORWARD * amount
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
