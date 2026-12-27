# A light film grade and WebP: clear cool shadows, pale gold highlights, a soft vignette. Needs pillow, numpy and ffmpeg.
#   python grade.py raw/d frames/d         light grain clean-up, then each picture takes the best quality that fits its
#                                          share of the budget, so that the set stays under 5 MB
import sys, os, glob, io
import numpy as np
from PIL import Image, ImageFilter
from concurrent.futures import ProcessPoolExecutor

def grade(f):
    im = Image.open(f).convert('RGB'); a = np.asarray(im, np.float32) / 255; h, w, _ = a.shape
    glow = np.asarray(im.filter(ImageFilter.GaussianBlur(w / 70)), np.float32) / 255          # morning air around the bright parts
    g = np.clip((glow @ np.array((.3, .6, .1), np.float32) - .62) / .38, 0, 1)[..., None]
    a = 1 - (1 - a) * (1 - glow * g * .14 * np.array((1.0, .9, .68), np.float32))
    l = (a @ np.array((.2126, .7152, .0722), np.float32))[..., None]
    a = l + (a - l) * 1.07
    cool = np.array((.955, 1.0, 1.04), np.float32); warm = np.array((1.02, 1.005, .975), np.float32)
    a = a * (cool + (warm - cool) * np.clip((l - .2) / .5, 0, 1))
    a = np.clip(a, 0, 1); s = a * a * (3 - 2 * a); a = a + (s - a) * .08
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); r = ((xx / w - .5) ** 2 + (yy / h - .5) ** 2) * 2
    a *= (1 - .11 * np.clip(r, 0, 1) ** 1.6)[..., None]
    return Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))

def soften(im):
    """settle the render grain on flat paper and water, and leave every edge as it is"""
    a = np.asarray(im, np.float32)
    b = np.asarray(im.filter(ImageFilter.GaussianBlur(.9)), np.float32)
    d = np.abs(a - b).max(axis=2, keepdims=True)
    k = np.clip((14 - d) / 10, 0, 1) * .7                          # only where the picture is nearly flat
    return Image.fromarray((a + (b - a) * k + .5).astype(np.uint8))

def webp(im, q):
    buf = io.BytesIO(); im.save(buf, 'WEBP', quality=q, method=6); return buf.getvalue()

def share(i):
    """how much of the budget a picture deserves: the pen and the wash more, the calm sea less"""
    return 1.2 if i <= 14 else 1.15 if 46 <= i <= 75 else .85 if i >= 76 else 1.0

def one(job):
    """the best quality that fits this picture's target"""
    f, o, target = job; im = soften(grade(f)); lo, hi = 20, 88; best = webp(im, lo); q = lo
    while lo <= hi:
        mid = (lo + hi) // 2; data = webp(im, mid)
        if len(data) <= target: best, q, lo = data, mid, mid + 1
        else: hi = mid - 1
    open(o, 'wb').write(best); return len(best), q

if __name__ == '__main__':
    A, B = sys.argv[1], sys.argv[2]; os.makedirs(B, exist_ok=True); BUDGET = 4_950_000; N = 120
    files = sorted(glob.glob(A + '/f*.png'))
    index = [int(os.path.basename(f)[1:4]) for f in files]
    unit = 4_850_000 / sum(share(i) for i in range(N))            # bytes for a share of one, over the whole film
    with ProcessPoolExecutor(4) as p:
        for attempt in range(4):
            jobs = [(f, f'{B}/f{i:03d}.webp', int(unit * share(i))) for f, i in zip(files, index)]
            out = list(p.map(one, jobs)); size = sum(n for n, _ in out); qs = [q for _, q in out]
            full = size * sum(share(i) for i in range(N)) / sum(share(i) for i in index)
            print(f'{len(files)} pictures: {size / 1e6:.2f} MB, quality {min(qs)} to {max(qs)}; all 120 would be {full / 1e6:.2f} MB')
            if full <= BUDGET: break
            unit *= 4_850_000 / full
