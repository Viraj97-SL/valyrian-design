"""Shared helpers for the stage 1 stills. Units are decimetres-ish, Z up."""
import bpy, bmesh, math, sys, os, random
from mathutils import Vector, Matrix
from PIL import Image, ImageDraw, ImageFont

# Work folder: fonts/<name>.ttf (static cuts made from design-library with fontTools) and out/.
SP = os.environ.get('SCENE_DIR', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'work'))
FONTS, OUT = SP + '/fonts/', SP + '/out/'
DRAFT = '--draft' in sys.argv
random.seed(7)


def lin(h):
    h = h.lstrip('#')
    f = lambda c: c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4
    return tuple(f(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4))


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    c = sc.cycles
    c.device = 'CPU'
    c.samples = 24 if DRAFT else 96
    c.use_adaptive_sampling = True
    c.adaptive_threshold = .02
    c.use_denoising = True
    c.denoiser = 'OPENIMAGEDENOISE'
    c.max_bounces = 8
    c.transparent_max_bounces = 16
    c.sample_clamp_indirect = 4
    sc.render.resolution_x, sc.render.resolution_y = (600, 450) if DRAFT else (1200, 900)
    sc.view_settings.view_transform = 'AgX'
    try:
        sc.view_settings.look = 'AgX - Medium High Contrast'
    except Exception:
        pass
    return sc


# ---------- materials ----------
class M:
    def __init__(s, name, color=None, rough=.5, metal=0, **kw):
        s.m = bpy.data.materials.new(name)
        s.m.use_nodes = True
        s.t = s.m.node_tree
        s.b = s.t.nodes['Principled BSDF']
        if color is not None:
            s.set(Base_Color=(*(lin(color) if isinstance(color, str) else color), 1))
        s.set(Roughness=rough, Metallic=metal, **kw)

    def set(s, **kw):
        for k, v in kw.items():
            s.b.inputs[k.replace('_', ' ')].default_value = v

    def n(s, kind, **kw):
        x = s.t.nodes.new('ShaderNode' + kind)
        for k, v in kw.items():
            setattr(x, k, v)
        return x

    def l(s, a, b):
        s.t.links.new(a, b)

    def coords(s, scale=(1, 1, 1), kind='Object'):
        tc, mp = s.n('TexCoord'), s.n('Mapping')
        s.l(tc.outputs[kind], mp.inputs[0])
        mp.inputs['Scale'].default_value = scale
        return mp.outputs[0]

    def noise(s, scale, vec=None, detail=6, rough=.6, dist=0):
        x = s.n('TexNoise')
        s.l(vec or s.coords(), x.inputs['Vector'])
        for k, v in (('Scale', scale), ('Detail', detail), ('Roughness', rough), ('Distortion', dist)):
            x.inputs[k].default_value = v
        return x.outputs[0]

    def ramp(s, fac, stops):
        x = s.n('ValToRGB')
        s.l(fac, x.inputs[0])
        e = x.color_ramp.elements
        while len(e) < len(stops):
            e.new(.5)
        for i, (p, col) in enumerate(stops):
            e[i].position = p
            e[i].color = (*(lin(col) if isinstance(col, str) else col), 1)
        return x.outputs[0]

    def maprange(s, fac, lo, hi):
        x = s.n('MapRange')
        s.l(fac, x.inputs[0])
        x.inputs['From Min'].default_value, x.inputs['From Max'].default_value = .3, .7
        x.inputs['To Min'].default_value, x.inputs['To Max'].default_value = lo, hi
        return x.outputs[0]

    def bump(s, height, strength, dist):
        x = s.n('Bump')
        s.l(height, x.inputs['Height'])
        x.inputs['Strength'].default_value = strength
        x.inputs['Distance'].default_value = dist
        prev = s.b.inputs['Normal']
        if prev.links:
            s.l(prev.links[0].from_socket, x.inputs['Normal'])
        s.l(x.outputs[0], prev)


def wood(name, dark, light, grain=(1.2, 14, 14), rough=.42, coat=.2):
    m = M(name, rough=rough)
    v = m.coords(grain)
    f = m.noise(1.0, v, 8, .62, 2.4)
    fine = m.noise(9, m.coords((grain[0], grain[1] * 2, grain[2] * 2)), 3)
    mix = m.n('Math', operation='MULTIPLY_ADD')
    m.l(fine, mix.inputs[0])
    mix.inputs[1].default_value = .35
    m.l(f, mix.inputs[2])
    m.l(m.ramp(mix.outputs[0], [(.52, dark), (.66, light), (.82, dark)]), m.b.inputs['Base Color'])
    m.bump(mix.outputs[0], .25, .02)
    m.set(Coat_Weight=coat, Coat_Roughness=.25)
    return m.m


