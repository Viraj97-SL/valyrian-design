"""Draws the materials the chart themes sit on. All procedural, seeded, no photographs.

    python3 make-textures.py      (needs numpy and pillow)

Writes textures/*.webp and textures/surfaces.json (the darkest and lightest tone of
each surface a mark can touch, used by the contrast tests).
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path(__file__).parent / 'textures'
OUT.mkdir(exist_ok=True)
rng = np.random.default_rng(1207)
SURFACES = {}


def noise(n, lo, hi, angle=None, stretch=1.0):
    """Seamless band-passed noise with unit deviation. lo and hi are feature sizes in pixels."""
    fy, fx = np.meshgrid(np.fft.fftfreq(n), np.fft.fftfreq(n), indexing='ij')
    if angle is not None:
        c, s = np.cos(angle), np.sin(angle)
        fx, fy = (fx * c + fy * s) * stretch, -fx * s + fy * c
    r = np.hypot(fx, fy)
    band = np.exp(-((r * lo) ** 2)) * (1 - np.exp(-((r * hi) ** 2)))
    out = np.fft.ifft2(np.fft.fft2(rng.standard_normal((n, n))) * band).real
    return out / (out.std() + 1e-9)


def normals(height):
    gy, gx = np.gradient(height)
    n = np.dstack([-gx, -gy, np.ones_like(height)])
    return n / np.linalg.norm(n, axis=2, keepdims=True)


LIGHT = np.array([-0.45, -0.62, 0.64])
LIGHT /= np.linalg.norm(LIGHT)


def rgb(hex_):
    return np.array([int(hex_[i:i + 2], 16) for i in (1, 3, 5)], float)


def lum(a):
    c = a / 255
    c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return c @ np.array([0.2126, 0.7152, 0.0722])


def save(name, arr, quality=88, surface=False):
    arr = np.clip(arr + rng.uniform(-0.5, 0.5, arr.shape[:2])[..., None], 0, 255).astype(np.uint8)
    Image.fromarray(arr).save(OUT / f'{name}.webp', quality=quality, method=6)
    if surface:
        back = np.asarray(Image.open(OUT / f'{name}.webp').convert('RGB'), float)
        flat = back.reshape(-1, 3)
        order = np.argsort(lum(flat))
        pick = lambda q: '#%02x%02x%02x' % tuple(int(v) for v in flat[order[int(q * (len(order) - 1))]])
        SURFACES[name] = {'dark': pick(0.01), 'light': pick(0.99)}


def paper(name, base, grain=1.0, fibres=1.0, n=768):
    h = noise(n, 1.2, 6) * 0.55 + noise(n, 6, 40) * 0.35
    fib = sum(noise(n, 1.5, 14, angle=a, stretch=7.0) for a in (0.3, 1.5, 2.6)) / 3
    h = h * grain + fib * 0.35 * fibres
    shade = normals(h * 0.55) @ LIGHT - LIGHT[2]
    tone = noise(n, 60, 500) * 0.006 + noise(n, 14, 70) * 0.004
    col = rgb(base) * (1 + shade * 0.07 + tone)[..., None]
    flecks = np.clip(noise(n, 1.0, 3.5, angle=0.9, stretch=4) - 3.3, 0, 1) * fibres
    col -= flecks[..., None] * np.array([40, 36, 30])
    save(name, col, surface=True)


def glaze(name, base, peel=1.0, speck=1.0, n=768):
    """Vitreous enamel: a soft orange-peel surface with a few pin specks."""
    h = noise(n, 24, 90) * peel + noise(n, 5, 14) * 0.02
    nm = normals(h * 0.6)
    shade = nm @ LIGHT - LIGHT[2]
    half = LIGHT + np.array([0, 0, 1])
    half /= np.linalg.norm(half)
    spec = np.clip(nm @ half, 0, 1) ** 140
    col = rgb(base) * (1 + shade * 0.085 + noise(n, 80, 600) * 0.005)[..., None]
    col += (spec - spec.mean())[..., None] * 5
    pin = np.clip(noise(n, 1.4, 4) - 3.6, 0, 1.2) * speck
    col -= pin[..., None] * np.array([70, 66, 60])
    save(name, col, surface=True)


def cloth(name, base, n=512):
    """Book cloth: two crossing sets of uneven threads."""
    y, x = np.mgrid[0:n, 0:n]
    warp = np.sin(x * np.pi * 2 * 128 / n + noise(n, 3, 20, angle=0, stretch=12) * 1.4)
    weft = np.sin(y * np.pi * 2 * 128 / n + noise(n, 3, 20, angle=np.pi / 2, stretch=12) * 1.4)
    over = (((x // 4) + (y // 4)) % 2)
    h = np.where(over, warp, weft) + noise(n, 1.5, 8) * 0.4
    shade = normals(h * 0.7) @ LIGHT - LIGHT[2]
    col = rgb(base) * (1 + shade * 0.32 + noise(n, 40, 300) * 0.03)[..., None]
    save(name, col, quality=82)


def wood(name, base, n=768):
    """Oiled walnut: long grain, a slow figure and open pores."""
    y = np.mgrid[0:n, 0:n][0] / n
    drift = noise(n, 90, 600, angle=0, stretch=5)
    rings = np.sin((y * 23 + drift * 0.55 + noise(n, 20, 90, angle=0, stretch=9) * 0.16) * np.pi * 2)
    pores = np.clip(noise(n, 1.0, 4, angle=0, stretch=9) - 1.7, 0, 1.5)
    col = rgb(base) * (1 + rings * 0.11 + noise(n, 2, 30, angle=0, stretch=14) * 0.11 + drift * 0.07 - pores * 0.22)[..., None]
    save(name, col, quality=84)


def metal(albedo, nm, brush):
    """A metal mirrors its surroundings: a warm room, a bright window up and to the left."""
    rx, ry, rz = 2 * nm[..., 2] * nm[..., 0], 2 * nm[..., 2] * nm[..., 1], 2 * nm[..., 2] ** 2 - 1
    sky = 0.42 + 0.34 * np.clip(-ry, -1, 1) - 0.08 * rx
    window = np.exp(-(((rx + 0.5) / 0.28) ** 2 + ((ry + 0.55) / 0.22) ** 2))
    strip = np.exp(-(((ry - 0.72) / 0.12) ** 2)) * 0.35
    env = sky + window * 0.85 + strip + 0.06 * rz
    col = albedo * (env + brush * 0.035)[..., None]
    col += (window * 70)[..., None]
    return col


def bezel(name, albedo, size=480, width=54, radius=66, groove=True, inner=None, chips=False):
    """A rounded frame for CSS border-image: corners are true, edges stretch."""
    y, x = np.mgrid[0:size, 0:size] + 0.5
    qx = np.abs(x - size / 2) - (size / 2 - radius)
    qy = np.abs(y - size / 2) - (size / 2 - radius)
    sdf = np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - radius
    d = -sdf  # distance inwards from the outer edge
    t = np.clip(d / width, 0, 1)
    height = np.sqrt(np.clip(1 - (2 * t - 1) ** 2, 0, 1)) * width * 0.42
    if groove:
        height -= np.exp(-(((t - 0.56) / 0.045) ** 2)) * width * 0.11
    nm = normals(height)
    brush = noise(size, 1.0, 5) * 0.6 + noise(size, 3, 30) * 0.4
    col = metal(rgb(albedo), nm, brush) if inner is None else None
    if col is None:  # glazed rim: dielectric, coloured, with a sharp highlight
        half = LIGHT + np.array([0, 0, 1])
        half /= np.linalg.norm(half)
        diff = np.clip(nm @ LIGHT, 0, 1)
        spec = np.clip(nm @ half, 0, 1) ** 60
        col = rgb(albedo) * (0.35 + 0.85 * diff)[..., None] + (spec * 190)[..., None]
        if chips:
            field = noise(size, 5, 24) + noise(size, 2, 7) * 0.5
            edge = np.exp(-(((t - 0.04) / 0.13) ** 2))
            chip = np.clip((field * edge - 1.75) * 3, 0, 1)
            iron = rgb('#241c18') + (noise(size, 1.5, 6) * 10)[..., None]
            rust = np.clip((field * edge - 1.75) * 1.2, 0, 1) * (1 - np.clip((field * edge - 2.4) * 2, 0, 1))
            under = iron + rust[..., None] * np.array([95, 40, 4])
            col = col * (1 - chip[..., None]) + under * chip[..., None]
    alpha = np.clip(d + 0.5, 0, 1) * np.clip(width - d + 0.5, 0, 1)
    rgba = np.dstack([np.clip(col, 0, 255), alpha * 255]).astype(np.uint8)
    Image.fromarray(rgba, 'RGBA').save(OUT / f'{name}.webp', quality=90, method=6)


def screw(name, albedo, turn, size=96, slotted=True):
    y, x = (np.mgrid[0:size * 3, 0:size * 3] + 0.5) / (size * 1.5) - 1
    r = np.hypot(x, y)
    height = np.sqrt(np.clip(0.86 ** 2 * 1.9 - r ** 2, 0, None)) - np.sqrt(0.86 ** 2 * 0.9)
    height = np.where(r < 0.86, height, 0)
    across = np.abs(x * np.sin(turn) - y * np.cos(turn))
    slot = np.clip((0.13 - across) / 0.03, 0, 1) * (r < 0.78) * slotted
    height = height - slot * 0.2
    nm = normals(height * size * 1.5 * 0.75)
    col = metal(rgb(albedo), nm, noise(size * 3, 1, 6))
    col *= (1 - slot * 0.55)[..., None]
    alpha = np.clip((0.86 - r) * size * 1.5, 0, 1)
    seat = np.exp(-((np.hypot(x - 0.07, y - 0.12) - 0.84) / 0.09) ** 2) * (1 - alpha) * 0.55
    out_a = alpha + seat
    col = col * (alpha / np.maximum(out_a, 1e-6))[..., None]
    rgba = np.dstack([np.clip(col, 0, 255), out_a * 255]).astype(np.uint8)
    Image.fromarray(rgba, 'RGBA').resize((size, size), Image.LANCZOS).save(OUT / f'{name}.webp', quality=92, method=6)


# Engraved ink on paper
paper('ink-paper', '#efe7d6')
paper('ink-paper-dark', '#1c1a18', grain=1.2, fibres=0.0)
cloth('ink-cloth', '#2f4038')
# Enamel plate
glaze('enamel-white', '#eee9dc')
glaze('enamel-blue', '#14233f', speck=0.0)
paper('enamel-wall', '#b9b2a4', grain=2.4, fibres=0.2, n=512)
bezel('enamel-rim', '#17305c', width=44, radius=58, groove=False, inner=True, chips=True)
# Night observatory
glaze('night-dial', '#0e1322', peel=0.5, speck=0.0, n=512)
wood('night-wood', '#2a1a11')
bezel('brass-bezel', '#c9a15e')
screw('brass-screw', '#d2ab66', 0.6)
screw('brass-screw-2', '#d2ab66', 2.1)
screw('pin', '#c9a15e', 0.0, slotted=False)
screw('steel-screw', '#b9bcc0', 1.2)
screw('steel-screw-2', '#b9bcc0', 2.7)

# Botanical plate: a herbarium sheet on sage linen, held with gummed tape
paper('plate-paper', '#f6f1e4', grain=0.85, fibres=0.8)
cloth('plate-linen', '#8fa184')


def tape(name, base, w=260, h=72):
    y, x = np.mgrid[0:h, 0:w]
    fibre = noise(max(w, h), 1.0, 8, angle=1.5, stretch=6)[:h, :w]
    ragged = noise(max(w, h), 3, 14)[:h, :w] * 3.5
    alpha = np.clip(x - 8 - ragged, 0, 1) * np.clip(w - 9 - x + ragged, 0, 1) * np.clip(y - 3, 0, 1) * np.clip(h - 4 - y, 0, 1)
    col = rgb(base) + (fibre * 5 + 16 * np.exp(-(((y - h * 0.3) / (h * 0.22)) ** 2)))[..., None]
    rgba = np.dstack([np.clip(col, 0, 255), alpha * 214]).astype(np.uint8)
    Image.fromarray(rgba, 'RGBA').save(OUT / f'{name}.webp', quality=90, method=6)


tape('tape', '#d9c690')
# Blueprint: drafting film on a light table, or a cyanotype print
glaze('film', '#e6f0f4', peel=0.25, speck=0.3, n=512)
paper('cyanotype', '#123f73', grain=1.4, fibres=0.3, n=512)
# Risograph: heavy uncoated stock
paper('riso-stock', '#f8f4ea', grain=2.1, fibres=1.6)

(OUT / 'surfaces.json').write_text(json.dumps(SURFACES, indent=2) + '\n')
print(SURFACES)
for f in sorted(OUT.glob('*.webp')):
    print(f.name, f.stat().st_size // 1024, 'KB')
