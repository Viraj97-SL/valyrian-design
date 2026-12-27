# Risen map. One Blender scene, every shape made in code: a dip pen closes a coastline on thick paper, the drawn
# hills press up, the sheet turns into land and sea from the coast inward, and the drawn boat stands up and sails.
# The chart is invented. It is no real place.
# Needs: pip install bpy==5.3.1 numpy scipy pillow. Run from this folder.
#   python scene.py --frames all --out raw/d --w 1280 --h 720 --spp 12 --thr .06      the film, 120 pictures
#   python scene.py --frames all --out raw/m --w 576 --h 1024 --spp 12 --thr .06      again, framed for phones
# Finished pictures are skipped, so a render can be stopped and carried on. Then: python grade.py raw/d frames/d (render.sh does both steps)
import bpy, bmesh, math, sys, os, time, json
import numpy as np
from mathutils import Vector
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates
from scipy.spatial import cKDTree

argv = sys.argv[1:]
def arg(n, d): return type(d)(argv[argv.index('--' + n) + 1]) if '--' + n in argv else d
W, H, SPP = arg('w', 960), arg('h', 540), arg('spp', 24); OUT = arg('out', 'look'); N = 120; TALL = H > W

def smooth(t): t = np.clip(t, 0., 1.); return t * t * (3 - 2 * t)
def step(p, a, b): return smooth((p - a) / (b - a))
def lerp(a, b, t): return a + (b - a) * t

# ---------- noise ----------
def _h(i, j, seed):
    n = (i * 374761393 + j * 668265263 + seed * 1274126177) & 0xffffffff
    n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff
    return ((n ^ (n >> 16)) & 0xffff) / 65535.
def vnoise(x, y, seed=0):
    x = np.asarray(x, np.float64); y = np.asarray(y, np.float64)
    i = np.floor(x).astype(np.int64); j = np.floor(y).astype(np.int64); u = x - i; v = y - j
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v)
    r = (_h(i, j, seed) * (1 - u) + _h(i + 1, j, seed) * u) * (1 - v) + (_h(i, j + 1, seed) * (1 - u) + _h(i + 1, j + 1, seed) * u) * v
    return r * 2 - 1
def fbm(x, y, seed=0, o=4, g=.5):
    r = 0; a = 1.
    for k in range(o): r = r + a * vnoise(x * 2 ** k + k * 7.3, y * 2 ** k + k * 3.1, seed + k); a *= g
    return r

# ---------- the invented coast ----------
def fractal(pts, depth, rough, seed, closed=True):
    R = np.random.default_rng(seed); P = np.array(pts, float)
    for d in range(depth):
        Q = []
        n = len(P)
        for i in range(n if closed else n - 1):
            a, b = P[i], P[(i + 1) % n]; e = b - a; L = np.hypot(*e)
            Q.append(a)
            if L > .18:
                Q.append((a + b) / 2 + np.array((-e[1], e[0])) / (L + 1e-9) * R.normal(0, rough * L))
        P = np.array(Q)
    for _ in range(2):                                                         # Chaikin: a pen makes no corners
        a = P; b = np.roll(P, -1, 0); P = np.stack([a * .75 + b * .25, a * .25 + b * .75], 1).reshape(-1, 2)
    return P
MAIN = fractal([(-75, -3), (-44, -9), (-27, -8), (-18, -12.5), (-11.5, -11), (-8.2, -6.5), (-10.4, -3), (-9, .8), (-10.2, 4.5), (-7.4, 8.2),
                (-3.2, 8.6), (-1, 11.8), (3.6, 12.6), (6.4, 10), (10.8, 9.4), (11.4, 5), (14.2, 1.4), (13.6, -2.6), (17, -4.2), (19.8, -1), (27, 1.4),
                (33, -3.6), (46, -2), (75, -6), (75, 75), (-75, 75)], 7, .13, 5)
ISLES = [fractal([(7.6, -1.2), (9.0, -.4), (8.8, .8), (7.4, .3)], 5, .16, 8),
         fractal([(-14.5, -16.5), (-13, -15.6), (-13.6, -14.6), (-15.2, -15.4)], 5, .16, 9),
         fractal([(-5.6, -8.4), (-5, -8), (-5.4, -7.4), (-6.1, -7.9)], 4, .14, 10)]
X0, X1, Y0, Y1 = -60., 60., -46., 62.
PPU = 42
TW, TH = int((X1 - X0) * PPU), int((Y1 - Y0) * PPU)
IPU = 68
IW, IH = int((X1 - X0) * IPU), int((Y1 - Y0) * IPU)
def pxi(P): return [((x - X0) * IPU * 2, (y - Y0) * IPU * 2) for x, y in P]
def px(P): return [((x - X0) * PPU, (y - Y0) * PPU) for x, y in P]
def raster_sdf():
    im = Image.new('L', (TW, TH), 0); d = ImageDraw.Draw(im)
    d.polygon(px(MAIN), fill=255)
    for q in ISLES: d.polygon(px(q), fill=255)
    m = np.array(im) > 127
    sd = (distance_transform_edt(m) - distance_transform_edt(~m)) / PPU
    return gaussian_filter(sd.astype(np.float32), 1.1)
def dense(P, gap=.004):
    Q = np.concatenate([P, P[:1]]); e = np.diff(Q, axis=0); arc = np.concatenate([[0], np.cumsum(np.hypot(e[:, 0], e[:, 1]))])
    s = np.arange(0, arc[-1], gap)
    return np.stack([np.interp(s, arc, Q[:, 0]), np.interp(s, arc, Q[:, 1])], 1), s
def exact_sdf(sd):
    """near the shore, the true distance to the line, so that the ink has no steps at close range"""
    pts, sign = [], []
    for P in [MAIN] + ISLES:
        d, _ = dense(P); t = np.roll(d, -1, 0) - np.roll(d, 1, 0); t /= np.linalg.norm(t, axis=1)[:, None] + 1e-12
        area2 = np.sum(P[:, 0] * np.roll(P[:, 1], -1) - np.roll(P[:, 0], -1) * P[:, 1])
        pts.append(d); sign.append(t * np.sign(area2))
    pts = np.concatenate(pts); tg = np.concatenate(sign)
    j, i = np.nonzero(np.abs(sd) < 1.5); xy = np.stack([X0 + (i + .5) / PPU, Y0 + (j + .5) / PPU], 1)
    dist, k = cKDTree(pts).query(xy, workers=-1); r = xy - pts[k]
    side = np.where(tg[k, 0] * r[:, 1] - tg[k, 1] * r[:, 0] >= 0, 1., -1.)
    sd[j, i] = dist * side; return sd
SDF = exact_sdf(raster_sdf())                                                  # plus inland, minus at sea (units)
def look(A, x, y):
    x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float))
    r = map_coordinates(A, [(y.ravel() - Y0) * PPU - .5, (x.ravel() - X0) * PPU - .5], order=1, mode='nearest')
    return r.reshape(x.shape) if x.ndim else float(r[0])

# the stretch of coast the pen is still drawing: it starts on the inner shore of the headland
SEG = np.diff(MAIN, axis=0); ARC = np.concatenate([[0], np.cumsum(np.hypot(SEG[:, 0], SEG[:, 1]))])
i0 = int(np.argmin(np.hypot(MAIN[:, 0] + 9.4, MAIN[:, 1] + .9))); S0 = float(ARC[i0]); SLEN = 3.6
ss = np.arange(S0 - .2, S0 + SLEN + .5, .02)
PATH = np.stack([np.interp(ss, ARC, MAIN[:, 0]), np.interp(ss, ARC, MAIN[:, 1])], 1)
def pen_at(s): return np.array((np.interp(s, ss - S0, PATH[:, 0]), np.interp(s, ss - S0, PATH[:, 1])))
def arc_field():
    """distance along the pen's stretch, for points near it; -50 everywhere else (already drawn and dry)"""
    d, k_ = None, None
    s = ss - S0; m = (s > -.04) & (s <= SLEN + .1); P = PATH[m]; s = s[m]
    fs = np.arange(0, len(s) - 1, .2); P = np.stack([np.interp(fs, np.arange(len(s)), P[:, 0]), np.interp(fs, np.arange(len(s)), P[:, 1])], 1); s = np.interp(fs, np.arange(len(s)), s)
    A = np.full((TH, TW), -50., np.float32)
    lo = ((P.min(0) - .5 - (X0, Y0)) * PPU).astype(int); hi = ((P.max(0) + .5 - (X0, Y0)) * PPU).astype(int)
    i, j = np.meshgrid(np.arange(lo[0], hi[0]), np.arange(lo[1], hi[1])); xy = np.stack([X0 + (i + .5) / PPU, Y0 + (j + .5) / PPU], -1).reshape(-1, 2)
    d, k = cKDTree(P).query(xy); v = np.where(d < .3, s[k], -50.)
    A[j.ravel(), i.ravel()] = v; return A
SF = arc_field()

# ---------- hills: where they are drawn is where they rise ----------
HILLS = [  # x, y, radius x, radius y, height
    (-15.5, -5.5, 5.0, 5.5, 4.2), (-20, 3, 8, 7, 5.6), (-30, -1, 9, 7, 4.0), (-16.5, 14, 7, 6, 6.2), (-8, 19, 7.5, 6, 5.0), (3, 23, 10, 8, 8.2),
    (15, 19, 7, 6, 5.4), (22, 9, 7, 5.5, 4.6), (33, 8, 8, 6, 4.2), (25, 27, 11, 8, 7.4), (-27, 24, 11, 9, 8.0), (-6, 34, 12, 8, 8.6),
    (14, 36, 12, 8, 7.0), (40, 30, 10, 9, 6.0), (-45, 20, 12, 10, 6.5), (-42, 2, 9, 6, 3.6), (48, 12, 9, 8, 5.0)]
def hills_h(x, y, sharp):
    h = 0
    for k, (hx, hy, rx, ry, hh) in enumerate(HILLS):
        wx = x + 1.3 * fbm(x * .22, y * .22, 11, 3); wy = y + 1.3 * fbm(x * .22, y * .22, 12, 3)
        r = np.sqrt(((wx - hx) / rx) ** 2 + ((wy - hy) / ry) ** 2)
        g = np.exp(-r ** 2 * 1.9)
        if sharp: g = np.clip(1 - r / 1.25, 0, 1) ** 1.5 * .55 + g * .45
        h = np.maximum(h, g * hh) + .18 * np.minimum(h, g * hh)
    return h

