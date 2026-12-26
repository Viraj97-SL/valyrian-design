"""Blender source for the pictures on the small-hotel page.

    python scene.py --shot room --time midday --w 1800 --h 1200 --spp 160 --out room-midday.png

Needs `bpy` 5.3. Shots: room, window, chair, linen, sill, bath, wall, table. The page's pictures and sizes:
  room a {dawn,midday,late,lamp} 1680x1120; sill a midday 1040x1300; wall a late and bath a midday 1200x1500;
  table a dawn 1500x1125; linen a late 1600x1067; chair b midday and window c late 1000x750. All at --spp 40.
Times: dawn, midday, late, lamp. Cloth (duvet, pillows, napkin, curtain) is simulated
on each run, so the same arguments give the same picture.
"""
import bpy, bmesh, math, random, sys, os
from mathutils import Vector, noise as mnoise

argv = sys.argv[1:]
def arg(n, d): return type(d)(argv[argv.index('--' + n) + 1]) if '--' + n in argv else d
SHOT, TIME = arg('shot', 'room'), arg('time', 'midday')
W, H, SPP = arg('w', 900), arg('h', 600), arg('spp', 48)
OUT, VAR = arg('out', 'still.png'), arg('var', 'a')   # var: room type a, b or c
random.seed(7)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

# ---------------------------------------------------------------- materials
class Mat:
    def __init__(s, name):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True
        s.t = s.m.node_tree; s.t.nodes.clear()
        s.out = s.n('OutputMaterial'); s.b = s.n('BsdfPrincipled'); s.l(s.b.outputs[0], s.out.inputs[0])
    def n(s, k, **kw):
        x = s.t.nodes.new('ShaderNode' + k)
        for a, v in kw.items(): setattr(x, a, v)
        return x
    def l(s, a, b): s.t.links.new(a, b)
    def set(s, **kw):
        for k, v in kw.items(): s.b.inputs[k.replace('_', ' ')].default_value = v
    def coord(s, scale=(1, 1, 1), kind='Object', per_object=False):
        tc = s.n('TexCoord'); mp = s.n('Mapping'); s.l(tc.outputs[kind], mp.inputs[0])
        mp.inputs['Scale'].default_value = scale
        if per_object:
            oi = s.n('ObjectInfo'); sh = s.n('VectorMath', operation='SCALE')
            sh.inputs[0].default_value = (13.7, 5.1, 9.3); s.l(oi.outputs['Random'], sh.inputs['Scale'])
            s.l(sh.outputs[0], mp.inputs['Location'])
        return mp.outputs[0]
    def noise(s, vec, scale, detail=4, rough=.55, dist=0.0):
        x = s.n('TexNoise'); s.l(vec, x.inputs['Vector'])
        for k, v in (('Scale', scale), ('Detail', detail), ('Roughness', rough), ('Distortion', dist)):
            x.inputs[k].default_value = v
        return x.outputs['Fac']
    def ramp(s, f, stops):
        x = s.n('ValToRGB'); s.l(f, x.inputs[0]); e = x.color_ramp.elements
        while len(e) < len(stops): e.new(.5)
        for i, (p, c) in enumerate(stops): e[i].position = p; e[i].color = (*c, 1)
        return x.outputs[0]
    def math(s, op, a, b):
        x = s.n('Math', operation=op)
        for i, v in enumerate((a, b)):
            if hasattr(v, 'links'): s.l(v, x.inputs[i])
            else: x.inputs[i].default_value = v
        return x.outputs[0]
    def bump(s, layers):
        """layers: (height socket, strength, distance in metres), coarse first."""
        prev = None
        for h, strength, dist in layers:
            x = s.n('Bump'); s.l(h, x.inputs['Height'])
            x.inputs['Strength'].default_value = strength; x.inputs['Distance'].default_value = dist
            if prev: s.l(prev, x.inputs['Normal'])
            prev = x.outputs[0]
        s.l(prev, s.b.inputs['Normal'])

def plaster(name, a, b, rough=.88, trowel=1.0):
    m = Mat(name); v = m.coord()
    big = m.noise(v, 1.1, 5, .6, .4); fine = m.noise(v, 55, 4, .6)
    mid = m.noise(m.coord((1, 1, 2.6)), 5.5, 3, .5, 1.2)
    m.l(m.ramp(big, [(.3, a), (.72, b)]), m.b.inputs['Base Color'])
    m.set(Roughness=rough)
    m.bump([(mid, .45 * trowel, .012), (fine, .5 * trowel, .003)])
    return m.m

def wood(name, a, b, rough=.42, axis=0, per_object=True):
    m = Mat(name); sc3 = [14, 14, 14]; sc3[axis] = 1.0
    v = m.coord(tuple(sc3), per_object=per_object)
    grain = m.noise(v, 2.2, 6, .68, 1.6); pore = m.noise(v, 16, 3, .6)
    m.l(m.ramp(grain, [(.33, a), (.52, b), (.66, a)]), m.b.inputs['Base Color'])
    wear = m.noise(m.coord(), 3, 3, .6)
    m.l(m.math('ADD', m.math('MULTIPLY', wear, .35), rough - .17), m.b.inputs['Roughness'])
    m.bump([(grain, .25, .002), (pore, .25, .001)])
    return m.m

def linen(name, col, weave=520, sheen=.35, trans=0.0):
    m = Mat(name); v = m.coord()
    slub = m.noise(m.coord((1, 9, 9)), 9, 3, .6); slub2 = m.noise(m.coord((9, 1, 9)), 9, 3, .6)
    wx = m.n('TexWave', bands_direction='X'); wy = m.n('TexWave', bands_direction='Y')
    for w in (wx, wy):
        m.l(v, w.inputs['Vector']); w.inputs['Scale'].default_value = weave / 6.28
        w.inputs['Distortion'].default_value = 2.5; w.inputs['Detail Scale'].default_value = 3
    cloth = m.math('MAXIMUM', wx.outputs['Fac'], wy.outputs['Fac'])
    tone = m.math('ADD', m.math('MULTIPLY', slub, .5), m.math('MULTIPLY', slub2, .5))
    m.l(m.ramp(tone, [(.35, tuple(c * .9 for c in col)), (.65, col)]), m.b.inputs['Base Color'])
    m.set(Roughness=.92, Sheen_Weight=sheen, Sheen_Roughness=.45, Specular_IOR_Level=.2)
    creases = m.noise(v, 7, 3, .55, .9)
    m.bump([(creases, .5, .012), (tone, .4, .0015), (cloth, .35, .0006)])
    if trans:
        t = m.n('BsdfTranslucent'); t.inputs['Color'].default_value = (*col, 1)
        mix = m.n('MixShader'); mix.inputs[0].default_value = trans
        m.l(m.b.outputs[0], mix.inputs[1]); m.l(t.outputs[0], mix.inputs[2]); m.l(mix.outputs[0], m.out.inputs[0])
    return m.m

def simple(name, col, rough=.5, metal=0.0, bumps=0.0, scale=40, coat=0.0, **kw):
    m = Mat(name); n = m.noise(m.coord(), scale, 4, .6)
    m.l(m.ramp(n, [(.3, tuple(c * .82 for c in col)), (.7, col)]), m.b.inputs['Base Color'])
    m.set(Roughness=rough, Metallic=metal, Coat_Weight=coat, **kw)
    m.bump([(n, max(bumps, .04), .002)])
    return m.m

