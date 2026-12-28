# The sky and the sea of cloud, ray marched with numba. Everything is made in code; no photographs.
# World: x east, y north, z up, in kilometres. Returns linear light.
import numpy as np, math
from numba import njit, prange

def _periodic_noise(n, cells, seed):
    R = np.random.default_rng(seed)
    g = R.standard_normal((cells, cells, cells, 3)).astype(np.float32)
    g /= np.linalg.norm(g, axis=-1, keepdims=True)
    t = (np.arange(n) + .5) * cells / n
    i = t.astype(int); f = (t - i).astype(np.float32)
    out = np.zeros((n, n, n), np.float32)
    s = f * f * f * (f * (f * 6 - 15) + 10)
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                gr = g[np.ix_((i + a) % cells, (i + b) % cells, (i + c) % cells)]
                d = gr[..., 0] * (f - a)[:, None, None] + gr[..., 1] * (f - b)[None, :, None] + gr[..., 2] * (f - c)[None, None, :]
                w = (s if a else 1 - s)[:, None, None] * (s if b else 1 - s)[None, :, None] * (s if c else 1 - s)[None, None, :]
                out += d * w
    return out

def _worley(n, cells, seed):
    R = np.random.default_rng(seed)
    pts = R.random((cells, cells, cells, 3)).astype(np.float32)
    t = (np.arange(n) + .5) * cells / n
    i = t.astype(int); f = (t - i).astype(np.float32)
    best = np.full((n, n, n), 9., np.float32)
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            for c in (-1, 0, 1):
                p = pts[np.ix_((i + a) % cells, (i + b) % cells, (i + c) % cells)]
                dx = a + p[..., 0] - f[:, None, None]; dy = b + p[..., 1] - f[None, :, None]; dz = c + p[..., 2] - f[None, None, :]
                best = np.minimum(best, dx * dx + dy * dy + dz * dz)
    return 1 - np.clip(np.sqrt(best), 0, 1)

def _norm(a):
    lo, hi = np.percentile(a, [1, 99]); return np.clip((a - lo) / (hi - lo), 0, 1).astype(np.float32)

def make_textures():
    n = 96
    perlin = _norm(_periodic_noise(n, 6, 1) + .5 * _periodic_noise(n, 12, 2) + .25 * _periodic_noise(n, 24, 3))
    billow = _norm(_worley(n, 6, 4) * .62 + _worley(n, 12, 5) * .26 + _worley(n, 24, 6) * .12)
    base = _norm(perlin * .45 + billow * .75)
    detail = _norm(_worley(48, 6, 7) * .6 + _worley(48, 12, 8) * .3 + _worley(48, 24, 9) * .1)
    cover = _norm(_periodic_noise(n, 4, 10) + .5 * _periodic_noise(n, 9, 11) + .25 * _periodic_noise(n, 19, 12))[:, :, 0].copy()
    wisp = _norm(_periodic_noise(n, 8, 13) + .6 * _periodic_noise(n, 17, 14) + .4 * _periodic_noise(n, 37, 15))[:, :, 5].copy()
    return base, detail, cover, wisp

@njit(fastmath=True, inline='always')
def tri(T, x, y, z):
    n = T.shape[0]
    x = x * n - .5; y = y * n - .5; z = z * n - .5
    ix = int(math.floor(x)); iy = int(math.floor(y)); iz = int(math.floor(z))
    fx = x - ix; fy = y - iy; fz = z - iz
    ix %= n; iy %= n; iz %= n
    jx = (ix + 1) % n; jy = (iy + 1) % n; jz = (iz + 1) % n
    a = T[ix, iy, iz] * (1 - fz) + T[ix, iy, jz] * fz
    b = T[ix, jy, iz] * (1 - fz) + T[ix, jy, jz] * fz
    c = T[jx, iy, iz] * (1 - fz) + T[jx, iy, jz] * fz
    d = T[jx, jy, iz] * (1 - fz) + T[jx, jy, jz] * fz
    return (a * (1 - fy) + b * fy) * (1 - fx) + (c * (1 - fy) + d * fy) * fx

