"""Turn the rendered layers into each piece's WebP files and subset fonts. usage: export.py <layers dir>"""
import sys, os, subprocess, shutil
from PIL import Image
import numpy as np
L = sys.argv[1]
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../../../..'))
A = f'{ROOT}/plugins/valyrian-design/skills/design-pieces/assets'
FONTS = f'{ROOT}/plugins/valyrian-design/skills/design-library/fonts'

def out(piece, name, im, q=80):
    os.makedirs(f'{A}/{piece}', exist_ok=True)
    f = f'{A}/{piece}/{name}.webp'; im.save(f, quality=q, method=6, alpha_quality=90)
    print(f'{piece}/{name}.webp {im.size[0]}x{im.size[1]} {os.path.getsize(f)//1024}KB')

def cut(layer, pad=2):
    im = Image.open(f'{L}/{layer}.png').convert('RGBA')
    px = np.array(im).astype(float)
    # The shadow catcher leaves a faint veil over the whole frame: take it off the dark, see-through pixels only.
    dark = (px[..., :3].mean(-1) < 60) & (px[..., 3] < 235)
    h, w = dark.shape
    edge = np.minimum(np.minimum(np.arange(w), w - 1 - np.arange(w))[None, :], np.minimum(np.arange(h), h - 1 - np.arange(h))[:, None])
    faded = np.clip((px[..., 3] - 34) * 255 / 221, 0, 255) * np.clip(edge / (.07 * min(h, w)), 0, 1)
    px[..., 3] = np.where(dark, faded, px[..., 3])
    im = Image.fromarray(px.astype(np.uint8))
    a = px[..., 3]; ys, xs = np.where(a > 6)
    return im.crop((max(0, xs.min() - pad), max(0, ys.min() - pad), min(im.width, xs.max() + pad), min(im.height, ys.max() + pad)))

def bg(layer, size=None):
    im = Image.open(f'{L}/{layer}.png').convert('RGB')
    return im.resize(size, Image.LANCZOS) if size else im

heath = bg('heath'); out('lost-signpost', 'heath', heath, 72)
print('sky', heath.getpixel((200, 100)))
out('lost-signpost', 'arm', cut('arm')); out('lost-signpost', 'post', cut('postpiece'))
out('returned-letter', 'table', bg('table'), 70); out('returned-letter', 'envelope', cut('envelope'), 84)
out('returned-letter', 'label', cut('label'), 84); out('returned-letter', 'stamp', cut('stamp').resize((195, 240), Image.LANCZOS), 84)
out('wet-paint', 'floor', bg('floor_wide'), 72); out('wet-paint', 'floor-tall', bg('floor_tall'), 72)
out('wet-paint', 'card', cut('card'), 84); out('wet-paint', 'tin', cut('tin'), 82)
out('tide-footer', 'wall', bg('wall', (1500, 1125)), 70)
w = Image.open(f'{L}/water.png').convert('RGBA'); a = np.array(w)[..., 3]; top = int(np.argmax(a[:, 800] > 200)); t = np.array(w).astype(float); t[..., :3] *= (.5, .78, .84); out('tide-footer', 'water', Image.fromarray(t.astype(np.uint8)).crop((0, top, w.width, w.height)), 70)
out('tide-footer', 'board', cut('board'), 84); out('tide-footer', 'staff', cut('staff'), 80)
out('hours-footer', 'walnut', bg('walnut'), 74); out('hours-footer', 'bar', cut('bar'), 86); out('hours-footer', 'pin', cut('pin'), 86)
out('order-rail', 'plaster', bg('plaster', (1400, 1050)), 68); out('order-rail', 'rail', cut('rail'), 84)
out('order-rail', 'ticket', cut('ticket'), 82); out('order-rail', 'plates', cut('plates'), 82); out('order-rail', 'shelf', cut('shelf'), 82)
out('ink-colophon', 'paper', bg('chalk', (1400, 963)), 66); out('ink-colophon', 'card', cut('swatchcard'), 82)
out('ink-colophon', 'knife', cut('palette_knife'), 84)
s = cut('smear'); arr = np.array(s).astype(float); solid = arr[..., 3] > 250
lum = arr[..., :3].mean(-1); arr[..., :3] = np.clip(lum - np.median(lum[solid]) + 128, 0, 255)[..., None]
out('ink-colophon', 'smear', Image.fromarray(arr.astype(np.uint8)), 84)

FACES = {'lost-signpost': ['bricolagegrotesque'], 'returned-letter': ['fragmentmono', 'bigshoulders', 'figtree'],
         'wet-paint': ['bigshoulders', 'figtree'], 'tide-footer': ['familjengrotesk'], 'hours-footer': ['fraunces', 'dmsans'],
         'order-rail': ['archivo', 'geistmono'], 'ink-colophon': ['gloock', 'figtree']}
PY = sys.executable
for piece, fams in FACES.items():
    for f in fams:
        subprocess.run([PY, '-m', 'fontTools.subset', f'{FONTS}/{f}.woff2', '--unicodes=U+0020-017F,U+2013,U+2014,U+2018-201E,U+2022,U+2026,U+2032,U+20AC,U+2190-2193,U+2212',
                        '--layout-features=kern,liga,tnum,lnum,locl', '--flavor=woff2', f'--output-file={A}/{piece}/{f}.woff2'], check=True, stderr=subprocess.DEVNULL)
        shutil.copy(f'{FONTS}/{f}-OFL.txt', f'{A}/{piece}/{f}-OFL.txt')
