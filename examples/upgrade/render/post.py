# Turns the renders into the files the page loads: WebP stills, the wheel frames and a
# long-exposure frame (the mean of one period, which is exactly what a fast wheel looks like).
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

src, out = sys.argv[1], sys.argv[2]
os.makedirs(f'{out}/spin', exist_ok=True)

def save(im, name, q=80):
    im.save(f'{out}/{name}.webp', 'WEBP', quality=q, method=6)

def load(name):
    return Image.open(f'{src}/{name}.png').convert('RGB')

for shot, sizes in (('nipple', [('nipple', 1000, 80), ('nipple-s', 640, 76)]), ('bench', [('bench', 1800, 78), ('bench-s', 800, 76)]), ('drive', [('drive', 1500, 80), ('drive-s', 800, 76)])):
    im = load(shot)
    for name, w, q in sizes:
        save(im.resize((w, round(im.height * w / im.width)), Image.LANCZOS), name, q)

meta = {}
for shot in ('hero', 'phone'):
    base = load(shot)
    m = json.load(open(f'{src}/{shot}.json'))
    frames = [load(f'{shot}-{i:02d}') for i in range(m['frames'])]
    # feather the crop into the still, so render noise leaves no seam
    mask = Image.new('L', (m['cw'], m['ch']), 0)
    ImageDraw.Draw(mask).rectangle((10, 10, m['cw'] - 11, m['ch'] - 11), fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(4))
    patch = base.crop((m['x'], m['y'], m['x'] + m['cw'], m['y'] + m['ch']))
    frames = [Image.composite(f, patch, mask) for f in frames]
    base.paste(frames[0], (m['x'], m['y']))
    save(base, shot, 80)
    for i, f in enumerate(frames):
        save(f, f'spin/{shot}-{i:02d}', 72)
    save(Image.fromarray((np.mean([np.asarray(f, np.float32) for f in frames], axis=0) + .5).astype(np.uint8)), f'spin/{shot}-blur', 76)
    meta[shot] = {k: m[k] for k in ('w', 'h', 'x', 'y', 'cw', 'ch', 'frames')}
json.dump(meta, open(f'{out}/spin/spin.json', 'w'), separators=(',', ':'))
