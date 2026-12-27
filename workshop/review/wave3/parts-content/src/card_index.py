import sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from blib import *

reset()
world('#cfd8e6', .55)
# desk: pale limed oak table in morning light
box((30, 20, .4), wood('desk', '#b9a68a', '#d8c9ad', (.35, 5, 5), .55, .05), .05, loc=(0, 0, -.2))
box((30, .3, 16), plaster('wall', '#b98169', .55, .22, .5), 0, loc=(0, 6.2, 6))
cherry = wood('cherry', '#4a1d0c', '#8a4526', (.9, 9, 9), .3, .5)
cherry_end = wood('cherrye', '#4a1d0c', '#80401f', (9, 9, .9), .38, .35)
brass = metal('brass', lin('#c8a45c'), .26)
W, D, H, T = 4.6, 3.4, 1.55, .2
box((W - .06, D - .06, T), cherry, .03, loc=(0, 0, T / 2 + .004))
box((W, T, H), cherry, .05, loc=(0, -D / 2 + T / 2, H / 2))
box((W, T, H + .15), cherry, .05, loc=(0, D / 2 - T / 2, (H + .15) / 2))
for sx in (-1, 1):
    box((T, D - .1, H - .02), cherry_end, .04, loc=(sx * (W / 2 - T / 2 - .002), 0, H / 2))
    for y in (-D / 2 + .16, D / 2 - .16):
        box((.05, .3, .3), brass, .012, loc=(sx * (W / 2 + .012), y, .24))
# brass card holder on the front
fy = -D / 2 - .025
for dx, dz, sx, sz in ((0, .27, 1.9, .07), (0, -.27, 1.9, .07), (-.92, 0, .07, .6), (.92, 0, .07, .6)):
    box((sx, .06, sz), brass, .016, loc=(dx, fy, .72 + dz))
lab = Sheet(1.8, .5, '#efe6d2')
lab.text(.9, .34, 'QUESTIONS', 'besleyb', .2, '#2b1d14', 'ms', track=.02)
surface(1.77, .48, image_mat('label', lab.img), loc=(0, fy + .005, .72), rot=(math.pi / 2, 0, 0))
for x in (-1.25, 1.25):
    lathe([(.09, 0), (.08, .04), (.04, .06), (.001, .065)], brass, loc=(x, fy + .02, .72), rot=(math.pi / 2, 0, 0))

card_mat = paper('card', '#efe4cc')
ink, red, blue = '#1f2430', '#a23a2c', '#7f97b4'


def tabbed(w, h, tab_x, tab_w, tab_h, mat, loc, rot):
    """A thin card with a tab standing on its top edge, origin at bottom centre, in local XZ."""
    bm = bmesh.new()
    x0, x1 = -w / 2, w / 2
    a, b = x0 + tab_x, x0 + tab_x + tab_w
    pts = [(x0, 0), (x1, 0), (x1, h), (b, h), (b - .06, h + tab_h), (a + .06, h + tab_h), (a, h), (x0, h)]
    f = bm.faces.new([bm.verts.new((x, 0, z)) for x, z in pts])
    ext = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, vec=(0, .022, 0), verts=[v for v in ext['geom'] if isinstance(v, bmesh.types.BMVert)])
    return mesh('card', bm, mat, smooth=False, loc=loc, rot=rot)


def tab_label(text, x, z, w, parent):
    s = Sheet(w, .26, (0, 0, 0, 0))
    s.text(w / 2, .19, text, 'besleyb', .15, ink, 'ms')
    surface(w, .26, image_mat('tab' + text, s.img, tooth=0, alpha=True),
            loc=(x, -.004, z), rot=(math.pi / 2, 0, 0), parent=parent)


manila = [paper(f'm{i}', c) for i, c in enumerate(('#e3cd9d', '#dbc290', '#e8d4a8'))]
CW, CH = 4.0, 1.75


def divider(i, y, lean, tx, text):
    o = tabbed(CW, CH, tx, 1.15, .3, manila[i % 3], (0, y, T + .01), (lean, 0, 0))
    tab_label(text, -CW / 2 + tx + .575, CH + .14, 1.1, o)


# loose cards filling the box, each leaning a little differently
y = -1.25
while y < 1.45:
    if not -.08 < y < .42:
        o = tabbed(CW - .05 + random.uniform(-.02, .02), CH + random.uniform(-.07, .03), .2, .01, 0, card_mat,
                   (random.uniform(-.02, .02), y, T + .01), (random.uniform(-.2, -.14) if y < -.4 else random.uniform(-.09, -.06), 0, 0))
    y += .085
divider(0, -1.36, -.3, .12, 'Delivery')
divider(1, -.86, -.2, 1.4, 'Returns')
divider(2, -.36, -.12, 2.7, 'Payment')
divider(3, .62, -.08, .12, 'Care')
divider(4, 1.06, -.085, 1.4, 'Visits')

# the card that has been pulled up
pw, ph = 3.85, 2.45
s = Sheet(pw, ph, '#f4ecd8', 560)
s.line(0, .66, pw, .66, red, .012)
for k in range(1, 7):
    s.line(0, .66 + k * .27, pw, .66 + k * .27, blue, .007)
s.text(.24, .34, 'RETURNS  ·  CARD 4 OF 18', 'mono', .12, '#4a3b2c', bold=1)
s.text(.24, .59, 'Can I return a made-to-order piece?', 'besleyb', .174, ink)
for k, t in enumerate(('Yes, if it arrives damaged or differs',
                       'from what you approved. Tell us within',
                       '14 days and we will collect it.')):
    s.text(.24, .9 + k * .27, t, 'garamond', .21, ink)
s.text(.24, 2.25, 'Sample answer. Replace with your own terms.', 'garamondi', .14, '#6b5a47')
piv = empty((-.05, .18, 1.45), (-.06, math.radians(-1.6), 0))
surface(pw, ph, image_mat('pulled', s.img, tooth=.15), thick=.018, rot=(math.pi / 2, 0, 0), loc=(0, 0, ph / 2), parent=piv)
# a pencil on the desk
pe = empty((2.35, -2.45, .09), (0, math.pi / 2, math.radians(24)))
cyl(.085, 2.3, M('pn', '#1f4a3d', .25, Coat_Weight=.6).m, seg=6, bevel=.01, parent=pe)
lathe([(.084, 0), (.03, .25), (.001, .34)], wood('pw', '#a9774a', '#d2a574'), seg=24, loc=(0, 0, 1.15), parent=pe)
cyl(.09, .22, brass, loc=(0, 0, -1.22), parent=pe)

sun((-.75, -.45, .48), 4.8, angle=1.0)
# a window bar between the sun and the wall
for dx in (-1.6, 1.9):
    g = box((.35, .35, 14), M('gobo', '#000000').m, 0, loc=(dx - 7.3, -1.9, 9), rot=(0, math.radians(32), 0))
    g.visible_camera = False
area((5, -4, 4), (0, 0, 1), 4, 4, 90, (.85, .9, 1))
camera((2.9, -12.0, 9.2), (0, -.1, 1.8), 72, fstop=.55, focus=(0, -.4, 2.2))
render('card-index')
