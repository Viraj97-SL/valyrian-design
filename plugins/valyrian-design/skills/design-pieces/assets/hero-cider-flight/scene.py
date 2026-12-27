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
CIDERS = [('Dry', '#f3c824'), ('Orchard', '#eda210'), ('Vintage', '#cc6206'), ('Perry', '#e3d650')]
BZ = .045
XS = [(-.342, 0), (-.114, -.012), (.114, -.012), (.342, 0)] if TALL else [(-.405, 0), (-.136, -.025), (.136, -.025), (.405, 0)]
box('board', (.98, .30, .045) if TALL else (1.18, .34, .045), (0, 0, .0225), ash, .016)
def nodes(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
    return m, t, t.nodes.new, t.nodes.new('ShaderNodeOutputMaterial')

def thin_glass(name, shine=1.0):
    """A thin wall: what is behind it stays where it is, and only its reflections show. A solid
    refracting wall turns grey above the drink and bends the table into the lower half of it."""
    m, t, N, out = nodes(name)
    lw = N('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value = .22
    fr = N('ShaderNodeMath'); fr.operation = 'MULTIPLY'; fr.inputs[1].default_value = .55 * shine; t.links.new(lw.outputs['Fresnel'], fr.inputs[0])
    clear = N('ShaderNodeBsdfTransparent'); clear.inputs[0].default_value = (.975, .985, .98, 1)
    gloss = N('ShaderNodeBsdfGlossy'); gloss.inputs['Roughness'].default_value = .015
    mx = N('ShaderNodeMixShader'); t.links.new(fr.outputs[0], mx.inputs[0]); t.links.new(clear.outputs[0], mx.inputs[1]); t.links.new(gloss.outputs[0], mx.inputs[2])
    t.links.new(mx.outputs[0], out.inputs['Surface']); return m

def drink(name, colour, level):
    """The cider as one body whose colour is set by depth, not by bending light: deep at the base,
    paler under the surface, richer where the wall turns away, lit from within on the side away
    from the sun. A little of the room shows through; shadow rays take on its colour."""
    m, t, N, out = nodes(name)
    base = Vector(srgb(colour))
    tc = N('ShaderNodeTexCoord'); sp = N('ShaderNodeSeparateXYZ'); t.links.new(tc.outputs['Object'], sp.inputs[0])
    def span(source, lo, hi):
        r = N('ShaderNodeMapRange'); r.inputs[1].default_value = lo; r.inputs[2].default_value = hi; t.links.new(source, r.inputs[0]); return r.outputs[0]
    ramp = N('ShaderNodeValToRGB'); e = ramp.color_ramp.elements
    deep = Vector((base.x * .62, base.y * .48, base.z * .3)); pale = base.lerp(Vector((1, .80, .22)), .2)
    e[0].position = 0; e[0].color = (*deep, 1); e[1].position = 1; e[1].color = (*pale, 1)
    mid = ramp.color_ramp.elements.new(.55); mid.color = (*base, 1)
    t.links.new(span(sp.outputs['Z'], .02, level), ramp.inputs[0])
    lw = N('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value = .5
    edge = N('ShaderNodeMix'); edge.data_type = 'RGBA'; edge.blend_type = 'MULTIPLY'
    f = N('ShaderNodeMath'); f.operation = 'POWER'; f.inputs[1].default_value = 2.2; t.links.new(lw.outputs['Facing'], f.inputs[0]); t.links.new(f.outputs[0], edge.inputs[0])
    t.links.new(ramp.outputs[0], edge.inputs[6]); edge.inputs[7].default_value = (.62, .42, .25, 1)
    glow = N('ShaderNodeMapRange'); glow.inputs[1].default_value = -.07; glow.inputs[2].default_value = .07; glow.inputs[3].default_value = .78; glow.inputs[4].default_value = 1.28
    t.links.new(sp.outputs['X'], glow.inputs[0])
    core = N('ShaderNodeMapRange'); core.inputs[1].default_value = .0; core.inputs[2].default_value = .75; core.inputs[3].default_value = 1.14; core.inputs[4].default_value = .9
    t.links.new(lw.outputs['Facing'], core.inputs[0])
    power = N('ShaderNodeMath'); power.operation = 'MULTIPLY'; t.links.new(glow.outputs[0], power.inputs[0]); t.links.new(core.outputs[0], power.inputs[1])
    dim = N('ShaderNodeMath'); dim.operation = 'MULTIPLY'; dim.inputs[1].default_value = .98; t.links.new(power.outputs[0], dim.inputs[0])
    em = N('ShaderNodeEmission'); t.links.new(edge.outputs[2], em.inputs['Color']); t.links.new(dim.outputs[0], em.inputs['Strength'])
    through = N('ShaderNodeBsdfTransparent'); through.inputs[0].default_value = (*base, 1)
    body = N('ShaderNodeMixShader'); body.inputs[0].default_value = .16; t.links.new(em.outputs[0], body.inputs[1]); t.links.new(through.outputs[0], body.inputs[2])
    lp = N('ShaderNodeLightPath'); shade = N('ShaderNodeBsdfTransparent'); shade.inputs[0].default_value = (*(min(1, c * .93 + .03) for c in base), 1)
    mx = N('ShaderNodeMixShader'); t.links.new(lp.outputs['Is Shadow Ray'], mx.inputs[0]); t.links.new(body.outputs[0], mx.inputs[1]); t.links.new(shade.outputs[0], mx.inputs[2])
    t.links.new(mx.outputs[0], out.inputs['Surface']); return m

def glowing(name, colour, strength, see=0.0):
    m, t, N, out = nodes(name)
    em = N('ShaderNodeEmission'); em.inputs[0].default_value = (*colour, 1); em.inputs[1].default_value = strength
    tr = N('ShaderNodeBsdfTransparent'); mx = N('ShaderNodeMixShader'); mx.inputs[0].default_value = see
    t.links.new(em.outputs[0], mx.inputs[1]); t.links.new(tr.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], out.inputs['Surface']); return m

wall_glass = thin_glass('wall')
def bead(where, r, m):
    return lathe('b', [(0, -r), (r * .75, -r * .65), (r, 0), (r * .75, r * .65), (0, r)], m, where, 10)
def outer(z):  # radius of the tumbler at height z above its foot
    for (z0, r0), (z1, r1) in zip(PROFILE, PROFILE[1:]):
        if z <= z1: return r0 + (r1 - r0) * (z - z0) / (z1 - z0)
    return PROFILE[-1][1]
PROFILE = [(.022, .0665), (.08, .0752), (.185, .0912), (.265, .1018)]
GLASSES = []
for (name, col), (x, y) in zip(CIDERS, XS):
    level = .19 + random.uniform(-.006, .006)
    base = Vector(srgb(col))
    parts = [
        lathe('glass', [(outer(z), z) for z in (.022, .05, .08, .13, .185, .225, .265)], wall_glass, (x, y, BZ), 128),
        lathe('lip', [(.1018, .265), (.1024, .2672), (.1016, .269), (.1004, .2674), (.1010, .265)], glass, (x, y, BZ), 128),
        lathe('foot', [(0, 0), (.06, 0), (.0662, .006), (.0668, .02), (.0655, .022), (0, .022)], thin_glass('foot%s' % name, .45), (x, y, BZ), 128),
    ]
    R = lambda z: outer(z) - .0022
    # light that has come down through the drink pools in the thick base
    parts.append(lathe('pool', [(.050, .0075), (.060, .0095), (.0635, .012), (.060, .0135), (.050, .0115)], glowing('q' + name, base.lerp(Vector((1, .93, .72)), .55), 1.0, .45), (x, y, BZ), 128))
    parts.append(lathe('heel', [(.0650, .0052), (.0668, .0068), (.0655, .0084), (.0645, .0068), (.0650, .0052)], glowing('h' + name, Vector((1, .97, .9)), .9, .2), (x, y, BZ), 128))
    parts.append(lathe('liquid', [(0, .0235), (R(.025) - .003, .0235), (R(.03), .03)] + [(R(z), z) for z in (.055, .08, .12, .16)] + [(R(level), level)], drink('d' + name, col, level), (x, y, BZ), 128))
    # the surface: a thin bright disc and the lit line where it meets the glass
    parts.append(lathe('top', [(R(level), level), (R(level) * .6, level + .0004), (0, level + .0006)], glowing('s' + name, base.lerp(Vector((1, .84, .3)), .3), .72, .2), (x, y, BZ), 128))
    r = R(level)
    parts.append(lathe('line', [(r - .0004, level - .0016), (r + .0012, level), (r - .0004, level + .0016), (r - .002, level)], glowing('m' + name, base.lerp(Vector((1, .97, .82)), .72), 1.25), (x, y, BZ), 128))
    pearl = glowing('p' + name, base.lerp(Vector((1, .96, .75)), .7), 1.15, .15)
    for where, half, see in ((-2.30, .048, .82), (-2.12, .011, .7), (-.62, .015, .8)):  # the window, standing upright in the glass
        vs = []; zs = [.045 + i * .0105 for i in range(21)]
        for i, z in enumerate(zs):
            w = half * min(1, math.sin(math.pi * (i + .5) / len(zs)) * 1.6)
            vs += [(x + (outer(z) + .0004) * math.cos(where + d), y + (outer(z) + .0004) * math.sin(where + d), BZ + z) for d in (-w, w)]
        parts.append(mesh('shine', vs, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(zs) - 1)], glowing('g%s%d' % (name, int(half * 1000)), (1, .98, .94), 1.15, see), smooth=True))
    for i in range(110):  # the collar of fine bubbles
        a = random.uniform(0, 6.283); rr = r - .001 - random.random() ** 4 * .014
        parts.append(bead((x + rr * math.cos(a), y + rr * math.sin(a), BZ + level + .0016), .0008 + random.random() ** 2 * .0016, pearl))
    for stream in range(7):  # strings of bubbles rising along the front wall, broken and uneven, larger higher up
        a = -2.7 + stream * .39 + random.uniform(-.16, .16); z = .035 + random.random() * .07; top = level - random.random() * .05
        while z < top - .008:
            a += random.uniform(-.07, .07); grow = (z - .03) / (level - .03)
            if random.random() < .82:
                parts.append(bead((x + (R(z) + .0009) * math.cos(a), y + (R(z) + .0009) * math.sin(a), BZ + z), (.0004 + grow * .0008) * random.uniform(.6, 1.5), pearl))
            z += (.004 + grow * .007) * random.uniform(.5, 2.4)
    for i in range(70):  # and a few clinging where they formed
        a = random.uniform(-2.9, -.25); z = .032 + random.random() ** 2 * (level - .05)
        parts.append(bead((x + (R(z) + .0008) * math.cos(a), y + (R(z) + .0008) * math.sin(a), BZ + z), .00035 + random.random() ** 3 * .0009, pearl))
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
