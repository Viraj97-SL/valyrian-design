# Materials for the six input pieces: calm surfaces (opaque) and objects with their own contact shadow (alpha),
# made to be used as CSS 9-slice images, so the live parts stay fluid. Top-down ortho, 1 unit = 100 CSS px.
# /tmp/bpy/bin/python render.py <piecesDir> [name ...]     (no names: all)
import bpy, bmesh, math, random, sys, os
from mathutils import Vector
from PIL import Image

src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'mock/scenes.py')).read()
# the material and geometry helpers of the stage 1 stills, without its scenes
helpers = src[src.index('def reset('):src.index('def diary(')]
exec(helpers)
OUT, ONLY = sys.argv[1], sys.argv[2:]
random.seed(7)

def clean(im, scale):
    """The shadow catcher leaves a faint veil to the edge of the picture: take it off and feather the rim."""
    im = im.convert('RGBA'); w, h = im.size; a = im.getchannel('A'); px = a.load(); rim = 18 * scale
    for y in range(h):
        for x in range(w):
            v = max(0, px[x, y] - 14) * 255 // 241
            d = min(x, y, w - 1 - x, h - 1 - y)
            px[x, y] = v if d >= rim or v > 200 else v * d // rim
    im.putalpha(a); return im

def render(path, w, h, scale, alpha, samples, q):
    sc.cycles.samples = samples
    sc.render.film_transparent = alpha
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA' if alpha else 'RGB'
    tmp = f'/tmp/claude-render.png'; sc.render.filepath = tmp; bpy.ops.render.render(write_still=True)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im = Image.open(tmp)
    if alpha: im = clean(im, scale)
    im.save(path, 'WEBP', quality=q, method=6, alpha_quality=90)
    print('WROTE', path, os.path.getsize(path) // 1024, 'KB', flush=True)

def catcher():
    o = slab(-400, -400, W + 800, H + 800, -2, 0, mat('floor', '808080'), 1, 0); o.is_shadow_catcher = True

def light(kind='window'):
    if kind == 'window': sun(.55, -.75, 2.5, (1.0, .93, .82), .2, .62, (.8, .86, .96))
    if kind == 'lamp': sun(-.65, -.6, 2.8, (1.0, .87, .68), .09, .5, (.66, .74, .95))
    if kind == 'day': sun(.6, -.7, 2.1, (.98, .98, 1.0), .25, .7, (.82, .88, 1.0))

def surface(piece, name, m, lk, w=960, h=640, extra=None, q=74):
    reset(w, h, 1); light(lk); slab(-60, -60, w + 120, h + 120, -40, 0, m(), 1, 0)
    if extra: extra()
    render(f'{OUT}/{piece}/{name}.webp', w, h, 1, False, 40, q)

def sprite(piece, name, w, h, lk, build, scale=2, q=86):
    """build(x, y, w, h) places an object of w by h CSS px; 24px of room is left round it for the shadow."""
    reset(w + 48, h + 48, scale); light(lk); catcher(); build(24, 24, w, h)
    render(f'{OUT}/{piece}/{name}.webp', w, h, scale, True, 48, q)

# ---- materials
oak = lambda: mat('oak', '8a5f3b', 'a67a50', rough=.5, stretch=(.14, 7, 1), scale=1.3, bump=.12, dist=.008)
walnut = lambda: mat('walnut', '3b2415', '5a3820', rough=.38, stretch=(.2, 6, 1), scale=1.8, bump=.1, dist=.006, coat=.25)
linen = lambda: mat('linen', '24394b', '2b4459', rough=.95, scale=30, bump=.5, dist=.01, weave=3.2)
kraft = lambda: mat('kraft', 'b99159', 'cba56e', rough=.92, scale=22, bump=.45, dist=.012)
cream = lambda: mat('cream', 'f1ecdf', 'eae3d3', rough=.93, scale=40, bump=.22, dist=.005)
white = lambda: mat('white', 'f4f1e9', 'efebe1', rough=.93, scale=40, bump=.18, dist=.004)
gold = lambda: mat('brass', 'ad8844', 'd6b672', rough=.3, metal=1, scale=9, bump=.05)

def paper(x, y, w, h, m=None, z=0, t=3.2):
    slab(x, y, w, h, z, z + t, m or white(), 7, 1.3)

def planks_in(w, h, pw, m):
    def f():
        for i, y in enumerate(range(-20, h + 40, pw)):
            slab(-40, y, w + 80, pw - 1.2, -6 + 0, 1.0 + (i % 3) * .12, m(), 1, .9)
    return f

JOBS = {}
def job(fn): JOBS[fn.__name__] = fn; return fn

@job
def stay_diary():
    p = 'stay-diary'
    surface(p, 'desk', lambda: mat('gap', '3c2616', rough=.9), 'window', extra=planks_in(960, 640, 168, oak))
    def cover(x, y, w, h):
        slab(x, y, w, h, 0, 9, linen(), 14, 4)
    sprite(p, 'cover', 320, 320, 'window', cover)
    def leaves(x, y, w, h):
        for k in range(5): slab(x + (4 - k) * .9, y + (4 - k) * .9, w - 4, h - 4, k * 2.1, k * 2.1 + 1.9, cream(), 3, .5)
    sprite(p, 'pages', 320, 320, 'window', leaves)
    sprite(p, 'slip', 240, 240, 'window', lambda x, y, w, h: paper(x, y, w, h, cream()))

@job
def choice_sets():
    p = 'choice-sets'
    surface(p, 'table', lambda: mat('ash', 'bfae94', 'cdbda4', rough=.6, stretch=(.1, 9, 1), scale=1.2, bump=.1, dist=.006), 'window')
    sprite(p, 'card', 240, 240, 'window', lambda x, y, w, h: paper(x, y, w, h, t=4.5))

@job
def code_tiles():
    p = 'code-tiles'
    surface(p, 'counter', lambda: mat('honed', 'c4beb1', 'd9d5cb', rough=.55, scale=14, bump=.3, dist=.02, pits=30), 'day', q=82)
    def rail(x, y, w, h):
        slab(x, y, w, h, 0, 18, walnut(), 12, 6)
        for sx in (x + 13, x + w - 13): disc(sx, y + h / 2, 4.5, 18, 21, gold(), 2.4)
    sprite(p, 'rail', 320, 132, 'day', rail)
    def recess(x, y, w, h):
        slab(x, y, w, h, 0, 1, mat('hole', '1e120b', '2b1a10', rough=.75), 8, .4)
    sprite(p, 'recess', 64, 92, 'day', recess)
    def tile(x, y, w, h):
        slab(x + 1, y + 1, w - 2, h - 2, 0, 14, mat('porc', 'eeebe2', 'e9e6dc', rough=.14, scale=2, bump=.05, dist=.02, coat=.8), 9, 6)
    sprite(p, 'tile', 64, 92, 'day', tile, scale=3)
    sprite(p, 'note', 240, 160, 'day', lambda x, y, w, h: paper(x, y, w, h))

@job
def card_counter():
    p = 'card-counter'
    surface(p, 'counter', lambda: mat('gap', '241308', rough=.9), 'lamp', extra=planks_in(960, 640, 214, walnut))
    def card(x, y, w, h):
        k = w / 420
        face = mat('satin', '123f43', '14454a', rough=.34, scale=130, bump=.04, dist=.004, coat=.35)
        slab(x, y, w, h, 3, 8.4, mat('core', 'd8d2c4', rough=.6), 18 * k, 1.6)
        slab(x + .7, y + .7, w - 1.4, h - 1.4, 8.2, 9.4, face, 17.4 * k, .6)
        cx, cy, cw, ch = x + 36 * k, y + 74 * k, 58 * k, 45 * k
        chip = mat('chip', 'f4d993', 'fbe4a6', rough=.52, metal=1, scale=2, bump=.02)
        groove = mat('groove', '6b5122', rough=.45, metal=1)
        slab(cx, cy, cw, ch, 9.4, 10.6, chip, 8 * k, .7)
        L = lambda a, b: tube([(cx + a[0] * cw, cy + a[1] * ch, 10.7), (cx + b[0] * cw, cy + b[1] * ch, 10.7)], .42, groove, res=2)
        for v in (.33, .66): L((0, v), (.3, v)); L((.7, v), (1, v))
        L((.3, 0), (.3, 1)); L((.7, 0), (.7, 1)); L((.3, .24), (.7, .24)); L((.3, .76), (.7, .76)); L((.5, 0), (.5, .24)); L((.5, .76), (.5, 1))
    sprite(p, 'card', 420, 265, 'lamp', card, scale=2, q=90)
    sprite(p, 'slip', 240, 240, 'lamp', lambda x, y, w, h: paper(x, y, w, h, cream()))

@job
def upload_folder():
    p = 'upload-folder'
    surface(p, 'bench', lambda: mat('lino', '56665f', '5d6e66', rough=.62, scale=16, bump=.14, dist=.008), 'window')
    def back(x, y, w, h):
        worn = mat('kraftw', 'b58c55', 'd2b078', rough=.93, scale=14, bump=.7, dist=.02)
        slab(x + 14, y, w * .36, 44, 0, 5, worn, 12, 1.5)
        slab(x, y + 20, w, h - 20, 0, 6, worn, 14, 1.6)
        slab(x + 3, y + 23, w - 6, h - 26, 6, 7.2, kraft(), 12, .5)
    sprite(p, 'folder', 360, 320, 'window', back)
    def lip(x, y, w, h):
        worn = mat('kraftw', 'b58c55', 'd2b078', rough=.93, scale=14, bump=.7, dist=.02)
        slab(x, y, w, h, 0, 7, worn, 14, 2.2)
        slab(x + 3, y + 3, w - 6, h - 6, 7, 8, kraft(), 12, .5)
    sprite(p, 'lip', 360, 96, 'window', lip)
    sprite(p, 'slip', 240, 120, 'window', lambda x, y, w, h: paper(x, y, w, h))
    def clip(x, y, w, h):
        cx, cy = x, y
        P = [(16, 14), (16, 56), (12, 62), (6, 62), (2, 56), (2, 10), (6, 3), (14, 2), (20, 6), (22, 12), (22, 58), (18, 66), (12, 70), (6, 68)]
        tube([(cx + a, cy + b, 5) for a, b in P], 1.7, gold())
    sprite(p, 'clip', 24, 72, 'window', clip, scale=3)

@job
def drawer_select():
    p = 'drawer-select'
    sage = lambda: mat('sage', '6f8370', '778b77', rough=.42, scale=7, bump=.1, dist=.012, coat=.22)
    surface(p, 'cabinet', lambda: mat('case', '52634f', '586955', rough=.5, scale=6, bump=.1, dist=.01, coat=.15), 'window')
    sprite(p, 'front', 320, 112, 'window', lambda x, y, w, h: slab(x, y, w, h, 0, 16, sage(), 8, 6))
    def holder(x, y, w, h):
        slab(x, y, w, h, 0, 5, gold(), 9, 3)
        slab(x + 8, y + 8, w - 16, h - 16, 5, 5.8, cream(), 3, .3)
    sprite(p, 'holder', 240, 68, 'window', holder)
    def pull(x, y, w, h):
        cx = x + w / 2
        for s in (-1, 1): disc(cx + s * 56, y + 10, 8, 0, 7, gold(), 3)
        tube([(cx - 56, y + 10, 4), (cx - 50, y + 17, 20), (cx - 28, y + 28, 25), (cx, y + 31, 26), (cx + 28, y + 28, 25), (cx + 50, y + 17, 20), (cx + 56, y + 10, 4)], 5.5, gold(), res=6)
    sprite(p, 'pull', 144, 40, 'window', pull, scale=3)
    sprite(p, 'sheet', 240, 240, 'window', lambda x, y, w, h: paper(x, y, w, h, cream()))

for n, f in JOBS.items():
    if not ONLY or n.replace('_', '-') in ONLY: f()
