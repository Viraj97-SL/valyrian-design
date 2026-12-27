#!/usr/bin/env python3
"""Renders one object for each material palette, lit like a product photograph.

Usage: python render-materials.py OUTDIR [id ...] [--w 960] [--h 720] [--spp 96]
Needs: bpy 5.3 (Blender as a module). Reads ../assets/material-palettes.json.
Everything is built from code: no photographs, textures or models from others.
"""
import bpy, bmesh, math, random, json, os, sys
from mathutils import Vector, Matrix, noise as mn

HERE = os.path.dirname(os.path.abspath(__file__))
PALETTES = {p['id']: p for p in json.load(open(os.path.join(HERE, '..', 'assets', 'material-palettes.json')))['palettes']}


def lin(hex_):
    c = [int(hex_[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in c)


# ---------- shader helpers ----------
class Mat:
    def __init__(s, color=(.5, .5, .5), rough=.5, **kw):
        s.m = bpy.data.materials.new('m'); s.m.use_nodes = True; s.t = s.m.node_tree
        s.b = s.t.nodes['Principled BSDF']; s.out = s.t.nodes['Material Output']
        s.set(Base_Color=color, Roughness=rough, **kw)

    def set(s, **kw):
        for k, v in kw.items():
            i = s.b.inputs[k.replace('_', ' ')]
            if hasattr(v, 'is_linked'): s.t.links.new(v, i)
            elif isinstance(v, (tuple, list)) and len(v) == 3 and i.type == 'RGBA': i.default_value = (*v, 1)
            else: i.default_value = v
        return s

    def n(s, kind, inputs=None, **attrs):
        x = s.t.nodes.new('ShaderNode' + kind)
        for a, v in attrs.items(): setattr(x, a, v)
        for k, v in (inputs or {}).items():
            if hasattr(v, 'is_linked'): s.t.links.new(v, x.inputs[k])
            else: x.inputs[k].default_value = v
        return x

    def vec(s, scale=(1, 1, 1), source='Object'):
        tc = s.n('TexCoord'); mp = s.n('Mapping', {'Scale': scale})
        s.t.links.new(tc.outputs[source], mp.inputs['Vector']); return mp.outputs[0]

    def noise(s, scale, detail=5, rough=.55, dist=0, vec=None):
        return s.n('TexNoise', {'Vector': vec or s.vec(), 'Scale': scale, 'Detail': detail, 'Roughness': rough, 'Distortion': dist}).outputs['Fac']

    def voronoi(s, scale, feature='F1', out='Distance', vec=None, rand=1):
        x = s.n('TexVoronoi', {'Vector': vec or s.vec(), 'Scale': scale, 'Randomness': rand}, feature=feature)
        return x.outputs[out]

    def math(s, op, a, b=None, clamp=False):
        x = s.n('Math', operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b)):
            if v is None: continue
            if hasattr(v, 'is_linked'): s.t.links.new(v, x.inputs[i])
            else: x.inputs[i].default_value = v
        return x.outputs[0]

    def ramp(s, fac, stops, interp='LINEAR'):
        x = s.n('ValToRGB', {'Fac': fac}); r = x.color_ramp; r.interpolation = interp
        while len(r.elements) < len(stops): r.elements.new(.5)
        for i, (p, c) in enumerate(stops): r.elements[i].position = p; r.elements[i].color = (*c, 1)
        return x.outputs['Color']

    def mix(s, fac, a, b):
        x = s.n('Mix', data_type='RGBA')
        for i, v in ((0, fac), (6, a), (7, b)):
            if hasattr(v, 'is_linked'): s.t.links.new(v, x.inputs[i])
            else: x.inputs[i].default_value = v if i == 0 else (*v, 1)
        return x.outputs[2]

    def bump(s, height, strength=.5, dist=.05, normal=None):
        x = s.n('Bump', {'Height': height, 'Strength': strength, 'Distance': dist})
        if normal: s.t.links.new(normal, x.inputs['Normal'])
        s.t.links.new(x.outputs[0], s.b.inputs['Normal']); return x.outputs[0]


# ---------- geometry helpers ----------
def scene(): return bpy.context.scene


def obj(name, verts, faces, mat, smooth=True, angle=40):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.update()
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); scene().collection.objects.link(o); me.materials.append(mat.m if isinstance(mat, Mat) else mat)
    for p in me.polygons: p.use_smooth = smooth
    if smooth: me.set_sharp_from_angle(angle=math.radians(angle))
    return o


