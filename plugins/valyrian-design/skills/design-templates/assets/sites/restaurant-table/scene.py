"""Lowember: every picture on the site, built and lit in Blender.

  python scene.py --shot laid --w 800 --h 600 --spp 48 --out /tmp/renders

Shots: hero hero_tall laid filled eaten crumbs macro fire room
Needs bpy 5.3 and numpy. One scene unit is one metre.
"""
import argparse
import math
import os
import random
import sys

import bpy  # must come before bmesh and mathutils
import bmesh
import numpy as np
from mathutils import Matrix, Vector, noise

ap = argparse.ArgumentParser()
ap.add_argument("--shot", required=True)
ap.add_argument("--w", type=int, default=800)
ap.add_argument("--h", type=int, default=600)
ap.add_argument("--spp", type=int, default=48)
ap.add_argument("--out", default="renders")
A = ap.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:])

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
COL = sc.collection
rnd = random.Random(7)


# ---------------------------------------------------------------- helpers
def smooth(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def fbm(x, y, z, s, octaves=3):
    v, a, f = 0.0, 1.0, s
    for _ in range(octaves):
        v += a * noise.noise(Vector((x * f, y * f, z * f)))
        a *= 0.5
        f *= 2.1
    return v


def mesh_object(name, verts, faces, mat, colours=None, smooth_angle=40):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.update()
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    if colours is not None:
        att = me.color_attributes.new("c", "FLOAT_COLOR", "POINT")
        att.data.foreach_set("color", np.array([(*c, 1.0) for c in colours], dtype=np.float32).ravel())
    for p in me.polygons:
        p.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(smooth_angle))
    me.materials.append(mat)
    o = bpy.data.objects.new(name, me)
    COL.objects.link(o)
    return o


def rings_mesh(name, rings, mat, colours=None, cap_start=True, cap_end=True, angle=40):
    n = len(rings[0])
    verts = [p for r in rings for p in r]
    faces = []
    for i in range(len(rings) - 1):
        for j in range(n):
            a, b = i * n + j, i * n + (j + 1) % n
            faces.append((a, b, b + n, a + n))
    if cap_start:
        faces.append(tuple(range(n))[::-1])
    if cap_end:
        faces.append(tuple(range((len(rings) - 1) * n, len(rings) * n)))
    return mesh_object(name, verts, faces, mat, colours, angle)


def lathe(name, profile, mat, seg=72, wobble=0.0, seed=0, colour=None, cap_start=True, cap_end=True, angle=40):
    """profile: list of (radius, height)."""
    rings, cols = [], []
    for i, (r, z) in enumerate(profile):
        ring = []
        for j in range(seg):
            q = 2 * math.pi * j / seg
            k = 1 + wobble * noise.noise(Vector((math.cos(q) * 1.7 + seed, math.sin(q) * 1.7, z * 9)))
            ring.append((r * k * math.cos(q), r * k * math.sin(q), z * (1 + wobble * 2.5 * noise.noise(Vector((q * 2, seed, 0))))))
            if colour:
                cols.append(colour(i, r, z, q))
        rings.append(ring)
    return rings_mesh(name, rings, mat, cols or None, cap_start, cap_end, angle)


def place(o, loc=(0, 0, 0), rz=0.0, rx=0.0, ry=0.0, scale=1.0):
    o.location = loc
    o.rotation_euler = (rx, ry, rz)
    o.scale = (scale, scale, scale) if isinstance(scale, (int, float)) else scale
    return o


def bevel(o, width, seg=3):
    m = o.modifiers.new("bevel", "BEVEL")
    m.width, m.segments, m.limit_method, m.angle_limit = width, seg, "ANGLE", math.radians(35)
    return o


# ---------------------------------------------------------------- materials
class Mat:
    def __init__(self, name, **inputs):
        self.m = bpy.data.materials.new(name)
        self.m.use_nodes = True
        self.t = self.m.node_tree
        self.t.nodes.clear()
        self.out = self.node("OutputMaterial")
        self.b = self.node("BsdfPrincipled")
        self.link(self.b.outputs[0], self.out.inputs[0])
        self.set(**inputs)

    def set(self, **inputs):
        for k, v in inputs.items():
            self.b.inputs[k.replace("_", " ")].default_value = v

    def node(self, kind, **kw):
        n = self.t.nodes.new("ShaderNode" + kind)
        for k, v in kw.items():
            setattr(n, k, v)
        return n

    def link(self, a, b):
        self.t.links.new(a, b)

    def coords(self, scale=(1, 1, 1)):
        tc, mp = self.node("TexCoord"), self.node("Mapping")
        mp.inputs["Scale"].default_value = scale
        self.link(tc.outputs["Object"], mp.inputs[0])
        return mp.outputs[0]

    def noise(self, scale, detail=4, rough=0.55, vec=None):
        n = self.node("TexNoise")
        self.link(vec if vec is not None else self.coords(), n.inputs["Vector"])
        n.inputs["Scale"].default_value = scale
        n.inputs["Detail"].default_value = detail
        n.inputs["Roughness"].default_value = rough
        return n.outputs[0]

    def ramp(self, f, stops):
        n = self.node("ValToRGB")
        self.link(f, n.inputs[0])
        el = n.color_ramp.elements
        while len(el) < len(stops):
            el.new(0.5)
        for i, (p, c) in enumerate(stops):
            el[i].position, el[i].color = p, (*c, 1)
        return n.outputs[0]

    def range(self, f, a, b, c, d):
        n = self.node("MapRange")
        self.link(f, n.inputs[0])
        for i, v in zip((1, 2, 3, 4), (a, b, c, d)):
            n.inputs[i].default_value = v
        return n.outputs[0]

    def mix(self, fac, a, b, blend="MIX"):
        n = self.node("Mix", data_type="RGBA", blend_type=blend)
        for sock, v in ((n.inputs[0], fac), (n.inputs[6], a), (n.inputs[7], b)):
            if hasattr(v, "links"):
                self.link(v, sock)
            else:
                sock.default_value = v if sock.type != "RGBA" else (*v[:3], 1)
        return n.outputs[2]

    def attr(self):
        n = self.node("Attribute")
        n.attribute_name = "c"
        return n.outputs["Color"]

    def bump(self, h, strength, dist, under=None):
        n = self.node("Bump")
        self.link(h, n.inputs["Height"])
        n.inputs["Strength"].default_value = strength
        n.inputs["Distance"].default_value = dist
        if under is not None:
            self.link(under, n.inputs["Normal"])
        self.link(n.outputs[0], self.b.inputs["Normal"])
        return n.outputs[0]


def vertex_mat(name, rough=0.5, bump_scale=600, bump=0.3, sss=0.0, coat=0.0, grain=0.18, **kw):
    """Colour from the mesh's own painted colours, broken up with fine noise."""
    g = Mat(name, Roughness=rough, Coat_Weight=coat, **kw)
    n = g.noise(bump_scale * 0.6, 5, 0.65)
    g.link(g.mix(1.0, g.attr(), g.ramp(n, [(0.3, (1 - grain,) * 3), (0.7, (1 + grain,) * 3)]), "MULTIPLY"), g.b.inputs["Base Color"])
    g.link(g.range(g.noise(bump_scale * 0.15, 3), 0.3, 0.7, rough * 0.75, min(1, rough * 1.3)), g.b.inputs["Roughness"])
    if sss:
        g.set(Subsurface_Weight=sss, Subsurface_Scale=0.004, Subsurface_Radius=(1.0, 0.72, 0.42))
    g.bump(g.noise(bump_scale, 4, 0.6), bump, 0.0012)
    return g.m


def linen(name, base, dark):
    g = Mat(name, Roughness=0.86, Sheen_Weight=0.35, Sheen_Roughness=0.4)
    v = g.coords()
    waves = []
    for axis, stretch in (("X", (1, 0.06, 1)), ("Y", (0.06, 1, 1))):
        slub = g.noise(750, 3, 0.6, g.coords(stretch))
        waves.append(slub)
    weave = g.node("Math", operation="ADD")
    g.link(waves[0], weave.inputs[0])
    g.link(waves[1], weave.inputs[1])
    col = g.ramp(weave.outputs[0], [(0.0, dark), (1.0, base)])
    ramp_in = g.range(weave.outputs[0], 0.72, 1.28, 0.0, 1.0)
    col = g.ramp(ramp_in, [(0.0, dark), (0.55, base), (1.0, tuple(min(1, c * 1.14) for c in base))])
    mottle = g.ramp(g.noise(6, 5, 0.6, v), [(0.3, (0.90,) * 3), (0.7, (1.07,) * 3)])
    g.link(g.mix(1.0, col, mottle, "MULTIPLY"), g.b.inputs["Base Color"])
    g.bump(weave.outputs[0], 0.55, 0.0009)
    return g.m


def glaze(name, deep, mid, pale, speck=(0.02, 0.012, 0.008), rough=0.09):
    """Reactive glaze. Vertex colour red = how bare the clay is."""
    g = Mat(name, Coat_Weight=0.5, Coat_Roughness=0.03)
    pool = g.noise(17, 6, 0.62)
    col = g.ramp(pool, [(0.36, deep), (0.52, mid), (0.68, pale)])
    dots = g.node("TexVoronoi")
    g.link(g.coords(), dots.inputs["Vector"])
    dots.inputs["Scale"].default_value = 260
    col = g.mix(g.range(dots.outputs["Distance"], 0.12, 0.24, 1.0, 0.0), col, speck)
    clay = g.ramp(g.noise(420, 4), [(0.3, (0.16, 0.070, 0.030)), (0.7, (0.36, 0.19, 0.095))])
    sep = g.node("SeparateColor")
    g.link(g.attr(), sep.inputs[0])
    add = g.node("Math", operation="ADD")
    g.link(sep.outputs[0], add.inputs[0])
    sub = g.node("Math", operation="SUBTRACT")
    g.link(g.noise(95, 5, 0.7), sub.inputs[0])
    sub.inputs[1].default_value = 0.5
    mul = g.node("Math", operation="MULTIPLY")
    g.link(sub.outputs[0], mul.inputs[0])
    mul.inputs[1].default_value = 1.6
    g.link(mul.outputs[0], add.inputs[1])
    bare = g.range(add.outputs[0], 0.42, 0.62, 0.0, 1.0)
    g.link(g.mix(bare, col, clay), g.b.inputs["Base Color"])
    g.link(g.range(bare, 0, 1, rough, 0.75), g.b.inputs["Roughness"])
    g.bump(g.noise(38, 3, 0.5), 0.28, 0.004)
    return g.m


