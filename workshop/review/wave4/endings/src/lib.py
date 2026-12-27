"""Shared set, lights and materials for the stage 1 stills. 1 unit is about 10 cm."""
import bpy, bmesh, math, random, json, os, sys
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view as w2c

argv = sys.argv[1:]
PORTRAIT = '--portrait' in argv
OUT = argv[argv.index('--out') + 1]
SPP = int(argv[argv.index('--spp') + 1]) if '--spp' in argv else 56
NAME = argv[0]
RES = (780, 1688) if PORTRAIT else (1440, 900)
ANCH = {}

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

def lin(h):
    f = lambda c: c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4
    return tuple(f(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4))

def setup(world='cfd6dd', strength=.55, view='AgX', look='AgX - Medium High Contrast', exposure=0.0):
    sc.render.engine = 'CYCLES'; c = sc.cycles
    c.device = 'CPU'; c.samples = SPP; c.use_adaptive_sampling = True; c.adaptive_threshold = .03
    c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 5
    c.caustics_reflective = False; c.caustics_refractive = False; c.sample_clamp_indirect = 4
    sc.render.resolution_x, sc.render.resolution_y = RES
    sc.view_settings.view_transform = view
    try: sc.view_settings.look = look
    except Exception: pass
    sc.view_settings.exposure = exposure
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    bg.inputs[0].default_value = (*lin(world), 1); bg.inputs[1].default_value = strength

def cam(target, dist, width, elev=90, lens=100, fstop=None, focus=None):
    """width = world units across the frame at the target. elev 90 looks straight down, 0 is level."""
    cd = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', cd); sc.collection.objects.link(o)
    cd.lens = lens; cd.sensor_fit = 'HORIZONTAL'; cd.sensor_width = 36
    d = width * lens / 36
    e = math.radians(elev)
    t = Vector(target)
    o.location = t + Vector((0, -math.cos(e) * d, math.sin(e) * d))
    o.rotation_euler = (math.radians(90 - elev), 0, 0)
    if fstop:
        cd.dof.use_dof = True; cd.dof.focus_distance = (Vector(focus or target) - o.location).length
        cd.dof.aperture_fstop = fstop
    sc.camera = o
    bpy.context.view_layer.update()
    return o

def sun(dir_from, energy=3.0, color='fff2e0', angle=3.0):
    l = bpy.data.lights.new('s', 'SUN'); l.energy = energy; l.color = lin(color); l.angle = math.radians(angle)
    o = bpy.data.objects.new('s', l); sc.collection.objects.link(o)
    o.rotation_euler = Vector(dir_from).normalized().to_track_quat('Z', 'Y').to_euler()
    return o

def area(loc, energy, size, color='ffffff', at=(0, 0, 0)):
    l = bpy.data.lights.new('a', 'AREA'); l.energy = energy; l.size = size; l.color = lin(color)
    o = bpy.data.objects.new('a', l); sc.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(loc) - Vector(at)).to_track_quat('Z', 'Y').to_euler()
    return o

def anchor(name, p):
    v = w2c(sc, sc.camera, Vector(p))
    ANCH[name] = [round(v.x, 5), round(1 - v.y, 5)]

# ---------- materials ----------
class M:
    def __init__(s, color='888888', rough=.6, metal=0.0, **kw):
        s.m = bpy.data.materials.new('m'); s.m.use_nodes = True; s.t = s.m.node_tree
        s.b = s.t.nodes['Principled BSDF']
        s.b.inputs['Base Color'].default_value = (*lin(color), 1)
        s.b.inputs['Roughness'].default_value = rough
        s.b.inputs['Metallic'].default_value = metal
        for k, v in kw.items(): s.b.inputs[k.replace('_', ' ')].default_value = v
    def n(s, k, **kw):
        x = s.t.nodes.new('ShaderNode' + k)
        for a, v in kw.items(): setattr(x, a, v)
        return x
    def l(s, a, b): s.t.links.new(a, b)
    def coords(s, scale=(1, 1, 1)):
        tc = s.n('TexCoord'); mp = s.n('Mapping'); s.l(tc.outputs['Object'], mp.inputs[0])
        mp.inputs['Scale'].default_value = scale; return mp.outputs[0]
    def noise(s, scale, detail=5, rough=.6, stretch=(1, 1, 1), dist=0):
        x = s.n('TexNoise'); s.l(s.coords(stretch), x.inputs['Vector'])
        x.inputs['Scale'].default_value = scale; x.inputs['Detail'].default_value = detail
        x.inputs['Roughness'].default_value = rough; x.inputs['Distortion'].default_value = dist
        return x.outputs[0]
    def ramp(s, f, stops):
        x = s.n('ValToRGB'); s.l(f, x.inputs[0]); e = x.color_ramp.elements
        while len(e) < len(stops): e.new(.5)
        for i, (p, col) in enumerate(stops): e[i].position = p; e[i].color = (*lin(col), 1)
        s.l(x.outputs[0], s.b.inputs['Base Color']); return s
    def bump(s, h, strength=.3, dist=.02):
        x = s.n('Bump'); s.l(h, x.inputs['Height']); x.inputs['Strength'].default_value = strength
        x.inputs['Distance'].default_value = dist
        prev = s.b.inputs['Normal'].links
        if prev: s.l(prev[0].from_socket, x.inputs['Normal'])
        s.l(x.outputs[0], s.b.inputs['Normal']); return s
    def roughvar(s, f, lo, hi):
        x = s.n('MapRange'); s.l(f, x.inputs[0]); x.inputs[1].default_value = .3; x.inputs[2].default_value = .7
        x.inputs[3].default_value = lo; x.inputs[4].default_value = hi; s.l(x.outputs[0], s.b.inputs['Roughness']); return s