def paper(name, color, rough=.85, tooth=.25, mottle=.06):
    m = M(name, rough=rough)
    base = lin(color)
    m.l(m.ramp(m.noise(3.2), [(.3, tuple(c * (1 - mottle) for c in base)), (.7, base)]), m.b.inputs['Base Color'])
    m.bump(m.noise(60, detail=3), tooth, .01)
    return m.m


def plaster(name, color, scale=1.4, amount=.14, bumps=.5, rough=.9):
    m = M(name, rough=rough)
    base = lin(color)
    m.l(m.ramp(m.noise(scale, detail=9), [(.32, tuple(c * (1 - amount) for c in base)), (.68, base)]), m.b.inputs['Base Color'])
    m.bump(m.noise(scale * 9, detail=6), bumps, .05)
    m.bump(m.noise(scale * 45), bumps * .6, .01)
    return m.m


def metal(name, color, rough=.28, wear=.18, scale=6):
    m = M(name, color, rough, 1)
    n = m.noise(scale, detail=8, rough=.7)
    m.l(m.maprange(n, rough - wear / 2, rough + wear), m.b.inputs['Roughness'])
    m.bump(m.noise(scale * 30), .08, .004)
    return m.m


def image_mat(name, img, rough=.8, tooth=.2, alpha=False, emit=0):
    """A principled material with a PIL picture as its base colour."""
    path = f'{SP}/out/tex_{name}.png'
    img.save(path)
    m = M(name, rough=rough)
    t = m.n('TexImage', interpolation='Cubic', extension='EXTEND')
    t.image = bpy.data.images.load(path)
    m.l(t.outputs[0], m.b.inputs['Base Color'])
    if alpha:
        m.l(t.outputs[1], m.b.inputs['Alpha'])
    if tooth:
        m.bump(m.noise(60, detail=3), tooth, .008)
    m.set(Specular_IOR_Level=.3)
    return m.m


# ---------- pictures with words ----------
def font(name, size):
    return ImageFont.truetype(f'{FONTS}{name}.ttf', size)


class Sheet:
    """A PIL canvas measured in scene units (ppu pixels per unit)."""

    def __init__(s, w, h, bg, ppu=500):
        s.w, s.h, s.ppu = w, h, ppu
        s.img = Image.new('RGBA', (round(w * ppu), round(h * ppu)), bg)
        s.d = ImageDraw.Draw(s.img)

    def text(s, x, y, txt, fnt, size, fill, anchor='ls', track=0, bold=0):
        f = font(fnt, round(size * s.ppu))
        x, y = x * s.ppu, y * s.ppu
        if not track:
            s.d.text((x, y), txt, font=f, fill=fill, anchor=anchor, stroke_width=bold, stroke_fill=fill)
            return
        adv = [f.getlength(ch) + track * s.ppu for ch in txt]
        total = sum(adv) - track * s.ppu
        x -= total / 2 if anchor[0] == 'm' else total if anchor[0] == 'r' else 0
        for ch, a in zip(txt, adv):
            s.d.text((x, y), ch, font=f, fill=fill, anchor='l' + anchor[1])
            x += a

    def line(s, x1, y1, x2, y2, fill, w=.006):
        s.d.line([x1 * s.ppu, y1 * s.ppu, x2 * s.ppu, y2 * s.ppu], fill=fill, width=max(1, round(w * s.ppu)))

    def rect(s, x1, y1, x2, y2, fill=None, outline=None, w=.006, r=0):
        s.d.rounded_rectangle([x1 * s.ppu, y1 * s.ppu, x2 * s.ppu, y2 * s.ppu], r * s.ppu,
                              fill=fill, outline=outline, width=max(1, round(w * s.ppu)))


# ---------- geometry ----------
def link(name, me, mat, parent=None, loc=(0, 0, 0), rot=(0, 0, 0)):
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    if mat:
        me.materials.append(mat)
    o.location, o.rotation_euler, o.parent = loc, rot, parent
    return o


def empty(loc=(0, 0, 0), rot=(0, 0, 0), parent=None):
    o = bpy.data.objects.new('e', None)
    bpy.context.scene.collection.objects.link(o)
    o.location, o.rotation_euler, o.parent = loc, rot, parent
    return o


def mesh(name, bm, mat, smooth=True, angle=35, **kw):
    me = bpy.data.meshes.new(name)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
        me.set_sharp_from_angle(angle=math.radians(angle))
    return link(name, me, mat, **kw)


def box(size, mat, bevel=.02, seg=3, **kw):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    if bevel:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=seg, affect='EDGES', profile=.5, clamp_overlap=True)
    return mesh('box', bm, mat, angle=40, **kw)


