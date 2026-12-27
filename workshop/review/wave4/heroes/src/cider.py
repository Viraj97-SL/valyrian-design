"""Cider: four glasses on a board in low sun, apples beside them."""
import json
from lib import *
random.seed(12)
TALL = MODE == 'tall'
sc = scene(view='AgX', look='AgX - Medium High Contrast', exposure=0.3)
sc.cycles.max_bounces = 16; sc.cycles.transmission_bounces = 16
world(srgb('#d6d3cc'), .6)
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
if TALL: XS = [(-.135, -.14), (.135, -.14), (-.135, .17), (.135, .17)]
else: XS = [(-.46, 0), (-.155, -.03), (.15, -.03), (.455, 0)]
if TALL:
    box('board', (.62, .66, .045), (0, .02, .0225), ash, .016)
else:
    box('board', (1.34, .34, .045), (0, 0, .0225), ash, .016)
def inner_r(z): return .062 + (z - .02) * .17 if z < .2 else .0926
hits = []
for (name, col), (x, y) in zip(CIDERS, XS):
    # tumbler: thick base, thin wall, round lip
    lathe('glass', [(0, 0), (.06, 0), (.067, .006), (.0755, .08), (.092, .185), (.103, .262), (.1022, .268), (.099, .268), (.097, .261), (.086, .185), (.070, .08), (.062, .028), (.052, .022), (0, .021)], glass, (x, y, BZ), 128)
    liq = glass_mat('l' + name, srgb(col), 1.36 / 1.0)
    level = .19 + random.uniform(-.006, .006)
    lathe('liquid', [(0, .0213), (.0515, .0223), (.0617, .0283), (.0697, .08), (.0857, .185), (.0857 + (level - .185) * .14, level), (0, level + .0005)], liq, (x, y, BZ), 128)
    foam = glass_mat('bubble', (.99, .97, .9), 1.05)
    for i in range(46):
        a = random.uniform(0, 6.28); rr = .0835 - random.random() ** 3 * .025
        lathe('b', [(0, -.0028), (.0022, -.0018), (.003, 0), (.0022, .0018), (0, .0028)], foam, (x + rr * math.cos(a), y + rr * math.sin(a), BZ + level + .0015), 10)
    hits.append({'name': name, 'hex': col, 'pts': [(x - .103, y, BZ), (x + .103, y, BZ + .27)]})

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
    apple((-.19, .46, 0), .105, '#d8a32e', '#a32a1c', 1, (.1, -.2, 0))
    apple((.2, .44, 0), .095, '#b8a23c', '#8c2318', 4, (-.3, .2, 1))
else:
    apple((-.86, .14, 0), .115, '#d8a32e', '#a32a1c', 1, (.12, -.25, 0))
    apple((-.72, -.20, 0), .098, '#b9a93e', '#96291a', 4, (-.3, .3, 1.4))
    apple((.83, .10, 0), .108, '#cf8a28', '#8f1f18', 6, (.2, .22, 2))

sun((.70, .36, -.40), 4.4, (1, .80, .55), 1.0)
area((-1.6, -1.6, 1.4), (0, 0, .15), 1.4, 9, (.82, .88, 1))
area((1.3, .9, 1.0), (0, 0, .15), .5, 14, (1, .86, .66))
area((-1.3, .5, .35), (0, 0, .15), .25, 5, (1, .95, .88), sy=1.0)
area((1.4, -.3, .35), (0, 0, .15), .25, 5, (.95, .97, 1), sy=1.0)
area((0, .6, 1.5), (0, 1.5, .7), 1.2, 5, (1, .9, .76))

if TALL:
    camera((0, -2.55, 1.52), (0, .04, .22), 68, 2.8, (0, -.1, .2), shift=(0, .085))
else:
    camera((0, -2.5, 1.02), (0, 0, .2), 58, 2.8, (0, -.1, .18), shift=(0, .085))
out = []
for h in hits:
    a, b = project(h['pts']); out.append({'name': h['name'], 'hex': h['hex'], 'box': [a[0], b[1], b[0] - a[0], a[1] - b[1]]})
json.dump(out, open(os.path.join(OUT, 'cider-%s.json' % MODE), 'w'))
render('cider-' + MODE)
