import sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from blib import *

reset()
world('#dde4ee', .5)
box((34, .4, 24), plaster('wall', '#c59a52', .45, .2, .9), 0, loc=(0, 1.6, 0))
brass = metal('brass', lin('#b88d48'), .3, .22, 3)
copper = metal('copper', lin('#b96a48'), .34, .24, 3)
dark = M('dk', '#111315', .5).m
front = (math.pi / 2, 0, 0)
cx, cz = -1.5, .15
body = empty((cx, 0, cz))
cyl(2.3, 1.3, brass, .22, parent=body, rot=front, loc=(0, .6, 0))
torus(2.12, .17, brass, parent=body, rot=front, loc=(0, -.12, 0))
for k in range(8):
    a = math.radians(22.5 + 45 * k)
    cyl(.1, .14, metal('screw', lin('#8d7a58'), .35), parent=body, rot=front, loc=(2.12 * math.cos(a), -.29, 2.12 * math.sin(a)))
# pipes and unions
for sx in (-1, 1):
    cyl(.5, 6, copper, .02, parent=body, rot=(0, math.pi / 2, 0), loc=(sx * 5.0, .75, 0))
    cyl(.72, .55, brass, .1, seg=6, parent=body, rot=(0, math.pi / 2, 0), loc=(sx * 2.45, .75, 0))
    cyl(.6, .25, brass, .06, parent=body, rot=(0, math.pi / 2, 0), loc=(sx * 2.85, .75, 0))

R = 1.98
d = Sheet(2 * R, 2 * R, (0, 0, 0, 0), 300)
d.d.ellipse([2, 2, d.img.width - 2, d.img.height - 2], fill='#f3f0e6')
ink = '#14181d'
for i in range(100):
    a = math.radians(i * 3.6)
    r0 = 1.72 if i % 10 == 0 else 1.83
    d.line(R + r0 * math.sin(a), R - r0 * math.cos(a), R + 1.92 * math.sin(a), R - 1.92 * math.cos(a), ink, .022 if i % 10 == 0 else .009)
d.text(R, .78, 'LITRES', 'archivob', .26, ink, 'ms', track=.05)
d.text(R, 2.95, 'rainwater reused', 'archivo', .23, ink, 'ms')
d.text(R, 3.27, 'since January 2026', 'archivo', .2, '#3a3f46', 'ms')
surface(2 * R, 2 * R, image_mat('face', d.img, .45, 0, True), parent=body, rot=front, loc=(0, -.08, 0))

# five drums in a recess
box((3.4, .1, .84), dark, .03, parent=body, loc=(0, -.1, .16))
for i, dig in enumerate((4, 8, 2, 1, 5)):
    w, rad, n = .62, .74, 160
    hcol, col = ('#f4f1e8', '#14181d') if i < 4 else ('#a92a1c', '#fdf8ee')
    circ = 2 * math.pi * rad
    s = Sheet(w, circ, hcol, 300)
    for k in range(10):
        # digit k sits at angle k*36 degrees; v runs round the drum
        y = circ - (k / 10) * circ
        for yy in (y, y - circ, y + circ):
            s.text(w / 2, yy, str((dig + k) % 10), 'archivob', .53, col, 'mm')
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new()
    vs = [[bm.verts.new((x, -rad * math.cos(2 * math.pi * (j / n)), rad * math.sin(2 * math.pi * (j / n)))) for x in (-w / 2, w / 2)] for j in range(-12, 13)]
    for j in range(24):
        f = bm.faces.new((vs[j][0], vs[j][1], vs[j + 1][1], vs[j + 1][0]))
        for lp, (u, jj) in zip(f.loops, ((0, j), (1, j), (1, j + 1), (0, j + 1))):
            lp[uvl].uv = (u, ((jj - 12) / n) % 1 if jj != 12 else 0)
    mesh('drum', bm, image_mat(f'drum{i}', s.img, .4, 0), parent=body, loc=((i - 2) * .65, .25, .16))
for dz, hh in ((.58, .16), (-.26, .16)):
    box((3.55, .12, hh), brass, .035, parent=body, loc=(0, -.4, dz))
for sx in (-1.72, 1.72):
    box((.14, .12, 1.0), brass, .035, parent=body, loc=(sx, -.4, .16))
# glass
g = M('glass', (1, 1, 1), .02, IOR=1.45, Transmission_Weight=1.0)
gl = lathe([(2.02, 0), (1.7, .1), (1.1, .18), (.001, .22)], g.m, parent=body, rot=front, loc=(0, -.5, 0))
gl.visible_shadow = False

# the source card, tied beside the meter
W, H = 2.9, 3.0
c = Sheet(W, H, '#efe6d0', 400)
c.text(.25, .6, 'Where this', 'besleyb', .27, ink)
c.text(.25, .93, 'comes from', 'besleyb', .27, ink)
c.line(.25, 1.15, W - .25, 1.15, '#a23a2c', .014)
for k, (a, b) in enumerate((('SOURCE', 'Site meter log'), ('READ', '30 November 2026'))):
    c.text(.25, 1.55 + k * .65, a, 'mono', .13, '#4a3b2c', bold=1)
    c.text(.25, 1.86 + k * .65, b, 'garamond', .28, ink)
c.text(.25, 2.82, 'Sample figure', 'garamondi', .2, '#4a3b2c')
tag = empty((3.0, -.25, -.1), (0, math.radians(2), 0))
surface(W, H, image_mat('src', c.img, .85, .2), thick=.04, rot=front, parent=tag)
pin = (3.0, -.2, 1.75)
cyl(.16, .6, brass, parent=None, rot=front, loc=(3.0, 1.2, 1.78))
cyl(.1, .06, dark, rot=front, loc=(3.0, -.29, 1.15))
twine = M('tw', '#9a7b50', .9).m
tube([(2.96, -.3, 1.15), (2.9, -.1, 1.55), (3.0, .9, 1.93), (3.1, -.1, 1.55), (3.04, -.3, 1.15)], .024, twine)

area((-5, -7, 5), (cx, 0, 0), .5, 6, 60)
sun((-.62, -.62, .5), 3.6, angle=2)
area((7, -6, 2), (0, 0, 0), 1.0, 7, 110, (.86, .92, 1))
area((-3, -8, 6), (cx, 0, 0), 4, 2, 120, (1, .95, .88))
camera((1.9, -19.5, 2.6), (.05, 0, .05), 78, fstop=.55, focus=(cx, -.5, .2))
render('meter-count')
