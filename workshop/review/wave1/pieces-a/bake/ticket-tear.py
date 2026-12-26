# Bake for ticket-tear: the textured card under the ticket, and the ticket's own cotton stock. Both seen straight down.
import bpy, math, sys, random
from mathutils import Vector
OUT = sys.argv[1]; PRE = '--preview' in sys.argv

def scene(size_cm, px, colour, grain, bars):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    def link(o): sc.collection.objects.link(o); return o
    # a real height field: fibres and tooth, so the low sun finds every one
    n = 1100 if not PRE else 300
    import numpy as np
    rng = np.random.default_rng(11)
    # value noise, each octave on a lattice turned its own way so that no square grid shows
    U, V = np.meshgrid(np.linspace(-.5, .5, n), np.linspace(-.5, .5, n))
    def noise(cells, angle):
        g = rng.random((512, 512))
        x = (U*np.cos(angle) - V*np.sin(angle))*cells; y = (U*np.sin(angle) + V*np.cos(angle))*cells
        i = np.floor(x).astype(int); j = np.floor(y).astype(int); f = x - i; h = y - j; f = f*f*(3-2*f); h = h*h*(3-2*h)
        i %= 512; j %= 512; i2 = (i+1) % 512; j2 = (j+1) % 512
        return g[j, i]*(1-f)*(1-h) + g[j, i2]*f*(1-h) + g[j2, i]*(1-f)*h + g[j2, i2]*f*h
    H = np.zeros((n, n))
    for k, (cells_per_cm, amp) in enumerate(grain): H += (noise(max(2, cells_per_cm*size_cm), .5 + k*1.13) - .5)*amp
    xs = np.linspace(-size_cm/2, size_cm/2, n)
    X, Y = np.meshgrid(xs, xs)
    verts = np.stack([X, Y, H], -1).reshape(-1, 3)
    idx = np.arange(n*n).reshape(n, n)
    faces = np.stack([idx[:-1,:-1], idx[:-1,1:], idx[1:,1:], idx[1:,:-1]], -1).reshape(-1, 4)
    me = bpy.data.meshes.new('p'); me.from_pydata(verts.tolist(), [], faces.tolist())
    for p in me.polygons: p.use_smooth = True
    m = bpy.data.materials.new('m'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = .88; b.inputs['Specular IOR Level'].default_value = .25
    co = nt.nodes.new('ShaderNodeNewGeometry')
    fib = nt.nodes.new('ShaderNodeTexNoise'); fib.inputs['Scale'].default_value = 9; fib.inputs['Detail'].default_value = 6; fib.inputs['Distortion'].default_value = 1.6
    nt.links.new(co.outputs['Position'], fib.inputs['Vector'])
    r = nt.nodes.new('ShaderNodeValToRGB'); e = r.color_ramp.elements
    e[0].position = .34; e[0].color = (*[c*.86 for c in colour], 1); e[1].position = .66; e[1].color = (*[min(1, c*1.1) for c in colour], 1)
    nt.links.new(fib.outputs['Fac'], r.inputs['Fac']); nt.links.new(r.outputs['Color'], b.inputs['Base Color'])
    me.materials.append(m); link(bpy.data.objects.new('p', me))
    sun = bpy.data.lights.new('s', 'SUN'); sun.energy = 3.4; sun.color = (1, .93, .82); sun.angle = math.radians(3)
    so = link(bpy.data.objects.new('s', sun)); S = Vector((-.55, .62, .56)).normalized(); so.rotation_euler = S.to_track_quat('Z','Y').to_euler()
    if bars:
        dm = bpy.data.materials.new('d'); dm.use_nodes = True
        right = Vector((-S.y, S.x, 0)).normalized(); up = S.cross(right).normalized()
        def bar(u, v, w, h):
            c = S*60 + right*u + up*v
            import bmesh
            bm = bmesh.new(); vs = [bm.verts.new((x*w/2, y*h/2, 0)) for x,y in ((-1,-1),(1,-1),(1,1),(-1,1))]; bm.faces.new(vs)
            mm = bpy.data.meshes.new('b'); bm.to_mesh(mm); bm.free(); mm.materials.append(dm)
            o = link(bpy.data.objects.new('b', mm)); o.location = c; o.rotation_euler = S.to_track_quat('Z','Y').to_euler(); o.visible_camera = o.visible_diffuse = o.visible_glossy = False
        bar(4.6, 0, .9, 60); bar(-7.6, 0, 1.6, 60); bar(12.5, 0, 9, 60)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (.62, .68, .82, 1); bg.inputs['Strength'].default_value = .62
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = size_cm*.998
    c = link(bpy.data.objects.new('c', cam)); c.location = (0, 0, 30); sc.camera = c
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 20 if PRE else 64; sc.cycles.use_denoising = True
    sc.view_settings.view_transform = 'Standard'
    sc.render.resolution_x = sc.render.resolution_y = 500 if PRE else px
    sc.render.image_settings.file_format = 'PNG'
    return sc

sc = scene(20, 1600, (.56, .095, .032), [(1.3, .04), (3.3, .04), (7.5, .03), (15, .016), (26, .007)], True)
sc.render.filepath = OUT + '/card.png'; bpy.ops.render.render(write_still=True)
sc = scene(10, 1024, (.80, .76, .68), [(3, .012), (9, .014), (26, .010), (48, .004)], False)
sc.render.filepath = OUT + '/paper.png'; bpy.ops.render.render(write_still=True)
