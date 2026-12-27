"""Pictures for the sounding line: python scene.py <out dir> <surface|bed|lead|rope|wall|chain> [samples]. Blender 5.3 as a module."""
import bpy, bmesh, math, sys, os, random
from mathutils import Vector, noise
OUT, SHOT = sys.argv[1], sys.argv[2]; SPP = int(sys.argv[3]) if len(sys.argv) > 3 else 48
random.seed(5)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; c = sc.cycles; c.device = 'CPU'; c.samples = SPP; c.use_denoising = True; c.sample_clamp_indirect = 6
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
os.makedirs(OUT, exist_ok=True)

class Mat:
    def __init__(s, name):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.b = s.t.nodes['Principled BSDF']; s.out = s.t.nodes['Material Output']
    def n(s, k, **kw):
        x = s.t.nodes.new('ShaderNode' + k)
        for a, v in kw.items(): setattr(x, a, v)
        return x
    def l(s, a, b): s.t.links.new(a, b)
    def set(s, **kw):
        for k, v in kw.items(): s.b.inputs[k.replace('_', ' ')].default_value = v
    def noise(s, scale, detail=5, squash=(1, 1, 1)):
        tc = s.n('TexCoord'); mp = s.n('Mapping'); s.l(tc.outputs['Object'], mp.inputs[0]); mp.inputs['Scale'].default_value = squash
        x = s.n('TexNoise'); x.inputs['Scale'].default_value = scale; x.inputs['Detail'].default_value = detail; s.l(mp.outputs[0], x.inputs['Vector']); return x.outputs[0]
    def ramp(s, f, stops):
        x = s.n('ValToRGB'); s.l(f, x.inputs[0]); e = x.color_ramp.elements
        while len(e) < len(stops): e.new(.5)
        for i, (p, col) in enumerate(stops): e[i].position = p; e[i].color = (*col, 1)
        return x.outputs[0]
    def bump(s, h, strength, dist):
        x = s.n('Bump'); s.l(h, x.inputs['Height']); x.inputs['Strength'].default_value = strength; x.inputs['Distance'].default_value = dist; s.l(x.outputs[0], s.b.inputs['Normal'])
    def fog(s, colour, near, far):
        """The water between the eye and the thing: its colour takes over with distance."""
        cd = s.n('CameraData'); mr = s.n('MapRange'); s.l(cd.outputs['View Distance'], mr.inputs['Value']); mr.inputs['From Min'].default_value = near; mr.inputs['From Max'].default_value = far
        em = s.n('Emission'); em.inputs[0].default_value = (*colour, 1); mx = s.n('MixShader'); s.l(mr.outputs[0], mx.inputs[0]); s.l(s.b.outputs[0], mx.inputs[1]); s.l(em.outputs[0], mx.inputs[2]); s.l(mx.outputs[0], s.out.inputs[0])
def lin(h): return tuple(((v / 255) / 12.92 if v / 255 <= .04045 else (((v / 255) + .055) / 1.055) ** 2.4) for v in bytes.fromhex(h))

def mesh(name, verts, faces, mat, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    if smooth:
        for p in me.polygons: p.use_smooth = True
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); me.materials.append(mat); return o
def grid(x0, x1, y0, y1, nx, ny, z, mat):
    v = [(x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny, z(x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny)) for j in range(ny + 1) for i in range(nx + 1)]
    f = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)]
    return mesh('grid', v, f, mat)
def world(colour, strength):
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (*colour, 1); bg.inputs[1].default_value = strength; return w
def camera(loc, look, lens=35, w=1920, h=1200, ortho=None):
    cam = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', cam); sc.collection.objects.link(o); sc.camera = o; o.location = loc
    o.rotation_euler = (Vector(look) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); cam.lens = lens; sc.render.resolution_x, sc.render.resolution_y = w, h
    if ortho: cam.type = 'ORTHO'; cam.ortho_scale = ortho
