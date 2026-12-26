# Bake for film-camera-dial. /tmp/bpy/bin/python camera.py <outdir> [--preview]
import bpy, bmesh, math, sys, random
from mathutils import Vector
OUT = sys.argv[1]; PRE = '--preview' in sys.argv
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

def mat(name, base, metal=0.0, rough=0.5, aniso=0.0, tangent=None, coat=0.0, spec=0.5):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*base, 1)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Specular IOR Level'].default_value = spec
    if aniso:
        b.inputs['Anisotropic'].default_value = aniso
        if tangent == 'radial':
            t = nt.nodes.new('ShaderNodeTangent'); t.direction_type = 'RADIAL'; t.axis = 'Z'
            nt.links.new(t.outputs['Tangent'], b.inputs['Tangent'])
        else:
            t = nt.nodes.new('ShaderNodeCombineXYZ'); t.inputs[0].default_value = 1
            nt.links.new(t.outputs[0], b.inputs['Tangent'])
    return m

def noise_bump(m, scale, strength, dist=0.01, stretch=(1,1,1), rough_var=0.0):
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    co = nt.nodes.new('ShaderNodeNewGeometry')
    mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = scale; nz.inputs['Detail'].default_value = 3
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = strength; bp.inputs['Distance'].default_value = dist
    nt.links.new(co.outputs['Position'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], nz.inputs['Vector'])
    nt.links.new(nz.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    if rough_var:
        r = b.inputs['Roughness'].default_value
        mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = .3; mr.inputs['From Max'].default_value = .7
        mr.inputs['To Min'].default_value = r - rough_var; mr.inputs['To Max'].default_value = r + rough_var
        nt.links.new(nz.outputs['Fac'], mr.inputs['Value']); nt.links.new(mr.outputs['Result'], b.inputs['Roughness'])
    return m

def leather(m):
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    co = nt.nodes.new('ShaderNodeNewGeometry')
    wp = nt.nodes.new('ShaderNodeTexNoise'); wp.inputs['Scale'].default_value = 7
    ad = nt.nodes.new('ShaderNodeVectorMath'); ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = (.12,.12,.12)
    nt.links.new(co.outputs['Position'], wp.inputs['Vector']); nt.links.new(wp.outputs['Color'], ad.inputs[0]); nt.links.new(co.outputs['Position'], ad.inputs[2])
    v = nt.nodes.new('ShaderNodeTexVoronoi'); v.feature = 'DISTANCE_TO_EDGE'; v.inputs['Scale'].default_value = 8.5
    nt.links.new(ad.outputs[0], v.inputs['Vector'])
    mr = nt.nodes.new('ShaderNodeMapRange'); mr.interpolation_type = 'SMOOTHSTEP'; mr.inputs['From Max'].default_value = .22
    nt.links.new(v.outputs['Distance'], mr.inputs['Value'])
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 1; bp.inputs['Distance'].default_value = .045
    nt.links.new(mr.outputs['Result'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m

chrome = noise_bump(mat('satin', (.62,.60,.57), 1, .30, .55, 'x'), 1.0, .10, .01, (3, 90, 90), .06)
spun = noise_bump(mat('spun', (.70,.68,.64), 1, .24, .9, 'radial'), 1, .0, .001)
bright = mat('bright', (.80,.78,.74), 1, .09)
knurlm = noise_bump(mat('knurl', (.66,.64,.60), 1, .22), 60, .08, .005)
black = noise_bump(mat('black', (.012,.012,.013), 0, .32), 40, .25, .01)
skin = leather(mat('leather', (.022,.019,.017), 0, .36, spec=.8))
paper = noise_bump(mat('sweep', (.36,.20,.085), 0, .85, spec=.25), 14, .5, .05)
red = mat('red', (.35,.018,.008), 0, .25, coat=.5)
glass = mat('window', (.008,.008,.01), 0, .04)

def link(o):
    sc.collection.objects.link(o); return o

def bevel(o, w, seg=4):
    md = o.modifiers.new('bv', 'BEVEL'); md.width = w; md.segments = seg; md.limit_method = 'ANGLE'; md.harden_normals = True
    for p in o.data.polygons: p.use_smooth = True
    return o

def slab(name, hx, hy, z0, z1, corner, m, bv, at=(0,0)):
    bm = bmesh.new(); pts = []
    for cx, cy, a0 in ((hx-corner, hy-corner, 0), (-hx+corner, hy-corner, 90), (-hx+corner, -hy+corner, 180), (hx-corner, -hy+corner, 270)):
        for i in range(17):
            a = math.radians(a0 + 90*i/16); pts.append((at[0]+cx+corner*math.cos(a), at[1]+cy+corner*math.sin(a)))
    f = bm.faces.new([bm.verts.new((x, y, z0)) for x, y in pts])
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    for v in [g for g in r['geom'] if isinstance(g, bmesh.types.BMVert)]: v.co.z = z1
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(m)
    return bevel(link(bpy.data.objects.new(name, me)), bv)

def lathe(name, profile, m, at=(0,0), seg=192, sharp=35):
    """profile: list of (radius, z) from the axis outwards and down."""
    bm = bmesh.new()
    vs = [bm.verts.new((max(r,1e-4), 0, z)) for r, z in profile]
    es = [bm.edges.new((vs[i], vs[i+1])) for i in range(len(vs)-1)]
    bmesh.ops.spin(bm, geom=vs+es, cent=(0,0,0), axis=(0,0,1), angle=math.tau, steps=seg, use_merge=True)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-4)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(m)
    for p in me.polygons: p.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(sharp))
    o = link(bpy.data.objects.new(name, me)); o.location = (at[0], at[1], 0); return o

def knurl(name, R, depth, z0, z1, teeth, m, at=(0,0)):
    bm = bmesh.new(); n = teeth*6
    def rad(i, k): return R - depth*[1, .55, 0, 0, .55, 1][i % 6] - k
    rings = []
    for z, k in ((z0, .035), (z0+.04, 0), (z1-.04, 0), (z1, .035)):
        rings.append([bm.verts.new((rad(i,k)*math.cos(math.tau*i/n), rad(i,k)*math.sin(math.tau*i/n), z)) for i in range(n)])
    for a, b in zip(rings, rings[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i+1)%n], b[(i+1)%n], b[i]))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(m)
    o = link(bpy.data.objects.new(name, me)); o.location = (at[0], at[1], 0); return o

