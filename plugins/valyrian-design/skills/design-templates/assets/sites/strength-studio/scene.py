"""Blender source for the Plumb Iron pictures.

Run:  python scene.py --shot hero --font big-shoulders-900.ttf --out renders [--w 1800 --h 1150 --spp 160]
The font is Big Shoulders at weight 900, instanced from fonts/bigshoulders.woff2 with fontTools.
Shots: hero, hero-phone, macro, bells, rack, chalk, spr-* (bar loader parts), disc-red, disc-yellow, disc-grey, disc-white.
"""
import bpy, bmesh, math, random, sys, os
from mathutils import Vector, Matrix

argv = sys.argv[1:]
def arg(n, d): return type(d)(argv[argv.index('--' + n) + 1]) if '--' + n in argv else d
SHOT, FONT, OUT = arg('shot', 'hero'), arg('font', ''), arg('out', 'renders')
W, H, SPP = arg('w', 1800), arg('h', 1150), arg('spp', 160)
random.seed(7)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
cy = sc.cycles
cy.device = 'CPU'; cy.samples = SPP; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .025
cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.max_bounces = 6; cy.sample_clamp_indirect = 6
cy.volume_bounces = 1; cy.volume_step_rate = .5
sc.render.resolution_x, sc.render.resolution_y = W, H
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - Medium High Contrast'
font = bpy.data.fonts.load(os.path.abspath(FONT)) if FONT else None

def lin(hexs):
    return tuple(((c / 255) / 12.92) if c / 255 <= .04045 else (((c / 255) + .055) / 1.055) ** 2.4
                 for c in bytes.fromhex(hexs.lstrip('#')))

# ---------- node helper ----------
class G:
    def __init__(s, name):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True
        s.t = s.m.node_tree; s.t.nodes.clear()
        s.out = s.n('OutputMaterial'); s.b = s.n('BsdfPrincipled'); s.l(s.b.outputs[0], s.out.inputs[0])
    def n(s, k, **kw):
        x = s.t.nodes.new('ShaderNode' + k)
        for a, v in kw.items(): setattr(x, a, v)
        return x
    def l(s, a, b): s.t.links.new(a, b)
    def math(s, op, a, b=None, clamp=False):
        x = s.n('Math', operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b)):
            if v is None: continue
            if hasattr(v, 'links'): s.l(v, x.inputs[i])
            else: x.inputs[i].default_value = v
        return x.outputs[0]
    def obj(s): return s.n('TexCoord').outputs['Object']
    def pos(s): return s.n('NewGeometry').outputs['Position']
    def scaled(s, vec, sc3):
        x = s.n('Mapping'); s.l(vec, x.inputs[0]); x.inputs['Scale'].default_value = sc3; return x.outputs[0]
    def noise(s, vec, scale, detail=5, rough=.6):
        x = s.n('TexNoise'); s.l(vec, x.inputs['Vector'])
        x.inputs['Scale'].default_value = scale; x.inputs['Detail'].default_value = detail; x.inputs['Roughness'].default_value = rough
        return x.outputs[0]
    def step(s, v, lo, hi):
        x = s.n('MapRange', interpolation_type='SMOOTHSTEP'); s.l(v, x.inputs[0])
        x.inputs[1].default_value = lo; x.inputs[2].default_value = hi; return x.outputs[0]
    def mix(s, f, a, b):
        x = s.n('Mix', data_type='RGBA')
        for sock, v in ((x.inputs[0], f), (x.inputs[6], a), (x.inputs[7], b)):
            if hasattr(v, 'links'): s.l(v, sock)
            else: sock.default_value = v if isinstance(v, (int, float)) else (*v, 1)
        return x.outputs[2]
    def mixf(s, f, a, b): return s.math('ADD', a if not hasattr(a, 'links') else a, s.math('MULTIPLY', f, s.math('SUBTRACT', b, a)))
    def bump(s, h, dist, strength=1.0, under=None):
        x = s.n('Bump'); s.l(h, x.inputs['Height']); x.inputs['Distance'].default_value = dist; x.inputs['Strength'].default_value = strength
        if under: s.l(under, x.inputs['Normal'])
        return x.outputs[0]
    def put(s, name, v):
        if hasattr(v, 'links'): s.l(v, s.b.inputs[name])
        else: s.b.inputs[name].default_value = (*v, 1) if isinstance(v, tuple) else v