# ---------- the drawing ----------
def draw_ink():
    """R: hill strokes, tree marks, compass, scale bar, frame.  G: the little boat.  B: contour lines"""
    R = np.random.default_rng(3)
    im = Image.new('L', (IW * 2, IH * 2), 0); d = ImageDraw.Draw(im)
    def line(pts, w, v=255): d.line(pxi(pts), fill=v, width=max(1, int(round(w * IPU * 2))), joint='curve')
    def poly(pts, v=255): d.polygon(pxi(pts), fill=v)
    def stroke(a, b, w, v=255):
        """one touch of the pen: full where it lands, fine where it leaves"""
        a = np.array(a, float); b = np.array(b, float); e = b - a; n = np.array((-e[1], e[0])) / (np.hypot(*e) + 1e-9)
        bend = n * R.normal(0, .05) ; m = (a + b) / 2 + bend
        poly([a + n * w / 2, m + n * w * .36, b, m - n * w * .36, a - n * w / 2], v)
    def hachures(hx, hy, rx, ry):
        """long tapering strokes running down the slope, fewer on the lit side, crowded on the shaded one"""
        rm = (rx + ry) / 2
        for ring in np.arange(.75, rm * 1.02, .82) / rm:
            n = int(2 * math.pi * ring * rm / .25)
            for k in range(n):
                a = 2 * math.pi * (k + R.uniform(-.22, .22)) / n
                shade = .5 + .5 * math.cos(a + math.radians(15))
                if R.random() > shade ** 2.4 * 1.1 + .02: continue
                r0 = ring + R.uniform(-.09, .09) / rm; L = R.uniform(.72, 1.0) * (.7 + .35 * shade) / rm
                pts = []
                for u in np.linspace(0, 1, 6):
                    aa = a + .014 * math.sin(u * 2.6) + R.normal(0, .004)
                    pts.append(np.array((hx + math.cos(aa) * rx * (r0 + L * u), hy + math.sin(aa) * ry * (r0 + L * u))))
                if look(SDF, pts[0][0], pts[0][1]) < .5 or look(SDF, pts[-1][0], pts[-1][1]) < .4: continue
                if min(math.hypot(q[0] - tx, q[1] - ty - .3) for q in (pts[0], pts[2], pts[-1]) for tx, ty in TREE_MARKS) < .48: continue
                w = .014 + .07 * shade ** 2
                left, right = [], []
                for i, p in enumerate(pts):
                    t = pts[min(i + 1, 5)] - pts[max(i - 1, 0)]; nn = np.array((-t[1], t[0])) / (np.hypot(*t) + 1e-9)
                    h_ = w / 2 * (1 - i / 5) ** 1.5 * (.45 if i == 0 else 1) + .003
                    left.append(p + nn * h_); right.append(p - nn * h_)
                poly(left + right[::-1], int(175 + 70 * shade))
    def pine(cx, cy, s):
        """a little pine in outline, drawn with a wavering pen"""
        j = lambda: R.normal(0, s * .025)
        line([(cx + j(), cy), (cx + j(), cy + s * .28)], .03, 230)
        side = []
        for k, wd_ in ((0, .40), (1, .30), (2, .20)):
            y = cy + s * (.22 + .23 * k); side += [(wd_, y), (wd_ * .32, y + s * .19)]
        outline = [(cx - s * w + j(), y + j()) for w, y in side] + [(cx + j(), cy + s * 1.04)] + [(cx + s * w + j(), y + j()) for w, y in side[::-1]]
        line(outline + [outline[0]], .021, 235)
        for k in range(3):
            y = cy + s * (.30 + .2 * k); line([(cx + s * .03, y + s * .12), (cx + s * (.22 - .05 * k), y)], .017, 180)
    def molehill(cx, cy, w, h):
        """a hill drawn from the side, the oldest way: an outline and the shading on its right"""
        top = R.uniform(-.12, .12) * w
        pts = [(cx - w, cy), (cx - w * .55, cy + h * .45), (cx + top - w * .16, cy + h * .93), (cx + top, cy + h), (cx + top + w * .2, cy + h * .88), (cx + w * .6, cy + h * .38), (cx + w, cy)]
        line(pts, .13, 235)
        for k in range(6):
            u = k / 6; x = cx + top + w * .14 + u * w * .62; y = cy + h * (.82 - .72 * u)
            stroke((x, y), (x - w * .05, max(cy, y - h * .48)), .09, 220)
    for hx, hy, rx, ry, hh in HILLS: hachures(hx, hy, rx, ry)
    for cx, cy in TREE_MARKS: pine(cx, cy, R.uniform(.55, .75))
    # the country beyond the far edge of the film: it stays a drawing
    for x in np.arange(-46, 47, 6.2):
        for y in (43.2, 46.6):
            molehill(x + R.uniform(-1.6, 1.6) + (3.1 if y > 45 else 0), y + R.uniform(-.8, .8), R.uniform(1.4, 2.4), R.uniform(1.5, 2.6))
    for k in range(70):
        cx, cy = R.uniform(-48, 48), R.uniform(40.0, 49.0)
        for j in range(R.integers(2, 6)): pine(cx + R.normal(0, 1.0), cy + R.normal(0, .5), R.uniform(.85, 1.2))
    # little waves and the compass lines on the empty sea
    for k in range(420):
        x, y = R.uniform(-30, 34), R.uniform(-27, 8)
        if look(SDF, x, y) > -2.0 or (abs(x - BOAT0[0]) < 2.6 and abs(y - BOAT0[1] - .8) < 2.6) or math.hypot(x - 10.5, y + 12.5) < 4.6 or (-4.5 < x < 4 and -18 < y < -15.8): continue
        if vnoise(x * .2, y * .2, 4) < .1: continue
        for j in (0, 1):
            line([(x + j * .42 + u * .42, y + .09 * math.sin(u * math.pi)) for u in np.linspace(0, 1, 8)], .03, 120)
    for k in range(16):
        a = math.pi * k / 8 + math.pi / 16
        for r in np.arange(3.6, 42, .12):
            x, y = 10.5 + r * math.cos(a), -12.5 + r * math.sin(a)
            if x < X0 + 6 or x > X1 - 6 or y < -29 or look(SDF, x, y) > -1.5 or (abs(x - BOAT0[0]) < 2.2 and abs(y - BOAT0[1] - .8) < 2.2): continue
            line([(x, y), (x + .12 * math.cos(a), y + .12 * math.sin(a))], .022, 70)
    # compass rose
    c = np.array((10.5, -12.5))
    for rr in (2.3, 2.05, .35):
        line([c + rr * np.array((math.cos(a), math.sin(a))) for a in np.linspace(0, 2 * math.pi, 140)], .045)
    for k in range(16):
        a = math.pi * k / 8; L = 3.2 if k % 4 == 0 else (2.0 if k % 2 == 0 else 1.25); w = .34 if k % 4 == 0 else .22
        t = c + L * np.array((math.cos(a), math.sin(a))); s1 = c + w * np.array((math.cos(a + 1.57), math.sin(a + 1.57))); s2 = c * 2 - s1
        poly([c, s1, t], 235); line([c, s2, t], .035)
    poly([c + (-3.3, 0), c + (-4.0, .34), c + (-3.75, 0), c + (-4.0, -.34)], 235)   # north lies to the left
    # scale bar
    bx, by = -3.5, -17.0
    for k in range(5):
        q = [(bx + k * 1.3, by), (bx + (k + 1) * 1.3, by), (bx + (k + 1) * 1.3, by + .34), (bx + k * 1.3, by + .34)]
        if k % 2 == 0: poly(q, 230)
        line(q + [q[0]], .04)
    for k in range(6): line([(bx + k * 1.3, by + .34), (bx + k * 1.3, by + .7)], .04)
    # the frame of the sheet
    for y, w in ((52.4, .05), (53.1, .14)): line([(-55, y), (55, y)], w, 185)
    for k in range(-54, 55, 3): line([(k, 52.4), (k, 53.1)], .07, 185)
    for y, w in ((-39.0, .10), (-39.7, .26)): line([(-55, y), (55, y)], w)
    for x, w in ((-55, .26), (55, .26)): line([(x, -39.7), (x, 51.3)], w)
    ink = np.array(im.resize((IW, IH), Image.LANCZOS))
    # contour lines from the relief that will be pressed up
    xs = X0 + (np.arange(TW // 4) + .5) * 4 / PPU; ys = Y0 + (np.arange(TH // 4) + .5) * 4 / PPU; GX, GY = np.meshgrid(xs, ys)
    h = hills_h(GX, GY, False) * smooth(look(SDF, GX, GY) / 2.5)
    h = np.array(Image.fromarray(h.astype(np.float32)).resize((TW, TH), Image.BICUBIC))
    gy, gx = np.gradient(h); gm = np.hypot(gx, gy) + 1e-6
    lv = h / .85; dist = np.abs(lv - np.round(lv)) * .85 / gm                     # in texels
    cont = np.clip(1.2 - dist, 0, 1) * (h > .5) * (gm > .0008)
    # the boat, drawn side on: it will stand up out of the paper
    bi = Image.new('L', (IW * 2, IH * 2), 0); bd = ImageDraw.Draw(bi)
    def bl(pts, w): bd.line(pxi([(BOAT0[0] + a, BOAT0[1] + b) for a, b in pts]), fill=255, width=int(w * IPU * 2), joint='curve')
    for pts in (HULL2D + [HULL2D[0]], MAIN2D + [MAIN2D[0]], JIB2D + [JIB2D[0]]): bl(pts, .06)
    bl([(.05, .1), (.05, 2.32)], .06)
    for k in range(9): bl([(-.75 + k * .2, -.02), (-.6 + k * .2, .22)], .035)
    for k in range(3): bl([(-1.5 + .3 * k, -.22 - .14 * k), (-.9 + .3 * k, -.17 - .14 * k), (-.3 + .3 * k, -.22 - .14 * k)], .035)
    bi = np.array(bi.resize((IW, IH), Image.LANCZOS))
    cont = np.array(Image.fromarray((cont * 255).astype(np.uint8)).resize((IW, IH), Image.BILINEAR))
    return ink, bi, cont

BOAT0 = (1.0, -8.8)                                                           # where it is drawn
HULL2D = [(-1.05, .34), (1.12, .42), (.82, .0), (-.78, .0)]
MAIN2D = [(-.02, .55), (-.02, 2.25), (-.98, .62)]
JIB2D = [(.14, .55), (.12, 1.95), (1.02, .60)]
R_ = np.random.default_rng(21)
CLUSTERS = [(-13.5, -3, 2.2, 24), (-17, 7, 3, 34), (-12.5, 11, 2.5, 22), (-3, 16, 3, 30), (8, 15, 2.6, 26), (15.5, 7, 2.4, 22), (21, -0.0, 1.4, 8),
            (26, 15, 3, 24), (-24, -3, 2.6, 18), (-9, 26, 4, 30), (13, 27, 4, 28), (-35, 10, 4, 24), (37, 17, 4, 22), (-2, 42, 5, 24)]
TREE_MARKS = []
for cx, cy, r, n in CLUSTERS:
    got = []
    for _ in range(n * 30):
        x, y = cx + R_.normal(0, r * .6), cy + R_.normal(0, r * .5)
        if look(SDF, x, y) > .8 and all((x - a) ** 2 + (y - b) ** 2 > .42 ** 2 for a, b in got): got.append((float(x), float(y)))
        if len(got) >= n: break
    TREE_MARKS += got

# ---------- Blender ----------
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
def image(name, *chan):
    a = np.zeros((TH, TW, 4), np.float32); a[..., 3] = 1
    for i, c in enumerate(chan): a[..., i] = c
    im = bpy.data.images.new(name, TW, TH, alpha=True, float_buffer=True); im.colorspace_settings.name = 'Non-Color'
    im.pixels.foreach_set(a.ravel()); im.pack(); return im
INK, BOATINK, CONT = draw_ink()
def near_pen():
    xs = X0 + (np.arange(TW // 8) + .5) * 8 / PPU; ys = Y0 + (np.arange(TH // 8) + .5) * 8 / PPU; gx, gy = np.meshgrid(xs, ys)
    d = cKDTree(np.stack([pen_at(v) for v in np.linspace(0, SLEN, 200)])).query(np.stack([gx, gy], -1))[0]
    a = smooth((d - 2.4) / 1.6).astype(np.float32); return np.array(Image.fromarray(a).resize((TW, TH), Image.BILINEAR))
IM_F = image('fields', SDF, SF, near_pen())
def image8(name, *chan):
    a = np.full((IH, IW, 4), 255, np.uint8)
    for i, c in enumerate(chan): a[..., i] = c
    im = bpy.data.images.new(name, IW, IH, alpha=True); im.colorspace_settings.name = 'Non-Color'
    im.pixels.foreach_set((a.astype(np.float32) / 255).ravel()); im.pack(); return im
IM_I = image8('ink', INK, BOATINK, CONT)

def mesh(name, V, F, mat=None, smooth_=True):
    me = bpy.data.meshes.new(name); V = np.asarray(V, np.float32); F = np.asarray(F, np.int32); n = F.shape[1]
    me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.ravel())
    me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(len(F), dtype=np.int32) * n)
    me.polygons.foreach_set('use_smooth', np.full(len(F), smooth_)); me.update(calc_edges=True)
    if mat: me.materials.append(mat)
    return me
def attr(me, name, v):
    a = me.attributes.get(name) or me.attributes.new(name, 'FLOAT_VECTOR' if np.ndim(v) == 2 else 'FLOAT', 'POINT')
    a.data.foreach_set('vector' if np.ndim(v) == 2 else 'value', np.ascontiguousarray(v, np.float32).ravel())
def ob(name, data, loc=(0, 0, 0)):
    o = bpy.data.objects.new(name, data); sc.collection.objects.link(o); o.location = loc; return o
def grid(n, m):
    i = np.arange(n * m).reshape(n, m); return np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)

class G:
    def __init__(s, name, principled=True):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.t.nodes.clear()
        s.out = s.n('OutputMaterial'); s.b = None
        if principled: s.b = s.n('BsdfPrincipled'); s.l(s.b.outputs[0], s.out.inputs[0])
    def n(s, k, **kw):
        x = s.t.nodes.new('ShaderNode' + k)
        for a, v in kw.items(): setattr(x, a, v)
        return x
    def l(s, a, b): s.t.links.new(a, b)
    def put(s, k, v):
        i = s.b.inputs[k]
        if hasattr(v, 'links'): s.l(v, i)
        else: i.default_value = (*v, 1) if isinstance(v, tuple) and i.type == 'RGBA' else v
    def math(s, op, a, b=None, clamp=False):
        x = s.n('Math', operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b)):
            if v is None: continue
            if hasattr(v, 'links'): s.l(v, x.inputs[i])
            else: x.inputs[i].default_value = v
        return x.outputs[0]
    def mul(s, a, b): return s.math('MULTIPLY', a, b)
    def add(s, a, b): return s.math('ADD', a, b)
    def sub(s, a, b): return s.math('SUBTRACT', a, b)
    def inv(s, a): return s.math('SUBTRACT', 1., a)
    def vmath(s, op, a, b=None, scale=None):
        x = s.n('VectorMath', operation=op)
        for i, v in enumerate((a, b)):
            if v is None: continue
            if hasattr(v, 'links'): s.l(v, x.inputs[i])
            else: x.inputs[i].default_value = v
        if scale is not None: x.inputs['Scale'].default_value = scale
        return x.outputs[0]
    def attr(s, name, vec=False): return s.n('Attribute', attribute_name=name).outputs['Vector' if vec else 'Fac']
    def value(s, name, v=0.): x = s.n('Value'); x.name = name; x.outputs[0].default_value = v; return x.outputs[0]
    def noise(s, vec, scale, detail=3, rough=.55, stretch=None, rot=0.):
        if stretch or rot:
            m = s.n('Mapping', vector_type='TEXTURE'); s.l(vec, m.inputs[0]); m.inputs['Rotation'].default_value = (0, 0, rot); m.inputs['Scale'].default_value = stretch or (1, 1, 1); vec = m.outputs[0]
        x = s.n('TexNoise'); s.l(vec, x.inputs['Vector'])
        for k, v in (('Scale', scale), ('Detail', detail), ('Roughness', rough)): x.inputs[k].default_value = v
        return x.outputs[0]
    def fit(s, x, a, b, c=0., d=1., smoothstep=True):
        if not hasattr(a, 'links') and not hasattr(b, 'links') and a > b: a, b, c, d = b, a, d, c
        m = s.n('MapRange', interpolation_type='SMOOTHSTEP' if smoothstep else 'LINEAR'); s.l(x, m.inputs[0])
        for i, v in enumerate((a, b, c, d)):
            if hasattr(v, 'links'): s.l(v, m.inputs[i + 1])
            else: m.inputs[i + 1].default_value = v
        return m.outputs[0]
    def mix(s, f, a, b):
        x = s.n('Mix', data_type='RGBA')
        for i, v in ((0, f), (6, a), (7, b)):
            if hasattr(v, 'links'): s.l(v, x.inputs[i])
            else: x.inputs[i].default_value = v if i == 0 else (*v, 1)
        return x.outputs[2]
    def tex(s, img, uv):
        x = s.n('TexImage', interpolation='Linear', extension='EXTEND'); x.image = img; s.l(uv, x.inputs[0])
        q = s.n('SeparateColor'); s.l(x.outputs[0], q.inputs[0]); return q.outputs
    def sep(s, v): q = s.n('SeparateXYZ'); s.l(v, q.inputs[0]); return q.outputs
    def bump(s, *layers):
        prev = None
        for h, strength, dist in layers:
            x = s.n('Bump'); s.l(h, x.inputs['Height'])
            x.inputs['Distance'].default_value = dist
            if hasattr(strength, 'links'): s.l(strength, x.inputs['Strength'])
            else: x.inputs['Strength'].default_value = strength
            if prev: s.l(prev, x.inputs['Normal'])
            prev = x.outputs[0]
        s.l(prev, s.b.inputs['Normal'])
    def haze(s, surf):
        """air between us and the far land: a pale veil that thickens with distance"""
        cd = s.n('CameraData').outputs['View Distance']
        k = s.mul(s.inv(s.math('POWER', 2.718, s.mul(s.math('MAXIMUM', s.sub(cd, 30.), 0.), -1 / 240.))), s.value('haze', 0.))
        q = s.sep(s.n('NewGeometry').outputs['Position'])
        low = s.mul(s.mul(s.fit(q[2], .2, 3.0, 1., 0.), s.fit(q[1], 12., 24.)), s.mul(s.value('haze', 0.) if False else 1., .34))
        hz = k.node.inputs[1].links[0].from_socket
        k = s.math('ADD', k, s.mul(low, hz), clamp=True)
        if s.m.name == 'sheet': k = s.mul(k, s.fit(s.sep(s.attr('flat', True))[1], 36., 43., 1., .03))
        em = s.n('Emission'); em.inputs[0].default_value = (*HAZE, 1); mx = s.n('MixShader'); s.l(k, mx.inputs[0]); s.l(surf, mx.inputs[1]); s.l(em.outputs[0], mx.inputs[2]); s.l(mx.outputs[0], s.out.inputs[0])
