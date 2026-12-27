"""Carves your own relief: a limewood island on a painted sea, seen from straight above.

  python make-relief.py --heights island.png            a grey picture: black is sea, white the highest ground
  python make-relief.py --contours island.json          contour lines (format below)
  python make-relief.py                                  the sample island

  options: --out relief.webp  --width 1600  --samples 48  --rise 1.0 (taller or flatter)

Needs Blender as a Python module and two libraries:  pip install bpy numpy pillow

Because the camera looks straight down, a place at (x, y), as fractions of the height map from its left and top,
is at exactly (x, y) on the picture. Give those numbers to relief-map as the place's x and y.

Contour file: {"ratio": 1.333, "lines": [{"height": 0, "points": [[0.2, 0.3], [0.4, 0.25], ...]}, ...]}
  height 0 lines are coast and must be closed (the last point joins the first). Any other heights may be open or
  closed, in any unit. A line with a single point is a summit. Keep the coast clear of the edges.
"""
import argparse, json, math, os, sys
import numpy as np
from PIL import Image

def noise(X, Y, f, seed):
    r = np.random.default_rng(seed).random((256, 256))
    x, y = X * f, Y * f; xi, yi = np.floor(x).astype(int), np.floor(y).astype(int); u, v = x - xi, y - yi
    u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v)
    g = lambda i, j: r[i % 256, j % 256]
    return (g(xi, yi) * (1 - u) + g(xi + 1, yi) * u) * (1 - v) + (g(xi, yi + 1) * (1 - u) + g(xi + 1, yi + 1) * u) * v

def fbm(X, Y, f, seed, n=4):
    return sum(noise(X, Y, f * 2 ** k, seed + k) / 2 ** k for k in range(n)) / sum(1 / 2 ** k for k in range(n))

def blur(a, r):
    """Gaussian blur of radius r pixels, edges held."""
    if r < .5: return a
    k = np.exp(-.5 * (np.arange(-int(3 * r), int(3 * r) + 1) / r) ** 2); k /= k.sum(); p = len(k) // 2
    for axis in (0, 1):
        pad = np.pad(a, [(p, p) if i == axis else (0, 0) for i in range(2)], mode='edge')
        a = sum(w * np.take(pad, range(i, i + a.shape[axis]), axis=axis) for i, w in enumerate(k))
    return a

def sample(nx, ny):
    """An invented island: a long ridge running to the north east, a hooked headland, a south bay and two islets."""
    X, Y = np.meshgrid(np.linspace(0, 4 / 3, nx), np.linspace(0, 1, ny))
    wx = X + (fbm(X, Y, 5, 21) - .5) * .11; wy = Y + (fbm(X, Y, 5, 37) - .5) * .11
    def blob(cx, cy, a, b, turn):
        c, s = math.cos(turn), math.sin(turn); u = (wx - cx) * c + (wy - cy) * s; v = -(wx - cx) * s + (wy - cy) * c
        return 1 - np.sqrt((u / a) ** 2 + (v / b) ** 2)
    body = np.maximum.reduce([blob(.52, .60, .34, .17, -.28), blob(.80, .46, .25, .17, -.55), blob(.34, .66, .18, .12, .25),
                              blob(.93, .27, .075, .15, .5), blob(1.02, .19, .11, .045, -.1)])
    body = np.minimum(body, -blob(.66, .83, .13, .15, .15) + .02)
    islets = np.maximum.reduce([blob(1.13, .74, .055, .038, -.5), blob(.17, .36, .045, .032, .3)])
    land = np.maximum(body, islets * .7)
    shore = np.clip(land * 2.1, 0, 1) ** .9
    peak = lambda cx, cy, r, h: h * np.exp(-(((wx - cx) / r) ** 2 + ((wy - cy) / r) ** 2))
    ridge = 1 - np.abs(fbm(wx, wy, 6, 71) * 2 - 1)
    h = shore * (.08 + peak(.82, .43, .11, .80) + peak(.64, .54, .09, .34) + peak(.37, .63, .10, .46) + peak(.93, .28, .05, .20) + .50 * (fbm(wx, wy, 9, 71, 3) - .42) * np.clip(land * 3, 0, 1) + .14 * (ridge - .6))
    for x0, y0, x1, y1 in ((.70, .40, .56, .76), (.76, .56, .96, .60), (.48, .50, .44, .72), (.30, .56, .18, .72)):   # four valleys
        t = np.clip(((wx - x0) * (x1 - x0) + (wy - y0) * (y1 - y0)) / ((x1 - x0) ** 2 + (y1 - y0) ** 2), 0, 1)
        d = np.hypot(wx - x0 - t * (x1 - x0), wy - y0 - t * (y1 - y0))
        h = h * (1 - .62 * np.exp(-(d / (.012 + .022 * t)) ** 2) * np.clip(t * 3, 0, 1))
    return np.where(land > 0, np.clip(h, .025, None), 0)