def glass(name, col=(1, 1, 1), ior=1.46, rough=0.0):
    """Glass that lets sunlight through to the sill instead of casting a black shadow."""
    m = Mat(name); m.set(Base_Color=(*col, 1), Transmission_Weight=1.0, IOR=ior, Roughness=rough)
    lp = m.n('LightPath'); tr = m.n('BsdfTransparent'); tr.inputs[0].default_value = (*(.85 * c for c in col), 1)
    mix = m.n('MixShader'); m.l(lp.outputs['Is Shadow Ray'], mix.inputs[0])
    m.l(m.b.outputs[0], mix.inputs[1]); m.l(tr.outputs[0], mix.inputs[2]); m.l(mix.outputs[0], m.out.inputs[0])
    return m.m

# ---------------------------------------------------------------- geometry
def link(o): sc.collection.objects.link(o); return o
def mesh_obj(name, bm, mat, smooth=True, angle=35):
    me = bpy.data.meshes.new(name); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    o = link(bpy.data.objects.new(name, me)); me.materials.append(mat)
    if smooth:
        for p in me.polygons: p.use_smooth = True
        me.set_sharp_from_angle(angle=math.radians(angle))
    return o

def box(name, size, loc, mat, bevel=.006, rot=(0, 0, 0), seg=3, taper=1.0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        k = taper if v.co.z > 0 else 1.0
        v.co = Vector((v.co.x * size[0] * k, v.co.y * size[1] * k, v.co.z * size[2]))
    if bevel: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=seg, affect='EDGES', profile=.5)
    o = mesh_obj(name, bm, mat); o.location = loc; o.rotation_euler = rot
    return o

def lathe(name, profile, mat, loc=(0, 0, 0), seg=72, wobble=0.0, angle=40):
    """profile: (radius, z) pairs from the bottom centre outwards and back."""
    bm = bmesh.new(); rings = []
    for r, z in profile:
        ring = []
        for j in range(seg):
            q = 2 * math.pi * j / seg
            k = 1 + wobble * (math.sin(3 * q + z * 40) + .6 * math.sin(7 * q - z * 90))
            ring.append(bm.verts.new((r * k * math.cos(q), r * k * math.sin(q), z)))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for j in range(seg): bm.faces.new((a[j], a[(j + 1) % seg], b[(j + 1) % seg], b[j]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    o = mesh_obj(name, bm, mat, angle=angle); o.location = loc
    return o

def rod(name, a, b, r, mat, r2=None):
    a, b = Vector(a), Vector(b); d = b - a; L = d.length; r2 = r if r2 is None else r2
    o = lathe(name, [(0, 0), (r * .8, 0), (r, .004), (r2, L - .004), (r2 * .8, L), (0, L)], mat, a, seg=20)
    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('Z', 'Y')
    return o

def mod(o, type_, **kw):
    m = o.modifiers.new(type_.lower(), type_)
    for k, v in kw.items(): setattr(m, k, v)
    return m

def bake(o):
    """Apply the modifier stack."""
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg)
    o.modifiers.clear(); o.data = me
    return o

def wall_with_openings(name, size, loc, cutters, mat, voxel=.014, rough=.006, bevel_r=.035):
    """A thick lime wall: cut, re-meshed so every arris is soft, then pushed about by noise."""
    o = box(name, size, loc, mat, bevel=0)
    tools = []
    for c in cutters:
        m = mod(o, 'BOOLEAN', operation='DIFFERENCE', solver='EXACT'); m.object = c; tools.append(c)
    bake(o)
    for c in tools: bpy.data.objects.remove(c)
    mod(o, 'REMESH', mode='VOXEL', voxel_size=voxel)
    mod(o, 'SMOOTH', iterations=max(2, int(bevel_r / voxel) * 3), factor=.6)
    bake(o)
    me = o.data; normals = [v.normal.copy() for v in me.vertices]
    for v, n in zip(me.vertices, normals):
        p = o.matrix_world @ v.co
        v.co += n * (mnoise.noise(p * 2.3) * rough * 1.6 + mnoise.noise(p * 9.0) * rough * .35)
    for p in me.polygons: p.use_smooth = True
    me.materials.clear(); me.materials.append(mat)
    return o

def arch_cutter(name, cx, z0, zs, half_out, half_in, y_out, y_in, rise, mat):
    """A splayed opening with a shallow segmental arch: wider in the room than outside."""
    def prof(half, y, grow):
        pts = [(cx - half, y, z0 - grow * .0), (cx + half, y, z0 - grow * .0)]
        for i in range(17):
            t = i / 16; x = cx + half - 2 * half * t
            pts.append((x, y, zs + grow + rise * math.sin(math.pi * t) ** .9))
        return pts
    bm = bmesh.new()
    a = [bm.verts.new(p) for p in prof(half_in, y_in, .06)]
    b = [bm.verts.new(p) for p in prof(half_out, y_out, 0)]
    for i in range(len(a)):
        bm.faces.new((a[i], a[(i + 1) % len(a)], b[(i + 1) % len(b)], b[i]))
    bm.faces.new(a); bm.faces.new(b)
    return mesh_obj(name, bm, mat, smooth=False)

def grid(name, nx, ny, fn, mat):
    bm = bmesh.new()
    vs = [[bm.verts.new(fn(i / nx, j / ny)) for j in range(ny + 1)] for i in range(nx + 1)]
    for i in range(nx):
        for j in range(ny): bm.faces.new((vs[i][j], vs[i + 1][j], vs[i + 1][j + 1], vs[i][j + 1]))
    return mesh_obj(name, bm, mat, angle=80)

def simulate(cloths, colliders, frames=45):
    for c in colliders:
        mod(c, 'COLLISION'); c.collision.thickness_outer = .008; c.collision.cloth_friction = 12
    sc.frame_start, sc.frame_end = 1, frames
    for o, cfg in cloths:
        m = mod(o, 'CLOTH'); s = m.settings
        s.quality = 8; s.mass = cfg.get('mass', .35); s.air_damping = 3
        s.tension_stiffness = s.compression_stiffness = cfg.get('tension', 20)
        s.shear_stiffness = 8; s.bending_stiffness = cfg.get('bend', 1.2)
        if 'pressure' in cfg:
            s.use_pressure = True; s.uniform_pressure_force = cfg['pressure']
            s.effector_weights.gravity = cfg.get('g', .15); s.shrink_min = cfg.get('shrink', 0)
        if 'pin' in cfg:
            vg = o.vertex_groups.new(name='pin'); vg.add(cfg['pin'], 1.0, 'REPLACE'); s.vertex_group_mass = 'pin'
        m.collision_settings.use_self_collision = cfg.get('self', True)
        m.collision_settings.self_distance_min = .006
        m.collision_settings.distance_min = .008
        m.point_cache.frame_end = frames
    for f in range(1, frames + 1): sc.frame_set(f)
    for o, cfg in cloths:
        bake(o)
    sc.frame_set(1)
    for c in colliders: c.modifiers.clear()

def finish_cloth(o, thickness, levels=1, wrinkle=0.0):
    if wrinkle:
        o.data.update(); ns = [v.normal.copy() for v in o.data.vertices]
        for v, n in zip(o.data.vertices, ns):
            p = v.co
            v.co += n * (mnoise.noise(p * 11) * wrinkle + mnoise.noise(Vector((p.x * 34, p.y * 16, p.z * 34))) * wrinkle * .3)
    for p in o.data.polygons: p.use_smooth = True
    if thickness:
        mod(o, 'SOLIDIFY', thickness=thickness, offset=0)
    mod(o, 'SUBSURF', levels=levels, render_levels=levels)
    return o

# ---------------------------------------------------------------- palette
lime = plaster('lime', (.66, .59, .48), (.80, .75, .65))
limewhite = plaster('limewhite', (.74, .70, .62), (.84, .81, .73))
extlime = plaster('extlime', (.72, .67, .57), (.86, .82, .73), trowel=1.5)
oak = wood('oak', (.15, .075, .030), (.36, .21, .095))
chairwood = wood('chairwood', (.11, .048, .018), (.28, .14, .055), rough=.34, axis=2, per_object=False)
paleoak = wood('paleoak', (.24, .14, .065), (.45, .29, .15), rough=.4, per_object=False)
stone = simple('stone', (.55, .46, .34), .55, bumps=.35, scale=14)
white_linen = linen('white_linen', (.84, .81, .745))
sheet_linen = linen('sheet_linen', (.82, .80, .76), weave=700)
oat_linen = linen('oat_linen', (.56, .46, .32), weave=380)
clay_linen = linen('clay_linen', (.42, .15, .07), weave=380)
blue_linen = linen('blue_linen', (.075, .17, .27), weave=380)
sheer = linen('sheer', (.86, .84, .78), weave=300, trans=.55)
shade = linen('shade', (.80, .66, .44), weave=300, trans=.7)
ceramic = simple('ceramic', (.62, .55, .43), .22, scale=70, coat=.4)
terracotta = simple('terracotta', (.45, .17, .075), .7, bumps=.3, scale=60)
blueglaze = simple('blueglaze', (.035, .12, .21), .12, scale=24, coat=.6)
brass = simple('brass', (.62, .42, .17), .3, metal=1.0, scale=30)
paint = simple('paint', (.055, .17, .23), .5, bumps=.5, scale=26)
clear = glass('clear', (.97, .99, .98))
water = glass('water', (.93, .98, .96), ior=1.33)

def carafe(x, y, z, k=1.0):
    wall = [(0, .000), (.050, .000), (.062, .006), (.068, .040), (.066, .090), (.050, .135), (.026, .165),
            (.022, .200), (.024, .232), (.032, .248), (.029, .249), (.0205, .232), (.0185, .200), (.023, .165),
            (.046, .134), (.062, .090), (.064, .040), (.058, .011), (0, .010)]
    lathe('carafe', [(r * k, zz * k) for r, zz in wall], clear, (x, y, z), wobble=.004)
    lathe('carafe_water', [(r * k, zz * k) for r, zz in
          [(0, .011), (.057, .012), (.0632, .040), (.0612, .090), (.0475, .128), (0, .128)]], water, (x, y, z))

def tumbler(x, y, z, k=1.0, level=.05):
    lathe('tumbler', [(r * k, zz * k) for r, zz in
          [(0, 0), (.031, 0), (.034, .006), (.040, .098), (.0392, .100), (.0375, .098), (.0318, .014), (0, .012)]],
          clear, (x, y, z), wobble=.004)
    if level:
        lathe('tumbler_water', [(r * k, zz * k) for r, zz in
              [(0, .0125), (.0312, .0145), (.0345, level), (0, level)]], water, (x, y, z))

def leaf_sprig(x, y, z, k=1.0, n=26):
    """An olive cutting: a bent stem with narrow leaves."""
    leaf_m = simple('leaf', (.085, .125, .055), .5, scale=90)
    stem_m = simple('stem', (.10, .075, .04), .8)
    pts = [Vector((0, 0, 0)), Vector((.02, .01, .12)), Vector((.065, .0, .23)), Vector((.14, -.02, .31))]
    pts = [Vector((x, y, z)) + p * k for p in pts]
    for a, b in zip(pts, pts[1:]): rod('stem', a, b, .0028 * k, stem_m)
    rng = random.Random(3)
    for i in range(n):
        t = .25 + .75 * i / n; s = min(2.999, t * 3); j = int(s)
        p = pts[j].lerp(pts[j + 1], s - j)
        d = Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-.35, 1))).normalized()
        L = rng.uniform(.045, .075) * k; side = d.orthogonal().normalized()
        def f(u, v, p=p, d=d, L=L, side=side):
            w = .0085 * k * math.sin(math.pi * u) ** .8 * (v - .5) * 2
            return p + d * (L * u) + side * w + d.cross(side) * (.012 * k * u * u + .002 * abs(v - .5))
        grid('leaf', 7, 2, f, leaf_m)