HAZE = (.56, .68, .70)
def uv_of(g, flat): return g.vmath('MULTIPLY', g.vmath('SUBTRACT', flat, (X0, Y0, 0)), (1 / (X1 - X0), 1 / (Y1 - Y0), 0))

INKC = (.020, .013, .009)
def sheet_material():
    """paper and land in one surface. Attributes: flat (place on the sheet), land, wash (0..1 as each arrives)"""
    g = G('sheet'); flat = g.attr('flat', True); uv = uv_of(g, flat)
    near = g.value('near', 1.); pen = g.value('pen', 0.)
    # --- paper ---
    f1 = g.noise(flat, 9, 4, .62, (3.6, .55, 1), .5); f2 = g.noise(flat, 9, 4, .62, (3.6, .55, 1), 2.2); f3 = g.noise(flat, 14, 3, .6, (3.0, .6, 1), 1.35)
    fib = g.math('MAXIMUM', g.math('MAXIMUM', g.fit(f1, .56, .72), g.fit(f2, .57, .73)), g.fit(f3, .58, .74))
    tooth = g.noise(flat, 34, 3, .65); cloud = g.noise(flat, 1.1, 4, .6); age = g.noise(flat, .12, 5, .62)
    paper = g.mix(g.fit(age, .35, .68), (.82, .64, .37), (.90, .75, .47))
    paper = g.mix(g.fit(cloud, .34, .70), paper, (.87, .71, .43))
    paper = g.mix(g.mul(fib, g.add(.12, g.mul(near, .30))), paper, (.95, .86, .64))
    paper = g.mix(g.mul(g.fit(g.noise(flat, 26, 2, .5, (5, .35, 1), .9), .66, .73), g.mul(near, .75)), paper, (.20, .13, .07))
    paper = g.mix(g.mul(g.fit(g.noise(flat, 19, 2, .5, (4, .4, 1), 2.6), .68, .74), g.mul(near, .55)), paper, (.14, .19, .24))
    paper = g.mix(g.mul(g.fit(g.noise(flat, 48, 1, .5), .73, .80), .7), paper, (.24, .19, .13))
    paper = g.mix(g.mul(g.fit(g.sep(g.n('NewGeometry').outputs['Position'])[2], .25, 3.0), g.fit(g.sep(flat)[1], 36., 40., 1., 0.)), paper, (.50, .32, .13))
    paper = g.mix(g.value('warm', 0.), paper, g.vmath('MULTIPLY', paper, (1.06, .975, .84)))
    # --- watercolour wash running into the fibres ---
    sdf, sarc, clear = g.tex(IM_F, uv)
    wash = g.attr('wash'); ragged = g.add(g.mul(g.sub(g.noise(flat, .75, 7, .66), .5), 1.9), g.mul(g.sub(f1, .5), .7))
    front = g.add(g.sub(wash, .5), g.mul(ragged, .55))
    wk = g.mul(g.fit(front, -.02, .06), g.fit(sdf, -.03, -.13))
    rim = g.mul(g.mul(g.fit(front, -.02, .05), g.fit(front, .24, .06)), g.fit(sdf, -.03, -.13))
    blot = g.noise(flat, .24, 6, .60); tone = g.fit(blot, .485, .515)
    dried = g.math('MAXIMUM', g.fit(g.math('ABSOLUTE', g.sub(blot, .50)), .004, .022, 1., 0.), g.fit(g.math('ABSOLUTE', g.sub(g.noise(flat, .5, 6, .62), .56)), .003, .016, .7, 0.))
    paint = g.mix(tone, (.020, .17, .16), (.055, .26, .22)); paint = g.mix(g.fit(g.noise(flat, .14, 3, .55), .46, .72), paint, (.014, .13, .17)); paint = g.mix(g.mul(dried, .7), paint, (.006, .070, .085)); paint = g.mix(g.mul(fib, .14), paint, (.30, .52, .46))
    paint = g.mix(g.mul(g.fit(g.noise(flat, 9, 2, .6), .58, .76), .3), paint, (.02, .12, .12))
    paper = g.mix(g.mul(wk, g.add(.62, g.mul(g.fit(g.noise(flat, .32, 4, .55), .35, .65), .36))), paper, paint); paper = g.mix(g.mul(rim, .7), paper, (.045, .19, .21))
    # --- ink ---
    bleed = g.mul(g.value('bleed', 0.), g.fit(sdf, -1.6, -2.6))
    nz_ = g.n('TexNoise'); g.l(flat, nz_.inputs['Vector']); nz_.inputs['Scale'].default_value = 1.6; nz_.inputs['Detail'].default_value = 3
    sc_ = g.n('VectorMath', operation='SCALE'); g.l(g.vmath('SUBTRACT', nz_.outputs['Color'], (.5, .5, .5)), sc_.inputs[0]); g.l(g.mul(bleed, 1.3), sc_.inputs['Scale'])
    ir, ib, ic = g.tex(IM_I, uv_of(g, g.vmath('ADD', flat, sc_.outputs[0])))
    rag = g.mul(g.sub(g.noise(flat, 17, 4, .7), .5), .045); rag2 = g.mul(g.sub(fib, .3), .018)
    wob = g.add(rag, rag2)
    width = g.add(.052, g.mul(g.sub(g.noise(flat, 1.3, 2, .5), .5), .05))
    line = g.inv(g.fit(g.add(g.math('ABSOLUTE', sdf), wob), g.sub(width, .006), g.add(width, .006)))
    pending = g.fit(sarc, -1., -.99)                                             # inside the stretch the pen draws
    reached = g.fit(g.sub(g.add(sarc, g.mul(wob, 1.5)), pen), .02, -.02)
    coast = g.mul(line, g.math('MAXIMUM', g.inv(pending), reached))
    drawn = g.math('MAXIMUM', g.mul(ir, g.value('inkk', 1.)), g.mul(ib, g.value('boatk', 1.)))
    drawn = g.fit(g.add(drawn, g.mul(wob, 2.5)), .16, .70, smoothstep=False)
    cont = g.mul(g.fit(g.add(ic, g.mul(wob, 2.)), .2, .8), g.value('contk', 0.))
    wetness = g.mul(g.mul(coast, pending), g.fit(g.sub(pen, sarc), .25, 1.5, 1., 0.))
    pool = g.fit(g.noise(flat, 6, 3, .6), .3, .7)
    inkc = g.mix(pool, INKC, (.055, .036, .022))
    inkc = g.mix(wetness, inkc, (.004, .003, .003))
    shade = 0.
    for off, k_, wd_ in ((.34, .62, .016), (.72, .40, .013), (1.2, .24, .011)):    # sea lines, following the shore
        l_ = g.inv(g.fit(g.math('ABSOLUTE', g.add(g.add(sdf, off), g.mul(wob, .8))), wd_ - .006, wd_ + .006))
        shade = g.math('MAXIMUM', shade, g.mul(l_, k_))
    shade = g.mul(shade, g.math('MAXIMUM', clear, g.value('shadek', 0.)))
    drawn = g.math('MAXIMUM', drawn, shade)
    drawn = g.mul(drawn, g.inv(g.mul(g.mul(wk, g.fit(sdf, -1.6, -2.6)), g.add(.30, g.mul(bleed, .25)))))
    ink = g.math('MAXIMUM', coast, g.mul(drawn, .93)); ink = g.math('MAXIMUM', ink, g.mul(cont, .55))
    paper = g.mix(ink, paper, g.mix(g.fit(coast, 0., .5), (.040, .027, .017), inkc))
    halo = g.mul(g.inv(g.fit(g.add(g.math('ABSOLUTE', sdf), g.mul(wob, 3.)), width, g.add(width, .06))), g.mul(g.inv(coast), g.fit(f2, .4, .8)))
    paper = g.mix(g.mul(halo, .16), paper, (.16, .10, .05))
    paper_rough = g.add(.74, g.mul(g.sub(cloud, .5), .2))
    paper_rough = g.add(paper_rough, g.mul(wetness, -.70)); paper_rough = g.mix(g.mul(ink, g.inv(wetness)), paper_rough, (.55, .55, .55))
    # --- land ---
    land = g.attr('land'); P = g.n('NewGeometry').outputs['Position']; nz = g.sep(g.n('NewGeometry').outputs['Normal'])[2]; z = g.sep(P)[2]
    edge = g.add(g.sub(land, .5), g.mul(g.add(g.mul(g.sub(g.noise(flat, .7, 6, .68), .5), 2.6), g.mul(g.sub(f2, .5), .25)), .6))
    lk = g.fit(edge, -.03, .08)
    torn = g.mul(g.fit(edge, -.20, -.05), g.fit(edge, .10, .0))
    torn = g.mul(torn, g.mul(g.fit(g.add(fib, g.mul(g.noise(flat, 5, 4, .7), .8)), .55, .95), g.fit(sdf, .3, .8)))
    paper = g.mix(torn, paper, (.96, .90, .74))
    big = g.noise(flat, .16, 5, .62); mid = g.noise(flat, .9, 5, .65); fine = g.noise(flat, 5.5, 3, .65); speck = g.noise(flat, 17, 2, .7)
    moss = g.mix(g.fit(big, .38, .62), (.044, .078, .026), (.140, .168, .048))
    moss = g.mix(g.fit(mid, .50, .66), moss, (.26, .22, .085))                    # dry grass catching the sun
    moss = g.mix(g.fit(g.noise(flat, .45, 4, .7), .55, .70), moss, (.013, .033, .018))
    moss = g.mix(g.fit(fine, .50, .70), moss, (.15, .19, .062)); moss = g.mix(g.fit(speck, .62, .74), moss, (.01, .018, .006))
    rockc = g.mix(g.fit(mid, .35, .66), (.050, .052, .048), (.19, .18, .155))
    rockc = g.mix(g.fit(g.noise(flat, 2.3, 3, .6, (3, .5, 1), .7), .52, .66), rockc, (.30, .28, .23))
    rockc = g.mix(g.fit(fine, .62, .72), rockc, (.34, .30, .10))                 # lichen
    steep = g.fit(g.add(nz, g.mul(g.sub(mid, .5), .9)), .62, .38)
    shore = g.fit(g.add(sdf, g.mul(g.sub(mid, .5), 1.5)), .75, .30)
    rocky = g.math('MAXIMUM', steep, shore)
    lcol = g.mix(rocky, moss, rockc)
    wetrock = g.fit(g.add(sdf, g.mul(g.sub(mid, .5), .55)), .34, .10)
    lcol = g.mix(wetrock, lcol, (.008, .009, .008))
    strata = g.noise(P, 1.1, 4, .65, (2.6, 2.6, .28))
    lcol = g.mix(g.mul(g.fit(nz, .55, .30), g.fit(strata, .46, .56)), lcol, (.30, .25, .17))
    scree = g.mul(g.fit(nz, .86, .68), g.fit(g.noise(flat, 1.4, 4, .7), .52, .64))
    lcol = g.mix(scree, lcol, g.mix(g.fit(speck, .42, .60), (.10, .095, .08), (.36, .33, .26)))
    sandk = g.mul(g.attr('beach'), g.fit(g.add(sdf, g.mul(g.sub(mid, .5), .9)), 2.0, 1.4))
    sandk = g.fit(sandk, .25, .5)
    lcol = g.mix(sandk, lcol, g.mix(g.fit(g.noise(flat, 3, 4, .7), .4, .62), (.62, .48, .29), (.82, .68, .45)))
    lcol = g.mix(g.mul(sandk, g.fit(sdf, .45, .12)), lcol, (.26, .19, .11))          # wet sand
    brook = g.attr('stream')
    lcol = g.mix(g.mul(g.fit(brook, .2, .9), .85), lcol, g.mix(g.fit(g.noise(flat, 5, 3, .65), .40, .66), (.30, .33, .32), (.66, .69, .68)))
    lcol = g.mix(g.mul(line, g.sub(.8, g.mul(sandk, .55))), lcol, INKC)             # the first ink line, now the tide line
    lrough = g.mix(rocky, (.9, .9, .9), (.72, .72, .72)); lrough = g.mix(wetrock, lrough, (.17, .17, .17))
    col = g.mix(lk, paper, lcol); g.put('Base Color', col)
    g.put('Roughness', g.mix(lk, paper_rough, lrough))
    g.put('Specular IOR Level', g.add(.22, g.mul(g.math('MAXIMUM', wetness, g.mul(lk, wetrock)), .5)))
    paper_amp = g.inv(lk)
    flat_z = g.fit(g.sep(g.n('NewGeometry').outputs['Position'])[2], .15, 1.2, 1., 0.)
    paper_amp = g.mul(paper_amp, g.inv(g.mul(g.mul(flat_z, g.value('smoothpaper', 0.)), .5))); na = g.mul(paper_amp, near)
    dry = g.inv(g.mul(wetness, .9))
    g.bump((g.add(g.mul(fib, .22), g.add(g.mul(tooth, .8), g.mul(g.noise(flat, 9, 4, .7), .9))), g.mul(na, g.mul(dry, .55)), .022),
           (cloud, g.mul(paper_amp, g.add(.12, g.mul(near, .43))), .09),
           (ink, g.mul(na, .5), .006),
           (g.add(g.mul(mid, .7), g.mul(g.noise(flat, 2.2, 4, .7), .5)), g.mul(lk, .8), .42),
           (g.add(fine, g.mul(speck, .35)), g.mul(lk, .7), .11))
    far_ = g.fit(g.sep(flat)[1], 39.5, 43.)
    col = g.mix(far_, col, g.mix(ink, g.mix(g.fit(g.noise(flat, .22, 4, .55), .30, .70), (.60, .42, .21), (.72, .53, .29)), (.060, .032, .014)))
    col = g.mix(g.mul(far_, g.mul(g.fit(g.noise(flat, 3.2, 3, .6, (3, .35, 1), .4), .62, .74), .6)), col, (.40, .26, .12))
    under = g.mul(g.fit(g.sep(flat)[1], 53.2, 56.2), g.fit(g.sep(flat)[1], 57.2, 56.4))
    col = g.mix(g.mul(under, .5), col, (.20, .13, .07))
    deck = g.fit(g.add(g.sep(flat)[1], g.mul(g.sub(g.noise(flat, 1.8, 6, .75), .5), 3.4)), 57.9, 58.7)
    col = g.mix(deck, col, (.92, .82, .62)); g.put('Base Color', col)
    g.put('Emission Color', col); g.put('Emission Strength', g.mul(g.mul(far_, g.value('curlglow', 0.)), g.add(g.fit(g.sep(flat)[1], 41., 58., .03, .16), g.mul(deck, .2))))
    g.haze(g.b.outputs[0]); return g