# ---------- materials ----------
def paint(name, colour, chip=.66, chalk=.62, gloss=.38):
    """Painted cast iron: orange peel, chips down to dark iron, fine scratches, chalk dust."""
    g = G(name); v = g.obj()
    big = g.noise(v, 7, 6, .7); mid = g.noise(v, 38, 8, .72); fine = g.noise(v, 420, 3, .6)
    chips = g.step(g.math('ADD', g.math('MULTIPLY', mid, .8), g.math('MULTIPLY', big, .35)), chip, chip + .012)
    lip = g.step(g.math('ADD', g.math('MULTIPLY', mid, .8), g.math('MULTIPLY', big, .35)), chip - .02, chip - .004)
    scr = g.step(g.noise(g.scaled(v, (1, 1, .05)), 260, 2, .5), .69, .72)
    scr = g.math('MULTIPLY', scr, g.step(g.noise(v, 11, 3), .5, .62))
    dust = g.math('MULTIPLY', g.step(g.noise(v, 9, 9, .8), chalk - .06, chalk + .2), g.step(fine, .34, .62))
    base = g.mix(g.step(big, .3, .7), tuple(c * .78 for c in colour), colour)
    base = g.mix(scr, base, tuple(min(1, c * 1.6 + .08) for c in colour))
    iron = g.mix(g.step(fine, .4, .65), (.12, .075, .05), (.42, .39, .36))
    col = g.mix(chips, base, iron)
    col = g.mix(dust, col, (.78, .76, .71))
    g.put('Base Color', col)
    g.put('Metallic', g.math('MULTIPLY', chips, .85))
    rough = g.math('ADD', gloss - .1, g.math('MULTIPLY', g.noise(v, 24, 5), .2))
    g.put('Roughness', g.math('MAXIMUM', rough, g.math('MULTIPLY', dust, .95)))
    n1 = g.bump(g.noise(v, 310, 4, .55), .00035)
    n2 = g.bump(g.math('SUBTRACT', 1, lip), .0006, under=n1)
    g.l(n2, g.b.inputs['Normal'])
    return g.m

def steel(name, tone=.55, rough=.26, knurl=False, ring=1400):
    g = G(name); v = g.obj()
    brush = g.noise(g.scaled(v, (14, 1, 1)), 120, 3, .6)
    blot = g.noise(v, 30, 8, .75)
    col = g.mix(g.step(blot, .42, .66), (tone * .55, tone * .5, tone * .46), (tone, tone * .98, tone * .95))
    col = g.mix(g.step(g.noise(v, 90, 6, .8), .62, .68), col, (.09, .055, .035))
    col = g.mix(g.math('MULTIPLY', g.step(g.noise(v, 18, 8, .8), .56, .72), .8), col, (.7, .68, .64))
    g.put('Base Color', col); g.put('Metallic', 1.0)
    g.put('Roughness', g.math('ADD', rough - .12, g.math('MULTIPLY', brush, .26)))
    rings = g.math('SINE', g.math('MULTIPLY', g.n('SeparateXYZ').outputs[0], 1.0))
    sep = g.n('SeparateXYZ'); g.l(v, sep.inputs[0])
    if knurl:
        ang = g.math('MULTIPLY', g.math('ARCTAN2', sep.outputs['Z'], sep.outputs['Y']), 46)
        ax = g.math('MULTIPLY', sep.outputs['X'], 3600)
        a = g.math('ABSOLUTE', g.math('SINE', g.math('ADD', ax, ang)))
        b = g.math('ABSOLUTE', g.math('SINE', g.math('SUBTRACT', ax, ang)))
        h = g.math('MINIMUM', a, b)
        g.l(g.bump(h, .0011), g.b.inputs['Normal'])
    else:
        rings = g.math('SINE', g.math('MULTIPLY', sep.outputs['X'], ring * 2))
        g.l(g.bump(g.math('ADD', g.math('MULTIPLY', rings, .12), brush), .00018), g.b.inputs['Normal'])
    return g.m