def jug(x, y, z, k=1.0, mat=None):
    lathe('jug', [(r * k, zz * k) for r, zz in
          [(0, 0), (.040, 0), (.060, .012), (.078, .06), (.074, .11), (.046, .155), (.033, .185), (.040, .215),
           (.035, .216), (.027, .186), (.040, .153), (.066, .108), (.070, .06), (.05, .016), (0, .015)]],
          mat or ceramic, (x, y, z), wobble=.012, angle=80)
    o = sc.collection.objects[-1]; mod(o, 'SUBSURF', levels=1, render_levels=2)

def chair(x, y, rz):
    g = link(bpy.data.objects.new('chair', None)); g.location = (x, y, 0); g.rotation_euler = (0, 0, rz)
    parts = []
    for sx in (-.19, .19):
        parts.append(rod('leg', (sx * 1.08, -.20, 0), (sx, -.175, .445), .017, chairwood, .021))
        parts.append(rod('backleg', (sx * 1.04, .23, 0), (sx, .175, .45), .018, chairwood, .022))
        parts.append(rod('backpost', (sx, .175, .44), (sx * .98, .245, .90), .022, chairwood, .015))
        parts.append(rod('stretch', (sx * 1.04, -.19, .17), (sx * 1.02, .20, .17), .010, chairwood))
    parts.append(rod('stretchf', (-.195, -.188, .24), (.195, -.188, .24), .011, chairwood))
    parts.append(box('seat', (.44, .42, .038), (0, 0, .463), chairwood, bevel=.013))
    for z, hh, yy in ((.82, .085, .234), (.66, .05, .212)):
        def f(u, v, z=z, hh=hh, yy=yy):
            return Vector(((u - .5) * .39, yy + .035 * math.sin(math.pi * u) - .012 * v, z + (v - .5) * hh))
        s = grid('slat', 20, 4, f, chairwood); mod(s, 'SOLIDIFY', thickness=.016, offset=0)
        mod(s, 'BEVEL', width=.004, segments=2, limit_method='ANGLE'); parts.append(s)
    for p in parts: p.parent = g
    return g

def pillow(name, loc, rz, mat, size=(.66, .42)):
    nx, ny = 30, 20
    bm = bmesh.new()
    def pt(i, j, s):
        u, v = i / nx - .5, j / ny - .5
        e = (1 - (2 * u) ** 8) * (1 - (2 * v) ** 8)
        return (u * size[0], v * size[1], s * .07 * max(e, 0) ** .5)
    top = [[bm.verts.new(pt(i, j, 1)) for j in range(ny + 1)] for i in range(nx + 1)]
    bot = [[top[i][j] if i in (0, nx) or j in (0, ny) else bm.verts.new(pt(i, j, -1)) for j in range(ny + 1)] for i in range(nx + 1)]
    for i in range(nx):
        for j in range(ny):
            bm.faces.new((top[i][j], top[i + 1][j], top[i + 1][j + 1], top[i][j + 1]))
            bm.faces.new((bot[i][j], bot[i][j + 1], bot[i + 1][j + 1], bot[i + 1][j]))
    o = mesh_obj(name, bm, mat, angle=80)
    o.data.transform(__import__('mathutils').Matrix.Rotation(rz, 4, 'Z'))
    o.data.transform(__import__('mathutils').Matrix.Translation(loc))
    return o

# ---------------------------------------------------------------- the room
WY, DEPTH = 3.6, .55          # inner face of the window wall, wall thickness
WX, SILL, SPRING = .42, .78, 2.02