SHEET = sheet_material()

def water_material():
    g = G('water'); flat = g.attr('flat', True); uv = uv_of(g, flat); sdf = g.tex(IM_F, uv)[0]; t = g.value('time', 0.)
    wat = g.attr('water')
    front = g.add(g.sub(wat, .5), g.mul(g.sub(g.noise(flat, 1.2, 5, .65), .5), 1.1))
    a = g.fit(front, -.03, .05)
    depth = g.fit(g.add(sdf, g.mul(g.sub(g.noise(flat, .8, 4, .6), .5), 1.6)), -3.4, -.1)
    col = g.mix(g.fit(g.noise(flat, .09, 4, .6), .35, .65), (.004, .052, .050), (.009, .100, .082))
    col = g.mix(depth, col, (.035, .175, .135))
    col = g.mix(g.fit(sdf, -.55, -.05), col, (.075, .16, .10))
    wob = g.noise(flat, 2.1, 4, .7)
    f1 = g.mul(g.fit(g.add(sdf, g.mul(g.sub(wob, .5), .75)), -.34, -.06), g.fit(g.noise(flat, 9, 3, .7), .42, .66))
    surge = g.math('SINE', g.add(g.add(g.mul(sdf, 6.5), g.mul(wob, 7.)), g.mul(t, 14.)))
    f2 = g.mul(g.mul(g.fit(surge, .80, .98), g.fit(sdf, -1.5, -.35)), g.fit(g.noise(flat, 5.5, 3, .7), .50, .70))
    wake = g.mul(g.attr('wake'), g.fit(g.noise(flat, 7.5, 4, .72), .26, .56))
    caps = g.mul(g.fit(g.noise(flat, 1.6, 3, .6, (2.6, .5, 1), .3), .70, .76), g.fit(g.noise(flat, 12, 2, .7), .52, .66))
    foam = g.math('MAXIMUM', g.math('MAXIMUM', f1, g.mul(f2, .7)), g.math('MAXIMUM', wake, g.mul(caps, .6)), clamp=True)
    surf = g.mul(g.fit(g.math('ABSOLUTE', g.add(g.add(sdf, .13), g.mul(g.sub(g.noise(flat, 3.4, 4, .7), .5), .42))), .03, .10, 1., 0.), g.fit(g.noise(flat, 1.3, 3, .6), .36, .52))
    foam = g.math('MAXIMUM', foam, surf)
    foam = g.mul(foam, g.value('foamk', 0.))
    col = g.mix(foam, col, (.72, .77, .76))
    nz_ = g.n('TexNoise'); g.l(flat, nz_.inputs['Vector']); nz_.inputs['Scale'].default_value = 2.2; nz_.inputs['Detail'].default_value = 3
    sc_ = g.n('VectorMath', operation='SCALE'); g.l(g.vmath('SUBTRACT', nz_.outputs['Color'], (.5, .5, .5)), sc_.inputs[0]); g.l(g.value('ripple', 0.), sc_.inputs['Scale'])
    under = g.tex(IM_I, uv_of(g, g.vmath('ADD', flat, sc_.outputs[0])))[0]
    col = g.mix(g.mul(g.mul(g.fit(under, .16, .70), g.value('ghost', 0.)), g.fit(sdf, -1.6, -2.6)), col, (.010, .016, .016))
    g.put('Base Color', col); g.put('IOR', 1.333); g.put('Roughness', g.mix(foam, (.085, .085, .085), (.7, .7, .7)))
    rip = g.n('CombineXYZ'); g.l(g.mul(t, 3.), rip.inputs[0]); g.l(g.mul(t, 1.3), rip.inputs[1]); mv = g.vmath('ADD', flat, rip.outputs[0])
    ws = g.value('waves', 1.)
    g.bump((g.noise(mv, 5.5, 3, .6, (2.2, .7, 1), .25), g.mul(ws, .15), .06), (g.noise(mv, 19, 2, .6, (1.6, .7, 1), .8), g.mul(ws, .24), .018), (foam, .5, .03))
    geo = g.n('NewGeometry'); nrm = g.b.inputs['Normal'].links[0].from_socket; inc = geo.outputs['Incoming']
    ndi = g.vmath('DOT_PRODUCT', nrm, inc); ndi = g.n('VectorMath', operation='DOT_PRODUCT'); g.l(nrm, ndi.inputs[0]); g.l(inc, ndi.inputs[1])
    ref = g.vmath('SUBTRACT', g.vmath('SCALE', nrm, scale=1.) if False else g.vmath('MULTIPLY', nrm, g.vmath('ADD', g.vmath('MULTIPLY', nrm, (0, 0, 0)), (0, 0, 0))), inc)
    sc2 = g.n('VectorMath', operation='SCALE'); g.l(nrm, sc2.inputs[0]); g.l(g.mul(ndi.outputs['Value'], 2.), sc2.inputs['Scale']); ref = g.vmath('SUBTRACT', sc2.outputs[0], inc)
    gl = g.n('VectorMath', operation='DOT_PRODUCT'); g.l(ref, gl.inputs[0]); gl.inputs[1].default_value = (-math.sin(math.radians(30)) * .985, math.cos(math.radians(30)) * .985, .17)
    spark = g.mul(g.fit(gl.outputs['Value'], .935, .998), g.fit(g.noise(mv, 30, 2, .6, (2.0, .8, 1)), .66, .74))
    g.put('Emission Color', (1.0, .90, .66)); g.put('Emission Strength', g.mul(g.mul(spark, g.value('glit', 0.)), 1.3))
    tr = g.n('BsdfTransparent'); mx = g.n('MixShader'); g.l(a, mx.inputs[0]); g.l(tr.outputs[0], mx.inputs[1]); g.l(g.b.outputs[0], mx.inputs[2])
    g.haze(mx.outputs[0]); return g
