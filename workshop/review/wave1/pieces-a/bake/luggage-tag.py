# Bake for luggage-tag: the painted wall, the brass peg, the strap with its buckle, and the grain of the leather.
import bpy, bmesh, math, sys, random
import numpy as np
from mathutils import Vector
OUT = sys.argv[1]; PRE = '--preview' in sys.argv
random.seed(9)

# ---- leather grain, tileable, 4 cm square: red = tone, green and blue = slope ----
def leather_map(n=512):
    rng = np.random.default_rng(4)
    def worley(cells):
        pts = rng.random((cells, cells, 2))
        y, x = np.mgrid[0:n, 0:n] / n * cells
        # warp so that the pebbles are not round
        x = x + .35*np.sin(2*np.pi*(y/cells*5 + .3)) + .2*np.sin(2*np.pi*(y/cells*11)); y = y + .35*np.sin(2*np.pi*(x/cells*7 + .7))
        ix = np.floor(x).astype(int); iy = np.floor(y).astype(int)
        d1 = np.full(x.shape, 9.0); d2 = np.full(x.shape, 9.0); tone = np.zeros(x.shape)
        hue = rng.random((cells, cells))
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                cx = (ix+dx) % cells; cy = (iy+dy) % cells
                d = np.hypot(ix+dx + pts[cy, cx, 0] - x, iy+dy + pts[cy, cx, 1] - y)
                near = d < d1
                d2 = np.where(near, d1, np.minimum(d2, d)); tone = np.where(near, hue[cy, cx], tone); d1 = np.where(near, d, d1)
        return d2 - d1, tone
    e1, t1 = worley(30); e2, t2 = worley(78)
    s = lambda v: np.clip(v/.28, 0, 1)**.7
    H = s(e1)*.7 + s(e2)*.3
    for _ in range(2): H = (H*2 + np.roll(H,1,0) + np.roll(H,-1,0) + np.roll(H,1,1) + np.roll(H,-1,1))/6
    f = np.fft.fft2(rng.random((n, n))-.5); k = np.hypot(np.fft.fftfreq(n)[:,None], np.fft.fftfreq(n)[None,:]); f[0,0] = 0
    cloud = np.real(np.fft.ifft2(f/np.maximum(k, 1/n)**1.6)); cloud /= np.abs(cloud).max()
    tone = np.clip(.52 + .34*cloud + .10*(t1-.5) + .20*(H-.6), 0, 1)
    gx = (np.roll(H,-1,1) - np.roll(H,1,1)); gy = (np.roll(H,1,0) - np.roll(H,-1,0))   # y up
    k = 2.6
    return np.stack([tone, np.clip(.5 + gx*k, 0, 1), np.clip(.5 + gy*k, 0, 1)], -1)
L = leather_map()
from PIL import Image
Image.fromarray((L*255+.5).astype(np.uint8)).save(OUT + '/leather.png')

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
def link(o): sc.collection.objects.link(o); return o
def mat(name, base, metal=0.0, rough=0.5, spec=0.5):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*base, 1); b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough; b.inputs['Specular IOR Level'].default_value = spec
    return m
def noise(m, scale, detail=4):
    nt = m.node_tree; co = nt.nodes.new('ShaderNodeNewGeometry')
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = scale; nz.inputs['Detail'].default_value = detail
    nt.links.new(co.outputs['Position'], nz.inputs['Vector']); return nz
def ramp(m, src, stops, inp='Base Color'):
    nt = m.node_tree; r = nt.nodes.new('ShaderNodeValToRGB'); e = r.color_ramp.elements
    for el, (p, c) in zip(e, stops): el.position = p; el.color = (*c, 1)
    nt.links.new(src, r.inputs['Fac']); nt.links.new(r.outputs['Color'], nt.nodes['Principled BSDF'].inputs[inp])
def bump(m, src, strength, dist):
    nt = m.node_tree; b = nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = strength; b.inputs['Distance'].default_value = dist
    nt.links.new(src, b.inputs['Height']); nt.links.new(b.outputs['Normal'], nt.nodes['Principled BSDF'].inputs['Normal'])

wall = mat('wall', (.42,.47,.43), 0, .82, .25)
ramp(wall, noise(wall, .18, 6).outputs['Fac'], [(.32, (.385,.44,.40)), (.7, (.47,.52,.475))])
bump(wall, noise(wall, 1.6, 9).outputs['Fac'], .5, .16)
skin = mat('leather', (.20,.068,.017), 0, .36, .5)
ramp(skin, noise(skin, .8, 6).outputs['Fac'], [(.34, (.145,.046,.011)), (.68, (.235,.085,.022))])
nt = skin.node_tree
v = nt.nodes.new('ShaderNodeTexVoronoi'); v.feature = 'DISTANCE_TO_EDGE'; v.inputs['Scale'].default_value = 8
co = nt.nodes.new('ShaderNodeNewGeometry'); nt.links.new(co.outputs['Position'], v.inputs['Vector'])
mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Max'].default_value = .2; nt.links.new(v.outputs['Distance'], mr.inputs['Value'])
bump(skin, mr.outputs['Result'], .55, .03)
edge = mat('edge', (.085,.030,.010), 0, .28)
thread = mat('thread', (.62,.45,.24), 0, .6)
brass = mat('brass', (.80,.56,.22), 1, .16)
ramp(brass, noise(brass, 2.2, 6).outputs['Fac'], [(.34, (.58,.38,.14)), (.6, (.82,.58,.24))])
bump(brass, noise(brass, 14, 3).outputs['Fac'], .08, .02)