@njit(fastmath=True, inline='always')
def bil(T, x, y):
    n = T.shape[0]
    x = x * n - .5; y = y * n - .5
    ix = int(math.floor(x)); iy = int(math.floor(y))
    fx = x - ix; fy = y - iy
    ix %= n; iy %= n; jx = (ix + 1) % n; jy = (iy + 1) % n
    return (T[ix, iy] * (1 - fy) + T[ix, jy] * fy) * (1 - fx) + (T[jx, iy] * (1 - fy) + T[jx, jy] * fy) * fx

BOT, TOP = 1.0, 2.5

# clearings in the cloud over the water: centre x, y, half length, half width (km), and the way they lie
HOLES = ((30.0, 17.0, 22.0, 6.5, .60), (-20.0, 19.0, 28.0, 7.0, 2.53), (-3.5, 30.0, 20.0, 4.6, 1.85), (-58.0, 43.0, 58.0, 6.0, 2.55))

@njit(fastmath=True, inline='always')
def clearing(px, py, C):
    # 0 under full cloud, 1 over open water, with a wide soft way between
    best = 0.
    wx = (bil(C, px / 47. + .11, py / 47. + .43) - .5) * 11. + (bil(C, px / 17. + .71, py / 17.) - .5) * 3.0
    wy = (bil(C, py / 41. + .57, px / 41. + .19) - .5) * 11. + (bil(C, py / 15. + .23, px / 15. + .9) - .5) * 3.0
    px = px + wx; py = py + wy
    for k in range(len(HOLES)):
        cx, cy, al, ac, a = HOLES[k]
        u = (px - cx) * math.cos(a) + (py - cy) * math.sin(a)
        v = -(px - cx) * math.sin(a) + (py - cy) * math.cos(a)
        q = math.sqrt((u / al) ** 2 + (v / ac) ** 2)
        e = min(1., max(0., (1.50 - q) / .60))
        best = max(best, e * e * (3. - 2. * e))
    return best

@njit(fastmath=True, inline='always')
def waves(Wp, u, v, lu, lv, feat, dz, t):
    # noise drawn across the view, faded out before it gets finer than the picture can hold
    px = feat * max(.03, -dz) * 2500. / t
    keep = min(1., max(0., (px - 1.5) / 4.))
    return (bil(Wp, v / lv + .37, u / lu + .2) - .5) * keep

@njit(fastmath=True)
def density(px, py, pz, B, D, C, cover_bias, fine):
    if pz < BOT or pz > TOP:
        return 0.
    cov = bil(C, px / 23.0 + .13, py / 23.0 + .71) * .65 + bil(C, px / 7.7 + .5, py / 7.7 + .2) * .35
    cov = min(1., max(0., (cov - .5) * 2.1 + .5 + cover_bias))
    cl = clearing(px, py, C)
    soft = 1.
    if cl > 0.:
        edge = min(1., cl * (1. - cl) * 4.5)
        cl = min(1., max(0., cl + (bil(C, px / 9.0, py / 9.0) - .5) * .9 * edge))
        # small round clouds stay along the edge
        puff = max(0., bil(C, px / 6.0 + .31, py / 6.0 + .77) - .79) * 2.6 * edge
        isle = max(0., bil(C, px / 9.5 + .63, py / 9.5 + .12) - .875) * 6.0 * cl       # a few clouds adrift on the open water
        cov = cov * (1. - cl) + min(.45, puff + isle) * 0.
        soft = min(1., max(0., (cov - .06) * 3.5))
        if soft <= 0.:
            return 0.
    if cov <= 0.02:
        return 0.
    # towers: the top of the layer rises where coverage is high
    top = BOT + .42 + 1.05 * cov * cov
    h = (pz - BOT) / (top - BOT)
    if h >= 1.:
        return 0.
    prof = min(1., h / .12) * min(1., (1. - h) / .42)
    base = tri(B, px / 4.1, py / 4.1, pz / 4.1) * .72 + tri(B, px / 1.37 + .31, py / 1.37, pz / 1.37) * .28
    d = base * prof - (1. - cov) * .62 - .12 * h
    if d <= 0.:
        return 0.
    if fine > 0.:
        det = tri(D, px / .72, py / .72, pz / .72) * .65 + tri(D, px / .23, py / .23, pz / .23) * .35
        d -= (1. - det) * .26 * fine * (1. - min(1., d * 2.2))
    if d <= 0.:
        return 0.
    return min(1., d * 3.2) * soft

