# Turns the linear pictures from scene.py into WebP frames: a soft bloom around the brightest light, the filmic
# curve, a little darkening in the corners and a fine grain that is the same in every frame.
#   python grade.py raw/d frames/d [quality]
import sys, os, glob
import numpy as np
from PIL import Image, ImageFilter
import sky

def soft(a, r):
    h, w = a.shape[:2]; k = 8
    s = np.stack([np.asarray(Image.fromarray(a[..., c].astype(np.float32)).resize((w // k, h // k), Image.BOX)) for c in range(3)], -1)
    top = max(1e-6, float(s.max()))
    im = Image.fromarray((np.clip(s / top, 0, 1) ** .5 * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r / k))
    s = (np.asarray(im, np.float32) / 255) ** 2 * top
    return np.stack([np.asarray(Image.fromarray(s[..., c]).resize((w, h), Image.BICUBIC)) for c in range(3)], -1)

def grade(path):
    a = np.load(path + '.npy').astype(np.float32); meta = np.load(path + '.meta.npy')
    exposure, sx, sy = float(meta[0]), float(meta[1]), float(meta[2])
    a = np.nan_to_num(a, posinf=30, neginf=0)
    h, w = a.shape[:2]; u = w / 1280 if w > h else h / 1280
    a = a + soft(np.maximum(a - 1.3, 0), 30 * u) * .22
    if -1 < sx < 2 and -1 < sy < 2:                       # the sun's own glare in the lens
        y, x = np.mgrid[0:h, 0:w].astype(np.float32)
        d = np.hypot(x - sx * w, y - sy * h) / max(w, h)
        a = a + (np.exp(-d * 7)[..., None] * np.array((.16, .085, .040), np.float32)).astype(np.float32)
    y = sky.tonemap(a, exposure)
    # keep shadows cool and highlights warm, gently
    lum = (y * (.2126, .7152, .0722)).sum(-1, keepdims=True)
    y = y + (1 - lum) ** 2 * np.array((-.008, .000, .016)) + lum ** 2 * np.array((.006, .000, -.008))
    y = lum + (y - lum) * 1.06
    gy, gx = np.mgrid[0:h, 0:w].astype(np.float32)
    r2 = ((gx / w - .5) ** 2 + (gy / h - .5) ** 2) * 2
    y = y * (1 - .16 * r2[..., None] ** 1.4)
    grain = np.random.default_rng(1).standard_normal((h, w)).astype(np.float32)
    y = y + grain[..., None] * .0045
    return Image.fromarray((np.clip(y, 0, 1) * 255 + .5).astype(np.uint8))

if __name__ == '__main__':
    src, dst = sys.argv[1], sys.argv[2]; q = int(sys.argv[3]) if len(sys.argv) > 3 else 82
    os.makedirs(dst, exist_ok=True)
    for f in sorted(glob.glob(f'{src}/f*.meta.npy')):
        p = f[:-9]; name = os.path.basename(p)
        grade(p).save(f'{dst}/{name}.webp', quality=q, method=6)