# ---- the camera: leather body, satin top plate, then what stands on it. Centimetres, top of plate at z = 0 ----
slab('sweep', 40, 40, -3.7, -3.02, 1, paper, .05)
slab('body', 9.0, 2.02, -3.0, -.62, 1.5, skin, .12)
slab('ledge', 9.0, .9, -3.0, -.86, .8, skin, .34, (0, -2.35))
slab('sill', 9.02, .09, -1.62, -1.42, .09, bright, .06, (0, -3.19))
slab('belt', 9.04, 2.07, -.66, -.52, 1.54, bright, .04)
slab('plate', 9.0, 2.12, -.54, 0, 1.6, chrome, .14)

# the dial: a collar, a knurled skirt and a spun face
R = 1.62
lathe('collar', [(R+.02,.17), (R+.12,.165), (R+.17,.12), (R+.17,.0)], bright)
ring = knurl('knurl', R, .055, .17, .74, 96, knurlm)
lathe('face', [(0,.80), (1.40,.80), (1.45,.79), (R-.11,.775), (R-.05,.74), (R-.09,.70)], spun)
lathe('lip', [(R-.14,.782), (R-.10,.80), (R-.055,.775), (R-.04,.73)], bright)
lathe('hubring', [(.50,.80), (.53,.86), (.58,.87), (.62,.84), (.64,.80)], bright)
lathe('hub', [(0,.93), (.20,.922), (.38,.895), (.48,.865), (.50,.80)], spun)
lathe('under', [(R-.09,.70), (R-.09,.17)], black)

# release button, on a threaded collar, to the right
S = (3.3, -.15)
lathe('sb0', [(.80,.16), (.86,.14), (.88,0)], bright, S)
knurl('sbk', .80, .03, .14, .34, 80, knurlm, S)
lathe('sb1', [(.0,.34), (.66,.34), (.74,.36), (.80,.34)], spun, S)
lathe('sb2', [(.0,.66), (.20,.67), (.40,.70), (.46,.68), (.49,.62), (.49,.34)], bright, S)
lathe('sb3', [(.0,.671), (.13,.672), (.16,.66)], black, S)