def sea_and_sky():
    m = Mat('sea'); v = m.coord((1, 1, 1))
    swell = m.noise(m.coord((.55, 1.4, 1)), .5, 4, .65, .6); chop = m.noise(v, 3.2, 3, .6)
    far = m.noise(m.coord((.02, .09, 1)), 1, 4, .6)
    m.l(m.ramp(far, [(.4, (.004, .030, .052)), (.62, (.012, .075, .10))]), m.b.inputs['Base Color'])
    m.set(Roughness=.16, IOR=1.33)
    m.bump([(swell, 1.0, 1.4), (chop, .8, .35)])
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=2, y_segments=2, size=1500)
    s = mesh_obj('sea', bm, m.m); s.location = (0, 1500 + 25, -9)
    # a low headland and a rock, far enough to sit in the haze
    rock = simple('rock', (.16, .13, .10), .9, bumps=1, scale=.3)
    haze = simple('headland', (.12, .14, .14), .95, scale=.02)
    for name, loc, sz, mat in (('headland', (-520, 900, -12), (300, 120, 46), haze), ('rock', (65, 190, -9.4), (7, 5, 2.6), rock)):
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=5, radius=1)
        for vv in bm.verts:
            k = 1 + .34 * mnoise.noise(vv.co * 2.1) + .14 * mnoise.noise(vv.co * 6)
            vv.co = Vector((vv.co.x * sz[0] * k, vv.co.y * sz[1] * k, vv.co.z * sz[2] * k))
        mesh_obj(name, bm, mat, angle=50).location = loc

def floor(x0, x1, y0, y1):
    box('subfloor', (x1 - x0 + .4, y1 - y0 + .4, .1), ((x0 + x1) / 2, (y0 + y1) / 2, -.068), simple('gap', (.05, .03, .015), .9), 0)
    x = x0; w = .168; rng = random.Random(11)
    while x < x1:
        y = y0 - rng.uniform(0, 1.6)
        while y < y1:
            L = rng.uniform(1.1, 2.3)
            box('plank', (w - .003, L - .003, .036), (x + w / 2, y + L / 2, -.018 + rng.uniform(-.0009, .0009)),
                oak_y, bevel=.0022, seg=2)
            y += L
        x += w

def window_frame(cx, y, z0, zs, half, mat):
    """A painted timber casement standing open, set toward the outside of the wall."""
    t = .045
    for side in (-1, 1):
        g = link(bpy.data.objects.new('leafpivot', None)); g.location = (cx + side * (half - .012), y, 0)
        g.rotation_euler = (0, 0, side * math.radians(97 if side < 0 else 88))
        w = half - .02; dx = -side * w / 2; hh = zs - z0 - .03
        for p in (box('stile', (t, .032, hh), (-side * t / 2, 0, z0 + hh / 2 + .012), mat, .004),
                  box('stile', (t, .032, hh), (-side * (w - t / 2), 0, z0 + hh / 2 + .012), mat, .004),
                  box('rail', (w, .030, .07), (dx, 0, z0 + .05), mat, .004),
                  box('rail', (w, .030, .05), (dx, 0, z0 + hh - .012), mat, .004),
                  box('rail', (w - .04, .022, .024), (dx, 0, z0 + hh * .55), mat, .003),
                  box('pane', (w - .06, .004, hh - .07), (dx, 0, z0 + hh / 2 + .02), pane, 0),
                  box('knob', (.016, .03, .07), (-side * (w - .022), -.028 , z0 + hh * .48), brass, .006)):
            p.parent = g

def curtain(x0, x1, y, ztop, zbot, mat, folds=7, seed=0):
    def f(u, v):
        gather = .55 + .45 * v
        x = x0 + (x1 - x0) * u * gather
        ph = u * folds * 2 * math.pi + seed + 1.4 * mnoise.noise(Vector((u * 3, v * 1.2, seed)))
        amp = .018 + .045 * v
        return Vector((x + .02 * mnoise.noise(Vector((u * 9, v * 2, 4))), y + amp * math.sin(ph) + .01 * mnoise.noise(Vector((u * 20, v * 7, 1))),
                       ztop - v * (ztop - zbot) + .006 * math.sin(ph * 2) * v))
    c = grid('curtain', 150, 90, f, mat)
    mod(c, 'SOLIDIFY', thickness=.0012, offset=0)
    return c

def bed(colour, cover):
    x0, x1, y0, y1 = -2.08, -.06, 1.62, 3.08
    for x in (x0 + .07, x1 - .07):
        for y in (y0 + .07, y1 - .07):
            box('bedleg', (.075, .075, .2), (x, y, .1), paleoak, .012)
    box('bedframe', (x1 - x0, y1 - y0, .11), ((x0 + x1) / 2, (y0 + y1) / 2, .25), paleoak, .018)
    mattress = box('mattress', (x1 - x0 - .03, y1 - y0 - .03, .23), ((x0 + x1) / 2, (y0 + y1) / 2, .42), sheet_linen, .075, seg=6)
    head = box('headboard', (.07, y1 - y0 + .06, .72), (x0 - .05, (y0 + y1) / 2, .62), paleoak, .022)
    ground = box('ground_c', (6, 6, .05), (0, 2, -.03), oak_y, 0); ground.hide_render = True
    # duvet: covers the foot two thirds, turned back at the pillow end
    nx, ny = 76, 84
    dx0, dx1, dy0, dy1 = -1.45, .24, y0 - .34, y1 + .26
    rng = random.Random(5)
    def f(u, v):
        x = dx0 + (dx1 - dx0) * u; y = dy0 + (dy1 - dy0) * v
        z = .63 + .09 * mnoise.noise(Vector((x * 3.2, y * 3.2, .3))) + .035 * mnoise.noise(Vector((x * 8, y * 8, 2))) + rng.uniform(-.001, .001)
        return Vector((x, y, z))
    duvet = grid('duvet', nx, ny, f, cover)
    turn = grid('turnback', 26, ny, lambda u, v: Vector((-1.56 + .36 * u, dy0 + (dy1 - dy0) * v,
                .665 + .012 * mnoise.noise(Vector((u * 4, v * 9, 7))))), sheet_linen)
    throw = grid('throw', 30, 80, lambda u, v: Vector((-.52 + .40 * u + .05 * mnoise.noise(Vector((v * 3, 0, 0))),
                 y0 - .40 + (y1 - y0 + .66) * v, .72 + .02 * mnoise.noise(Vector((u * 6, v * 14, 3))))), colour)
    frame = bpy.data.objects['bedframe']
    simulate([(duvet, {'bend': .9, 'mass': .45})], [mattress, frame, ground], 50)
    simulate([(turn, {'bend': .9, 'mass': .3}), (throw, {'bend': .25, 'mass': .3})], [mattress, ground, duvet], 34)
    finish_cloth(duvet, .028, 1, .0065); finish_cloth(turn, .012, 1, .004); finish_cloth(throw, .009, 1, .004)
    pills = []
    for name, loc, rz, mat in (('pillowA', (-1.80, 2.02, .66), math.radians(96), white_linen),
                               ('pillowB', (-1.79, 2.69, .66), math.radians(84), white_linen)):
        pills.append(pillow(name, loc, rz, mat))
    simulate([(p, {'pressure': 4.5, 'bend': .35, 'g': .25, 'self': False, 'tension': 14, 'mass': .2}) for p in pills],
             [mattress, head], 30)
    for p in pills: finish_cloth(p, 0, 1, .004)
    bpy.data.objects.remove(ground)

