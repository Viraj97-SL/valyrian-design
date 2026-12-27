"""Lamp house lens: every picture on the page. Run with bpy 5.3:
  python scene.py --out /tmp/renders --shot hero [--w 1600 --h 1000 --spp 96 --turn 0 --open 0]
"""
import bpy, bmesh, math, sys, os, random
from mathutils import Vector, Matrix

argv = sys.argv
def arg(n, d): return type(d)(argv[argv.index('--'+n)+1]) if '--'+n in argv else d
SHOT = arg('shot', 'hero'); OUT = arg('out', 'renders'); W = arg('w', 1600); H = arg('h', 1000)
SPP = arg('spp', 96); TURN = arg('turn', 12.0); OPEN = arg('open', 0.0)
random.seed(7)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; c = sc.cycles
c.device = 'CPU'; c.samples = SPP; c.use_adaptive_sampling = True; c.adaptive_threshold = .02
c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'
c.max_bounces = 20; c.transmission_bounces = 18; c.glossy_bounces = 8; c.diffuse_bounces = 3
c.caustics_reflective = False; c.caustics_refractive = False; c.sample_clamp_indirect = 6
sc.render.resolution_x = W; sc.render.resolution_y = H
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'

# ---------- materials ----------
def mat(name):
    m = bpy.data.materials.new(name); m.use_nodes = True
    return m, m.node_tree, m.node_tree.nodes['Principled BSDF']
def noise(t, scale, detail=6, rough=.6, vec_scale=(1, 1, 1)):
    tc = t.nodes.new('ShaderNodeTexCoord'); mp = t.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = vec_scale; t.links.new(tc.outputs['Object'], mp.inputs[0])
    n = t.nodes.new('ShaderNodeTexNoise'); t.links.new(mp.outputs[0], n.inputs['Vector'])
    n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rough
    return n.outputs[0]
def ramp(t, f, stops):
    r = t.nodes.new('ShaderNodeValToRGB'); t.links.new(f, r.inputs[0]); e = r.color_ramp.elements
    while len(e) < len(stops): e.new(.5)
    for i, (p, col) in enumerate(stops): e[i].position = p; e[i].color = (*col, 1)
    return r.outputs[0]
def rng(t, f, lo, hi, a=.3, b=.7):
    r = t.nodes.new('ShaderNodeMapRange'); t.links.new(f, r.inputs[0])
    r.inputs[1].default_value = a; r.inputs[2].default_value = b; r.inputs[3].default_value = lo; r.inputs[4].default_value = hi
    return r.outputs[0]
def bump(t, b, h, strength, dist):
    n = t.nodes.new('ShaderNodeBump'); n.inputs['Strength'].default_value = strength; n.inputs['Distance'].default_value = dist
    t.links.new(h, n.inputs['Height']); t.links.new(n.outputs[0], b.inputs['Normal'])
def surface(name, dark, light, scale, rough, metal=0., bumps=.1, dist=.002):
    m, t, b = mat(name); n = noise(t, scale)
    t.links.new(ramp(t, n, [(.3, dark), (.7, light)]), b.inputs['Base Color'])
    b.inputs['Metallic'].default_value = metal
    t.links.new(rng(t, noise(t, scale*2.7), rough*.75, rough*1.35), b.inputs['Roughness'])
    bump(t, b, noise(t, scale*9, 3), bumps, dist)
    return m

brass = surface('brass', (.45, .27, .08), (.74, .50, .18), 9, .27, 1., .12, .001)
brass_b = surface('brass bright', (.62, .42, .15), (.83, .60, .24), 14, .17, 1., .06, .001)
iron = surface('painted iron', (.011, .016, .015), (.022, .030, .028), 5, .36, .25, .35, .004)
stone = surface('stone', (.20, .175, .145), (.39, .345, .29), 2.6, .62, 0, .5, .01)
wall = surface('green limewash', (.012, .070, .056), (.019, .100, .080), 1.3, .88, 0, .45, .012)
trim = surface('green paint', (.008, .048, .040), (.012, .066, .054), 4, .42, 0, .12, .004)