def area(loc, sx, sy, power, col, look=(0, 0, 0)):
    l = bpy.data.lights.new('a', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y, l.energy, l.color = sx, sy, power, col
    o = bpy.data.objects.new('a', l); sc.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(look) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False

if SHOT == 'surface':
    # looking up from just under the surface: refraction and total reflection make the bright window by themselves
    m = Mat('water'); m.set(Base_Color=(.75, .95, .96, 1), Roughness=.0, Transmission_Weight=1.0, IOR=1.333); m.fog(lin('1f6f7c'), 4.0, 17.0)
    def h(x, y): return 2.2 + .075 * noise.noise(Vector((x * .9, y * 1.3, 0))) + .04 * noise.noise(Vector((x * 2.6, y * 2.9, 3))) + .018 * noise.noise(Vector((x * 7, y * 7, 9)))
    grid(-14, 14, -4, 24, 700, 700, h, m.m)
    w = world((0, 0, 0), 1); t = w.node_tree; tc = t.nodes.new('ShaderNodeTexCoord'); sep = t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(tc.outputs['Generated'], sep.inputs[0])
    r = t.nodes.new('ShaderNodeValToRGB'); t.links.new(sep.outputs['Z'], r.inputs[0]); e = r.color_ramp.elements; e[0].position = 0; e[0].color = (*lin('0c3f4b'), 1); e[1].position = .08; e[1].color = (.55, .75, .8, 1)
    k = e.new(.9); k.color = (.30, .52, .85, 1); t.links.new(r.outputs[0], t.nodes['Background'].inputs[0]); t.nodes['Background'].inputs[1].default_value = 1.15
    s = bpy.data.lights.new('sun', 'SUN'); s.energy = 7; s.angle = .05; s.color = (1, .95, .85); o = bpy.data.objects.new('sun', s); sc.collection.objects.link(o); o.rotation_euler = (math.radians(-38), math.radians(8), 0)
    camera((0, 0, 0), (0, 4, 1.9), lens=24)
elif SHOT == 'bed':
    fogc = lin('08222f')
    sand = Mat('sand'); n = sand.noise(.55, 6); grain = sand.noise(28, 3)
    sand.l(sand.ramp(n, [(.3, (.10, .085, .055)), (.7, (.36, .31, .21))]), sand.b.inputs['Base Color']); sand.set(Roughness=.95); sand.bump(grain, .7, .02); sand.fog(fogc, 3.5, 13)
    def floor(x, y): return .16 * noise.noise(Vector((x * .5, y * .5, 1))) + .025 * math.sin(9 * (y + .5 * noise.noise(Vector((x * .8, y * .8, 4))))) 
    grid(-12, 12, -1, 20, 600, 560, floor, sand.m)
    rock = Mat('rock'); rock.l(rock.ramp(rock.noise(3.5, 8), [(.35, (.012, .016, .014)), (.65, (.10, .10, .075))]), rock.b.inputs['Base Color']); rock.set(Roughness=.9); rock.bump(rock.noise(11, 8), .8, .06); rock.fog(fogc, 3.5, 13)
    def stone(p, r, squash):
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=5, radius=1); off = Vector((random.random() * 9, random.random() * 9, 0))
        for v in bm.verts:
            d = 1 + .45 * noise.noise(v.co * 1.3 + off) + .18 * noise.noise(v.co * 4 + off); v.co = Vector((v.co.x * r * d, v.co.y * r * d, v.co.z * r * squash * d)) + Vector(p)
        bm.to_mesh(me := bpy.data.meshes.new('stone')); bm.free()
        for q in me.polygons: q.use_smooth = True
        o = bpy.data.objects.new('stone', me); sc.collection.objects.link(o); me.materials.append(rock.m)
    for p, r, q in (((-2.6, 4.4, .0), .75, .7), ((-3.4, 5.6, .1), .9, .8), ((2.9, 5.2, -.05), .65, .55), ((3.7, 7.5, 0), 1.2, .7), ((-4.6, 9.5, 0), 1.5, .8), ((1.4, 10.5, -.1), .8, .6)): stone(p, r, q)
    for _ in range(260):
        x, y, r = random.uniform(-5, 5), random.uniform(.8, 9), random.uniform(.012, .06); stone((x, y, floor(x, y) + r * .15), r, random.uniform(.35, .6))
    shell = Mat('shell'); shell.set(Base_Color=(.55, .45, .34, 1), Roughness=.6); shell.fog(fogc, 3.5, 13)
    for _ in range(90):
        x, y, a, r = random.uniform(-3, 3), random.uniform(1.2, 6), random.uniform(0, 6.3), random.uniform(.025, .07)
        v = [(x, y, floor(x, y) + .02)] + [(x + r * (1 + .08 * (i % 2)) * math.cos(a + i * .2), y + r * (1 + .08 * (i % 2)) * math.sin(a + i * .2), floor(x, y) + .012 + .02 * math.sin(i / 14 * math.pi)) for i in range(15)]
        mesh('shell', v, [(0, i, i + 1) for i in range(1, 15)], shell.m)
    weed = Mat('weed'); weed.l(weed.ramp(weed.noise(6, 4), [(.35, (.012, .045, .012)), (.7, (.09, .14, .025))]), weed.b.inputs['Base Color']); weed.set(Roughness=.55); weed.fog(fogc, 3.5, 13)
    for cx, cy, count in ((-3.0, 4.0, 60), (3.3, 6.0, 70), (-1.9, 8.5, 50), (4.3, 4.2, 30), (-4.2, 3.0, 40)):
        for _ in range(count):
            x, y = cx + random.gauss(0, .3), cy + random.gauss(0, .3); H = random.uniform(.4, 1.5); w0 = random.uniform(.018, .038); ph = random.random() * 6
            v = []; N = 24
            for i in range(N + 1):
                u = i / N; bend = .35 * u * u + .07 * math.sin(u * 7 + ph); wd = w0 * (1 - .7 * u ** 3); tw = u * 2.2 + ph
                v += [(x + bend - wd * math.cos(tw), y - wd * math.sin(tw), floor(x, y) + u * H), (x + bend + wd * math.cos(tw), y + wd * math.sin(tw), floor(x, y) + u * H)]
            mesh('weed', v, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(N)], weed.m)
    world(fogc, 1.0)
    area((-1, 3, 6), 7, 7, 300, (.35, .75, .8), (0, 5, 0)); area((5, 8, 3), 3, 3, 90, (.2, .55, .65), (0, 6, 0))
    camera((0, -1.2, 1.75), (0, 5, .55), lens=30)