def stool(x, y, h, r=.17):
    lathe('stooltop', [(0, h - .035), (r - .008, h - .035), (r, h - .028), (r, h - .007), (r - .007, h), (0, h)], chairwood, (x, y, 0))
    for i in range(3):
        a = i * 2.094 + .5
        rod('stoolleg', (x + math.cos(a) * r * .95, y + math.sin(a) * r * .95, 0),
            (x + math.cos(a) * r * .55, y + math.sin(a) * r * .55, h - .03), .016, chairwood, .022)

def lamp(x, y, z, on):
    lathe('lampbase', [(0, 0), (.055, 0), (.085, .03), (.095, .085), (.075, .14), (.03, .175), (.014, .19), (.014, .23), (0, .23)],
          terracotta, (x, y, z), wobble=.008)
    lathe('lampshade', [(.165, .20), (.163, .203), (.105, .40), (.102, .40), (.160, .205), (.165, .20)], shade, (x, y, z), angle=60)
    if on:
        for zz, p in ((.285, 16.0),):
            l = bpy.data.lights.new('bulb', 'POINT'); l.energy = p; l.color = (1.0, .56, .24); l.shadow_soft_size = .035
            o = link(bpy.data.objects.new('bulb', l)); o.location = (x, y, z + zz)

pane = None
oak_y = None

def room(variant='a'):
    global pane, oak_y
    pane = glass('pane', (.96, .99, .98), ior=1.02)
    oak_y = wood('oak_y', (.15, .072, .028), (.34, .20, .090), rough=.36, axis=1)
    yo = WY + DEPTH
    tall = variant == 'c'
    sill = .42 if tall else SILL
    spring = 2.04
    half_in, half_out = (.56, .44) if tall else (.80, .66)
    cut = arch_cutter('cut', WX, sill, spring, half_out, half_in, yo + .06, WY - .06, .26 if tall else .17, lime)
    wall_with_openings('windowwall', (5.6, DEPTH, 3.1), (0, WY + DEPTH / 2, 1.5), [cut], lime)
    box('sill', (half_in * 2 + .04, DEPTH + .05, .045), (WX, WY + DEPTH / 2 - .025, sill - .012), stone, .011)
    window_frame(WX, yo - .09, sill + .014, spring + .02, half_out + .035, paint)
    # side walls, one with a niche
    niche = box('nichecut', (.30, .50, .52), (-2.36, 3.22, 1.38), lime, 0)
    wall_with_openings('leftwall', (.36, 5.6, 3.1), (-2.36, 1.55, 1.5), [niche], limewhite)
    wall_with_openings('rightwall', (.34, 5.6, 3.1), (2.42, 1.55, 1.5), [], lime, voxel=.022, rough=.008)
    wall_with_openings('backwall', (5.6, .3, 3.1), (0, -1.35, 1.5), [], limewhite, voxel=.04)
    box('ceiling', (5.6, 5.6, .2), (0, 1.55, 3.12), limewhite, 0)
    for y in (.55, 1.55, 2.55, 3.38):
        box('beam', (5.0, .14, .17), (0, y, 2.95), paleoak, .018)
    floor(-2.2, 2.3, -1.2, WY)
    sea_and_sky()
    colour = {'a': clay_linen, 'b': blue_linen, 'c': oat_linen}[variant]
    bed(colour, white_linen if variant != 'c' else sheet_linen)
    chair(1.30, 2.62, math.radians(-38 if variant != 'b' else 28))
    if tall:
        curtain(WX + .50, WX + 1.05, WY - .11, 2.55, .02, sheer, 6, 2)
    else:
        curtain(WX + .76, WX + 1.42, WY - .11, 2.50, .02, sheer, 7, 1)
    box('curtainrod', (2.0, .022, .022), (WX + .45, WY - .11, 2.52), brass, .009)
    # on the sill
    carafe(WX + .26, WY + .16, sill + .011, 1.15)
    tumbler(WX + .42, WY + .09, sill + .011, 1.1)
    jug(WX - .46 if not tall else WX - .3, WY + .22, sill + .011, .95)
    leaf_sprig(WX - .46 if not tall else WX - .3, WY + .22, sill + .17, .95)
    # bedside, niche
    stool(-1.83, 3.33, .52)
    lamp(-1.83, 3.33, .52, TIME == 'lamp')
    jug(-2.30, 3.30, 1.125, .8, blueglaze)
    for i, (w, hh, c) in enumerate(((.15, .026, (.30, .10, .05)), (.13, .022, (.62, .55, .40)), (.14, .018, (.05, .09, .14)))):
        box('book', (.105, w, hh), (-2.27, 3.12, 1.13 + sum((.026, .022, .018)[:i]) + hh / 2), simple(f'book{i}', c, .7), .004,
            rot=(0, 0, .1 * i - .08))
    box('book_stool', (.14, .10, .022), (-1.87, 3.23, .531), oat_linen, .004, rot=(0, 0, .5))
    # a peg rail with a cotton bag, right of the window
    for i in range(3):
        rod('peg', (2.26, 2.2 + i * .34, 1.66), (2.16, 2.2 + i * .34, 1.69), .014, paleoak)

# ---------------------------------------------------------------- light per time of day
def sun_dir(az, el):
    a, e = math.radians(az), math.radians(el)
    return Vector((math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)))

#            az(+ = east side is camera-left when negative), elevation, sun W/m2, sun colour, horizon, zenith, sky strength, exposure
TIMES = {
    'dawn':   (48, 14.0, 11.0, (1.0, .44, .26), (.95, .40, .24), (.13, .22, .48), .72, 1.3),
    'midday': (-12, 50.0, 6.5, (1.0, .94, .85), (.55, .72, .86), (.10, .27, .60), 1.15, .7),
    'late':   (34, 23.0, 12.0, (1.0, .50, .18), (.95, .50, .20), (.11, .24, .50), .66, .8),
    'lamp':   (0, 30.0, 0.0, (1, 1, 1), (.10, .095, .19), (.012, .025, .075), 1.0, .9),
}

