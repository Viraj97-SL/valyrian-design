import sys, json, os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from blib import *
from bpy_extras.object_utils import world_to_camera_view

src = open(os.path.join(HERE, 'price_scale.py')).read()
# scene without words: everything up to the printer's receipt
head = src.split('# the scale')[0]
exec(head)
body = src.split('# the scale')[1]
body = body.split('W, H = 2.05, 3.6')[0]
# blank dial face; numbers and needle are live
a, rest = body.split("d = Sheet(1.18, 1.18", 1)
rest = rest.split('def weight(', 1)[1]
body = a + '''
face = lathe([(.001, .03), (.59, .03), (.59, 0)], M('face', '#f6f1e3', .3, Coat_Weight=.5).m, parent=dial, loc=(0, 0, .012))
def weight(''' + rest.split('for dx, dy in', 1)[0] + "\n# the printer" + body.split('# the printer and its receipt')[1]
before = set(bpy.context.scene.collection.objects)
exec(body)
sc = bpy.context.scene
sc.render.resolution_x, sc.render.resolution_y = (600, 450) if DRAFT else (1600, 1200)
sc.cycles.samples = 24 if DRAFT else 80
sun((-.7, -.55, .62), 3.4, angle=3)
area((6, -3, 5), (0, 0, 2), 1.2, 6, 160, (.85, .92, 1))
area((-7, 2, 6), (0, 0, 2), 3, 3, 90, (1, .86, .65))
cam = camera((.55, -16.5, 8.2), (-.15, 0, 1.75), 66, fstop=.9, focus=(-1.6, -.6, 2.2))
bpy.context.view_layer.update()

PAN_Z = 2.14
pan = [o for o in sc.objects if o.type == 'MESH' and abs(o.location.x - sx) < .01 and o.name.startswith('lathe') and o.location.z == 0 and max(v.co.z for v in o.data.vertices) > 2.3]
assert len(pan) == 1, pan
pan = pan[0]
pan.location.z = .055


def uv(p):
    c = world_to_camera_view(sc, cam, Vector(p))
    return [round(c.x, 5), round(1 - c.y, 5)]


# dial: corners of the square the live face sits on (tl, tr, br, bl)
mw = dial.matrix_world
geo = {'dial': [uv(mw @ Vector((x, y, .045))) for x, y in ((-.59, .59), (.59, .59), (.59, -.59), (-.59, -.59))],
       'slot': [uv((px - 1.05, .06, .82)), uv((px + 1.05, .06, .82))],
       'label': uv((sx, -1.3, .12))}
slots = [(-.95, .5), (0, .72), (.95, .5), (-1.12, -.22), (-.38, .02), (.4, .02), (1.12, -.22), (-.42, -.72), (.42, -.72)]
geo['slots'] = [uv((sx + x, .2 + y, PAN_Z)) for x, y in slots]
geo['panDrop'] = round(uv((sx, .2, 1.94))[1] - uv((sx, .2, 2.14))[1], 5)
geo['pan'] = [uv((sx - 1.86, .2, 2.34)), uv((sx + 1.86, .2, 2.34))]

pan.hide_render = True
if '--wide' in sys.argv:  # the background: twice as wide at the same scale
    sc.render.resolution_x = 3200
    cam.data.lens = 33
    cam.data.dof.aperture_fstop = .45
    render('ps_wide')
    raise SystemExit
render('ps_bg')
# the pan alone
pan.hide_render = False
others = [o for o in sc.objects if o.type in ('MESH', 'CURVE') and o is not pan]
for o in others:
    o.visible_camera = False
sc.render.film_transparent = True
render('ps_pan')
pan.visible_camera = False
# one of each weight, on the pan's middle
for o in list(sc.objects):
    if o.type in ('MESH', 'CURVE'):
        o.visible_shadow = False
for name, r, h in (('big', .4, .62), ('small', .28, .42)):
    made = set(sc.objects)
    e = empty((sx, .2, PAN_Z))
    cyl(r, h, brass, .05, loc=(0, 0, h / 2), parent=e)
    k = r / .4
    lathe([(.14 * k, h), (.1 * k, h + .06 * k), (.09 * k, h + .1 * k), (.17 * k, h + .17 * k), (.18 * k, h + .24 * k), (.12 * k, h + .29 * k), (.001, h + .3 * k)], brass, parent=e)
    for o in set(sc.objects) - made:
        o.visible_shadow = True
    bpy.context.view_layer.update()
    base, top = uv((sx, .2, PAN_Z)), uv((sx, .2, PAN_Z + h + .3 * k))
    geo[name] = {'base': base, 'top': top, 'w': round(uv((sx + r, .2, PAN_Z + h / 2))[0] - uv((sx - r, .2, PAN_Z + h / 2))[0], 5),
                 'face': uv((sx, .2 - r, PAN_Z + h * .46))}
    render('ps_' + name)
    for o in set(sc.objects) - made:
        o.hide_render = True
json.dump(geo, open(OUT + 'ps_geo.json', 'w'))
