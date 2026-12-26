# Bake for candle-timer. /tmp/bpy/bin/python candle.py <outdir> [--preview]
import bpy, bmesh, math, sys, random
from mathutils import Vector, noise as mnoise
OUT = sys.argv[1]; PRE = '--preview' in sys.argv
random.seed(5)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
def link(o): sc.collection.objects.link(o); return o
def mat(name, base, metal=0.0, rough=0.5, spec=0.5):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*base, 1); b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough; b.inputs['Specular IOR Level'].default_value = spec
    return m
def noise(m, scale, stretch=(1,1,1), detail=4):
    nt = m.node_tree
    co = nt.nodes.new('ShaderNodeNewGeometry'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = scale; nz.inputs['Detail'].default_value = detail
    nt.links.new(co.outputs['Position'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], nz.inputs['Vector']); return nz
def ramp(m, src, stops, inp='Base Color'):
    nt = m.node_tree; r = nt.nodes.new('ShaderNodeValToRGB'); e = r.color_ramp.elements
    for el, (p, c) in zip(e, stops): el.position = p; el.color = (*c, 1)
    nt.links.new(src, r.inputs['Fac']); nt.links.new(r.outputs['Color'], nt.nodes['Principled BSDF'].inputs[inp])
def bump(m, src, strength, dist):
    nt = m.node_tree; b = nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = strength; b.inputs['Distance'].default_value = dist
    nt.links.new(src, b.inputs['Height']); nt.links.new(b.outputs['Normal'], nt.nodes['Principled BSDF'].inputs['Normal'])

def wax(name, rough, col=(.73,.34,.065)):
    m = mat(name, col, 0, rough, .5)
    b = m.node_tree.nodes['Principled BSDF']
    b.subsurface_method = 'RANDOM_WALK'
    b.inputs['Subsurface Weight'].default_value = 1
    b.inputs['Subsurface Radius'].default_value = (1.0, .62, .26)
    b.inputs['Subsurface Scale'].default_value = 1.25
    return m
skin = wax('wax', .28)
ramp(skin, noise(skin, .9, (1,1,.35), 6).outputs['Fac'], [(.30, (.69,.29,.04)), (.72, (.80,.41,.075))])
bump(skin, noise(skin, 3.2, (2.4, 2.4, .5), 5).outputs['Fac'], .35, .12)
pool = wax('pool', .06, (.78,.40,.06))
wickm = mat('wick', (.012,.008,.006), 0, .8)
ember = mat('ember', (.05,.01,0), 0, .8)
ember.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = (1, .2, .02, 1)
ember.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 3

stone = mat('slate', (.10,.10,.11), 0, .42, .45)
ramp(stone, noise(stone, .35, (1,1,1), 9).outputs['Fac'], [(.38, (.055,.060,.068)), (.68, (.16,.155,.15))])
bump(stone, noise(stone, 2.5, (1,1,1), 8).outputs['Fac'], .35, .12)
plaster = mat('plaster', (.16,.19,.23), 0, .93, .2)
ramp(plaster, noise(plaster, .16, (1,1,1), 6).outputs['Fac'], [(.32, (.135,.165,.205)), (.7, (.205,.24,.285))])
bump(plaster, noise(plaster, 1.2, (1,1,1), 9).outputs['Fac'], .5, .25)
pewter = mat('brass', (.60,.40,.17), 1, .24)
ramp(pewter, noise(pewter, .8, (1,1,1), 6).outputs['Fac'], [(.36, (.36,.22,.08)), (.66, (.66,.45,.19))])
bump(pewter, noise(pewter, 2.2, (1,1,1), 3).outputs['Fac'], .25, .08)

def obj(name, bm, m, sharp=50):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(m)
    for p in me.polygons: p.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(sharp))
    return link(bpy.data.objects.new(name, me))

R, H = 2.2, 11.0
def wobble(a, z, k=1.0):   # the hand-poured unevenness of the side
    p = Vector((math.cos(a)*1.3, math.sin(a)*1.3, z*.28))
    return 1 + k*(.022*mnoise.noise(p) + .010*mnoise.noise(p*3.1))
def rim_z(a): return H + .10*mnoise.noise(Vector((math.cos(a)*1.7, math.sin(a)*1.7, 3))) + .10*math.sin(a*2+1) + .05*mnoise.noise(Vector((math.cos(a)*5, math.sin(a)*5, 8)))