def lights(time, portal=True, outdoor=False):
    az, el, strength, scol, hor, zen, sky, ev = TIMES[time]
    wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; t = wd.node_tree; t.nodes.clear()
    out = t.nodes.new('ShaderNodeOutputWorld'); bg = t.nodes.new('ShaderNodeBackground')
    tc = t.nodes.new('ShaderNodeTexCoord'); sep = t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(tc.outputs['Generated'], sep.inputs[0])
    r = t.nodes.new('ShaderNodeValToRGB'); e = r.color_ramp.elements
    mid = tuple((h * .45 + z * .55) for h, z in zip(hor, zen))
    while len(e) < 4: e.new(.5)
    for i, (p, c) in enumerate(((0.0, hor), (.10, mid), (.45, zen), (1.0, tuple(v * .8 for v in zen)))):
        e[i].position = p; e[i].color = (*c, 1)
    t.links.new(sep.outputs['Z'], r.inputs[0])
    mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1.2, 1.2, 9); t.links.new(tc.outputs['Generated'], mp.inputs[0])
    nz = t.nodes.new('ShaderNodeTexNoise'); t.links.new(mp.outputs[0], nz.inputs['Vector']); nz.inputs['Scale'].default_value = 2.4; nz.inputs['Detail'].default_value = 8; nz.inputs['Roughness'].default_value = .66
    mr = t.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = .50; mr.inputs['From Max'].default_value = .78; mr.inputs['To Max'].default_value = .75 if time != 'midday' else .5
    t.links.new(nz.outputs['Fac'], mr.inputs['Value'])
    mix = t.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'
    t.links.new(mr.outputs['Result'], mix.inputs[0]); t.links.new(r.outputs[0], mix.inputs[6])
    cloud = tuple(min(1.3, h * 1.25 + .02) for h in hor) if time != 'lamp' else (.02, .02, .04)
    mix.inputs[7].default_value = (*cloud, 1)
    t.links.new(mix.outputs[2], bg.inputs[0]); bg.inputs[1].default_value = sky; t.links.new(bg.outputs[0], out.inputs[0])
    if strength:
        s = bpy.data.lights.new('sun', 'SUN'); s.energy = strength; s.color = scol; s.angle = math.radians(.6)
        o = link(bpy.data.objects.new('sun', s)); o.rotation_euler = sun_dir(az, el).to_track_quat('Z', 'Y').to_euler()
    if portal:
        # Sky light entering the window. A real lamp here is far cleaner to render than the world alone.
        power, col = {'dawn': (22, (.80, .72, .90)), 'midday': (48, (.82, .90, 1.0)),
                      'late': (30, (.86, .86, 1.0)), 'lamp': (12, (.28, .42, .95))}[time]
        a = bpy.data.lights.new('skyfill', 'AREA'); a.shape = 'RECTANGLE'; a.size = 1.35; a.size_y = 1.35; a.energy = power; a.color = col
        o = link(bpy.data.objects.new('skyfill', a)); o.location = (WX, WY + DEPTH + .34, 1.6)
        o.rotation_euler = (math.radians(-90), 0, 0); o.visible_camera = False; o.visible_glossy = False; o.visible_transmission = False
        # the rest of the house: a soft bounce from behind the camera, as a photographer would add
        b = bpy.data.lights.new('bounce', 'AREA'); b.size = 2.6
        b.energy = {'dawn': 8, 'midday': 16, 'late': 5, 'lamp': 3}[time]
        b.color = {'dawn': (.86, .80, .92), 'midday': (1, .94, .85), 'late': (1, .84, .68), 'lamp': (.6, .6, .9)}[time]
        o = link(bpy.data.objects.new('bounce', b)); o.location = (.3, -1.0, 2.2)
        o.rotation_euler = Vector((0, -1, .35)).to_track_quat('Z', 'Y').to_euler(); o.visible_camera = False
    sc.view_settings.exposure = ev

# ---------------------------------------------------------------- camera and render
def camera(loc, look, lens, fstop=None, focus=None, shift=(0, 0), level=False):
    cam = bpy.data.cameras.new('cam'); o = link(bpy.data.objects.new('cam', cam)); sc.camera = o
    loc, look = Vector(loc), Vector(look)
    if level: look = Vector((look.x, look.y, loc.z))     # keep uprights upright
    o.location = loc; o.rotation_euler = (look - loc).to_track_quat('-Z', 'Y').to_euler()
    cam.lens = lens; cam.sensor_width = 36; cam.shift_x, cam.shift_y = shift; cam.clip_start = .02; cam.clip_end = 6000
    if fstop:
        cam.dof.use_dof = True; cam.dof.aperture_fstop = fstop
        cam.dof.focus_distance = ((Vector(focus) if focus else Vector(look)) - loc).length

def build():
    if SHOT in ('room', 'window', 'chair', 'sill'):
        room(VAR); lights(TIME)
        if SHOT == 'room':
            camera((.60, -.55, 1.36), (.02, 3.6, 1.36), 30, 4.0, (.0, 2.7, .8), shift=(0, -.062), level=True)
        elif SHOT == 'window':       # the arched room: square on to the tall window
            camera((.55, -.55, 1.42), (.05, 3.6, 1.42), 31, 5.6, (.3, 3.0, .9), shift=(0, -.08), level=True)
        elif SHOT == 'chair':
            camera((-.45, .95, 1.32), (1.02, 3.3, .80), 38, 2.8, (1.25, 2.65, .65))
        elif SHOT == 'sill':
            camera((-.02, 2.62, 1.22), (.62, 3.78, .91), 62, 2.0, (.70, 3.74, .91))
    elif SHOT == 'bath': bath()
    elif SHOT == 'linen': folds()
    elif SHOT == 'wall': outside()
    elif SHOT == 'table': table()

# ---------------------------------------------------------------- details
def bath():
    global pane
    wall = plaster('bathlime', (.68, .62, .52), (.80, .75, .66))
    wall_with_openings('bwall', (2.6, .2, 2.4), (0, .1, 1.2), [], wall, voxel=.012, rough=.004)
    grout = simple('grout', (.50, .45, .36), .9, bumps=.5, scale=200)
    box('groutbed', (2.6, .02, 1.14), (0, -.005, .57), grout, 0)
    rng = random.Random(9)
    tiles = [simple(f'tile{i}', c, .09, scale=9, coat=.5, bumps=.12) for i, c in enumerate(
        [(.030, .16, .19), (.045, .22, .24), (.022, .12, .17), (.070, .27, .26), (.035, .18, .23)])]
    s = .105
    for i in range(-11, 12):
        for j in range(11):
            box('tile', (s - .005, .016, s - .005), (i * s + rng.uniform(-.0006, .0006), -.020 + rng.uniform(-.0012, .0012), .055 + j * s),
                rng.choice(tiles), .0035, rot=(rng.uniform(-.014, .014), rng.uniform(-.006, .006), rng.uniform(-.012, .012)))
    box('shelf', (1.5, .24, .05), (.05, -.13, .84), stone, .012)
    # stone basin
    lathe('basin', [(0, 0), (.10, 0), (.19, .035), (.225, .11), (.215, .122), (.198, .118), (.17, .05), (.09, .025), (0, .022)],
          simple('basinstone', (.66, .58, .46), .35, bumps=.3, scale=28), (-.16, -.155, .865), wobble=.006)
    # brass tap from the wall
    rod('spout1', (-.16, -.03, 1.14), (-.16, -.19, 1.14), .014, brass)
    rod('spout2', (-.16, -.185, 1.148), (-.16, -.185, 1.085), .013, brass)
    lathe('rose', [(0, 0), (.035, 0), (.037, .008), (.02, .018), (0, .02)], brass, (0, 0, 0)).matrix_world = __import__('mathutils').Matrix.Translation((-.16, -.03, 1.14)) @ __import__('mathutils').Matrix.Rotation(math.pi / 2, 4, 'X')
    for x in (-.31, -.01):
        rod('stemt', (x, -.03, 1.12), (x, -.075, 1.12), .011, brass)
        rod('crossa', (x - .032, -.075, 1.12), (x + .032, -.075, 1.12), .007, brass)
        rod('crossb', (x, -.075, 1.088), (x, -.075, 1.152), .007, brass)
    tumbler(.28, -.14, .866, 1.0, 0)
    jug(.50, -.11, .866, .9, ceramic); leaf_sprig(.50, -.11, 1.02, .8, 20)
    box('soap', (.085, .055, .030), (.17, -.19, .882), simple('soap', (.52, .46, .22), .42, scale=60), .012, rot=(0, 0, .35))
    # towel over a brass bar
    rod('bar', (.62, -.10, 1.30), (.98, -.10, 1.30), .012, brass)
    for x in (.63, .97): rod('barpost', (x, -.0, 1.30), (x, -.10, 1.30), .010, brass)
    def f(u, v):
        x = .66 + .28 * u
        fold = .008 * math.sin(u * 17 + 3 * v) * v + .006 * mnoise.noise(Vector((u * 6, v * 8, 0)))
        s_ = v
        if s_ < .42: return Vector((x, -.082, .86 + (s_ / .42) * .44 + 0))
        if s_ < .52:
            a = (s_ - .42) / .10 * math.pi
            return Vector((x, -.10 + .018 * math.cos(a), 1.30 + .018 * math.sin(a)))
        d = (s_ - .52) / .48
        return Vector((x + .012 * d * (u - .5), -.118 - fold - .004, 1.30 - d * .58))
    t = grid('towel', 60, 120, f, linen('towel', (.76, .68, .52), weave=240, sheen=.6))
    mod(t, 'SOLIDIFY', thickness=.009, offset=0); mod(t, 'SUBSURF', levels=1, render_levels=1)
    for k in range(3):
        box('stripe', (.276, .002, .012), (.80, -.129, .80 + k * .024), blue_linen, 0)
    box('floorb', (4, 4, .05), (0, -1.6, -.03), stone, 0)
    lights('midday', portal=False)
    # one window to the right of frame: a hard shaft of sun across the tiles
    s = next(o for o in sc.objects if o.type == 'LIGHT'); s.data.energy = 4.2; s.data.color = (1, .88, .70)
    s.rotation_euler = Vector((.70, -.55, .52)).to_track_quat('Z', 'Y').to_euler(); s.data.angle = math.radians(.8)
    gob = plaster('gob', (.7, .66, .6), (.8, .76, .7))
    c = arch_cutter('gcut', 1.38, 1.0, 1.74, .34, .34, -.79, -1.01, .15, gob)
    w = box('gobo', (3.0, .14, 3.0), (1.35, -.90, 1.6), gob, 0)
    m = mod(w, 'BOOLEAN', operation='DIFFERENCE', solver='EXACT'); m.object = c; bake(w); bpy.data.objects.remove(c)
    w.visible_camera = False
    for n, loc, p, col, sz in (('fill', (-1.3, -1.5, 1.8), 16, (.80, .88, 1), 1.4), ('warm', (1.4, -.7, .7), 3, (1, .8, .6), .7)):
        a = bpy.data.lights.new(n, 'AREA'); a.size = sz; a.energy = p; a.color = col
        o = link(bpy.data.objects.new(n, a)); o.location = loc
        o.rotation_euler = (Vector(loc) - Vector((0, -.1, 1.0))).to_track_quat('Z', 'Y').to_euler(); o.visible_camera = False
    sc.world.node_tree.nodes['Background'].inputs[1].default_value = .35
    sc.view_settings.exposure = .05
    camera((.30, -1.78, 1.32), (.10, -.08, 1.03), 50, 4.0, (-.05, -.15, .98))

