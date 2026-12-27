"""Lampwick Line: every picture on the site, built and lit here.

  python scene.py --shot cabin --hour dusk --w 1600 --h 1000 --spp 96 --out /tmp/renders

Shots: cabin cabin_tall (PNG, the window left clear), side tray, views (the land outside, no Blender render)
Cabin hours: dusk late moon dawn morning. The land is painted for dusk, night, dawn and morning.
  python scene.py --shot pack --out /tmp/renders     turns the renders in --out into images/*.webp
Needs bpy 5.3, numpy and pillow. One scene unit is one metre.
"""
import argparse
import json
import math
import os
import random
import sys

import bpy  # must come before bmesh and mathutils
import bmesh
import numpy as np
from mathutils import Vector, noise
from bpy_extras.object_utils import world_to_camera_view
from PIL import Image, ImageDraw, ImageFilter

ap = argparse.ArgumentParser()
ap.add_argument("--shot", required=True)
ap.add_argument("--hour", default="dusk", choices=["dusk", "late", "moon", "dawn", "morning"])
ap.add_argument("--w", type=int, default=800)
ap.add_argument("--h", type=int, default=500)
ap.add_argument("--spp", type=int, default=48)
ap.add_argument("--out", default="renders")
A = ap.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:])
os.makedirs(A.out, exist_ok=True)
rnd = random.Random(11)


# ====================================================== the land outside (painted, seamless left to right)
def pnoise(n, cells, seed):
    """1D value noise over n samples that repeats exactly."""
    v = np.random.default_rng(seed).random(cells)
    t = np.arange(n) * cells / n
    i = t.astype(int)
    f = t - i
    f = f * f * (3 - 2 * f)
    return v[i % cells] * (1 - f) + v[(i + 1) % cells] * f


def fbm1(n, cells, seed, octaves=5, gain=0.5):
    v, a, s = np.zeros(n), 1.0, 0.0
    for o in range(octaves):
        v += a * pnoise(n, cells * 2 ** o, seed + o)
        s += a
        a *= gain
    return v / s


def fbm2(w, h, cx, cy, seed, octaves=4):
    out, a, s = np.zeros((h, w)), 1.0, 0.0
    for o in range(octaves):
        g = np.random.default_rng(seed + o).random((cy * 2 ** o + 1, cx * 2 ** o))
        x = np.arange(w) * g.shape[1] / w
        y = np.arange(h) * (g.shape[0] - 1) / h
        xi, yi = x.astype(int), y.astype(int)
        fx, fy = x - xi, y - yi
        fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
        x1 = (xi + 1) % g.shape[1]
        top = g[yi][:, xi] * (1 - fx) + g[yi][:, x1] * fx
        bot = g[yi + 1][:, xi] * (1 - fx) + g[yi + 1][:, x1] * fx
        out += a * (top * (1 - fy[:, None]) + bot * fy[:, None])
        s += a
        a *= 0.55
    return out / s


def rgb(hexs):
    return np.array([int(hexs[i:i + 2], 16) for i in (1, 3, 5)], float) / 255


def vgrad(h, stops):
    y = np.linspace(0, 1, h)
    return np.stack([np.interp(y, [p for p, _ in stops], [rgb(c)[k] for _, c in stops]) for k in range(3)], 1)


HOURS = {
    "dusk": dict(sky=[(0, "#1b2850"), (.32, "#48568a"), (.48, "#b9788a"), (.57, "#f3a068"), (.63, "#ffd08a"), (1, "#ffd08a")],
                 cloud="#5a4a72", lit="#ffb27a", haze="#b98590", land="#161a2b", water=.86, sun=(.63, .575, "#ffd9a0", 1.0, False),
                 stars=False, rim="#ff9f6b", glow="#ffc478", lamps=1.0, green="#232a33"),
    "night": dict(sky=[(0, "#050a1c"), (.4, "#10204a"), (.6, "#2b4478"), (1, "#2b4478")],
                  cloud="#0b1430", lit="#52689a", haze="#223a66", land="#040810", water=.74, sun=None,
                  stars=True, rim="#8fb0e8", glow="#b9d0ff", lamps=1.0, green="#07101a"),
    "dawn": dict(sky=[(0, "#5f86bc"), (.3, "#9db8d8"), (.47, "#e9c9cc"), (.57, "#ffd2b0"), (.63, "#ffeacc"), (1, "#ffeacc")],
                 cloud="#8b86ab", lit="#ffc4ae", haze="#cfc3d0", land="#2b3a4e", water=.93, sun=(.30, .59, "#fff0d0", .7, False),
                 stars=False, rim="#ffd0b0", glow="#fff0d8", lamps=.35, green="#34465a"),
    "morning": dict(sky=[(0, "#3f7cc0"), (.3, "#7fb0dd"), (.48, "#cfe0e8"), (.57, "#ffe6bd"), (.62, "#fff0cf"), (1, "#fff0cf")],
                    cloud="#9fb4d0", lit="#fff2d6", haze="#b9ccdc", land="#2c4652", water=.86, sun=(.56, .505, "#fff6da", 1.0, True),
                    stars=False, rim="#ffdf9a", glow="#fff3c8", lamps=0.0, green="#4a6444"),
}
HZ = 0.60  # horizon, from the top of the view
LAYERS = ("sky", "far", "mid", "near")