@njit(fastmath=True, inline='always')
def mix3(a0, a1, a2, b0, b1, b2, t):
    return a0 + (b0 - a0) * t, a1 + (b1 - a1) * t, a2 + (b2 - a2) * t

@njit(fastmath=True)
def clearsky(dx, dy, dz, sx, sy, sz, W):
    up = max(0., dz)
    mu = dx * sx + dy * sy + dz * sz
    # horizon -> middle -> zenith, muted
    hz = math.sqrt(dx * dx + dy * dy) + 1e-6
    az = max(0., (dx * sx + dy * sy) / (hz * math.sqrt(sx * sx + sy * sy)))
    w = az * az
    h0, h1, h2 = mix3(.60, .40, .46, 1.12, .55, .27, w)
    r, g, b = mix3(h0, h1, h2, .27, .36, .60, min(1., (up / .16)) ** .8)
    r, g, b = mix3(r, g, b, .038, .092, .27, min(1., max(0., (up - .10) / .55)) ** .75)
    m = max(0., mu)
    glow = .30 * m ** 6 + .55 * m ** 48 + 1.6 * m ** 600
    r += glow * 1.0; g += glow * .66; b += glow * .36
    return r, g, b

@njit(fastmath=True, inline='always')
def glints(u, v, level, prob):
    s = 2. ** level
    cv = .0021 * s; cu = cv * min(14., max(2.5, s * .45))
    i = math.floor(u / cu); j = math.floor(v / cv + i * .37)
    h = math.sin(i * 127.1 + j * 311.7 + level * 74.7) * 43758.5453
    h -= math.floor(h)
    if h < 1. - prob:
        return 0.
    # each point sits a little off its place, so that no rows show
    h2 = h * 113.7; h2 -= math.floor(h2); h3 = h * 371.3; h3 -= math.floor(h3)
    fx = u / cu - i - .5 - (h2 - .5) * .7; fy = v / cv + i * .37 - j - .5 - (h3 - .5) * .7
    return max(0., 1. - 7. * (fx * fx + fy * fy)) * (.35 + .65 * (h - 1. + prob) / prob)

@njit(fastmath=True)
def sea(dx, dy, dz, ox, oy, oz, sx, sy, sz, B, D, C, Wp, cover_bias):
    """the water far below: mid blue grey, wrinkled, with a broad path of light under the sun"""
    t = oz / -dz
    x = ox + dx * t; y = oy + dy * t
    h = math.sqrt(dx * dx + dy * dy) + 1e-6
    hx = dx / h; hy = dy / h
    u = -x * .78 + y * .62; v = x * .62 + y * .78
    w1 = waves(Wp, u, v, 46., 60., 2.6, dz, t)          # wind lanes
    w2 = waves(Wp, u, v, 9., 16., .55, dz, t)           # swell
    w3 = waves(Wp, u, v, 2.6, 4.2, .14, dz, t)          # wrinkles
    rough = w1 * .55 + w2 * .60 + w3 * .55
    F = (1. - max(0., -dz)) ** 5
    zr, zg, zb = clearsky(hx * .954, hy * .954, .30, sx, sy, sz, Wp)      # a unit ray
    r = .092 + zr * .12 * F; g = .168 + zg * .14 * F; b = .290 + zb * .17 * F
    k = 1. + rough * .55
    r *= k; g *= k; b *= k
    # the light under the sun
    sh = math.sqrt(sx * sx + sy * sy)
    c = max(-1., min(1., (hx * sx + hy * sy) / sh))
    ang = math.acos(c)
    path = math.exp(-(ang / .075) ** 2) + .16 * math.exp(-(ang / .20) ** 2)
    lev = math.log(max(2., t)) / .6931
    l0 = math.floor(lev); f1 = lev - l0
    prob = min(.85, .02 + .60 * path * (1. + rough * 2.0))
    gl = glints(u, v, l0, prob) * (1. - f1) + glints(u, v, l0 + 1., prob) * f1
    lit = path * (.42 + max(0., rough) * 1.0)
    r += lit * 1.9; g += lit * 1.12; b += lit * .48
    gl *= min(1., path * 3.) * 3.6 + .12
    r += gl * 1.0; g += gl * .90; b += gl * .74
    # shadows of the clouds (the sun is taken steeper here, so each shadow lies near its cloud)
    lx = sx / sh * .82; ly = sy / sh * .82; lz = .57
    tau = 0.
    for i in range(6):
        l = (1.06 + i * .17) / lz
        tau += density(x + lx * l, y + ly * l, l * lz, B, D, C, cover_bias, 0.) * .30
    shade = 1. - .34 * (1. - math.exp(-tau * 5.))
    r *= shade; g *= shade * 1.01; b *= shade * 1.05
    return r, g, b, t

