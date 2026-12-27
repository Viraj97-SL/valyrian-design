"""Bakes the small textures the marquee pieces use. python assets.py <outdir> [peg twine plaster wheel wood weave]"""
import sys, os, math, random, tempfile
OUTDIR = os.path.abspath(sys.argv[1]); WHAT = sys.argv[2:]; sys.argv = [sys.argv[0]]
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib
from lib import *
import numpy as np
os.makedirs(OUTDIR, exist_ok=True); TMP = tempfile.mkdtemp()

def fresh(w, h, spp=64, alpha=True, view='AgX'):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; lib.sc = s; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = spp
    s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'
    s.render.resolution_x = w; s.render.resolution_y = h; s.render.film_transparent = alpha
    s.view_settings.view_transform = view
    if view == 'AgX': s.view_settings.look = 'AgX - Medium High Contrast'
    s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'
    return s
def ortho(width):                     # looking along +Y, picture `width` units wide
    cm = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', cm); lib.sc.collection.objects.link(o); lib.sc.camera = o
    cm.type = 'ORTHO'; cm.ortho_scale = width; o.location = (0, -5, 0); o.rotation_euler = (math.pi / 2, 0, 0); return o
def shot(name):
    lib.sc.render.filepath = os.path.join(TMP, name + '.png'); bpy.ops.render.render(write_still=True)
    return Image.open(lib.sc.render.filepath).convert('RGBA')
def save(im, name, q=86): im.save(os.path.join(OUTDIR, name), quality=q, method=6, alpha_quality=92)
def wrap_x(im, blend):                # cross-fade so the picture repeats sideways
    a = np.asarray(im, np.float32); w = a.shape[1] - blend; out = a[:, :w].copy()
    t = np.linspace(0, 1, blend)[None, :, None]; out[:, :blend] = a[:, w:] * (1 - t) + a[:, :blend] * t
    return Image.fromarray(out.clip(0, 255).astype(np.uint8), im.mode)
def studio(): 
    sun((-.45, .62, -.62), 3.4, '#ffe0b8', 3); area((2.5, -2.5, .5), (0, 0, 0), 2, 2, 30, '#cfdcff'); world('#98a4b4', .6)