WATER = water_material()

# ---------- the sheet ----------
def axis(a, b, pts):
    """a line of coordinates whose spacing follows pts = [(place, spacing), ...]"""
    xs = [a]; p, s = zip(*pts)
    while xs[-1] < b: xs.append(xs[-1] + float(np.interp(xs[-1], p, s)))
    xs[-1] = b; return np.array(xs)
def make_axes(k):
    xs = axis(-64, 64, [(-64, .6 * k), (-34, .24 * k), (-16, .085 * k), (-10, .055 * k), (10, .07 * k), (22, .11 * k), (34, .24 * k), (64, .6 * k)])
    ys = axis(-42, 60, [(-42, .5 * k), (-33, .3 * k), (-20, .12 * k), (-12, .07 * k), (2, .06 * k), (14, .09 * k), (30, .17 * k), (39, .2 * k), (44, .15 * k), (60, .12 * k)])
    return xs, ys
K = arg('mesh', 1.)
XS, YS = make_axes(K); GX, GY = np.meshgrid(XS, YS); FX, FY = GX.ravel(), GY.ravel()
ragged = np.clip((FY - 55) / 5, 0, 1)
FY = FY + ragged * (.20 * fbm(FX * .5, FY * .1, 41, 4) + .16 * fbm(FX * 3.3, FY * .1, 42, 3))   # the deckle edge
# a small tear in the far edge
_nx = np.abs(FX - 9.5 - 1.1 * fbm(FY * .8, FY * 0, 43, 4) - .34 * (FY - 56))
_w = 2.4 + .9 * fbm(FY * 2.2, FY * 0, 44, 3)
FY = FY - 8.5 * np.clip(1 - _nx / _w, 0, 1) * np.clip((FY - 49) / 10, 0, 1)
D = look(SDF, FX, FY)
# relief: pressed paper first, then real ground
EMB = hills_h(FX, FY, False) * smooth(D / 2.5) * .46
def land_height():
    wx = FX + 1.4 * fbm(FX * .3, FY * .3, 51, 3); wy = FY + 1.4 * fbm(FX * .3, FY * .3, 52, 3)
    h = hills_h(FX, FY, True)
    ridg = 1 - np.abs(fbm(wx * .34, wy * .34, 53, 4)); ridg2 = 1 - np.abs(fbm(wx * 1.05, wy * 1.05, 54, 3))
    inland = smooth(D / 3.2)
    h = h * (.82 + .30 * (ridg - .6)) * inland + (ridg - .72) * .9 * smooth(D / 1.6) * smooth(h / 2) + (ridg2 - .72) * .26 * smooth(D / .9)
    shore = smooth(D / .55) * (.20 + .28 * np.clip(fbm(FX * .8, FY * .8, 55, 3) + .4, 0, 1)) + .06 * fbm(FX * 3, FY * 3, 56, 3) * smooth(D / .3)
    h = np.maximum(h + shore, smooth(D / .4) * .07)
    h += smooth(D / 1.2) * (.16 * fbm(FX * .55, FY * .55, 57, 3) + .05 * fbm(FX * 2.6, FY * 2.6, 58, 2))
    return h
LH = land_height()
def blob(x0, y0, r): return np.exp(-(((FX - x0) ** 2 + (FY - y0) ** 2) / r ** 2) ** 2)
CLIFF = np.maximum.reduce([blob(-10.5, -9.0, 3.2), blob(16.5, -3.0, 3.0), blob(-10.2, 5.0, 2.0), blob(-25, -9, 4.0), blob(29, 0, 3.5)])
top = 1.5 + .7 * fbm(FX * .7, FY * .7, 64, 3) + .25 * np.abs(fbm(FX * 2.6, FY * 2.6, 65, 3))
LH = np.where(D > 0, np.maximum(LH, CLIFF * top * smooth(D / .30) * (1 - .6 * smooth((D - 2.0) / 2.5))), LH)
LH = LH + np.where(D > 0, CLIFF * smooth(D / .15) * .22 * np.abs(fbm(FX * 3.1, FY * .9, 66, 3)), 0)
BEACH = blob(2.2, 12.4, 3.6)
LH = np.where(D > 0, LH * (1 - BEACH * (1 - smooth((D - .7) / 2.2))) + .05 * BEACH * smooth(D / 1.2), LH)
STREAM_P = np.array([(-4.5, 24.5), (-2.6, 21.5), (-3.0, 19.2), (-.8, 17.6), (-.9, 15.6), (1.0, 14.6), (.8, 13.0), (1.9, 11.9), (2.0, 10.8)])
_t = np.linspace(0, 1, 900); _k = np.linspace(0, 1, len(STREAM_P))
_sp = np.stack([np.interp(_t, _k, STREAM_P[:, 0]), np.interp(_t, _k, STREAM_P[:, 1])], 1)
_sp += np.stack([.35 * fbm(_t * 34, _t * 0, 67, 3), .25 * fbm(_t * 34, _t * 0, 68, 3)], 1)
SDIST = cKDTree(_sp).query(np.stack([FX, FY], 1))[0]
STREAM = np.where(D > 0, np.exp(-(SDIST / .17) ** 4), 0)
LH = LH - np.where(D > 0, .45 * np.exp(-(SDIST / .9) ** 2) * smooth(LH / 1.2), 0)
LH = np.where(D > 0, LH, 0) * (1 - .5 * smooth((FY - 18) / 16)) * (1 - smooth((FY - 32) / 8))
EMB = EMB * (1 - smooth((FY - 34) / 7))
def creases():
    z = 0 * FX
    for x0, y0, ang, L, a in ((-12, 16, .5, 16, .34), (9, 20, -.75, 18, .30), (-24, 6, 1.25, 14, .25), (20, 8, .2, 12, .24), (0, 33, .05, 26, .30), (-2, -20, 1.55, 14, .10), (16, -9, .9, 12, .09)):
        dx, dy = FX - x0, FY - y0; u = dx * math.cos(ang) + dy * math.sin(ang); v = -dx * math.sin(ang) + dy * math.cos(ang)
        v = v + .5 * fbm(u * .25, v * .25, 61, 3)
        z = z + a * np.exp(-np.abs(v) / .5) * np.clip(1 - (u / L) ** 2, 0, 1)
    return z
CREASE = creases()
GRAIN = .022 * fbm(FX * 1.4, FY * 1.4, 62, 3) + .006 * fbm(FX * 7, FY * 7, 63, 2)          # the hand-made sheet is never flat
# when each place turns: coast first
n1 = fbm(FX * .13, FY * .13, 71, 3); n2 = fbm(FX * .6, FY * .6, 72, 3)
T_LAND = .355 + .255 * np.clip(np.maximum(D, 0) / 34, 0, 1) ** .7 + .022 * n1 + .008 * n2
SEED = np.hypot(FX + 8.4, FY - 1.0)                                          # one pool at the ink line, running outwards
T_WASH = .334 + .17 * np.clip(SEED / 46, 0, 1) ** .72 + .012 * n1
MARGIN = smooth((39.5 + 2.2 * fbm(FX * .2, FY * 0, 73, 4) - FY) / 2.)                        # the far margin stays paper

TOWER = [0.]                                                                   # how much higher the far edge stands at the end
def curl(x, y, z, k):
    """the far edge of the sheet lifts and rolls back"""
    y0 = 40.; R = 11.5
    u = np.clip(y - y0, 0, None)
    lift = 1 + .20 * fbm(x * .06, x * 0, 81, 3) + .34 * smooth((x - 2) / 28) - .30 * smooth((-x + 2) / 26)
    a = np.clip(u / R * lift * k, 0, 2.5); Rr = R / np.maximum(lift * k, 1e-4)
    Y = np.where(u > 0, y0 + (Rr - z) * np.sin(a), y)
    Z = np.where(u > 0, Rr - (Rr - z) * np.cos(a), z)
    v = np.clip(u - 16.5 - 1.0 * fbm(x * .11, x * 0, 82, 3), 0, None) * min(1., k)          # the last strip rolls back towards us
    return x, Y - v * 1.05, Z - .075 * v * v + TOWER[0] * np.clip(u / 19., 0, 1.15) ** 1.7 * (.72 + .28 * smooth((x + 4) / 20))

sheet_me = mesh('sheet', np.stack([FX, FY, 0 * FX], 1), grid(len(YS), len(XS)), SHEET.m)
attr(sheet_me, 'flat', np.stack([FX, FY, 0 * FX], 1)); attr(sheet_me, 'beach', BEACH); attr(sheet_me, 'stream', STREAM)
ob('sheet', sheet_me)
# the thickness of the paper along the torn far edge
EDGE = np.arange(len(XS)) + (len(YS) - 1) * len(XS)
def edge_material():
    g = G('paperedge'); o = g.n('NewGeometry').outputs['Position']
    col = g.mix(g.fit(g.noise(o, 7, 4, .7), .4, .62), (.62, .50, .32), (.97, .92, .78))
    g.put('Base Color', col); g.put('Roughness', .85); g.put('Emission Color', col); g.put('Emission Strength', .12); return g.m
_n = len(EDGE); thick_me = mesh('thick', np.zeros((_n * 2, 3)), np.array([(i, i + 1, _n + i + 1, _n + i) for i in range(_n - 1)]), edge_material(), False)
thick_ob = ob('thick', thick_me)

def emboss_k(p):
    wave = np.clip((np.hypot(FX + 6, FY - 2) / 45), 0, 1)
    return smooth((p - (.090 + .13 * wave + .02 * n1)) / .17)

def set_sheet(p):
    TOWER[0] = 4.6 * float(step(p, .70, .98))
    e = emboss_k(p)
    land = smooth((p - T_LAND) / .085)
    z = GRAIN * (1 - land) * (1 - .6 * float(step(p, 14 / 119, 22 / 119))) + EMB * e + CREASE * step(p, .14, .34) * (1 - land) + (LH - EMB * e) * land * MARGIN
    ck = .45 + .55 * float(step(p, .18, .80))
    z = z - .45 * smooth((p - np.maximum(T_WASH + .14, .48)) / .07) * smooth((-D - .02) / .5) * MARGIN
    X, Y, Z = curl(FX, FY, z, ck)
    sheet_me.vertices.foreach_set('co', np.stack([X, Y, Z], 1).astype(np.float32).ravel())
    top = np.stack([X[EDGE], Y[EDGE], Z[EDGE]], 1); x_ = FX[EDGE]
    drop = .34 + .14 * fbm(x_ * 2.2, x_ * 0, 83, 3)
    thick_me.vertices.foreach_set('co', np.concatenate([top, top - np.stack([0 * drop, .25 * drop, drop], 1)]).astype(np.float32).ravel()); thick_me.update()
    thick_ob.hide_render = p < .40
    attr(sheet_me, 'land', land * MARGIN * np.where(D > -.02, 1, 0))
    attr(sheet_me, 'wash', smooth((p - T_WASH) / .05) * MARGIN)
    sheet_me.update()
    return land

# ---------- the sea ----------
def water_axes():
    xs = axis(-62, 62, [(-62, .7 * K), (-26, .26 * K), (-10, .11 * K), (12, .11 * K), (30, .3 * K), (62, .7 * K)])
    ys = axis(-41, 15, [(-41, .45 * K), (-32, .24 * K), (-22, .12 * K), (-4, .11 * K), (15, .16 * K)])
    return xs, ys
WXS, WYS = water_axes(); wx_, wy_ = np.meshgrid(WXS, WYS); WX, WY = wx_.ravel(), wy_.ravel()
WD = look(SDF, WX, WY)
wF = grid(len(WYS), len(WXS)); keep = (WD[wF] < .25).any(1); wF = wF[keep]
used = np.unique(wF); remap = np.full(len(WX), -1); remap[used] = np.arange(len(used)); wF = remap[wF]; WX, WY, WD = WX[used], WY[used], WD[used]
water_me = mesh('water', np.stack([WX, WY, 0 * WX], 1), wF, WATER.m)
attr(water_me, 'flat', np.stack([WX, WY, 0 * WX], 1))
water_ob = ob('water', water_me)
wn1 = fbm(WX * .13, WY * .13, 71, 3)
WT = .500 + .145 * np.clip(np.hypot(WX + 8.4, WY - 1.0) / 46, 0, 1) ** .72 + .022 * wn1

