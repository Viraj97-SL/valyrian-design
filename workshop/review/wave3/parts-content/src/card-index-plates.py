import sys, json, os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from blib import *
from bpy_extras.object_utils import world_to_camera_view

sc = reset()
world('#cfd8e6', .6)
cherry = wood('cherry', '#4a1d0c', '#8a4526', (.9, 9, 9), .3, .5)
cherry_end = wood('cherrye', '#4a1d0c', '#80401f', (9, 9, .9), .38, .35)
brass = metal('brass', lin('#c8a45c'), .26)
W, D, H, T = 5.4, 3.6, 1.35, .2
desk = box((40, 30, .4), M('d', '#999999', .8).m, 0, loc=(0, 0, -.2))
desk.is_shadow_catcher = True
box((W - .06, D - .06, T), cherry, .03, loc=(0, 0, T / 2 + .004))
front = [box((W, T, H), cherry, .05, loc=(0, -D / 2 + T / 2, H / 2))]
back = box((W, T, H + .1), cherry, .05, loc=(0, D / 2 - T / 2, (H + .1) / 2))
for sx in (-1, 1):
    box((T, D - .1, H - .02), cherry_end, .04, loc=(sx * (W / 2 - T / 2 - .002), 0, H / 2))
    for y in (-D / 2 + .16, D / 2 - .16):
        box((.05, .28, .28), brass, .012, loc=(sx * (W / 2 + .012), y, .22))
fy = -D / 2 - .025
for dx, dz, sx, sz in ((0, .27, 2.5, .07), (0, -.27, 2.5, .07), (-1.22, 0, .07, .6), (1.22, 0, .07, .6)):
    front.append(box((sx, .06, sz), brass, .016, loc=(dx, fy, .66 + dz)))
front.append(surface(2.38, .48, paper('lab', '#efe6d2'), loc=(0, fy + .008, .66), rot=(math.pi / 2, 0, 0)))
for x in (-1.6, 1.6):
    front.append(lathe([(.09, 0), (.08, .04), (.04, .06), (.001, .065)], brass, loc=(x, fy + .02, .66), rot=(math.pi / 2, 0, 0)))
sun((-.6, -.55, .6), 4.2, angle=2)
area((5, -4, 4), (0, 0, 1), 4, 4, 110, (.85, .9, 1))
cam = camera((0, -13.5, 9.6), (0, 0, .7), 80)
sc.render.resolution_x, sc.render.resolution_y = (700, 525) if DRAFT else (1600, 1200)
sc.cycles.samples = 24 if DRAFT else 96
sc.render.film_transparent = True
bpy.context.view_layer.update()


def uv(p):
    c = world_to_camera_view(sc, cam, Vector(p))
    return [c.x, 1 - c.y]


render('ci_box')
for o in sc.objects:
    if o.type == 'MESH' and o not in front:
        o.visible_camera = False
render('ci_front')
ix = W / 2 - T
geo = {'left': uv((-ix, -D / 2 + T, H))[0], 'right': uv((ix, -D / 2 + T, H))[0],
       'frontTop': uv((0, -D / 2, H))[1], 'backTop': uv((0, D / 2 - T, H + .1))[1],
       'label': uv((-1.19, fy, .9)) + uv((1.19, fy, .42))}
json.dump(geo, open(OUT + 'ci_geo.json', 'w'))