def glass_mat(name, tint, rough):
    m, t, b = mat(name); t.nodes.remove(b)
    out = t.nodes['Material Output']
    g = t.nodes.new('ShaderNodeBsdfGlass'); g.inputs['Color'].default_value = (*tint, 1); g.inputs['IOR'].default_value = 1.52
    t.links.new(rng(t, noise(t, 7), rough*.4, rough*2.2, .35, .75), g.inputs['Roughness'])
    n = t.nodes.new('ShaderNodeBump'); n.inputs['Strength'].default_value = .035; n.inputs['Distance'].default_value = .01
    t.links.new(noise(t, 16, 2), n.inputs['Height']); t.links.new(n.outputs[0], g.inputs['Normal'])
    # shadow rays pass through, so glass throws a light shadow and lets the lamp out
    lp = t.nodes.new('ShaderNodeLightPath'); tr = t.nodes.new('ShaderNodeBsdfTransparent'); tr.inputs[0].default_value = (.82, .93, .88, 1)
    mx = t.nodes.new('ShaderNodeMixShader'); t.links.new(lp.outputs['Is Shadow Ray'], mx.inputs[0])
    t.links.new(g.outputs[0], mx.inputs[1]); t.links.new(tr.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], out.inputs[0])
    return m
glass = glass_mat('crown glass', (.925, .985, .955), .008)

# ---------- mesh helpers ----------
def obj(name, bm, m, parent=None, angle=30, bevel=0.):
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); me.materials.append(m)
    for p in me.polygons: p.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(angle))
    if bevel:
        md = o.modifiers.new('b', 'BEVEL'); md.width = bevel; md.segments = 2; md.limit_method = 'ANGLE'
    if parent: o.parent = parent
    return o
def revolve(profile, seg, phase=0., closed=True):
    """profile: (r, z) points; closed=True makes a solid ring from a closed cross-section."""
    bm = bmesh.new()
    rings = [[bm.verts.new((r*math.cos(2*math.pi*j/seg+phase), r*math.sin(2*math.pi*j/seg+phase), z)) for r, z in profile] for j in range(seg)]
    n = len(profile)
    for j in range(seg):
        a, b = rings[j], rings[(j+1) % seg]
        for i in range(n if closed else n-1):
            vs = [a[i], a[(i+1) % n], b[(i+1) % n], b[i]]
            try: bm.faces.new(vs)
            except ValueError: pass
    return bm
def lathe(name, profile, m, seg=96, parent=None, phase=0., bevel=0., angle=30):
    return obj(name, revolve(profile, seg, phase), m, parent, angle, bevel)
def box(name, size, loc, m, parent=None, bevel=.004, rot=(0, 0, 0)):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    o = obj(name, bm, m, parent, 30, bevel); o.location = loc; o.rotation_euler = rot; return o
def rod(name, a, b, r, m, parent=None, seg=20):
    a, b = Vector(a), Vector(b); d = b-a
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=d.length)
    o = obj(name, bm, m, parent, 35, min(r*.25, .002)); o.location = (a+b)/2
    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('Z', 'Y'); return o
def ball(name, r, loc, m, parent=None):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=r)
    o = obj(name, bm, m, parent, 60); o.location = loc; return o
def empty(name, loc=(0, 0, 0), parent=None):
    o = bpy.data.objects.new(name, None); sc.collection.objects.link(o); o.location = loc
    if parent: o.parent = parent
    return o

# ---------- the lens ----------
NP = 6                        # flash panels
AP = .46                      # distance from the axis to a panel
HW = AP*math.tan(math.pi/NP)  # half width of a panel
HH = .345                     # half height of the belt
Z0 = 1.34                     # middle of the belt above the floor
lens = empty('lens', (0, 0, Z0)); lens.rotation_euler.z = math.radians(TURN)

def clip(bm, co, no):
    """keep the side behind the plane and close the cut."""
    g = bmesh.ops.bisect_plane(bm, geom=list(bm.verts)+list(bm.edges)+list(bm.faces), plane_co=co, plane_no=no, clear_outer=True)
    edges = [e for e in bm.edges if e.is_boundary]
    if edges: bmesh.ops.holes_fill(bm, edges=edges)

