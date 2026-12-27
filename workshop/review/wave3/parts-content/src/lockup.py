import sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from blib import *

reset()
world('#c8d2e0', .35)
box((30, 24, .6), plaster('slate', '#3a4048', .8, .2, .35, .55), 0, loc=(0, 0, -.62))
walnut = wood('walnut', '#3a2212', '#80552f', (.6, 8, 8), .38, .3)
floor = wood('floor', '#24150b', '#4a3019', (.5, 7, 7), .6, .1)
brass = metal('brass', lin('#c9a15a'), .28)
TW, TD = 11.4, 7.6
box((TW, TD, .3), floor, .02, loc=(0, 0, -.16))
for y in (-TD / 2 - .2, TD / 2 + .2):
    box((TW + .8, .4, .95), walnut, .09, loc=(0, y, .1))
for x in (-TW / 2 - .2, TW / 2 + .2):
    box((.4, TD, .95), walnut, .09, loc=(x, 0, .1))
    for y in (-TD / 2, TD / 2):
        cyl(.1, .06, brass, loc=(x, y - .2 if y < 0 else y + .2, .59))

ink = M('ink', '#14151a', .3, Coat_Weight=.35)
ink.bump(ink.noise(14, detail=4), .35, .02)
face_ink = ink.m
woods = [wood('pear', '#8a4f2a', '#c8875a', (5, 5, .8), .42, .25), wood('box', '#a2763c', '#d9b473', (5, 5, .8), .42, .25),
         wood('cher', '#5a2816', '#9a4f30', (5, 5, .8), .38, .35)]
lead = metal('lead', (.23, .24, .25), .42, .24, 3)
creme = paper('type_face', '#e9dfc4', .55, .3, .1)


def word(text, fnt, size, mat, parent, y, z, fit, height=.11):
    cu = bpy.data.curves.new('t', 'FONT')
    cu.body, cu.font, cu.size = text, bpy.data.fonts.load(f'{FONTS}{fnt}.ttf', check_existing=True), size
    cu.align_x, cu.align_y = 'CENTER', 'CENTER'
    cu.extrude, cu.bevel_depth, cu.bevel_resolution = height / 2, .009, 2
    o = link('t', cu, mat, parent=parent, loc=(0, y, z + height / 2 - .01))
    bpy.context.view_layer.update()
    if o.dimensions.x > fit:
        o.scale.x = o.scale.y = fit / o.dimensions.x
    return o


def block(x, y, w, d, body, lines, face, h=.78, rz=0):
    e = empty((x, y, 0), (0, 0, math.radians(rz)))
    box((w, d, h), body, .035, loc=(0, 0, h / 2), parent=e)
    box((w - .2, d - .2, .03), face[0], .008, loc=(0, 0, h + .004), parent=e)
    for text, fnt, size, dy in lines:
        word(text, fnt, size, face[1], e, dy, h + .02, w - .5)


dark_on_light = (creme, face_ink)
light_on_dark = (face_ink, creme)
brassy = (face_ink, metal('type_brass', lin('#d8b36a'), .2))
G = .12
block(-2.9, 2.45, 5.5, 2.25, woods[0], [('SAMPLE MILL', 'oswald', .95, 0)], dark_on_light, rz=.3)
block(2.85, 2.45, 5.55, 2.25, woods[2], [('Sample & Co.', 'bodoni', .86, 0)], light_on_dark, rz=-.25)
block(-3.9, .05, 3.5, 2.3, lead, [('Sample', 'garamondi', .8, .3), ('LIBRARY', 'besleyb', .5, -.48)], dark_on_light, rz=-.4)
block(0, .05, 4.0, 2.3, woods[1], [('SAMPLE', 'archivob', .74, .3), ('FARM CO-OP', 'archivo', .42, -.46)], brassy, h=.92)
block(3.9, .05, 3.5, 2.3, woods[0], [('Sample', 'fraunces', .8, .3), ('Studio', 'fraunces', .72, -.46)], light_on_dark, rz=.5)
block(-2.55, -2.42, 6.2, 2.3, woods[2], [('Sample Theatre', 'fraunces', .82, .18), ('SAMPLE PARTNERS', 'mono', .36, -.62)], dark_on_light, rz=-.2)
block(3.05, -2.42, 4.7, 2.3, lead, [('SAMPLE WORKS', 'oswald', .76, 0)], light_on_dark, rz=.35)
sun((-.8, .35, .42), 5.0, angle=2)
area((6, -4, 6), (0, 0, 0), 3, 8, 200, (.82, .9, 1))
camera((1.0, -10.6, 18.2), (0, -.25, .2), 58, fstop=.9)
render('type-lockup')
