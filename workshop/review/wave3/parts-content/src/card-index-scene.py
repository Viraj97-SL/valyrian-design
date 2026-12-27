import sys, math, os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from blib import *

src = open(os.path.join(HERE, 'card-index-plates.py')).read()
# the same box from the same camera, now standing on its table in window light
head = src.split("sun((-.6, -.55, .6)")[0]
head = head.replace("desk = box((40, 30, .4), M('d', '#999999', .8).m, 0, loc=(0, 0, -.2))\ndesk.is_shadow_catcher = True",
    "box((60, 40, .4), wood('desk', '#b9a68a', '#d8c9ad', (.35, 5, 5), .55, .05), .05, loc=(0, 0, -.2))\n"
    "box((60, .3, 18), plaster('wall', '#b98169', .55, .22, .5), 0, loc=(0, 3.9, 6))")
exec(head)
world('#cfd8e6', .5)
sun((-.75, -.42, .46), 4.6, angle=1.0)
# the bars of a window between the sun and the table
for dx in (-4.4, -.2, 5.2):
    g = box((.35, .35, 16), M('gobo', '#000000').m, 0, loc=(dx - 7.3, -1.9, 9), rot=(0, math.radians(32), 0))
    g.visible_camera = False
area((5, -4, 4), (0, 0, 1), 4, 4, 80, (.85, .9, 1))
cam = camera((0, -13.5, 9.6), (0, 0, .7), 80 * 1600 / 3600, fstop=.45, focus=(0, -1.8, .8))
sc.render.resolution_x, sc.render.resolution_y = (900, 450) if DRAFT else (3600, 1800)
cam.data.shift_y = 300 / 3600  # more wall above, nothing below moves
sc.cycles.samples = 24 if DRAFT else 80
render('ci_scene')
cam.data.shift_y = 0
sc.render.resolution_y = 1200 if not DRAFT else 300
for o in sc.objects:
    if o.type == 'MESH' and o not in front:
        o.visible_camera = False
sc.render.film_transparent = True
sc.render.resolution_x = 1600 if not DRAFT else 400
cam.data.lens = 80
render('ci_front')