def peg():
    fresh(128, 448); wood = M('w', '#b98d5a', .5); co = wood.coords((60, 60, 4))
    wood.l(wood.ramp(wood.noise(co, 1, 6, .6, 1.2), [(.35, '#a57848'), (.65, '#ddb884')]), wood.b.inputs['Base Color'])
    steel = M('s', '#c4c4c0', .26, 1)
    for s in (-1, 1):
        prof = [(.003, -.082), (.021, -.082), (.026, -.02), (.018, 0), (.026, .018), (.023, .07), (.012, .084), (.003, .05), (.008, 0), (.003, -.02)]
        V = [(s * a, y, z) for y in (-.02, .006) for a, z in prof]; n = len(prof)
        F = [tuple(range(n)), tuple(range(n, 2 * n))[::-1]] + [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
        obj('leg', V, F, wood, bevel=.0035, sharp=35)
    for d in (-.0045, .0045):
        tube('c', [(.0115 * math.cos(q), -.022, .0115 * math.sin(q) + d) for q in [2 * math.pi * i / 48 for i in range(49)]], .0024, steel, 10)
    for s in (-1, 1): tube('a', [(s * .0115, -.022, 0), (s * .02, -.022, -.03)], .0022, steel, 10)
    ortho(.052); lib.sc.camera.data.ortho_scale = .182; studio(); save(shot('peg'), 'peg.webp', 90)

def twine(name, tones, turns_in_tile=8):
    fresh(560, 64, 48); r = M('r', tones[1], .9); r.l(r.ramp(r.noise(r.coords(), 140, 4), [(.35, tones[0]), (.68, tones[1])]), r.b.inputs['Base Color'])
    L, R = 1.0, .048; P = (L * 512 / 560) / turns_in_tile
    for k in range(3):
        pts = [(x, R * .5 * math.cos(x / P * 2 * math.pi + k * 2.094), R * .5 * math.sin(x / P * 2 * math.pi + k * 2.094)) for x in [-.65 + 1.3 * i / 900 for i in range(901)]]
        tube('s', pts, R * .6, r, 12)
    ortho(L); sun((-.3, .7, -.65), 3.6, '#ffe4c0', 4); area((1, -2, -1), (0, 0, 0), 2, 1, 14, '#cfdcff'); world('#8c98a8', .7)
    im = shot(name); a = np.asarray(im); rows = np.where(a[:, :, 3].max(1) > 8)[0]; im = im.crop((0, rows[0], 560, rows[-1] + 1))
    save(wrap_x(im, 48).resize((512, 48), Image.LANCZOS), name + '.webp', 88)

def plaster():
    fresh(600, 600, 48, False, 'Standard'); m = M('p', '#bcbcbc', .95); co = m.coords()
    n1 = m.bump(m.noise(co, 5, 8, .68), .6, .05); m.bump(m.noise(co, 34, 5, .6), .55, .01, n1); m.set('Specular IOR Level', .1)
    obj('w', [(-2, 0, -2), (2, 0, -2), (2, 0, 2), (-2, 0, 2)], [(0, 1, 2, 3)], m, smooth=False)
    ortho(1.6); sun((-.7, .5, -.5), 2.6, '#ffffff', 2); world('#ffffff', .5)
    g = np.asarray(shot('plaster').convert('L'), np.float32)
    g = (g - g.mean()) * (20 / g.std()) + 128
    im = Image.fromarray(g.clip(0, 255).astype(np.uint8))
    im = wrap_x(im.convert('RGB'), 88); im = wrap_x(im.transpose(Image.ROTATE_90), 88).transpose(Image.ROTATE_270)
    save(im.convert('L'), 'plaster.webp', 80)

def wheel():                           # 12 views across one spoke spacing, so the light stays put while it turns
    frames = []
    for f in range(12):
        fresh(200, 200, 40); brass = M('b', '#c99a52', .24, 1)
        brass.l(brass.ramp(brass.noise(brass.coords(), 9, 8, .7), [(.35, '#97713a'), (.65, '#e0b268')]), brass.b.inputs['Base Color'])
        iron = M('i', '#222224', .4, 1)
        def disc(prof, mat, seg=96):
            n = len(prof); V = []
            for y, r in prof: V += [(r * math.cos(2 * math.pi * j / seg), y, r * math.sin(2 * math.pi * j / seg)) for j in range(seg)]
            obj('d', V, [(i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j) for i in range(n - 1) for j in range(seg)], mat, sharp=35)
        R = .5
        disc([(-.03, R - .11), (-.05, R - .02), (-.035, R), (.035, R), (.05, R - .02), (.02, R - .11), (-.03, R - .11)], brass)
        for k in range(5):
            a = -k * 2 * math.pi / 5 - f / 12 * 2 * math.pi / 5 + .3
            tube('sp', [(math.cos(a) * .08, -.02, math.sin(a) * .08), (math.cos(a) * (R - .08), -.02, math.sin(a) * (R - .08))], lambda t: .05 - .016 * math.sin(t * 3.14), brass, 20)
        disc([(-.13, .001), (-.13, .075), (-.1, .1), (-.085, .155), (0, .16), (.1, .16)], brass, 64)
        disc([(-.18, .001), (-.18, .05), (-.13, .065)], iron, 6)
        ortho(1.04); area((-2, -1.6, 1.4), (0, 0, 0), 1, 1.4, 55, '#ffe6c4'); area((2, -1.2, -.8), (0, 0, 0), .4, 2, 24, '#bcd0ff'); area((0, -3, 0), (0, 0, 0), 3, .4, 14, '#fff4e4'); world('#4a4440', .8)
        frames.append(shot('wheel%d' % f))
    sheet = Image.new('RGBA', (800, 600)); 
    for i, im in enumerate(frames): sheet.paste(im, ((i % 4) * 200, (i // 4) * 200))
    save(sheet, 'wheel.webp', 84)

def wood():                            # one plank face; every tag takes its own window of it
    fresh(1024, 512, 40, False); g = M('w', '#b98d57', .55)
    def v(scale, off):
        mv = g.n('VectorMath', operation='ADD'); g.l(g.coords(scale), mv.inputs[0]); mv.inputs[1].default_value = (off, off * .7, off * 1.3); return mv.outputs[0]
    base = g.ramp(g.noise(v((1.0, 3, 14), 3), 1, 3, .55, .4), [(.38, '#a5713f'), (.62, '#d9ae74')])
    base = g.mix(.8, base, g.ramp(g.noise(v((1.6, 6, 62), 7), 1, 4, .6, .2), [(.36, '#8f8074'), (.52, '#ffffff')]), 'MULTIPLY')
    fine = g.noise(g.coords((24, 40, 300)), 1, 4, .6)
    base = g.mix(.5, base, g.ramp(fine, [(.35, '#958c84'), (.65, '#ffffff')]), 'MULTIPLY')
    g.l(base, g.b.inputs['Base Color']); g.bump(fine, .5, .004)
    obj('w', [(-2, 0, -1), (2, 0, -1), (2, 0, 1), (-2, 0, 1)], [(0, 1, 2, 3)], g, smooth=False)
    ortho(2.4); sun((-.5, .6, -.62), 3.0, '#ffe2bc', 3); world('#b8c0cc', .7)
    im = wrap_x(shot('wood').convert('RGB'), 128); im = wrap_x(im.transpose(Image.ROTATE_90), 64).transpose(Image.ROTATE_270)
    save(im.resize((1024, 512), Image.LANCZOS), 'wood.webp', 80)

def weave():                           # a plain weave, threads that really cross
    fresh(256, 256, 48, False, 'Standard'); m = M('t', '#c8c8c8', .6); N = 32; L = 1.0; p = L / N
    for axis in (0, 1):
        for i in range(-2, N + 3):
            c = -L / 2 + (i + .5) * p
            pts = []
            for k in range(-8, N * 6 + 9):
                s = -L / 2 + k * p / 6
                lift = math.sin(((s + L / 2) / p - .5) * math.pi + (i + axis) * math.pi) * p * .24
                pts.append((s, -lift, c) if axis == 0 else (c, lift * -1 * -1, s))
            tube('t', pts, p * .43, m, 10)
    ortho(L); sun((-.55, .6, -.58), 2.6, '#ffffff', 8); world('#ffffff', .55)
    g = np.asarray(shot('weave').convert('L'), np.float32); g = (g - g.mean()) * (34 / g.std()) + 128
    save(Image.fromarray(g.clip(0, 255).astype(np.uint8)), 'weave.webp', 82)

if 'peg' in WHAT: peg()
if 'twine' in WHAT: twine('twine', ['#8d7450', '#c6ac7f'])
if 'plaster' in WHAT: plaster()
if 'wheel' in WHAT: wheel()
if 'wood' in WHAT: wood()
if 'weave' in WHAT: weave()
