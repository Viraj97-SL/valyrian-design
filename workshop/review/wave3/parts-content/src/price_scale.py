import sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from blib import *

reset()
world('#dfe6ee', .45)
stone = M('stone', rough=.32, Coat_Weight=.15)
stone.l(stone.ramp(stone.noise(2.2, stone.coords((.6, 2.6, 2.6)), 12, .7, 1.2),
                   [(.36, '#b7a78d'), (.5, '#d9cdb8'), (.66, '#cbbca2')]), stone.b.inputs['Base Color'])
stone.bump(stone.noise(26, detail=2), .25, .02)
box((34, 20, .8), stone.m, .08, loc=(0, 0, -.4))
box((34, .3, 18), plaster('wall', '#2f5a5c', .5, .22, .35), 0, loc=(0, 5.2, 7))

enamel = M('enamel', '#e9dfc8', .16, Coat_Weight=.8, Coat_Roughness=.05)
enamel.bump(enamel.noise(2.5, detail=2), .12, .05)
enamel = enamel.m
brass = metal('brass', lin('#c9a15a'), .24, .2, 4)
iron = metal('iron', (.045, .043, .042), .5, .2, 8)
dark = M('dk', '#16181a', .45).m


def frustum(bw, bd, tw, td, h, mat, bevel=.12, **kw):
    bm = bmesh.new()
    vs = [bm.verts.new((sx * w / 2, sy * d / 2, z)) for w, d, z in ((bw, bd, 0), (tw, td, h))
          for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for ids in ((0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
        bm.faces.new([vs[i] for i in ids])
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=5, affect='EDGES', profile=.5)
    return mesh('frustum', bm, mat, angle=45, **kw)


# the scale
sx = -1.65
frustum(3.5, 2.6, 2.5, 1.9, 1.55, enamel, .2, loc=(sx, .2, .16))
box((3.7, 2.8, .2), iron, .07, loc=(sx, .2, .1))
cyl(.22, .42, brass, loc=(sx, .2, 1.88))
cyl(.5, .12, brass, loc=(sx, .2, 2.08))
lathe([(.001, 2.12), (1.45, 2.14), (1.72, 2.24), (1.82, 2.34), (1.86, 2.34), (1.86, 2.29), (1.74, 2.18), (1.46, 2.06), (.001, 2.04)],
      brass, seg=128, loc=(sx, .2, 0))
# dial on the sloping front
tilt = math.atan2((2.6 - 1.9) / 2, 1.55)
dial = empty((sx, .2 - 1.14, .98), (math.pi / 2 - tilt, 0, 0))
torus(.6, .055, brass, parent=dial, loc=(0, 0, .02))
d = Sheet(1.18, 1.18, (0, 0, 0, 0), 600)
d.d.ellipse([4, 4, d.img.width - 4, d.img.height - 4], fill='#f6f1e3')
c = .59
for i in range(61):
    a = math.radians(-135 + i * 4.5)
    r0 = .43 if i % 10 == 0 else .48
    d.line(c + r0 * math.sin(a), c - r0 * math.cos(a), c + .53 * math.sin(a), c - .53 * math.cos(a), '#22262b', .012 if i % 10 == 0 else .006)
for k in range(7):
    a = math.radians(-135 + k * 45)
    d.text(c + .34 * math.sin(a), c - .34 * math.cos(a), str(k * 10), 'archivob', .09, '#22262b', 'mm')
d.text(c, .93, 'thousands', 'archivob', .075, '#22262b', 'mm')
surface(1.18, 1.18, image_mat('dial', d.img, .35, 0, True), parent=dial, loc=(0, 0, .04))
needle = empty((0, 0, .075), (0, 0, math.radians(-(-135 + 40 * 4.5))), dial)
surface(.035, .52, M('red', '#a8291c', .35).m, parent=needle, loc=(0, .2, 0))
cyl(.06, .05, brass, parent=dial, loc=(0, 0, .09))


def weight(x, y, z, r=.4, h=.62):
    e = empty((x, y, z), (0, 0, random.uniform(-.15, .15)))
    cyl(r, h, brass, .05, loc=(0, 0, h / 2), parent=e)
    lathe([(.14, h), (.1, h + .06), (.09, h + .1), (.17, h + .17), (.18, h + .24), (.12, h + .29), (.001, h + .3)], brass, parent=e)
    s = Sheet(.46, .24, (0, 0, 0, 0))
    s.text(.23, .19, '10k', 'besleyb', .19, '#2c1d0a', 'ms')

    def curve(u, v):
        a = (u - .5) * .46 / r
        return 0
    n = 24
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new()
    R = r + .004
    cols = [[bm.verts.new((R * math.sin((i / n - .5) * .46 / R), -R * math.cos((i / n - .5) * .46 / R), h * .48 + (j - .5) * .24))
             for j in (0, 1)] for i in range(n + 1)]
    for i in range(n):
        f = bm.faces.new((cols[i][0], cols[i + 1][0], cols[i + 1][1], cols[i][1]))
        for lp, uv in zip(f.loops, ((i / n, 0), ((i + 1) / n, 0), ((i + 1) / n, 1), (i / n, 1))):
            lp[uvl].uv = uv
    mesh('lbl', bm, image_mat('w10', s.img, .5, 0, True), parent=e)


for dx, dy in ((-.82, -.28), (.02, -.52), (.84, -.2), (-.02, .55)):
    weight(sx + dx, .2 + dy, 2.14)
weight(-3.25, -2.2, 0)
weight(-2.25, -2.55, 0)

# the printer and its receipt
px = 1.85
box((2.7, 1.5, .75), enamel, .2, seg=5, loc=(px, .25, .42))
box((2.8, 1.6, .12), iron, .04, loc=(px, .25, .06))
box((2.2, .2, .03), dark, .008, loc=(px, .06, .8))
for i in range(30):
    cyl(.028, .05, brass, loc=(px - 1.02 + i * .07, -.055, .815), rot=(0, math.pi / 2, 0))
W, H = 2.05, 3.6
s = Sheet(W, H, '#f7f4ec', 560)
ink = '#0c0e12'
_t = s.text
s.text = lambda *a, **k: _t(*a, bold=1, **k)
s.text(W / 2, .3, 'YOUR BILL', 'mono', .17, ink, 'ms', track=.02)
s.text(W / 2, .5, 'sample price rules', 'mono', .095, '#2b2e35', 'ms')


def rule(y):
    for i in range(33):
        s.line(.14 + i * .055, y, .17 + i * .055, y, ink, .008)


def row(y, a, b, f='mono', sz=.12):
    s.text(.14, y, a, f, sz, ink)
    s.text(W - .14, y, b, f, sz, ink, 'rs')


rule(.66)
row(.92, 'Plan, one month', '£12.00')
row(1.22, 'Messages', '40,000')
row(1.42, ' included', '10,000')
row(1.62, ' to pay for', '30,000')
rule(1.82)
row(2.08, '30 × £0.80', '£24.00')
s.text(.14, 2.28, 'per 1,000 over', 'mono', .095, '#2b2e35')
rule(2.48)
row(2.86, 'TOTAL', '£36.00', 'mono', .24)
rule(3.04)
s.text(W / 2, 3.3, 'Before tax', 'mono', .1, '#2b2e35', 'ms')
# torn top edge
a = s.img.split()[3]
ad = ImageDraw.Draw(a)
for i in range(0, s.img.width, 22):
    ad.polygon([(i, 0), (i + 11, 16), (i + 22, 0)], fill=0)
s.img.putalpha(a)
rm = image_mat('receipt', s.img, .6, .1, True)
# rises from the slot, leans back and curls over at the top
surface(W, H, rm, lambda u, v: -.9 * max(0, v - .78) ** 2 * 9 + .05 * (u - .5) ** 2 + .12 * math.sin(v * 2.6),
        nx=40, ny=90, loc=(px, .06, .78 + H / 2 - .03), rot=(math.pi / 2, 0, 0))

sun((-.7, -.55, .62), 3.4, angle=3)
area((6, -3, 5), (0, 0, 2), 1.2, 6, 160, (.85, .92, 1))
area((-7, 2, 6), (0, 0, 2), 3, 3, 90, (1, .86, .65))
camera((1.4, -16.5, 8.2), (-.15, 0, 2.05), 72, fstop=.6, focus=(.3, -.6, 2.2))
render('price-scale')
