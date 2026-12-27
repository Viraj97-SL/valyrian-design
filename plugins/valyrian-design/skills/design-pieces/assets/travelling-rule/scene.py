"""A boxwood rule and its brass cursor: python scene.py <out dir> [samples]. Writes rule.png (one repeatable length) and cursor.png."""
import bpy, bmesh, math, sys, os
import numpy as np
from mathutils import Vector
OUT, SPP = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 64
os.makedirs(OUT, exist_ok=True)
# the face of the rule: 10 major divisions of 240 px each, engraved marks in the upper part
TW, TH = 2400, 400
m = np.ones((TH, TW), np.float32)
for i in range(100):
    x = i * 24 + 12; L = 120 if i % 10 == 0 else 84 if i % 5 == 0 else 52; w = 3 if i % 10 == 0 else 2
    m[0:L, x - w:x + w] = 0
m[150:153, :] = .45
def image(name, arr, data=True):
    im = bpy.data.images.new(name, arr.shape[1], arr.shape[0], alpha=True, float_buffer=True)
    im.colorspace_settings.name = 'Non-Color'
    rgba = np.ones((*arr.shape, 4), np.float32); rgba[..., :3] = arr[::-1, :, None]
    im.pixels.foreach_set(rgba.ravel()); return im
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; c = sc.cycles; c.device = 'CPU'; c.samples = SPP; c.use_denoising = True
sc.render.film_transparent = True; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
marks = image('marks', m)
def nodes(name):
    mt = bpy.data.materials.new(name); mt.use_nodes = True; return mt, mt.node_tree, mt.node_tree.nodes['Principled BSDF']
mt, t, b = nodes('boxwood')
def N(k, **kw):
    n = t.nodes.new('ShaderNode' + k)
    for a, v in kw.items(): setattr(n, a, v)
    return n
L = t.links.new
tc = N('TexCoord'); mp = N('Mapping'); L(tc.outputs['Object'], mp.inputs[0]); mp.inputs['Scale'].default_value = (.09, 1.6, 1.6)
n1 = N('TexNoise'); n1.inputs['Scale'].default_value = 3.2; n1.inputs['Detail'].default_value = 8; n1.inputs['Roughness'].default_value = .62; n1.inputs['Distortion'].default_value = 1.1; L(mp.outputs[0], n1.inputs['Vector'])
rp = N('ValToRGB'); e = rp.color_ramp.elements; e[0].position, e[0].color = .36, (.42, .22, .06, 1); e[1].position, e[1].color = .68, (.66, .42, .15, 1); L(n1.outputs[0], rp.inputs[0])
uv = N('Mapping'); L(tc.outputs['Object'], uv.inputs[0]); uv.inputs['Scale'].default_value = (1 / 24, 1 / 4, 1); uv.inputs['Location'].default_value = (13 / 24, .5, 0)
tx = N('TexImage', image=marks, extension='REPEAT'); L(uv.outputs[0], tx.inputs[0])
mix = N('Mix', data_type='RGBA'); L(tx.outputs[0], mix.inputs[0]); mix.inputs[6].default_value = (.035, .014, .004, 1); L(rp.outputs[0], mix.inputs[7]); L(mix.outputs[2], b.inputs['Base Color'])
pore = N('TexNoise'); pore.inputs['Scale'].default_value = 26; L(mp.outputs[0], pore.inputs['Vector'])
h = N('Math', operation='MULTIPLY_ADD'); L(pore.outputs[0], h.inputs[0]); h.inputs[1].default_value = .12; L(tx.outputs[0], h.inputs[2])
bu = N('Bump'); bu.inputs['Distance'].default_value = .07; bu.inputs['Strength'].default_value = .7; L(h.outputs[0], bu.inputs['Height']); L(bu.outputs[0], b.inputs['Normal'])
b.inputs['Roughness'].default_value = .36; b.inputs['Coat Weight'].default_value = .35; b.inputs['Coat Roughness'].default_value = .18
wood = mt
def metal(name, col, rough, grain):
    mt, t, b = nodes(name); b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Metallic'].default_value = 1; b.inputs['Roughness'].default_value = rough
    tc = t.nodes.new('ShaderNodeTexCoord'); mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (.05, 3, 3)
    n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 12; bu = t.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = grain; bu.inputs['Distance'].default_value = .03
    t.links.new(tc.outputs['Object'], mp.inputs[0]); t.links.new(mp.outputs[0], n.inputs['Vector']); t.links.new(n.outputs[0], bu.inputs['Height']); t.links.new(bu.outputs[0], b.inputs['Normal'])
    return mt
brass = metal('brass', (.80, .54, .20), .28, .3); dark = metal('steel', (.05, .045, .04), .35, .1)
def box(name, sx, sy, sz, loc, mat, bevel=.06):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc); o = bpy.context.object; o.name = name
    o.scale = (sx, sy, sz); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(mat); md = o.modifiers.new('b', 'BEVEL'); md.width = bevel; md.segments = 4
    for p in o.data.polygons: p.use_smooth = True
    return o
rule = [box('rule', 30, 4, .55, (0, 0, 0), wood, .09)]
rule += [box('strip', 30, .34, .12, (0, -1.72, .29), brass, .04)]
cur = []
for x in (-1.75, 1.75): cur.append(box('post', .34, 5.0, .42, (x, 0, .72), brass, .14))
for y in (-2.3, 2.3): cur.append(box('bar', 3.84, .62, .5, (0, y, .72), brass, .16))
cur.append(box('hair', .035, 4.0, .03, (0, 0, .62), dark, .008))
for x in (-1.45, 1.45):
    for y in (-2.3, 2.3):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.17, location=(x, y, .97), segments=32, ring_count=16); o = bpy.context.object; o.scale.z = .45; o.data.materials.append(brass); bpy.ops.object.shade_smooth(); cur.append(o)
        cur.append(box('slot', .26, .045, .03, (x, y, 1.047), dark, .008))
bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, -.29)); floor = bpy.context.object; floor.is_shadow_catcher = True
def area(loc, sx, sy, power, col):
    l = bpy.data.lights.new('a', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y, l.energy, l.color = sx, sy, power, col
    o = bpy.data.objects.new('a', l); sc.collection.objects.link(o); o.location = loc; o.rotation_euler = (-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False
area((-4, 9, 6), 30, 2.5, 1500, (1, .93, .84)); area((3, -8, 9), 30, 8, 450, (.86, .91, 1))
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (.5, .5, .52, 1); bg.inputs[1].default_value = .4
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; co.location = (0, 0, 20)
def shot(name, wpx, hpx, span, show):
    for o in rule + cur: o.hide_render = o not in show
    sc.render.resolution_x, sc.render.resolution_y = wpx, hpx; cam.ortho_scale = span
    sc.render.filepath = os.path.abspath(f'{OUT}/{name}.png'); bpy.ops.render.render(write_still=True)
shot('rule', 2600, 560, 26, rule)      # 100 px a unit: 24 units is one repeat; the rest is crossfaded into the start
shot('cursor', 520, 620, 5.2, cur)