@njit(fastmath=True, parallel=True)
def march(ro, dirs, tmax, sun, B, D, C, Wp, cover_bias, cirrus, pix, out):
    # dirs: (N,3). tmax: (N,) stop distance. out: (N,4) light and transmittance
    sx, sy, sz = sun[0], sun[1], sun[2]
    N = dirs.shape[0]
    for k in prange(N):
        dx, dy, dz = dirs[k, 0], dirs[k, 1], dirs[k, 2]
        ox, oy, oz = ro[0], ro[1], ro[2]
        t0 = 0.; t1 = 0.
        if abs(dz) < 1e-5:
            dz = 1e-5
        ta = (BOT - oz) / dz; tb = (TOP - oz) / dz
        t0 = max(0., min(ta, tb)); t1 = max(ta, tb)
        t1 = min(t1, tmax[k]); t1 = min(t1, 120.)
        Lr = 0.; Lg = 0.; Lb = 0.; T = 1.
        mu = dx * sx + dy * sy + dz * sz
        g1 = .62; g2 = -.18
        ph = .65 * (1 - g1 * g1) / (1 + g1 * g1 - 2 * g1 * mu) ** 1.5 + .35 * (1 - g2 * g2) / (1 + g2 * g2 - 2 * g2 * mu) ** 1.5
        hr, hg, hb = clearsky(dx, dy, max(dz, .012), sx, sy, sz, Wp)
        if t1 > t0:
            # a fixed hash starts each ray, so the same pixel always starts the same way
            j = math.sin(k * 12.9898 + 4.1) * 43758.5453
            j -= math.floor(j)
            t = t0 + (.004 + t0 * .001) * j
            step = max(.012, t * .0036)
            inside = False
            empty = 0
            while t < t1 and T > .008:
                step = max(.012, t * .0036)
                stride = step if inside else step * 1.8
                px = ox + dx * t; py = oy + dy * t; pz = oz + dz * t
                fine = min(1., max(0., 1.25 - t / 13.))
                d = density(px, py, pz, B, D, C, cover_bias, fine)
                if d > 0.:
                    if not inside:
                        inside = True
                        t = max(t0, t - stride + step)
                        empty = 0
                        continue
                    empty = 0
                    tau = 0.; s = .035; l = 0.
                    for q in range(7):
                        l += s * .5
                        tau += density(px + sx * l, py + sy * l, pz + sz * l, B, D, C, cover_bias, fine if q < 3 else 0.) * s
                        l += s * .5
                        s *= 1.6
                    tau *= 7.5
                    sunl = math.exp(-tau) * ph * .80 + math.exp(-tau * .28) * .26 + math.exp(-tau * .07) * .055
                    powder = 1. - .55 * math.exp(-d * 9.) * (1. - max(0., mu))
                    sunl *= powder * 4.2
                    hh = min(1., max(0., (pz - BOT) / 1.25))
                    ar, ag, ab = mix3(.075, .095, .19, .27, .34, .60, hh)
                    cr = sunl * 1.00 + ar; cg = sunl * .54 + ag; cb = sunl * .31 + ab
                    ext = d * 16. / (1. + max(0., t - 9.) * .09)
                    # seen from below, the far deck breaks into crumbs: let it go into the haze
                    ext *= 1. - min(1., max(0., (BOT - oz) / .4)) * min(1., max(0., (t - 10.) / 16.))
                    a = 1. - math.exp(-ext * step)
                    # aerial perspective
                    f = 1. - math.exp(-t * .026)
                    cr, cg, cb = mix3(cr, cg, cb, hr, hg, hb, f)
                    Lr += T * a * cr; Lg += T * a * cg; Lb += T * a * cb
                    T *= 1. - a
                    t += step
                else:
                    if inside:
                        empty += 1
                        if empty > 6:
                            inside = False
                    t += step if inside else step * 1.8
        if tmax[k] > 1e5:
            br, bg, bb = clearsky(dx, dy, dz, sx, sy, sz, Wp)
            if dz < -.004 and oz > BOT:
                wr, wg, wb, ts = sea(dx, dy, dz, ox, oy, oz, sx, sy, sz, B, D, C, Wp, cover_bias)
                # haze pales the water towards the horizon until it is the sky
                f = 1. - math.exp(-((ts / 100.) ** 1.8))
                hr2, hg2, hb2 = clearsky(dx, dy, .012, sx, sy, sz, Wp)
                # blue distance first, and only at the very horizon the colour of the sky there
                last = min(1., max(0., 1. - (-dz - .006) / .030))
                hr2, hg2, hb2 = mix3(.30, .40, .66, hr2, hg2, hb2, last)
                f = max(f, last * last)
                wr, wg, wb = mix3(wr, wg, wb, hr2, hg2, hb2, f)
                br, bg, bb = mix3(br, bg, bb, wr, wg, wb, min(1., (-dz - .002) * 220.))
            # thin high cloud
            if dz > .004 and cirrus > 0.:
                tc = (7.5 - oz) / dz
                if tc > 0. and tc < 400.:
                    u = (ox + dx * tc); v = (oy + dy * tc)
                    n = bil(Wp, u / 61. + bil(Wp, v / 23., u / 90.) * .25, v / 13.)
                    n2 = bil(Wp, u / 17., v / 3.6)
                    a = max(0., n - .50) * 2.0 * (.45 + .55 * n2) * cirrus * math.exp(-tc / 120.)
                    a = min(.8, a)
                    m = max(0., mu)
                    br, bg, bb = mix3(br, bg, bb, .80 + 1.1 * m ** 5, .55 + .6 * m ** 5, .55 + .2 * m ** 5, a)
            Lr += T * br; Lg += T * bg; Lb += T * bb
            # far below the layer: dim blue land haze
            if dz < 0. and T > .008:
                pass
        out[k, 0] = Lr; out[k, 1] = Lg; out[k, 2] = Lb; out[k, 3] = T