def bullseye(parent):
    """One panel in its own frame: +X points out of the lantern, origin at the panel centre."""
    R0 = .082
    def place(bm, name):
        # revolve() works about Z; turn that into the panel axis X
        bmesh.ops.rotate(bm, verts=bm.verts, matrix=Matrix.Rotation(math.pi/2, 3, 'Y'))
        hw, hh = HW-.022, HH-.012
        for co, no in (((0, hw, 0), (0, 1, 0)), ((0, -hw, 0), (0, -1, 0)), ((0, 0, hh), (0, 0, 1)), ((0, 0, -hh), (0, 0, -1))):
            clip(bm, co, no)
        if not bm.verts: bm.free(); return
        obj(name, bm, glass, parent, 24)
    prof = [(1e-4, 0.), (R0, 0.), (R0, .014)]
    for i in range(1, 10):
        r = R0*(1-i/9); prof.append((max(r, 1e-4), .014+.040*(1-(r/R0)**2)))
    place(revolve(prof, 128, closed=False), 'eye')
    r = R0+.004; k = 0
    while r < math.hypot(HW, HH):
        w = .036-min(k, 8)*.0012; r1 = r+w; hi = .040-min(k, 8)*.0008
        cross = [(r, 0.), (r, hi-.004), (r+.0035, hi)]
        for i in range(1, 6):
            u = i/6; cross.append((r+.0035+(w-.0065)*u, hi-(hi-.010)*u**1.15))
        cross += [(r1-.003, .008), (r1-.003, 0.)]
        place(revolve(cross, 128), f'ring{k}'); r = r1; k += 1

def panel(i):
    a = 2*math.pi*i/NP
    holder = empty(f'panel{i}', parent=lens); holder.rotation_euler.z = a
    # hinge on one edge of the panel so it can swing open
    hinge = empty(f'hinge{i}', (AP, -HW, 0), holder)
    if i == 0: hinge.rotation_euler.z = -math.radians(OPEN)
    body = empty(f'body{i}', (0, HW, 0), hinge)
    bullseye(body)
    for y in (-HW+.013, HW-.013):
        box('stile', (.036, .019, 2*HH+.02), (.012, y, 0), brass, body)
        for k in range(7):
            z = -HH+.05+k*(2*HH-.1)/6
            ball('screw', .0055, (.031, y, z), brass_b, body)
    for z in (-HH+.003, HH-.003):
        box('rail', (.036, 2*HW-.02, .020), (.012, 0, z), brass, body)
for i in range(NP): panel(i)

def corner(i, r, z):
    a = 2*math.pi*(i+.5)/NP
    return (r*math.cos(a), r*math.sin(a), z)
RC = AP/math.cos(math.pi/NP)
# standards between the panels
for i in range(NP):
    rod('post', corner(i, RC+.012, -HH-.05), corner(i, RC+.012, HH+.05), .013, brass, lens)
# hexagonal frames that carry the panels
for z in (HH+.04, -HH-.04):
    lathe('girdle', [(RC-.055, z-.022), (RC+.030, z-.022), (RC+.036, z-.012), (RC+.036, z+.012), (RC+.030, z+.022), (RC-.055, z+.022)], brass, NP, lens, math.pi/NP, .005)
    for i in range(NP):
        for k in (.2, .5, .8):
            p = Vector(corner(i, RC+.036, z)).lerp(Vector(corner(i-1, RC+.036, z)), k)
            ball('bolt', .007, p*1.0, brass_b, lens)

# reflecting prisms above and below the belt
def prism(r, z, size, tilt):
    """triangular glass ring; tilt leans it toward the lamp"""
    ca, sa = math.cos(tilt), math.sin(tilt)
    pts = [(-.55, -.55), (-.55, .55), (-.40, .62), (.50, .10), (.55, 0), (.50, -.10), (-.40, -.62)]
    return [(r+size*(x*ca-y*sa), z+size*(x*sa+y*ca)) for x, y in pts]
def curve(pts, t):
    n = len(pts)-1; i = min(int(t*n), n-1); u = t*n-i
    return Vector(pts[i]).lerp(Vector(pts[i+1]), u)