elif SHOT == 'lead':
    sc.render.film_transparent = True
    lead = Mat('lead'); n = lead.noise(2.2, 8); lead.l(lead.ramp(n, [(.35, (.10, .11, .12)), (.65, (.32, .33, .34))]), lead.b.inputs['Base Color']); lead.set(Metallic=1.0, Roughness=.52); lead.bump(lead.noise(7, 9), .5, .06)
    brass = Mat('brass'); brass.set(Base_Color=(.72, .48, .17, 1), Metallic=1.0, Roughness=.3); brass.bump(brass.noise(30, 4), .2, .02)
    def lathe(prof, m, seg=8, ang=25):
        v = [(r * math.cos(2 * math.pi * j / seg + math.pi / seg), r * math.sin(2 * math.pi * j / seg + math.pi / seg), z) for z, r in prof for j in range(seg)]
        f = [(i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j) for i in range(len(prof) - 1) for j in range(seg)]
        o = mesh('l', v, f + [tuple(range(seg))[::-1], tuple(range((len(prof) - 1) * seg, len(prof) * seg))], m); o.data.set_sharp_from_angle(angle=math.radians(ang))
        bv = o.modifiers.new('b', 'BEVEL'); bv.width = .03; bv.segments = 3; bv.limit_method = 'ANGLE'; return o
    lathe([(-2.0, .40), (-1.9, .50), (-1.55, .52), (.6, .36), (1.35, .24), (1.5, .14)], lead.m)          # the eight-sided lead
    lathe([(1.45, .16), (1.52, .20), (1.66, .20), (1.72, .12)], brass.m, 48)
    bpy.ops.mesh.primitive_torus_add(major_radius=.2, minor_radius=.055, location=(0, 0, 1.9), rotation=(math.pi / 2, 0, 0)); e = bpy.context.object; e.data.materials.append(brass.m); bpy.ops.object.shade_smooth()
    world((.05, .22, .27), 1.0); area((-4, -3, 3), 1.2, 5, 380, (.75, .95, 1)); area((3.5, 1, 1), .8, 5, 260, (.45, .85, .9)); area((0, -4, 5), 3, 1, 120, (1, .96, .9))
    camera((0, -20, 0), (0, 0, 0), w=300, h=900, ortho=4.4)
