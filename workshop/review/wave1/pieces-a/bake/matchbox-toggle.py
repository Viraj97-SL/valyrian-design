# Bake for matchbox-toggle: a drawer matchbox seen from above and a little in front. The sleeve and the tray are
# rendered apart, so the tray can slide out to the right. Because it slides level with the picture, it only moves sideways.
import bpy, bmesh, math, sys, random
from mathutils import Vector
OUT = sys.argv[1]; PRE = '--preview' in sys.argv
random.seed(8)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
def link(o): sc.collection.objects.link(o); return o
def mat(name, base, metal=0.0, rough=0.5, spec=0.4):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*base, 1); b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough; b.inputs['Specular IOR Level'].default_value = spec
    return m
def noise(m, scale, stretch=(1,1,1), detail=4):
    nt = m.node_tree; co = nt.nodes.new('ShaderNodeNewGeometry'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = scale; nz.inputs['Detail'].default_value = detail
    nt.links.new(co.outputs['Position'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], nz.inputs['Vector']); return nz
def ramp(m, src, stops):
    nt = m.node_tree; r = nt.nodes.new('ShaderNodeValToRGB'); e = r.color_ramp.elements
    for el, (p, c) in zip(e, stops): el.position = p; el.color = (*c, 1)
    nt.links.new(src, r.inputs['Fac']); nt.links.new(r.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
def bump(m, src, strength, dist):
    nt = m.node_tree; b = nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = strength; b.inputs['Distance'].default_value = dist
    nt.links.new(src, b.inputs['Height']); nt.links.new(b.outputs['Normal'], nt.nodes['Principled BSDF'].inputs['Normal'])
def paper(name, col, rough=.72, tooth=14):
    m = mat(name, col, 0, rough, .3)
    ramp(m, noise(m, 7, detail=8).outputs['Fac'], [(.34, tuple(c*.90 for c in col)), (.66, tuple(min(1, c*1.08) for c in col))])
    bump(m, noise(m, tooth, detail=5).outputs['Fac'], .35, .022); return m

label = paper('label', (.030,.085,.26), .55, 18)       # ink blue label stock
kraft = paper('kraft', (.40,.245,.12))
inside = paper('inside', (.62,.47,.30))
card = paper('card', (.80,.74,.62), .8, 20)
striker = mat('striker', (.075,.028,.020), 0, .9)
bump(striker, noise(striker, 30, detail=3).outputs['Fac'], 1.0, .03)
ramp(striker, noise(striker, 24, detail=2).outputs['Fac'], [(.4, (.04,.016,.012)), (.68, (.17,.07,.045))])
wood = mat('wood', (.66,.46,.24), 0, .6); ramp(wood, noise(wood, 2.5, (.3, 6, 6), 7).outputs['Fac'], [(.36, (.55,.36,.17)), (.66, (.74,.54,.29))])
head = mat('head', (.36,.022,.012), 0, .52); bump(head, noise(head, 18, detail=3).outputs['Fac'], .5, .03)
top = mat('table', (.52,.47,.40), 0, .5)
ramp(top, noise(top, .45, (1,1,1), 10).outputs['Fac'], [(.36, (.43,.385,.33)), (.68, (.60,.55,.475))])
bump(top, noise(top, 3.2, detail=9).outputs['Fac'], .25, .08)

def box(name, x0, x1, y0, y1, z0, z1, m, bv=.03):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = ((x0+x1)/2 + v.co.x*(x1-x0), (y0+y1)/2 + v.co.y*(y1-y0), (z0+z1)/2 + v.co.z*(z1-z0))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(m)
    o = link(bpy.data.objects.new(name, me))
    md = o.modifiers.new('b', 'BEVEL'); md.width = bv; md.segments = 3; md.harden_normals = True
    for p in me.polygons: p.use_smooth = True
    return o

# ---- the sleeve: 8 by 5.2 by 1.7 cm, open at both ends ----
W, D, H, T = 8.0, 5.2, 1.7, .09
sleeve = [box('top', -W/2, W/2, -D/2, D/2, H-T, H, kraft, .04),
          box('lab', -W/2+.06, W/2-.06, -D/2+.06, D/2-.06, H-.004, H+.012, label, .004),
          box('bot', -W/2, W/2, -D/2, D/2, .02, .02+T, kraft, .03),
          box('front', -W/2, W/2, -D/2, -D/2+T, .02, H, kraft, .03),
          box('back', -W/2, W/2, D/2-T, D/2, .02, H, kraft, .03),
          box('strike', -W/2+.35, W/2-.35, -D/2-.012, -D/2+.004, .28, H-.26, striker, .003)]
# ---- the tray and what is in it ----
d, t = D/2-T-.03, .08
tray = [box('tbot', -W/2+.02, W/2-.02, -d, d, .13, .13+t, inside),
        box('tfront', -W/2+.02, W/2-.02, -d, -d+t, .13, H-.17, inside), box('tback', -W/2+.02, W/2-.02, d-t, d, .13, H-.17, inside),
        box('tl', -W/2+.02, -W/2+.02+t, -d, d, .13, H-.17, inside), box('tr', W/2-.02-t, W/2-.02, -d, d, .13, H-.17, inside)]
# a folded card for the message lies in the right half; matches lie in the left
note = box('note', -.15, W/2-.35, -d+.30, d-.30, .98, 1.02, card, .008); tray.append(note)
def cyl(name, p0, p1, r, m, n=12):
    p0, p1 = Vector(p0), Vector(p1); u = (p1-p0).normalized(); x = u.orthogonal().normalized(); y = u.cross(x)
    bm = bmesh.new()
    a = [bm.verts.new(p0 + (x*math.cos(math.tau*i/n+.78) + y*math.sin(math.tau*i/n+.78))*r) for i in range(4)] if n == 4 else [bm.verts.new(p0 + (x*math.cos(math.tau*i/n) + y*math.sin(math.tau*i/n))*r) for i in range(n)]
    k = len(a); b = [bm.verts.new(v.co + (p1-p0)) for v in a]
    for i in range(k): bm.faces.new((a[i], a[(i+1)%k], b[(i+1)%k], b[i]))
    bm.faces.new(a); bm.faces.new(b); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(m)
    o = link(bpy.data.objects.new(name, me)); md = o.modifiers.new('b', 'BEVEL'); md.width = .015; md.segments = 2
    return o
for layer in range(4):
    n = 11 - layer
    for i in range(n):
        y = -d+.32 + i*(2*d-.64)/(n-1) + random.uniform(-.07, .07)
        z = .34 + layer*.20 + random.uniform(-.02, .03)
        x0 = -W/2+.28 + random.uniform(-.06, .10); x1 = x0 + 3.35 + random.uniform(-.05, .05)
        flip = random.random() < .06
        a, b = Vector((x0, y, z)), Vector((x1, y + random.uniform(-.09, .09), z + random.uniform(-.03, .03)))
        if flip: a, b = b, a
        tray.append(cyl('stick', a, b, .11, wood, 4))
        bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=12, radius=1)
        me = bpy.data.meshes.new('head'); bm.to_mesh(me); bm.free(); me.materials.append(head)
        for p in me.polygons: p.use_smooth = True
        o = link(bpy.data.objects.new('head', me)); o.location = b; o.scale = (.21, .125, .125); o.rotation_euler.z = math.atan2((b-a).y, (b-a).x); tray.append(o)
# two loose matches on the table
loose = []
for a, b in (((-6.3,-3.5,.1), (-3.0,-4.3,.1)), ((-5.9,-4.5,.1), (-2.7,-3.9,.1))):
    loose.append(cyl('loose', a, b, .11, wood, 4))
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=12, radius=1)
    me = bpy.data.meshes.new('h'); bm.to_mesh(me); bm.free(); me.materials.append(head)
    for p in me.polygons: p.use_smooth = True
    o = link(bpy.data.objects.new('h', me)); o.location = b; o.scale = (.22, .13, .13); v = Vector(b)-Vector(a); o.rotation_euler.z = math.atan2(v.y, v.x); loose.append(o)