def rubber():
    g = G('rubber'); p = g.pos()
    fine = g.noise(p, 260, 4, .6); wide = g.noise(p, 2.2, 7, .72)
    col = g.mix(g.step(wide, .35, .7), (.008, .008, .009), (.024, .023, .023))
    for colour, scale, seed in ((lin('#B8B2A8'), 190, 0), (lin('#B8352A'), 120, 3.1)):
        vor = g.n('TexVoronoi'); g.l(g.scaled(p, (1, 1, 1)), vor.inputs['Vector']); vor.inputs['Scale'].default_value = scale
        sp = g.n('SeparateColor'); g.l(vor.outputs['Color'], sp.inputs[0])
        fleck = g.math('MULTIPLY', g.math('GREATER_THAN', sp.outputs[int(seed) % 3], .9), g.math('LESS_THAN', vor.outputs['Distance'], .32))
        col = g.mix(g.math('MULTIPLY', fleck, .75), col, colour)
    scuff = g.math('MULTIPLY', g.step(g.noise(g.scaled(p, (1.2, 9, 1)), 7, 9, .78), .56, .74), g.step(wide, .4, .65))
    col = g.mix(g.math('MULTIPLY', scuff, .55), col, (.22, .21, .2))
    chalk = g.math('MULTIPLY', g.step(g.noise(p, 4.2, 12, .82), .54, .74), g.step(fine, .3, .7))
    col = g.mix(chalk, col, (.7, .68, .63))
    seam = g.n('TexBrick'); g.l(p, seam.inputs['Vector']); seam.offset = 0
    for k, val in (('Scale', 1.0), ('Mortar Size', .004), ('Brick Width', 1.0), ('Row Height', 1.0)): seam.inputs[k].default_value = val
    col = g.mix(seam.outputs['Fac'], col, (.002, .002, .002))
    g.put('Base Color', col)
    g.put('Roughness', g.math('ADD', .42, g.math('MULTIPLY', g.noise(p, 9, 6), .42)))
    n1 = g.bump(g.math('ADD', fine, g.math('MULTIPLY', g.noise(p, 70, 3), .8)), .0016)
    g.l(g.bump(g.math('SUBTRACT', 1, seam.outputs['Fac']), .004, under=n1), g.b.inputs['Normal'])
    return g.m

def wall(colour):
    """Painted blockwork."""
    g = G('wall'); p = g.pos()
    sep = g.n('SeparateXYZ'); g.l(p, sep.inputs[0])
    cmb = g.n('CombineXYZ'); g.l(sep.outputs['X'], cmb.inputs['X']); g.l(sep.outputs['Z'], cmb.inputs['Y'])
    br = g.n('TexBrick'); g.l(cmb.outputs[0], br.inputs['Vector'])
    for k, val in (('Scale', 1.0), ('Mortar Size', .007), ('Mortar Smooth', .6), ('Brick Width', .44), ('Row Height', .22)): br.inputs[k].default_value = val
    g.put('Base Color', g.mix(g.step(g.noise(p, 1.6, 8, .7), .3, .72), tuple(c * .82 for c in colour), colour))
    g.put('Roughness', .62)
    n1 = g.bump(g.noise(p, 95, 8, .7), .006)
    g.l(g.bump(g.math('SUBTRACT', 1, br.outputs['Fac']), .006, under=n1), g.b.inputs['Normal'])
    return g.m

def matte(name, colour, rough=.9):
    g = G(name); g.put('Base Color', colour); g.put('Roughness', rough); return g.m

# ---------- geometry ----------
def link(o):
    sc.collection.objects.link(o); return o

def mesh(name, bm, mat, angle=35):
    bm.normal_update(); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(mat)
    for p in me.polygons: p.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(angle))
    return link(bpy.data.objects.new(name, me))

def lathe_x(name, prof, mat, seg=160, loc=(0, 0, 0)):
    """prof: list of (x, r), revolved about the X axis."""
    bm = bmesh.new()
    rings = [[bm.verts.new((x, r * math.cos(2 * math.pi * j / seg), r * math.sin(2 * math.pi * j / seg))) for j in range(seg)] for x, r in prof]
    for a, b in zip(rings, rings[1:]):
        for j in range(seg): bm.faces.new((a[j], a[(j + 1) % seg], b[(j + 1) % seg], b[j]))
    for r in (rings[0], rings[-1]): bm.faces.new(r)
    o = mesh(name, bm, mat); o.location = loc; return o

def bevel(o, w, seg=3):
    m = o.modifiers.new('b', 'BEVEL'); m.width = w; m.segments = seg; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(25); m.harden_normals = False
    return o

def text(body, size, depth, mat, name='t'):
    cu = bpy.data.curves.new(name, 'FONT'); cu.body = body; cu.size = size
    if font: cu.font = font
    cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.extrude = depth; cu.bevel_depth = size * .006; cu.bevel_resolution = 2; cu.space_character = 1.05
    cu.materials.append(mat)
    return link(bpy.data.objects.new(name, cu))

