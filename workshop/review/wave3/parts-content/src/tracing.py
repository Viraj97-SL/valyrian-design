import sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from blib import *

reset()
world('#e6e9f0', .5)
box((30, 22, .4), plaster('mat', '#2e4a44', 2.0, .12, .15, .7), .05, loc=(0, 0, -.2))
brass = metal('brass', lin('#c9a15a'), .22)
W, H = 8.6, 6.0
graph, blue, red = '#101114', '#062a66', '#8e1c0c'


def rows(s, fn):
    for i, row in enumerate(ROWS):
        fn(s, 1.62 + i * .72, row)


ROWS = [('Visits each year', '2', '6'), ('Reply time', 'Same day', 'Same day'), ('Parts included', 'No', 'Yes'),
        ('Call-out charge', '£45', 'None'), ('Cancel any time', 'Yes', 'Yes'), ('Price a month', '£14', '£32')]

# base sheet: the labels, and what is the same in both, written once in pencil
s = Sheet(W, H, '#f3eee2', 240)
s.text(.45, .62, 'Care plans', 'besleyb', .4, graph)
s.text(W - .45, .62, 'sample', 'garamondi', .3, graph, 'rs')
for i in range(7):
    s.line(.45, 1.16 + i * .72, W - .45, 1.16 + i * .72, '#9a968c', .008)


def base(s, y, r):
    s.text(.45, y, r[0], 'besley', .28, graph, bold=2)
    if r[1] == r[2]:
        s.text(5.95, y, f'{r[1]}, both', 'caveat', .34, '#1d2026', 'ms', bold=1)


rows(s, base)
surface(W - .25, H - .25, image_mat('base', s.img, .9, .1), thick=.012, loc=(0, 0, .022))


def tracing(name, col, x, title, ink, loc, rz, fn=None, tint=(225, 240, 255)):
    t = Sheet(W, H, (*tint, 17), 240)
    t.text(x, 1.04, title, 'besleyb', .3, ink, 'ms', bold=1)

    def over(t, y, r):
        if r[1] != r[2]:
            t.text(x, y, r[col], 'besleyb', .36, ink, 'ms', bold=1)

    rows(t, over)
    m = image_mat(name, t.img, .5, .7, True)
    o = surface(W, H, m, fn, nx=200, ny=150, loc=loc, rot=(0, 0, rz))
    o.visible_shadow = fn is not None
    if fn:
        # peel the bottom right corner round a cylinder
        n = Vector((.62, -.78, 0)).normalized()
        start = Vector((W / 2, -H / 2, 0)).dot(n) - 1.05
        r = .26
        for v in o.data.vertices:
            d = v.co.dot(n) - start
            if d <= 0:
                continue
            a = d / r
            nd, z = (r * math.sin(a), r * (1 - math.cos(a))) if a < math.pi else (-(d - math.pi * r), 2 * r)
            v.co += n * (nd - d)
            v.co.z = z


tracing('a', 1, 5.45, 'Basic', blue, (-.65, 0, .03), math.radians(.25), tint=(215, 232, 255))
curl = lambda u, v: max(0, u + (1 - v) - 1.55) ** 2 * 7
tracing('b', 2, 6.0, 'Full', red, (1.15, -.02, .04), math.radians(-.7), lambda u, v: .008 * math.sin(9 * u + 4 * v) * u + 9 * max(0, u - .76) ** 2, (255, 232, 218))
for x, y in ((-3.95, 2.72), (3.95, 2.72), (-3.95, -2.72)):
    lathe([(.001, .09), (.17, .09), (.2, .12), (.19, .15), (.09, .2), (.001, .21)], brass, loc=(x, y, .02))
# pencil
pe = empty((5.0, -1.6, .13), (0, math.pi / 2, math.radians(98)))
cyl(.12, 3.6, M('pn', '#b9361f', .22, Coat_Weight=.6).m, seg=6, bevel=.012, parent=pe)
lathe([(.119, 0), (.035, .38), (.001, .5)], wood('pw', '#a9774a', '#d2a574'), seg=24, loc=(0, 0, 1.8), parent=pe)
sun((-.7, .25, .5), 4.2, angle=2.5)
area((5, -5, 6), (0, 0, 0), 5, 5, 120, (.85, .9, 1))
camera((.3, -9.4, 14.2), (.2, -.2, 0), 63, fstop=1.2)
render('tracing-compare')
