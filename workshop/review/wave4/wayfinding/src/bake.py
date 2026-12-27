"""Bakes the sprites the five pieces use. usage: python bake.py <what ...>  (pencil rule pins stitch paper)
Writes straight into the piece folders."""
import sys, os, math, json, io
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(HERE, '../../../../../plugins/valyrian-design/skills/design-pieces/assets')
WHAT = sys.argv[1:]
src = open(os.path.join(HERE, 'render.py')).read()
helpers = src[src.index('def P('):src.index('# ---------------------------------------------------------------- menu')]
import bpy, random
from mathutils import Vector
from PIL import Image
TMP = os.environ.get('TMPDIR', '/tmp')

def setup(w, h, scale, spp=48):
    global W, H, sc, co
    W, H = w, h
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; c = sc.cycles; c.device = 'CPU'; c.samples = spp
    c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 5
    sc.render.resolution_x = round(w * scale); sc.render.resolution_y = round(h * scale)
    sc.render.film_transparent = True; sc.view_settings.view_transform = 'Standard'
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = max(w, h) / 100
    co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; co.location = (0, 0, 30)

def catcher():
    s = max(W, H) / 100
    o = add('floor', [(-s, -s, 0), (s, -s, 0), (s, s, 0), (-s, s, 0)], [[0, 1, 2, 3]], mat('f', '#888888'))
    o.is_shadow_catcher = True

def shoot(path, q=86):
    png = os.path.join(TMP, 'bake.png'); sc.render.filepath = png; bpy.ops.render.render(write_still=True)
    im = Image.open(png).convert('RGBA'); px = np.array(im).astype(float)
    # the catcher leaves a faint veil over the whole frame: take it off so no rectangle shows on the page
    edge = np.concatenate([px[:, :3, 3].ravel(), px[:, -3:, 3].ravel()]); veil = min(34, np.percentile(edge, 60) + 7)
    dark = px[..., :3].max(-1) < 12
    px[..., 3] = np.where(dark, np.clip((px[..., 3] - veil) / (255 - veil) * 255, 0, 255), px[..., 3])
    im = Image.fromarray(px.astype(np.uint8)); out = os.path.join(ASSETS, path)
    im.save(out, 'WEBP', quality=q, method=6, alpha_quality=92); print(path, im.size, os.path.getsize(out) // 1024, 'KB')

exec(helpers)

def tileable(n, m, freqs, seed):
    """Periodic value noise, n rows by m columns. freqs: [(fx, fy, amp)] in cycles per tile."""
    r = np.random.default_rng(seed); out = np.zeros((n, m))
    for fx, fy, a in freqs:
        g = r.random((fy, fx))
        x = np.arange(m) / m * fx; y = np.arange(n) / n * fy
        xi = x.astype(int); yi = y.astype(int); u = x - xi; v = y - yi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v)
        a0 = g[np.ix_(yi % fy, xi % fx)]; a1 = g[np.ix_(yi % fy, (xi + 1) % fx)]; b0 = g[np.ix_((yi + 1) % fy, xi % fx)]; b1 = g[np.ix_((yi + 1) % fy, (xi + 1) % fx)]
        out += a * ((a0 * (1 - u) + a1 * u) * (1 - v)[:, None] + (b0 * (1 - u) + b1 * u) * v[:, None])
    return out / sum(f[2] for f in freqs)