elif SHOT == 'wall':
    # a harbour wall of rock, 6 m wide and 48 m deep, its open edge to the left: ledges, a crack, weed that thins, a crab pot
    sc.render.film_transparent = True
    TOP, DEEP = -8.0, 46.0
    rock = Mat('rock'); rock.l(rock.ramp(rock.noise(.9, 12), [(.36, (.018, .022, .020)), (.52, (.085, .085, .060)), (.68, (.22, .19, .12))]), rock.b.inputs['Base Color']); rock.set(Roughness=.92); rock.bump(rock.noise(5, 10), .9, .14)
    LEDGES = ((7.5, 1.1, .5), (15.5, .9, .7), (27.0, 2.2, .9), (36.5, 1.3, .6))
    def edge(d):
        x = -.3 + .7 * noise.noise(Vector((d * .23, 0, 0))) + .28 * noise.noise(Vector((d * 1.1, 4, 0)))
        for at, out, deep in LEDGES:
            if at - .35 < d < at + deep: x -= out * min(1, (d - at + .35) / .35) * (1 - max(0, d - at) / deep * .7)
        return x
    def face(d, u):
        x = edge(d) + u * (3.6 - edge(d))
        round_ = -1.0 * min(1, u * 5) ** .5
        y = round_ - .75 * abs(noise.noise(Vector((x * .7, d * .55, 2)))) - .28 * noise.fractal(Vector((x * 2.2, d * 2.2, 5)), 1, 2, 4)
        crack = x - (1.2 + .5 * noise.noise(Vector((d * .4, 9, 0))) + .15 * noise.noise(Vector((d * 2.5, 7, 0))))
        if 17 < d < 34: y += .8 * max(0, 1 - abs(crack) / (.16 * min(1, (d - 17) / 3, (34 - d) / 3) + .01))
        return (x, y, -d)
    NX, NZ = 90, 1700
    v = [face(TOP + (DEEP - TOP) * j / NZ, i / NX) for j in range(NZ + 1) for i in range(NX + 1)]
    mesh('wall', v, [(j * (NX + 1) + i, (j + 1) * (NX + 1) + i, (j + 1) * (NX + 1) + i + 1, j * (NX + 1) + i + 1) for j in range(NZ) for i in range(NX)], rock.m, smooth=False)
    weed = Mat('weed'); weed.l(weed.ramp(weed.noise(3, 6), [(.35, (.025, .085, .012)), (.7, (.20, .24, .03))]), weed.b.inputs['Base Color']); weed.set(Roughness=.5)
    def frond(root, H, lean, w0):
        ph = random.random() * 6; vv = []; N = 26; x, y, z = root
        for i in range(N + 1):
            u = i / N; px = x - lean * u + .1 * math.sin(u * 8 + ph); pz = z + H * u * (1 - .35 * u); wd = w0 * (1 - .75 * u ** 3); tw = u * 3 + ph
            vv += [(px - wd * math.cos(tw), y - .35 * u - wd * math.sin(tw), pz), (px + wd * math.cos(tw), y - .35 * u + wd * math.sin(tw), pz)]
        mesh('frond', vv, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(N)], weed.m)
    clumps = [(d + random.uniform(-.6, .6), random.random() ** 2 * .6) for d in (1.5, 3, 4.2, 5.5, 7.4, 7.5, 9, 10, 11, 11, 12.5, 15.4, 15.5, 18, 21)] + [(d, 0.0) for d in (2.2, 6.4, 8.3, 13.5)]
    for d, u in clumps:
        many = int(34 * max(.15, 1 - d / 22))
        for _ in range(many):
            x, y, z = face(d + random.gauss(0, .15), min(1, max(0, u + random.gauss(0, .05))))
            frond((x + .1, y - .05, z), random.uniform(.6, 2.0) * (1 - d / 40), random.uniform(.2, 1.4), random.uniform(.035, .075))
    shell = Mat('shell'); shell.set(Base_Color=(.32, .27, .2, 1), Roughness=.7)
    for _ in range(900):
        d = random.uniform(TOP, DEEP); x, y, z = face(d, random.random()); r = random.uniform(.015, .06)
        bpy.data.meshes  # limpets and barnacles
        mesh('b', [(x, y - r, z)] + [(x + r * math.cos(k * 1.047), y - .02, z + r * math.sin(k * 1.047)) for k in range(6)], [(0, 1 + k, 1 + (k + 1) % 6) for k in range(6)], shell.m, smooth=False)
    # the crab pot, on the wide ledge
    wire = Mat('wire'); wire.set(Base_Color=(.16, .10, .055, 1), Roughness=.55, Metallic=.5)
    net = Mat('net'); net.set(Base_Color=(.12, .16, .10, 1), Roughness=.8)
    def bar(pts, r, m):
        cu = bpy.data.curves.new('c', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1)
        for p, q in zip(sp.points, pts): p.co = (*q, 1)
        o = bpy.data.objects.new('c', cu); sc.collection.objects.link(o); cu.materials.append(m)
    cx, cy, cz, R, L = edge(27.0) + .95, -1.9, -26.95 , .62, 1.7
    def hoop(x, a): return (x, cy + R * math.cos(a), cz + R * math.sin(a))
    arc = [i / 24 * math.pi for i in range(25)]
    for x in (cx - L / 2, cx, cx + L / 2): bar([hoop(x, a) for a in arc] + [hoop(x, 0)], .045, wire.m)
    for a in (0, math.pi / 2, math.pi): bar([hoop(cx - L / 2, a), hoop(cx + L / 2, a)], .04, wire.m)
    for i in range(1, 12): bar([hoop(cx - L / 2 + L * i / 12, a) for a in arc], .009, net.m)
    for i in range(1, 9): bar([hoop(cx - L / 2, i * math.pi / 9), hoop(cx + L / 2, i * math.pi / 9)], .009, net.m)
    bar([hoop(cx - L / 2 - .01, i / 20 * 2 * math.pi) if False else (cx - L / 2, cy + .28 * math.cos(i / 20 * 6.283), cz + .3 + .22 * math.sin(i / 20 * 6.283)) for i in range(21)], .035, wire.m)
    bar([(cx, cy, cz + R), (cx + .3, cy + .2, cz + R + .7), (cx + .8, cy + .4, cz + R + 1.1), (3.6, -1.0, cz + 2.4)], .035, net.m)
    world((.06, .24, .28), .9)
    s = bpy.data.lights.new('sun', 'SUN'); s.energy = 3.4; s.angle = .4; s.color = (.75, .95, 1); o = bpy.data.objects.new('sun', s); sc.collection.objects.link(o); o.rotation_euler = (math.radians(38), math.radians(-42), 0)
    camera((0, -30, -(TOP + DEEP) / 2), (0, 0, -(TOP + DEEP) / 2), w=540, h=4860, ortho=54)