def view_layers(side, hour, w=2400, h=1200):
    """Sky (RGB) and three RGBA layers, each further forward and passing faster. All tile left to right."""
    k = HOURS[hour]
    hy = int(h * HZ)
    yy = np.arange(h)[:, None] * np.ones((1, w))
    xx = np.ones((h, 1)) * np.arange(w)[None, :]
    wrapx = lambda px: np.minimum(np.abs(xx - px), w - np.abs(xx - px))
    sky = np.repeat(vgrad(h, k["sky"])[:, None, :], w, 1)

    # cloud banks, lit from below
    c = fbm2(w, h, 6, 26, 3, 5)
    c2 = fbm2(w, h, 16, 100, 9, 4)
    band = np.clip((c * .72 + c2 * .28 - .47) * 4.0, 0, 1)
    band *= np.clip((hy - yy) / (h * .10), 0, 1) * np.clip((yy - h * .04) / (h * .2), 0, 1)
    under = np.clip((yy - h * .2) / (hy - h * .2), 0, 1)
    ccol = rgb(k["cloud"]) * (1 - under[..., None] ** 1.5) + rgb(k["lit"]) * under[..., None] ** 1.5
    op = .5 if hour == "morning" else .82
    sky = sky * (1 - band[..., None] * op) + ccol * band[..., None] * op
    if k["sun"]:
        px, py, col, amp, disc = k["sun"]
        d = wrapx(px * w)
        g = np.exp(-((d / (w * .12)) ** 2 + ((yy - py * h) / (h * .085)) ** 2))
        sky = sky + (rgb(col) - sky) * (g * .85 * amp)[..., None]
        if disc:
            r = np.hypot(d, yy - py * h)
            m = np.clip(h * .026 - r + .5, 0, 1)[..., None]
            sky = sky * (1 - m) + np.array([1, .98, .9]) * m
            sky += (np.exp(-(r / (h * .09)) ** 2) * .35)[..., None] * rgb(col)
    MOON = (w * .34, h * .30)
    if k["stars"]:
        rs = np.random.default_rng(5)
        st = np.zeros((h, w))
        n = 1700
        sx, sy = rs.integers(0, w - 2, n), (rs.random(n) ** 1.3 * hy * .9).astype(int)
        for x, y, b in zip(sx, sy, rs.random(n) ** 4):
            st[y, x] = .25 + b * .75
            if b > .6:
                st[y:y + 2, x:x + 2] = b
        sky = sky + st[..., None] * np.array([.85, .9, 1.0]) * (1 - band[..., None])
        mr = h * .019
        d = np.hypot(xx - MOON[0], yy - MOON[1])
        m = np.clip(mr - d + .5, 0, 1)
        moon = m * (.62 + .36 * fbm2(w, h, 90, 45, 31, 3))
        sky = sky * (1 - m[..., None]) + moon[..., None] * np.array([1, .97, .9])
        sky += (np.exp(-(d / (mr * 4.5)) ** 2) * .17)[..., None] * np.array([.7, .8, 1.0])

    def blank():
        return [np.zeros((h, w, 3)), np.zeros((h, w))]

    def put(layer, mask, colour):
        col, a = layer
        col[:] = col * (1 - mask[..., None]) + colour * mask[..., None]
        a[:] = a + mask * (1 - a)

    def draw(fn, ss=2):
        """An anti-aliased mask of whatever fn draws, repeated one tile either side."""
        im = Image.new("L", (w * ss, h * ss), 0)
        d = ImageDraw.Draw(im)
        for ox in (-w, 0, w):
            fn(d, lambda pts, ox=ox: [((x + ox) * ss, y * ss) for x, y in pts])
        return np.asarray(im.resize((w, h), Image.BOX), float) / 255

    def mix(a, b, t):
        return rgb(a) * (1 - t) + rgb(b) * t

    def mist(layer, top, haze, depth=.13, patches=True, seed=0):
        """haze lying at the foot of a layer, thicker in patches"""
        col, a = layer
        t = np.clip((yy - top[None, :]) / (h * depth), 0, 1) ** 1.2 * haze
        if patches:
            p = fbm2(w, h, 7, 44, 70 + seed, 4)
            t = np.clip(t * (.45 + 1.3 * p), 0, .92)
        col[:] = col * (1 - t[..., None]) + rgb(k["haze"]) * t[..., None]

    def hill(layer, base, amp, cells, seed, haze, colour="land", relief=.22):
        top = base - amp * (fbm1(w, cells, seed, 6, .46) - .32) * 2.0
        m = np.clip(yy - top[None, :] + .5, 0, 1)
        col = mix(k[colour], k["haze"], haze)
        # spurs and gullies: a noise field sheared down the slope, lit from one side
        n = fbm2(w, h, 34, 22, seed + 40, 5)
        shear = ((yy - top[None, :]).clip(0) * .55).astype(int)
        n = n[np.arange(h)[:, None], (np.arange(w)[None, :] + shear) % w]
        shade = np.clip((n - np.roll(n, 9, 1)) * 5.5, -1, 1)
        shade *= np.clip((yy - top[None, :]) / 18, 0, 1)
        col = col[None, None, :] * (1 + (shade * relief * (1 - haze * .7))[..., None])
        near_sun = np.exp(-(wrapx(k["sun"][0] * w) / (w * .2)) ** 2) if k["sun"] else .25
        rim = np.clip(1 - (yy - top[None, :]) / 7, 0, 1) * (.18 + .5 * near_sun) * (1 - haze * .5)
        col = col + (rgb(k["rim"]) - col) * rim[..., None] * .55
        put(layer, m, col)
        mist(layer, top, haze * .9 + .08, seed=seed)
        return top

    def conifer(d, T, rs, x, base, th):
        tiers = int(rs.integers(6, 11))
        lean = rs.normal(0, th * .025)
        l, r = [], []
        for i in range(1, tiers + 1):
            t = i / tiers
            y = base - th + th * .9 * t
            half = th * (.035 + .2 * t ** .85) * rs.uniform(.6, 1.35)
            cx = x + lean * (1 - t)
            l += [(cx - half, y + th * .02 * rs.uniform(0, 1.6)), (cx - half * .45, y - th * .012)]
            half2 = half * rs.uniform(.75, 1.2)
            r += [(cx + half2, y + th * .02 * rs.uniform(0, 1.6)), (cx + half2 * .45, y - th * .012)]
        d.polygon(T([(x + lean, base - th)] + l + [(x - th * .02, base), (x + th * .02, base)] + r[::-1]), fill=255)

    def broadleaf(d, T, rs, x, base, th):
        cx, cy, rx, ry = x, base - th * .62, th * rs.uniform(.28, .46), th * rs.uniform(.3, .4)
        d.polygon(T([(x - th * .025, base), (x - th * .012, cy), (x + th * .012, cy), (x + th * .025, base)]), fill=255)
        for _ in range(int(60 + th * .9)):
            a, q = rs.uniform(0, math.tau), rs.random() ** .45
            px, py = cx + math.cos(a) * rx * q, cy + math.sin(a) * ry * q
            r = th * rs.uniform(.022, .07)
            (p0, p1) = T([(px - r, py - r), (px + r, py + r)])
            d.ellipse([p0, p1], fill=255)

    def wood(layer, ground, seed, th, cover, haze, pine=.6, colour="land"):
        """copses along the line `ground` (an array of y), every tree a little different"""
        clump = fbm1(w, 11, seed + 5, 3)

        def fn(d, T):
            rs = np.random.default_rng(seed + 99)
            x = 0.0
            while x < w:
                v = clump[int(x) % w]
                if v > 1 - cover:
                    size = th * rs.uniform(.4, 1.0) * min(1.25, .55 + (v - (1 - cover)) * 4)
                    (conifer if rs.random() < pine else broadleaf)(d, T, rs, x, ground[int(x) % w] + 6, size)
                x += th * rs.uniform(.08, .3)
        m = draw(fn)
        col = mix(k[colour], k["haze"], haze)
        leaf = fbm2(w, h, 260, 130, seed + 8, 3)
        put(layer, m, col[None, None, :] * (.72 + .56 * leaf[..., None]))

    def houses(layer, spots, haze, seed, lit=.7, sunny=False):
        rs = np.random.default_rng(seed)
        plan = []
        for x, y, s in spots:
            plan.append((x, y, s * rs.uniform(.8, 1.25), s * rs.uniform(1.2, 2.1), rs.random(), rs.random()))

        def part(which):
            def fn(d, T):
                for x, y, s, wd, a, b in plan:
                    if which == "wall":
                        d.polygon(T([(x - wd / 2, y), (x - wd / 2, y - s), (x + wd / 2, y - s), (x + wd / 2, y)]), fill=255)
                    elif which == "roof":
                        d.polygon(T([(x - wd / 2 - s * .12, y - s), (x - wd * .24, y - s * 1.62), (x + wd * .24, y - s * 1.62), (x + wd / 2 + s * .12, y - s)]), fill=255)
                        d.polygon(T([(x + wd * .1, y - s * 1.5), (x + wd * .1, y - s * 1.9), (x + wd * .19, y - s * 1.9), (x + wd * .19, y - s * 1.5)]), fill=255)
                    else:
                        for j, q in enumerate((-.28, .04, .3)):
                            if (a * 13 + j * 7 * b) % 1 < lit:
                                d.polygon(T([(x + q * wd - s * .1, y - s * .3), (x + q * wd - s * .1, y - s * .68), (x + q * wd + s * .1, y - s * .68), (x + q * wd + s * .1, y - s * .3)]), fill=255)
            return fn
        wall = mix("#d9d2c4" if sunny else k["land"], k["haze"], haze)
        roof = mix("#8d4a39" if sunny else k["land"], k["haze"], haze)
        put(layer, draw(part("wall"), 3), wall)
        put(layer, draw(part("roof"), 3), roof * (1 if sunny else .8))
        win = draw(part("win"), 3)
        if k["lamps"]:
            glow = np.asarray(Image.fromarray((win * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(7)), float) / 255
            put(layer, np.clip(win * k["lamps"], 0, 1), rgb("#ffcf86"))
            put(layer, np.clip(glow * 2.2 * k["lamps"], 0, .5), rgb("#ff9f4a"))
        elif not sunny:
            put(layer, win, roof * .6)
        else:
            put(layer, win, rgb("#3c4a5c"))

    def water(layer, seed, glint=None, calm=1.0):
        """everything above the horizon mirrored in ripples, with a path of light under the sun or moon"""
        col, a = layer
        whole = sky * (1 - a[..., None]) + col * a[..., None]
        depth = h - hy
        rows = np.arange(depth)
        src = np.clip(hy - 1 - (rows * 1.05).astype(int), 0, hy - 1)
        refl = whole[src]
        rip = fbm2(w, depth, 18, 150, seed, 4) - .5
        shift = (rip * (6 + rows[:, None] * .55 * calm)).astype(int)
        cols = (np.arange(w)[None, :] + shift) % w
        refl = refl[rows[:, None], cols]
        vr = np.clip(rows[:, None] / depth, 0, 1)
        # waves: short and crowded far off, long and slow near by
        warp = (np.sqrt(rows + 4.0) * 9)[:, None]
        n = fbm2(w, depth, 40, 60, seed + 1, 4)
        wave = fbm2(w, 1400, 11, 340, seed + 2, 3)[warp.astype(int).clip(0, 1399), np.arange(w)[None, :]] - .5 + (n - .5) * .5
        refl = refl * (k["water"] - .30 * vr[..., None]) * (1 + wave[..., None] * (.25 + vr[..., None] * (1.05 - calm * .55)))
        deep = rgb("#123a55") if hour == "morning" else rgb(k["land"])
        t = (.08 + .34 * vr[..., None]) if hour == "morning" else .1
        refl = refl * (1 - t) + deep * t
        if glint:
            px, colour, amp = glint
            d = wrapx(px * w)[hy:]
            width = w * (.012 + .07 * vr)
            fine = fbm2(w, depth, 190, 260, seed + 4, 3)
            spark = np.clip((fine * .6 + (wave + .5) * .4 - .56) * 9, 0, 1)
            g = np.exp(-(d / width) ** 2) * spark * amp * (1 - vr * .55)
            g += np.exp(-(d / (width * 1.6)) ** 2) * .16 * amp * (1 - vr)
            refl = refl + (rgb(colour) - refl) * np.clip(g, 0, 1)[..., None]
        line = np.exp(-(rows[:, None] / 3.0) ** 2) * .35
        refl = refl + (rgb(k["haze"]) - refl) * line[..., None]
        col[hy:] = refl
        a[hy:] = 1

    def poles(layer):
        pole = rgb(k["land"]) * .75
        for i in range(3):
            x = (i + .35) * w / 3
            m = (np.abs(xx - x) < 3) & (yy > h * .40)
            for arm in (.425, .455):
                m |= (np.abs(xx - x) < 40) & (np.abs(yy - h * arm) < 3)
            put(layer, m.astype(float) * .85, pole)
        u = ((np.arange(w) - .35 * w / 3) % (w / 3)) / (w / 3)
        for off, sag in ((.425, .035), (.455, .042)):
            for dx in (-34, 34):
                wy = h * off - 6 + h * sag * 4 * u * (1 - u) + dx * .02
                put(layer, np.clip(1.4 - np.abs(yy - wy[None, :]), 0, 1) * .8, pole)

    def bank(layer, base, amp, seed, bushes):
        """the lineside: a rough bank, grass and bushes, going by fast"""
        top = base - amp * (fbm1(w, 13, seed, 6, .55) - .4) * 2
        put(layer, np.clip(yy - top[None, :] + .5, 0, 1), rgb(k["land"]) * (.8 + .4 * fbm2(w, h, 200, 120, seed, 3))[..., None])

        def grass(d, T):
            rs = np.random.default_rng(seed + 3)
            for _ in range(2200):
                x = rs.uniform(0, w)
                y = top[int(x)] + rs.uniform(1, 8)
                lean = rs.normal(3, 4)
                d.line(T([(x, y), (x + lean, y - rs.uniform(5, 26))]), fill=255, width=2)
        put(layer, draw(grass) * .9, rgb(k["land"]))
        wood(layer, top, seed + 11, h * .055, bushes, .02, pine=.12)

    def lamp_dots(layer, pts, r, halo, colour="#ffc978"):
        light = np.zeros((h, w))
        for x, y, s in pts:
            for ox in (-w, 0, w):
                x0, x1 = int(max(0, x + ox - halo * 3)), int(min(w, x + ox + halo * 3))
                y0, y1 = int(max(0, y - halo * 3)), int(min(h, y + halo * 3))
                if x1 <= x0 or y1 <= y0:
                    continue
                d = np.hypot(xx[y0:y1, x0:x1] - x - ox, yy[y0:y1, x0:x1] - y)
                light[y0:y1, x0:x1] += s * (np.clip(r - d + .5, 0, 1) + .3 * np.exp(-(d / halo) ** 2))
        put(layer, np.clip(light, 0, 1), rgb(colour))

    rs = np.random.default_rng(21 if side == "sea" else 42)
    far, mid, near = blank(), blank(), blank()
    if side == "sea" and hour != "morning":  # a long water with hills on the other side
        hill(far, hy - h * .025, h * .07, 4, 4, .74)
        hill(far, hy - h * .004, h * .042, 5, 8, .46)
        wood(far, np.full(w, hy - 2.0), 14, h * .022, .42, .34)
        houses(far, [(rs.uniform(0, w), hy - 2, rs.uniform(7, 10)) for _ in range(16)], .25, 3)
        far[1][hy:] = 0
        glint = (k["sun"][0], k["sun"][2], .9 if hour == "dusk" else .5) if k["sun"] else (MOON[0] / w, "#cfe0ff", .75)
        water(far, 12, glint, .8)
        # a wooded point that reaches into the water, and a boathouse
        d = wrapx(w * .18)[0] / (w * .15)
        foot = hy + h * .112
        pt = np.where(d < 1, foot - h * .036 * np.clip(1 - d ** 2, 0, 1) - (fbm1(w, 60, 24) - .5) * 14 * (d < .9), h * 2)
        shape = np.clip(yy - pt[None, :] + .5, 0, 1) * np.clip(foot - yy + .5, 0, 1)
        put(mid, shape, mix(k["land"], k["haze"], .08) * (.8 + .4 * fbm2(w, h, 200, 100, 26, 3))[..., None])
        wood(mid, np.minimum(pt, h * 2), 24, h * .08, .7, .08)
        rows = np.arange(h)
        for i in range(1, 40):  # their shadow on the water, broken up
            y = int(foot) + i * 2
            src = np.roll(shape[int(foot) - i * 2], int(rs.integers(-5, 6)))
            mid[0][y:y + 2] = np.where((src > mid[1][y])[..., None], rgb(k["land"]), mid[0][y:y + 2])
            mid[1][y:y + 2] = np.maximum(mid[1][y:y + 2], src * .5 * (1 - i / 40))
        houses(mid, [(w * .265, hy + h * .09, 17)], .08, 8, lit=1)
        if k["lamps"] > .5:
            for i in range(20):  # its light lying on the water
                lamp_dots(mid, [(w * .265 + rs.normal(0, 2 + i * .3), hy + h * .118 + i * 6, .55 * (1 - i / 22))], 1.6, 2.5)
        bank(near, h * .935, h * .03, 33, .34)
        poles(near)
    elif side == "sea":  # the open sea at Port Ambry
        water(far, 61, (k["sun"][0], "#fff2c4", 1.25), 1.0)
        head = np.where(wrapx(w * .9)[0] < w * .2, hy - h * .05 * np.clip(1 - (wrapx(w * .9)[0] / (w * .2)) ** 2, 0, 1) - fbm1(w, 40, 9) * 14 + 6, h * 2)
        put(far, np.clip(yy - head[None, :] + .5, 0, 1) * np.clip(hy + 2 - yy, 0, 1), mix(k["land"], k["haze"], .55))

        BY = hy + h * .085
        def stones(d, T):
            q = np.random.default_rng(5)
            x = w * .03
            while x < w * .40:
                for row in range(3):
                    cx, cy, r = x + q.uniform(-8, 8), BY + row * 9 + q.uniform(-3, 3), q.uniform(9, 17)
                    d.polygon(T([(cx + r * q.uniform(.7, 1.3) * math.cos(a), cy + r * .6 * q.uniform(.7, 1.2) * math.sin(a)) for a in np.linspace(0, math.tau, 8)[:-1]]), fill=255)
                x += q.uniform(10, 18)
        sm = draw(stones)
        tex = fbm2(w, h, 130, 70, 44, 4)
        put(mid, sm, rgb("#3d4750") * (.55 + 1.0 * tex[..., None]))
        put(mid, np.clip(sm - np.roll(sm, 5, 0), 0, 1) * .8, rgb("#e9d3a4"))
        lx = w * .40

        def tower(part):
            def fn(d, T):
                top, bot = BY - h * .13, BY - 2
                half = lambda t: 16 - 6 * t
                if part == "white":
                    d.polygon(T([(lx - 16, bot), (lx - 10, top), (lx + 10, top), (lx + 16, bot)]), fill=255)
                elif part == "red":
                    for t0, t1 in ((.18, .36), (.56, .74)):
                        d.polygon(T([(lx - half(t0), bot + (top - bot) * t0), (lx - half(t1), bot + (top - bot) * t1), (lx + half(t1), bot + (top - bot) * t1), (lx + half(t0), bot + (top - bot) * t0)]), fill=255)
                    d.polygon(T([(lx - 11, top - 20), (lx, top - 33), (lx + 11, top - 20)]), fill=255)
                else:
                    d.polygon(T([(lx - 13, top), (lx - 13, top - 3), (lx + 13, top - 3), (lx + 13, top)]), fill=255)
                    d.polygon(T([(lx - 8, top - 3), (lx - 8, top - 20), (lx + 8, top - 20), (lx + 8, top - 3)]), fill=255)
            return fn
        put(mid, draw(tower("white"), 3), rgb("#e8e2d4") * (.7 + .45 * np.clip((xx - lx + 14) / 28, 0, 1))[..., None])
        put(mid, draw(tower("red"), 3), rgb("#a83a26"))
        put(mid, draw(tower("iron"), 3), rgb("#24303a"))

        def gulls(d, T):
            for gx, gy, s, tilt in ((.52, .30, 34, .1), (.57, .355, 22, -.18), (.615, .27, 16, .05), (.47, .41, 13, -.05), (.78, .34, 26, .16), (.21, .22, 18, -.1)):
                x, y = gx * w, gy * h
                up = lambda u: -s * .42 * math.sin(min(abs(u), .55) / .55 * math.pi / 2) + s * .34 * max(0, abs(u) - .55) / .45
                top = [(x + u * s, y + up(u) + u * s * tilt) for u in np.linspace(-1, 1, 41)]
                bot = [(px, py + s * .13 * max(0, 1 - abs((px - x) / s)) ** .7 + .5) for px, py in top[::-1]]
                d.polygon(T(top + bot), fill=255)
                p0, p1 = T([(x - s * .11, y - s * .03), (x + s * .11, y + s * .2)])
                d.ellipse([p0, p1], fill=255)
        put(mid, draw(gulls, 3), rgb("#2b3a4a"))

        # the sea wall and its posts, close to the line
        wall = h * .945
        put(near, np.clip(yy - wall + .5, 0, 1), rgb("#4a4a48") * (.6 + .8 * fbm2(w, h, 150, 90, 71, 4))[..., None])
        put(near, np.clip(1 - np.abs(yy - wall - 3) / 4, 0, 1), rgb("#e4cfa4"))

        def posts(d, T):
            for i in range(12):
                x = (i + .5) * w / 12
                d.polygon(T([(x - 7, wall), (x - 6, h * .885), (x, h * .878), (x + 6, h * .885), (x + 7, wall)]), fill=255)
            d.line(T([(-10, h * .905), (w + 10, h * .905)]), fill=255, width=8)
        put(near, draw(posts), rgb("#1c2a33"))
    elif hour != "morning":  # hills, farms and woods
        hill(far, hy - h * .09, h * .13, 3, 51, .74)
        hill(far, hy - h * .025, h * .10, 4, 57, .52, relief=.3)
        g = hill(far, hy + h * .05, h * .055, 4, 61, .28, relief=.3)
        wood(far, g, 62, h * .045, .42, .26)
        g2 = hill(mid, hy + h * .175, h * .055, 3, 66, .12, "green")
        wood(mid, g2, 67, h * .085, .36, .1, pine=.45)
        spots = [(x, g2[int(x)] + 16, rs.uniform(13, 19)) for x in (w * .07, w * .1, w * .43, w * .71, w * .735, w * .9)]
        houses(mid, spots, .06, 4)
        mist(mid, g2 + h * .03, .3, .09, seed=5)
        bank(near, h * .925, h * .045, 71, .3)
        poles(near)
    else:  # the town of Port Ambry climbing its hill, with the sea beyond
        water(far, 66, (k["sun"][0], "#fff2c4", 1.1), 1.0)
        ridge_x = np.clip((np.abs(((np.arange(w) / w + .2) % 1) - .5) - .08) / .30, 0, 1)
        ridge_x = ridge_x * ridge_x * (3 - 2 * ridge_x)
        top = hy - h * .10 * ridge_x - (fbm1(w, 9, 81, 6, .55) - .4) * h * .16 * ridge_x + (1 - ridge_x) * h * .03
        foot = hy + h * .45 * ridge_x ** 1.6  # the headland thins to a point on the water
        put(far, np.clip(yy - top[None, :] + .5, 0, 1) * np.clip(foot[None, :] - yy + .5, 0, 1), mix("#566b50", k["haze"], .4) * (.75 + .5 * fbm2(w, h, 60, 40, 82, 5))[..., None])
        wood(far, np.where(ridge_x > .15, top, h * 2.0), 83, h * .03, .48, .35, colour="green")
        for row in (.04, .085):
            wood(far, np.where(ridge_x > .35, top + h * row, h * 2.0), 84 + int(row * 100), h * .032, .4, .28, pine=.3, colour="green")
        for row, (dy, s, hz) in enumerate(((.02, 11, .35), (.055, 13, .28), (.095, 16, .2), (.14, 20, .12))):
            spots = [(x, top[int(x)] + h * dy + rs.uniform(-8, 8), s * rs.uniform(.85, 1.2)) for x in np.arange(0, w, s * 4.2) + rs.uniform(-s * 2, s * 2, len(np.arange(0, w, s * 4.2))) if 0 <= x < w and ridge_x[int(x)] > .25 + row * .05 and top[int(x)] + h * dy < hy + h * .12]
            houses(mid if row > 1 else far, spots, hz, 90 + row, sunny=True)
        g2 = h * .84 - fbm1(w, 5, 88, 5) * h * .09
        put(mid, np.clip(yy - g2[None, :] + .5, 0, 1), rgb("#3d5340") * (.7 + .6 * fbm2(w, h, 90, 60, 89, 5))[..., None])
        wood(mid, g2, 91, h * .075, .45, .08, pine=.3, colour="green")
        houses(mid, [(x, g2[int(x)] + 34, 24) for x in (w * .12, w * .2, w * .55, w * .81)], .0, 95, sunny=True)
        bank(near, h * .935, h * .03, 73, .28)
        poles(near)

    def soften(img, r):
        im = Image.fromarray((np.clip(img, 0, 1) * 255 + .5).astype(np.uint8))
        pad = 24  # blur across the seam so the tile stays seamless
        arr = np.asarray(im)
        arr = np.concatenate([arr[:, -pad:], arr, arr[:, :pad]], 1)
        arr = np.asarray(Image.fromarray(arr).filter(ImageFilter.GaussianBlur(r)), float) / 255
        return arr[:, pad:-pad]

    gr = np.random.default_rng(2).normal(0, .009, (h, w, 1))
    out = [soften(sky, 1.2) + gr]
    for (col, a), r in ((far, 1.1), (mid, 1.3), (near, 3.4)):
        pre = soften(col * a[..., None], r)
        al = soften(np.repeat(a[..., None], 3, 2), r)[..., 0]
        out.append(np.dstack([pre / np.maximum(al, 1e-3)[..., None] + gr, al]))
    return [np.clip(x, 0, 1) for x in out]


def rain(w=1200, h=780):
    """drops and runs on the outside of the pane: each a small lens, dark above and bright below"""
    rs = np.random.default_rng(17)
    col, a = np.zeros((h, w, 3)), np.zeros((h, w))

    def drop(x, y, r, stretch=1.0, strength=1.0):
        x0, x1, y0, y1 = int(max(0, x - r - 2)), int(min(w, x + r + 3)), int(max(0, y - r * stretch - 2)), int(min(h, y + r * stretch + 3))
        if x1 <= x0 or y1 <= y0:
            return
        gy, gx = np.mgrid[y0:y1, x0:x1]
        u, v = (gx - x) / r, (gy - y) / (r * stretch)
        d = np.hypot(u, v)
        m = np.clip((1 - d) * r + .5, 0, 1)
        light = np.clip(v * 1.2 - .1, 0, 1) * np.clip(1.15 - d, 0, 1) * 2.2 + np.exp(-(((u + .25) ** 2 + (v + .4) ** 2) / .02))
        c = np.array([.05, .08, .16]) + np.clip(light, 0, 1)[..., None] * np.array([.72, .8, .95])
        al = m * (.3 + .55 * np.clip(d ** 2 + light, 0, 1)) * strength
        col[y0:y1, x0:x1] = col[y0:y1, x0:x1] * (1 - al[..., None]) + c * al[..., None]
        a[y0:y1, x0:x1] += al * (1 - a[y0:y1, x0:x1])

    for _ in range(46):  # clusters of fine beads
        cx, cy, spread = rs.uniform(0, w), rs.uniform(0, h), rs.uniform(14, 55)
        for _ in range(int(rs.uniform(8, 40))):
            drop(cx + rs.normal(0, spread), cy + rs.normal(0, spread), .7 + 2.2 * rs.random() ** 3, 1.1, .6)
    for _ in range(38):
        drop(rs.uniform(0, w), rs.uniform(0, h), rs.uniform(5, 13), rs.uniform(1.05, 1.5), .95)
    for _ in range(34):  # runs, blown back by the speed of the train
        x, y, slant = rs.uniform(0, w * 1.2), rs.uniform(-100, h * .7), rs.uniform(.25, .6)
        n = int(rs.uniform(16, 70))
        for i in range(n):
            x += -slant * 3 + rs.normal(0, .8)
            y += 3
            drop(x, y, 1.2 + 2.0 * i / n, 2.0, .18 + .3 * i / n)
        drop(x - slant * 8, y + 9, rs.uniform(6, 10), 1.5)
    return np.dstack([col / np.maximum(a, 1e-3)[..., None], a])


def to_img(a):
    return Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))