# -------- paper grain: black and white specks with alpha, lays over any paper colour
def paper():
    n = 256
    h = tileable(n, n, [(96, 96, .5), (192, 192, .35), (40, 40, .15)], 3)
    lit = (h - np.roll(np.roll(h, 2, 0), 2, 1))
    lit /= np.abs(lit).max()
    rgba = np.zeros((n, n, 4), np.uint8); rgba[..., :3] = np.where(lit[..., None] > 0, 255, 60); rgba[..., 3] = (np.abs(lit) * 15).astype(np.uint8)
    im = Image.fromarray(rgba)
    for d in ('fold-menu', 'proof-search', 'time-rule', 'stitch-contents'):
        im.save(f'{ASSETS}/{d}/paper.webp', 'WEBP', quality=70, method=6, alpha_quality=60)
    print('paper', os.path.getsize(f'{ASSETS}/fold-menu/paper.webp') // 1024, 'KB')

# -------- the pencil
def pencil_():
    env = {}
    body = src[src.index('def pencil('):src.index('def scene_search')]
    setup(84, 600, 2); exec(body, globals())
    catcher(); pencil(34, 578, 34, 18, .14, r=15); light(132, 38, 2.4, 7, amb=.6)
    shoot('proof-search/pencil.webp', 88)

# -------- the boxwood rule: wood painted in numpy (grain, pores, wear), laid on a bevelled bar
def wood_texture(path, n=200, m=2400):
    r = np.random.default_rng(5)
    warp = tileable(n, m, [(3, 3, 1), (9, 5, .4)], 11) - .5
    y = np.arange(n)[:, None] / n + warp * .20
    rings = np.zeros((n, m))
    for k, a in ((9, .55), (23, .3), (57, .15)):
        rings += a * np.abs(np.sin(y * k * math.pi + tileable(n, m, [(4, 4, 1)], k) * 2.2)) ** .35
    fine = tileable(n, m, [(60, 100, 1), (150, 200, .6)], 2)
    base = np.array([184., 146., 101.]); dark = np.array([121., 86., 55.]); pale = np.array([201., 168., 124.])
    t = np.clip((rings - .55) * 1.9, 0, 1)[..., None]
    col = dark * (1 - t) + base * t
    cloud = tileable(n, m, [(6, 2, 1), (17, 4, .5)], 8)[..., None]
    col = col + (pale - base) * np.clip((cloud - .5) * 3, -1, 1) + (fine[..., None] - .5) * 26
    pores = (tileable(n, m, [(700, 190, 1)], 4) > .77) & (tileable(n, m, [(30, 30, 1)], 6) > .42)
    col[pores] *= .80
    # handling: grubby, rubbed edges and a few scratches
    edge = np.minimum(np.arange(n), n - 1 - np.arange(n))[:, None] / n
    grime = np.clip(1 - edge / .14, 0, 1) * (.4 + 1.2 * tileable(n, m, [(40, 6, 1), (130, 20, .6)], 9))
    col *= (1 - .30 * np.clip(grime, 0, 1))[..., None]
    img = Image.fromarray(np.clip(col, 0, 255).astype(np.uint8))
    from PIL import ImageDraw
    over = Image.new('RGBA', img.size); d = ImageDraw.Draw(over)
    for _ in range(90):
        x, yy = r.integers(0, m), r.integers(6, n - 6); L = r.integers(6, 90); a = r.uniform(-.22, .22)
        d.line([(x, yy), (x + L, yy + L * a)], fill=(238, 214, 178, int(r.integers(40, 110))) if r.random() < .6 else (70, 46, 28, int(r.integers(40, 120))), width=1)
    img.paste(over, (0, 0), over); img.save(path)

def image_mat(path, rough=.5, bump=.0016):
    m = bpy.data.materials.new('img'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = rough; b.inputs['Specular IOR Level'].default_value = .35
    x = t.nodes.new('ShaderNodeTexImage'); x.image = bpy.data.images.load(path); x.extension = 'REPEAT'
    t.links.new(x.outputs[0], b.inputs['Base Color'])
    bp = t.nodes.new('ShaderNodeBump'); bp.inputs['Distance'].default_value = bump; t.links.new(x.outputs[0], bp.inputs['Height']); t.links.new(bp.outputs[0], b.inputs['Normal'])
    return m

def uv_planar(o, fn):
    uv = o.data.uv_layers.new()
    for p in o.data.polygons:
        for li in p.loop_indices:
            v = o.data.vertices[o.data.loops[li].vertex_index].co; uv.data[li].uv = fn(v)

def rule():
    tex = os.path.join(TMP, 'wood.png'); wood_texture(tex)
    # horizontal strip, 1200 by 112 css px, seamless left to right: the bar runs past both sides of the picture
    for name, w, h, vert in (('time-rule/wood-h.webp', 1200, 140, False), ('time-rule/wood-v.webp', 100, 1200, True)):
        setup(w, h, 1.5 if not vert else 1.5)
        catcher()
        if vert:
            o = slab(18, -60, 64, h + 120, .02, .2, image_mat(tex), r=3, bevel=.022)
            uv_planar(o, lambda v: (-(v.y) / 12.0, (v.x + .32) / .64))
        else:
            o = slab(-60, 14, w + 120, 112, .02, .24, image_mat(tex), r=3, bevel=.024)
            uv_planar(o, lambda v: (v.x / 12.0 + .5, (v.y + .56) / 1.12))
        light(118, 34, 2.7, 6, col=(1, .93, .82), amb=.5)
        shoot(name, 80)
    # brass end cap
    setup(76, 164, 2); catcher()
    brass = mat('br', '#c9a35a', rough=.36, metal=1, bump=.0016, scale=34, var=.34); steel = mat('st', '#b9bcc0', rough=.34, metal=1)
    slab(13, 14, 34, 122, .015, .29, brass, r=3, bevel=.02)
    for y in (32, 118):
        dome(30, y, 6.5, 3.5, .29, steel); slab(25, y - 1, 10, 2, .318, .329, mat('slot', '#33322f', rough=.6), r=.8, bevel=0)
    light(118, 34, 2.7, 6, col=(1, .93, .82), amb=.5); shoot('time-rule/cap.webp', 88)

# -------- heads of pins
def pins():
    for name, col, metal, rough in (('time-rule/pin.webp', '#cda85c', 1, .28), ('relief-map/pin-on.webp', '#b23520', 0, .2), ('relief-map/pin.webp', '#1f2b36', 0, .2)):
        setup(64, 64, 3); catcher()
        if 'time' not in name:
            tube([P(20, 30, 0), P(20, 25, .14)], [.012, .016], mat('st', '#c9ccd0', rough=.25, metal=1), seg=10)
            dome(20, 23, 11, 10, .13, mat('h', col, rough=rough, metal=metal))
        else:
            dome(24, 24, 11, 8, .02, mat('h', col, rough=rough, metal=metal, bump=.001, scale=50, var=.2))
        light(135, 36, 2.8, 8, amb=.55); shoot(name, 90)

# -------- one stitch, the two pricked holes, and a fine needle
def stitch_():
    def thread_mat(): return mat('th', '#a02a1f', rough=.68, bump=.002, scale=220, var=.16)
    setup(24, 40, 4, 64); catcher(); m = thread_mat()
    dark = mat('h', '#5a4838', rough=.9)
    for y in (7, 33):
        dome(12 + (2 if y > 20 else -2), y, 2.6, .2, .001, dark)
    # two plies lying flat, twisted slowly, sunk into the paper at both ends
    A, B = Vector(P(10, 7, 0)), Vector(P(14, 33, 0)); d = B - A; s = d.cross(Vector((0, 0, 1))).normalized()
    for k in range(4):
        pts = []; rad = []
        for i in range(90):
            t = i / 89; q = t * 4.2 + k * math.pi / 2; lift = min(1, math.sin(math.pi * t) * 2.6) ** .7; spread = .35 + .65 * min(1, math.sin(math.pi * t) * 1.8)
            pts.append(A + d * t + s * ((k - 1.5) * .0112 * spread + math.cos(q) * .0028) + Vector((0, 0, -.01 + lift * .02 + math.sin(q) * .003)))
            rad.append(.0102 * (.6 + .4 * min(1, math.sin(math.pi * t) * 4)))
        tube(pts, rad, m, seg=10)
    light(132, 40, 2.6, 22, col=(1, .94, .86), amb=.62); shoot('stitch-contents/stitch.webp', 90)
    setup(24, 40, 4, 32); catcher()
    for y, x in ((7, 10), (33, 14)):
        dome(x, y, 2.1, .2, .001, mat('h2', '#7d6a55', rough=.9))
    light(132, 40, 2.6, 22, amb=.62); shoot('stitch-contents/holes.webp', 90)
    setup(110, 56, 3, 64); catcher(); steel = mat('st', '#d8dbe0', rough=.24, metal=1)
    a, b = P(8, 14, .06), P(100, 44, .045); d = b - a
    ts = np.linspace(.12, 1, 40); tube([a + d * float(t) for t in ts], [.0135 * min(1, (1 - float(t)) * 4 + .04) for t in ts], steel)
    s = d.cross(Vector((0, 0, 1))).normalized(); e = d * .125
    for sign in (1, -1):
        tube([a + e * float(t) + s * (sign * .02 * math.sin(math.pi * min(.93, .07 + float(t) * .86))) for t in np.linspace(0, 1, 20)], [.006] * 20, steel, seg=8)
    # the working thread through the eye
    m = thread_mat()
    pts = [a + e * .55 + Vector((-.12 * t + .04 * math.sin(t * 5), .02 * math.sin(t * 7) + .02 * t, -.04 * min(1, t * 2))) for t in np.linspace(0, 1, 30)]
    tube(pts, [.009] * 30, m, seg=10)
    light(120, 30, 2.8, 18, col=(1, .95, .9), amb=.55)
    al = bpy.data.lights.new('strip', 'AREA'); al.shape = 'RECTANGLE'; al.size = 3; al.size_y = .12; al.energy = 14; ao = bpy.data.objects.new('strip', al); sc.collection.objects.link(ao); ao.location = (.2, .35, .5); ao.rotation_euler = (math.radians(-35), 0, math.radians(-18)); ao.visible_camera = False
    shoot('stitch-contents/needle.webp', 90)

for w in WHAT:
    {'paper': paper, 'pencil': pencil_, 'rule': rule, 'pins': pins, 'stitch': stitch_}[w]()
