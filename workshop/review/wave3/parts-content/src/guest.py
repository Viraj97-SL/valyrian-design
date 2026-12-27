import sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from blib import *

reset()
world('#dbe2ee', .5)
linen = M('linen', rough=.95)
w1 = linen.noise(1, linen.coords((60, 3, 1)), 2)
w2 = linen.noise(1, linen.coords((3, 60, 1)), 2)
mx = linen.n('Math', operation='ADD')
linen.l(w1, mx.inputs[0]); linen.l(w2, mx.inputs[1])
linen.l(linen.ramp(linen.maprange(mx.outputs[0], 0, 1), [(.2, '#6b7f8e'), (.8, '#8fa3b0')]), linen.b.inputs['Base Color'])
linen.bump(mx.outputs[0], .5, .02)
box((34, 24, .4), linen.m, 0, loc=(0, 0, -.2))
cloth = plaster('cover', '#6e2a22', 9, .25, .7, .8)
brass = metal('brass', lin('#c9a15a'), .24)
PW, PH = 4.6, 6.0
for s_ in (-1, 1):
    box((PW + .28, PH + .36, .14), cloth, .06, loc=(s_ * (PW / 2 + .12), 0, .08))
box((.5, PH + .36, .1), cloth, .04, loc=(0, 0, .06))


def lift(u):
    """u: distance from the gutter, 0..1. The page dives into the gutter and rises over the block."""
    return .12 + .62 * (1 - math.exp(-u * 9)) - .2 * u * u


edge = paper('edges', '#e6dcc2', .9, .5, .18)
# page block
for s_ in (-1, 1):
    for k in range(9):
        t = k / 9
        o = surface(PW - .02 * (9 - k), PH - .02 * (9 - k), edge,
                    lambda u, v: .14 + (lift(u if s_ > 0 else 1 - u) - .14) * (.2 + .8 * t), nx=80, ny=2,
                    loc=(s_ * (PW / 2 + .012 * (9 - k)), 0, 0), thick=.02)
INK, SOFT = '#1c1b22', '#4a4550'


def page(name, side, quote, who, where, date, num):
    s = Sheet(PW, PH, '#f5efe0', 300)
    mx0 = .62 if side > 0 else .46
    s.text(mx0 - .05, 1.05, '“', 'garamond', .9, '#8a2f24')
    y = 1.55
    for line in quote:
        s.text(mx0, y, line, 'garamond', .35, INK)
        y += .47
    s.line(mx0, y + .05, mx0 + .7, y + .05, '#8a2f24', .016)
    s.text(mx0, y + .55, who, 'caveat', .52, '#1d2c5e')
    s.text(mx0, y + .93, where, 'garamond', .23, SOFT)
    s.text(mx0, y + 1.24, date, 'garamond', .23, SOFT)
    s.text(mx0, PH - .35, 'Sample quotation', 'garamondi', .2, SOFT)
    s.text(PW - .5, PH - .35, num, 'garamond', .22, SOFT, 'rs')
    g = s.img.load()
    W_, H_ = s.img.size
    for x in range(int(W_ * .16)):
        d = x / (W_ * .16)
        col = x if side > 0 else W_ - 1 - x
        k = .72 + .28 * d ** .5
        for yy in range(H_):
            r, gg, b, a = g[col, yy]
            g[col, yy] = (int(r * k), int(gg * k), int(b * k), a)
    surface(PW, PH, image_mat(name, s.img, .85, .2), lambda u, v: lift(u if side > 0 else 1 - u) + .025, nx=120, ny=2,
            loc=(side * PW / 2, 0, 0))


page('left', -1, ('They rebuilt our stair', 'in nine days and left', 'the house cleaner than', 'they found it.'),
     'A. Sample', 'Homeowner, sample street', 'Written 14 May 2026', '12')
page('right', 1, ('The estimate matched', 'the bill to the pound.', 'I had not seen that', 'happen before.'),
     'R. Example', 'Café owner, sample town', 'Written 2 September 2026', '13')
ribbon = M('rib', '#b8862e', .45, Sheen_Weight=.6).m
pts = [(.02, 3.0, .2), (.06, 0, .19), (.1, -2.6, .2), (.3, -3.15, .3), (.55, -3.7, .06), (.45, -4.4, .04)]
r = tube(pts, .07, ribbon)
r.scale.z = 1
# fountain pen
pe = empty((5.7, -1.0, .2), (math.pi / 2, 0, math.radians(13)))
body = M('pen', '#0d1020', .12, Coat_Weight=.8).m
lathe([(.001, -1.9), (.12, -1.84), (.18, -1.5), (.19, .3), (.175, .34)], body, parent=pe)
lathe([(.175, .34), (.2, .36), (.2, .46), (.175, .48)], brass, parent=pe)
lathe([(.195, .48), (.2, 1.7), (.16, 2.0), (.001, 2.06)], body, parent=pe)
box((.07, .05, 1.1), brass, .018, loc=(0, .21, 1.25), parent=pe)

sun((-.6, .45, .48), 3.2, angle=4)
for k in (0, 1):
    g = box((.3, 14, .3), M('gobo%d' % k, '#000000').m, 0, loc=(-8.5 + k * 3.8, 5.0, 7.5), rot=(0, 0, math.radians(-25)))
    g.location.x -= 1.6
    g.visible_camera = False
area((6, -5, 6), (0, 0, 0), 5, 5, 110, (.86, .91, 1))
camera((.25, -9.0, 15.2), (.3, -.35, .3), 58, fstop=1.0)
render('guest-pages')