def from_contours(path, nx):
    d = json.load(open(path)); ratio = d.get('ratio', 4 / 3); ny = round(nx / ratio)
    top = max(l['height'] for l in d['lines']) or 1
    def solve(w, h):
        px, py = np.meshgrid((np.arange(w) + .5) / w, (np.arange(h) + .5) / h)
        land = np.zeros((h, w), bool); fixed = np.zeros((h, w), bool); val = np.zeros((h, w))
        for line in d['lines']:
            p = np.array(line['points'], float); coast = line['height'] == 0
            if coast:                                   # even and odd crossings tell inside from outside
                inside = np.zeros((h, w), bool)
                for (x1, y1), (x2, y2) in zip(p, np.roll(p, -1, 0)):
                    if y1 != y2: inside ^= ((y1 > py) != (y2 > py)) & (px < x1 + (py - y1) / (y2 - y1) * (x2 - x1))
                land ^= inside
            pts = p if len(p) == 1 else np.concatenate([p, p[:1]]) if coast or line.get('closed') else p
            for a, b in zip(pts, pts[1:] if len(pts) > 1 else pts):
                n = int(max(abs(b - a) * (w, h))) + 2
                for t in np.linspace(0, 1, n):
                    x, y = a + (b - a) * t; i, j = min(w - 1, max(0, int(x * w))), min(h - 1, max(0, int(y * h)))
                    fixed[j, i] = True; val[j, i] = line['height'] / top
        return land, fixed, val
    z = None
    for w in (nx // 8, nx // 4, nx // 2, nx):
        h = round(w / ratio); land, fixed, val = solve(w, h)
        z = np.zeros((h, w)) if z is None else np.array(Image.fromarray(z.astype(np.float32)).resize((w, h), Image.BILINEAR), float)
        for _ in range(600):
            z = np.where(fixed, val, z)
            pad = np.pad(z, 1, mode='edge'); z = (pad[:-2, 1:-1] + pad[2:, 1:-1] + pad[1:-1, :-2] + pad[1:-1, 2:]) / 4
            z = np.where(land, z, 0)
    z = np.where(fixed & land, val, z)
    return np.where(land, np.clip(z, .025, None), 0)

def gouges(X, Y, size, seed):
    """Shallow scoops left by a gouge: one to a cell, longer than wide."""
    r = np.random.default_rng(seed).random((256, 256, 2))
    u = (X * .77 + Y * .64) / (size * 2.6); v = (-X * .64 + Y * .77) / size
    ui, vi = np.floor(u).astype(int), np.floor(v).astype(int); best = np.full(X.shape, 9.0)
    for di in (-1, 0, 1):
        for dj in (-1, 0, 1):
            i, j = ui + di, vi + dj; c = r[i % 256, j % 256]
            best = np.minimum(best, (u - i - c[..., 0]) ** 2 + (v - j - c[..., 1]) ** 2)
    return np.clip(best, 0, 1)

def carve(height, out, width, samples, rise):
    import bpy
    ny, nx = height.shape; ratio = nx / ny
    X, Y = np.meshgrid(np.linspace(0, ratio, nx), np.linspace(0, 1, ny))     # one unit is the height of the board
    land = height > 0
    soft = blur(height, nx / 600)
    near = blur(land.astype(float), nx / 55); tight = blur(land.astype(float), nx / 300)
    W = 10 * ratio; z = np.zeros_like(height)
    marks = gouges(X, Y, .018, 5) * (.6 + fbm(X, Y, 9, 44))
    z[:] = np.where(land, .07 + soft * 1.25 * rise + marks * .040, .0)
    z = np.where(land, z, (noise(X * 9, Y * 60, 1, 3) - .5) * .006)           # brush strokes in the paint
    # limewood: growth rings that move with the height, as they do when a block is cut into
    warp = fbm(X, Y, 3, 8) * .10
    ring = np.abs(np.sin((Y + warp - soft * .32 + X * .10) * math.pi * 26)) ** 9
    fleck = noise(X * 120, Y * 620, 1, 12)
    lin = lambda h: np.array([(int(h[i:i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5)])
    wood = lin('#dcb782') * (1 - .60 * ring[..., None]) + lin('#a97c4a') * (.60 * ring[..., None])
    wood = wood * (1 + (fleck - .5) * .16)[..., None] * (.93 + .14 * fbm(X, Y, 7, 15))[..., None]
    wood = wood * (1 + np.clip(soft, 0, 1) * .10)[..., None]
    paint = lin('#5f8791') * (.96 + .08 * fbm(X * 3, Y, 6, 30))[..., None]
    shallows = np.clip(near * 2.1, 0, 1)[..., None]
    paint = paint * (1 - shallows * .55) + lin('#2f525c') * shallows * .55
    col = np.where(land[..., None], wood * (.80 + .20 * np.clip(tight * 1.4 - .35, 0, 1))[..., None], paint)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; c = sc.cycles; c.device = 'CPU'; c.samples = samples; c.use_denoising = True; c.max_bounces = 4
    sc.render.resolution_x = width; sc.render.resolution_y = round(width / ratio); sc.view_settings.view_transform = 'Standard'
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = max(W, 10)
    co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; co.location = (W / 2, 5, 30)
    verts = np.stack([X * 10, (1 - Y) * 10, z], -1).reshape(-1, 3)
    idx = np.arange(nx * ny).reshape(ny, nx)
    faces = np.stack([idx[:-1, :-1], idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:]], -1).reshape(-1, 4)
    me = bpy.data.meshes.new('relief'); me.from_pydata(verts.tolist(), [], faces.tolist()); me.update()
    for p in me.polygons: p.use_smooth = True
    ca = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT')
    ca.data.foreach_set('color', np.concatenate([col, np.ones((ny, nx, 1))], -1).astype(np.float32).ravel())
    m = bpy.data.materials.new('m'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = .46; b.inputs['Specular IOR Level'].default_value = .25
    at = t.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'col'; t.links.new(at.outputs['Color'], b.inputs['Base Color'])
    geo = t.nodes.new('ShaderNodeNewGeometry'); nz = t.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 34; nz.inputs['Detail'].default_value = 5
    t.links.new(geo.outputs['Position'], nz.inputs['Vector'])
    bump = t.nodes.new('ShaderNodeBump'); bump.inputs['Distance'].default_value = .006; t.links.new(nz.outputs[0], bump.inputs['Height']); t.links.new(bump.outputs[0], b.inputs['Normal'])
    me.materials.append(m); o = bpy.data.objects.new('relief', me); sc.collection.objects.link(o)
    sun = bpy.data.lights.new('s', 'SUN'); sun.energy = 3.4; sun.angle = math.radians(5); sun.color = (1, .93, .82)
    so = bpy.data.objects.new('s', sun); sc.collection.objects.link(so)
    az, el = math.radians(135), math.radians(27)                               # low, from the north west
    from mathutils import Vector
    so.rotation_euler = Vector((math.cos(az) * math.cos(el), math.sin(az) * math.cos(el), math.sin(el))).to_track_quat('Z', 'Y').to_euler()
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (.72, .8, 1, 1); bg.inputs[1].default_value = .55
    png = os.path.abspath(out) + '.png'; sc.render.filepath = png; bpy.ops.render.render(write_still=True)
    Image.open(png).convert('RGB').save(out, 'WEBP', quality=82, method=6); os.remove(png)
    print(out, os.path.getsize(out) // 1024, 'KB')

if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('--heights'); p.add_argument('--contours'); p.add_argument('--out', default=os.path.join(os.path.dirname(os.path.abspath(__file__)), 'relief.webp'))
    p.add_argument('--width', type=int, default=1600); p.add_argument('--samples', type=int, default=48); p.add_argument('--rise', type=float, default=1.0)
    a = p.parse_args()
    if a.heights:
        im = Image.open(a.heights).convert('F')
        if im.width > 900: im = im.resize((900, round(900 * im.height / im.width)), Image.BILINEAR)
        h = np.array(im, float); h = h / (h.max() or 1); h[h < .012] = 0
    elif a.contours:
        h = from_contours(a.contours, 800)
    else:
        h = sample(1360, 1020)
    edge = np.concatenate([h[0], h[-1], h[:, 0], h[:, -1]])
    if edge.max() > 0: print('warning: land touches the edge of the board; leave some sea on every side', file=sys.stderr)
    carve(h, a.out, a.width, a.samples, a.rise)