@njit(fastmath=True, parallel=True)
def _wisps(eye, dirs, t0, t1, thick, sun, B, D, out):
    # cloud close by, in the craft's own units
    sx, sy, sz = sun[0], sun[1], sun[2]
    for k in prange(dirs.shape[0]):
        dx, dy, dz = dirs[k, 0], dirs[k, 1], dirs[k, 2]
        mu = dx * sx + dy * sy + dz * sz
        ph = .7 * (1 - .36) / (1 + .36 - 1.2 * mu) ** 1.5 + .3
        j = math.sin(k * 78.233 + 1.7) * 43758.5453
        j -= math.floor(j)
        t = t0 + .02 * j
        Lr = 0.; Lg = 0.; Lb = 0.; T = 1.
        while t < t1 and T > .01:
            step = .018 + t * .012
            x = eye[0] + dx * t; y = eye[1] + dy * t; z = eye[2] + dz * t
            # drawn out along the way we fly, and curled by a second noise
            w = tri(B, x / 4.0 + .61, y / 2.2, z / 2.2) - .5
            big = tri(B, x / 7.5, (y + w * .9) / 2.3, (z - w * .7) / 1.7)
            d = big - .72
            fine = min(1., max(0., 1.5 - t / 3.2))
            if d > -.20:
                d += (tri(D, x / 2.6, (y + w) / .85, z / .70) - .55) * .38 * (.35 + .65 * fine) + (tri(D, x / .80 + .37, (y - w * .4) / .27, z / .24) - .5) * .13 * fine
                if d > 0.:
                    d = min(1., d * 4.0)
                    d *= d * (3. - 2. * d)
                    tau = 0.
                    for q in range(1, 4):
                        l = .10 * q * q
                        tau += max(0., tri(B, (x + sx * l) / 7.5, (y + sy * l) / 2.3, (z + sz * l) / 1.7) - .64) * .10 * (2 * q - 1)
                    sunl = (math.exp(-tau * 14.) * ph + math.exp(-tau * 3.) * .30) * 1.25
                    cr = sunl * 1.00 + .25; cg = sunl * .70 + .24; cb = sunl * .50 + .38
                    fade = min(1., (t - t0) / .25)
                    a = 1. - math.exp(-d * thick * fade * step * 3.6)
                    Lr += T * a * cr; Lg += T * a * cg; Lb += T * a * cb
                    T *= 1. - a
            t += step
        out[k, 0] = Lr; out[k, 1] = Lg; out[k, 2] = Lb; out[k, 3] = T