# ---- the candle: one closed skin from the foot, up the side, over the lip and down into the pool ----
def candle():
    bm = bmesh.new(); N = 160
    prof = [('s', .0, R*.975), ('s', .02, R)] + [('s', t/70, R) for t in range(2, 70)] + [
        ('l', -.18, R*.995), ('l', -.05, R*.975), ('l', .02, R*.935), ('l', .0, R*.875),
        ('l', -.12, R*.83), ('l', -.36, R*.77), ('l', -.50, R*.66)]
    rings = []
    for kind, t, r in prof:
        ring = []
        for i in range(N):
            a = math.tau*i/N; top = rim_z(a)
            if kind == 's': z = t*(top-.18); rr = r*wobble(a, z)
            else: z = top + t if t > -.3 else H - .46 + (t+.5)*.4; rr = r*wobble(a, top, .8 if r > R*.7 else .2)
            ring.append(bm.verts.new((rr*math.cos(a), rr*math.sin(a), z)))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for i in range(N): bm.faces.new((a[i], a[(i+1)%N], b[(i+1)%N], b[i]))
    bm.faces.new(list(reversed(rings[0])))
    pf = bm.faces.new(rings[-1])
    o = obj('candle', bm, skin, 65); return o
body = candle()

def pool_disc():
    bm = bmesh.new(); N = 96; c = bm.verts.new((0,0,H-.47)); prev = None
    rings = []
    for j in range(1, 13):
        r = R*.81*j/12; z = H - .47 + .15*(j/12)**6
        rings.append([bm.verts.new((r*math.cos(math.tau*i/N), r*math.sin(math.tau*i/N), z)) for i in range(N)])
    for i in range(N): bm.faces.new((c, rings[0][i], rings[0][(i+1)%N]))
    for a, b in zip(rings, rings[1:]):
        for i in range(N): bm.faces.new((a[i], a[(i+1)%N], b[(i+1)%N], b[i]))
    return obj('pool', bm, pool)
pl = pool_disc()

def tube(name, pts, radii, m, n=12):
    bm = bmesh.new(); rings = []
    for k, (p, r) in enumerate(zip(pts, radii)):
        p = Vector(p); d = (Vector(pts[min(k+1, len(pts)-1)]) - Vector(pts[max(k-1, 0)])).normalized()
        x = d.orthogonal().normalized(); y = d.cross(x)
        if rings:
            px = rings[-1][1]; x = (px - d*px.dot(d)).normalized(); y = d.cross(x)
        rings.append(([bm.verts.new(p + (x*math.cos(math.tau*i/n) + y*math.sin(math.tau*i/n))*r) for i in range(n)], x))
    for (a, _), (b, _) in zip(rings, rings[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i+1)%n], b[(i+1)%n], b[i]))
    bm.faces.new(list(reversed(rings[0][0]))); bm.faces.new(rings[-1][0])
    return obj(name, bm, m)
wick = [(0,0,H-.55), (0,0,H-.15), (.03,-.01,H+.16), (.11,-.02,H+.40), (.23,-.03,H+.52)]
w1 = tube('wick', wick[:4], [.085,.075,.068,.062], wickm)
w2 = tube('tip', wick[3:], [.062,.045], ember)

parts = [body, pl, w1, w2]
drips = []
# drips that ran and set
for ang, length, r0 in ((-1.95, 2.9, .17), (-.85, 1.3, .14), (-2.55, .9, .12), (-1.25, .55, .11), (.35, 2.0, .13)):
    pts, rad = [], []
    n = 16; top = rim_z(ang)
    for k in range(n+1):
        t = k/n; z = top - .06 - t*length; a = ang + .045*math.sin(t*4+ang)
        rr = R*wobble(a, z) + .07 + .05*math.sin(t*math.pi)
        rad.append(r0*(.55 + .2*math.sin(t*7+ang)) * (1 if t < .8 else 1 + (t-.8)*3.4) * (1 if k < n else .35))
        pts.append((rr*math.cos(a), rr*math.sin(a), z))
    drips.append(tube('drip', pts, rad, skin, 16))

# the drips are one piece with the candle, as poured wax is
with bpy.context.temp_override(active_object=body, selected_editable_objects=[body]+drips, object=body, selected_objects=[body]+drips):
    bpy.ops.object.join()
rm = body.modifiers.new('r', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = .09 if PRE else .045; rm.use_smooth_shade = True
sm = body.modifiers.new('s', 'SMOOTH'); sm.iterations = 2; sm.factor = .5

# ---- the dish it stands on, the stone and the wall ----
def lathe(name, profile, m, seg=160):
    bm = bmesh.new()
    vs = [bm.verts.new((max(r,1e-4), 0, z)) for r, z in profile]
    es = [bm.edges.new((vs[i], vs[i+1])) for i in range(len(vs)-1)]
    bmesh.ops.spin(bm, geom=vs+es, cent=(0,0,0), axis=(0,0,1), angle=math.tau, steps=seg, use_merge=True)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-4)
    return obj(name, bm, m, 50)
dish = lathe('dish', [(0,-.02), (2.6,-.02), (3.25,.0), (3.6,.10), (3.85,.34), (3.98,.42), (4.08,.36), (4.0,.20), (3.6,-.18), (3.0,-.34), (2.9,-.52), (0,-.52)], pewter)
def plane(w, h, loc, rot, m):
    bm = bmesh.new(); v = [bm.verts.new((x*w/2, y*h/2, 0)) for x, y in ((-1,-1),(1,-1),(1,1),(-1,1))]; bm.faces.new(v)
    o = obj('plane', bm, m); o.location = loc; o.rotation_euler = rot; return o