def obj(name, bm, m, sharp=45):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(m)
    for p in me.polygons: p.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(sharp))
    return link(bpy.data.objects.new(name, me))
def box(name, x0, x1, y0, y1, z0, z1, m, bv):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for vv in bm.verts: vv.co = ((x0+x1)/2 + vv.co.x*(x1-x0), (y0+y1)/2 + vv.co.y*(y1-y0), (z0+z1)/2 + vv.co.z*(z1-z0))
    o = obj(name, bm, m)
    md = o.modifiers.new('b', 'BEVEL'); md.width = bv; md.segments = 4; md.harden_normals = True
    return o
def tube(name, pts, r, m, closed=False, n=14):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 6; cu.use_fill_caps = True
    s = cu.splines.new('POLY'); s.points.add(len(pts)-1)
    for p, q in zip(s.points, pts): p.co = (*q, 1)
    s.use_cyclic_u = closed; cu.materials.append(m)
    return link(bpy.data.objects.new(name, cu))
def rrect(cx, cy, w, h, r, z, k=10):
    out = []
    for (sx, sy, a0) in ((1,1,0), (-1,1,90), (-1,-1,180), (1,-1,270)):
        for i in range(k+1):
            a = math.radians(a0 + 90*i/k); out.append((cx+sx*(w/2-r) + r*math.cos(a), cy+sy*(h/2-r) + r*math.sin(a), z))
    return out
def disc(name, profile, m, at, seg=96):
    bm = bmesh.new()
    vs = [bm.verts.new((max(r,1e-4), 0, z)) for r, z in profile]
    es = [bm.edges.new((vs[i], vs[i+1])) for i in range(len(vs)-1)]
    bmesh.ops.spin(bm, geom=vs+es, cent=(0,0,0), axis=(0,0,1), angle=math.tau, steps=seg, use_merge=True)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-4)
    o = obj(name, bm, m, 50); o.location = at; return o

# the picture plane is x right, y up, z toward the eye. The peg is at y = 7.6
PY = 7.6
bm = bmesh.new(); vv = [bm.verts.new((x*30, y*30, 0)) for x, y in ((-1,-1),(1,-1),(1,1),(-1,1))]; bm.faces.new(vv); wallo = obj('wall', bm, wall)
peg = [disc('rose', [(0,.42), (.55,.40), (.95,.30), (1.12,.12), (1.15,0)], brass, (0, PY, 0)),
       disc('stem', [(.42,1.55), (.34,1.2), (.34,.5), (.52,.3)], brass, (0, PY, 0)),
       disc('knob', [(0,2.25), (.30,2.22), (.56,2.04), (.62,1.80), (.52,1.60), (.34,1.5)], brass, (0, PY, 0))]
strap = []
W, T = 1.5, .22
def band(y0, y1, z, w=W):
    strap.append(box('band', -w/2, w/2, y0, y1, z, z+T, skin, .08))
    for sx in (-1, 1):
        y = y0 + .16
        while y < y1 - .2:
            strap.append(tube('st', [(sx*(w/2-.17), y, z+T+.004), (sx*(w/2-.17)+.015, y+.17, z+T+.004)], .022, thread)); y += .27
# loop over the peg, down to the buckle, and through the hole of the tag (5.6 below the peg)
loop = [(math.cos(a)*.62, PY + math.sin(a)*.62, .95) for a in [math.radians(20 + 140*i/20) for i in range(21)]]
strap.append(tube('over', [(W/2-.2, PY-1.0, .95)] + loop + [(-W/2+.2, PY-1.0, .95)], .2, skin))
band(PY-2.95, PY-.75, .85)
band(PY-4.5, PY-2.95, .55, 1.3)
# the tongue narrows to pass through the eyelet and turns back on itself there; its edges are cut, burnished and dark
def slab(pts, z0, z1, m, bv):
    bm = bmesh.new(); f = bm.faces.new([bm.verts.new((x, y, z0)) for x, y in pts])
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    for vv in [g for g in r['geom'] if isinstance(g, bmesh.types.BMVert)]: vv.co.z = z1
    o = obj('tongue', bm, m); md = o.modifiers.new('b', 'BEVEL'); md.width = bv; md.segments = 3; md.harden_normals = True
    return o
EY = PY - 5.56
side = [(.65, PY-4.46), (.60, PY-4.78), (.40, PY-5.14), (.36, EY)]
outline_ = side + [(-x, y) for x, y in reversed(side)]
strap.append(slab(outline_, .55, .55+T, skin, .06))
for sx in (-1, 1):
    strap.append(tube('rim', [(sx*x, y, .55+T-.02) for x, y in [(.65, PY-3.0)] + side], .055, edge, n=8))
    for k in range(4):
        y = PY-4.55 - k*.27; x = .65-.17 if y > PY-4.78 else .60-.16 - (PY-4.78-y)*.55
        strap.append(tube('st', [(sx*(x-.04), y, .55+T+.004), (sx*(x-.07), y-.15, .55+T+.004)], .022, thread))