def wisps(eye, dirs, t0, t1, thick, sun, S):
    out = np.zeros((len(dirs), 4), np.float32)
    _wisps(np.asarray(eye, np.float64), dirs, t0, t1, thick, np.asarray(sun, np.float64), S.B, S.D, out)
    return out

class Sky:
    def __init__(s):
        s.B, s.D, s.C, s.Wp = make_textures()

    def rays(s, R, lens, w, h):
        # R: 3x3 camera-to-world. 36 mm sensor on the longer side, as in the Blender camera
        f = lens / 36. * max(w, h)
        x, y = np.meshgrid(np.arange(w) + .5 - w / 2, h / 2 - (np.arange(h) + .5))
        d = np.stack([x, y, np.full_like(x, -f)], -1).reshape(-1, 3)
        d = d / np.linalg.norm(d, axis=1, keepdims=True)
        return (d @ R.T).astype(np.float32)

    def render(s, ro, R, lens, w, h, sun, cover=0., cirrus=1., tmax=1e9):
        d = s.rays(R, lens, w, h)
        out = np.zeros((len(d), 4), np.float32)
        march(np.asarray(ro, np.float64), d, np.full(len(d), tmax, np.float32), np.asarray(sun, np.float64), s.B, s.D, s.C, s.Wp, cover, cirrus, 1. / lens, out)
        return out.reshape(h, w, 4)

    def panorama(s, ro, sun, cover=0., cirrus=1., w=512, h=256):
        # equirectangular, matching Blender's world texture mapping
        u = (np.arange(w) + .5) / w; v = (np.arange(h) + .5) / h
        phi = (.5 - u) * 2 * math.pi; th = (.5 - v) * math.pi
        P, T = np.meshgrid(phi, th)
        d = np.stack([np.cos(T) * np.cos(P), np.cos(T) * np.sin(P), np.sin(T)], -1).reshape(-1, 3).astype(np.float32)
        out = np.zeros((len(d), 4), np.float32)
        march(np.asarray(ro, np.float64), d, np.full(len(d), 1e9, np.float32), np.asarray(sun, np.float64), s.B, s.D, s.C, s.Wp, cover, cirrus, .01, out)
        return out.reshape(h, w, 4)[..., :3]

def median3(a):
    q = np.pad(a, ((1, 1), (1, 1), (0, 0)), mode='edge')
    stack = np.stack([q[i:i + a.shape[0], j:j + a.shape[1]] for i in range(3) for j in range(3)])
    return np.partition(stack, 4, axis=0)[4]

def smooth_march(ro, R, lens, w, h, shift, sun, S, cover, cirrus, ss=1.5):
    from PIL import Image
    W, H = int(w * ss), int(h * ss)
    f = lens / 36. * max(W, H)
    x, y = np.meshgrid(np.arange(W) + .5 - W / 2 + shift[0] * max(W, H), H / 2 - (np.arange(H) + .5) + shift[1] * max(W, H))
    d = np.stack([x, y, np.full_like(x, -f)], -1).reshape(-1, 3)
    d = (d / np.linalg.norm(d, axis=1, keepdims=True) @ R.T).astype(np.float32)
    out = np.zeros((len(d), 4), np.float32)
    march(np.asarray(ro, np.float64), d, np.full(len(d), 1e9, np.float32), np.asarray(sun, np.float64), S.B, S.D, S.C, S.Wp, cover, cirrus, 1 / lens, out)
    a = median3(out.reshape(H, W, 4))                  # takes the dots out of the cloud edges
    return np.stack([np.asarray(Image.fromarray(a[..., c]).resize((w, h), Image.BOX)) for c in range(4)], -1).copy()

def tonemap(x, exposure=1.):
    # a filmic curve with a soft shoulder (ACES fit by K. Narkowicz), then sRGB
    x = np.maximum(x * exposure, 0)
    y = np.clip((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0, 1)
    return np.where(y <= .0031308, y * 12.92, 1.055 * np.power(y, 1 / 2.4) - .055)