if A.shot == "views":
    for side in ("sea", "hills"):
        for hour in HOURS:
            for name_, layer in zip(LAYERS, view_layers(side, hour)):
                to_img(layer).save(f"{A.out}/{side}_{hour}_{name_}.png")
    to_img(rain()).save(f"{A.out}/rain.png")
    sys.exit(0)

if A.shot == "pack":
    dest = os.path.join(os.path.dirname(os.path.abspath(__file__)), "images")
    os.makedirs(dest, exist_ok=True)

    def pack(src, name, width, q):
        im = Image.open(f"{A.out}/{src}.png")
        if im.width > width:
            im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
        im.save(f"{dest}/{name}.webp", "WEBP", quality=q, method=6, alpha_quality=90)

    for hour in ("dusk", "late", "moon", "dawn", "morning"):
        pack(f"cabin_{hour}", f"cabin-{hour}", 1600, 76)
        pack(f"cabin_tall_{hour}", f"tall-{hour}", 800, 74)
    for hour in HOURS:
        for side_ in ("sea", "hills"):
            for layer, q in zip(LAYERS, (72, 72, 70, 66)):
                pack(f"{side_}_{hour}_{layer}", f"{side_}-{hour}-{layer}", 1400, q)
    pack("rain", "rain", 900, 45)
    # one still picture for visitors without scripts
    still = Image.open(f"{A.out}/sea_dusk_sky.png").convert("RGBA")
    for layer in LAYERS[1:]:
        still.alpha_composite(Image.open(f"{A.out}/sea_dusk_{layer}.png").convert("RGBA"))
    still.convert("RGB").resize((1100, 550), Image.LANCZOS).save(f"{dest}/still.webp", "WEBP", quality=70, method=6)
    pack("side", "side", 1100, 74)
    pack("tray", "tray", 1400, 74)
    sys.exit(0)