# the boat's course: it comes forward out of the bay, past us on the right of centre
def boat_pos(p):
    t = float(np.clip((p - .60) / .40, 0, 1)); t = t * t * (1.6 - .6 * t)
    a = np.array(BOAT0, float); c = np.array((2.8, -9.6)); b = np.array((3.5, -11.3))
    q = (1 - t) ** 2 * a + 2 * (1 - t) * t * c + t * t * b
    d = 2 * (1 - t) * (c - a) + 2 * t * (b - c)
    return q, math.atan2(d[1], d[0])

def set_water(p):
    t = p * 1.0
    k = smooth((p - WT) / .07)
    amp = float(step(p, .55, .72)) * np.clip(-WD / 1.2, .12, 1)
    z = .016 + amp * (.012 * np.sin(WX * 1.9 + WY * 3.3 + t * 40 + 5 * fbm(WX * .3, WY * .3, 5, 3)) + .016 * fbm(WX * 1.4 - t * 7, WY * 2.4 + t * 6, 92, 3) +
                      .022 * fbm(WX * .7 + t * 5, WY * .9 + t * 3, 91, 3))
    # wake: two arms spreading from the stern, and the churned track
    wake = 0 * WX
    if p > .62:
        q, h = boat_pos(p); c_, s_ = math.cos(h), math.sin(h)
        ax = (WX - q[0]) * c_ + (WY - q[1]) * s_; ay = -(WX - q[0]) * s_ + (WY - q[1]) * c_          # along and across the hull
        back = -1.25 - ax                                                                         # distance behind the stern
        wob = .10 * fbm(WX * 1.7, WY * 1.7, 93, 3) * np.clip(back, 0, 4)
        arm = np.exp(-((np.abs(ay + wob) - (.30 + .30 * back)) / (.09 + .045 * back)) ** 2) * np.exp(-np.clip(back, 0, None) / 5.0)
        churn = np.exp(-(ay / (.30 + .07 * back)) ** 4) * np.exp(-np.clip(back, 0, None) / 2.4)
        wake = np.where(back > 0, np.maximum(arm, churn), 0)
        nose = 1.42 - ax                                                                          # distance back from the bow
        bow = np.exp(-((np.abs(ay) - (.06 + .46 * nose)) / .11) ** 2) * np.clip(1 - nose / 1.7, 0, 1) ** .5
        wake = np.maximum(wake, np.where(nose > 0, bow, 0)) * float(step(p, .62, .74))
        z = z + wake * .05
    X, Y, Z = curl(WX, WY, z, 1.)
    water_me.vertices.foreach_set('co', np.stack([X, Y, Z], 1).astype(np.float32).ravel())
    attr(water_me, 'water', k); attr(water_me, 'wake', wake)
    water_me.update()
    water_ob.hide_render = p < .49
    n = WATER.t.nodes; n['time'].outputs[0].default_value = t; n['foamk'].outputs[0].default_value = float(step(p, .56, .70)); n['waves'].outputs[0].default_value = float(.15 + .85 * step(p, .55, .74)); n['glit'].outputs[0].default_value = float(step(p, .68, .90))
    n['ghost'].outputs[0].default_value = .8 * float(1 - step(p, .545, .625)); n['ripple'].outputs[0].default_value = .5 + 2.4 * float(step(p, .50, .62))

# ---------- trees and rocks ----------
def simple(name, col, rough, bump=0, scale=8, col2=None, spec=.3):
    g = G(name); o = g.n('NewGeometry').outputs['Position']
    c = col
    if col2: c = g.mix(g.fit(g.noise(o, scale, 4, .65), .4, .62), col, col2)
    g.put('Base Color', c); g.put('Roughness', rough); g.put('Specular IOR Level', spec)
    if bump: g.bump((g.noise(o, scale * 2.5, 3, .65), .7, bump))
    g.haze(g.b.outputs[0]); return g
def pine_mesh(seed, mat, trunk, tiers=13, wide=.30, taper=.85, lean=0., low=.14, droop=1.):
    """a small dark pine: whorls of drooping boughs on a straight trunk, height 1"""
    R = np.random.default_rng(seed); V = []; F = []
    def tri(a, b, c): k = len(V); V.extend([a, b, c]); F.append((k, k + 1, k + 2))
    for t in range(tiers):
        u = t / (tiers - 1); z = low + (.96 - low) * u; r = (wide * (1 - u) ** taper + .035) * R.uniform(.72, 1.18)
        n = int(11 - 4 * u); rot = R.uniform(0, 6.28)
        for k in range(n):
            a = rot + 6.283 * k / n + R.uniform(-.2, .2); L = r * R.uniform(.7, 1.15)
            d = np.array((math.cos(a), math.sin(a), 0.)); s = np.array((-d[1], d[0], 0.))
            root = np.array((0, 0, z + .075)); mid = d * L * .6 + (0, 0, z + .01); tip = d * L + (0, 0, z - .035 * droop * R.uniform(.4, 1.4))
            w = L * .34
            tri(root, mid + s * w, tip); tri(root, tip, mid - s * w)
    tri((-.03, 0, .84), (.03, 0, .84), (0, 0, 1.06)); tri((0, -.03, .84), (0, .03, .84), (0, 0, 1.06))
    V = [(v[0] + lean * v[2] ** 2, v[1], v[2]) for v in V]
    me = mesh(f'pine{seed}', V, F, mat, False)
    n0 = len(V)
    bm = bmesh.new(); bm.from_mesh(me)
    geo = bmesh.ops.create_cone(bm, cap_ends=False, segments=5, radius1=.035, radius2=.01, depth=.7)
    bmesh.ops.translate(bm, verts=geo['verts'], vec=(0, 0, .35)); bm.to_mesh(me); bm.free()
    me.materials.append(trunk)
    mi = np.zeros(len(me.polygons), np.int32); mi[len(F):] = 1; me.polygons.foreach_set('material_index', mi); return me
PINEM = [simple('pine_a', (.010, .030, .016), .85, 0, 6, (.028, .060, .022)), simple('pine_b', (.022, .048, .018), .85, 0, 5, (.050, .082, .026))]
TRUNK = simple('trunk', (.045, .028, .018), .9)
PINES = [pine_mesh(100 + k, PINEM[k % 2].m, TRUNK.m) for k in range(6)]
PINES += [pine_mesh(110, PINEM[0].m, TRUNK.m, 9, .44, .6, 0., .22), pine_mesh(111, PINEM[1].m, TRUNK.m, 7, .34, .35, .22, .42, .4),
          pine_mesh(112, PINEM[0].m, TRUNK.m, 17, .19, 1.0, 0., .10, 1.6), pine_mesh(113, PINEM[1].m, TRUNK.m, 6, .40, .25, -.12, .50, .2)]

def ground_at(x, y):
    i = np.clip(np.searchsorted(XS, x) - 1, 0, len(XS) - 2); j = np.clip(np.searchsorted(YS, y) - 1, 0, len(YS) - 2)
    u = (x - XS[i]) / (XS[i + 1] - XS[i]); v = (y - YS[j]) / (YS[j + 1] - YS[j])
    A = LH.reshape(len(YS), len(XS)); T = T_LAND.reshape(len(YS), len(XS))
    def at(A): return (A[j, i] * (1 - u) + A[j, i + 1] * u) * (1 - v) + (A[j + 1, i] * (1 - u) + A[j + 1, i + 1] * u) * v
    return at(A), at(T)
def tree_places():
    R = np.random.default_rng(31); P = []
    for x, y in TREE_MARKS: P.append((x, y, R.uniform(.42, .62), 1))              # the drawn ones, a little taller
    for x, y in TREE_MARKS:                                                       # and the woods that gather round them
        for _ in range(24):
            P.append((x + R.normal(0, .75), y + R.normal(0, .65), R.uniform(.17, .48), 0))
    n = 52000; x = R.uniform(-40, 42, n); y = R.uniform(-14, 44, n)
    wood = fbm(x * .16, y * .16, 95, 4); keep_ = wood > .16
    for a, b in zip(x[keep_], y[keep_]): P.append((float(a), float(b), R.uniform(.15, .40), 0))
    a = np.array(P); d = look(SDF, a[:, 0], a[:, 1]); h, t = ground_at(a[:, 0], a[:, 1])
    h2, _ = ground_at(a[:, 0] + .25, a[:, 1]); h3, _ = ground_at(a[:, 0], a[:, 1] + .25)
    slope = np.hypot(h2 - h, h3 - h) / .25
    bare = np.exp(-(((a[:, 0] - 2.2) ** 2 + (a[:, 1] - 12.4) ** 2) / 3.6 ** 2) ** 2) * (d < 2.2) + (cKDTree(_sp).query(a[:, :2])[0] < .5)
    ok = (bare < .3) & (d > .62) & (slope < 1.25) & (h < 6.8 + fbm(a[:, 0] * .3, a[:, 1] * .3, 96, 2)) & (a[:, 1] < 43)
    return a[ok], h[ok], t[ok]
TA, TZ, TT = tree_places(); R = np.random.default_rng(33)
TREES = []
for k, ((x, y, s, m), z, t) in enumerate(zip(TA, TZ, TT)):
    o = ob('tree', PINES[int(R.integers(len(PINES)))], (x, y, z - .03)); o['wide'] = float(R.uniform(.8, 1.25)); o.rotation_euler = (R.normal(0, .04), R.normal(0, .04), R.uniform(0, 6.28))
    TREES.append((o, float(s), float(t) + .025 + .06 * float(R.random()) - (.02 if m else 0), float(z), bool(m)))

def rock_mesh(seed, mat):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1)
    V = np.array([v.co for v in bm.verts]); F = [[v.index for v in f.verts] for f in bm.faces]; bm.free()
    R = np.random.default_rng(seed); V = V * (1 + .42 * fbm(V[:, 0] * 1.4 + V[:, 2], V[:, 1] * 1.4 - V[:, 2], seed, 4))[:, None]
    for _ in range(9):
        nn = R.normal(size=3); nn /= np.linalg.norm(nn); h = V @ nn - R.uniform(.5, .85); V = V - np.where(h > 0, h, 0)[:, None] * nn
    V[:, 2] *= .7
    me = mesh(f'rock{seed}', V, F, mat, True); me.set_sharp_from_angle(angle=math.radians(34)); return me
ROCKDRY = simple('rockdry', (.060, .060, .052), .75, .07, 3, (.22, .20, .165))
ROCKWET = simple('rockwet', (.006, .008, .008), .14, .05, 4, (.030, .030, .024), .6)
ROCKS_ME = [rock_mesh(200 + k, (ROCKWET if k < 4 else ROCKDRY).m) for k in range(8)]
ROCKS = []
def add_rocks():
    R = np.random.default_rng(45)
    def along(P, gap, inside):
        seg = np.diff(P, axis=0); arc = np.concatenate([[0], np.cumsum(np.hypot(seg[:, 0], seg[:, 1]))])
        for s in np.arange(0, arc[-1], gap):
            x = np.interp(s, arc, P[:, 0]); y = np.interp(s, arc, P[:, 1])
            if not (-30 < x < 34 and -22 < y < 16): continue
            x += R.normal(0, .22); y += R.normal(0, .22); d = float(look(SDF, x, y))
            if d < -.5 or d > .9: continue
            if np.hypot(x - 2.2, y - 12.4) < 3.6 and R.random() < .96: continue
            wet = d < .12; size = min(.48, .075 * math.exp(R.normal(0, .72)))
            o = ob('rock', ROCKS_ME[int(R.integers(4)) + (0 if wet else 4)], (x, y, 0)); o.rotation_euler = (R.normal(0, .25), R.normal(0, .25), R.uniform(0, 6.28))
            h, t = ground_at(np.array(x), np.array(y))
            ROCKS.append((o, size, float(t), float(max(h, 0)) - size * .15 if d > 0 else -size * .1))
    along(MAIN, .11, True)
    for q in ISLES: along(np.concatenate([q, q[:1]]), .09, True)
add_rocks()
def add_scree():
    R = np.random.default_rng(46)
    for cx, cy, r in ((-10.5, -9.0, 3.2), (16.5, -3.0, 3.0), (-10.2, 5.0, 2.0)):
        n = 0
        while n < 420:
            x, y = cx + R.normal(0, r * .55), cy + R.normal(0, r * .55); d = float(look(SDF, x, y))
            if not (-.35 < d < .35): continue
            size = min(.16, .032 * math.exp(R.normal(0, .65))); n += 1
            o = ob('scree', ROCKS_ME[int(R.integers(4)) + (0 if d < .1 else 4)], (x, y, 0)); o.rotation_euler = tuple(R.uniform(0, 6.28, 3))
            h, t = ground_at(np.array(x), np.array(y)); ROCKS.append((o, size, float(t), float(max(h, 0)) * .5 if d > 0 else 0.))