crown = [(.505, .452), (.468, .545), (.415, .630), (.343, .700), (.252, .752)]
skirt = [(.505, -.452), (.470, -.540), (.418, -.618), (.350, -.682)]
for cur, n, sign in ((crown, 9, 1), (skirt, 6, -1)):
    for k in range(n):
        t = (k+.35)/n; p = curve(cur, t)
        lathe('prism', prism(p.x, p.y, .050, sign*math.atan2(p.y*sign-.34, .55)*1.05), glass, 144, lens, angle=26)
# ribs that hold the prisms
for i in range(NP):
    for cur, lift in ((crown, .775), (skirt, -.71)):
        pts = [(cur[0][0]+.03, math.copysign(.405, lift))]+[(x+.033, z) for x, z in cur[1:]]+[(cur[-1][0]+.015, lift)]
        for a, b in zip(pts, pts[1:]):
            rod('rib', corner(i, a[0], a[1]), corner(i, b[0], b[1]), .011, brass, lens)
            ball('knuckle', .015, corner(i, b[0], b[1]), brass, lens)
# crown ring, cap and ventilator
lathe('crownring', [(.205, .768), (.285, .768), (.292, .780), (.285, .800), (.205, .800)], brass, 96, lens, bevel=.004)
lathe('cap', [(.0001, .930), (.07, .920), (.13, .895), (.19, .850), (.225, .800), (.240, .800), (.205, .862), (.14, .912), (.07, .940), (.0001, .950)], brass, 96, lens)
lathe('neck', [(.0001, .94), (.045, .94), (.040, .985), (.07, .995), (.07, 1.012), (.0001, 1.012)], brass, 64, lens, bevel=.003)
ball('finial', .052, (0, 0, 1.058), brass_b, lens)
rod('spike', (0, 0, 1.10), (0, 0, 1.17), .008, brass_b, lens)
# bottom ring
lathe('foot', [(.30, -.735), (.405, -.735), (.415, -.722), (.405, -.700), (.30, -.700)], brass, 96, lens, bevel=.004)
for i in range(NP):
    rod('leg', corner(i, .37, -.73), corner(i, .37, -.83), .018, brass, lens)

# ---------- lamp inside ----------
lathe('burnerstem', [(.0001, -.70), (.05, -.70), (.035, -.60), (.022, -.30), (.022, -.16), (.0001, -.16)], brass, 48)
for o in [sc.collection.objects['burnerstem']]: o.location.z = Z0
for k, (r0, h) in enumerate(((.095, .03), (.07, .045), (.045, .055))):
    o = lathe('wickring', [(r0-.012, -.17), (r0, -.17), (r0, -.17+h), (r0-.012, -.17+h)], brass_b, 64, bevel=.002); o.location.z = Z0
o = lathe('font', [(.0001, -.20), (.10, -.19), (.115, -.17), (.0001, -.17)], brass, 64, bevel=.003); o.location.z = Z0
def emit(name, col, strength):
    m, t, b = mat(name)
    b.inputs['Base Color'].default_value = (0, 0, 0, 1)
    b.inputs['Emission Color'].default_value = (*col, 1); b.inputs['Emission Strength'].default_value = strength
    return m
o = lathe('flame', [(.0001, -.13), (.030, -.10), (.036, -.045), (.024, .030), (.010, .090), (.0001, .115)], emit('flame', (1, .46, .10), 14), 48); o.location.z = Z0
o = lathe('chimney', [(.052, -.14), (.060, -.06), (.040, .10), (.040, .22), (.043, .22), (.043, .10), (.063, -.06), (.055, -.14)], glass, 64); o.location.z = Z0

# ---------- table, clockwork and pedestal ----------
lathe('table', [(.0001, .43), (.47, .43), (.49, .445), (.49, .475), (.47, .49), (.0001, .49)], iron, 128, bevel=.006)
lathe('tabletrim', [(.488, .452), (.497, .456), (.497, .466), (.488, .470)], brass, 128, bevel=.002)
for k in range(24):
    a = 2*math.pi*k/24; ball('tbolt', .009, (.455*math.cos(a), .455*math.sin(a), .492), brass_b)
