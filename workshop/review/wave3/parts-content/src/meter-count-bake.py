"""Bakes meter-count's sprites. SCENE_DIR=<work folder> python meter-count-bake.py"""
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from blib import *
import numpy as np
from bpy_extras.object_utils import world_to_camera_view
ASSET = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../../../../plugins/valyrian-design/skills/design-pieces/assets/meter-count'))
os.makedirs(ASSET, exist_ok=True)


def save(name, q=84, crop=None, shadow=1.0):
    im = Image.open(f'{OUT}{name}.png')
    if shadow < 1:  # the shadow catcher is all the partly clear pixels: lift it
        a = im.getchannel('A').point(lambda v: v if v > 250 else int(v * shadow))
        im.putalpha(a)
    if crop:
        im = im.crop(crop)
    im.save(f'{ASSET}/{name}.webp', quality=q, method=6, alpha_quality=80)
    print(name, im.size, os.path.getsize(f'{ASSET}/{name}.webp') // 1024, 'KB')


def base(w, h, samples=64):
    sc = reset()
    sc.render.film_transparent = True
    sc.cycles.samples = 16 if DRAFT else samples
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.render.image_settings.color_mode = 'RGBA'
    world('#e9dcc6', .55)
    return sc


def lights(cx=0):
    sun((-.6, -.66, .48), 3.6, angle=9)
    area((7, -6, 2), (cx, 0, 0), 1.0, 7, 110, (.86, .92, 1))
    area((-3, -8, 6), (cx, 0, 0), 4, 2, 120, (1, .95, .88))


def brassm():
    return metal('brass', lin('#b88d48'), .3, .22, 3)


# ---- the meter and its pipes ----
sc = base(1800, 900)
brass = brassm()
copper = metal('copper', lin('#b96a48'), .34, .24, 3)
front = (math.pi / 2, 0, 0)
catcher = box((60, .2, 40), M('w', '#c9a060', .9).m, 0, loc=(0, 1.55, 0))
catcher.is_shadow_catcher = True
body = empty((0, 0, 0))
cyl(2.3, 1.3, brass, .22, parent=body, rot=front, loc=(0, .6, 0))
torus(2.12, .17, brass, parent=body, rot=front, loc=(0, -.12, 0))
for k in range(8):
    a = math.radians(22.5 + 45 * k)
    cyl(.1, .14, metal('screw', lin('#8d7a58'), .35), parent=body, rot=front, loc=(2.12 * math.cos(a), -.29, 2.12 * math.sin(a)))
for sx in (-1, 1):
    cyl(.5, 9, copper, .02, parent=body, rot=(0, math.pi / 2, 0), loc=(sx * 6.5, .75, 0))
    cyl(.72, .55, brass, .1, seg=6, parent=body, rot=(0, math.pi / 2, 0), loc=(sx * 2.45, .75, 0))
    cyl(.6, .25, brass, .06, parent=body, rot=(0, math.pi / 2, 0), loc=(sx * 2.85, .75, 0))
# enamel dial, blank: the words and the drums are live HTML
R = 1.98
d = Sheet(2 * R, 2 * R, (0, 0, 0, 0), 300)
d.d.ellipse([2, 2, d.img.width - 2, d.img.height - 2], fill='#f3f0e6')
for i in range(100):
    a = math.radians(i * 3.6)
    r0 = 1.72 if i % 10 == 0 else 1.83
    d.line(R + r0 * math.sin(a), R - r0 * math.cos(a), R + 1.92 * math.sin(a), R - 1.92 * math.cos(a), '#14181d', .022 if i % 10 == 0 else .009)
surface(2 * R, 2 * R, image_mat('face', d.img, .45, 0, True), parent=body, rot=front, loc=(0, -.08, 0))
lights()
W_UNITS = 12.0
cam = camera((0, -40, 0), (0, 0, 0), 36 * 40 / W_UNITS)
render('meter')
p = lambda x, z: world_to_camera_view(sc, cam, Vector((x, -.08, z)))
c, e = p(0, 0), p(R, 0)
geo = dict(w=1800, h=900, cx=c.x * 1800, cy=(1 - c.y) * 900, r=(e.x - c.x) * 1800)
print('GEO', json.dumps(geo))
save('meter', 82, shadow=.7)

# ---- the window frame, stretched by border-image to any number of drums ----
sc = base(600, 300)
brass = brassm()
for dz in (-.82, .82):
    box((4, .22, .28), brass, .1, loc=(0, 0, dz))
for dx in (-1.86, 1.86):
    box((.28, .2, 1.72), brass, .09, loc=(dx, .01, 0))
    for dz in (-.82, .82):
        cyl(.08, .06, brass, rot=(math.pi / 2, 0, 0), loc=(dx, -.13, dz))
lights()
camera((0, -30, 0), (0, 0, 0), 36 * 30 / 4.0)
render('frame')
save('frame', 85, (0, 4, 600, 296))

# ---- one white drum, to be multiplied over the digits ----
sc = base(120, 200, 48)
sc.view_settings.view_transform = 'Standard'
cyl(1.0, 3, M('white', (.8, .8, .78), .42).m, .02, rot=(0, math.pi / 2, 0))
world('#ffffff', .25)
area((-2, -5, 3.2), (0, 0, .3), 6, 2.5, 190)
camera((0, -30, 0), (0, 0, 0), 36 * 30 / (1.3 * 120 / 200) * 200 / 120 / (200 / 120))
bpy.context.scene.camera.data.sensor_fit = 'VERTICAL'
bpy.context.scene.camera.data.sensor_height = 36
bpy.context.scene.camera.data.lens = 36 * 30 / 1.62
render('drum')
im = np.array(Image.open(OUT + 'drum.png').convert('L'), float)
mid = im[:, 40:80].mean(1)
col = np.clip(mid / mid.max() * 255, 0, 255).astype(np.uint8)
Image.fromarray(np.repeat(col[:, None], 4, 1)).save(f'{ASSET}/drum.webp', quality=90)

# ---- the glint off the glass, to be screened over the dial ----
sc = base(500, 500, 48)
sc.render.film_transparent = False
sc.view_settings.view_transform = 'Standard'
world('#000000')
gm = M('g', (0, 0, 0), .06, IOR=1.6)
lathe([(2.02, 0), (1.8, .18), (1.2, .4), (.001, .52)], gm.m, rot=(math.pi / 2, 0, 0))
area((-4, -5, 4), (0, 0, 0), 3, 1.2, 160)
area((5, -4, -3), (0, 0, 0), .5, 4, 60, (1, .9, .75))
camera((0, -30, 0), (0, 0, 0), 36 * 30 / 4.04)
render('glint')
save('glint', 70)

# ---- the nail the source card hangs from ----
sc = base(160, 260, 48)
brass = brassm()
catcher = box((10, .2, 10), M('w2', '#c9a060').m, 0, loc=(0, .5, 0))
catcher.is_shadow_catcher = True
cyl(.16, .6, brass, rot=(math.pi / 2, 0, 0), loc=(0, .2, .55))
tube([(-.04, -.05, -.62), (-.12, .1, -.2), (0, .05, .7), (.12, .1, -.2), (.04, -.05, -.62)], .024, M('tw', '#8a6a40', .9).m)
lights()
camera((0, -30, 0), (0, 0, 0), 36 * 30 / 1.7 * 1.0)
bpy.context.scene.camera.data.sensor_fit = 'VERTICAL'
bpy.context.scene.camera.data.sensor_height = 36
render('nail')
save('nail', 85, shadow=.6)

# ---- seamless plaster grain, grey around the middle, for soft-light over any stage colour ----
rng = np.random.default_rng(3)
n = 384
f = np.fft.fft2(rng.standard_normal((n, n)))
ky, kx = np.meshgrid(np.fft.fftfreq(n), np.fft.fftfreq(n), indexing='ij')
k = np.hypot(kx, ky); k[0, 0] = 1
h = np.real(np.fft.ifft2(f / k ** 1.7 * np.exp(-(k / .22) ** 2)))
h /= h.std()
shade = (np.roll(h, 2, 0) - h) + (np.roll(h, 2, 1) - h)
g = 128 + shade / shade.std() * 17 + h * 5
Image.fromarray(np.clip(g, 0, 255).astype(np.uint8)).save(f'{ASSET}/grain.webp', quality=72, method=6)