# rewind knob to the left
L = (-3.55, .05)
lathe('rw0', [(1.02,.10), (1.10,.08), (1.12,0)], bright, L)
knurl('rwk', 1.0, .05, .08, .50, 64, knurlm, L)
lathe('rw1', [(0,.52), (.82,.52), (.90,.55), (.97,.50)], spun, L)
slab('crank', .78, .11, .55, .66, .10, bright, .03, (L[0]+.02, L[1]))
lathe('pin', [(0,.80), (.15,.79), (.19,.74), (.19,.52)], knurlm, (L[0]-.55, L[1]))
lathe('boss', [(0,.72), (.22,.71), (.26,.65), (.26,.52)], spun, (L[0]+.05, L[1]))

def screw(x, y, a):
    lathe('screw', [(0,.035), (.09,.03), (.12,.01), (.13,-.01)], bright, (x,y), 48)
    o = slab('slot', .10, .016, .025, .042, .012, black, .004)
    o.location = (x, y, 0); o.rotation_euler.z = a
screw(2.05, 1.45, .6); screw(-2.15, 1.45, -.3); screw(-2.15, -1.5, 1.1); screw(2.05, -1.5, .15)

# frame counter window
lathe('cw0', [(.34,.02), (.40,.075), (.47,.06), (.50,0)], bright, (2.55, 1.15), 96)
lathe('cw1', [(0,.045), (.34,.02)], glass, (2.55, 1.15), 96)

def area(pos, size, energy, col=(1,1,1), target=(0,0,0), sy=None):
    l = bpy.data.lights.new('a','AREA'); l.energy = energy; l.color = col; l.size = size
    if sy: l.shape = 'RECTANGLE'; l.size_y = sy
    o = link(bpy.data.objects.new('a', l)); o.location = pos
    o.rotation_euler = (Vector(target) - Vector(pos)).to_track_quat('-Z','Y').to_euler(); return o
# light: a big softbox high on the left, a long strip behind for the metal, a warm lamp low on the right
area((-8, 6, 8), 4.5, 1150, (1,.96,.90))
area((2, 8, 5), 14, 520, (.90,.94,1), sy=1.6)
area((9, -3, 2.6), 2.2, 170, (1,.62,.32))
area((-1, -9, 5), 14, 260, (1,.95,.9), sy=1.2)
area((-10, -4, 3), 3, 160, (.85,.9,1))
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (.12,.10,.085,1); bg.inputs['Strength'].default_value = 1

# the camera of the picture: tilted 24 degrees, long lens. The page uses the same numbers
TILT, DIST, HALF, AIM = math.radians(24), 40.0, 5.0, Vector((0,0,.6))
cam = bpy.data.cameras.new('c'); cam.lens_unit = 'FOV'; cam.angle = 2*math.atan(HALF/DIST)
co = link(bpy.data.objects.new('c', cam)); co.location = AIM + Vector((0, -math.sin(TILT)*DIST, math.cos(TILT)*DIST)); co.rotation_euler = (TILT, 0, 0); sc.camera = co
sc.render.engine = 'CYCLES'; sc.cycles.samples = 24 if PRE else 96; sc.cycles.use_denoising = True
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
sc.render.resolution_x = sc.render.resolution_y = 700 if PRE else 1600
sc.render.image_settings.file_format = 'PNG'
sc.render.filepath = OUT + '/plate.png'; bpy.ops.render.render(write_still=True)
if not PRE:
    # the knurling at three in-between turns, only where the dial is
    from bpy_extras.object_utils import world_to_camera_view as w2c
    pts = [w2c(sc, co, Vector(((R+.03)*math.cos(a/40*math.tau), (R+.03)*math.sin(a/40*math.tau), z))) for a in range(40) for z in (.16, .76)]
    N = 1600
    x0, x1 = int(min(p.x for p in pts)*N)-4, int(max(p.x for p in pts)*N)+5
    y0, y1 = int(min(p.y for p in pts)*N)-4, int(max(p.y for p in pts)*N)+5
    sc.render.use_border = True; sc.render.use_crop_to_border = True
    sc.render.border_min_x, sc.render.border_max_x, sc.render.border_min_y, sc.render.border_max_y = x0/N, x1/N, y0/N, y1/N
    for k in range(4):
        ring.rotation_euler.z = k/4*math.tau/96
        sc.render.filepath = f'{OUT}/knurl{k}.png'; bpy.ops.render.render(write_still=True)
    print('CROP', x0, y0, x1, y1)
