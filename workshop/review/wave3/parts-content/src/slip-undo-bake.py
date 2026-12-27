"""Bakes slip-undo's sand timer, 13 stages of sand. SCENE_DIR=<work folder> python slip-undo-bake.py"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from blib import *
ASSET = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../../../../plugins/valyrian-design/skills/design-pieces/assets/slip-undo'))
os.makedirs(ASSET, exist_ok=True)
N, W, H = 13, 360, 480
ONLY = [int(a) for a in sys.argv[1:] if a.isdigit()]
TABLE = '--table' in sys.argv


def bulb_r(z):
    u = abs(z - 2.2) / 1.86
    return .075 + .77 * math.sin(min(1, u / .66) * math.pi / 2) ** 1.6 if u < .66 else .845 * math.sqrt(max(.05, 1 - ((u - .66) / .36) ** 2))


def inner(z):
    return bulb_r(z) - .025


def volume(z0, z1, n=80):
    return sum(math.pi * inner(z0 + (z1 - z0) * (i + .5) / n) ** 2 for i in range(n)) * (z1 - z0) / n


TOP, NECK, FLOOR = 2.95, 2.23, .36
TOTAL = volume(NECK, TOP)


def solve(z0, v):
    lo, hi = z0, z0 + 2
    for _ in range(50):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if volume(z0, m) < v else (lo, m)
    return lo


def scene(p):
    sc = reset()
    sc.render.film_transparent = True
    sc.cycles.film_transparent_glass = True
    sc.cycles.samples = 16 if DRAFT else 80
    sc.render.resolution_x, sc.render.resolution_y = W, H
    sc.render.image_settings.color_mode = 'RGBA'
    world('#eef1f6', .8)
    floor = box((30, 30, .2), M('f', '#c9a27c', .8).m, 0, loc=(0, 0, -.1))
    floor.is_shadow_catcher = True
    beech = wood('beech', '#5e2f14', '#9c5a2c', (4, 4, .8), .3, .5)
    brass = metal('brass', lin('#c9a15a'), .24)
    for z, r in ((.17, 1.35), (4.23, 1.35)):
        cyl(r, .34, beech, .09, loc=(0, 0, z))
    torus(1.19, .03, brass, loc=(0, 0, 4.405))
    for k in range(3):
        a = math.radians(98 + 120 * k)
        pr = [(.11, .3), (.16, .42), (.095, .6), (.125, 1.4), (.17, 2.2), (.125, 3.0), (.095, 3.8), (.16, 3.98), (.11, 4.1)]
        lathe(pr, beech, seg=32, loc=(1.08 * math.cos(a), 1.08 * math.sin(a), 0))
    zs = [.34 + i * 3.72 / 120 for i in range(121)]
    g = M('glass', (1, 1, 1), .0, IOR=1.1, Transmission_Weight=1.0)
    glass = lathe([(bulb_r(z), z) for z in zs], g.m)
    glass.visible_shadow = False
    sand = M('sand', '#a23b20', .9)
    sand.bump(sand.noise(40, detail=2), 1, .03)
    sand.l(sand.ramp(sand.noise(55, detail=1), [(.35, '#8c2c16'), (.65, '#c8592f')]), sand.b.inputs['Base Color'])
    sand = sand.m
    left = 1 - p
    if left > .001:
        # upper sand, with the funnel that forms once it is running
        level = solve(NECK, TOTAL * left)
        dip = min(.3, (level - NECK) * .7) * min(1, p * 8)
        level += dip * .3
        side = [(inner(NECK + (level - NECK) * i / 40), NECK + (level - NECK) * i / 40) for i in range(41)]
        r = side[-1][0]
        lathe([(.001, NECK - .02)] + side + [(r * .6, level - dip * .35), (.001, level - dip)], sand)
    if p > .001:
        # lower sand: a heap, flat at the foot with a cone on it
        cone = min(.55, .9 * p ** .45)
        lo, hi = 0.0, 1.6
        for _ in range(50):
            m = (lo + hi) / 2
            v = volume(FLOOR, FLOOR + m) + math.pi * inner(FLOOR + m) ** 2 * cone / 3
            lo, hi = (m, hi) if v < TOTAL * p else (lo, m)
        base = FLOOR + lo
        side = [(inner(FLOOR + (base - FLOOR) * i / 30), FLOOR + (base - FLOOR) * i / 30) for i in range(31)]
        r = side[-1][0]
        lathe([(.001, FLOOR)] + side + [(r * .66, base + cone * .42), (r * .2, base + cone * .86), (.001, base + cone)], sand)
    if 0 < p < 1:
        tube([(0, 0, 2.3), (0, 0, 1.6), (0, 0, FLOOR + .2)], .017, sand)
    sun((-.55, -.5, .72), 3.0, angle=12)
    area((5, -4, 3), (0, 0, 2), 1.2, 6, 120, (.88, .93, 1))
    area((-4, 3, 3), (0, 0, 2), 1.0, 4, 80)
    camera((0, -22, 6.2), (0, 0, 2.2), 36 * 22.4 / 5.0)
    bpy.context.scene.camera.data.sensor_fit = 'VERTICAL'
    bpy.context.scene.camera.data.sensor_height = 36


frames = []
for i in range(N):
    if TABLE or (ONLY and i not in ONLY):
        continue
    scene(i / (N - 1))
    render(f'sand{i:02d}')
if not ONLY and not TABLE:
    big = Image.new('RGBA', (W * N, H))
    for i in range(N):
        im = Image.open(f'{OUT}sand{i:02d}.png').convert('RGBA')
        im.putalpha(im.getchannel('A').point(lambda v: v if v > 250 else int(v * .75)))
        big.paste(im, (i * W, 0))
    big.save(f'{ASSET}/timer.webp', quality=80, method=6, alpha_quality=75)
    big.resize((108 * N, 144), Image.LANCZOS).save(f'{ASSET}/timer-small.webp', quality=88, method=6)
    for n in ('timer', 'timer-small'):
        print(n, os.path.getsize(f'{ASSET}/{n}.webp') // 1024, 'KB')

# the oak table, seen by the same camera at the same scale, only wider
if not ONLY:
    scene(0)
    for o in list(bpy.context.scene.collection.objects):
        if o.type in ('MESH', 'CURVE'):
            o.hide_render = not o.is_shadow_catcher
            if o.is_shadow_catcher:
                bpy.data.objects.remove(o)
    box((60, 23, .4), wood('oak', '#a78659', '#cdb084', (.3, 5, 5), .5, .12), .06, loc=(0, -9, -.2))
    sc = bpy.context.scene
    sc.render.resolution_x = 1800
    # the frames' camera keeps its vertical sensor, so one scene unit stays the same number of pixels
    render('table')
    im = Image.open(OUT + 'table.png').convert('RGBA')
    top = im.getbbox()[1]
    im = im.crop((0, top, 1800, H))
    im.save(f'{ASSET}/table.webp', quality=74, method=6)
    print('table', im.size, 'top', top, os.path.getsize(f'{ASSET}/table.webp') // 1024, 'KB')