def lathe(profile, mat, seg=96, angle=35, **kw):
    """profile: (radius, z) pairs, bottom to top, around local Z."""
    bm = bmesh.new()
    rings = [[bm.verts.new((r * math.cos(2 * math.pi * j / seg), r * math.sin(2 * math.pi * j / seg), z))
              for j in range(seg)] for r, z in profile]
    for a, b in zip(rings, rings[1:]):
        for j in range(seg):
            bm.faces.new((a[j], a[(j + 1) % seg], b[(j + 1) % seg], b[j]))
    return mesh('lathe', bm, mat, angle=angle, **kw)


def cyl(r, h, mat, bevel=None, seg=96, **kw):
    b = min(r, h) * .12 if bevel is None else bevel
    pr = [(.0001, -h / 2), (r - b, -h / 2), (r - b * .3, -h / 2 + b * .3), (r, -h / 2 + b),
          (r, h / 2 - b), (r - b * .3, h / 2 - b * .3), (r - b, h / 2), (.0001, h / 2)]
    return lathe(pr, mat, seg=seg, **kw)


def torus(R, r, mat, seg=128, sub=20, **kw):
    pr = [(R + r * math.cos(2 * math.pi * i / sub), r * math.sin(2 * math.pi * i / sub)) for i in range(sub + 1)]
    return lathe(pr, mat, seg=seg, angle=60, **kw)


def surface(w, h, mat, fn=None, nx=60, ny=60, thick=0, **kw):
    """A sheet in local XY with UVs; fn(u, v) returns a Z offset (u right, v up, 0..1)."""
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new()
    vs = [[bm.verts.new(((i / nx - .5) * w, (j / ny - .5) * h, fn(i / nx, j / ny) if fn else 0))
           for i in range(nx + 1)] for j in range(ny + 1)]
    for j in range(ny):
        for i in range(nx):
            f = bm.faces.new((vs[j][i], vs[j][i + 1], vs[j + 1][i + 1], vs[j + 1][i]))
            for lp, (di, dj) in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
                lp[uvl].uv = ((i + di) / nx, (j + dj) / ny)
    o = mesh('surf', bm, mat, angle=60, **kw)
    if thick:
        mod = o.modifiers.new('s', 'SOLIDIFY')
        mod.thickness, mod.offset = thick, -1
    return o


def tube(points, r, mat, res=6, **kw):
    cu = bpy.data.curves.new('c', 'CURVE')
    cu.dimensions, cu.bevel_depth, cu.bevel_resolution, cu.use_fill_caps = '3D', r, res, True
    sp = cu.splines.new('BEZIER')
    sp.bezier_points.add(len(points) - 1)
    for p, co in zip(sp.bezier_points, points):
        p.co = co
        p.handle_left_type = p.handle_right_type = 'AUTO'
    o = link('tube', cu, mat, **kw)
    return o


# ---------- light and camera ----------
def aim(o, target):
    o.rotation_euler = (Vector(target) - Vector(o.location)).to_track_quat('-Z', 'Y').to_euler()


def area(loc, target, sx, sy, power, color=(1, 1, 1)):
    l = bpy.data.lights.new('a', 'AREA')
    l.shape, l.size, l.size_y, l.energy, l.color = 'RECTANGLE', sx, sy, power, color
    o = link('a', l, None, loc=loc)
    aim(o, target)
    o.visible_camera = False
    return o


def sun(direction, strength, color=(1, .93, .82), angle=2.0):
    l = bpy.data.lights.new('s', 'SUN')
    l.energy, l.color, l.angle = strength, color, math.radians(angle)
    o = link('s', l, None)
    o.rotation_euler = Vector(direction).to_track_quat('Z', 'Y').to_euler()
    return o


def world(color, strength=1):
    w = bpy.data.worlds.new('w')
    bpy.context.scene.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    bg.inputs[0].default_value = (*(lin(color) if isinstance(color, str) else color), 1)
    bg.inputs[1].default_value = strength


def camera(loc, target, lens=70, fstop=None, focus=None):
    c = bpy.data.cameras.new('c')
    c.lens, c.sensor_width = lens, 36
    o = link('c', c, None, loc=loc)
    aim(o, target)
    bpy.context.scene.camera = o
    if fstop:
        c.dof.use_dof = True
        c.dof.focus_distance = (Vector(focus or target) - Vector(loc)).length
        # scene units are decimetres, so scale the aperture to match
        c.dof.aperture_fstop = fstop
    return o


def render(name):
    sc = bpy.context.scene
    sc.render.image_settings.file_format = 'PNG'
    sc.render.filepath = f'{OUT}{name}.png'
    bpy.ops.render.render(write_still=True)
    print('wrote', sc.render.filepath)