def paper(color, grain=1.0, rough=.85):
    m = M(color, rough)
    m.bump(m.noise(38, 3), .25 * grain, .02).bump(m.noise(150, 2), .35 * grain, .008)
    return m.m

def wood(light, dark, axis='x', scale=1.0, rough=.55, bumpy=.35):
    st = {'x': (.12, 1.6, 1.6), 'y': (1.6, .12, 1.6), 'z': (1.6, 1.6, .12)}[axis]
    m = M(light, rough)
    g = m.noise(2.2 * scale, 7, .62, st, 1.4); fine = m.noise(16 * scale, 4, .6, st)
    m.ramp(g, [(.30, dark), (.46, light), (.54, dark), (.66, light)])
    m.roughvar(fine, rough - .12, rough + .15).bump(fine, bumpy, .02)
    return m.m

def brass(rough=.3, color='c9a15a'):
    m = M(color, rough, 1.0); n = m.noise(3, 6, .7); m.roughvar(n, rough - .1, rough + .2); m.bump(m.noise(45, 2), .12, .005)
    return m.m

def steel(rough=.32, axis='x'):
    m = M('b9bcbf', rough, 1.0)
    br = m.noise(30, 3, .6, (.03, 1, 1) if axis == 'x' else (1, .03, 1))
    m.roughvar(br, rough - .1, rough + .18).bump(br, .18, .004); return m.m

def paint(color, rough=.35, orange=.12):
    m = M(color, rough); m.bump(m.noise(7, 3), orange, .06).bump(m.noise(40, 2), .08, .01); return m.m

def stone(a, b, scale=1.0, rough=.85):
    m = M(a, rough)
    m.ramp(m.noise(1.1 * scale, 9, .72), [(.35, b), (.62, a)])
    m.bump(m.noise(4 * scale, 8, .7), .5, .08).bump(m.noise(30 * scale, 3), .3, .02); return m.m

# ---------- geometry ----------
def link(name, me, mat):
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
    if mat: me.materials.append(mat)
    return o

def mesh(verts, faces, mat, smooth=True, angle=35):
    me = bpy.data.meshes.new('g'); me.from_pydata(verts, [], faces); me.update()
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    if smooth:
        for p in me.polygons: p.use_smooth = True
        me.set_sharp_from_angle(angle=math.radians(angle))
    return link('g', me, mat)

def prism(pts, z0, z1, mat, bevel=.02, seg=3):
    """Extrude a 2D outline (x, y) from z0 to z1 and round its edges."""
    n = len(pts)
    v = [(x, y, z0) for x, y in pts] + [(x, y, z1) for x, y in pts]
    f = [list(range(n))[::-1], list(range(n, 2 * n))]
    f += [[i, (i + 1) % n, (i + 1) % n + n, i + n] for i in range(n)]
    o = mesh(v, f, mat, smooth=False)
    if bevel:
        md = o.modifiers.new('b', 'BEVEL'); md.width = bevel; md.segments = seg; md.limit_method = 'ANGLE'
        for p in o.data.polygons: p.use_smooth = True
    return o

def box(c, size, mat, bevel=.02, rot=0.0):
    x, y, z = size[0] / 2, size[1] / 2, size[2] / 2
    o = prism([(-x, -y), (x, -y), (x, y), (-x, y)], -z, z, mat, bevel)
    o.location = c; o.rotation_euler.z = rot; return o

def lathe(profile, mat, seg=72, loc=(0, 0, 0), angle=40):
    """profile: list of (radius, z)."""
    v = []; f = []
    for r, z in profile:
        v += [(r * math.cos(a), r * math.sin(a), z) for a in (2 * math.pi * i / seg for i in range(seg))]
    for k in range(len(profile) - 1):
        for i in range(seg):
            a = k * seg + i; b = k * seg + (i + 1) % seg
            f.append([a, b, b + seg, a + seg])
    o = mesh(v, f, mat, angle=angle); o.location = loc; return o

def grid(nx, ny, fn, mat, smooth=True):
    v = [fn(i / nx, j / ny) for j in range(ny + 1) for i in range(nx + 1)]
    f = [[j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i] for j in range(ny) for i in range(nx)]
    me = bpy.data.meshes.new('g'); me.from_pydata(v, [], f); me.update()
    if smooth:
        for p in me.polygons: p.use_smooth = True
    return link('g', me, mat)

def tube(points, radius, mat, res=8):
    cu = bpy.data.curves.new('t', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = radius; cu.bevel_resolution = 3
    cu.use_fill_caps = True; cu.resolution_u = res
    s = cu.splines.new('BEZIER'); s.bezier_points.add(len(points) - 1)
    for p, co in zip(s.bezier_points, points):
        p.co = co; p.handle_left_type = p.handle_right_type = 'AUTO'
    o = bpy.data.objects.new('t', cu); sc.collection.objects.link(o); cu.materials.append(mat); return o

def render():
    sc.render.image_settings.file_format = 'PNG'
    sc.render.filepath = OUT + '.png'
    bpy.ops.render.render(write_still=True)
    json.dump(ANCH, open(OUT + '.json', 'w'))
