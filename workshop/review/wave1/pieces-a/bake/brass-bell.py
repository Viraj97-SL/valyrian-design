# Bake for brass-bell. /tmp/bpy/bin/python bell.py <outdir> [--preview]
import bpy, bmesh, math, sys, random
from mathutils import Vector
OUT = sys.argv[1]; PRE = '--preview' in sys.argv
random.seed(3)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

def link(o): sc.collection.objects.link(o); return o
def mat(name, base, metal=0.0, rough=0.5, coat=0.0, spec=0.5):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*base, 1); b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough; b.inputs['Coat Weight'].default_value = coat; b.inputs['Specular IOR Level'].default_value = spec
    return m
def node(m, kind, **kw):
    n = m.node_tree.nodes.new(kind)
    for k, v in kw.items(): setattr(n, k, v)
    return n
def noise(m, scale, stretch=(1,1,1), detail=4):
    co = node(m, 'ShaderNodeNewGeometry'); mp = node(m, 'ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch
    nz = node(m, 'ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = scale; nz.inputs['Detail'].default_value = detail
    m.node_tree.links.new(co.outputs['Position'], mp.inputs['Vector']); m.node_tree.links.new(mp.outputs['Vector'], nz.inputs['Vector']); return nz
def ramp(m, src, stops):
    r = node(m, 'ShaderNodeValToRGB'); e = r.color_ramp.elements
    while len(e) < len(stops): e.new(.5)
    for el, (p, c) in zip(e, stops): el.position = p; el.color = (*c, 1)
    m.node_tree.links.new(src, r.inputs['Fac']); return r.outputs['Color']
def bump(m, src, strength, dist):
    b = node(m, 'ShaderNodeBump'); b.inputs['Strength'].default_value = strength; b.inputs['Distance'].default_value = dist
    m.node_tree.links.new(src, b.inputs['Height']); m.node_tree.links.new(b.outputs['Normal'], m.node_tree.nodes['Principled BSDF'].inputs['Normal'])
def to(m, src, inp): m.node_tree.links.new(src, m.node_tree.nodes['Principled BSDF'].inputs[inp])

def brass(name, rough, smear):
    m = mat(name, (.80,.55,.22), 1, rough)
    fine = noise(m, 1.0, (26, 26, 1.2), 3); spots = noise(m, .9, (1,1,1), 6)
    to(m, ramp(m, spots.outputs['Fac'], [(.32, (.70,.45,.16)), (.52, (.83,.59,.25)), (.8, (.86,.64,.30))]), 'Base Color')
    mr = node(m, 'ShaderNodeMapRange'); mr.inputs['From Min'].default_value = .38; mr.inputs['From Max'].default_value = .7; mr.inputs['To Min'].default_value = rough; mr.inputs['To Max'].default_value = rough + smear
    m.node_tree.links.new(spots.outputs['Fac'], mr.inputs['Value']); to(m, mr.outputs['Result'], 'Roughness')
    bump(m, fine.outputs['Fac'], .06, .004)
    return m
dome_m = brass('brass', .055, .10); trim = brass('trim', .14, .10)
lacquer = mat('lacquer', (.006,.006,.007), 0, .10, coat=.6)
felt = mat('felt', (.02,.018,.016), 0, .9)

stone = mat('travertine', (.66,.56,.44), 0, .38, spec=.4)
n1 = noise(stone, .55, (.35, 2.6, 2.6), 8); n2 = noise(stone, 5.5, (.6, 1.6, 1.6), 5)
mix = node(stone, 'ShaderNodeMath', operation='ADD'); half = node(stone, 'ShaderNodeMath', operation='MULTIPLY'); half.inputs[1].default_value = .35
stone.node_tree.links.new(n2.outputs['Fac'], half.inputs[0]); stone.node_tree.links.new(n1.outputs['Fac'], mix.inputs[0]); stone.node_tree.links.new(half.outputs[0], mix.inputs[1])
to(stone, ramp(stone, mix.outputs[0], [(.55, (.50,.38,.26)), (.66, (.71,.60,.46)), (.80, (.78,.69,.56))]), 'Base Color')
pits = noise(stone, 9, (1, 2.4, 2.4), 2)
r = node(stone, 'ShaderNodeMapRange'); r.inputs['From Min'].default_value = .30; r.inputs['From Max'].default_value = .38
stone.node_tree.links.new(pits.outputs['Fac'], r.inputs['Value']); bump(stone, r.outputs['Result'], .7, .06)

plaster = mat('plaster', (.19,.31,.39), 0, .92, spec=.2)
p1 = noise(plaster, 1.1, (1,1,1), 9); bump(plaster, p1.outputs['Fac'], .55, .28)
to(plaster, ramp(plaster, noise(plaster, .14, (1,1,1), 5).outputs['Fac'], [(.3, (.17,.285,.36)), (.7, (.225,.35,.43))]), 'Base Color')

def obj(name, bm, m, sharp=40):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(m)
    for p in me.polygons: p.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(sharp))
    return link(bpy.data.objects.new(name, me))
def lathe(name, profile, m, seg=256, sharp=40):
    bm = bmesh.new()
    vs = [bm.verts.new((max(r,1e-4), 0, z)) for r, z in profile]
    es = [bm.edges.new((vs[i], vs[i+1])) for i in range(len(vs)-1)]
    bmesh.ops.spin(bm, geom=vs+es, cent=(0,0,0), axis=(0,0,1), angle=math.tau, steps=seg, use_merge=True)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-4)
    return obj(name, bm, m, sharp)