add_scree()

def set_growth(p):
    for o, s, t, z, m in TREES:
        g = float(step(p, t, t + .055)); o.hide_render = g < .02
        o.scale = (s * (.35 + .65 * g) * o['wide'], s * (.35 + .65 * g) * o['wide'], s * g)
        if not o.hide_render:
            o.location.z = curl(np.array(o.location.x), np.array(o.location.y), np.array(z - .03), 1)[2] if o.location.y > 42 else z - .03
    for o, s, t, z in ROCKS:
        g = float(step(p, t - .005, t + .05)); o.hide_render = g < .02; o.scale = (s * g, s * g, s * g); o.location.z = z * g
print('trees', len(TREES), 'rocks', len(ROCKS), flush=True)

# ---------- the boat: flat ink on the sheet, then it stands up ----------
def boat_parts():
    mats = {}
    def m(name, col, rough, ink=True):
        g = G(name); k = g.value('life', 0.); g.put('Base Color', g.mix(k, INKC, col)); g.put('Roughness', g.mix(k, (.6, .6, .6), (rough,) * 3)); g.haze(g.b.outputs[0]); mats[name] = g; return g
    m('hull', (.62, .60, .54), .35); m('keel', (.020, .055, .062), .28); m('wood', (.20, .10, .042), .5); m('sail', (.80, .76, .65), .7)
    mats['sail'].b.inputs['Subsurface Weight'].default_value = 0.
    emp = bpy.data.objects.new('boat', None); sc.collection.objects.link(emp)
    parts = []
    def child(name, V, F, mat, sm=True):
        o = ob(name, mesh(name, V, F, mat, sm)); o.parent = emp; parts.append(o); return o
    # hull: lofted along x, pointed bow at +x, flat transom aft
    n, mseg = 44, 25; V = []; V2 = []
    for i in range(n):
        u = i / (n - 1); x = -1.05 + 2.17 * u
        half = .40 * math.sin(min(1, u * .72 + .26) * math.pi) ** .75 if u < .995 else .012
        sheer = .34 + .10 * u * u - .02 * math.sin(u * math.pi); bottom = .0 + .30 * max(0, (u - .82) / .18) ** 2 + .12 * max(0, (.14 - u) / .14)
        for j in range(mseg):
            a = math.pi * j / (mseg - 1)
            V.append((x, -half * math.cos(a) * (1 - .12 * math.sin(a) ** 8), sheer - (sheer - bottom) * math.sin(a) ** .72))
    F = grid(n, mseg)
    hullo = child('hull', V, F, mats['hull'].m)
    hullo.data.materials.append(mats['keel'].m)
    zc = np.array(V)[np.array(F)][:, :, 2].mean(1); hullo.data.polygons.foreach_set('material_index', (zc < .14).astype(np.int32))
    deck = []
    for i in range(n): deck.append((V[i * mseg], V[i * mseg + mseg - 1]))
    DV = [p for pr in deck for p in ((pr[0][0], pr[0][1], pr[0][2] - .03), (pr[1][0], pr[1][1], pr[1][2] - .03))]
    child('deck', DV, grid(n, 2), mats['wood'].m)
    child('transom', V[:mseg], [list(range(mseg))], mats['hull'].m, False)
    def rod(a, b, r, mat):
        a = Vector(a); b = Vector(b); d = (b - a).normalized(); s = d.orthogonal().normalized(); t = d.cross(s); seg = 8
        V = [tuple(c + (s * math.cos(6.283 * k / seg) + t * math.sin(6.283 * k / seg)) * r) for c in (a, b) for k in range(seg)]
        child('rod', V, [(k, (k + 1) % seg, seg + (k + 1) % seg, seg + k) for k in range(seg)], mat)
    rod((.05, 0, .34), (.05, 0, 2.36), .026, mats['wood'].m); rod((.05, 0, .58), (-1.0, -.42, .60), .018, mats['wood'].m)
    def sail(tri, belly, name):
        a, b, c = [np.array(q, float) for q in tri]; n = 20; V = []; F = []; idx = {}
        for i in range(n + 1):
            for j in range(n + 1 - i):
                u, v = i / n, j / n; w = 1 - u - v
                q = a * w + b * u + c * v
                q[1] += -belly * (27 * u * v * w * .8 + 3.2 * u * v + .9 * w * v)
                idx[i, j] = len(V); V.append(tuple(q))
        for i in range(n):
            for j in range(n - i):
                F.append((idx[i, j], idx[i + 1, j], idx[i, j + 1]))
                if j < n - i - 1: F.append((idx[i + 1, j], idx[i + 1, j + 1], idx[i, j + 1]))
        child(name, V, F, mats['sail'].m)
    p3 = lambda q, y: (q[0], y, q[1])
    sail((p3(MAIN2D[0], 0), p3(MAIN2D[1], 0), p3(MAIN2D[2], -.40)), .34, 'mainsail')
    sail((p3(JIB2D[0], 0), p3(JIB2D[1], 0), p3(JIB2D[2], -.14)), .27, 'jib')
    return emp, mats
BOAT, BMATS = boat_parts()
def set_boat(p):
    stand = float(step(p, .465, .575))
    BOAT.hide_render = False
    for o in BOAT.children: o.hide_render = p < .452
    q, head = boat_pos(p)
    heel = math.radians(7) * step(p, .66, .80)
    roll = lerp(math.radians(-89.0), float(heel), stand)                    # lying flat like the drawing, then upright
    turn = lerp(0., head, float(step(p, .56, .70)))
    bob = .018 * math.sin(p * 46) * stand
    BOAT.location = (q[0], q[1], .035 + bob - .05 * stand); BOAT.rotation_euler = (roll, math.radians(1.6) * math.sin(p * 33) * stand, turn)
    BOAT.scale = (lerp(1.0, 1.3, stand),) * 3 if p > .452 else (.001,) * 3
    for g in BMATS.values(): g.t.nodes['life'].outputs[0].default_value = float(step(p, .462, .545))

# ---------- the pen ----------
def pen_parts():
    steel = G('steel'); o = steel.n('TexCoord').outputs['Object']
    steel.put('Base Color', steel.mix(steel.fit(steel.noise(o, 4, 4, .65), .4, .62), (.30, .25, .17), (.52, .47, .37))); steel.put('Metallic', 1.)
    steel.put('Roughness', steel.fit(steel.noise(o, 14, 3, .6), .35, .65, .16, .34))
    steel.bump((steel.noise(o, 3, 3, .5, (14, .2, 1)), .25, .004))
    inkw = G('inkwet'); inkw.put('Base Color', (.004, .003, .003)); inkw.put('Roughness', .025); inkw.put('IOR', 1.45)
    wood = G('penwood'); ow = wood.n('TexCoord').outputs['Object']
    wood.put('Base Color', wood.mix(wood.fit(wood.noise(ow, 3, 5, .65, (.12, 3, 3)), .38, .62), (.030, .012, .006), (.14, .060, .025))); wood.put('Roughness', .28)
    emp = bpy.data.objects.new('pen', None); sc.collection.objects.link(emp)
    def child(name, V, F, mat, solid=0.):
        o = ob(name, mesh(name, V, F, mat)); o.parent = emp
        if solid: md = o.modifiers.new('s', 'SOLIDIFY'); md.thickness = solid; md.offset = 0
        return o
    # the nib lies along +x from its point at the origin: a curved steel leaf, slit to the breather hole
    L = 2.3; nu, nv = 120, 40
    U = np.linspace(0, 1, nu); V_ = []
    half = np.interp(U, [0, .03, .12, .30, .46, .55, .68, .85, 1], [.008, .035, .10, .24, .34, .30, .27, .30, .30])
    for i, u in enumerate(U):
        x = u * L
        for j in range(nv):
            v = j / (nv - 1) * 2 - 1
            ang = v * lerp(.5, 1.75, min(1, u * 1.4)); r = half[i] / max(math.sin(min(abs(lerp(.5, 1.75, min(1, u * 1.4))), 1.5708)), .3)
            V_.append((x, r * math.sin(ang), r * math.cos(ang) - r + .10 * u ** .7 + .02 * u))
    F = grid(nu, nv)
    Vn = np.array(V_); c = Vn[F].mean(1); uu = c[:, 0] / L; vv = np.abs(c[:, 1])
    slit = (uu < .46) & (vv < .006 + .004 * uu); hole = ((uu - .47) * L / .075) ** 2 + (c[:, 1] / .062) ** 2 < 1
    child('nib', V_, F[~(slit | hole)], steel.m, .022)
    def tube(name, prof, mat, seg=48):
        t = np.arange(seg) * 2 * math.pi / seg
        V = [(x, r * math.cos(a), r * math.sin(a) + z) for x, r, z in prof for a in t]
        F = []
        for i in range(len(prof) - 1):
            for k in range(seg): F.append((i * seg + k, i * seg + (k + 1) % seg, (i + 1) * seg + (k + 1) % seg, (i + 1) * seg + k))
        child(name, V, F, mat)
    tube('ferrule', [(1.95, .02, -.02), (1.96, .33, -.03), (2.5, .34, -.03), (2.55, .38, -.03), (3.2, .39, -.03)], steel.m)
    tube('holder', [(3.15, .37, -.03), (3.3, .42, -.03), (5.0, .46, -.03), (8.0, .37, -.03), (13.0, .16, -.03), (13.2, .005, -.03)], wood.m)
    # ink held in the nib, and the bead under the point
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1); BV = np.array([v.co for v in bm.verts]); BF = [[v.index for v in f.verts] for f in bm.faces]; bm.free()
    child('held', BV * (.30, .055, .012) + (.36, 0, .045), BF, inkw.m)
    child('bead', BV * (.075, .048, .030) + (.052, 0, .004), BF, inkw.m)
    return emp, inkw
PEN, INKW = pen_parts()
rib_me = bpy.data.meshes.new('rib'); ribbon = ob('ribbon', rib_me)
def pen_s(p): return float(keyed_pen(p))
def keyed_pen(p): return np.interp(p, [0, .02, .05, .08, .105, .118, 1], [.55, .80, 1.45, 2.2, 3.0, SLEN, SLEN])
def set_pen(p):
    s = pen_s(p)
    lift = float(step(p, .113, .15)); PEN.hide_render = p > .165
    for o in PEN.children: o.hide_render = PEN.hide_render
    q = pen_at(s)
    PEN.location = (q[0] + 1.2 * lift, q[1] - .4 * lift, .012 + 2.6 * lift)
    wig = .03 * math.sin(p * 190)
    PEN.rotation_euler = (math.radians(14), math.radians(-37 - 6 * lift + 60 * wig * .1), math.radians(24 + wig * 25))
    SHEET.t.nodes['pen'].outputs[0].default_value = s if p < .118 else SLEN + 2 + (p - .118) * 90
    # the wet bead of the line: it stands proud behind the point, then sinks as it dries
    ribbon.hide_render = p > .2
    if ribbon.hide_render: return
    a = np.arange(.0, s, .012)
    if len(a) < 3: a = np.linspace(0, s, 3)
    Q = np.stack([pen_at(v) for v in a]); T = np.gradient(Q, axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-9; Nn = np.stack([-T[:, 1], T[:, 0]], 1)
    wetk = np.clip(1 - ((s - a) / 1.7), 0, 1) ** .8 * (1 - float(step(p, .118, .2)))
    w = .050 * (1 + .34 * fbm(a * 3.1, a * 0, 7, 3)) * smooth(wetk * 2.5) * smooth(a / .25)
    w = w * (1 + .5 * np.exp(-((s - a) / .10) ** 2))
    ang = np.linspace(0, math.pi, 9)
    P = np.stack([Q[:, :1] + Nn[:, :1] * w[:, None] * np.cos(ang), Q[:, 1:] + Nn[:, 1:] * w[:, None] * np.cos(ang), .012 + w[:, None] * .42 * np.sin(ang)], -1).reshape(-1, 3)
    old = ribbon.data; ribbon.data = mesh('rib', P, grid(len(a), 9), INKW.m); bpy.data.meshes.remove(old)

# ---------- mist in the valleys ----------
def mist_material():
    g = G('mist', False); uv = g.attr('uv', True); q = g.sep(uv); o = g.n('NewGeometry').outputs['Position']; t = g.value('time', 0.)
    mv = g.n('CombineXYZ'); g.l(g.mul(t, 4.), mv.inputs[0]); w = g.vmath('ADD', o, mv.outputs[0])
    nz = g.fit(g.noise(w, .34, 6, .66, (2.6, 1, .6)), .46, .72)
    edge = g.mul(g.fit(q[0], 0., .25), g.fit(q[0], 1., .75)); vert = g.mul(g.fit(q[1], 0., .35), g.fit(q[1], 1., .45))
    a = g.mul(g.mul(g.mul(nz, edge), vert), g.value('k', 0.))
    tr = g.n('BsdfTransparent'); em = g.n('Emission'); em.inputs[0].default_value = (.80, .84, .82, 1); em.inputs[1].default_value = .92
    mx = g.n('MixShader'); g.l(a, mx.inputs[0]); g.l(tr.outputs[0], mx.inputs[1]); g.l(em.outputs[0], mx.inputs[2]); g.l(mx.outputs[0], g.out.inputs[0]); return g
MIST = mist_material(); MISTS = []
for x, y, w, z, h in ((-6, 15.0, 17, .5, 2.0), (8, 17.5, 16, .7, 2.2), (-14, 9, 11, .5, 1.7), (16, 12, 14, .4, 1.6), (0, 29, 30, 1.6, 1.2), (-22, 17, 18, .8, 1.8), (24, 21, 20, 1.0, 1.8), (3, 13.5, 9, .15, .9)):
    V = [(x - w / 2, y, z - h * .4), (x + w / 2, y, z - h * .4), (x + w / 2, y, z + h), (x - w / 2, y, z + h)]
    me = mesh('mist', V, [(0, 1, 2, 3)], MIST.m); attr(me, 'uv', np.array([(0, 0, 0), (1, 0, 0), (1, 1, 0), (0, 1, 0)], np.float32))
    o = ob('mist', me); o.visible_shadow = o.visible_diffuse = o.visible_glossy = False; MISTS.append(o)

# ---------- sky and light ----------
def toward(az, el):
    """az: degrees from north-on-screen (+y) towards the left"""
    a, e = math.radians(az), math.radians(el); return Vector((-math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)))