table = plane(160, 60, (0, -18, -.53), (0,0,0), stone)
wall = plane(160, 90, (0, 12, 20), (math.radians(90),0,0), plaster)

def area(pos, size, energy, col, target=(0,0,6), sy=None):
    l = bpy.data.lights.new('a','AREA'); l.energy = energy; l.color = col; l.size = size
    if sy: l.shape = 'RECTANGLE'; l.size_y = sy
    o = link(bpy.data.objects.new('a', l)); o.location = pos
    o.rotation_euler = (Vector(target) - Vector(pos)).to_track_quat('-Z','Y').to_euler(); return o
# dusk: a cool window on the left, a faint cool edge from the right
dusk = [area((-30,-2,18), 6, 2300, (.70,.79,1)), area((9,-9,3.5), 3.5, 420, (1,.75,.5), target=(0,0,0)), area((18,4,14), 3, 800, (.55,.66,1), sy=16), area((2,-30,6), 18, 900, (1,.92,.85))]
wo = bpy.data.worlds.new('w'); sc.world = wo; wo.use_nodes = True
bg = wo.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (.20,.25,.34,1)

# the flame, as light only
fl = bpy.data.lights.new('f','POINT'); fl.energy = 1; fl.color = (1,.50,.14); fl.shadow_soft_size = .35
flame = link(bpy.data.objects.new('f', fl)); flame.location = (.12, 0, H+1.15)
inner = bpy.data.lights.new('i','POINT'); inner.energy = 1; inner.color = (1,.55,.16); inner.shadow_soft_size = .6
core = link(bpy.data.objects.new('i', inner)); core.location = (0, 0, H-1.5)

TILT, DIST, HALF, AIM = math.radians(16), 90.0, 9.0, Vector((0,0,6.6))
cam = bpy.data.cameras.new('c'); cam.lens_unit = 'FOV'; cam.angle = 2*math.atan(HALF/DIST)
co = link(bpy.data.objects.new('c', cam)); co.location = AIM + Vector((0, -math.cos(TILT)*DIST, math.sin(TILT)*DIST)); co.rotation_euler = (math.radians(90)-TILT, 0, 0); sc.camera = co
sc.render.engine = 'CYCLES'; sc.cycles.use_denoising = True
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
sc.render.image_settings.file_format = 'PNG'
N = 1600
def render(name, px, samples, border=None, alpha=False):
    sc.render.resolution_x = sc.render.resolution_y = px; sc.cycles.samples = samples
    sc.render.film_transparent = alpha; sc.render.image_settings.color_mode = 'RGBA' if alpha else 'RGB'
    sc.render.use_border = sc.render.use_crop_to_border = bool(border)
    if border:
        x0, y0, x1, y1 = border
        sc.render.border_min_x, sc.render.border_max_x, sc.render.border_min_y, sc.render.border_max_y = x0/N, x1/N, y0/N, y1/N
    sc.render.filepath = f'{OUT}/{name}.png'; bpy.ops.render.render(write_still=True)

def mode(flame_on, candle_seen, room_seen):
    for o in dusk: o.hide_render = flame_on
    bg.inputs['Strength'].default_value = 0 if flame_on else .55
    flame.hide_render = core.hide_render = not flame_on
    for o in parts: o.visible_camera = candle_seen
    for o in (dish, table, wall): o.visible_camera = room_seen

from bpy_extras.object_utils import world_to_camera_view as w2c
sc.render.resolution_x = sc.render.resolution_y = N
bpy.context.view_layer.update()
pts = [w2c(sc, co, Vector((x, y, z))) for x in (-2.55, 2.55) for y in (-2.55, 2.55) for z in (0, H+.75)]
crop = (int(min(p.x for p in pts)*N)-4, int(max(0, min(p.y for p in pts))*N)-4, int(max(p.x for p in pts)*N)+5, int(max(p.y for p in pts)*N)+5)
print('CROP', *crop)
for k, p in (('wick', (.23, -.03, H+.52)), ('rim', (0, -R, H)), ('foot', (0, -R, 0)), ('low', (0, -R, H-1.0))):
    q = w2c(sc, co, Vector(p)); print('PT', k, q.x, q.y)

FLAME, CORE = 1100, 220
fl.energy, inner.energy = FLAME, CORE
if PRE:
    mode(False, True, True); render('dusk', 600, 24)
    mode(True, True, True); render('lit', 600, 24)
else:
    mode(False, True, False); render('candle', N, 96, crop, True)
    mode(True, True, False); render('glow', N, 128, crop, True)
    mode(False, False, True); render('room', N, 64)
    mode(True, False, True); render('roomhi', 800, 96)
    flame.location.z -= 6.5; core.location.z -= 6.5
    for o in parts:
        o.scale.z = (H-6.5)/H
    render('roomlo', 800, 96)
