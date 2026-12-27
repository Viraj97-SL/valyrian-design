"""One brass binder ring, seen from the front: python scene.py <out dir>. Writes ring.png."""
import bpy, math, sys, os
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 64; sc.cycles.use_denoising = True
sc.render.film_transparent = True; sc.view_settings.view_transform = 'AgX'; sc.render.resolution_x, sc.render.resolution_y = 180, 360
m = bpy.data.materials.new('brass'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
b.inputs['Base Color'].default_value = (.85, .58, .22, 1); b.inputs['Metallic'].default_value = 1; b.inputs['Roughness'].default_value = .2
bpy.ops.mesh.primitive_torus_add(major_radius=1, minor_radius=.13, major_segments=128, minor_segments=32, rotation=(0, math.pi / 2, math.radians(16)))
o = bpy.context.object; o.data.materials.append(m); bpy.ops.object.shade_smooth()
def area(loc, sx, sy, power, col):
    l = bpy.data.lights.new('a', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y, l.energy, l.color = sx, sy, power, col
    a = bpy.data.objects.new('a', l); sc.collection.objects.link(a); a.location = loc; a.rotation_euler = (-Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
area((-4, -4, 3), 1, 6, 260, (1, .95, .88)); area((4, -1, 1), .6, 5, 140, (.84, .9, 1)); area((0, -5, -3), 6, 1, 60, (1, .9, .8))
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (.4, .34, .26, 1); bg.inputs[1].default_value = .6
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = 2.45; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
co.location = (0, -10, 0); co.rotation_euler = (math.pi / 2, 0, 0)
sc.render.filepath = os.path.abspath(f'{sys.argv[1]}/ring.png'); bpy.ops.render.render(write_still=True)