def plate(x, R, T, colour_mat, letter_mat, label, turn=0.0, z=.225, covered=0.0):
    """One plate whose outer face points to +X."""
    h = T / 2; dish = h - min(.014, T * .3)
    hub = min(.068, R * .42); rim = R - min(.034, R * .2)
    face = [(h - .004, .0255), (h, .029), (h, hub - .008), (h - .003, hub), (dish, hub + .012), (dish, rim - .010), (h - .003, rim), (h, rim + .006),
            (h, R - .010), (h - .002, R - .004), (h - .007, R)]
    prof = [(-a, r) for a, r in face] + [(a, r) for a, r in reversed(face)]
    o = lathe_x('plate', prof, colour_mat, loc=(x, 0, z))
    root = link(bpy.data.objects.new('plateroot', None)); root.location = (x, 0, z); root.rotation_euler = (turn, 0, 0)
    face_rot = Matrix(((0, 0, 1), (1, 0, 0), (0, 1, 0))).to_4x4()   # text right = +Y, up = +Z, out = +X
    def put(t, dy, dz, spin=0.0):
        t.parent = root
        t.matrix_parent_inverse = Matrix()
        m = Matrix.Translation((dish + .001, dy, dz)) @ face_rot @ Matrix.Rotation(spin, 4, 'Z')
        t.location, t.rotation_euler = m.to_translation(), m.to_euler()
    inner = max(hub + .012, covered + .004)      # the next plate hides everything inside its radius
    mid = (inner + rim - .008) / 2
    room = rim - .008 - inner
    def arc(word, sz, centre, top):
        step = sz * .60
        total = step * len(word) / mid
        for i, ch in enumerate(word):
            if ch == ' ': continue
            off = (i + .5) * step / mid - total / 2
            a = centre - off if top else centre + off
            put(text(ch, sz, .0018, letter_mat), mid * math.cos(a), mid * math.sin(a), a - math.pi / 2 if top else a + math.pi / 2)
    if covered:
        sz = min(.062, room * .96)
        if R > .19:
            arc('PLUMB IRON', sz * .84, math.radians(112), True)
            arc(label, sz, math.radians(222), False)
        else:
            arc(label, sz, math.radians(150), True)
    else:
        put(text(label.split()[0], min(.075, room * 1.1), .0022, letter_mat), 0, mid)
        put(text('KG', min(.04, room * .6), .0022, letter_mat), 0, -mid)
    return o

def barbell(x0=0.0):
    st = steel('sleeve', .62, .24); kn = steel('knurl', .42, .34, knurl=True); dk = steel('collar', .32, .36)
    z = .225
    lathe_x('shaft', [(-1.30, .0138), (-.02, .0138)], st, 96, (x0, 0, z))
    lathe_x('knurled', [(-.66, .01405), (-.16, .01405)], kn, 192, (x0, 0, z))
    bevel(lathe_x('inner', [(-.035, .016), (-.03, .034), (.004, .034), (.008, .030), (.012, .030)], st, 128, (x0, 0, z)), .0015)
    bevel(lathe_x('sleeve', [(.012, .0248), (.395, .0248), (.398, .022), (.399, .014), (.394, .012), (.394, .0001)], st, 128, (x0, 0, z)), .001)
    reds = paint('red', lin('#D8260F'), chip=.69, chalk=.60, gloss=.36)
    yel = paint('yellow', lin('#FFBC00'), chip=.69, chalk=.62)
    grey = paint('grey', lin('#55555A'), chip=.70, chalk=.62, gloss=.44)
    blk = paint('black', lin('#1B1B1C'), chip=.70, chalk=.66, gloss=.46)
    white = paint('lettering', lin('#F1ECE0'), chip=.72, chalk=.8, gloss=.45)
    ink = paint('ink', lin('#171717'), chip=.69, chalk=.8)
    x = x0 + .012
    for R, T, m, lm, lab, turn, cov in ((.225, .058, reds, white, '25 KG', -.05, .150), (.150, .040, yel, ink, '10 KG', .10, .092), (.092, .028, grey, white, '5 KG', -.12, 0)):
        plate(x + T / 2 + .0015, R, T, m, lm, lab, turn, covered=cov)
        x += T + .003
    bevel(lathe_x('clamp', [(0, .027), (0, .040), (.008, .046), (.040, .046), (.048, .040), (.048, .027)], dk, 128, (x + .004, 0, z)), .0015)
    lathe_x('clampgrip', [(.012, .0465), (.036, .0465)], kn, 192, (x + .004, 0, z))
    # far end, out of focus
    x = x0 - 1.30
    for R, T, m in ((.225, .052, reds), (.190, .040, yel)):
        lathe_x('farplate', [(-T / 2, .026), (-T / 2, R - .008), (-T / 2 + .008, R), (T / 2 - .008, R), (T / 2, R - .008), (T / 2, .026)], m, 96, (x - T / 2, 0, z))
        x -= T + .003

def floor(mat=None, size=14):
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=size)
    return mesh('floor', bm, mat or rubber())

def backwall(y, mat):
    bm = bmesh.new()
    vs = [bm.verts.new(p) for p in ((-40, y, -.1), (20, y, -.1), (20, y, 12), (-40, y, 12))]
    bm.faces.new(vs); return mesh('wall', bm, mat)