def smooth_line(pts, n=10):
    out = []
    P = [pts[0]] + pts + [pts[-1]]
    for i in range(1, len(P)-2):
        for k in range(n):
            t = k/n; a, b, c, d = [Vector(P[j]) for j in (i-1, i, i+1, i+2)]
            out.append(tuple(.5*((2*b) + (c-a)*t + (2*a-5*b+4*c-d)*t*t + (3*b-a-3*c+d)*t*t*t)))
    out.append(pts[-1]); return out

def plane(name, w, h, loc, rot, m):
    bm = bmesh.new(); v = [bm.verts.new((x*w/2, y*h/2, 0)) for x, y in ((-1,-1),(1,-1),(1,1),(-1,1))]; bm.faces.new(v)
    o = obj(name, bm, m); o.location = loc; o.rotation_euler = rot; return o

# ---- counter and wall ----
plane('counter', 160, 60, (0, -14, 0), (0,0,0), stone)          # its back edge is at y = 16
plane('wall', 160, 90, (0, 16, 20), (math.radians(90),0,0), plaster)

# ---- the bell. Centimetres ----
lathe('pad', [(0,.02), (3.9,.02), (3.9,.10)], felt)
lathe('base', smooth_line([(3.9,.10), (4.45,.14), (4.62,.36), (4.52,.56), (4.22,.66)], 8) + [(4.10,.70)] + smooth_line([(4.00,.86), (3.55,1.02), (2.6,1.08), (0,1.10)], 8), lacquer, sharp=50)
lathe('ring', smooth_line([(4.20,.64), (4.27,.73), (4.17,.82), (4.04,.80)], 8), trim)
dome = smooth_line([(0,4.62), (.9,4.57), (1.9,4.30), (2.75,3.78), (3.36,3.02), (3.68,2.16), (3.82,1.52), (3.96,1.22), (4.10,1.06)], 14)
lathe('dome', dome + [(4.08,.99), (3.96,.99), (3.78,1.2)], dome_m, 320, sharp=60)
# two turned lines on the shoulder
for r0, z0 in ((2.55, 3.915), (3.80, 1.60)):
    lathe('groove', [(r0-.02, z0+.028), (r0+.03, z0+.018), (r0+.055, z0-.028)], trim)
lathe('washer', [(0,4.78), (.62,4.76), (.72,4.70), (.78,4.62), (.80,4.54)], trim)
lathe('collar', [(.27,4.86), (.40,4.87), (.44,4.83), (.46,4.74)], trim)
plunger = [
    lathe('stem', [(.21,5.50), (.21,4.50)], trim, 96),
    lathe('knob', [(0,6.16)] + smooth_line([(.01,6.16), (.45,6.13), (.82,6.02), (.98,5.85), (.96,5.70), (.82,5.60), (.45,5.55)], 8) + [(.34,5.52), (.30,5.40), (.20,5.38)], dome_m, 128, sharp=50),
]

# ---- the room the brass sees ----
def glow(col, k):
    m = bpy.data.materials.new('glow'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    e = nt.nodes.new('ShaderNodeEmission'); e.inputs['Color'].default_value = (*col,1); e.inputs['Strength'].default_value = k
    o = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(e.outputs[0], o.inputs['Surface']); return m
def card(w, h, pos, m, target=(0,0,3)):
    q = (Vector(target) - Vector(pos)).to_track_quat('Z','Y')
    o = plane('card', w, h, pos, q.to_euler(), m); o.visible_camera = False; return o
card(14, 18, (-24, -8, 16), glow((1,.95,.88), 4.0))                  # the softbox, high on the left
for i in (-1, 1):                                                    # a window on the right: two tall panes
    card(4.6, 17, (21 + i*.4, -10 + i*5.6, 11), glow((.92,.96,1), 3.2))
card(2.0, 24, (-9, 9, 10), glow((1,.9,.76), 2.4))                    # a strip behind, for the far edge
card(30, 2.2, (0, -12, 27), glow((1,.93,.82), 1.6))
dark = mat('dark', (.035,.022,.014), 0, .9)
def soft(col, k):
    # a dim patch of the room with no edges: darkest in the middle, gone at the rim
    m = glow(col, k); nt = m.node_tree; e = nt.nodes['Emission']
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Location'].default_value = (-1, -1, 0); mp.inputs['Scale'].default_value = (2, 2, 0)
    ln = nt.nodes.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; mr = nt.nodes.new('ShaderNodeMapRange'); mr.interpolation_type = 'SMOOTHSTEP'; mr.inputs['From Min'].default_value = .15; mr.inputs['From Max'].default_value = 1.0
    tr = nt.nodes.new('ShaderNodeBsdfTransparent'); mx = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(tc.outputs['Generated'], mp.inputs['Vector']); nt.links.new(mp.outputs[0], ln.inputs[0]); nt.links.new(ln.outputs['Value'], mr.inputs['Value'])
    nt.links.new(mr.outputs[0], mx.inputs[0]); nt.links.new(e.outputs[0], mx.inputs[1]); nt.links.new(tr.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], nt.nodes['Material Output'].inputs['Surface']); return m