def gear(name, r, teeth, z, th, loc=(0, 0), m=brass):
    bm = bmesh.new(); pts = []
    for k in range(teeth):
        for u, rr in ((0, r-.014), (.2, r), (.45, r), (.65, r-.014)):
            a = 2*math.pi*(k+u)/teeth; pts.append((rr*math.cos(a), rr*math.sin(a)))
    lo = [bm.verts.new((x, y, z)) for x, y in pts]; hi = [bm.verts.new((x, y, z+th)) for x, y in pts]
    n = len(pts)
    for i in range(n): bm.faces.new((lo[i], lo[(i+1) % n], hi[(i+1) % n], hi[i]))
    bm.faces.new(hi); bm.faces.new(lo)
    o = obj(name, bm, m, None, 30, .002); o.location = (loc[0], loc[1], 0); return o
gear('greatwheel', .40, 110, .385, .028)
gear('pinion', .075, 18, .385, .028, (.33*math.cos(-1.05)+.09*math.cos(-1.05), .42*math.sin(-1.05)))
for z in (.30, .34): gear('small', .11 if z < .32 else .06, 36 if z < .32 else 20, z, .022, (.25, -.33), brass)
rod('arbor', (.25, -.33, .10), (.25, -.33, .43), .014, brass_b)
lathe('column', [(.0001, .10), (.27, .10), (.27, .14), (.22, .17), (.15, .22), (.125, .30), (.14, .37), (.20, .41), (.30, .43), (.0001, .43)], iron, 96, bevel=.004)
for k in range(8):
    a = 2*math.pi*(k+.5)/8
    rod('strut', (.245*math.cos(a), .245*math.sin(a), .12), (.40*math.cos(a), .40*math.sin(a), .432), .016, iron)

# ---------- the room ----------
# stone plinth and flagged floor
lathe('plinth', [(.0001, 0), (.66, 0), (.66, .075), (.645, .10), (.0001, .10)], stone, 6, phase=math.pi/6, bevel=.012)
for ix in range(-7, 8):
    for iy in range(-7, 5):
        box('flag', (.596, .596, .08), (ix*.6+(iy % 2)*.3, iy*.6, -.04-random.random()*.003), stone, bevel=.006)
box('wall', (14, .2, 8), (0, 2.45, 3), wall, bevel=0)
box('skirting', (14, .06, .22), (0, 2.33, .11), trim, bevel=.012)
box('dado', (14, .05, .07), (0, 2.33, .98), trim, bevel=.014)
for k in range(-9, 10):
    box('board', (.018, .02, .74), (k*.34, 2.345, .60), trim, bevel=.006)

# window bars out of shot, so daylight falls in a shape across the wall
def aim(o, at):
    o.rotation_euler = (Vector(at)-o.location).to_track_quat('-Z', 'Y').to_euler()
sun_dir = Vector((-.74, -.52, .43)).normalized()
centre = Vector((-2.1, 1.2, 2.15))
gp = centre+sun_dir*4.2
frame = empty('gobo', gp); frame.rotation_euler = sun_dir.to_track_quat('Z', 'Y').to_euler()
def bar(w, h, x, y):
    o = box('gobo', (w, h, .03), (x, y, 0), iron, frame, bevel=0); o.visible_camera = False; o.visible_glossy = False; o.visible_transmission = False
for x in (-1.0, -.33, .34, 1.01): bar(.07, 2.6, x, 0)
for y in (-.95, -.1, .75): bar(2.1, .07, 0, y)
bar(3.0, 5, -2.55, 0); bar(3.0, 5, 2.56, 0); bar(2.2, 3, 0, 2.80); bar(2.2, 3, 0, -2.66)
sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 7.5; sun.color = (1, .87, .66); sun.angle = math.radians(1.1)
so = bpy.data.objects.new('sun', sun); sc.collection.objects.link(so); so.rotation_euler = sun_dir.to_track_quat('Z', 'Y').to_euler()