def from_bm(bm, mat, smooth=True, angle=40, name='o'):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); scene().collection.objects.link(o); me.materials.append(mat.m if isinstance(mat, Mat) else mat)
    for p in me.polygons: p.use_smooth = smooth
    if smooth: me.set_sharp_from_angle(angle=math.radians(angle))
    return o


def place(o, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    o.location = loc; o.rotation_euler = rot; o.scale = scale; return o


def inst(o, loc, rot=(0, 0, 0), scale=(1, 1, 1)):
    d = o.copy(); scene().collection.objects.link(d); return place(d, loc, rot, scale)


def bevel(o, width, seg=3):
    m = o.modifiers.new('bv', 'BEVEL'); m.width = width; m.segments = seg; m.limit_method = 'ANGLE'; return o


def displace(o, amp, scale, seed=0, octaves=4, along=True):
    me = o.data; bm = bmesh.new(); bm.from_mesh(me); bm.normal_update()
    off = Vector((seed * 7.13, seed * 3.7, seed * 1.91))
    moves = [(v, v.normal.copy() * amp * mn.fractal(v.co * scale + off, 1.0, 2.0, octaves)) for v in bm.verts]
    for v, d in moves: v.co += d
    bm.to_mesh(me); bm.free(); me.update(); return o


def ico(r, sub, mat, smooth=True, angle=40):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r); return from_bm(bm, mat, smooth, angle)


def cube(size, mat, sub=0, smooth=False):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    if sub: bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=sub, use_grid_fill=True)
    return from_bm(bm, mat, smooth)


def loft(rings, mat, closed=True, caps=True, smooth=True, angle=40):
    n = len(rings[0]); verts = [p for r in rings for p in r]; faces = []
    for k in range(len(rings) - 1):
        for i in range(n if closed else n - 1):
            a, b = k * n + i, k * n + (i + 1) % n; faces.append((a, b, b + n, a + n))
    if caps: faces += [tuple(range(n))[::-1], tuple(range(len(verts) - n, len(verts)))]
    return obj('loft', verts, faces, mat, smooth, angle)


def lathe(profile, mat, seg=96, smooth=True, angle=40):
    """profile: list of (radius, z)"""
    rings = [[(r * math.cos(2 * math.pi * j / seg), r * math.sin(2 * math.pi * j / seg), z) for j in range(seg)] for r, z in profile]
    return loft(rings, mat, caps=False, smooth=smooth, angle=angle)


def tube(points, radius, mat, taper=None, res=6, fill=True):
    cu = bpy.data.curves.new('c', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = radius; cu.bevel_resolution = res; cu.use_fill_caps = fill
    sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(points) - 1)
    for i, p in enumerate(points):
        b = sp.bezier_points[i]; b.co = p; b.handle_left_type = b.handle_right_type = 'AUTO'
        b.radius = taper(i / (len(points) - 1)) if taper else 1
    o = bpy.data.objects.new('t', cu); scene().collection.objects.link(o); cu.materials.append(mat.m); return o


def poly_prism(sides, r, h, mat, jitter=0, rnd=None, tilt=0):
    rnd = rnd or random
    pts = [(math.cos(2 * math.pi * i / sides) * r * (1 + rnd.uniform(-jitter, jitter)), math.sin(2 * math.pi * i / sides) * r * (1 + rnd.uniform(-jitter, jitter))) for i in range(sides)]
    tx, ty = rnd.uniform(-tilt, tilt), rnd.uniform(-tilt, tilt)
    return loft([[(x, y, 0) for x, y in pts], [(x, y, h + x * tx + y * ty) for x, y in pts]], mat, smooth=False)


def stone(r, mat, seed, squash=(1, 1, .7), rough=.25, facets=14):
    """A broken lump: a ball cut by random planes, then roughened."""
    rnd = random.Random(seed); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=6, radius=r)
    planes = []
    for _ in range(facets):
        n = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized(); planes.append((n, r * rnd.uniform(.68, .92)))
    for v in bm.verts:
        for n, d in planes:
            k = v.co.dot(n) - d
            if k > 0: v.co -= n * k
        v.co.x *= squash[0]; v.co.y *= squash[1]; v.co.z *= squash[2]
    bm.normal_update()
    for v in bm.verts: v.co += v.normal * r * rough * .22 * mn.fractal(v.co * (2.4 / r) + Vector((seed, 0, 0)), 1, 2, 5)
    return from_bm(bm, mat, True, 24)


