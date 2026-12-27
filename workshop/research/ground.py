# python3 ground.py <design-pieces/assets>: makes ground.webp for the two photographed desks.
#   red: the object's outline (a rounded slab fitted to depth.webp, projected with the photograph's camera)
# Needs numpy and Pillow. Run it again if a plate is re-rendered.
#   green: the shadow the object leaves on the ground, as a multiply layer (1 = open light)
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter
root = sys.argv[1]; W, H = 1000, 625
PIECES = {
    'studio-fader': dict(pos=(-6.1924155, -12.2132998, 14.977074), look=(0, -.06, .35), fov=22.4, photo='desk.webp', half=(1.55, 3.961), centre=(.026, .027), top=.557, r=.249),
    'key-switch': dict(pos=(-5.8560119, -9.7460403, 7.4625249), look=(0, 0, 1.16), fov=20.6, photo='room.webp', half=(1.36, 1.36), centre=(0, 0), top=.70, r=.45, bottom=.037),
}
def camera(p):
    pos, look = np.array(p['pos']), np.array(p['look']); f = look - pos; f /= np.linalg.norm(f)
    right = np.cross(f, (0, 0, 1)); right /= np.linalg.norm(right); up = np.cross(right, f); t = np.tan(np.radians(p['fov']) / 2)
    def project(q):
        d = q - pos; z = d @ f
        return np.stack([((d @ right) / z / (t * 1.6) * .5 + .5) * W, (.5 - (d @ up) / z / t * .5) * H], 1)
    return project
def hull(pts):
    pts = sorted(map(tuple, pts)); cross = lambda o, a, b: (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    def half(seq):
        h = []
        for p in seq:
            while len(h) > 1 and cross(h[-2], h[-1], p) <= 0: h.pop()
            h.append(p)
        return h[:-1]
    return half(pts) + half(pts[::-1])
def outline(p, grow=0.):
    hx, hy = p['half']; cx, cy = p['centre']; r = p['r']; pts = []
    for sx, sy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for a in np.radians(np.linspace(a0, a0 + 90, 12)):
            x, y = cx + sx * (hx - r) + (r + grow) * np.cos(a), cy + sy * (hy - r) + (r + grow) * np.sin(a)
            pts += [(x, y, p.get('bottom', 0)), (x, y, p['top'])]
    return hull(camera(p)(np.array(pts)))
def mask_of(poly):
    im = Image.new('L', (W * 4, H * 4), 0); ImageDraw.Draw(im).polygon([(x * 4, y * 4) for x, y in poly], fill=255); return im.resize((W, H), Image.LANCZOS)
for name, p in PIECES.items():
    e = np.asarray(Image.open(f'{root}/{name}/{p["photo"]}').convert('RGB').resize((W, H), Image.LANCZOS), float) / 255
    c = np.minimum(e ** 2.2, .985); lin = c / (1 - c); lum = lin @ (.2126, .7152, .0722)
    matte = mask_of(outline(p))
    solid = np.asarray(matte.filter(ImageFilter.MaxFilter(7)), float) / 255 > .02
    yy, xx = np.mgrid[0:H, 0:W]; u, v = xx / W * 2 - 1, yy / H * 2 - 1
    terms = np.stack([u ** i * v ** j for i in range(5) for j in range(5 - i)], -1)
    keep = ~solid
    for _ in range(8):   # the room's own light: a smooth fit that ignores what falls under it, which is shadow
        coef = np.linalg.lstsq(terms[keep][::7], np.log(lum[keep][::7]), rcond=None)[0]; fit = np.exp(terms @ coef)
        keep = ~solid & (lum > fit * .93) & (lum < fit * 1.12)
    shade = np.clip(lum / fit, 0, 1)
    # carry the shade at the foot inward, under the outline, so the soft edge of the matte never picks up a halo
    known = ~solid; val = np.where(known, shade, 0.); has = known.copy()
    for _ in range(14):
        pv = np.pad(val * has, 1); ph = np.pad(has.astype(float), 1)
        s = sum(pv[1 + dy:H + 1 + dy, 1 + dx:W + 1 + dx] for dx in (-1, 0, 1) for dy in (-1, 0, 1)); n = sum(ph[1 + dy:H + 1 + dy, 1 + dx:W + 1 + dx] for dx in (-1, 0, 1) for dy in (-1, 0, 1))
        new = ~has & (n > 0); val[new] = s[new] / n[new]; has |= new
    val[~has] = 1.
    val = np.asarray(Image.fromarray((val * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.6)), float) / 255
    # only the shade round the object is kept: further out the room's own unevenness is dropped
    reach = np.asarray(mask_of(outline(p, 1.1)).filter(ImageFilter.GaussianBlur(42)), float) / 255
    val = 1 - np.maximum((1 - val) * np.clip(reach * 1.6, 0, 1) - .035, 0) * 1.04
    val = np.clip(val, 0, 1)
    out = np.stack([np.asarray(matte), (val * 255).round().astype(np.uint8), np.zeros((H, W), np.uint8)], -1)
    Image.fromarray(out.astype(np.uint8), 'RGB').save(f'{root}/{name}/ground.webp', lossless=True, method=6)