SUNDIR = toward(66, 17)
def sun_light():
    l = bpy.data.lights.new('sun', 'SUN'); o = ob('sun', l); l.angle = math.radians(1.4); return o
SUN = sun_light()
wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True
def world():
    g = G.__new__(G); g.t = wd.node_tree; g.t.nodes.clear()
    tc = g.n('TexCoord').outputs['Generated']; q = g.sep(tc); z = q[2]
    ramp = g.n('ValToRGB'); g.l(g.math('MAXIMUM', z, 0.), ramp.inputs[0]); e = ramp.color_ramp.elements
    stops = [(0, (.56, .70, .72)), (.05, (.46, .64, .72)), (.14, (.27, .47, .66)), (.36, (.15, .31, .55)), (1, (.08, .17, .38))]
    while len(e) < len(stops): e.new(.5)
    for i, (p_, c) in enumerate(stops): e[i].position = p_; e[i].color = (*c, 1)
    col = ramp.outputs[0]
    gd = toward(27, 7)
    dot = g.n('VectorMath', operation='DOT_PRODUCT'); g.l(tc, dot.inputs[0]); dot.inputs[1].default_value = gd; dt = g.math('MAXIMUM', dot.outputs['Value'], 0.)
    col = g.mix(g.math('MULTIPLY', g.math('POWER', dt, 11.), .9), col, (1.05, .80, .42))
    col = g.mix(g.math('POWER', dt, 130.), col, (1.7, 1.32, .72))
    cl = g.noise(tc, 3.2, 8, .64, (1.0, 1.0, .22))
    ck = g.mul(g.fit(cl, .50, .74), g.fit(z, .02, .12))
    ccol = g.mix(g.math('POWER', dt, 6.), (.80, .84, .86), (1.05, .93, .70))
    col = g.mix(g.mul(ck, .75), col, ccol)
    seen = g.n('LightPath').outputs['Is Camera Ray']
    col = g.mix(g.fit(z, 0., -.12), col, g.mix(seen, (.22, .23, .22), (.95, .68, .37)))
    bg = g.n('Background'); g.l(col, bg.inputs[0]); g.l(g.value('k', 1.), bg.inputs[1]); wo = g.n('OutputWorld'); g.l(bg.outputs[0], wo.inputs[0])
    return g
WORLD = world()
# a soft window, high on the left, for the close work: it is what the wet ink mirrors
def area(name, loc, target, size, power, col):
    l = bpy.data.lights.new(name, 'AREA'); l.shape = 'DISK'; l.size = size; l.energy = power; l.color = col; o = ob(name, l, loc)
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False; return o
Q0 = pen_at(1.2)
WIN = area('window', (Q0[0] - 4.6, Q0[1] + 4.1, 5.6), (Q0[0], Q0[1], 0), 2.6, 170, (.85, .92, 1.0))
def set_light(p):
    t = float(step(p, .30, .85))
    low = float(step(p, .09, .17) * (1 - step(p, .37, .52)))
    d = toward(lerp(84, 102, t), lerp(14, 17, t) - 6.0 * low)
    SUN.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    SUN.data.energy = lerp(3.4, 5.0, t) * (1 + .36 * low); SUN.data.color = (1.0, lerp(lerp(.92, .85, t), .82, low), lerp(lerp(.80, .64, t), .56, low))
    WORLD.t.nodes['k'].outputs[0].default_value = float(lerp(.80, 1.0, step(p, .1, .7)) * (1 - .22 * low))
    k = 1 - float(step(p, .12, .26)); WIN.data.energy = 170 * k; WIN.hide_render = k < .01
    mk = float(step(p, .68, .86))
    MIST.t.nodes['k'].outputs[0].default_value = .85 * mk; MIST.t.nodes['time'].outputs[0].default_value = p
    for o in MISTS: o.hide_render = mk < .01
    hz = float(step(p, .45, .80))
    for g in [SHEET, WATER, ROCKDRY, ROCKWET, TRUNK, *PINEM, *BMATS.values()]: g.t.nodes['haze'].outputs[0].default_value = hz
    SHEET.t.nodes['near'].outputs[0].default_value = float(1 - .8 * step(p, .13, .34))
    SHEET.t.nodes['curlglow'].outputs[0].default_value = float(step(p, .45, .75))
    SHEET.t.nodes['bleed'].outputs[0].default_value = float(step(p, .44, .60))
    SHEET.t.nodes['smoothpaper'].outputs[0].default_value = float(step(p, 14 / 119, 22 / 119))
    SHEET.t.nodes['warm'].outputs[0].default_value = low
    SHEET.t.nodes['contk'].outputs[0].default_value = float(step(p, .17, .30))
    SHEET.t.nodes['boatk'].outputs[0].default_value = float(1 - step(p, .452, .47))
    SHEET.t.nodes['shadek'].outputs[0].default_value = float(step(p, .12, .2))

# ---------- camera: look at, distance, azimuth (towards the right), height angle, lens, aperture, lens shift ----------
def keyed(K_, p):
    """a smooth monotone curve through the keys, so nothing overshoots"""
    K_ = np.array(K_, float); t = K_[:, 0]; i = int(np.clip(np.searchsorted(t, p, 'right') - 1, 0, len(t) - 2)); h = np.diff(t); d = np.diff(K_[:, 1:], axis=0) / h[:, None]; m = np.zeros_like(K_[:, 1:])
    for j in range(1, len(t) - 1):
        a, b = d[j - 1], d[j]; w1, w2 = 2 * h[j] + h[j - 1], h[j] + 2 * h[j - 1]; ok = a * b > 0; m[j] = np.where(ok, (w1 + w2) / (w1 / np.where(ok, a, 1) + w2 / np.where(ok, b, 1)), 0)
    m[0] = d[0] * .3
    u = min(1, max(0, (p - t[i]) / h[i])); return (2 * u ** 3 - 3 * u * u + 1) * K_[i, 1:] + (u ** 3 - 2 * u * u + u) * h[i] * m[i] + (-2 * u ** 3 + 3 * u * u) * K_[i + 1, 1:] + (u ** 3 - u * u) * h[i] * m[i + 1]
def C(f, x, y, z, dist, az, el, lens, ap, sy): return (f / (N - 1), x, y, z, math.log(dist), az, el, lens, math.log(ap), sy)
Qa, Qb, Qc = pen_at(1.0), pen_at(2.0), pen_at(3.2)
KD = [C(0, Qa[0] - .12, Qa[1] - .30, .05, 5.6, 48, 45, 68, .12, 0),
      C(8, Qb[0] - .05, Qb[1] - .3, .03, 6.4, 42, 48, 62, .11, 0),
      C(15, Qc[0] + .1, Qc[1] - .7, 0, 10, 28, 52, 52, .09, 0),
      C(21, -12.0, -1.6, 0, 20, 10, 55, 46, .06, 0),
      C(30, -5.0, -2.2, 0, 37, 0, 55, 42, .04, 0),
      C(45, -.6, -.4, 0, 57, 5, 45, 40, .02, 0),
      C(62, -.4, -1.5, .8, 50, 1, 31, 36, .02, 0),
      C(84, .1, -1.0, 1.9, 37.5, -.7, 14.5, 30, .012, .02),
      C(102, .3, -1.6, 3.0, 27.5, -1.0, 6.2, 28, .007, .022),
      C(119, .4, -2.0, 3.7, 23.2, -1.2, 2.6, 27, .007, -.018)]
KM = [C(0, Qa[0] + .14, Qa[1] + .06, .05, 9.0, 48, 46, 62, .12, 0),
      C(8, Qb[0] + .16, Qb[1] - .02, .03, 9.6, 42, 49, 58, .11, 0),
      C(15, Qc[0] + .1, Qc[1] - .6, 0, 13.5, 28, 54, 48, .09, 0),
      C(21, -11.0, -2.0, 0, 28, 10, 58, 42, .06, 0),
      C(30, -4.0, -3.0, 0, 52, 0, 60, 40, .04, 0),
      C(45, -.4, -2.0, 0, 70, 4, 52, 38, .02, 0),
      C(62, -.2, -3.5, .8, 61, 1, 37, 34, .02, 0),
      C(84, .7, -4.0, 1.5, 43, -.6, 21, 30, .012, 0),
      C(102, 1.4, -4.5, 3.0, 31, -1.0, 11, 28, .007, .015),
      C(119, 1.9, -4.5, 3.9, 23.5, -1.0, 4.0, 28, .007, .015)]
cd = bpy.data.cameras.new('cam'); co = ob('cam', cd); sc.camera = co; cd.dof.use_dof = True; cd.clip_start = .05; cd.clip_end = 900; cd.sensor_width = 36; cd.sensor_fit = 'AUTO'
def camera(p):
    x, y, z, ld, az, el, lens, lap, sy = keyed(KM if TALL else KD, p); d = math.exp(ld); az, el = math.radians(az), math.radians(el)
    v = Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el))); T = Vector((x, y, z)); co.location = T + v * d
    co.rotation_euler = (-v).to_track_quat('-Z', 'Y').to_euler(); cd.lens = lens; cd.shift_y = sy; cd.dof.focus_distance = d; cd.dof.aperture_fstop = (lens / 1000) / math.exp(lap)

sc.render.engine = 'CYCLES'; c = sc.cycles; c.device = 'CPU'; c.samples = SPP; c.use_adaptive_sampling = True; c.adaptive_threshold = arg('thr', .03); c.adaptive_min_samples = 6
c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 3; c.diffuse_bounces = 1; c.glossy_bounces = 2; c.transmission_bounces = 3; c.transparent_max_bounces = 12; c.volume_bounces = 0
c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 4; c.filter_width = 1.4; c.seed = 0
sc.render.resolution_x, sc.render.resolution_y = W, H
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
def setup(p):
    set_sheet(p); set_water(p); set_growth(p); set_boat(p); set_pen(p); set_light(p); camera(p)
    sc.view_settings.exposure = float(keyed([(0, .34), (.3, .30), (.5, .56), (.7, .52), (1, .48)], p)[0]) + arg('ex', 0.)

def frames():
    s = arg('frames', 'all')
    if s == 'all': return range(N)
    if ':' in s: return range(*map(int, s.split(':')))
    return [int(x) for x in s.split(',')]
os.makedirs(OUT, exist_ok=True)
for f in frames():
    fn = f'{OUT}/f{f:03d}.png'
    if os.path.exists(fn) and '--over' not in argv: continue
    t0 = time.time(); setup(f / (N - 1)); t1 = time.time()
    sc.render.filepath = os.path.abspath(fn); bpy.ops.render.render(write_still=True); print('FRAME', f, round(t1 - t0, 1), round(time.time() - t1, 1), flush=True)
