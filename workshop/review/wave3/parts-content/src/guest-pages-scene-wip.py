import sys, json, math; sys.path.insert(0, '/tmp/claude-0/s/494262727481/scratchpad/lib')
from blib import *

sc = reset()
world('#dbe2ee', .5)
linen = M('linen', rough=.95)
w1 = linen.noise(1, linen.coords((55, 2.6, 1)), 3)
w2 = linen.noise(1, linen.coords((2.6, 55, 1)), 3)
mx = linen.n('Math', operation='ADD')
linen.l(w1, mx.inputs[0]); linen.l(w2, mx.inputs[1])
slub = linen.noise(.45, detail=8, rough=.7)
mix = linen.n('Math', operation='MULTIPLY_ADD')
linen.l(slub, mix.inputs[0]); mix.inputs[1].default_value = .8; linen.l(mx.outputs[0], mix.inputs[2])
linen.l(linen.ramp(linen.maprange(mix.outputs[0], 0, 1), [(.3, '#56707f'), (1.0, '#9fb3bf')]), linen.b.inputs['Base Color'])
linen.bump(mx.outputs[0], .8, .035)
box((60, 40, .4), linen.m, 0, loc=(0, 0, -.2))
cloth = plaster('cover', '#6e2a22', 9, .25, .7, .8)
brass = metal('brass', lin('#c9a15a'), .24)
PW, PH = 4.6, 6.0
for s_ in (-1, 1):
    box((PW + .28, PH + .36, .14), cloth, .06, loc=(s_ * (PW / 2 + .12), 0, .08))
box((.5, PH + .36, .1), cloth, .04, loc=(0, 0, .06))


def lift(u):
    """height of a page u of the way from the gutter to the fore edge"""
    return .16 + .78 * (1 - math.exp(-u * 7)) - .36 * u * u


edge = paper('edges', '#e6dcc2', .9, .5, .18)
sheet = paper('page', '#f5efe0', .85, .25, .05)
for s_ in (-1, 1):
    for k in range(11):
        t = k / 11
        surface(PW - .02 * (11 - k), PH - .02 * (11 - k), edge, lambda u, v: .14 + (lift(u if s_ > 0 else 1 - u) - .14) * (.2 + .8 * t),
                nx=90, ny=2, loc=(s_ * (PW / 2 + .012 * (11 - k)), 0, 0), thick=.02)
    surface(PW, PH, sheet, lambda u, v: lift(u if s_ > 0 else 1 - u) + .025, nx=140, ny=2, loc=(s_ * PW / 2, 0, 0))
ribbon = M('rib', '#b8862e', .45, Sheen_Weight=.6).m
tube([(.02, 3.0, .24), (.05, 0, .21), (.1, -2.6, .23), (.3, -3.2, .36), (.55, -3.75, .06), (.42, -4.5, .04)], .065, ribbon)
pe = empty((5.55, -1.0, .2), (math.pi / 2, 0, math.radians(12)))
body = M('pen', '#0d1020', .12, Coat_Weight=.8).m
lathe([(.001, -1.9), (.12, -1.84), (.18, -1.5), (.19, .3), (.175, .34)], body, parent=pe)
lathe([(.175, .34), (.2, .36), (.2, .46), (.175, .48)], brass, parent=pe)
lathe([(.195, .48), (.2, 1.7), (.16, 2.0), (.001, 2.06)], body, parent=pe)
box((.07, .05, 1.1), brass, .018, loc=(0, .21, 1.25), parent=pe)
sun((-.66, .42, .46), 3.6, angle=2.2)
for dx in (-9.5, -5.0, 1.8):
    g = box((.34, 18, .34), M('g', '#000000').m, 0, loc=(dx, 4.2, 7.5), rot=(0, 0, math.radians(-28)))
    g.visible_camera = False
area((6, -5, 6), (0, 0, 0), 5, 5, 100, (.86, .91, 1))
C, T = (0, -8.6, 27.5), (0, -.22, .4)
cam = camera(C, T, 50, fstop=.9, focus=(0, -.6, .8))
sc.render.resolution_x, sc.render.resolution_y = (750, 300) if DRAFT else (3000, 1200)
sc.cycles.samples = 24 if DRAFT else 72
bpy.context.view_layer.update()
q = cam.matrix_world.to_3x3()
json.dump({'eye': list(C), 'right': list(q @ Vector((1, 0, 0))), 'up': list(q @ Vector((0, 1, 0))), 'ahead': list(q @ Vector((0, 0, -1)))},
          open(OUT + 'gp_cam.json', 'w'))
render('gp_scene')
