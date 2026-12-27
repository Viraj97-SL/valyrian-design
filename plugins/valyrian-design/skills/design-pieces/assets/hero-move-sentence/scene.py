"""Tallowby Removals: stacks of taped cartons with only their shadows, one stack for each size of home.

Rendered on transparency so they sit on whatever colour the page is.  Run once:  python scene.py OUT
To change the cartons, edit carton() or the STACKS table."""
from scene_lib import *
from mathutils import Vector, Matrix
random.seed(3)
SIZE = (1200, 960)
def card(name, col, seed):
    m = mat(name, srgb(col), .86); t = m.node_tree; b = t.nodes['Principled BSDF']; N = t.nodes.new
    tc = N('ShaderNodeTexCoord'); no = N('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 5; no.inputs['Detail'].default_value = 10; no.inputs['Roughness'].default_value = .7
    no2 = N('ShaderNodeTexNoise'); no2.inputs['Scale'].default_value = 160
    t.links.new(tc.outputs['Object'], no.inputs['Vector']); t.links.new(tc.outputs['Object'], no2.inputs['Vector'])
    rp = N('ShaderNodeValToRGB'); e = rp.color_ramp.elements; c = srgb(col)
    e[0].position = .3; e[0].color = (*(v * .82 for v in c), 1); e[1].position = .72; e[1].color = (*(min(1, v * 1.1) for v in c), 1)
    add = N('ShaderNodeMath'); add.operation = 'MULTIPLY_ADD'; add.inputs[2].default_value = -.15; add.inputs[1].default_value = 1.0
    t.links.new(no.outputs[0], rp.inputs[0]); t.links.new(rp.outputs[0], b.inputs['Base Color'])
    bp = N('ShaderNodeBump'); bp.inputs['Strength'].default_value = .5; bp.inputs['Distance'].default_value = .004
    t.links.new(no2.outputs[0], bp.inputs['Height']); t.links.new(bp.outputs[0], b.inputs['Normal'])
    return m
kraft = [card('k%d' % i, c, i) for i, c in enumerate(['#bd9263', '#b2865a', '#c49b6d'])]
tape = mat('tape', srgb('#9a6a35'), .24, Coat_Weight=.4, Coat_Roughness=.18); grain_bump(tape, 9, .16, .01, 3)
ink = mat('ink', srgb('#3a2a1c'), .8)
label = mat('label', srgb('#f1ece0'), .6)

def carton(x, y, z, sx, sy, sz, a, m, mark=True):
    R = Matrix.Rotation(a, 3, 'Z'); C = Vector((x, y, z + sz / 2))
    def part(name, size, local, mm, bevel):
        box(name, size, C + R @ Vector(local), mm, bevel, rot=(0, 0, a))
    part('body', (sx, sy, sz), (0, 0, 0), m, .012)
    # two top flaps meeting in the middle, with a shadow line between them
    for s in (-1, 1):
        part('flap', (sx - .012, sy / 2 - .006, .008), (0, s * (sy / 4 + .001), sz / 2 + .002), m, .0025)
    tw = .085
    part('tape', (sx + .006, tw, .0025), (0, 0, sz / 2 + .0072), tape, .0006)
    for s in (-1, 1):
        part('tend', (.003, tw, .12), (s * (sx / 2 + .0016), 0, sz / 2 - .055), tape, .0006)
    if mark:
        # "this way up": two arrows and a bar on the front face
        for dx in (-.035, .035):
            cx = -sx * .28 + dx
            part('stem', (.011, .002, .07), (cx, -sy / 2 - .001, -sz * .08), ink, 0)
            for s in (-1, 1):
                box('head', (.011, .002, .042), C + R @ Vector((cx + s * .013, -sy / 2 - .0012, -sz * .08 + .026)), ink, 0, rot=(0, -s * .72, a))
        part('bar', (.15, .002, .011), (-sx * .28, -sy / 2 - .001, -sz * .08 - .05), ink, 0)
        part('label', (sx * .28, .0016, sz * .3), (sx * .2, -sy / 2 - .0012, sz * .1), label, 0)
        for k in range(3):
            part('line', (sx * (.2 - k * .03), .0006, .008), (sx * (.17 - k * .008), -sy / 2 - .0022, sz * (.19 - k * .075)), ink, 0)


# x, y, height of the base, width, depth, height, turn, printed
A = (-.02, .02, 0, .66, .5, .44, .10, True)
STACKS = {
    'studio': [(.14, 0, 0, .66, .5, .44, -.12, True), (.12, .02, .448, .46, .4, .30, .14, True), (.66, -.22, 0, .36, .3, .24, .32, False)],
    'one': [(-.16, .02, 0, .66, .5, .44, .10, True), (.52, -.03, 0, .62, .48, .36, -.14, True), (-.12, .04, .448, .5, .42, .34, -.08, True), (.50, -.03, .368, .44, .36, .27, .22, False), (-.14, .05, .796, .34, .3, .22, .25, False)],
}
STACKS['two'] = STACKS['one'] + [(-.84, .06, 0, .6, .5, .40, -.06, True), (-.82, .08, .408, .5, .4, .34, .12, False), (-.52, -.5, 0, .42, .34, .28, .30, True)]
STACKS['three'] = STACKS['two'] + [(-.80, .08, .756, .42, .34, .28, -.18, True), (-1.48, .02, 0, .58, .48, .46, .14, True), (-1.46, .04, .468, .44, .38, .30, -.1, False)]
STACKS['four'] = STACKS['three'] + [(-1.45, .05, .776, .36, .3, .24, .24, True), (-.12, .05, 1.022, .30, .28, .2, -.2, False), (-1.14, -.52, 0, .5, .4, .34, -.24, True), (.20, -.55, 0, .46, .36, .24, -.34, True)]

wanted = argv[argv.index('--only') + 1].split(',') if '--only' in argv else list(STACKS)
for name in wanted:
    random.seed(3)
    sc = scene(view='AgX', look='AgX - Medium High Contrast', exposure=0.2, transparent=True)
    sc.render.resolution_x, sc.render.resolution_y = int(SIZE[0] * SCALE), int(SIZE[1] * SCALE)
    world(srgb('#efe6d2'), .6)
    kraft = [card('k%d' % i, c, i) for i, c in enumerate(['#bd9263', '#b2865a', '#c49b6d'])]
    tape = mat('tape', srgb('#9a6a35'), .24, Coat_Weight=.4, Coat_Roughness=.18); grain_bump(tape, 9, .16, .01, 3)
    ink = mat('ink', srgb('#3a2a1c'), .8); label = mat('label', srgb('#f1ece0'), .6)
    for i, (x, y, z, sx, sy, sz, a, mark) in enumerate(STACKS[name]):
        carton(x, y, z, sx, sy, sz, a, kraft[i % 3], mark)
    bpy.ops.mesh.primitive_plane_add(size=14); bpy.context.object.is_shadow_catcher = True
    sun((.5, .5, -.72), 3.2, (1, .93, .82), 2.5)
    area((-2.6, -2.2, 2.0), (-.3, 0, .5), 1.8, 26, (.9, .94, 1))
    camera((.4, -5.6, 2.9), (-.36, 0, .50), 74)
    render(name)
    from PIL import Image
    im = Image.open(os.path.join(OUT, name + '.png')).convert('RGBA')
    # drop the last faint grain of the shadow catcher, which would show as a smudge on a flat colour
    im.putalpha(im.getchannel('A').point(lambda v: max(0, v - 30) * 255 // 225))
    im.save(os.path.join(HERE, 'boxes-%s.webp' % name), 'WEBP', quality=78, method=6)