card(70, 26, (-2, -38, 9), soft((.11,.062,.03), 1.0)); card(9, 30, (30, 12, 10), dark); card(8, 26, (-30, 6, 8), dark)

def sun(energy, col, frm, angle):
    l = bpy.data.lights.new('s','SUN'); l.energy = energy; l.color = col; l.angle = math.radians(angle)
    o = link(bpy.data.objects.new('s', l)); o.rotation_euler = Vector(frm).to_track_quat('Z','Y').to_euler(); return o
sunl = sun(2.6, (1,.88,.70), (-.66, -.46, .60), 1.2)
# window bars between the sun and the set, seen only in their shadow
S = Vector((-.66,-.46,.60)).normalized(); X = S.orthogonal().normalized(); Y = S.cross(X)
right = Vector((-S.y, S.x, 0)).normalized(); upv = S.cross(right).normalized()
if upv.z < 0: upv = -upv
def bar(u, v, w, h):
    c = Vector((0, 8, 7)) + S*60 + right*u + upv*v
    q = S.to_track_quat('Z','Y'); o = plane('bar', w, h, c, q.to_euler(), dark)
    o.visible_camera = o.visible_glossy = o.visible_diffuse = False
for u in (-17, -6, 11.5): bar(u, 0, 1.3, 80)
bar(0, 9.5, 80, 1.6); bar(0, 24, 80, 22); bar(-31, 0, 26, 80)

w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (.36,.33,.30,1); bg.inputs['Strength'].default_value = .75

TILT, DIST, HALF, AIM = math.radians(17), 80.0, 7.0, Vector((0,0,3.5))
cam = bpy.data.cameras.new('c'); cam.lens_unit = 'FOV'; cam.angle = 2*math.atan(HALF/DIST)
cam.dof.use_dof = True; cam.dof.aperture_fstop = .09; cam.dof.focus_distance = DIST - 3.2
co = link(bpy.data.objects.new('c', cam)); co.location = AIM + Vector((0, -math.cos(TILT)*DIST, math.sin(TILT)*DIST)); co.rotation_euler = (math.radians(90)-TILT, 0, 0); sc.camera = co
sc.render.engine = 'CYCLES'; sc.cycles.samples = 24 if PRE else 110; sc.cycles.use_denoising = True
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
sc.render.resolution_x = sc.render.resolution_y = 700 if PRE else 1600
sc.render.image_settings.file_format = 'PNG'
if PRE:
    sc.render.filepath = OUT + '/full.png'; bpy.ops.render.render(write_still=True)
else:
    # 1: everything but the plunger, which still casts and is reflected
    for o in plunger: o.visible_camera = False
    sc.render.filepath = OUT + '/plate.png'; bpy.ops.render.render(write_still=True)
    if '--plate' in sys.argv: sys.exit()
    # 2: the plunger alone, cut out
    for o in sc.collection.objects:
        if o.type == 'MESH' and o.visible_camera: o.visible_camera = False
    for o in plunger: o.visible_camera = True
    sc.render.film_transparent = True; sc.render.image_settings.color_mode = 'RGBA'; cam.dof.use_dof = False
    from bpy_extras.object_utils import world_to_camera_view as w2c
    pts = [w2c(sc, co, Vector((x, y, z))) for x in (-1.05, 1.05) for y in (-1.05, 1.05) for z in (4.4, 6.25)]
    N = 1600
    x0, x1 = int(min(p.x for p in pts)*N)-4, int(max(p.x for p in pts)*N)+5
    y0, y1 = int(min(p.y for p in pts)*N)-4, int(max(p.y for p in pts)*N)+5
    sc.render.use_border = True; sc.render.use_crop_to_border = True
    sc.render.border_min_x, sc.render.border_max_x, sc.render.border_min_y, sc.render.border_max_y = x0/N, x1/N, y0/N, y1/N
    sc.render.filepath = OUT + '/plunger.png'; bpy.ops.render.render(write_still=True)
    print('CROP', x0, y0, x1, y1)
    for k, p in (('collar', (0, -.45, 4.87)), ('base', (0, -4.62, .36)), ('top', (0, 0, 6.16))):
        q = w2c(sc, co, Vector(p)); print('PT', k, q.x, q.y)
