import sys, json, os, math; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from blib import *
from bpy_extras.object_utils import world_to_camera_view

sc = reset()
world('#dbe2ee', .55)
desk = box((40, 30, .4), M('d', '#999999', .8).m, 0, loc=(0, 0, -.2)); desk.is_shadow_catcher = True
cloth = plaster('cover', '#6e2a22', 9, .25, .7, .8)
PW, PH = 4.6, 6.0
for s_ in (-1, 1):
    box((PW + .28, PH + .36, .14), cloth, .06, loc=(s_ * (PW / 2 + .12), 0, .08))
box((.5, PH + .36, .1), cloth, .04, loc=(0, 0, .06))


def lift(u):
    return .12 + .62 * (1 - math.exp(-u * 9)) - .2 * u * u


edge = paper('edges', '#e6dcc2', .9, .5, .18)
sheet = paper('page', '#f5efe0', .85, .25, .05)
for s_ in (-1, 1):
    for k in range(9):
        t = k / 9
        surface(PW - .02 * (9 - k), PH - .02 * (9 - k), edge, lambda u, v: .14 + (lift(u if s_ > 0 else 1 - u) - .14) * (.2 + .8 * t),
                nx=80, ny=2, loc=(s_ * (PW / 2 + .012 * (9 - k)), 0, 0), thick=.02)
    surface(PW, PH, sheet, lambda u, v: lift(u if s_ > 0 else 1 - u) + .025, nx=120, ny=2, loc=(s_ * PW / 2, 0, 0))
ribbon = M('rib', '#b8862e', .45, Sheen_Weight=.6).m
r = tube([(.02, 3.0, .2), (.06, 0, .19), (.1, -2.6, .2), (.3, -3.15, .3), (.5, -3.6, .06), (.42, -3.95, .04)], .06, ribbon)
sun((-.6, .45, .55), 3.0, angle=4)
area((6, -5, 6), (0, 0, 0), 5, 5, 130, (.86, .91, 1))
cam = camera((0, -1.2, 30), (0, -.12, .4), 100)
sc.render.resolution_x, sc.render.resolution_y = (750, 540) if DRAFT else (1500, 1080)
sc.cycles.samples = 24 if DRAFT else 96
sc.render.film_transparent = True
bpy.context.view_layer.update()


def uv(p):
    c = world_to_camera_view(sc, cam, Vector(p))
    return [c.x, 1 - c.y]


render('gp_book')
geo = {s: uv((a, PH / 2, lift(.5))) + uv((b, -PH / 2, lift(.5))) for s, a, b in (('left', -PW, 0), ('right', 0, PW))}
json.dump(geo, open(OUT + 'gp_geo.json', 'w'))