def area(name, loc, at, sx, sy, power, col):
    l = bpy.data.lights.new(name, 'AREA'); l.shape = 'RECTANGLE'; l.size = sx; l.size_y = sy; l.energy = power; l.color = col
    o = bpy.data.objects.new(name, l); sc.collection.objects.link(o); o.location = loc; aim(o, at); o.visible_camera = False; return o
area('windowsoft', (-2.6, -1.0, 2.1), (0, 0, 1.2), 1.1, 2.0, 42, (.80, .90, 1))
area('striprim', (2.0, .7, 1.7), (0, 0, 1.3), .22, 2.0, 30, (1, .93, .82))
area('topsoft', (.4, -.5, 3.3), (0, 0, 1.3), 1.6, 1.6, 22, (1, .95, .88))
area('fill', (1.5, -2.6, 1.0), (0, 0, 1.0), 2.2, 1.4, 9, (.92, .95, 1))
# a lit strip of wall behind, seen through the glass
area('wallwash', (-.9, 1.6, 2.9), (.2, 2.45, 1.2), 1.4, .5, 16, (1, .92, .78))
l = bpy.data.lights.new('lamp', 'POINT'); l.energy = 9; l.color = (1, .55, .20); l.shadow_soft_size = .04
o = bpy.data.objects.new('lamp', l); sc.collection.objects.link(o); o.location = (0, 0, Z0+.0)
o.location.x = .0; o.location.y = -.075
wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True
bg = wd.node_tree.nodes['Background']; bg.inputs[0].default_value = (.10, .13, .125, 1); bg.inputs[1].default_value = .8

# ---------- the beams and the lit panel ----------
NIGHT = SHOT == 'night'
def shaft(i, a, strength, length=3.4, r0=.16, r1=.50):
    m = bpy.data.materials.new(f'shaft{i}'); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
    def M(op, x, y=None):
        n = t.nodes.new('ShaderNodeMath'); n.operation = op
        for k, v in enumerate((x, y)):
            if v is None: continue
            if hasattr(v, 'links'): t.links.new(v, n.inputs[k])
            else: n.inputs[k].default_value = v
        return n.outputs[0]
    tc = t.nodes.new('ShaderNodeTexCoord'); sp = t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(tc.outputs['Object'], sp.inputs[0])
    x, y, z = sp.outputs
    u = M('DIVIDE', z, length)
    rad = M('DIVIDE', M('SQRT', M('ADD', M('MULTIPLY', x, x), M('MULTIPLY', y, y))), M('ADD', r0, M('MULTIPLY', u, r1-r0)))
    edge = M('POWER', M('MAXIMUM', M('SUBTRACT', 1, M('MULTIPLY', rad, rad)), 0), 2)
    fade = M('POWER', M('MAXIMUM', M('SUBTRACT', 1, u), 0), 1.6)
    em = t.nodes.new('ShaderNodeEmission'); em.inputs[0].default_value = (1, .70, .34, 1)
    t.links.new(M('MULTIPLY', M('MULTIPLY', edge, fade), strength), em.inputs[1])
    out = t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(em.outputs[0], out.inputs['Volume'])
    o = lathe(f'shaft{i}', [(.0001, 0), (r0, 0), (r1, length), (.0001, length)], m, 32, lens)
    o.rotation_mode = 'QUATERNION'; d = Vector((math.cos(a), math.sin(a), -.2)).normalized()
    o.rotation_quaternion = d.to_track_quat('Z', 'Y'); o.location = (.50*d.x, .50*d.y, 0)
    o.visible_diffuse = False; o.visible_glossy = False; o.visible_shadow = False; o.visible_volume_scatter = False