elif SHOT == 'chain':
    # a bight of old mooring chain: both ends leave past the right edge
    sc.render.film_transparent = True
    rust = Mat('rust'); rust.l(rust.ramp(rust.noise(5, 9), [(.4, (.045, .022, .01)), (.6, (.26, .11, .04))]), rust.b.inputs['Base Color']); rust.set(Metallic=.55, Roughness=.7); rust.bump(rust.noise(18, 8), .8, .05)
    def path(u): return (5.6 - 9.6 * math.sin(math.pi * u) ** .8, 0, 1.7 - 2.6 * u - 1.0 * math.sin(math.pi * u))
    pts = [Vector(path(i / 2000)) for i in range(2001)]; along = 0; n = 0; last = pts[0]
    for q in pts[1:]:
        along += (q - last).length
        if along >= .47:
            d = (q - last).normalized(); along = 0; n += 1
            bpy.ops.mesh.primitive_torus_add(major_radius=.24, minor_radius=.068, major_segments=40, minor_segments=16)
            o = bpy.context.object; o.scale = (1.35, 1, 1)
            o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('X', 'Z') @ Vector((1, 0, 0)).rotation_difference(Vector((1, 0, 0)))
            if n % 2: o.rotation_quaternion = o.rotation_quaternion @ __import__('mathutils').Quaternion((1, 0, 0), math.pi / 2)
            o.location = q; o.data.materials.append(rust.m); bpy.ops.object.shade_smooth()
        last = q
    world((.05, .22, .27), 1.0); area((-3, -3, 5), 6, 1.5, 520, (.75, .95, 1)); area((4, 1, -1), 3, .6, 110, (.4, .8, .9))
    camera((0, -20, 0), (0, 0, 0), w=1100, h=500, ortho=11)
else:
    # one repeat of a three-strand line: the helices turn a whole number of times in the tile's height
    sc.render.film_transparent = True
    hemp = Mat('hemp'); hemp.l(hemp.ramp(hemp.noise(30, 5, (1, 1, .25)), [(.35, (.16, .11, .05)), (.65, (.52, .40, .22))]), hemp.b.inputs['Base Color']); hemp.set(Roughness=.9)
    H = 4.0
    for k in range(3):
        for fib in range(14):
            cu = bpy.data.curves.new('s', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = .030; cu.bevel_resolution = 2; sp = cu.splines.new('POLY'); N = 600; sp.points.add(N)
            a0 = fib / 14 * 2 * math.pi
            for i in range(N + 1):
                z = -H + 2 * H * i / N; th = 2 * math.pi * z * (5 / H) + k * 2 * math.pi / 3; a = a0 + 2 * math.pi * z * (9 / H)
                cx, cy = .13 * math.cos(th), .13 * math.sin(th); sp.points[i].co = (cx + .105 * math.cos(a), cy + .105 * math.sin(a), z, 1)
            o = bpy.data.objects.new('s', cu); sc.collection.objects.link(o); cu.materials.append(hemp.m)
    world((.08, .25, .3), 1.0); area((-4, -3, 1), 1, 10, 260, (.85, .97, 1)); area((3.5, 0, 0), .6, 10, 150, (.45, .85, .9))
    camera((0, -20, 0), (0, 0, 0), w=64, h=400, ortho=H)
sc.render.filepath = os.path.abspath(f'{OUT}/{SHOT}.png'); bpy.ops.render.render(write_still=True)