def glass(name, tint=(1, 1, 1), rough=0.004, ior=1.48, shadow=None):
    """Glass or liquid. Shadow rays pass through, tinted, so light carries colour onto the cloth."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    out = t.nodes.new("ShaderNodeOutputMaterial")
    g = t.nodes.new("ShaderNodeBsdfGlass")
    g.inputs["Color"].default_value = (*tint, 1)
    g.inputs["Roughness"].default_value = rough
    g.inputs["IOR"].default_value = ior
    tr = t.nodes.new("ShaderNodeBsdfTransparent")
    tr.inputs[0].default_value = (*(shadow or tuple(0.86 * c for c in tint)), 1)
    lp = t.nodes.new("ShaderNodeLightPath")
    mix = t.nodes.new("ShaderNodeMixShader")
    t.links.new(lp.outputs["Is Shadow Ray"], mix.inputs[0])
    t.links.new(g.outputs[0], mix.inputs[1])
    t.links.new(tr.outputs[0], mix.inputs[2])
    t.links.new(mix.outputs[0], out.inputs[0])
    return m


def metal(name, col, rough):
    g = Mat(name, Metallic=1.0)
    n = g.noise(90, 5, 0.65)
    g.link(g.ramp(n, [(0.3, tuple(c * 0.72 for c in col)), (0.7, col)]), g.b.inputs["Base Color"])
    g.link(g.range(g.noise(34, 6, 0.7, g.coords((1, 6, 1))), 0.3, 0.7, rough * 0.6, rough * 1.7), g.b.inputs["Roughness"])
    g.bump(g.noise(300, 3), 0.06, 0.0006)
    return g.m


def wood(name, dark, light, rough=0.42, scale=1.0):
    g = Mat(name)
    v = g.coords((1.2 * scale, 14 * scale, 14 * scale))
    n = g.noise(3.0, 9, 0.68, v)
    g.link(g.ramp(n, [(0.33, dark), (0.5, light), (0.66, dark)]), g.b.inputs["Base Color"])
    g.link(g.range(n, 0.3, 0.7, rough * 0.8, rough * 1.25), g.b.inputs["Roughness"])
    g.bump(n, 0.35, 0.0015)
    return g.m


def emission(name, col, strength):
    g = Mat(name)
    g.set(Base_Color=(0, 0, 0, 1), Emission_Color=(*col, 1), Emission_Strength=strength, Roughness=1.0)
    return g.m


M = {}


def materials():
    M["cloth"] = linen("cloth", (0.50, 0.41, 0.29), (0.30, 0.235, 0.155))
    M["napkin"] = linen("napkin", (0.23, 0.085, 0.045), (0.11, 0.040, 0.022))
    M["moss"] = glaze("moss", (0.010, 0.028, 0.024), (0.030, 0.095, 0.072), (0.17, 0.24, 0.15))
    M["oat"] = glaze("oat", (0.34, 0.245, 0.14), (0.58, 0.49, 0.34), (0.74, 0.68, 0.54), (0.06, 0.028, 0.012), 0.13)
    M["rust"] = glaze("rust", (0.030, 0.008, 0.004), (0.16, 0.042, 0.010), (0.38, 0.16, 0.035))
    M["glass"] = glass("glass", (0.985, 0.995, 0.99), shadow=(0.90, 0.92, 0.91))
    M["water"] = glass("water", (0.96, 0.99, 0.98), ior=1.33, shadow=(0.86, 0.93, 0.90))
    M["wine"] = glass("wine", (0.62, 0.012, 0.028), ior=1.34, shadow=(0.55, 0.030, 0.045))
    M["steel"] = metal("steel", (0.66, 0.64, 0.60), 0.20)
    M["brass"] = metal("brass", (0.72, 0.47, 0.19), 0.28)
    M["iron"] = metal("iron", (0.085, 0.08, 0.078), 0.45)
    M["handle"] = wood("handle", (0.035, 0.014, 0.006), (0.16, 0.072, 0.028), 0.33, 3)
    M["board"] = wood("board", (0.085, 0.034, 0.012), (0.33, 0.16, 0.062), 0.5, 1.6)
    M["oak"] = wood("oak", (0.045, 0.022, 0.010), (0.155, 0.082, 0.038), 0.42, 0.8)
    M["bread"] = vertex_mat("bread", 0.50, 520, 0.5, sss=0.45, grain=0.12)
    M["crust"] = vertex_mat("crust", 0.46, 380, 0.9, grain=0.22)
    M["butter"] = vertex_mat("butter", 0.33, 240, 0.22, sss=0.6, grain=0.03)
    M["pear"] = vertex_mat("pear", 0.34, 900, 0.14, sss=0.12, coat=0.25, grain=0.10)
    M["peel"] = vertex_mat("peel", 0.36, 430, 0.9, coat=0.2, grain=0.07)
    M["pulp"] = vertex_mat("pulp", 0.14, 330, 0.7, sss=0.5, coat=0.5, grain=0.16)
    M["olive"] = vertex_mat("olive", 0.20, 500, 0.15, sss=0.15, coat=0.35, grain=0.12)
    M["char"] = vertex_mat("char", 0.27, 260, 1.0, coat=0.4, grain=0.45)
    M["sauce"] = vertex_mat("sauce", 0.10, 200, 0.5, coat=0.6, grain=0.2)
    M["wax"] = vertex_mat("wax", 0.34, 120, 0.2, sss=0.85, grain=0.03)
    M["salt"] = Mat("salt", Base_Color=(0.82, 0.80, 0.76, 1), Roughness=0.16, Transmission_Weight=0.35, IOR=1.54).m
    M["wick"] = Mat("wick", Base_Color=(0.006, 0.004, 0.003, 1), Roughness=0.9).m


# ---------------------------------------------------------------- objects
def cloth_height(x, y):
    """Pressed folds plus the soft wrinkles of a cloth that has been smoothed by hand."""
    h = 0.0
    warp = fbm(x, y, 0.3, 2.3) * 0.05
    for pos, axis, amp in ((-0.34, "x", 0.0042), (0.31, "x", -0.0035), (0.11, "y", 0.0038)):
        d = (x if axis == "x" else y) + warp * 0.35 - pos
        h += amp * math.exp(-(d / 0.017) ** 2)
    for cx, cy, ang, ln, amp in ((-0.60, -0.20, 0.5, 0.28, 0.009), (0.52, 0.30, -0.7, 0.33, 0.008), (0.02, -0.42, 0.1, 0.4, 0.007), (-0.15, 0.40, 1.1, 0.22, 0.006), (0.66, -0.28, 0.9, 0.25, 0.010)):
        u = (x - cx) * math.cos(ang) + (y - cy) * math.sin(ang)
        v = -(x - cx) * math.sin(ang) + (y - cy) * math.cos(ang) + warp
        h += amp * math.exp(-(u / ln) ** 4 - (v / 0.022) ** 2)
    h += 0.0028 * fbm(x, y, 1.7, 5.5) + 0.0006 * fbm(x, y, 4.0, 30)
    return h - 0.008


def tablecloth(size=(2.6, 2.0), step=0.0042, far=None):
    """far: where the table ends and the cloth falls away."""
    nx, ny = int(size[0] / step), int(size[1] / step)
    verts, faces = [], []
    for j in range(ny + 1):
        for i in range(nx + 1):
            x, y = -size[0] / 2 + i * step, -size[1] / 2 + j * step
            z = cloth_height(x, y)
            if far is not None and y > far:
                over = y - far
                y = far + 0.018 * (1 - math.exp(-over / 0.018)) + 0.012 * fbm(x, 0, 0, 9) * smooth(over / 0.1)
                z -= max(0.0, over - 0.012) * 0.97
            verts.append((x, y, z))
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i
            faces.append((a, a + 1, a + nx + 2, a + nx + 1))
    return mesh_object("cloth", verts, faces, M["cloth"], smooth_angle=80)


def plate(x, y, r=0.135, kind="moss", z=0.0, seed=1):
    prof = [(r * 0.001, 0.004), (r * 0.55, 0.004), (r * 0.62, 0.000), (r * 0.70, 0.000), (r * 0.90, 0.012),
            (r * 0.985, 0.022), (r * 1.00, 0.0255), (r * 0.985, 0.0285), (r * 0.955, 0.027), (r * 0.87, 0.019),
            (r * 0.74, 0.0125), (r * 0.55, 0.0105), (r * 0.30, 0.0100), (r * 0.001, 0.0100)]
    bare = lambda i, rr, zz, q: (1.0 if i < 4 else 0.62 if i in (6, 7) else 0.45 if i == 5 else 0.0, 0, 0)
    o = lathe("plate", prof, M[kind], 128, 0.022, seed, bare, angle=60)
    return place(o, (x, y, z), rz=rnd.random() * 6)


def bowl(x, y, r=0.06, h=0.04, kind="oat", z=0.0, seed=3):
    prof = [(0.001, 0.003), (r * 0.5, 0.0), (r * 0.62, 0.0), (r * 0.92, h * 0.45), (r, h), (r * 0.965, h * 1.04),
            (r * 0.91, h * 0.98), (r * 0.82, h * 0.52), (r * 0.55, h * 0.22), (0.001, h * 0.2)]
    bare = lambda i, rr, zz, q: (1.0 if i < 3 else 0.55 if i in (4, 5) else 0.0, 0, 0)
    o = lathe("bowl", prof, M[kind], 80, 0.03, seed, bare, angle=60)
    return place(o, (x, y, z), rz=rnd.random() * 6)


def soften(p, n=4):
    """Catmull-Rom through a lathe profile so bowls are curves, not facets."""
    out = []
    for i in range(len(p) - 1):
        a, b, c, d = (np.array(p[max(0, min(len(p) - 1, i + k))]) for k in (-1, 0, 1, 2))
        for s in range(n):
            t = s / n
            v = 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)
            out.append((max(0.0004, float(v[0])), float(v[1])))
    return out + [p[-1]]


def wine_glass(x, y, fill=0.0, z=0.0):
    outer = [(0.001, 0.0035), (0.036, 0.0015), (0.0375, 0.0030), (0.033, 0.0048), (0.012, 0.0085), (0.0048, 0.018),
             (0.0038, 0.055), (0.0048, 0.078), (0.016, 0.085), (0.034, 0.100), (0.0425, 0.122), (0.0425, 0.145),
             (0.0385, 0.175), (0.0348, 0.196)]
    inner = [(0.0340, 0.1967), (0.0334, 0.196), (0.0370, 0.175), (0.0410, 0.145), (0.0410, 0.122), (0.0328, 0.101),
             (0.0155, 0.0872), (0.001, 0.085)]
    o = lathe("glass", soften(outer) + soften(inner), M["glass"], 96, angle=50)
    place(o, (x, y, z))
    if fill > 0:
        body = [(0.001, 0.0852), (0.0154, 0.0874), (0.0327, 0.1011), (0.0409, 0.122)]
        top = 0.092 + 0.045 * fill
        prof = [p for p in body if p[1] < top]
        r = 0.0409 if top > 0.122 else float(np.interp(top, [p[1] for p in body], [p[0] for p in body]))
        if top > 0.145:
            r = float(np.interp(top, [0.145, 0.175], [0.0409, 0.037]))
        prof += [(r, top - 0.0006), (r * 0.985, top), (0.001, top - 0.0002)]
        w = lathe("wine", prof, M["wine"], 96, angle=40)
        place(w, (x, y, z))


def carafe(x, y, level=0.6, z=0.0, liquid="water"):
    outer = [(0.001, 0.008), (0.046, 0.001), (0.056, 0.006), (0.062, 0.030), (0.060, 0.070), (0.044, 0.120),
             (0.024, 0.160), (0.020, 0.190), (0.022, 0.215), (0.030, 0.232)]
    inner = [(0.028, 0.2325), (0.0200, 0.214), (0.0180, 0.190), (0.0220, 0.160), (0.042, 0.119), (0.0578, 0.070),
             (0.0598, 0.031), (0.053, 0.012), (0.001, 0.015)]
    place(lathe("carafe", outer + inner, M["glass"], 96, angle=50), (x, y, z))
    top = 0.016 + 0.13 * level
    zs = [0.012, 0.031, 0.070, 0.119, 0.160]
    rs = [0.0529, 0.0597, 0.0577, 0.0419, 0.0219]
    prof = [(0.001, 0.0152)] + [(r, zz) for r, zz in zip(rs, zs) if zz < top]
    rt = float(np.interp(top, zs, rs))
    prof += [(rt, top), (0.001, top - 0.0003)]
    place(lathe("water", prof, M[liquid], 96), (x, y, z))


def tumbler(x, y, level=0.5, z=0.0):
    prof = [(0.001, 0.006), (0.030, 0.001), (0.0335, 0.004), (0.038, 0.095), (0.0372, 0.097), (0.0362, 0.0955),
            (0.0318, 0.016), (0.028, 0.012), (0.001, 0.012)]
    place(lathe("tumbler", prof, M["glass"], 80, 0.012, 9), (x, y, z))
    if level:
        top = 0.013 + 0.075 * level
        r = 0.0318 + (top - 0.016) / 0.079 * 0.0043
        place(lathe("tw", [(0.001, 0.0123), (0.0279, 0.0125), (0.0317, 0.017), (r, top), (0.001, top)], M["water"], 80), (x, y, z))


def outline_solid(name, pts, thick, mat, z_of=None):
    """Extrude a closed 2D outline. z_of(x) bends it (spoons, forks)."""
    n = len(pts)
    zf = z_of or (lambda x: 0.0)
    verts = [(x, y, zf(x)) for x, y in pts] + [(x, y, zf(x) + thick) for x, y in pts]
    faces = [tuple(range(n))[::-1], tuple(range(n, 2 * n))]
    faces += [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
    o = mesh_object(name, verts, faces, mat)
    return bevel(o, thick * 0.38, 3)


def tube(name, path, rx, ry, mat, seg=24, colours=None, angle=50):
    rings, cols = [], []
    n = len(path)
    for i, p in enumerate(path):
        p = Vector(p)
        d = (Vector(path[min(n - 1, i + 1)]) - Vector(path[max(0, i - 1)])).normalized()
        side = d.cross(Vector((0, 0, 1)))
        side = side.normalized() if side.length > 1e-4 else Vector((1, 0, 0))
        up = side.cross(d).normalized()
        ring = []
        for j in range(seg):
            q = 2 * math.pi * j / seg
            a = rx[i] if isinstance(rx, list) else rx
            b = ry[i] if isinstance(ry, list) else ry
            ring.append(p + side * (a * math.cos(q)) + up * (b * math.sin(q)))
            if colours:
                cols.append(colours(i / (n - 1), q))
        rings.append(ring)
    return rings_mesh(name, rings, mat, cols or None, angle=angle)


def knife(x, y, rz, z=0.0):
    blade = [(0.000, -0.0085), (0.030, -0.0100), (0.070, -0.0108), (0.098, -0.0085), (0.112, -0.002), (0.114, 0.004),
             (0.105, 0.0075), (0.060, 0.0062), (0.000, 0.0058)]
    o = outline_solid("blade", blade, 0.0024, M["steel"])
    place(o, (x, y, z + 0.003), rz=rz)
    path = [(-0.105 + i * 0.0105, 0.0004 * math.sin(i), 0) for i in range(11)]
    w = [0.0070, 0.0100, 0.0103, 0.0096, 0.0089, 0.0085, 0.0084, 0.0086, 0.0090, 0.0088, 0.0068]
    h = tube("khandle", path, w, [a * 0.68 for a in w], M["handle"])
    place(h, (x, y, z + 0.0065), rz=rz)
    f = tube("ferrule", [(-0.004, 0, 0), (0.004, 0, 0)], 0.0093, 0.0066, M["steel"])
    place(f, (x, y, z + 0.0062), rz=rz)


def fork(x, y, rz, z=0.0):
    lift = lambda u: 0.009 * smooth((u - 0.045) / 0.06)
    stem = [(0.085, -0.0125), (0.066, -0.0110), (0.040, -0.0040), (-0.030, -0.0045), (-0.085, -0.0085), (-0.103, -0.0075),
            (-0.108, 0.0), (-0.103, 0.0075), (-0.085, 0.0085), (-0.030, 0.0045), (0.040, 0.0040), (0.066, 0.0110), (0.085, 0.0125)]
    place(outline_solid("fstem", stem, 0.0028, M["steel"], lift), (x, y, z + 0.002), rz=rz)
    for k in range(4):
        cy = -0.0099 + k * 0.0066
        tine = [(0.080, cy - 0.0022), (0.100, cy - 0.0022), (0.118, cy - 0.0015), (0.130, cy - 0.0002), (0.130, cy + 0.0002),
                (0.118, cy + 0.0015), (0.100, cy + 0.0022), (0.080, cy + 0.0022)]
        place(outline_solid("tine", tine, 0.0026, M["steel"], lift), (x, y, z + 0.002), rz=rz)


def napkin(x, y, rz, crumpled=False, w=0.135, d=0.235, z=0.0):
    nx, ny = 70, 110
    for layer in range(1 if crumpled else 2):
        verts, faces = [], []
        sh = 0.006 * layer
        for j in range(ny + 1):
            for i in range(nx + 1):
                u, v = i / nx - 0.5, j / ny - 0.5
                px, py = u * (w - sh * 1.4), v * (d - sh)
                h = 0.0030 * fbm(px + layer, py, 0.5, 20) + 0.0005 * fbm(px, py, layer, 80)
                h += 0.0030 * math.exp(-((v - 0.17) / 0.012) ** 2) - 0.0018 * math.exp(-((u + 0.08) / 0.02) ** 2)
                edge = min(0.5 - abs(u), 0.5 - abs(v))
                h += 0.004 * layer + 0.004 - 0.0035 * smooth(1 - edge / 0.05)
                if crumpled:
                    ridge = 1 - abs(noise.noise(Vector((px * 19, py * 19, 2.2))))
                    h = 0.004 + 0.022 * ridge ** 2 * smooth(edge / 0.25) + 0.007 * fbm(px, py, 3, 22, 2)
                    px *= 0.82 + 0.20 * noise.noise(Vector((px * 11, py * 11, 0)))
                    py *= 0.74 + 0.22 * noise.noise(Vector((px * 9, py * 9, 5)))
                verts.append((px + sh, py + sh * 0.5, max(0.001, h)))
        for j in range(ny):
            for i in range(nx):
                a = j * (nx + 1) + i
                faces.append((a, a + 1, a + nx + 2, a + nx + 1))
        o = mesh_object("napkin", verts, faces, M["napkin"], smooth_angle=70)
        o.modifiers.new("solid", "SOLIDIFY").thickness = 0.0022
        place(o, (x, y, z), rz=rz)


def bread_slice(x, y, rz, z=0.0, tilt=0.0, L=0.150, D=0.096, thick=0.017, seed=4, bite=False):
    """A slice from a long fermented loaf, painted and pitted vertex by vertex."""
    local = random.Random(seed)
    nu, nr = 320, 150
    holes = []
    for _ in range(250):
        a, rr = local.random() * 6.283, math.sqrt(local.random()) * 0.86
        size = 0.0007 + 0.0072 * local.random() ** 3.0
        holes.append((math.cos(a) * rr * L / 2, math.sin(a) * rr * D / 2, size, local.random() * 3.14, 0.35 + 0.45 * local.random()))
    for _ in range(1500):  # the fine open texture between the big holes
        a, rr = local.random() * 6.283, math.sqrt(local.random()) * 0.90
        holes.append((math.cos(a) * rr * L / 2, math.sin(a) * rr * D / 2, 0.0006 + 0.0011 * local.random(), local.random() * 3.14, 0.6))
    H = np.array(holes)

    def outline(q):
        c, s = math.cos(q), math.sin(q)
        k = 1 + 0.035 * noise.noise(Vector((c * 2 + seed, s * 2, 0))) + 0.012 * noise.noise(Vector((c * 9, s * 9, seed)))
        ex = math.copysign(abs(c) ** 0.86, c)
        ey = math.copysign(abs(s) ** (0.80 if s > 0 else 0.45), s)
        px, py = L / 2 * ex * k, D / 2 * ey * k * (1.0 if s > 0 else 0.62)
        if bite and c > 0.55:
            px -= 0.030 * smooth((c - 0.55) / 0.3) * (1 + 0.25 * math.sin(q * 23))
        return px, py

    rings, cols = [], []
    crumb_c = np.array((0.78, 0.58, 0.29))
    levels = [(0.0, 0.93), (0.0, 0.975), (0.0035, 1.0), (thick * 0.5, 1.012), (thick - 0.003, 1.0), (thick, 0.985)]
    levels += [(thick, 1 - (i / nr)) for i in range(int(nr * 0.02), nr)]
    for li, (lz, s) in enumerate(levels):
        ring = []
        top = li >= 6
        for j in range(nu):
            q = 2 * math.pi * j / nu
            ox, oy = outline(q)
            s2 = max(s, 0.012)
            px, py, pz = ox * s2, oy * s2, lz
            edge = (1 - s2) * math.hypot(ox, oy)
            crust_w = 0.0068 + 0.0022 * noise.noise(Vector((q * 7, seed, 0))) + (0.0016 if math.sin(q) > 0 else -0.0022)
            is_side = li < 6
            if is_side or edge < crust_w:
                t = max(0, min(1, 0.45 + 0.8 * fbm(px, py, pz + 1, 70) + 0.4 * fbm(px, py, pz, 240, 2)))
                c = np.array((0.030, 0.008, 0.002)) * (1 - t) + np.array((0.27, 0.095, 0.015)) * t
                if is_side and li > 0:
                    bump = 1 + 0.035 * fbm(px, py, pz, 130)
                    px, py = px * bump, py * bump
                if math.sin(q) < -0.5:
                    c = c * 0.75 + np.array((0.45, 0.26, 0.08)) * 0.25
            else:
                m = smooth((edge - crust_w) / 0.006)
                c = np.array((0.52, 0.32, 0.12)) * (1 - m) + crumb_c * m
            if top and s2 > 0.02:
                pz += 0.0009 * fbm(px, py, 0, 55) + 0.0002 * fbm(px, py, 2, 190, 2)
                if edge > crust_w:
                    dx, dy = px - H[:, 0], py - H[:, 1]
                    ca, sa = np.cos(H[:, 3]), np.sin(H[:, 3])
                    uu, vv = dx * ca + dy * sa, (-dx * sa + dy * ca) / H[:, 4]
                    dd = np.sqrt(uu * uu + vv * vv) / (H[:, 2] * (1 + 0.45 * noise.noise(Vector((px * 240, py * 240, 0)))))
                    k = int(np.argmin(dd))
                    if dd[k] < 1:
                        deep = (1 - dd[k] ** 2) * H[k, 2]
                        pz -= min(0.0042, deep * 0.9) * smooth((1 - dd[k]) * 1.7)
                        c = c * (1 - (1 - np.array((0.72, 0.56, 0.34))) * min(1, (1 - dd[k]) * 2.2))
                    c = c * (1 + 0.12 * fbm(px, py, 7, 75, 2))
                pz += 0.0012 * smooth(1 - edge / crust_w) if edge < crust_w else 0
            ring.append((px, py, pz))
            cols.append(tuple(c))
        rings.append(ring)
    o = rings_mesh("slice", rings, M["bread"], cols, True, True, 55)
    return place(o, (x, y, z), rz=rz, ry=tilt)


def loaf(x, y, rz, z=0.0, a=0.135, b=0.082, h=0.085, cut=0.45):
    """The heel of the loaf: blistered crust, a scored ear, a cut face."""
    nu, nv = 220, 130
    rings, cols = [], []
    for i in range(nv + 1):
        u = -1 + (1 + cut) * i / nv
        k = math.sqrt(max(0.0, 1 - abs(u) ** 2.3))
        ring = []
        for j in range(nu):
            q = 2 * math.pi * j / nu
            c, s = math.cos(q), math.sin(q)
            py = b * k * math.copysign(abs(c) ** 0.85, c)
            pz = h * 0.42 + h * (0.60 if s > 0 else 0.42) * k * math.copysign(abs(s) ** (0.9 if s > 0 else 0.45), s)
            px = a * u
            bl = fbm(px, py, pz, 60)
            ear = math.exp(-((py - 0.012 - 0.018 * px / a + 0.004 * fbm(px, 0, 0, 40)) / 0.0075) ** 2) if s > 0.5 else 0
            pz += 0.0032 * bl * k + 0.010 * ear * k - 0.007 * math.exp(-((py - 0.026 - 0.018 * px / a) / 0.010) ** 2) * (s > 0.5) * k
            t = max(0, min(1, 0.45 + 0.75 * fbm(px, py, pz, 26) + 0.35 * fbm(px, py, pz, 120, 2)))
            col = np.array((0.045, 0.012, 0.003)) * (1 - t) + np.array((0.43, 0.175, 0.032)) * t
            flour = smooth((fbm(px, py, 9, 55) - 0.18) * 2.2) * smooth((s - 0.55) / 0.3)
            col = col * (1 - 0.7 * flour) + np.array((0.75, 0.66, 0.50)) * 0.7 * flour
            col = col * (1 - ear) + np.array((0.62, 0.36, 0.10)) * ear * 0.8 + col * ear * 0.2
            ring.append((px, py, max(0.0005, pz)))
            cols.append(tuple(col))
        rings.append(ring)
    end = rings[-1]
    cen = np.mean(np.array(end), axis=0)
    for f in (0.985, 0.93, 0.86) + tuple(np.linspace(0.8, 0.02, 40)):
        ring = []
        for p in end:
            q = Vector(cen) + (Vector(p) - Vector(cen)) * float(f)
            hole = max(0.0, fbm(q.y, q.z, 3.0, 110, 2) - 0.25)
            q.x = p[0] - 0.012 * hole + 0.0012 * fbm(q.y, q.z, 0, 200, 2)
            ring.append(tuple(q))
            base = np.array((0.35, 0.16, 0.04)) if f > 0.9 else np.array((0.77, 0.60, 0.34)) * (1 - 0.6 * min(1, hole * 1.6))
            cols.append(tuple(base))
        rings.append(ring)
    o = rings_mesh("loaf", rings, M["crust"], cols, True, True, 50)
    return place(o, (x, y, z), rz=rz)


def butter(x, y, rz, z=0.0, scooped=False):
    plate(x, y, 0.068, "moss", z, seed=11)
    nx, ny = 90, 60
    W, Dp, H = 0.070, 0.046, 0.022
    rings, cols = [], []
    seg = 140
    for li, (zz, s) in enumerate([(0.0, 0.94), (0.003, 1.0), (H - 0.004, 1.0), (H - 0.001, 0.97)] + [(H, 1 - i / 40) for i in range(2, 40)]):
        ring = []
        for j in range(seg):
            q = 2 * math.pi * j / seg
            c, sn = math.cos(q), math.sin(q)
            px = W / 2 * math.copysign(abs(c) ** 0.3, c) * s
            py = Dp / 2 * math.copysign(abs(sn) ** 0.3, sn) * s
            pz = zz + 0.0009 * fbm(px, py, 0, 90)
            if li >= 4:
                pz += 0.0018 * math.sin((px * 0.7 + py) * 420) * math.exp(-((px - 0.008) / 0.028) ** 2)
                if scooped:
                    d = math.hypot(px - 0.020, py * 1.3)
                    pz -= 0.016 * smooth(1 - d / 0.030)
            ring.append((px, py, pz))
            cols.append((0.89, 0.66, 0.22))
        rings.append(ring)
    o = rings_mesh("butter", rings, M["butter"], cols, True, True, 40)
    place(o, (x, y, z + 0.0105), rz=rz)


def flakes(x, y, z, n, spread, size=0.0028):
    for _ in range(n):
        s = size * (0.4 + rnd.random())
        a, r = rnd.random() * 6.283, abs(rnd.gauss(0, spread))
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=s)
        for v in bm.verts:
            v.co *= 0.7 + 0.6 * rnd.random()
            v.co.z *= 0.28
            v.co.x *= 1 - 0.6 * (v.co.y > 0) * rnd.random()
        me = bpy.data.meshes.new("flake")
        bm.to_mesh(me)
        bm.free()
        me.materials.append(M["salt"])
        o = bpy.data.objects.new("flake", me)
        COL.objects.link(o)
        place(o, (x + r * math.cos(a), y + r * math.sin(a), z + s * 0.25 + rnd.random() * 0.001), rz=rnd.random() * 3, rx=rnd.random() * 0.5, ry=rnd.random() * 0.5)


def salt_bowl(x, y, z=0.0):
    bowl(x, y, 0.038, 0.026, "rust", z, seed=21)
    flakes(x, y, z + 0.008, 340, 0.012, 0.0042)


CRUMB_MESHES = []


def crumbs(cx, cy, n, spread, z=0.001, sx=1.0):
    if not CRUMB_MESHES:
        for k in range(8):
            bm = bmesh.new()
            bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1)
            for v in bm.verts:
                v.co *= 1 + 0.55 * noise.noise(v.co * 1.9 + Vector((k * 3, 0, 0)))
            me = bpy.data.meshes.new("crumb")
            bm.to_mesh(me)
            bm.free()
            att = me.color_attributes.new("c", "FLOAT_COLOR", "POINT")
            colour = (0.72, 0.52, 0.24, 1) if k < 5 else (0.22, 0.08, 0.015, 1)
            att.data.foreach_set("color", np.array([colour] * len(me.vertices), dtype=np.float32).ravel())
            me.materials.append(M["bread"])
            CRUMB_MESHES.append(me)
    for _ in range(n):
        o = bpy.data.objects.new("crumb", rnd.choice(CRUMB_MESHES))
        COL.objects.link(o)
        s = 0.0006 + 0.0032 * rnd.random() ** 3
        place(o, (cx + rnd.gauss(0, spread) * sx, cy + rnd.gauss(0, spread), z + s * 0.5), rz=rnd.random() * 6, rx=rnd.random() * 3, scale=(s * (1 + rnd.random()), s, s * 0.7))


def pear(x, y, rz, z=0.0, lying=True, s=1.0):
    zs = [0, 0.003, 0.010, 0.022, 0.034, 0.046, 0.056, 0.066, 0.076, 0.086, 0.096, 0.103, 0.107, 0.1085]
    rs = [0.004, 0.018, 0.030, 0.0385, 0.040, 0.0365, 0.030, 0.0235, 0.0195, 0.0175, 0.0150, 0.0105, 0.005, 0.0005]
    prof = []
    for i in range(70):
        zz = 0.1085 * i / 69
        prof.append((float(np.interp(zz, zs, rs)), zz))

    def col(i, r, zz, q):
        px, py = r * math.cos(q), r * math.sin(q)
        t = max(0, min(1, 0.5 + 0.9 * fbm(px, py, zz, 26)))
        c = np.array((0.30, 0.36, 0.035)) * (1 - t) + np.array((0.74, 0.50, 0.055)) * t
        blush = smooth(fbm(px, py, zz + 3, 17) * 1.4 + math.cos(q - 1.2) * 0.45 - 0.15)
        c = c * (1 - 0.6 * blush) + np.array((0.45, 0.085, 0.018)) * 0.6 * blush
        dots = smooth((noise.noise(Vector((px * 520, py * 520, zz * 520))) - 0.42) * 5)
        russet = smooth(1 - zz / 0.014) + smooth((zz - 0.098) / 0.01) + smooth((fbm(px, py, zz, 70, 3) - 0.55) * 3)
        russet = max(dots * 0.8, min(1, russet))
        c = c * (1 - russet) + np.array((0.17, 0.085, 0.020)) * russet
        return tuple(c)

    o = lathe("pear", prof, M["pear"], 110, 0.035, 5, col, angle=60)
    st = tube("stem", [(0, 0, 0.105), (0.001, 0, 0.113), (0.004, 0.001, 0.121), (0.009, 0.002, 0.127)], [0.0022, 0.0016, 0.0016, 0.0021], [0.0022, 0.0016, 0.0016, 0.0021], M["handle"], 12)
    for ob in (o, st):
        if lying:
            e = Matrix.Translation((x, y, z + 0.037 * s)) @ Matrix.Rotation(rz, 4, "Z") @ Matrix.Rotation(math.radians(82), 4, "Y") @ Matrix.Translation((0, 0, -0.045 * s))
            ob.matrix_world = e @ Matrix.Scale(s, 4)
        else:
            place(ob, (x, y, z), rz=rz, scale=s)


def citrus_half(x, y, rz, z=0.0, r=0.036, tilt=0.0, orange=False):
    skin = np.array((0.80, 0.21, 0.004) if orange else (0.86, 0.55, 0.008))
    flesh = np.array((0.82, 0.19, 0.008) if orange else (0.80, 0.55, 0.045))
    pith = np.array((0.84, 0.72, 0.45))
    nu = 260
    rings, cols = [], []
    for i in range(30):
        t = i / 29
        a = t * math.pi / 2
        rr, zz = r * math.sin(a), -r * 0.92 * math.cos(a)
        rings.append([(max(rr, 0.0005) * math.cos(6.283 * j / nu), max(rr, 0.0005) * math.sin(6.283 * j / nu), zz) for j in range(nu)])
        cols += [tuple(skin)] * nu
    body = rings_mesh("peel", rings, M["peel"], cols, True, False, 60)
    rings, cols = [], []
    for i in range(70):
        f = 1.0 - i / 69 * 0.995
        ring = []
        for j in range(nu):
            q = 6.283 * j / nu
            px, py = r * f * math.cos(q), r * f * math.sin(q)
            seg = (q / 6.283 * 9 + 0.07 * fbm(px, py, 0, 60)) % 1
            membrane = min(seg, 1 - seg) * 6.283 / 9 * r * f
            pz = 0.0
            if f > 0.965:
                c = skin
            elif f > 0.86:
                c, pz = pith, 0.0004
            elif membrane < 0.0007 or f < 0.11:
                c, pz = pith * 0.95, -0.0002
            else:
                grain = noise.noise(Vector((math.cos(q * 45) * f * 6, math.sin(q * 45) * f * 6, f * 9)))
                v = noise.noise(Vector((px * 520, py * 520, 1)))
                c = flesh * (0.82 + 0.5 * max(0, v) - 0.2 * max(0, -grain)) + np.array((0.06, 0.05, 0.02)) * max(0, v - 0.2)
                pz = 0.0013 * max(0, v) + 0.0006 * grain - 0.0006 + 0.001 * min(1, membrane / 0.004)
            ring.append((px, py, pz))
            cols.append(tuple(c))
        rings.append(ring)
    face = rings_mesh("face", rings, M["pulp"], cols, False, True, 60)
    for o in (body, face):
        place(o, (x, y, z + r * 0.92 * math.cos(tilt)), rz=rz, rx=tilt)


def olive(x, y, z, green=True, s=1.0):
    prof = [(max(0.0004, 0.0092 * math.sin(math.pi * i / 24) ** 0.9), 0.0135 * (1 - math.cos(math.pi * i / 24))) for i in range(25)]
    base = np.array((0.22, 0.24, 0.015) if green else (0.045, 0.008, 0.018))
    col = lambda i, r, zz, q: tuple(base * (1 + 0.6 * fbm(r * math.cos(q) + x, r * math.sin(q) + y, zz, 90)))
    o = lathe("olive", prof, M["olive"], 40, 0.02, x * 50, col)
    place(o, (x, y, z + 0.009 * s), rz=rnd.random() * 6, rx=math.pi / 2 + rnd.uniform(-0.3, 0.3), scale=s)


def olive_bowl(x, y, z=0.0, count=17):
    bowl(x, y, 0.062, 0.036, "oat", z, seed=8)
    spots = [(0, 0, 0)] + [(0.022 * math.cos(k * 1.05), 0.022 * math.sin(k * 1.05), 0.001) for k in range(6)]
    spots += [(0.037 * math.cos(k * 0.71), 0.037 * math.sin(k * 0.71), 0.009) for k in range(8)] + [(0.008, 0.01, 0.015), (-0.012, -0.008, 0.015)]
    for i, (dx, dy, dz) in enumerate(spots[:count]):
        olive(x + dx + rnd.uniform(-.003, .003), y + dy + rnd.uniform(-.003, .003), z + 0.008 + dz, rnd.random() < 0.7)


def pits(x, y, z, n):
    for i in range(n):
        path = [(-0.0075 + 0.0025 * k, 0, 0) for k in range(7)]
        w = [0.0004, 0.0026, 0.0034, 0.0037, 0.0034, 0.0024, 0.0004]
        o = tube("pit", path, w, w, M["sauce"], 12, lambda t, q: (0.19, 0.09, 0.035))
        place(o, (x + rnd.uniform(-.022, .022), y + rnd.uniform(-.022, .022), z + 0.004), rz=rnd.random() * 6)


def leek(x, y, rz, z=0.0, L=0.15, r=0.016, seed=0):
    """Half a leek, charred black in bands, layers showing at the cut end."""
    path = [(-L / 2 + L * i / 90, 0.006 * fbm(i / 30, seed, 0, 1.2), 0) for i in range(91)]
    taper = [r * (1.05 - 0.28 * i / 90) * (1 + 0.045 * fbm(i / 12, seed, 2, 1.0)) for i in range(91)]

    def col(t, q):
        px = t * L
        base = np.array((0.66, 0.55, 0.22)) * (1 - t) + np.array((0.16, 0.23, 0.035)) * t
        stripe = 0.84 + 0.3 * noise.noise(Vector((math.cos(q) * 7, math.sin(q) * 7, seed)))
        base = base * stripe * (0.8 + 0.35 * smooth(noise.noise(Vector((math.cos(q) * 16, math.sin(q) * 16, seed))) + 0.5))
        # patches of different sizes, heavier where the leek lay longest; no repeating stripes
        burn = 1.25 * fbm(px, math.cos(q) * 0.012, math.sin(q) * 0.012 + seed, 31) + 0.22 * fbm(px * 0.5, q * 0.004, seed * 3.1, 75, 2) - 0.02
        burn += 0.20 * fbm(px, q * 0.012, seed + 4, 190, 2) + 0.16 * max(0, math.sin(q))
        brown = smooth((burn + 0.34) * 2.2)
        black = smooth((burn - 0.06) * 3.6)
        c = base * (1 - brown) + np.array((0.28, 0.10, 0.010)) * brown
        return tuple(c * (1 - black) + np.array((0.010, 0.006, 0.003)) * black)

    o = tube("leek", path, taper, [t * 0.66 for t in taper], M["char"], 96, col)
    n = 96
    for i, v in enumerate(o.data.vertices):
        ring, j = divmod(i, n)
        q = 2 * math.pi * j / n
        k = 0.045 * noise.noise(Vector((math.cos(q) * 9, math.sin(q) * 9, ring * 0.03 + seed))) + 0.11 * noise.noise(Vector((ring * 0.09, q * 2.2, seed)))
        centre = Vector(path[ring])
        v.co = centre + (v.co - centre) * (1 + k)
    end = [o.data.vertices[k].co.copy() for k in range(n)]
    cen = sum(end, Vector()) / n
    verts, faces, cols = [], [], []
    rings_n = 90
    for i in range(rings_n):
        f = 1 - i / (rings_n - 1) * 0.985
        for p in end:
            q = cen + (p - cen) * f
            q.x -= 0.0003 + 0.0010 * (1 - f)
            verts.append(q)
            wob = f + 0.018 * fbm(q.y, q.z, seed, 140, 2)
            line = smooth((math.sin(wob * 36) - 0.25) * 2.4)
            t = smooth((f - 0.25) / 0.7)
            c = np.array((0.90, 0.92, 0.80)) * (1 - t) + np.array((0.34, 0.56, 0.20)) * t
            c = c * (1 - line) + c * np.array((0.34, 0.46, 0.18)) * line
            burnt = smooth((f - 0.90) / 0.07 + 0.6 * fbm(q.y, q.z, seed + 2, 150, 2))
            cols.append(tuple(c * (1 - burnt) + np.array((0.05, 0.022, 0.004)) * burnt))
    for i in range(rings_n - 1):
        for j in range(n):
            a, b = i * n + j, i * n + (j + 1) % n
            faces.append((a, b, b + n, a + n))
    if "leekcut" not in M:
        M["leekcut"] = vertex_mat("leekcut", 0.42, 900, 0.2, sss=0.2, grain=0.07)
    end_face = mesh_object("leekend", verts, faces, M["leekcut"], cols)
    for part in (o, end_face):
        place(part, (x, y, z + r * 0.60), rz=rz)


def smear(x, y, z, r, a0, a1, width, colour=(0.36, 0.075, 0.008), seed=0):
    """A dragged streak of sauce, as left by bread."""
    n = 80
    verts, faces, cols = [], [], []
    for i in range(n + 1):
        t = i / n
        a = a0 + (a1 - a0) * t
        w = width * (math.sin(math.pi * min(0.98, t * 0.9 + 0.06)) ** 0.6) * (1 - 0.55 * t)
        for k in range(9):
            u = k / 8 - 0.5
            rr = r + u * w * (1 + 0.5 * fbm(t * 3, u, seed, 2))
            h = 0.0016 * (1 - (2 * u) ** 2) * (1 - 0.7 * t) * (1 + 0.8 * fbm(t * 5, u * 3, seed, 2)) - 0.0003
            verts.append((x + rr * math.cos(a), y + rr * math.sin(a), z + h))
            cols.append(tuple(np.array(colour) * (1 + 0.45 * fbm(t * 4, u * 4, seed, 2))))
    for i in range(n):
        for k in range(8):
            a = i * 9 + k
            faces.append((a, a + 1, a + 10, a + 9))
    mesh_object("smear", verts, faces, M["sauce"], cols, 70)


def drops(x, y, z, n, spread, colour):
    for _ in range(n):
        s = 0.0008 + 0.003 * rnd.random() ** 2
        o = lathe("drop", [(0.001 * s, 0), (s, 0), (s * 0.8, s * 0.25), (0.001 * s, s * 0.36)], M["sauce"], 20, 0.0, 0, lambda *a: colour)
        place(o, (x + rnd.gauss(0, spread), y + rnd.gauss(0, spread), z))


LIGHTS = []


def candle(x, y, h=0.11, lit=False, z=0.0, stub=False, power=0.9):
    holder = [(0.001, 0.004), (0.036, 0.0), (0.040, 0.004), (0.038, 0.009), (0.017, 0.012), (0.0145, 0.024), (0.0165, 0.030), (0.001, 0.028)]
    place(lathe("holder", holder, M["brass"], 64), (x, y, z))
    r = 0.0115
    top = 0.028 + h
    prof = [(0.001, 0.028), (r, 0.029), (r, top - 0.003), (r * 1.03, top), (r * 0.86, top + 0.0012), (r * 0.6, top - 0.0035), (0.001, top - 0.0045)]
    wax = lambda i, rr, zz, q: (0.83, 0.70, 0.45)
    place(lathe("wax", prof, M["wax"], 48, 0.05 if stub else 0.015, x * 9, wax), (x, y, z))
    for k in range(5 if stub else 2):
        a = rnd.random() * 6.283
        ln = min(h, 0.012 + rnd.random() * (0.03 if stub else 0.045))
        path = [(x + r * math.cos(a), y + r * math.sin(a), z + top - ln * i / 8) for i in range(9)]
        rad = [0.0016, 0.0017, 0.0016, 0.0015, 0.0015, 0.0018, 0.0028, 0.0032, 0.0004]
        tube("drip", path, rad, rad, M["wax"], 12, lambda t, q: (0.83, 0.70, 0.45))
    if stub:
        pool = [(0.001, 0.0285), (0.026, 0.0283), (0.029, 0.0297), (0.022, 0.0315), (0.001, 0.0325)]
        place(lathe("pool", pool, M["wax"], 48, 0.22, y * 30, wax), (x, y, z))
    tube("wick", [(x, y, z + top - 0.005), (x + 0.001, y, z + top + 0.004), (x + 0.003, y, z + top + 0.007)], 0.0008, 0.0008, M["wick"], 8)
    if lit:
        fl = [(max(0.0003, 0.0058 * math.sin(math.pi * (i / 20)) ** 0.8 * (1 - 0.55 * i / 20)), 0.030 * i / 20) for i in range(21)]
        o = lathe("flame", fl, emission("flame", (1.0, 0.42, 0.07), 7), 32)
        place(o, (x + 0.002, y, z + top + 0.003))
        o.visible_shadow = False
        lamp = bpy.data.lights.new("candle", "POINT")
        lamp.energy, lamp.color, lamp.shadow_soft_size = power, (1.0, 0.50, 0.17), 0.009
        lo = bpy.data.objects.new("candle", lamp)
        lo.location = (x + 0.002, y, z + top + 0.048)
        COL.objects.link(lo)
        lo.visible_camera = False
        LIGHTS.append(lo)


# ---------------------------------------------------------------- the table in four states
def place_setting(state, sx, sy, facing, kind="oat", seed=1):
    """One cover. facing = +1 for the near side of the table, -1 for the far side."""
    f = facing
    turn = 0 if f > 0 else math.pi
    P = lambda dx, dy: (sx + dx * f, sy + dy * f)
    plate(sx, sy, 0.142, "moss", seed=seed)
    if state == "laid":
        plate(sx, sy, 0.096, kind, z=0.011, seed=seed + 1)
        napkin(*P(-0.235, 0.0), turn + 0.03)
        fork(*P(-0.232, 0.0), turn + math.pi / 2 + 0.02, z=0.012)
        knife(*P(0.188, -0.005), turn + math.pi / 2 - 0.015)
    elif state == "filled":
        plate(sx, sy, 0.096, kind, z=0.011, seed=seed + 1)
        for k, (dx, dy, a) in enumerate(((-0.006, 0.020, 0.18), (0.006, -0.014, -0.06))):
            leek(*P(dx, dy), turn + a, z=0.021, L=0.135, r=0.0145, seed=seed * 3 + k)
        citrus_half(*P(0.052, -0.050), 0.6, z=0.022, r=0.022, tilt=0.55)
        smear(*P(-0.004, 0.004), 0.0225, 0.052, turn + 3.3, turn + 5.2, 0.030, (0.20, 0.085, 0.010), seed=seed)
        drops(*P(-0.035, -0.040), 0.021, 9, 0.010, (0.20, 0.085, 0.010))
        napkin(*P(-0.235, -0.02), turn + 0.18)
        fork(*P(-0.19, 0.02), turn + math.pi / 2 + 0.24, z=0.012)
        knife(*P(0.19, 0.01), turn + math.pi / 2 - 0.2)
    else:
        plate(sx, sy, 0.096, kind, z=0.011, seed=seed + 1)  # pale plates keep the leftovers readable at night
        z = 0.0212
        smear(sx, sy, z, 0.038, 0.4 + seed, 3.2 + seed, 0.036, seed=seed)
        smear(sx + 0.008, sy - 0.006, z, 0.024, 3.9 + seed, 5.1 + seed, 0.012, seed=seed + 2)
        drops(sx, sy, z, 16, 0.035, (0.30, 0.06, 0.006))
        crumbs(sx, sy, 60, 0.038, z)
        leek(*P(-0.022, 0.040), turn + 0.9, z=z, L=0.045, r=0.011, seed=seed)
        if state == "eaten":
            fork(*P(-0.005, -0.012), turn + 0.55, z=0.032)
            knife(*P(0.016, -0.024), turn + 0.62, z=0.032)
            napkin(*P(-0.215, -0.01), turn + 0.5, crumpled=True)
        else:
            fork(*P(0.004, -0.004), turn + 0.02, z=0.023)
            knife(*P(0.016, -0.040), turn + 0.02, z=0.023)
            napkin(*P(-0.19, 0.05), turn - 0.8, crumpled=True)


def table(state):
    tablecloth()
    night = state in ("eaten", "crumbs")
    place_setting(state, -0.215, -0.235, 1, seed=1)
    place_setting(state, 0.230, 0.270, -1, seed=4)

    wine_glass(0.035, -0.135, {"laid": 0.0, "filled": 0.95, "eaten": 0.42, "crumbs": 0.04}[state])
    wine_glass(-0.015, 0.195, {"laid": 0.0, "filled": 0.9, "eaten": 0.55, "crumbs": 0.0}[state])
    tumbler(0.052, -0.245, {"laid": 0.0, "filled": 0.7, "eaten": 0.4, "crumbs": 0.2}[state])
    tumbler(-0.055, 0.290, {"laid": 0.0, "filled": 0.75, "eaten": 0.2, "crumbs": 0.5}[state])
    carafe(0.455, -0.075, {"laid": 0.9, "filled": 0.62, "eaten": 0.34, "crumbs": 0.14}[state])

    for i, (cx, cy) in enumerate(((-0.385, 0.165), (0.21, 0.005))):
        burnt = {"laid": 0.150, "filled": 0.120, "eaten": 0.055, "crumbs": 0.012}[state]
        candle(cx, cy, burnt - i * 0.008, lit=state != "laid", stub=state == "crumbs", power={"crumbs": 0.36, "eaten": 0.75}.get(state, 0.45))

    bx, by = -0.165, 0.095
    bo = outline_solid("board", [(math.copysign(abs(math.cos(t)) ** 0.35, math.cos(t)) * 0.175,
                                  math.copysign(abs(math.sin(t)) ** 0.35, math.sin(t)) * 0.095) for t in np.linspace(0, 6.283, 80)[:-1]], 0.022, M["board"])
    place(bo, (bx, by, 0.0), rz=0.14)
    top = 0.0222
    if state == "laid":
        loaf(bx - 0.012, by + 0.004, 0.14, z=top)
    elif state == "filled":
        loaf(bx - 0.06, by - 0.004, 0.14, z=top, a=0.095, cut=0.05)
        bread_slice(bx + 0.085, by + 0.028, 1.75, z=top + 0.001, seed=4)
        bread_slice(bx + 0.112, by + 0.004, 1.62, z=top + 0.010, seed=9, tilt=-0.10)
        crumbs(bx + 0.03, by, 90, 0.035, top, 1.8)
    else:
        loaf(bx - 0.082, by - 0.008, 0.14, z=top, a=0.078, cut=-0.02)
        if state == "eaten":
            bread_slice(bx + 0.075, by + 0.008, 1.3, z=top, seed=13, bite=True, L=0.12)
        crumbs(bx + 0.02, by, 260, 0.055, top, 1.7)

    butter(0.075, 0.075, -0.25, scooped=state != "laid")
    salt_bowl(0.172, 0.122)
    olive_bowl(0.305, -0.180, count={"laid": 17, "filled": 14, "eaten": 5, "crumbs": 0}[state])
    pear(-0.415, 0.315, -0.55, s=1.0)
    pear(-0.345, 0.385, 2.35, s=0.92)
    citrus_half(0.445, -0.285, 0.3, r=0.037, tilt=-0.12)
    if state in ("laid", "filled"):
        citrus_half(0.515, -0.225, 1.9, r=0.035, tilt=0.35)

    if state == "laid":
        flakes(0.165, 0.085, 0.001, 10, 0.014)
    if state == "filled":
        crumbs(-0.05, -0.05, 25, 0.08)
    if night:
        pits(0.385, -0.115 if state == "eaten" else -0.10, 0.0, 7 if state == "eaten" else 16)
        crumbs(-0.03, -0.01, 300 if state == "crumbs" else 140, 0.17, 0.001, 1.6)
        crumbs(-0.1, -0.22, 90, 0.07)
        flakes(0.14, 0.07, 0.001, 45, 0.035)
        drops(0.075, -0.175, 0.001, 9, 0.022, (0.14, 0.002, 0.012))
        ring = tube("winering", [(0.085 + 0.036 * math.cos(a), -0.185 + 0.036 * math.sin(a), 0.0002) for a in np.linspace(0.3, 4.9, 60)],
                    [0.0016 * abs(math.sin(i / 9)) + 0.0004 for i in range(60)], 0.0005, M["sauce"], 8, lambda t, q: (0.13, 0.006, 0.014))
        bowl(0.37, -0.11 if state == "eaten" else -0.095, 0.05, 0.022, "rust", seed=30)


# ---------------------------------------------------------------- light
def area(name, loc, target, size, power, colour, size_y=None, spread=None):
    l = bpy.data.lights.new(name, "AREA")
    l.shape = "RECTANGLE"
    l.size, l.size_y, l.energy, l.color = size, size_y or size, power, colour
    if spread:
        l.spread = spread
    o = bpy.data.objects.new(name, l)
    COL.objects.link(o)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    o.visible_camera = False
    return o


def sun(elev, azim, strength, colour, angle):
    l = bpy.data.lights.new("sun", "SUN")
    l.energy, l.color, l.angle = strength, colour, math.radians(angle)
    o = bpy.data.objects.new("sun", l)
    COL.objects.link(o)
    e, a = math.radians(elev), math.radians(azim)
    d = Vector((math.cos(e) * math.cos(a), math.cos(e) * math.sin(a), math.sin(e)))
    o.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()


def window_bars(elev, azim, dist=2.6):
    """Glazing bars outside the frame, so the low sun falls through a window."""
    e, a = math.radians(elev), math.radians(azim)
    d = Vector((math.cos(e) * math.cos(a), math.cos(e) * math.sin(a), math.sin(e)))
    side = Vector((-math.sin(a), math.cos(a), 0))
    up = d.cross(side).normalized()
    if up.z < 0:
        up = -up
    dark = M["wick"]
    q = d.to_track_quat("Z", "Y")
    for centre, w, h in [(side * s, 0.07, 3.0) for s in (-0.95, -0.22, 0.52)] + [(up * 0.36, 3.0, 0.06), (side * -1.55, 1.0, 3.0), (side * 1.45, 1.4, 3.0)]:
        me = bpy.data.meshes.new("bar")
        vs = [side * (sx * w / 2) + up * (sy * h / 2) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        me.from_pydata([tuple(v) for v in vs], [], [(0, 1, 2, 3)])
        me.materials.append(dark)
        o = bpy.data.objects.new("bar", me)
        COL.objects.link(o)
        o.location = d * dist + centre
        o.visible_camera = o.visible_glossy = o.visible_diffuse = False


def world(colour, strength):
    w = bpy.data.worlds.new("w")
    sc.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (*colour, 1)
    bg.inputs[1].default_value = strength


def light_table(state):
    """Late sun, low gold, blue dusk with candles, candles alone."""
    if state == "laid":
        sun(29, 152, 5.0, (1.0, 0.76, 0.50), 1.2)
        window_bars(29, 152)
        world((0.48, 0.58, 0.80), 0.55)
        area("sky", (0.9, 0.5, 1.1), (0, 0, 0), 0.9, 4.5, (0.72, 0.82, 1.0))
    elif state == "filled":
        sun(17, 168, 4.4, (1.0, 0.56, 0.24), 1.6)
        window_bars(17, 168)
        world((0.40, 0.40, 0.62), 0.42)
        area("sky", (0.8, 0.6, 1.0), (0, 0, 0), 0.9, 3.0, (0.62, 0.70, 1.0))
    elif state == "eaten":
        world((0.10, 0.16, 0.38), 0.34)
        area("dusk", (-1.1, 0.7, 0.8), (0, 0, 0), 0.8, 7.5, (0.35, 0.50, 1.0))
        area("room", (0.6, -0.9, 1.2), (0, 0, 0), 1.0, 5.8, (1.0, 0.66, 0.38))
    else:
        world((0.05, 0.06, 0.12), 0.25)
        area("room", (0.7, -0.6, 1.3), (0, 0, 0), 1.0, 4.6, (1.0, 0.62, 0.36))
        area("night", (-1.0, 0.8, 0.9), (0, 0, 0), 0.6, 2.2, (0.40, 0.52, 1.0))


def camera(pos, target, lens, fstop=None, focus=None, ortho=None, shift=(0, 0)):
    cam = bpy.data.cameras.new("c")
    o = bpy.data.objects.new("c", cam)
    COL.objects.link(o)
    sc.camera = o
    o.location = pos
    d = Vector(target) - Vector(pos)
    o.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    cam.lens, cam.sensor_width, cam.sensor_fit, cam.clip_start = lens, 36, "AUTO", 0.01
    cam.shift_x, cam.shift_y = shift
    if ortho:
        cam.type, cam.ortho_scale = "ORTHO", ortho
    if fstop:
        cam.dof.use_dof = True
        cam.dof.aperture_fstop = fstop
        cam.dof.focus_distance = (Vector(focus or target) - Vector(pos)).length
    return o


# ---------------------------------------------------------------- shots
def shot_table(state):
    table(state)
    light_table(state)
    aspect = A.w / A.h
    # straight down. Landscape frames 1.22 m across, portrait frames 1.02 m high
    span = 1.20 if aspect >= 1 else 1.06
    camera((0, -0.001, 3.0), (0, 0, 0), 36 * 3.0 / span, fstop=2.0, focus=(0, 0, 0.04))


def room_behind():
    """The rest of the dining room, far out of focus: a warm wall, two more tables, chairs."""
    wall = Mat("dimwall", Base_Color=(0.075, 0.040, 0.024, 1), Roughness=1.0)
    wall.set(Specular_IOR_Level=0.0)
    wall.link(wall.ramp(wall.noise(1.6, 5, 0.6), [(0.35, (0.045, 0.024, 0.015)), (0.65, (0.12, 0.062, 0.034))]), wall.b.inputs["Base Color"])
    box("back", 0, 2.7, 0.2, 9, 0.02, 5, wall.m, 0.001)
    box("floor", 0, 1.8, -0.78, 9, 2.6, 0.02, M["oak"], 0.001)
    for i, (x, y) in enumerate(((-0.78, 1.45), (0.55, 1.75))):
        before = set(COL.objects)
        chair(x - 0.05, y - 0.55, 0.25)
        chair(x + 0.45, y - 0.1, 1.7)
        box("t", x, y, 0.72, 0.8, 0.7, 0.04, M["oak"], 0.01)
        for o in set(COL.objects) - before:
            o.location.z -= 0.77
        flame = lathe("farflame", [(0.001, 0), (0.012, 0.015), (0.001, 0.045)], emission("far%d" % i, (1.0, 0.45, 0.10), 30), 12)
        place(flame, (x, y, 0.06))
        lamp = bpy.data.lights.new("farlamp", "POINT")
        lamp.energy, lamp.color = 1.8, (1.0, 0.52, 0.20)
        o = bpy.data.objects.new("farlamp", lamp)
        o.location = (x, y, 0.12)
        COL.objects.link(o)
    mats = [emission("bokeh%d" % i, c, k) for i, (c, k) in enumerate((((1.0, 0.45, 0.10), 4.0), ((1.0, 0.62, 0.25), 2.0), ((1.0, 0.28, 0.05), 1.4)))]
    spots = [(-0.66, 2.0, -0.20), (-0.42, 2.4, -0.45), (-0.24, 1.9, -0.30), (0.20, 2.3, -0.22), (0.62, 2.4, -0.20), (0.90, 2.2, -0.42), (-0.90, 2.5, -0.35), (0.02, 2.5, -0.50)]
    for i, p in enumerate(spots):
        o = lathe("bokeh", [(0.0001, -0.008), (0.007, -0.004), (0.008, 0.0), (0.007, 0.004), (0.0001, 0.008)], mats[i % 3], 12)
        place(o, p, scale=0.5 + 0.6 * rnd.random())
    area("wallwash", (-1.4, 1.2, 1.2), (0.2, 2.7, -0.3), 1.2, 6.0, (1.0, 0.58, 0.30))


def fade_far(start, end, floor):
    """Let the cloth fall into shade toward the far edge, so it meets the room softly."""
    g = M["cloth"].node_tree
    bsdf = next(n for n in g.nodes if n.type == "BSDF_PRINCIPLED")
    src = bsdf.inputs["Base Color"].links[0].from_socket
    tc, sep = g.nodes.new("ShaderNodeTexCoord"), g.nodes.new("ShaderNodeSeparateXYZ")
    ramp, mul = g.nodes.new("ShaderNodeMapRange"), g.nodes.new("ShaderNodeMix")
    ramp.interpolation_type = "SMOOTHSTEP"
    for i, v in zip((1, 2, 3, 4), (start, end, 1.0, floor)):
        ramp.inputs[i].default_value = v
    mul.data_type, mul.blend_type = "RGBA", "MULTIPLY"
    mul.inputs[0].default_value = 1.0
    g.links.new(tc.outputs["Object"], sep.inputs[0])
    g.links.new(sep.outputs["Y"], ramp.inputs[0])
    g.links.new(src, mul.inputs[6])
    g.links.new(ramp.outputs[0], mul.inputs[7])
    g.links.new(mul.outputs[2], bsdf.inputs["Base Color"])


def shot_hero(tall=False):
    fade_far(0.08, 0.40, 0.22)
    tablecloth(far=0.40)
    room_behind()
    wine_glass(0.085, 0.02, 0.85)
    bo = outline_solid("board", [(math.copysign(abs(math.cos(t)) ** 0.35, math.cos(t)) * 0.175,
                                  math.copysign(abs(math.sin(t)) ** 0.35, math.sin(t)) * 0.095) for t in np.linspace(0, 6.283, 80)[:-1]], 0.022, M["board"])
    place(bo, (-0.135, 0.125, 0.0), rz=0.22)
    loaf(-0.175, 0.13, 0.22, z=0.022, a=0.105, cut=0.25)
    bread_slice(-0.02, 0.075, 1.75, z=0.0235, seed=4)
    crumbs(-0.05, 0.10, 90, 0.04, 0.0225, 1.6)
    plate(0.04, -0.175, 0.125, "moss", seed=2)
    plate(0.04, -0.175, 0.086, "oat", z=0.011, seed=5)
    pear(0.04, -0.175, 0.5, z=0.020, lying=False)
    pear(0.175, 0.055, 2.4, s=0.9)
    butter(-0.155, -0.055, 0.35)
    olive_bowl(0.235, -0.085)
    salt_bowl(-0.03, -0.035)
    knife(-0.14, -0.17, 0.28)
    citrus_half(0.205, -0.245, 0.3, r=0.036, tilt=0.5)
    candle(0.292, 0.045, 0.082, lit=True, power=0.35)  # right of frame: the words sit on the left
    flakes(-0.09, -0.09, 0.001, 25, 0.02)
    sun(21, 148, 5.2, (1.0, 0.66, 0.34), 1.4)
    window_bars(21, 148)
    world((0.26, 0.31, 0.48), 0.42)
    # the soft lamps stay out of the glass: through water they read as white labels
    for lamp in (area("sky", (0.7, -0.3, 0.8), (0, 0, 0), 0.7, 2.6, (0.66, 0.76, 1.0)),
                 area("back", (0.35, 0.9, 0.45), (0, 0.1, 0.1), 0.35, 4.0, (1.0, 0.72, 0.45), size_y=0.9)):
        lamp.visible_transmission = False
    area("strip", (-0.75, 0.45, 0.30), (0.1, 0.05, 0.12), 0.05, 1.2, (0.60, 0.74, 1.0), size_y=0.7)
    if tall:
        camera((0.02, -1.34, 0.88), (0.02, -0.02, 0.070), 70, fstop=1.8, focus=(0.07, -0.02, 0.11), shift=(0, 0.16))
    else:
        camera((0.0, -1.16, 0.66), (0.0, 0.0, 0.070), 67, fstop=1.6, focus=(0.07, -0.01, 0.10), shift=(-0.045, 0.125))


def shot_macro():
    """Close on the glaze and the wine: low sun carries the red of the glass onto the linen."""
    tablecloth(size=(1.4, 1.2), step=0.0022)
    plate(-0.100, -0.005, 0.135, "moss", seed=2)
    plate(-0.100, -0.005, 0.092, "oat", z=0.011, seed=5)
    knife(-0.075, -0.020, 1.15, z=0.022)
    flakes(-0.10, 0.010, 0.0215, 16, 0.018, 0.0022)
    M["wine"] = glass("wine_lit", (0.66, 0.018, 0.035), ior=1.34, shadow=(0.78, 0.44, 0.34))  # paler on the cloth, as real wine casts
    wine_glass(0.078, 0.040, 0.95)
    crumbs(0.012, -0.11, 30, 0.028, 0.001)
    glint = area("focus", (0.068, -0.058, 0.09), (0.068, -0.058, 0.0), 0.014, 0.06, (1.0, 0.16, 0.10), size_y=0.05)
    glint.visible_glossy = glint.visible_transmission = False
    sun(49, 76, 4.4, (1.0, 0.64, 0.33), 4.0)
    world((0.20, 0.24, 0.40), 0.42)
    area("fill", (-0.5, -0.5, 0.5), (0, 0, 0), 0.6, 1.5, (0.80, 0.87, 1.0))
    camera((0.015, -0.52, 0.37), (0.004, -0.030, 0.042), 72, fstop=2.8, focus=(0.03, -0.02, 0.05))


def shot_fire():
    """Iron bars over embers: what the kitchen cooks on."""
    g = Mat("ember", Roughness=0.9)
    crack = g.node("TexVoronoi", feature="DISTANCE_TO_EDGE")
    g.link(g.coords(), crack.inputs["Vector"])
    crack.inputs["Scale"].default_value = 1.9
    glow = g.range(crack.outputs["Distance"], 0.0, 0.11, 1.0, 0.0)
    heat = g.range(g.noise(0.9, 4, 0.65), 0.45, 0.66, 0.0, 1.0)
    mul = g.node("Math", operation="MULTIPLY")
    g.link(glow, mul.inputs[0])
    g.link(heat, mul.inputs[1])
    flare = g.node("Math", operation="ADD")
    g.link(mul.outputs[0], flare.inputs[0])
    g.link(g.range(g.noise(2.6, 4), 0.56, 0.74, 0.0, 0.8), flare.inputs[1])
    hot = g.node("Math", operation="MULTIPLY")
    g.link(flare.outputs[0], hot.inputs[0])
    g.link(heat, hot.inputs[1])
    g.link(g.ramp(hot.outputs[0], [(0.0, (0, 0, 0)), (0.25, (0.25, 0.006, 0)), (0.6, (1.0, 0.09, 0.0)), (1.0, (1.0, 0.42, 0.04))]), g.b.inputs["Emission Color"])
    g.link(g.range(hot.outputs[0], 0, 1, 0.0, 11.0), g.b.inputs["Emission Strength"])
    g.link(g.ramp(g.noise(2.2, 8, 0.72), [(0.45, (0.006, 0.005, 0.004)), (0.58, (0.035, 0.030, 0.027)), (0.72, (0.30, 0.27, 0.24))]), g.b.inputs["Base Color"])
    g.bump(g.noise(5.5, 8, 0.7), 1.0, 0.012)
    lumps = []
    for k in range(9):
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1)
        for v in bm.verts:
            n = noise.noise(v.co * 1.2 + Vector((k * 5, 0, 0)))
            v.co *= 1 + 0.5 * n + 0.18 * noise.noise(v.co * 5 + Vector((k, 1, 2)))
        me = bpy.data.meshes.new("lump")
        bm.to_mesh(me)
        bm.free()
        me.materials.append(g.m)
        lumps.append(me)
    for _ in range(330):
        o = bpy.data.objects.new("coal", rnd.choice(lumps))
        COL.objects.link(o)
        s = rnd.uniform(0.020, 0.048)
        place(o, (rnd.uniform(-0.55, 0.55), rnd.uniform(-0.32, 0.55), rnd.uniform(-0.125, -0.07)), rz=rnd.random() * 6, rx=rnd.random() * 6,
              scale=(s * rnd.uniform(1, 1.9), s, s * rnd.uniform(0.6, 1.0)))
    for i in range(14):
        bx = -0.42 + i * 0.065
        tube("bar", [(bx, -0.34, 0.006), (bx + 0.002, 0.0, 0.007), (bx, 0.40, 0.006)], 0.0062, 0.0062, M["iron"], 16)
    for yy in (-0.24, 0.28):
        tube("rail", [(-0.5, yy, -0.004), (0.5, yy, -0.004)], 0.008, 0.008, M["iron"], 16)
    top = 0.013
    leek(-0.075, 0.035, 1.22, z=top, L=0.24, r=0.021, seed=2)
    leek(-0.020, 0.025, 1.30, z=top, L=0.23, r=0.019, seed=8)
    leek(0.032, 0.030, 1.17, z=top, L=0.22, r=0.018, seed=5)
    citrus_half(0.125, -0.045, 0.2, z=top - 0.003, r=0.040, tilt=0.12)
    citrus_half(0.165, 0.065, 2.0, z=top - 0.003, r=0.035, tilt=-0.18, orange=True)
    for o in [o for o in COL.objects if o.name.startswith("face")]:
        scorch(o)
    flakes(-0.02, 0.03, 0.046, 50, 0.035, 0.0032)
    # a small neutral lamp by the lens, so the cut ends keep their own colour over the embers
    area("cut", (-0.30, -0.45, 0.22), (-0.06, -0.07, 0.03), 0.12, 0.9, (0.82, 0.90, 1.0))
    ash = Mat("ash", Base_Color=(0.004, 0.003, 0.002, 1), Roughness=1.0)
    ash.set(Specular_IOR_Level=0.0)
    box("pit", 0, 0.1, -0.16, 1.6, 1.4, 0.02, ash.m, 0.001)
    world((0.02, 0.014, 0.012), 0.6)
    area("moon", (-0.8, 0.3, 0.6), (0, 0, 0), 0.5, 5.5, (0.62, 0.74, 1.0))
    area("glow", (0.0, 0.05, -0.02), (0.0, 0.05, 1.0), 0.6, 1.1, (1.0, 0.30, 0.04))
    area("warm", (0.6, -0.4, 0.5), (0, 0, 0), 0.3, 3.4, (1.0, 0.72, 0.48))
    camera((0.02, -0.56, 0.50), (0.02, 0.012, 0.0), 75, fstop=2.0, focus=(0.0, -0.02, 0.04))


def scorch(o):
    """Darken a cut face where it met the bars."""
    att = o.data.color_attributes["c"]
    vals = np.empty(len(att.data) * 4, dtype=np.float32)
    att.data.foreach_get("color", vals)
    vals = vals.reshape(-1, 4)
    for i, v in enumerate(o.data.vertices):
        p = v.co
        k = smooth((fbm(p.x, p.y, o.location.x, 55) - 0.02) * 2.6)
        # a few broken bar marks, uneven in width and strength
        u = p.x + p.y * 0.3 + 0.0022 * fbm(p.x, p.y, 4.0, 90, 2)
        bar = smooth(1 - abs((u % 0.027) - 0.0135) / (0.0032 + 0.0022 * noise.noise(Vector((p.x * 120, p.y * 120, 2)))))
        bar *= smooth(0.55 + 1.6 * fbm(p.x, p.y, o.location.y + 7, 60, 2))
        k = max(k * 0.85, bar * 0.85)
        vals[i, :3] = vals[i, :3] * (1 - k) + np.array((0.045, 0.014, 0.002)) * k
    att.data.foreach_set("color", vals.ravel())


# Table centres on the plan, in metres. The page reads the same numbers as percentages.
ROOM = (7.2, 4.8)
TABLES = [("1", -2.75, 1.45, "r", 2), ("2", -1.55, 1.45, "r", 2), ("3", -0.35, 1.45, "r", 2),
          ("4", -2.45, -0.05, "s", 4), ("5", -0.85, -0.05, "s", 4), ("6", 0.75, -0.05, "s", 4),
          ("7", -2.15, -1.60, "l", 6), ("8", 0.15, -1.60, "l", 8)]


def box(name, x, y, z, sx, sy, sz, mat, b=0.01, rz=0.0):
    vs = [(i * sx / 2, j * sy / 2, k * sz / 2) for k in (-1, 1) for j in (-1, 1) for i in (-1, 1)]
    fs = [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)]
    o = mesh_object(name, vs, fs, mat)
    place(o, (x, y, z), rz=rz)
    return bevel(o, b, 2)


def chair(x, y, rz):
    R = Matrix.Rotation(rz, 3, "Z")
    seat = [(0.155 * math.copysign(abs(math.cos(a)) ** 0.45, math.cos(a)), 0.150 * math.copysign(abs(math.sin(a)) ** 0.45, math.sin(a)))
            for a in np.linspace(0, 6.283, 48)[:-1]]
    place(outline_solid("seat", seat, 0.045, M["napkin"]), (x, y, 0.44), rz=rz)
    for lx, ly in ((-0.13, -0.13), (0.13, -0.13), (-0.13, 0.13), (0.13, 0.13)):
        p = R @ Vector((lx, ly, 0))
        tube("leg", [(x + p.x, y + p.y, 0.0), (x + p.x, y + p.y, 0.45)], 0.018, 0.018, M["handle"], 10)
    back = [R @ Vector((0.185 * math.sin(a), -0.10 - 0.125 * math.cos(a), 0)) for a in np.linspace(-1.45, 1.45, 24)]
    tube("back", [(x + p.x, y + p.y, 0.80) for p in back], 0.020, 0.030, M["board"], 12)
    for p in (back[0], back[-1]):
        tube("post", [(x + p.x, y + p.y, 0.0), (x + p.x, y + p.y, 0.80)], 0.016, 0.016, M["board"], 8)


def shot_room():
    """The dining room from above, at supper time."""
    for i in range(44):
        yy = -ROOM[1] / 2 + 0.055 + i * 0.11
        x = -ROOM[0] / 2 - rnd.random()
        while x < ROOM[0] / 2:
            ln = rnd.uniform(0.9, 2.2)
            x0, x1 = max(x, -ROOM[0] / 2), min(x + ln, ROOM[0] / 2)
            if x1 - x0 > 0.05:
                box("plank", (x0 + x1) / 2, yy, -0.02, x1 - x0 - 0.004, 0.106, 0.04, M["oak"], 0.002)
            x += ln
    plaster = Mat("plaster", Base_Color=(0.23, 0.15, 0.10, 1), Roughness=0.9)
    plaster.bump(plaster.noise(9, 6, 0.7), 0.6, 0.02)
    W, D = ROOM[0] / 2, ROOM[1] / 2
    outside = Mat("yard", Base_Color=(0.006, 0.0045, 0.004, 1), Roughness=1.0)
    outside.set(Specular_IOR_Level=0.0)
    box("yard", 0, 0, -0.2, 12, 9, 0.02, outside.m, 0.001)
    box("wall_n", 0, D + 0.09, 0.45, ROOM[0] + 0.36, 0.18, 0.9, plaster.m)
    box("wall_s", -0.8, -D - 0.09, 0.45, ROOM[0] - 1.24, 0.18, 0.9, plaster.m)
    box("wall_s2", W - 0.11, -D - 0.09, 0.45, 0.58, 0.18, 0.9, plaster.m)
    box("wall_w", -W - 0.09, 0, 0.45, 0.18, ROOM[1], 0.9, plaster.m)
    box("wall_e", W + 0.09, 0, 0.45, 0.18, ROOM[1], 0.9, plaster.m)
    # the open fire and the counter in front of it
    brick = Mat("brick")
    brick.link(brick.ramp(brick.noise(14, 5, 0.7), [(0.35, (0.10, 0.028, 0.014)), (0.65, (0.30, 0.095, 0.042))]), brick.b.inputs["Base Color"])
    brick.set(Roughness=0.8)
    brick.bump(brick.noise(60, 5, 0.7), 0.8, 0.01)
    for row in range(5):
        for k in range(11):
            yy = -0.75 + k * 0.23 + (0.11 if row % 2 else 0)
            if 0.0 < yy < 1.5 and row > 0:
                box("brick", W - 0.09, yy, 0.05 + row * 0.11, 0.16, 0.215, 0.10, brick.m, 0.008)
                continue
            box("brick", W - 0.09, yy, 0.05 + row * 0.11, 0.16, 0.215, 0.10, brick.m, 0.008)
    box("hearth", W - 0.47, 0.8, 0.22, 0.62, 1.5, 0.44, brick.m, 0.012)
    ember = emission("coal_glow", (1.0, 0.16, 0.012), 7.0)
    dark = emission("coal_dim", (0.55, 0.035, 0.0), 1.4)
    for _ in range(240):
        box("coal", W - 0.47 + rnd.uniform(-0.2, 0.2), 0.8 + rnd.uniform(-0.55, 0.55), 0.45 + rnd.random() * 0.03, rnd.uniform(0.03, 0.08), rnd.uniform(0.025, 0.06), 0.035,
            ember if rnd.random() < 0.3 else dark if rnd.random() < 0.5 else M["iron"], 0.008, rnd.random() * 3)
    for i in range(12):
        box("grill", W - 0.47, 0.18 + i * 0.112, 0.53, 0.55, 0.014, 0.012, M["iron"], 0.003)
    box("counter", 2.15, 0.45, 0.50, 0.55, 2.6, 0.08, M["board"], 0.02)
    box("counter_base", 2.2, 0.45, 0.23, 0.36, 2.45, 0.46, M["handle"], 0.015)
    for k in range(4):
        x, y = 1.62, -0.55 + k * 0.62
        lathe_o = lathe("stool", [(0.001, 0), (0.17, 0), (0.175, 0.03), (0.001, 0.05)], M["handle"], 40)
        place(lathe_o, (x, y, 0.55))
        tube("post", [(x, y, 0), (x, y, 0.56)], 0.03, 0.03, M["iron"], 12)
        plate(2.06, y, 0.11, "moss", z=0.54, seed=k)
    for k in range(6):
        bowl(2.3, -0.65 + k * 0.42, 0.075, 0.06, ("oat", "rust", "moss")[k % 3], 0.54, seed=k)

    linen_top = M["cloth"]
    for tid, x, y, shape, seats in TABLES:
        if shape == "r":
            o = lathe("top", [(0.001, 0.70), (0.34, 0.70), (0.355, 0.715), (0.345, 0.735), (0.001, 0.735)], linen_top, 64)
            place(o, (x, y, 0))
            tube("post", [(x, y, 0), (x, y, 0.71)], 0.04, 0.04, M["iron"], 12)
            spots = [(0, -0.50, 0), (0, 0.50, math.pi)]
            settings = [(-0.19, 0), (0.19, 0)]
        else:
            w = {"s": 0.86, "l": 1.75 if seats == 8 else 1.40}[shape]
            d = 0.82 if shape == "s" else 0.90
            box("top", x, y, 0.72, w, d, 0.05, linen_top, 0.012)
            for lx in (-1, 1):
                for ly in (-1, 1):
                    tube("leg", [(x + lx * (w / 2 - 0.07), y + ly * (d / 2 - 0.07), 0), (x + lx * (w / 2 - 0.07), y + ly * (d / 2 - 0.07), 0.71)], 0.028, 0.028, M["handle"], 10)
            per = {4: 2, 6: 3, 8: 3}[seats]
            xs = [-(w / 2) + w * (k + 0.5) / per for k in range(per)]
            spots = [(u, -d / 2 - 0.17, 0) for u in xs] + [(u, d / 2 + 0.17, math.pi) for u in xs]
            settings = [(u, -d / 2 + 0.17) for u in xs] + [(u, d / 2 - 0.17) for u in xs]
            if seats == 8:
                spots += [(-w / 2 - 0.19, 0, -math.pi / 2), (w / 2 + 0.19, 0, math.pi / 2)]
                settings += [(-w / 2 + 0.17, 0), (w / 2 - 0.17, 0)]
        for dx, dy, a in spots:
            chair(x + dx, y + dy, a)
        for i, (dx, dy) in enumerate(settings):
            plate(x + dx, y + dy, 0.115, "moss" if i % 2 else "oat", z=0.746, seed=i)
            lathe_o = lathe("g", [(0.001, 0), (0.034, 0), (0.004, 0.006), (0.004, 0.08), (0.045, 0.13), (0.036, 0.20)], M["glass"], 24, cap_end=False)
            place(lathe_o, (x + dx + 0.10, y + dy * 0.45, 0.746))
        flame = lathe("f", [(0.001, 0), (0.016, 0.02), (0.001, 0.06)], emission("fl", (1.0, 0.45, 0.08), 22), 16)
        place(flame, (x, y, 0.84))
        lathe_o = lathe("stick", [(0.001, 0), (0.045, 0), (0.018, 0.02), (0.015, 0.09), (0.001, 0.09)], M["brass"], 24)
        place(lathe_o, (x, y, 0.746))
        lamp = bpy.data.lights.new("cl", "POINT")
        lamp.energy, lamp.color, lamp.shadow_soft_size = 7.0, (1.0, 0.52, 0.20), 0.04
        o = bpy.data.objects.new("cl", lamp)
        o.location = (x, y, 0.95)
        o.visible_camera = False
        COL.objects.link(o)
    world((0.05, 0.07, 0.13), 0.7)
    area("evening", (-4.0, 2.0, 4.5), (0, 0, 0), 2.5, 190, (0.55, 0.68, 1.0))
    area("room", (2.0, -2.5, 4.0), (0, 0, 0), 3.0, 120, (1.0, 0.70, 0.46))
    area("hearthlight", (3.0, 0.8, 1.2), (1.5, 0.6, 0.2), 0.9, 30, (1.0, 0.32, 0.06))
    camera((0, 0, 10), (0, 0, 0), 50, ortho=ROOM[0] + 0.36)


# ---------------------------------------------------------------- render
def main():
    materials()
    s = A.shot
    if s in ("laid", "filled", "eaten", "crumbs"):
        shot_table(s)
    elif s == "hero":
        shot_hero()
    elif s == "hero_tall":
        shot_hero(tall=True)
    else:
        {"macro": shot_macro, "fire": shot_fire, "room": shot_room}[s]()
    sc.render.engine = "CYCLES"
    c = sc.cycles
    c.device, c.samples, c.use_adaptive_sampling, c.adaptive_threshold = "CPU", A.spp, True, 0.015
    c.use_denoising, c.denoiser = True, "OPENIMAGEDENOISE"
    c.max_bounces, c.glossy_bounces, c.transmission_bounces, c.transparent_max_bounces = 10, 5, 10, 12
    c.caustics_reflective = c.caustics_refractive = False
    c.sample_clamp_indirect = 5
    sc.render.resolution_x, sc.render.resolution_y = A.w, A.h
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.exposure = {"crumbs": 0.65, "eaten": 0.2}.get(s, 0.0)
    try:
        sc.view_settings.look = "AgX - Medium High Contrast"
    except TypeError as e:
        print(e)
    os.makedirs(A.out, exist_ok=True)
    sc.render.image_settings.file_format = "PNG"
    sc.render.filepath = os.path.abspath(os.path.join(A.out, s + ".png"))
    bpy.ops.render.render(write_still=True)


main()