for i in range(NP):
    a = 2*math.pi*i/NP
    # one soft beam per panel, turning with the lens, across floor and wall
    l = bpy.data.lights.new('beam', 'SPOT'); l.energy = 420 if NIGHT else 300; l.color = (1, .74, .40)
    l.spot_size = math.radians(21); l.spot_blend = .75; l.shadow_soft_size = .10
    o = bpy.data.objects.new('beam', l); sc.collection.objects.link(o); o.parent = lens
    r = RC+.12; o.location = (r*math.cos(a), r*math.sin(a), 0)
    o.rotation_euler = Vector((math.cos(a), math.sin(a), -.17)).to_track_quat('-Z', 'Y').to_euler()
    o.visible_camera = False; o.visible_glossy = False; o.visible_transmission = False
    low = bpy.data.lights.new('beamlow', 'SPOT'); low.energy = l.energy*1.6; low.color = l.color
    low.spot_size = math.radians(24); low.spot_blend = .9; low.shadow_soft_size = .12
    p = bpy.data.objects.new('beamlow', low); sc.collection.objects.link(p); p.parent = lens; p.location = o.location
    p.rotation_euler = Vector((math.cos(a), math.sin(a), -.46)).to_track_quat('-Z', 'Y').to_euler()
    p.visible_camera = False; p.visible_glossy = False; p.visible_transmission = False
    # the beam in the air: glowing dust, soft at its edge and fading with distance
    toward = max(0., math.cos(a+math.radians(TURN)+math.pi/2))
    shaft(i, a, (.75 if NIGHT else .36)*(1-.92*toward**2))
    # the panel that faces the visitor fills with light, seen only through the glass
    facing = max(0., math.cos(a+math.radians(TURN)+math.pi/2))**14
    if facing > .02:
        gm = emit(f'glow{i}', (1, .62, .24), 1.0); t = gm.node_tree
        tc = t.nodes.new('ShaderNodeTexCoord'); ln = t.nodes.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'
        t.links.new(tc.outputs['Object'], ln.inputs[0])
        t.links.new(rng(t, ln.outputs['Value'], 1.5*facing, 0., .0, .20), t.nodes['Principled BSDF'].inputs['Emission Strength'])
        d = lathe('glow', [(.0001, 0), (.20, 0), (.20, .002), (.0001, .002)], gm, 48, lens)
        d.rotation_euler = (0, math.pi/2, a); d.location = (-.07*math.cos(a), -.07*math.sin(a), 0)
        d.visible_camera = False; d.visible_diffuse = False; d.visible_shadow = False
if NIGHT:
    sun.energy = .3; sun.color = (.45, .6, 1); bg.inputs[1].default_value = .12
    for o in sc.collection.objects:
        if o.type == 'LIGHT' and o.data.type == 'AREA': o.data.energy *= .22

# ---------- cameras ----------
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
cam.sensor_width = 36
def look(pos, at, lens_mm, fstop=None, focus=None, shift=(0, 0)):
    co.location = Vector(pos); aim(co, at); cam.lens = lens_mm
    cam.shift_x, cam.shift_y = shift
    if fstop:
        cam.dof.use_dof = True; cam.dof.aperture_fstop = fstop
        cam.dof.focus_distance = (Vector(focus if focus else at)-co.location).length
if SHOT == 'hero':        # level camera, lens to the right, room for the words on the left
    look((0, -8.55, 1.78), (0, 0, 1.30), 68, 1.4, (.0, -.48, 1.35), (-.20, .022))
elif SHOT == 'herophone':
    look((0, -8.6, 1.9), (0, 0, 1.36), 100, 1.8, (.0, -.48, 1.35), (0, .0))
elif SHOT == 'night':       # the lamp with the room lights off
    look((-2.3, -6.6, 2.35), (0, .2, 1.05), 60, 2.2, (0, -.48, 1.35))
elif SHOT == 'macro':
    a = math.radians(TURN-90+0)
    look((-.55, -1.70, 1.50), (-.07, -.50, 1.38), 105, 3.5, (-.05, -.515, 1.37))
elif SHOT == 'open':
    look((1.30, -3.15, 1.85), (-.06, -.3, 1.30), 70, 2.4, (.0, -.2, 1.3))
elif SHOT == 'above':
    look((.0, -1.55, 3.55), (0, 0, 1.55), 70, 3.0, (0, -.2, 2.0))

os.makedirs(OUT, exist_ok=True)
sc.render.filepath = os.path.abspath(os.path.join(OUT, arg('name', SHOT)+'.png'))
sc.render.image_settings.file_format = 'PNG'
bpy.ops.render.render(write_still=True)