# ====================================================== Blender
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
COL = sc.collection
H = A.hour


def lin(hexs):
    return tuple(((c / 255) / 12.92 if c / 255 <= .04045 else (((c / 255) + .055) / 1.055) ** 2.4)
                 for c in (int(hexs[i:i + 2], 16) for i in (1, 3, 5)))


class M:
    def __init__(s, name, base="#808080", rough=.5, metal=0.0, **kw):
        s.m = bpy.data.materials.new(name)
        s.m.use_nodes = True
        s.t = s.m.node_tree
        s.b = s.t.nodes["Principled BSDF"]
        s.set("Base Color", (*lin(base), 1))
        s.set("Roughness", rough)
        s.set("Metallic", metal)
        for k, v in kw.items():
            s.set(k.replace("_", " "), v)

    def set(s, k, v):
        s.b.inputs[k].default_value = v

    def n(s, kind):
        return s.t.nodes.new("ShaderNode" + kind)

    def noise(s, scale, stretch=(1, 1, 1), detail=4, rough=.55, dist=0.0):
        tc, mp, x = s.n("TexCoord"), s.n("Mapping"), s.n("TexNoise")
        s.t.links.new(tc.outputs["Object"], mp.inputs[0])
        mp.inputs["Scale"].default_value = stretch
        s.t.links.new(mp.outputs[0], x.inputs["Vector"])
        x.inputs["Scale"].default_value = scale
        x.inputs["Detail"].default_value = detail
        x.inputs["Roughness"].default_value = rough
        x.inputs["Distortion"].default_value = dist
        return x.outputs[0]

    def ramp(s, f, stops, to="Base Color"):
        x = s.n("ValToRGB")
        s.t.links.new(f, x.inputs[0])
        e = x.color_ramp.elements
        while len(e) < len(stops):
            e.new(.5)
        for i, (p, c) in enumerate(stops):
            e[i].position = p
            e[i].color = (*lin(c), 1)
        s.t.links.new(x.outputs[0], s.b.inputs[to])
        return s

    def rough_var(s, f, lo, hi):
        x = s.n("MapRange")
        s.t.links.new(f, x.inputs[0])
        x.inputs["To Min"].default_value = lo
        x.inputs["To Max"].default_value = hi
        s.t.links.new(x.outputs[0], s.b.inputs["Roughness"])
        return s

    def bump(s, f, strength, dist, under=None):
        x = s.n("Bump")
        s.t.links.new(f, x.inputs["Height"])
        x.inputs["Strength"].default_value = strength
        x.inputs["Distance"].default_value = dist
        s.t.links.new(x.outputs[0], s.b.inputs["Normal"])
        return s


def wood(name, dark, mid, light, scale=3.0, axis="z", rough=.34):
    st = {"z": (9, 9, .7), "x": (.7, 9, 9), "y": (9, .7, 9)}[axis]
    m = M(name, mid, rough, Coat_Weight=.35, Coat_Roughness=.28)
    f = m.noise(scale, st, 8, .62, 1.6)
    m.ramp(f, [(.28, dark), (.46, mid), (.55, dark), (.66, light), (.8, mid)])
    m.rough_var(m.noise(5, (1, 1, 1), 3), rough - .08, rough + .14)
    m.bump(m.noise(scale * 40, st, 3), .12, .001)
    return m.m


def cloth(name, col, rough=.9, sheen=.45, weave=900, strength=.35, dist=.0012):
    m = M(name, col, rough, Sheen_Weight=sheen, Sheen_Roughness=.45, Specular_IOR_Level=.25)
    m.bump(m.noise(weave, (1, 1, 1), 2), strength, dist)
    return m.m


def metal(name, col, rough=.28, vary=.1):
    m = M(name, col, rough, 1.0)
    m.rough_var(m.noise(14, (1, 1, 1), 5, .65), rough - vary, rough + vary)
    m.bump(m.noise(260, (1, 1, 1), 2), .06, .0004)
    return m.m


def paint(name, col, rough=.3, **kw):
    m = M(name, col, rough, **kw)
    m.rough_var(m.noise(9, (1, 1, 1), 5, .65), rough * .75, rough * 1.35)
    m.bump(m.noise(30, (1, 1, 1), 3), .09, .0012)
    return m.m


def emit(name, col, strength):
    m = M(name, "#000000", .6)
    m.set("Emission Color", (*lin(col), 1))
    m.set("Emission Strength", strength)
    return m.m


def glass(name, tint="#ffffff", rough=.015, ior=1.48):
    return M(name, tint, rough, IOR=ior, Transmission_Weight=1.0).m


def obj(name, verts, faces, mat, smooth=True, angle=40):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.update()
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = smooth
    if smooth:
        me.set_sharp_from_angle(angle=math.radians(angle))
    o = bpy.data.objects.new(name, me)
    COL.objects.link(o)
    if mat:
        me.materials.append(mat)
    return o