def crumbs(centre, spread, n, rmin, rmax, mat, ground=True):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1)
    me = bpy.data.meshes.new('crumb'); bm.to_mesh(me); bm.free(); me.materials.append(mat)
    for _ in range(n):
        o = link(bpy.data.objects.new('c', me))
        r = rmin + (rmax - rmin) * random.random() ** 4
        x, y = random.gauss(centre[0], spread[0]), random.gauss(centre[1], spread[1])
        zz = r * .15 if ground else abs(random.gauss(centre[2], spread[2]))
        o.location = (x, y, zz); o.scale = (r, r * random.uniform(.6, 1.3), r * random.uniform(.18, .5 if ground else 1.0))
        o.rotation_euler = (random.random() * 3, random.random() * 3, random.random() * 6)

def puff(centre, radii, density, seed):
    """A soft, broken cloud of chalk."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=2)
    me = bpy.data.meshes.new('puff'); bm.to_mesh(me); bm.free()
    o = link(bpy.data.objects.new('puff', me)); o.location = centre; o.scale = radii
    m = bpy.data.materials.new('dust'); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
    def n(k): return t.nodes.new(k)
    out = n('ShaderNodeOutputMaterial'); vol = n('ShaderNodeVolumePrincipled'); t.links.new(vol.outputs[0], out.inputs['Volume'])
    vol.inputs['Color'].default_value = (.92, .9, .86, 1); vol.inputs['Anisotropy'].default_value = .35
    tc = n('ShaderNodeTexCoord'); ln = n('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; t.links.new(tc.outputs['Object'], ln.inputs[0])
    add = n('ShaderNodeVectorMath'); add.operation = 'ADD'; add.inputs[1].default_value = (seed, seed * 2, seed * 3); t.links.new(tc.outputs['Object'], add.inputs[0])
    nz = n('ShaderNodeTexNoise'); t.links.new(add.outputs[0], nz.inputs['Vector']); nz.inputs['Scale'].default_value = 2.1
    nz.inputs['Detail'].default_value = 9; nz.inputs['Roughness'].default_value = .72; nz.inputs['Distortion'].default_value = .7
    def mr(src, a, b, c, d):
        x = n('ShaderNodeMapRange'); x.interpolation_type = 'SMOOTHSTEP'; t.links.new(src, x.inputs[0])
        for i, v in zip((1, 2, 3, 4), (a, b, c, d)): x.inputs[i].default_value = v
        return x.outputs[0]
    mul = n('ShaderNodeMath'); mul.operation = 'MULTIPLY'
    t.links.new(mr(nz.outputs[0], .48, .70, 0, 1), mul.inputs[0]); t.links.new(mr(ln.outputs['Value'], .25, 1.0, 1, 0), mul.inputs[1])
    k = n('ShaderNodeMath'); k.operation = 'MULTIPLY'; k.inputs[1].default_value = density; t.links.new(mul.outputs[0], k.inputs[0])
    t.links.new(k.outputs[0], vol.inputs['Density'])
    me.materials.append(m)
    return o

# ---------- light and camera ----------
def aim(o, at): o.rotation_euler = (Vector(at) - o.location).to_track_quat('-Z', 'Y').to_euler()

def sun(direction, strength, angle, colour=(1, .96, .9)):
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = strength; l.angle = math.radians(angle); l.color = colour
    o = link(bpy.data.objects.new('sun', l)); o.rotation_euler = (-Vector(direction)).to_track_quat('-Z', 'Y').to_euler(); return o

def area(loc, at, size, power, colour=(1, 1, 1), sy=None):
    l = bpy.data.lights.new('a', 'AREA'); l.energy = power; l.color = colour; l.size = size
    if sy: l.shape = 'RECTANGLE'; l.size_y = sy
    o = link(bpy.data.objects.new('a', l)); o.location = loc; aim(o, at); o.visible_camera = False; return o

def world(colour, strength):
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (*colour, 1); bg.inputs[1].default_value = strength

def camera(loc, at, lens, fstop, focus, shift=(0, 0)):
    c = bpy.data.cameras.new('c'); c.lens = lens; c.sensor_width = 36; c.shift_x, c.shift_y = shift
    c.dof.use_dof = True; c.dof.aperture_fstop = fstop; c.dof.focus_distance = (Vector(focus) - Vector(loc)).length
    o = link(bpy.data.objects.new('c', c)); o.location = loc; aim(o, at); sc.camera = o

# ---------- shots ----------
def hero(phone=False):
    barbell(0.0)
    floor(); backwall(2.3, wall(lin('#B72A18')))
    chalk = matte('chalk', (.82, .8, .75))
    crumbs((.22, -.2), (.12, .07), 700, .0007, .0055, chalk)
    crumbs((.05, -.1), (.35, .22), 600, .0005, .0028, chalk)
    crumbs((.13, -.08, .3), (.2, .12, .15), 500, .00035, .0014, chalk, ground=False)
    puff((.04, .14, .24), (.34, .22, .30), 20, 1.3)
    puff((-.22, .08, .12), (.34, .2, .15), 14, 4.2)
    flag((-1.33, 0, .2), (.66, -.48, .55), .48)        # holds the far plates back behind the headline
    world((.35, .33, .32), .35)
    sun((.66, -.48, .55), 5.0, .9)                      # hard key from the right, a window's edge
    area((-1.0, .9, 1.0), (.0, .1, .25), .25, 26)        # back light through the dust
    area((.2, -1.8, .9), (0, 0, .2), 1.6, 6, (.86, .9, 1))
    if phone:
        camera((1.30, -1.14, .50), (.12, 0, .29), 70, 2.8, (.09, -.11, .30))
    else:
        camera((1.18, -1.04, .44), (.07, 0, .262), 47, 2.8, (.09, -.11, .30), shift=(-.215, .025))

def macro():
    barbell(0.0)
    floor(); backwall(2.0, wall(lin('#D9930A')))
    crumbs((.14, -.19, .2), (.05, .03, .1), 260, .0003, .0011, matte('chalk', (.82, .8, .75)), ground=False)
    world((.3, .3, .3), .25)
    sun((.34, -.5, .8), 4.6, .8)                          # raking across the face
    area((.55, -.3, .1), (.1, 0, .25), .5, 3, (.86, .9, 1))
    camera((.66, -.40, .50), (.07, -.055, .33), 90, 3.2, (.11, -.085, .355))

def kettlebell(x, y, r, mat, letter, label):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=6, radius=r)
    for v in bm.verts:
        v.co.z *= .93
        if v.co.z < -.74 * r: v.co.z = -.74 * r
    o = mesh('bell', bm, mat, 40); o.location = (x, y, .74 * r); bevel(o, r * .05, 4)
    pts = [(-.62, .52), (-.70, 1.02), (-.56, 1.40), (-.20, 1.52), (.20, 1.52), (.56, 1.40), (.70, 1.02), (.62, .52)]
    cu = bpy.data.curves.new('h', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r * .15; cu.bevel_resolution = 8; cu.resolution_u = 24
    sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts) - 1)
    for p, (px, pz) in zip(sp.bezier_points, pts):
        p.co = (px * r, 0, pz * r); p.handle_left_type = p.handle_right_type = 'AUTO'
    cu.materials.append(mat)
    h = link(bpy.data.objects.new('h', cu)); h.location = (x, y, .74 * r)
    # flat boss on the front that carries the number
    boss = lathe_x('boss', [(0, r * .50), (r * .10, r * .50), (r * .14, r * .46)], mat, 96, (x, y - r * .90, .74 * r))
    boss.rotation_euler = (0, 0, -math.pi / 2); bevel(boss, r * .02)
    t = text(label, r * .68, r * .02, letter); t.location = (x, y - r * 1.045, .74 * r + r * .02); t.rotation_euler = (math.pi / 2, 0, 0)

def bells():
    white = paint('lettering', lin('#F1ECE0'), chip=.66, chalk=.8)
    ink = paint('ink', lin('#171717'), chip=.69, chalk=.8)
    x = -.62
    for label, r, hexc, lm in (('8', .086, '#FFBC00', ink), ('12', .100, '#D8260F', white), ('16', .112, '#4A4A4E', white), ('24', .128, '#1B1B1C', white), ('32', .142, '#D8260F', white)):
        x += r
        kettlebell(x, random.uniform(-.025, .025), r, paint('p' + label, lin(hexc), chip=.685, chalk=.66, gloss=.44), lm, label)
        x += r + .045
    floor(); backwall(.55, wall(lin('#E9E3D8')))
    chalk = matte('chalk', (.82, .8, .75))
    crumbs((0, -.2), (.4, .1), 500, .0005, .0026, chalk)
    world((.55, .56, .6), .45)
    sun((-.55, -.5, .62), 3.6, .7)
    camera((.36, -1.95, .56), (.015, 0, .17), 62, 4.5, (0, -.11, .12))

def flag(point, direction, size, dist=1.5):
    """A black card off camera that throws a shadow, as a photographer would, to hold one thing back."""
    d = Vector(direction).normalized()
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=size)
    o = mesh('flag', bm, matte('black-card', (0, 0, 0)))
    o.location = Vector(point) + d * dist
    o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    o.visible_camera = o.visible_glossy = o.visible_diffuse = False

def box(name, size, loc, mat, edge=.004):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co.x *= size[0]; v.co.y *= size[1]; v.co.z *= size[2]
    o = mesh(name, bm, mat); o.location = loc; bevel(o, edge); return o

def rack():
    before = set(sc.collection.objects)
    barbell(0.0)
    group = link(bpy.data.objects.new('lift', None)); group.location = (.65, 0, .90)
    for o in set(sc.collection.objects) - before - {group}:
        if o.parent is None: o.parent = group
    frame = paint('frame', lin('#1C1C1E'), chip=.69, chalk=.64, gloss=.42)
    hook = paint('hook', lin('#D8260F'), chip=.69, chalk=.66)
    hole = matte('hole', (.001, .001, .001))
    for side in (-.54, .54):
        box('upright', (.075, .075, 2.3), (side, .085, 1.15), frame)
        box('foot', (.09, .75, .06), (side, .2, .03), frame)
        for i in range(34):
            o = lathe_x('hole', [(0, .011), (.002, .010), (.002, .0001)], hole, 32, (side, .0465, .32 + i * .056))
            o.rotation_euler = (0, 0, -math.pi / 2)
        box('jback', (.085, .02, .2), (side, .038, 1.05), hook)
        box('jseat', (.085, .09, .02), (side, -.012, 1.10), hook)
        box('jlip', (.085, .018, .06), (side, -.052, 1.125), hook)
    box('top', (1.16, .075, .075), (0, .085, 2.3), frame)
    floor(); backwall(.9, wall(lin('#D79A06')))
    crumbs((0, -.1), (.35, .15), 500, .0006, .004, matte('chalk', (.82, .8, .75)))
    world((.4, .38, .36), .35)
    sun((.7, -.45, .5), 4.6, .9)
    area((-1.2, -.6, 1.6), (0, 0, 1), .8, 8, (.86, .9, 1))
    camera((1.62, -1.85, 1.44), (.06, 0, .96), 47, 3.5, (.45, -.1, 1.12))

def rope(centre, turns, r0, gap, mat):
    n = int(turns * 420)
    path = []
    for i in range(n):
        a = i / n * turns * 2 * math.pi
        r = r0 + gap * a / (2 * math.pi)
        path.append(Vector((centre[0] + r * math.cos(a), centre[1] + r * math.sin(a), .022)))
    # a loose tail leaving the coil
    end, tangent = path[-1], (path[-1] - path[-2]).normalized()
    for i in range(1, 260):
        t = i / 260
        path.append(end + tangent * (t * .45) + Vector((-t * t * .12, t * t * .05, 0)))
    for k in range(3):
        cu = bpy.data.curves.new('rope', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = .0105; cu.bevel_resolution = 4; cu.use_fill_caps = True
        sp = cu.splines.new('POLY'); sp.points.add(len(path) - 1)
        length = 0
        for i, p in enumerate(path):
            if i: length += (p - path[i - 1]).length
            tg = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
            side = tg.cross(Vector((0, 0, 1))).normalized()
            a = length * 62 + k * 2 * math.pi / 3
            q = p + side * math.cos(a) * .0088 + Vector((0, 0, math.sin(a) * .0088))
            sp.points[i].co = (*q, 1)
        cu.materials.append(mat); link(bpy.data.objects.new('rope', cu))

def chalk_from_above():
    chalk = matte('chalk', (.83, .81, .76))
    g = G('rope'); v = g.obj()
    g.put('Base Color', g.mix(g.step(g.noise(v, 30, 8, .7), .35, .68), lin('#8C744F'), lin('#CBB68C')))
    g.put('Roughness', .92); g.l(g.bump(g.noise(g.scaled(v, (1, 1, 1)), 420, 4), .0022), g.b.inputs['Normal'])
    rope((-.25, .03), 4.2, .075, .046, g.m)
    cm = G('block'); cm.put('Base Color', (.84, .82, .77)); cm.put('Roughness', .95)
    cm.l(cm.bump(cm.noise(cm.obj(), 70, 8, .75), .006), cm.b.inputs['Normal'])
    for loc, size, turn in (((.17, .09, .028), (.11, .075, .055), .4), ((.31, -.02, .028), (.11, .075, .055), -.5), ((.20, -.11, .018), (.05, .06, .035), 1.1)):
        o = box('block', size, loc, cm.m, .009); o.rotation_euler = (0, 0, turn)
    crumbs((.2, -.04), (.1, .08), 1500, .0006, .006, chalk)
    crumbs((.22, -.13), (.05, .04), 90, .006, .016, chalk)
    crumbs((0, 0), (.4, .25), 700, .0004, .002, chalk)
    floor()
    world((.4, .4, .42), .3)
    sun((-.75, .4, .42), 4.4, .8)
    camera((0, -.34, 1.25), (0, -.01, 0), 62, 3.5, (.18, .02, .04))

PPM = 800   # pixels per metre in every bar-loader sprite
SPR = {'25': (.225, .058, 'red'), '20': (.225, .048, 'grey'), '15': (.190, .040, 'yellow'), '10': (.160, .036, 'white'),
       '5': (.120, .030, 'red'), '2.5': (.096, .022, 'grey'), '1.25': (.078, .018, 'yellow')}

def sprite(which):
    """Parts of the bar loader, seen from 30 degrees off side on, with no perspective so they stack exactly."""
    st = steel('sleeve', .62, .24); dk = steel('collar', .32, .36)
    w, h, at = .32, .48, (0, 0, 0)
    if which == 'bar':
        w, h, at = .70, .10, (.12, 0, 0)
        lathe_x('shaft', [(-.30, .0138), (-.02, .0138)], st, 96)
        bevel(lathe_x('inner', [(-.035, .016), (-.03, .034), (.004, .034), (.008, .030), (.012, .030)], st, 128), .0015)
        bevel(lathe_x('sleeve', [(.012, .0248), (.395, .0248), (.398, .022), (.399, .014), (.394, .012), (.394, .0001)], st, 128), .001)
    elif which == 'clamp':
        lathe_x('stub', [(0, .0249), (.09, .0249)], st, 128)
        bevel(lathe_x('clamp', [(0, .027), (0, .040), (.008, .046), (.040, .046), (.048, .040), (.048, .027)], dk, 128), .0015)
    else:
        R, T, colour = SPR[which]
        hexc = {'red': '#D8260F', 'yellow': '#FFBC00', 'grey': '#55555A', 'white': '#EDE8DC'}[colour]
        dark = colour in ('yellow', 'white')
        lm = paint('lettering', lin('#171717' if dark else '#F1ECE0'), chip=.72, chalk=.8)
        plate(0, R, T, paint(colour, lin(hexc), chip=.69, chalk=.63), lm, which + ' KG', z=0)
    world((.45, .45, .47), .55)
    sun((.15, -.7, .7), 3.6, 4)
    a = math.radians(30)
    c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = max(w, h)
    o = link(bpy.data.objects.new('c', c)); o.location = Vector(at) + Vector((math.sin(a), -math.cos(a), 0)) * 3; aim(o, at); sc.camera = o
    sc.render.film_transparent = True
    sc.render.resolution_x, sc.render.resolution_y = round(w * PPM), round(h * PPM)

def disc(colour):
    """One plate seen square on, on a clear ground, for the marquee. The page paints the words on it."""
    R = .225
    face = [(.020, .030), (.028, .034), (.028, .060), (.022, .066), (.012, .074), (.012, .196), (.022, .204), (.026, .210), (.026, .218), (.022, .223), (.016, .225)]
    prof = [(-a, r) for a, r in face] + [(a, r) for a, r in reversed(face)]
    lathe_x('disc', prof, paint(colour, lin({'red': '#D8260F', 'yellow': '#FFBC00', 'grey': '#4C4C50', 'white': '#EDE8DC'}[colour]), chip=.70, chalk=.66), seg=200)
    bevel(lathe_x('bush', [(.012, .0262), (.031, .0262), (.033, .030), (.033, .040), (.029, .044), (.012, .044)], steel('bush', .5, .3), 128), .001)
    world((.5, .5, .52), .5)
    sun((.7, -.5, .6), 3.4, 3)
    c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = .456
    o = link(bpy.data.objects.new('c', c)); o.location = (2, 0, 0); aim(o, (0, 0, 0)); sc.camera = o
    sc.render.film_transparent = True

{**{'disc-' + k: (lambda k=k: disc(k)) for k in ('red', 'yellow', 'grey', 'white')}, 'hero': hero, 'rack': rack, 'chalk': chalk_from_above, **{'spr-' + k: (lambda k=k: sprite(k)) for k in ['bar', 'clamp', *SPR]}, 'hero-phone': lambda: hero(True), 'macro': macro, 'bells': bells}[SHOT]()
os.makedirs(OUT, exist_ok=True)
sc.render.image_settings.file_format = 'PNG'
sc.render.filepath = os.path.abspath(f'{OUT}/{SHOT}.png')
bpy.ops.render.render(write_still=True)
