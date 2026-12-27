import sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from blib import *

reset()
world('#eef1f6', .75)
box((34, 20, .4), wood('oak', '#a78659', '#cdb084', (.3, 5, 5), .42, .15), .05, loc=(0, 0, -.2))
box((34, .3, 20), plaster('wall', '#e0b7a6', .5, .12, .45), 0, loc=(0, 4.4, 8))
beech = wood('beech', '#5e2f14', '#9c5a2c', (4, 4, .8), .3, .5)
brass = metal('brass', lin('#c9a15a'), .24)
tx = -2.5
t = empty((tx, .3, 0), (0, 0, math.radians(8)))
for z, r in ((.17, 1.35), (4.23, 1.35)):
    cyl(r, .34, beech, .09, parent=t, loc=(0, 0, z))
    torus(r - .16, .025, brass, parent=t, loc=(0, 0, z + (.175 if z > 1 else -.0)))
for k in range(3):
    a = math.radians(90 + 120 * k + 0)
    pr = [(.09, .3), (.13, .42), (.075, .6), (.1, 1.4), (.14, 2.2), (.1, 3.0), (.075, 3.8), (.13, 3.98), (.09, 4.1)]
    lathe(pr, beech, seg=32, parent=t, loc=(1.08 * math.cos(a), 1.08 * math.sin(a), 0))


def bulb_r(z):
    """outer radius of the glass, z from 0.34 to 4.06, neck at 2.2"""
    u = abs(z - 2.2) / 1.86
    return .075 + .77 * math.sin(min(1, u / .66) * math.pi / 2) ** 1.6 if u < .66 else .845 * math.sqrt(max(.05, 1 - ((u - .66) / .36) ** 2))


zs = [.34 + i * 3.72 / 120 for i in range(121)]
g = M('glass', (1, 1, 1), .0, IOR=1.1, Transmission_Weight=1.0)
glass = lathe([(bulb_r(z), z) for z in zs], g.m, parent=t)
glass.visible_shadow = False
sand = M('sand', '#a23b20', .9)
sand.bump(sand.noise(40, detail=2), 1, .03)
sand.l(sand.ramp(sand.noise(55, detail=1), [(.35, '#8c2c16'), (.65, '#c8592f')]), sand.b.inputs['Base Color'])
sand = sand.m
# upper sand: a funnel surface; lower: a cone heap
top = [(bulb_r(z) - .025, z) for z in zs if 2.23 <= z <= 2.92]
lathe(top + [(bulb_r(2.92) - .025, 2.92), (.42, 2.84), (.001, 2.66)], sand, parent=t)
bot = [(bulb_r(z) - .025, z) for z in zs if .36 <= z <= .82]
lathe([(.001, .36)] + bot + [(.55, 1.02), (.2, 1.24), (.001, 1.34)], sand, parent=t)
tube([(0, 0, 2.3), (0, 0, 1.8), (0, 0, 1.3)], .016, sand, parent=t)

# the slip
W, H = 4.9, 2.55
s = Sheet(W, H, '#f6f0e0', 420)
ink = '#181a20'
s.text(.35, .58, 'Autumn menu deleted', 'besleyb', .34, ink)
s.text(.35, 1.02, 'You can bring it back for 20 seconds.', 'garamond', .25, '#3a3a42')
for k in range(30):
    s.line(.2 + k * .155, 1.36, .28 + k * .155, 1.36, '#8d857a', .012)
s.rect(.35, 1.62, 2.0, 2.2, fill=ink, r=.06)
s.text(1.175, 2.02, 'Undo', 'besleyb', .3, '#f6f0e0', 'ms')
s.text(2.35, 2.02, 'Give me more time', 'garamond', .26, '#1d2c5e')
s.line(2.35, 2.1, 4.28, 2.1, '#1d2c5e', .012)
a = s.img.split()[3]
ad = ImageDraw.Draw(a)
x = 0
while x < s.img.width:
    ad.polygon([(x, s.img.height), (x + 9, s.img.height - 14), (x + 18, s.img.height)], fill=0)
    x += 18
s.img.putalpha(a)
sl = empty((1.15, -.95, .06), (math.radians(58), 0, math.radians(-4)))
surface(W, H, image_mat('slip', s.img, .85, .2, True), lambda u, v: .14 * max(0, u - .7) ** 2 * 4 + .06 * (v - .5) ** 2,
        thick=.014, parent=sl, loc=(0, H / 2, 0))

sun((-.55, -.5, .62), 2.8, angle=1.6)
area((6, -4, 4), (0, 0, 2), 1.5, 6, 130, (.88, .93, 1))
area((tx - 3, 2.5, 3), (tx, 0, 2), 1.0, 4, 80)
camera((.8, -16.0, 6.6), (-.15, 0, 1.9), 74, fstop=.55, focus=(0, -.6, 1.7))
render('slip-undo')