def box(name, size, at, mat, bevel=.004, rot=(0, 0, 0), seg=3):
    sx, sy, sz = (v / 2 for v in size)
    v = [(x * sx, y * sy, z * sz) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
    f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    o = obj(name, v, f, mat)
    o.location, o.rotation_euler = at, rot
    if bevel:
        b = o.modifiers.new("b", "BEVEL")
        b.width, b.segments = min(bevel, min(size) * .45), seg
        b.harden_normals = False
    return o


def lathe(name, profile, at, mat, n=64, rot=(0, 0, 0)):
    """profile: list of (radius, height)."""
    v, f = [], []
    for r, z in profile:
        v += [(r * math.cos(a), r * math.sin(a), z) for a in (i * math.tau / n for i in range(n))]
    for j in range(len(profile) - 1):
        for i in range(n):
            a, b = j * n + i, j * n + (i + 1) % n
            f.append((a, b, b + n, a + n))
    o = obj(name, v, f, mat)
    o.location, o.rotation_euler = at, rot
    return o


def tube(name, pts, r, mat, closed=False, n=16):
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth, cu.bevel_resolution = r, n // 4
    cu.use_fill_caps = True
    s = cu.splines.new("POLY")
    s.points.add(len(pts) - 1)
    for p, q in zip(s.points, pts):
        p.co = (*q, 1)
    s.use_cyclic_u = closed
    o = bpy.data.objects.new(name, cu)
    COL.objects.link(o)
    cu.materials.append(mat)
    return o


def text(body, size, at, mat, rot=(0, 0, 0), extrude=.0006, align="CENTER"):
    cu = bpy.data.curves.new("t", "FONT")
    cu.body, cu.size, cu.extrude = body, size, extrude
    cu.align_x, cu.align_y = align, "CENTER"
    o = bpy.data.objects.new("t", cu)
    COL.objects.link(o)
    o.location, o.rotation_euler = at, rot
    cu.materials.append(mat)
    return o


def rrect(cx, cz, w, h, r, n=10):
    """rounded rectangle in the x-z plane, anticlockwise."""
    pts = []
    for qx, qz, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        ox, oz = cx + qx * (w / 2 - r), cz + qz * (h / 2 - r)
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n)
            pts.append((ox + r * math.cos(a), oz + r * math.sin(a)))
    return pts


def holed_wall(name, outer, hole, y0, y1, mat):
    """a slab in the x-z plane with a rounded window through it."""
    ox0, ox1, oz0, oz1 = outer
    cx, cz, w, h, r = hole
    inner = rrect(cx, cz, w, h, r)
    out = []
    for x, z in inner:  # push each point of the hole out to the edge of the wall
        dx, dz = x - cx, z - cz
        tx = ((ox1 if dx > 0 else ox0) - cx) / dx if abs(dx) > 1e-6 else 1e9
        tz = ((oz1 if dz > 0 else oz0) - cz) / dz if abs(dz) > 1e-6 else 1e9
        t = min(tx, tz)
        out.append((cx + dx * t, cz + dz * t))
    n = len(inner)
    v = [(x, y0, z) for x, z in inner] + [(x, y0, z) for x, z in out] + [(x, y1, z) for x, z in inner]
    f = []
    for i in range(n):
        j = (i + 1) % n
        f.append((i, i + n, j + n, j))          # face
        f.append((i, j, j + 2 * n, i + 2 * n))  # reveal
        a, b = out[i], out[j]
        if abs(a[0] - b[0]) > 1e-6 and abs(a[1] - b[1]) > 1e-6:  # a corner of the wall
            corner = (a[0] if abs(a[0] - ox0) < 1e-6 or abs(a[0] - ox1) < 1e-6 else b[0],
                      a[1] if abs(a[1] - oz0) < 1e-6 or abs(a[1] - oz1) < 1e-6 else b[1])
            v.append((corner[0], y0, corner[1]))
            f.append((i + n, len(v) - 1, j + n))
    return obj(name, v, f, mat, angle=30)


def fbm3(p, s, o=4):
    v, a, f = 0.0, 1.0, s
    for _ in range(o):
        v += a * noise.noise(Vector((p[0] * f, p[1] * f, p[2] * f)))
        a *= .5
        f *= 2.07
    return v


def surface(name, nu, nv, fn, mat, thick=0.0, sub=1):
    v = [fn(i / (nu - 1), j / (nv - 1)) for j in range(nv) for i in range(nu)]
    f = [(j * nu + i, j * nu + i + 1, (j + 1) * nu + i + 1, (j + 1) * nu + i) for j in range(nv - 1) for i in range(nu - 1)]
    o = obj(name, v, f, mat, angle=60)
    if thick:
        s = o.modifiers.new("s", "SOLIDIFY")
        s.thickness, s.offset = thick, 0
        b = o.modifiers.new("b", "SUBSURF")
        b.levels = b.render_levels = sub
    return o


