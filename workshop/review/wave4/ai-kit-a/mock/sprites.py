# Top-down product renders of the four brass parts. /tmp/bpy/bin/python sprites.py
import bpy, math, os
from mathutils import Vector
HERE = os.path.dirname(os.path.abspath(__file__))

def scene(w, h, width_units):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'; s.cycles.samples = 96; s.cycles.use_denoising = True
    s.render.film_transparent = True; s.render.resolution_x = w; s.render.resolution_y = h
    s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = width_units if w >= h else width_units * h / w
    c = bpy.data.objects.new('c', cam); s.collection.objects.link(c); s.camera = c; c.location = (0, 0, 8)
    wd = bpy.data.worlds.new('w'); s.world = wd; wd.use_nodes = True
    bg = wd.node_tree.nodes['Background']; bg.inputs[0].default_value = (.55, .50, .44, 1); bg.inputs[1].default_value = .55
    def area(loc, size, power, col):
        l = bpy.data.lights.new('a', 'AREA'); l.size = size; l.energy = power; l.color = col
        o = bpy.data.objects.new('a', l); s.collection.objects.link(o); o.location = loc
        o.rotation_euler = (-Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    area((-2.6, 2.4, 2.6), 1.6, 170, (1, .95, .86)); area((3, .2, 1.2), .5, 45, (.85, .92, 1)); area((0, -3, 2.5), 3, 25, (1, .9, .8))
    bpy.ops.mesh.primitive_plane_add(size=30); bpy.context.object.is_shadow_catcher = True
    return s

def metal(name, col, rough, aniso_noise=(1, 1, 1), bump=.08):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Metallic'].default_value = 1
    tc = t.nodes.new('ShaderNodeTexCoord'); mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = aniso_noise
    n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 40; n.inputs['Detail'].default_value = 5
    t.links.new(tc.outputs['Object'], mp.inputs[0]); t.links.new(mp.outputs[0], n.inputs['Vector'])
    mr = t.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = .3; mr.inputs['From Max'].default_value = .7
    mr.inputs['To Min'].default_value = rough * .6; mr.inputs['To Max'].default_value = rough * 1.5
    t.links.new(n.outputs[0], mr.inputs[0]); t.links.new(mr.outputs[0], b.inputs['Roughness'])
    bm = t.nodes.new('ShaderNodeBump'); bm.inputs['Strength'].default_value = bump; bm.inputs['Distance'].default_value = .01
    t.links.new(n.outputs[0], bm.inputs['Height']); t.links.new(bm.outputs[0], b.inputs['Normal'])
    return m

BRASS = (.78, .53, .22)

def lathe(profile, mat, seg=96, knurl=0, teeth=72, loc=(0, 0, 0), axis='Z'):
    V, F = [], []
    for k, (r, z) in enumerate(profile):
        for i in range(seg):
            a = 2 * math.pi * i / seg
            rr = r * (1 + (knurl if 0 < k < len(profile) - 2 else 0) * (1 if int(i / seg * teeth * 2) % 2 else -1))
            V.append((rr * math.cos(a), rr * math.sin(a), z) if axis == 'Z' else (z, rr * math.cos(a), rr * math.sin(a)))
    for k in range(len(profile) - 1):
        for i in range(seg):
            a, b = k * seg + i, k * seg + (i + 1) % seg
            F.append((a, b, b + seg, a + seg))
    me = bpy.data.meshes.new('l'); me.from_pydata(V, [], F); me.update()
    o = bpy.data.objects.new('l', me); bpy.context.scene.collection.objects.link(o); o.location = loc; me.materials.append(mat)
    for p in me.polygons: p.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(35))
    return o

def render(name):
    bpy.context.scene.render.filepath = f'{HERE}/{name}.png'; bpy.ops.render.render(write_still=True)

# 1. map pin, seen from above
scene(160, 160, .5)
g = metal('brass', BRASS, .2)
lathe([(.001, 0), (.135, 0), (.14, .012), (.128, .026), (.105, .028), (.1, .04), (.092, .075), (.07, .105), (.04, .12), (.001, .126)], g)
render('pin')

# 2. scrubber knob: knurled brass wheel with a turned face
scene(192, 192, .5)
g = metal('brass', BRASS, .24)
lathe([(.001, 0), (.195, 0), (.2, .02), (.2, .1), (.185, .12), (.15, .122), (.14, .105), (.11, .104), (.1, .125), (.06, .132), (.04, .12), (.001, .12)], g, seg=288, knurl=.025)
render('knob')

# 3. the gate bar and its pivot
scene(1800, 120, 9)
g = metal('brass', BRASS, .26, (.06, 3, 3), .15); d = metal('dark', (.09, .08, .07), .35)
lathe([(.001, -4.35), (.085, -4.34), (.085, 4.34), (.001, 4.35)], g, axis='X', loc=(0, 0, .2))
for x in (-3.9, -3.7, 3.7, 3.9):
    lathe([(.001, -.05), (.1, -.045), (.1, .045), (.001, .05)], d, axis='X', loc=(x, 0, .2))
render('bar')
scene(200, 200, .62)
g = metal('brass', BRASS, .24); d = metal('dark', (.14, .12, .1), .3)
lathe([(.001, 0), (.26, 0), (.27, .03), (.27, .1), (.24, .13), (.16, .135), (.15, .3), (.12, .33), (.001, .335)], g)
lathe([(.001, .33), (.07, .335), (.072, .36), (.05, .375), (.001, .38)], d)
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, .385)); c = bpy.context.object; c.scale = (.11, .022, .01); c.rotation_euler.z = .6; c.data.materials.append(g)
render('pivot')

# 4. brass paper clip
scene(128, 384, .42)
g = metal('brass', BRASS, .2)
def arc(cx, cy, r, a0, a1, n=24):
    return [(cx + r * math.cos(a0 + (a1 - a0) * i / n), cy + r * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]
P = [(-.055, .27)] + arc(.0, -.38, .055, math.pi, 2 * math.pi) + arc(-.02, .43, .075, 0, math.pi) + arc(0, -.44, .095, math.pi, 2 * math.pi) + [(.095, .3)]
cu = bpy.data.curves.new('c', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = .017; cu.bevel_resolution = 8; cu.use_fill_caps = True
sp = cu.splines.new('POLY'); sp.points.add(len(P) - 1)
for p, (x, y) in zip(sp.points, P): p.co = (x, y, .03, 1)
o = bpy.data.objects.new('clip', cu); bpy.context.scene.collection.objects.link(o); cu.materials.append(g)
render('clip')