def outside():
    global pane
    pane = glass('pane', (.96, .99, .98), ior=1.02)
    cut = arch_cutter('cut', 0, 1.2, 2.45, .46, .54, -.06, .66, .16, extlime)
    cut2 = arch_cutter('cut2', 1.95, 2.15, 2.62, .17, .2, -.06, .66, .07, extlime)
    wall_with_openings('facade', (7.0, .6, 5.2), (0, .3, 1.8), [cut, cut2], extlime, voxel=.014, rough=.011, bevel_r=.05)
    box('dark', (3.4, .05, 2.4), (.7, 1.55, 2.0), plaster('shadelime', (.20, .15, .10), (.27, .21, .15)), 0)   # the room behind, seen in shade
    box('inshelf', (.7, .22, .04), (.22, 1.42, 1.72), paleoak, .008)
    jug(.34, 1.40, 1.74, 1.1, blueglaze)
    box('sill', (1.16, .34, .075), (0, .09, 1.175), stone, .016)
    window_frame(0, .40, 1.22, 2.47, .52, paint)
    curtain(-.44, -.05, .50, 2.62, 1.2, sheer, 4, 3)
    # louvred shutters folded back against the wall
    for side in (-1, 1):
        x = side * .80
        for sx in (-.20, .20): box('sstile', (.05, .04, 1.36), (x + sx, -.04, 1.86), paint, .006)
        for z in (1.21, 1.87, 2.52): box('srail', (.36, .04, .075), (x, -.04, z), paint, .006)
        for i in range(21):
            z = 1.29 + i * .056
            if abs(z - 1.87) < .055 or z > 2.47: continue
            box('louvre', (.37, .048, .009), (x, -.038, z), paint, .0025, rot=(math.radians(32), 0, 0))
        for z in (1.45, 2.3): box('hinge', (.09, .02, .03), (side * .57, -.055, z), simple('iron', (.03, .03, .032), .5, metal=.8), .004)
    # terracotta pot with a clipped herb, and a bench of stone
    box('bench', (1.7, .34, .11), (.45, -.17, .42), stone, .025)
    for x in (-.25, 1.15): box('benchleg', (.16, .28, .38), (x, -.17, .19), stone, .02)
    lathe('pot', [(0, 0), (.11, 0), (.165, .27), (.185, .275), (.185, .315), (.158, .318), (.15, .28), (0, .27)], terracotta, (.93, -.18, .475), wobble=.006)
    rng = random.Random(4)
    for i in range(34):
        a = rng.uniform(0, 6.28); rr = rng.uniform(0, .11)
        leaf_sprig(.93 + rr * math.cos(a) - .05, -.18 + rr * math.sin(a), .74, rng.uniform(.45, .8), 16)
    box('step', (8, 3, .12), (0, -1.4, -.06), stone, .02)
    lights('late', portal=False)
    s = next(o for o in sc.objects if o.type == 'LIGHT'); s.data.energy = 5.6; s.data.color = (1, .80, .55)
    s.rotation_euler = Vector((-.62, -.50, .58)).to_track_quat('Z', 'Y').to_euler()
    sc.world.node_tree.nodes['Background'].inputs[1].default_value = 1.0
    a = bpy.data.lights.new('within', 'AREA'); a.size = .5; a.energy = 1.6; a.color = (1, .78, .55)
    o = link(bpy.data.objects.new('within', a)); o.location = (.75, .9, 2.45); o.visible_camera = False
    o.rotation_euler = Vector((.5, -.5, .7)).to_track_quat('Z', 'Y').to_euler()
    sc.view_settings.exposure = -.05
    camera((.95, -4.6, 1.55), (.30, 0, 1.55), 52, 6.3, (0, 0, 1.8), shift=(0, .03), level=True)