def area(name, at, look, size, power, col, spread=180, visible=False, size_y=None):
    li = bpy.data.lights.new(name, "AREA")
    li.energy, li.color = power, lin(col)
    li.shape = "RECTANGLE"
    li.size, li.size_y = size, size_y or size
    li.spread = math.radians(spread)
    o = bpy.data.objects.new(name, li)
    COL.objects.link(o)
    o.location = at
    o.rotation_euler = (Vector(look) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    o.visible_camera = visible
    return o


def point(at, power, col, radius=.02):
    li = bpy.data.lights.new("p", "POINT")
    li.energy, li.color, li.shadow_soft_size = power, lin(col), radius
    o = bpy.data.objects.new("p", li)
    COL.objects.link(o)
    o.location = at
    return o


def camera(at, look, lens, fstop=None, focus=None, shift=(0, 0)):
    cam = bpy.data.cameras.new("c")
    cam.lens, cam.shift_x, cam.shift_y = lens, shift[0], shift[1]
    o = bpy.data.objects.new("c", cam)
    COL.objects.link(o)
    o.location = at
    o.rotation_euler = (Vector(look) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    if fstop:
        cam.dof.use_dof = True
        cam.dof.aperture_fstop = fstop
        cam.dof.focus_distance = (Vector(focus or look) - Vector(at)).length
    sc.camera = o
    return o


def world(col, strength):
    w = bpy.data.worlds.new("w")
    sc.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (*lin(col), 1)
    bg.inputs["Strength"].default_value = strength


def render(path, transparent=False, exposure=0.0):
    sc.render.engine = "CYCLES"
    c = sc.cycles
    c.device, c.samples = "CPU", A.spp
    c.use_adaptive_sampling, c.adaptive_threshold = True, .02
    c.use_denoising, c.denoiser = True, "OPENIMAGEDENOISE"
    c.max_bounces, c.glossy_bounces, c.transmission_bounces, c.transparent_max_bounces = 8, 4, 8, 16
    c.caustics_reflective = c.caustics_refractive = False
    c.sample_clamp_indirect = 4
    sc.render.resolution_x, sc.render.resolution_y = A.w, A.h
    sc.render.film_transparent = transparent
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
    sc.view_settings.exposure = exposure
    sc.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)


# ====================================================== the cabin
# What lights the cabin at each hour. lamp: the reading lamp by the pillow (watts). sun: (direction it travels, colour, strength).
CABIN = {
    "dusk": dict(lamp=9, shade=4.0, sill=("#f1a57c", 9), sky=("#7d8fd0", 8), fill=("#ffd2a8", 9), ceil=7, bounce=3, exposure=.05),
    "late": dict(lamp=4.5, shade=2.4, sill=("#4a68b0", 1.6), sky=("#6d86c8", 4), fill=("#9fb2dd", 4), ceil=0, bounce=.6, exposure=.25),
    "moon": dict(lamp=0, shade=0, sill=("#5578c0", 1.6), sky=("#6d86c8", 4), fill=("#8fa4dd", 7), ceil=0, bounce=0, exposure=.7,
                 sun=((.56, -.28, -.56), "#a9c4ff", 2.4)),
    "dawn": dict(lamp=0, shade=0, sill=("#ffdcc0", 20), sky=("#c4d6f0", 20), fill=("#e4e6f0", 14), ceil=3, bounce=3, exposure=0),
    "morning": dict(lamp=0, shade=0, sill=("#fff0d8", 12), sky=("#cfe0fa", 10), fill=("#ffe9cc", 7), ceil=1.5, bounce=5, exposure=0,
                    sun=((.50, -.86, -.56), "#ffb864", 22), bars=True),
}


def cabin(tall=False):
    walnut = wood("walnut", "#2a150c", "#4a2715", "#6b3b1f", 2.2)
    walnut_x = wood("walnutx", "#2a150c", "#4a2715", "#6b3b1f", 2.2, "x")
    oak = wood("table", "#3a2011", "#6a4022", "#8c5a30", 3.0, "x", .24)
    brass = metal("brass", "#c9a25e", .24)
    steel = metal("steel", "#b9bcc0", .32)
    linen = cloth("linen", "#e9e4da", .86, .3, 700, .25, .0009)
    ticking = cloth("ticking", "#d9d2c4", .9, .2, 700, .25)
    blind = cloth("blind", "#b9a98a", .85, .3, 500, .4)

    WX, WZ, WW, WH, WR = .02, 1.30, 1.22, .80, .13
    holed_wall("wall", (-1.9, 1.75, -.1, 2.5), (WX, WZ, WW, WH, WR), 0.0, .13, walnut)
    # the frame of the window: a bright inner bead and a wider dark surround
    for grow, y, r, mat in ((.012, .02, .016, brass), (.075, -.004, .022, walnut_x), (-.018, .10, .012, steel)):
        tube("bead", [(x, y, z) for x, z in rrect(WX, WZ, WW + grow * 2, WH + grow * 2, WR + grow)], r, mat, True)
    for x in (WX - WW / 2 - .02, WX + WW / 2 + .02):  # screws
        for z in (WZ - .2, WZ + .2):
            lathe("screw", [(0, 0), (.009, 0), (.008, .004), (0, .005)], (x, -.026, z), brass, 20, (math.pi / 2, 0, 0))
            box("slot", (.012, .002, .0022), (x, -.0315, z), M("dark", "#120c06", .6).m, 0, (0, rnd.random() * 3, 0))
    # panel joints and a dado rail
    gap = M("gap", "#0d0705", .7).m
    for x in (-1.28, -.76, .80, 1.32):
        box("joint", (.007, .006, 2.6), (x, -.001, 1.2), gap, 0)
        box("lip", (.004, .008, 2.6), (x + .007, -.002, 1.2), brass, .0015)
    box("rail", (3.7, .03, .034), (-.05, -.012, .775), walnut_x, .012)

    # the blind, part drawn
    bz = WZ + WH / 2
    box("blindcloth", (WW + .01, .006, .13), (WX, .052, bz - .045), blind, .001)
    box("blindbar", (WW + .02, .016, .02), (WX, .05, bz - .12), brass, .007)
    tube("cord", [(WX, .045, bz - .128), (WX, .045, bz - .175)], .0022, brass)
    lathe("knob", [(0, 0), (.012, .006), (.011, .022), (0, .028)], (WX, .045, bz - .2), brass, 24)

    # the table under the window
    tz = .762
    def top(w, d, r, z, mat, th, name):
        pts = [(x, y) for x, y in rrect(0, 0, w, d * 2, r, 16) if y <= .001]
        pts.sort(key=lambda p: math.atan2(p[1], p[0]))
        n = len(pts)
        v = [(x - .17, y - .01, z) for x, y in pts] + [(x - .17, y - .01, z - th) for x, y in pts]
        f = [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
        o = obj(name, v, f, mat, angle=30)
        b = o.modifiers.new("b", "BEVEL")
        b.width, b.segments, b.limit_method = .006, 3, "ANGLE"
        return pts
    edge = top(.72, .36, .15, tz, oak, .032, "tabletop")
    tube("tablerail", [(x - .17, y - .01, tz - .016) for x, y in edge], .0065, brass)
    tube("strut", [(-.17, -.24, tz - .03), (-.17, -.004, .46)], .012, brass)

    # tea in a glass with a brass holder
    g = (-.30, -.17, tz)
    lathe("glass", [(0, 0), (.036, 0), (.040, .006), (.043, .12), (.0405, .12), (.037, .014), (0, .012)], g, glass("glass"), 72)
    tea = M("tea", "#d9822a", .03, IOR=1.34, Transmission_Weight=1.0).m
    lathe("tea", [(0, .0125), (.0368, .0145), (.0398, .09), (0, .09)], g, tea, 72)
    lathe("holder", [(.0445, .0), (.0455, .004), (.0425, .006), (.0428, .03), (.0455, .032), (.044, .036)], g, brass, 72)
    for k in range(10):
        a = k * math.tau / 10
        tube("bar", [(g[0] + .044 * math.cos(a), g[1] + .044 * math.sin(a), tz + z) for z in (.032, .05)], .0016, brass)
    lathe("ring", [(.0435, .048), (.046, .051), (.0435, .054)], g, brass, 72)
    tube("handle", [(g[0] - .044 - .03 * math.sin(t), g[1] - .006, tz + .044 - .036 * (t / math.pi)) for t in [i * math.pi / 14 for i in range(15)]], .0038, brass)
    tube("spoon", [(g[0] + .012, g[1], tz + .02), (g[0] + .066, g[1] - .03, tz + .175)], .0028, steel)
    # saucer of sugar, a ticket, the cabin key
    china = paint("china", "#efeadf", .16, Coat_Weight=.6, Coat_Roughness=.08)
    lathe("saucer", [(0, .002), (.03, .002), (.05, .012), (.053, .012), (.031, 0), (0, 0)], (-.16, -.235, tz), china)
    sugar = cloth("sugar", "#f2efe6", .8, .1, 160, 1.0, .003)
    for dx, dy, rz in ((-.012, 0, .4), (.014, .006, 1.3)):
        box("lump", (.022, .017, .014), (-.16 + dx, -.235 + dy, tz + .011), sugar, .003, (0, 0, rz))
    paper = cloth("paper", "#e8dcbf", .8, .1, 600, .3, .0005)
    ink = M("ink", "#1c2a3a", .6).m
    rz = math.radians(-13)
    def on_ticket(x, y):
        return (.035 + x * math.cos(rz) - y * math.sin(rz), -.205 + x * math.sin(rz) + y * math.cos(rz), tz + .0028)
    box("ticket", (.19, .085, .0012), (.035, -.205, tz + .0012), paper, .0004, (0, 0, rz))
    box("band", (.19, .018, .0002), (on_ticket(0, .033)[0], on_ticket(0, .033)[1], tz + .0019), M("red", "#b3321d", .6).m, 0, (0, 0, rz))
    for body, size, x, y in (("LAMPWICK LINE", .0125, 0, .012), ("VENNICK  >  PORT AMBRY", .0095, 0, -.008), ("CABIN 4   LOWER   19:40", .0085, 0, -.027)):
        text(body, size, on_ticket(x, y), ink, (0, 0, rz), .0001)
    fob = (.10, -.12, tz + .007)
    lathe("fob", [(0, 0), (.028, 0), (.03, .004), (.028, .008), (0, .009)], (fob[0], fob[1], tz), brass, 48)
    text("4", .032, (fob[0], fob[1], tz + .0093), M("num", "#2a1a08", .5).m, (0, 0, -.2), .0002)
    tube("ringk", [(fob[0] + .038 + .012 * math.cos(a), fob[1] + .012 * math.sin(a), tz + .003) for a in (i * math.tau / 24 for i in range(24))], .0022, steel, True)
    tube("shank", [(fob[0] + .05, fob[1], tz + .004), (fob[0] + .115, fob[1] - .012, tz + .004)], .0038, brass)
    for t in (.1, .112):
        box("bit", (.006, .014, .005), (fob[0] + t, fob[1] - .02, tz + .004), brass, .001)

    # the berth, running from the window towards us on the right
    X0, X1, TOP = .24, 1.22, .62
    box("base", (X1 - X0 + .02, 2.3, .26), ((X0 + X1) / 2 + .01, -1.17, .22), walnut_x, .012)
    box("baselip", (.012, 2.3, .016), (X0 - .004, -1.17, .352), brass, .004)
    box("mattress", (X1 - X0, 2.28, .19), ((X0 + X1) / 2, -1.16, .45), ticking, .07, seg=8)

    def sheet(u, v):
        x, y = X0 - .012 + u * (X1 - X0 + .02), -2.3 + v * 2.29
        z = TOP - .052 * max(0, 1 - (x - X0) / .07) ** 2
        z += .006 * fbm3((x * 2.5, y, 0), 3.5) + .004 * (1 - abs(fbm3((x + y * .7, y * .4, 2), 7)))
        return (x, y, z - .004)
    surface("sheet", 90, 220, sheet, linen)

    def pillow(cx, cy, cz, w, d, h, rz, tilt, name):
        def half(sign):
            def fn(u, v):
                a, b = u * 2 - 1, v * 2 - 1
                puff = max(0, 1 - abs(a) ** 3.2) ** .55 * max(0, 1 - abs(b) ** 3.2) ** .55
                x = a * w / 2 * (1 - .07 * b * b)
                y = b * d / 2 * (1 - .09 * a * a)
                crease = .010 * fbm3((x, y, sign), 9) + .016 * (1 - abs(fbm3((x * 1.4, y * .6, 5 + sign), 6))) * (abs(a) ** 2)
                z = sign * (h / 2 * puff + crease * puff ** .4) + .001 * sign
                if sign < 0:
                    z *= .45
                return (x, y, z)
            o = surface(name, 80, 60, fn, linen)
            o.location, o.rotation_euler = (cx, cy, cz), (tilt, 0, rz)
        half(1)
        half(-1)
    pillow(.74, -.26, TOP + .10, .74, .44, .19, .06, math.radians(17), "pillow")

    # the duvet turned back, then the wool blanket across the foot
    striped = M("blanket", "#a8451f", .96, Sheen_Weight=.6, Sheen_Roughness=.4, Specular_IOR_Level=.2)
    sn = striped.n
    tc, sep, rmp = sn("TexCoord"), sn("SeparateXYZ"), sn("ValToRGB")
    striped.t.links.new(tc.outputs["Object"], sep.inputs[0])
    mr = sn("MapRange")
    mr.inputs["From Min"].default_value, mr.inputs["From Max"].default_value = -2.0, 0.0
    striped.t.links.new(sep.outputs["Y"], mr.inputs[0])
    striped.t.links.new(mr.outputs[0], rmp.inputs[0])
    els = rmp.color_ramp.elements
    rmp.color_ramp.interpolation = "CONSTANT"
    bands = [(0, "#a8451f"), (.58, "#e0d2b4"), (.60, "#a8451f"), (.615, "#e0d2b4"), (.622, "#a8451f")]
    while len(els) < len(bands):
        els.new(.5)
    for k, (p_, c_) in enumerate(bands):
        els[k].position, els[k].color = p_, (*lin(c_), 1)
    striped.t.links.new(rmp.outputs[0], striped.b.inputs["Base Color"])
    striped.bump(striped.noise(330, (1, 1, 1), 3), .9, .0035)

    def cover(y0, y1, lift, amp, seed, name, mat, thick, drop=.34):
        def fn(u, v):
            y = y0 + v * (y1 - y0)
            y += .035 * fbm3((u * 2, v, seed), 2.0)
            s = u * (X1 - X0 + drop) - drop  # arc length: negative hangs over the near edge
            rise = lift + amp * (fbm3((u * 3.0 + seed, v * 1.3, 0), 1.8) + .55 * (1 - abs(fbm3((u * 2 - v * 2.2, v * 3 + seed, 1), 2.2))))
            if s >= 0:
                return (X0 + s, y, TOP + max(rise, .006))
            r = .045
            if -s < r * 1.57:
                a = -s / r
                return (X0 - r * math.sin(a) - .006, y, TOP + rise * math.cos(a) - r * (1 - math.cos(a)))
            hang = -s - r * 1.57
            wave = .028 * math.sin(v * 17 + seed) * min(1, hang * 6) + .02 * fbm3((v * 4, hang * 3, seed), 2.5)
            return (X0 - r - .006 - max(0, wave + .01) - rise * .4, y, TOP - r - hang)
        return surface(name, 110, 90, fn, mat, thick, 1)
    cover(-1.75, -.50, .042, .024, 3, "duvet", linen, .022)
    cover(-.60, -.46, .090, .010, 4, "turnback", linen, .034, .30)
    cover(-1.70, -.70, .086, .018, 6, "blanket", striped.m, .022, .40)

    # reading lamp over the pillow
    lx, lz = .80, 1.20
    lathe("rose", [(0, 0), (.05, 0), (.046, .012), (.02, .02), (0, .022)], (lx, 0, lz), brass, 48, (math.pi / 2, 0, 0))
    tube("arm", [(lx, -.01, lz), (lx, -.09, lz + .03), (lx - .005, -.15, lz + .10), (lx - .01, -.19, lz + .11)], .008, brass)
    shade_at = (lx - .012, -.20, lz + .105)
    opal = M("opal", "#fff1d6", .35, Transmission_Weight=.25, Emission_Color=(*lin("#ffc27a"), 1), Emission_Strength=CABIN[H]["shade"]).m
    lathe("shade", [(0, .012), (.030, .008), (.052, -.025), (.072, -.078), (.076, -.092)], shade_at, opal, 64)
    lathe("cap", [(0, .032), (.018, .028), (.033, .006), (.030, .002)], shade_at, brass, 48)
    lathe("rim", [(.0755, -.092), (.079, -.096), (.0745, -.099)], shade_at, brass, 64)
    c = CABIN[H]
    lp = c["lamp"]
    point((shade_at[0], shade_at[1] - .01, shade_at[2] - .085), lp, "#ffb25c", .03)
    point((shade_at[0], shade_at[1] - .03, shade_at[2] + .08), lp * .12, "#ffb25c", .03)

    # a coat hook and a net rack on the left, the underside of the upper berth overhead
    for x in (-1.45,):
        lathe("hookrose", [(0, 0), (.028, 0), (.022, .012), (0, .014)], (x, 0, 1.56), brass, 32, (math.pi / 2, 0, 0))
        tube("hook", [(x, -.01, 1.56), (x, -.055, 1.55), (x, -.072, 1.575), (x, -.068, 1.60)], .007, brass)
    ux = .40
    box("upper", (1.0, 1.9, .09), (ux + .50, -1.0, 2.0), walnut_x, .02)
    tube("upperrail", [(ux, -1.9, 1.962), (ux, -.05, 1.962)], .012, brass)
    # walls at each side and the floor
    box("leftwall", (.06, 3, 2.7), (-1.62, -1.5, 1.2), walnut, .002)
    box("rightwall", (.06, 3, 2.7), (1.27, -1.5, 1.2), walnut, .002)
    box("floor", (3.6, 3.2, .04), (0, -1.55, -.02), cloth("carpet", "#1d2a2c", .95, .4, 300, .8, .003), 0)
    box("ceiling", (3.6, 3.2, .04), (0, -1.55, 2.42), walnut_x, 0)
    box("behind", (3.6, .04, 2.7), (0, -3.1, 1.2), walnut, 0)

    world("#101014", .05)
    area("sill", (WX, .30, WZ - .12), (WX, -1.0, .55), WW * .9, c["sill"][1], c["sill"][0], 140, size_y=.5)
    area("skyl", (WX - .3, .34, WZ + .5), (WX + .1, -.9, .5), WW, c["sky"][1], c["sky"][0], 130, size_y=.4)
    area("softfill", (-1.1, -2.6, 2.1), (.2, -.2, .9), 1.4, c["fill"][1], c["fill"][0])
    area("bounce", (-1.45, -1.5, .5), (0, -.4, .6), .7, c["bounce"], "#e8a070")
    area("ceil", (-.55, -.55, 2.34), (-.55, -.4, 0), .5, c["ceil"], "#ffc78e", 120)
    if "sun" in c:  # comes in through the window and nowhere else
        direction, colour, strength = c["sun"]
        li = bpy.data.lights.new("sun", "SUN")
        li.energy, li.color, li.angle = strength, lin(colour), math.radians(.6)
        o = bpy.data.objects.new("sun", li)
        COL.objects.link(o)
        o.rotation_euler = Vector(direction).to_track_quat("-Z", "Y").to_euler()
    if c.get("bars"):  # outside the pane, unseen: the window's glazing bars laid across the bed as shadows
        for dx in (-.36, -.04, .28):
            g = box("bar", (.085, .01, 1.4), (WX + dx, .22, WZ + .05), gap, 0, (0, math.radians(14), 0))
            g.visible_camera = False

    if tall:
        cam = camera((-.10, -2.20, 1.42), (.22, 0, 1.06), 33, 2.8, (-.05, -.2, .9), (-.055, .11))
    else:
        cam = camera((-.20, -2.22, 1.62), (-.04, 0, 1.02), 30.5, 2.8, (.1, -.45, .85), (-.11, 0))
    return cam, (WX, WZ, WW, WH)


# ====================================================== from the platform: one lit window
def side():
    navy = paint("livery", "#10283a", .22, Coat_Weight=.5, Coat_Roughness=.12)
    red = paint("line", "#c43a1e", .25)
    goldm = metal("gilt", "#d8ac5c", .3)
    steel = metal("steel", "#aeb4ba", .3)
    rubber = M("rubber", "#0a0b0c", .55).m
    WX, WZ, WW, WH, WR = 0, 1.55, 1.10, .82, .16
    holed_wall("body", (-3.2, 2.6, .55, 2.6), (WX, WZ, WW, WH, WR), 0, .07, navy)
    for grow, y, r, mat in ((.0, -.004, .020, rubber), (.038, -.004, .014, steel), (-.02, .045, .012, goldm)):
        tube("gasket", [(x, y, z) for x, z in rrect(WX, WZ, WW + grow * 2, WH + grow * 2, WR + grow)], r, mat, True)
    for z, th in ((.95, .05), (.875, .014), (2.20, .014)):
        box("stripe", (5.8, .006, th), (-.3, -.002, z), red if th > .02 else goldm, .001)
    for x in np.arange(-3.1, 2.55, .085):  # rivets
        for z in (.66, 2.34):
            lathe("rivet", [(.012, 0), (.0095, .006), (0, .0085)], (float(x), 0, z), navy, 14, (math.pi / 2, 0, 0))
    for z in np.arange(.72, 2.3, .085):
        for x in (-.86, .86):
            lathe("rivet", [(.012, 0), (.0095, .006), (0, .0085)], (x, 0, float(z)), navy, 14, (math.pi / 2, 0, 0))
    box("seam", (.006, .004, 2.05), (-.93, -.001, 1.57), rubber, 0)
    text("4", .26, (-1.22, -.008, 1.55), goldm, (math.pi / 2, 0, 0), .006)
    text("LAMPWICK LINE", .085, (0, -.006, 2.265), goldm, (math.pi / 2, 0, 0), .002)
    # a grab rail
    tube("grab", [(1.08, -.005, 1.0), (1.08, -.075, 1.03), (1.08, -.075, 1.77), (1.08, -.005, 1.80)], .016, goldm)
    box("skirt", (5.8, .10, .10), (-.3, .0, .50), rubber, .02)
    # inside: a warm cabin behind the glass
    wal = wood("in wood", "#3a1d0e", "#6b3818", "#9a5a2a", 2.2)
    box("back", (1.8, .05, 1.3), (0, .95, 1.55), wal, .002)
    for x in (-.75, .75):
        box("inside_side", (.05, .9, 1.3), (x, .52, 1.55), wal, .002)
    box("inside_floor", (1.6, .9, .05), (0, .52, .97), wal, .002)
    linen = cloth("linen", "#efe8da", .85, .3, 400, .3, .001)

    def pillow(u, v):
        a, b = u * 2 - 1, v * 2 - 1
        puff = (max(0, 1 - a * a) * max(0, 1 - b * b)) ** .46
        dent = .035 * math.exp(-((a * 1.6) ** 2 + (b * 2.2 - .3) ** 2))
        folds = .011 * (1 - abs(fbm3((a * 2.2, b * 1.1, 4), 1.6))) * (a * a + .4 * b * b) + .004 * fbm3((a * 3, b * 3, 1), 2.5)
        # the seams bow inwards between four soft corners
        x = .19 + a * .31 * (1 - .13 * (1 - a * a * 0) * (1 - b * b) * abs(a))
        z = 1.345 + b * .165 * (1 - .2 * (1 - a * a)) + .016 * a + .006 * math.sin(a * 5)
        return (x, .53 - .10 * puff + dent * puff - folds * puff ** .3, z)
    surface("pillow", 90, 60, pillow, linen)
    tube("seam", [pillow(u, v) for u, v in [(i / 30, 0) for i in range(30)] + [(1, i / 20) for i in range(20)] + [(1 - i / 30, 1) for i in range(30)] + [(0, 1 - i / 20) for i in range(20)]], .003, linen, True)
    box("bed", (1.45, .52, .13), (.0, .42, 1.09), linen, .06, seg=6)
    box("throw", (.95, .54, .045), (.16, .40, 1.175), cloth("wool", "#a8451f", .95, .5, 300, .8, .003), .022)
    box("throwline", (.955, .545, .008), (.16, .40, 1.172), linen, .003)
    curtain = cloth("curtain", "#8a2f1d", .9, .5, 500, .4)
    for sx in (-1, 1):
        def fold(u, v, sx=sx):
            pinch = 1 - .55 * math.exp(-((v - .32) / .13) ** 2)
            wd = (.21 if sx < 0 else .12) * pinch
            x = sx * (WW / 2 + .03 - u * wd)
            return (x, .12 + .03 * math.sin(u * math.tau * 4) + .006 * fbm3((u, v * 3, sx), 4), WZ - WH / 2 - .05 + v * (WH + .1))
        surface("curtain", 90, 50, fold, curtain)
        box("tie", (.14 if sx < 0 else .09, .012, .035), (sx * (WW / 2 - .02), .085, WZ - WH / 2 - .05 + .32 * (WH + .1)), goldm, .004)
    lathe("shade", [(.03, .12), (.085, .0)], (-.22, .72, 1.62), M("opal", "#fff1d6", .4, Emission_Color=(*lin("#ffc070"), 1), Emission_Strength=4.0).m)
    lathe("cap", [(0, .14), (.033, .118)], (-.22, .72, 1.62), goldm)
    point((-.22, .66, 1.60), 16, "#ffb25c", .04)
    point((.35, .25, 1.95), 6, "#ffd9a8", .1)
    lathe("cup", [(0, 0), (.034, 0), (.042, .085), (.037, .085), (.03, .008), (0, .008)], (-.30, .28, 1.215), paint("china", "#eee9dd", .15))
    box("shelf", (.36, .3, .02), (-.38, .3, 1.20), wal, .005)
    # the pane: a faint mirror, and rain on it
    pane = bpy.data.materials.new("pane")
    pane.use_nodes = True
    nt = pane.node_tree
    nt.nodes.clear()
    out, mix, tr, gl, fr = (nt.nodes.new("ShaderNode" + k) for k in ("OutputMaterial", "MixShader", "BsdfTransparent", "BsdfGlossy", "Fresnel"))
    gl.inputs["Roughness"].default_value = .03
    fr.inputs["IOR"].default_value = 1.5
    nt.links.new(fr.outputs[0], mix.inputs[0])
    nt.links.new(tr.outputs[0], mix.inputs[1])
    nt.links.new(gl.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs[0])
    obj("pane", [(x, .012, z) for x, z in rrect(WX, WZ, WW, WH, WR)], [tuple(range(44))], pane, False)
    water = glass("water", "#ffffff", .0, 1.33)
    drop = bpy.data.meshes.new("drop")
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1)
    bm.to_mesh(drop)
    bm.free()
    drop.materials.append(water)
    for p in drop.polygons:
        p.use_smooth = True

    def bead(x, z, y, r, stretch):
        o = bpy.data.objects.new("d", drop)
        COL.objects.link(o)
        o.location, o.scale = (x, y, z), (r, r * .5, r * stretch)
    for _ in range(950):
        x, z = rnd.uniform(-.53, .53), rnd.uniform(1.16, 1.94)
        bead(x, z, .009, .0012 + .0055 * rnd.random() ** 3, rnd.uniform(1, 1.4))
    for _ in range(16):
        x, z = rnd.uniform(-.5, .5), rnd.uniform(1.4, 1.93)
        for i in range(rnd.randint(8, 26)):
            x += rnd.uniform(-.003, .003)
            bead(x, z - i * .012, .009, .0022 + (.004 if i > 7 else 0) * rnd.random(), 2.2)
    for _ in range(2300):  # beads on the paint
        x, z = rnd.uniform(-1.6, 1.5), rnd.uniform(.6, 2.45)
        if abs(x) > .62 or abs(z - WZ) > .48:
            bead(x, z, -.001, .001 + .004 * rnd.random() ** 3, 1.15)
    # the platform, wet, and far lamps gone soft
    plat = M("platform", "#14161a", .14)
    plat.rough_var(plat.noise(1.4, (1, 1, 1), 5), .03, .5)
    plat.bump(plat.noise(60, (1, 1, 1), 3), .2, .003)
    box("platform", (16, 5, .1), (0, -2.6, .02), plat.m, 0)
    for _ in range(46):
        warm = rnd.random() < .65
        lathe("far", [(0, -.03), (.03, 0), (0, .03)], (rnd.uniform(-14, -3.4), rnd.uniform(2, 9), rnd.uniform(.4, 3.4)), emit("f", "#ffb862" if warm else "#8fb4e8", rnd.uniform(8, 30)), 10)
    world("#0b1530", .55)
    area("moon", (-2.6, -2.2, 3.4), (0, 0, 1.4), .5, 95, "#9dbcf0")
    area("strip", (2.3, -1.0, 2.2), (0, 0, 1.4), .12, 48, "#ffb773", size_y=1.8)
    area("top", (0, -.8, 3.0), (0, 0, 1.6), 2.4, 18, "#7fa0d8", size_y=.2)
    camera((1.35, -2.05, 1.62), (-.10, 0, 1.47), 49, 1.8, (-.05, .02, 1.5))


# ====================================================== breakfast, seen from above
def tray():
    wool = M("wool", "#24414a", .96, Sheen_Weight=.6, Sheen_Roughness=.4)
    wool.ramp(wool.noise(170, (1, 1, 1), 4), [(.35, "#1c353e"), (.65, "#35585f")])
    wool.bump(wool.noise(300, (1, 1, 1), 3), 1.0, .004)

    def ground(u, v):
        x, y = -.7 + u * 1.4, -.55 + v * 1.1
        edge = max(0, abs(x) - .30, abs(y) - .2)
        z = .030 * (1 - abs(fbm3((x * 1.3 + y * .5, y, 0), 4))) * min(1, edge * 7) + .006 * fbm3((x, y, 3), 9)
        return (x, y, z)
    surface("blanket", 220, 180, ground, wool.m)
    oak = wood("tray", "#5a3418", "#8a5a2e", "#b07c44", 3.0, "x", .3)
    brass = metal("brass", "#c9a25e", .25)
    steel = metal("steel", "#c3c6ca", .22)
    z = .035
    box("trayfloor", (.58, .40, .018), (0, 0, z + .009), oak, .006)
    for sx, sy, x, y in ((.60, .016, 0, .206), (.60, .016, 0, -.206), (.016, .40, .292, 0), (.016, .40, -.292, 0)):
        box("lip", (sx, sy, .048), (x, y, z + .024), oak, .007)
    for x in (-.292, .292):
        tube("handle", [(x, -.07, z + .05), (x, -.055, z + .078), (x, .055, z + .078), (x, .07, z + .05)], .006, brass)
    t = z + .018
    linen = cloth("linen", "#e7e0d0", .88, .3, 520, .5, .0012)

    def napkin(u, v):
        x, y = -.085 + u * .17, -.12 + v * .24
        r = math.radians(8)
        return (.19 + x * math.cos(r) - y * math.sin(r), -.02 + x * math.sin(r) + y * math.cos(r), t + .004 + .0035 * fbm3((x, y, 1), 24) + (.004 if u > .5 else 0))
    surface("napkin", 60, 80, napkin, linen, .004)
    china = paint("china", "#f0ebe0", .14, Coat_Weight=.7, Coat_Roughness=.06)
    rimc = paint("rim", "#1f4a63", .18)
    # coffee
    c = (-.155, .055, t)
    lathe("saucer", [(0, .004), (.045, .004), (.082, .018), (.085, .017), (.048, 0), (0, 0)], c, china)
    lathe("saucerrim", [(.079, .0172), (.083, .0188), (.0855, .017)], c, rimc)
    lathe("cup", [(0, .006), (.030, .006), (.043, .016), (.052, .07), (.0525, .072), (.049, .072), (.046, .06), (.038, .02), (0, .016)], c, china, 80)
    lathe("cuprim", [(.0522, .0705), (.051, .0735), (.0488, .0718)], c, rimc, 80)
    lathe("coffee", [(0, .056), (.030, .0562), (.0456, .0575)], c, M("coffee", "#2a1006", .06).m, 80)
    lathe("crema", [(.037, .0574), (.0455, .0578)], c, M("crema", "#a5662a", .35).m, 80)
    tube("cuphandle", [(c[0] + .048 * math.cos(2.4) + .028 * math.sin(a) * math.cos(2.4), c[1] + .048 * math.sin(2.4) + .028 * math.sin(a) * math.sin(2.4), t + .045 + .024 * math.cos(a)) for a in [i * math.pi / 16 for i in range(17)]], .0065, china)
    # a boiled egg in a cup
    e = (.035, .085, t)
    lathe("eggcup", [(0, 0), (.032, 0), (.030, .006), (.012, .016), (.012, .028), (.027, .045), (.029, .056), (.025, .056), (.020, .044), (0, .038)], e, china)
    shell = M("shell", "#c98f62", .42, Subsurface_Weight=.25, Subsurface_Scale=.004)
    shell.ramp(shell.noise(420, (1, 1, 1), 2), [(.28, "#c28a62"), (.4, "#d8a678"), (.8, "#dcad80")])
    shell.bump(shell.noise(700, (1, 1, 1), 2), .1, .0004)
    lathe("egg", [(.0001, .038)] + [(.0245 * math.sin(a) * (1 + .1 * math.cos(a)), .071 - .033 * math.cos(a)) for a in [i * math.pi / 24 for i in range(1, 24)]] + [(.0001, .104)], e, shell.m)
    # jam, butter, a spoon and a knife
    j = (.075, -.075, t)
    lathe("jar", [(0, 0), (.037, 0), (.042, .006), (.042, .06), (.034, .07), (.034, .078), (.031, .078), (.031, .07), (.038, .058), (.038, .009), (0, .007)], j, glass("jarglass"))
    jam = M("jam", "#8e0f18", .08, Transmission_Weight=.5, IOR=1.36)
    jam.bump(jam.noise(120, (1, 1, 1), 3), .6, .003)
    lathe("jam", [(0, .008), (.0375, .011), (.0375, .045), (.02, .05), (0, .048)], j, jam.m)
    b = (-.06, -.09, t)
    lathe("butterdish", [(0, .003), (.045, .003), (.052, .012), (.055, .011), (.045, 0), (0, 0)], b, china)
    box("butter", (.042, .030, .018), (b[0], b[1], t + .012), M("butter", "#f3cf6a", .38, Subsurface_Weight=.4, Subsurface_Scale=.006).m, .004, (0, 0, .5))

    def spoon(at, rz):
        u = Vector((math.cos(rz), math.sin(rz), 0))
        p = Vector(at)
        tube("stem", [p, p + u * .05 + Vector((0, 0, .002)), p + u * .105], .0036, steel)
        o = lathe("bowl", [(0, .0), (.010, .001), (.0155, .005), (.0165, .008)], tuple(p + u * .122 + Vector((0, 0, -.003))), steel, 32)
        o.scale, o.rotation_euler = (1.4, 1, 1), (0, 0, rz)
    spoon((-.255, -.075, t + .006), -.55)
    spoon((.20, -.11, t + .013), 1.75)
    # the ticket stub and the arrival card
    paper = cloth("paper", "#ecdfc2", .8, .1, 600, .3, .0005)
    ink = M("ink", "#1c2a3a", .6).m
    box("card", (.155, .095, .0015), (.165, .085, t + .011), paper, .0004, (0, 0, -.09))
    for body, size, dy in (("GOOD MORNING", .0135, .022), ("Port Ambry  07:35", .0125, -.002), ("Stay aboard until 08:05", .0085, -.026)):
        text(body, size, (.165 + dy * .09, .085 + dy, t + .0124), ink, (0, 0, -.09), .0001)
    world("#8fa8c8", .6)
    sun = bpy.data.lights.new("sun", "SUN")
    sun.energy, sun.color, sun.angle = 6.0, lin("#ffd3a0"), math.radians(1.2)
    o = bpy.data.objects.new("sun", sun)
    COL.objects.link(o)
    o.rotation_euler = (math.radians(58), 0, math.radians(-62))
    # the window frame throws bars of shadow across the bed
    for x in (-.93, -.62):
        g = box("gobo", (.06, 1.8, .02), (x, -.18, .75), M("gobo", "#000000", 1).m, 0, (0, 0, math.radians(28)))
        g.visible_camera = False
    area("sky", (.6, .7, 1.0), (0, 0, 0), 1.2, 6, "#b9d0f0")
    camera((0, -.30, 1.08), (0, -.012, .05), 48, 1.6, (0, 0, .08))


# ====================================================== run
name = f"{A.shot}_{A.hour}"
if A.shot.startswith("cabin"):
    cam, win = cabin(A.shot == "cabin_tall")
    sc.render.resolution_x, sc.render.resolution_y = A.w, A.h
    bpy.context.view_layer.update()
    WX, WZ, WW, WH = win
    pts = [world_to_camera_view(sc, cam, Vector((x, y, z))) for x in (WX - WW / 2, WX + WW / 2) for z in (WZ - WH / 2, WZ + WH / 2) for y in (0, .13)]
    rect = [min(p.x for p in pts), 1 - max(p.y for p in pts), max(p.x for p in pts), 1 - min(p.y for p in pts)]
    json.dump([round(v, 4) for v in rect], open(f"{A.out}/{A.shot}.json", "w"))
    print("WINDOW", rect)
    render(f"{A.out}/{name}.png", True, CABIN[H]["exposure"])
elif A.shot == "side":
    side()
    render(f"{A.out}/side.png")
elif A.shot == "tray":
    tray()
    render(f"{A.out}/tray.png")