strap.append(tube('loop', [(-.36, EY, .66), (.36, EY, .66)], .19, skin))
for sx in (-1, 1):
    strap.append(tube('cap', [(sx*.36, EY, .66), (sx*.385, EY, .66)], .19, edge))
strap.append(box('keeper', -.93, .93, PY-2.05, PY-1.55, .80, 1.20, edge, .12))
strap.append(tube('buckle', rrect(0, PY-3.2, 2.25, 1.55, .5, 1.22), .15, brass, True))
strap.append(tube('pin', [(0, PY-2.45, 1.30), (0, PY-3.35, 1.45), (0, PY-4.02, 1.33)], .085, brass))
strap.append(tube('bar', [(-1.05, PY-2.5, 1.18), (1.05, PY-2.5, 1.18)], .10, brass))

def sun(energy, col, frm, angle):
    l = bpy.data.lights.new('s','SUN'); l.energy = energy; l.color = col; l.angle = math.radians(angle)
    o = link(bpy.data.objects.new('s', l)); o.rotation_euler = Vector(frm).to_track_quat('Z','Y').to_euler(); return o
S = Vector((-.55, .55, .63)).normalized()
sun(3.0, (1,.90,.74), S, 2.0)
right = Vector((-S.y, S.x, 0)).normalized(); up = S.cross(right).normalized()
dm = mat('d', (0,0,0))
def bar(u, v, w, h):
    c = S*60 + right*u + up*v
    bm = bmesh.new(); vs = [bm.verts.new((x*w/2, y*h/2, 0)) for x,y in ((-1,-1),(1,-1),(1,1),(-1,1))]; bm.faces.new(vs)
    o = obj('bar', bm, dm); o.location = c; o.rotation_euler = S.to_track_quat('Z','Y').to_euler(); o.visible_camera = o.visible_diffuse = o.visible_glossy = False
for u in (-17.5, -7.4, 7.8): bar(u, 0, 1.2, 70)
bar(0, -12.5, 60, 1.4); bar(17.5, 0, 12, 70)
def card(w, h, pos, col, k):
    m = bpy.data.materials.new('g'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    e = nt.nodes.new('ShaderNodeEmission'); e.inputs['Color'].default_value = (*col,1); e.inputs['Strength'].default_value = k
    out = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(e.outputs[0], out.inputs['Surface'])
    bm = bmesh.new(); vs = [bm.verts.new((x*w/2, y*h/2, 0)) for x,y in ((-1,-1),(1,-1),(1,1),(-1,1))]; bm.faces.new(vs)
    o = obj('card', bm, m); o.location = pos; o.rotation_euler = Vector(pos).to_track_quat('Z','Y').to_euler(); o.visible_camera = False
card(14, 20, (-24, 8, 18), (1,.95,.86), 2.2); card(3, 30, (26, -2, 12), (.85,.92,1), 2.0); card(20, 3, (0, 26, 10), (1,.9,.75), 1.5)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (.55,.60,.68,1); bg.inputs['Strength'].default_value = .55

cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'
co = link(bpy.data.objects.new('c', cam)); co.location = (0, 0, 40); sc.camera = co
sc.render.engine = 'CYCLES'; sc.cycles.use_denoising = True
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
sc.render.image_settings.file_format = 'PNG'
FRAME = 24.0; PPC = 80                                   # the wall is 24 cm; the fittings are drawn at 80 pixels a centimetre
def render(name, cx, cy, wcm, hcm, ppc, samples, alpha):
    cam.ortho_scale = max(wcm, hcm); co.location = (cx, cy, 40)
    sc.render.resolution_x = int(wcm*ppc); sc.render.resolution_y = int(hcm*ppc); sc.cycles.samples = samples
    sc.render.film_transparent = alpha; sc.render.image_settings.color_mode = 'RGBA' if alpha else 'RGB'
    sc.render.filepath = f'{OUT}/{name}.png'; bpy.ops.render.render(write_still=True)
pre = .4 if PRE else 1
if '--strap' in sys.argv:
    wallo.visible_camera = False
    for o in peg: o.hide_render = True
    render('strap', 0, PY-2.6, 2.8, 7.0, PPC*pre, 24 if PRE else 128, True); sys.exit()
for o in strap: o.hide_render = True
for o in peg: o.visible_camera = False
render('wall', 0, 0, FRAME, FRAME, 52*pre, 20 if PRE else 64, False)
for o in peg: o.visible_camera = True
wallo.visible_camera = False
render('peg', 0, PY, 2.6, 2.6, PPC*pre, 24 if PRE else 128, True)
for o in peg: o.hide_render = True
for o in strap: o.hide_render = False
render('strap', 0, PY-2.6, 2.8, 7.0, PPC*pre, 24 if PRE else 128, True)