tb = box('table', -40, 40, -40, 40, -1, 0, top, .01)

def area(pos, size, energy, col, target=(0,0,0), sy=None):
    l = bpy.data.lights.new('a','AREA'); l.energy = energy; l.color = col; l.size = size
    if sy: l.shape = 'RECTANGLE'; l.size_y = sy
    o = link(bpy.data.objects.new('a', l)); o.location = pos; o.rotation_euler = (Vector(target)-Vector(pos)).to_track_quat('-Z','Y').to_euler(); return o
area((18, -6, 10), 12, 900, (.80,.87,1))
area((-2, 16, 8), 18, 700, (1,.90,.74), sy=2)
sun = bpy.data.lights.new('s','SUN'); sun.energy = 3.0; sun.color = (1,.88,.68); sun.angle = math.radians(2.5)
so = link(bpy.data.objects.new('s', sun)); S = Vector((-.66,.30,.55)).normalized(); so.rotation_euler = S.to_track_quat('Z','Y').to_euler()
right = Vector((-S.y, S.x, 0)).normalized(); up = S.cross(right).normalized()
dk = mat('dk', (0,0,0))
bars = []
for u, v, ww, hh in ((-12, 0, 1.3, 70), (8.5, 0, 1.3, 70), (18, 0, 12, 70)):
    bm = bmesh.new(); vs = [bm.verts.new((x*ww/2, y*hh/2, 0)) for x, y in ((-1,-1),(1,-1),(1,1),(-1,1))]; bm.faces.new(vs)
    me = bpy.data.meshes.new('bar'); bm.to_mesh(me); bm.free(); me.materials.append(dk)
    o = link(bpy.data.objects.new('bar', me)); o.location = S*60 + right*u + up*v; o.rotation_euler = S.to_track_quat('Z','Y').to_euler(); o.visible_camera = o.visible_diffuse = o.visible_glossy = False; bars.append(o)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (.55,.60,.70,1); bg.inputs['Strength'].default_value = .5