def table():
    """Breakfast from above, on the terrace table."""
    boards = wood('tboards', (.16, .085, .035), (.40, .25, .12), rough=.42, axis=0)
    for i in range(-5, 6):
        box('board', (2.4, .134, .04), (0, i * .137, -.02), boards, .005)
    def plate(x, y, r, mat):
        lathe('plate', [(0, 0), (r * .65, 0), (r, .022), (r * .985, .027), (r * .93, .022), (r * .66, .008), (0, .007)], mat, (x, y, .001), wobble=.006)
    cream = simple('cream', (.76, .71, .60), .18, scale=120, coat=.5)
    plate(-.14, -.02, .15, cream)
    egg = simple('egg', (.62, .36, .19), .38, scale=220, bumps=.12)
    def egg_at(x, y, z, rz, rx=math.radians(90)):
        pr = [(0, 0)] + [(.0225 * math.sin(math.pi * t) * (1 - .10 * (t - .5)), .029 * (1 - math.cos(math.pi * t))) for t in [i / 24 for i in range(1, 24)]] + [(0, .058)]
        o = lathe('egg', pr, egg, (x, y, z), seg=56); o.rotation_euler = (rx, 0, rz)
    egg_at(-.175, .025, .031, .5); egg_at(-.105, -.045, .031, 2.3)
    lathe('eggcup', [(0, 0), (.028, 0), (.028, .006), (.012, .018), (.024, .034), (.026, .046), (.022, .046), (.019, .034), (0, .028)], blueglaze, (-.19, -.075, .008))
    egg_at(-.19, -.075, .034, 0, 0)
    # cup and saucer
    plate(.17, .13, .082, blueglaze)
    lathe('cup', [(0, 0), (.028, 0), (.044, .014), (.052, .062), (.049, .064), (.045, .060), (.038, .018), (0, .014)], blueglaze, (.17, .13, .009), wobble=.006)
    lathe('coffee', [(0, .048), (.0445, .050)], simple('coffee', (.035, .012, .004), .04), (.17, .13, .009))
    cu = bpy.data.curves.new('handle', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = .0065; cu.bevel_resolution = 5
    sp = cu.splines.new('BEZIER'); sp.bezier_points.add(2)
    for p, co in zip(sp.bezier_points, ((.217, .128, .060), (.245, .126, .045), (.212, .128, .023))):
        p.co = co; p.handle_left_type = p.handle_right_type = 'AUTO'
    link(bpy.data.objects.new('handle', cu)); cu.materials.append(blueglaze)
    # honey, butter, figs, carafe
    plate(.06, -.17, .07, cream)
    fig = simple('fig', (.085, .025, .06), .42, bumps=.35, scale=75, coat=.12)
    stemc = simple('figstem', (.16, .17, .06), .7)
    for fx, fy, fz, rz, rx in ((.255, -.085, .034, .4, 88), (.315, -.15, .034, 2.3, 96), (.245, -.17, .034, 4.4, 84)):
        o = lathe('fig', [(0, 0), (.018, .002), (.031, .014), (.034, .028), (.026, .044), (.012, .058), (.0055, .070), (0, .071)], fig, (fx, fy, fz), wobble=.022, angle=80)
        mod(o, 'SUBSURF', levels=2, render_levels=2)
        o.rotation_euler = (math.radians(rx), 0, rz)
        d = o.rotation_euler.to_matrix() @ Vector((0, 0, 1))
        rod('fstem', Vector((fx, fy, fz)) + d * .068, Vector((fx, fy, fz)) + d * .083, .0028, stemc)
    olive = [simple(f'olive{i}', c, .2, scale=130, coat=.5) for i, c in enumerate([(.05, .065, .012), (.028, .012, .018), (.11, .10, .018)])]
    plate(.05, -.17, .068, blueglaze)
    rng = random.Random(21)
    for i in range(19):
        a = i * 2.4; rr = .0105 * math.sqrt(i); ox, oy = .05 + rr * math.cos(a), -.17 + rr * math.sin(a)
        o = lathe('olive', [(0, 0), (.006, .002), (.0092, .010), (.0092, .016), (.006, .024), (0, .026)], rng.choice(olive), (ox, oy, .018 + (.008 if i < 5 else 0)), seg=24, angle=80)
        mod(o, 'SUBSURF', levels=1, render_levels=1)
        o.rotation_euler = (math.radians(90 + rng.uniform(-20, 20)), 0, rng.uniform(0, 6.3))
    carafe(-.31, .14, .001, 1.0); tumbler(-.205, .18, .001, 1.0, .06)
    jug(.31, .09, .001, .9, ceramic)
    lathe('honeypot', [(0, 0), (.036, 0), (.043, .012), (.043, .045), (.034, .056), (.036, .062), (.031, .062), (.029, .056), (0, .056)], terracotta, (.02, .17, .001), wobble=.008)
    lathe('honey', [(0, .058), (.029, .059)], simple('honey', (.42, .17, .010), .03), (.02, .17, .001))
    # napkin: folded in three, lying a little askew
    cloth = linen('napkin', (.10, .20, .30), weave=420)
    for k, (w, h, dx, rz) in enumerate(((.17, .27, 0, .16), (.115, .265, .018, .19))):
        def nf(u, v, w=w, h=h, dx=dx, rz=rz, k=k):
            x, y = (u - .5) * w, (v - .5) * h
            z = .004 + k * .0055 + .0022 * mnoise.noise(Vector((u * 2.5, v * 4, k)))
            return Vector((-.355 + dx + x * math.cos(rz) - y * math.sin(rz), -.125 + x * math.sin(rz) + y * math.cos(rz), z))
        n = grid('napkin', 30, 44, nf, cloth); mod(n, 'SOLIDIFY', thickness=.0045, offset=0); mod(n, 'BEVEL', width=.0018, segments=2)
    lathe('spoonbowl', [(0, .004), (.012, .005), (.017, .009), (.0155, .010), (.010, .007), (0, .006)], brass, (-.335, -.04, .012)).scale = (1, 1.35, 1)
    rod('spoon', (-.338, -.062, .018), (-.36, -.205, .018), .0038, brass, .0055)
    lights('dawn', portal=False)
    s = next(o for o in sc.objects if o.type == 'LIGHT'); s.data.energy = 3.9; s.data.color = (1, .76, .52)
    s.rotation_euler = Vector((-.72, .42, .50)).to_track_quat('Z', 'Y').to_euler(); s.data.angle = math.radians(1.2)
    sc.world.node_tree.nodes['Background'].inputs[1].default_value = .75
    sc.view_settings.exposure = -.05
    camera((.0, -.20, 1.12), (.0, -.005, 0), 52, 4.0, (0, 0, .03))

def folds():
    """A washed linen sheet hung from five pegs to dry in a low sun. The folds are the simulation's own."""
    nx, ny = 120, 100
    pegs = [0, 27, 61, 88, 120]
    def f(u, v):
        ph = u * 9.5 + 1.6 * mnoise.noise(Vector((u * 3, v, 2)))
        return Vector((-.62 + 1.24 * u, .045 * math.sin(ph * math.pi) * (1 - .3 * v), .62 - 1.1 * v))
    mat = linen('macro_white', (.82, .76, .65), weave=1100, sheen=.5, trans=.12)
    white = grid('sheet', nx, ny, f, mat)
    simulate([(white, {'bend': .5, 'mass': .3, 'tension': 25, 'pin': [i * (ny + 1) for i in pegs]})], [], 40)
    finish_cloth(white, .0018, 1, .0008)
    wall = plaster('backlime', (.60, .50, .38), (.72, .62, .48))
    wall_with_openings('lbwall', (2.6, .2, 2.0), (0, .42, .2), [], wall, voxel=.014, rough=.006)
    lights('late', portal=False)
    s = next(o for o in sc.objects if o.type == 'LIGHT'); s.data.energy = 4.8; s.data.color = (1, .78, .54)
    s.rotation_euler = Vector((-.82, -.48, .34)).to_track_quat('Z', 'Y').to_euler(); s.data.angle = math.radians(1.0)
    sc.world.node_tree.nodes['Background'].inputs[1].default_value = .7
    sc.view_settings.exposure = -.1
    camera((.28, -1.12, .38), (.01, 0, .29), 70, 3.2, (.0, -.02, .32))

build()

sc.render.engine = 'CYCLES'; c = sc.cycles; c.device = 'CPU'; c.samples = SPP
c.use_adaptive_sampling = True; c.adaptive_threshold = .02
c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
c.max_bounces = 10; c.diffuse_bounces = 5; c.glossy_bounces = 4; c.transmission_bounces = 10; c.transparent_max_bounces = 16
c.caustics_reflective = False; c.caustics_refractive = False; c.sample_clamp_indirect = 6; c.blur_glossy = .6
sc.render.resolution_x, sc.render.resolution_y = W, H
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - Medium High Contrast'
sc.render.image_settings.file_format = 'PNG'
sc.render.filepath = os.path.abspath(OUT)
bpy.ops.render.render(write_still=True)