# ---------- the studio ----------
def studio(p, w, h, spp, cam=(0, -7.2, 4.1), look=(0, 0, .55), lens=75, fstop=.55, key=(-4, -3, 6), dof_at=None, exposure=0, floor=True,
           sky=((.16, .15, .14), (.75, .8, .88)), sky_power=.55, key_color=(1, .93, .84)):
    s = scene(); s.render.engine = 'CYCLES'; c = s.cycles; c.device = 'CPU'; c.samples = spp
    c.use_adaptive_sampling = True; c.adaptive_threshold = .035; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'
    c.max_bounces = 10; c.transmission_bounces = 10; c.glossy_bounces = 6; c.sample_clamp_indirect = 6
    s.render.resolution_x = w; s.render.resolution_y = h
    s.view_settings.view_transform = 'Khronos PBR Neutral'; s.view_settings.exposure = exposure
    wd = bpy.data.worlds.new('w'); s.world = wd; wd.use_nodes = True
    nt = wd.node_tree; bg = nt.nodes['Background']
    # a soft gradient sky gives glossy things something to reflect
    tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); rp = nt.nodes.new('ShaderNodeValToRGB')
    nt.links.new(tc.outputs['Generated'], sep.inputs[0]); nt.links.new(sep.outputs['Z'], rp.inputs[0])
    e = rp.color_ramp.elements; e[0].position = 0; e[0].color = (*sky[0], 1); e[1].position = .9; e[1].color = (*sky[1], 1)
    nt.links.new(rp.outputs[0], bg.inputs['Color']); bg.inputs['Strength'].default_value = sky_power

    def area(loc, size, power, color=(1, 1, 1), sy=None):
        l = bpy.data.lights.new('a', 'AREA'); l.energy = power; l.color = color; l.size = size
        if sy: l.shape = 'RECTANGLE'; l.size_y = sy
        o = bpy.data.objects.new('a', l); s.collection.objects.link(o); o.location = loc
        o.rotation_euler = (Vector(look) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False
    area(key, 2.0, 520, key_color)
    area((5, -1, 2.2), 4, 90, (.82, .89, 1))
    area((2.5, 4, 3.5), .8, 300, (1, .9, .78), sy=3)

    if floor:
        g = lin(p['ground']); m = Mat(g, .82)
        m.set(Base_Color=m.mix(m.math('MULTIPLY', m.noise(1.3, 6), .5), g, tuple(v * .82 for v in g)))
        m.bump(m.noise(38, 4), .25, .02)
        bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=2, y_segments=2, size=40); from_bm(bm, m, False).location.z = 0

    cd = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cd); s.collection.objects.link(co); s.camera = co
    co.location = cam; co.rotation_euler = (Vector(look) - Vector(cam)).to_track_quat('-Z', 'Y').to_euler(); cd.lens = lens
    cd.dof.use_dof = True; cd.dof.focus_distance = (Vector(dof_at or look) - Vector(cam)).length; cd.dof.aperture_fstop = fstop


def main():
    sys.modules['render_materials'] = sys.modules[__name__]  # materials.py imports the helpers from here
    sys.path.insert(0, HERE)
    from materials import BUILDERS

    argv = sys.argv[1:]
    def opt(n, d):
        if '--' + n in argv:
            i = argv.index('--' + n); v = type(d)(argv[i + 1]); del argv[i:i + 2]; return v
        return d
    w, h, spp = opt('w', 960), opt('h', 720), opt('spp', 96)
    out, ids = argv[0], argv[1:] or list(PALETTES)
    os.makedirs(out, exist_ok=True)
    for i in ids:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        random.seed(i)
        p = PALETTES[i]
        view = BUILDERS[i](p) or {}
        studio(p, w, h, spp, **view)
        s = scene(); s.render.image_settings.file_format = 'WEBP'; s.render.image_settings.quality = 86
        s.render.filepath = os.path.abspath(os.path.join(out, i + '.webp'))
        bpy.ops.render.render(write_still=True)
        print('RENDERED', i, flush=True)


if __name__ == '__main__':
    main()