TILT, AIM = math.radians(34), Vector((2.0, 0, .8))     # from straight down
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'
co = link(bpy.data.objects.new('c', cam)); co.location = AIM + Vector((0, -math.sin(TILT)*50, math.cos(TILT)*50)); co.rotation_euler = (TILT, 0, 0); sc.camera = co
sc.render.engine = 'CYCLES'; sc.cycles.use_denoising = True
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
sc.render.image_settings.file_format = 'PNG'
FW, FH, PPC = 22.0, 16.0, 80
def render(name, samples, alpha, ppc=PPC):
    cam.ortho_scale = FW; sc.render.resolution_x = int(FW*ppc*(.4 if PRE else 1)); sc.render.resolution_y = int(FH*ppc*(.4 if PRE else 1)); sc.cycles.samples = 24 if PRE else samples
    sc.render.film_transparent = alpha; sc.render.image_settings.color_mode = 'RGBA' if alpha else 'RGB'
    sc.render.filepath = f'{OUT}/{name}.png'; bpy.ops.render.render(write_still=True)
def only(*groups, catch=False):
    for o in bars: o.hide_render = catch          # the table picture already has the window's shadow
    for o in sleeve + tray + loose + [tb]: o.visible_camera = False; o.hide_render = True; o.is_shadow_catcher = False
    for g in groups:
        for o in g: o.visible_camera = True; o.hide_render = False
    if catch: tb.hide_render = False; tb.visible_camera = True; tb.is_shadow_catcher = True
# the table with the loose matches
only([tb], loose); render('table', 56, False, 64)
# the tray pulled clear of the sleeve, with its own shadow
for o in tray: o.location.x += 6
only(tray, catch=True); render('tray', 96, True)
for o in tray: o.location.x -= 6
# the sleeve, shut, with its shadow; the tray inside does not show
only(sleeve, catch=True)
for o in tray: o.hide_render = False; o.visible_camera = False
render('sleeve', 96, True)
