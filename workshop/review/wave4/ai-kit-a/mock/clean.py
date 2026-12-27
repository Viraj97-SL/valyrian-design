# Remove the faint rectangle the shadow catcher leaves, then save WebP.
import glob, os, numpy as np
from PIL import Image
for f in glob.glob('*.png'):
    a = np.array(Image.open(f).convert('RGBA')).astype(float) / 255
    al = a[..., 3]
    edge = np.concatenate([al[1], al[-2], al[:, 1], al[:, -2]])
    floor = np.percentile(edge, 92) + .01
    solid = al > .97
    out = np.where(solid, al, np.clip((al - floor) / (1 - floor), 0, 1))
    h, w = al.shape
    m = max(4, min(h, w) // 8)
    ramp = lambda n: np.clip(np.minimum(np.arange(n), np.arange(n)[::-1]) / m, 0, 1)
    out = np.where(solid, out, out * np.outer(ramp(h), ramp(w)))
    a[..., 3] = out
    Image.fromarray((a * 255).astype(np.uint8)).save(f[:-4] + '.webp', quality=90)
    os.remove(f)
