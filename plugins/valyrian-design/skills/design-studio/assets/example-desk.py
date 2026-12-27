"""A writer's flat lay: notebook, pencil, cards, linen and a brass dish. Run: python example-desk.py [out.webp] [--draft]"""
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'scripts'))
import studio as st  # noqa: E402

args = [a for a in sys.argv[1:] if not a.startswith('--')]
st.setup((1600, 1200), quality='draft' if '--draft' in sys.argv else 'final')


def place(obj, x, y, turn=0.0, z=None):
    obj.location = (x, y, obj.location.z if z is None else z)
    obj.rotation_euler.z = math.radians(turn)
    return obj


hide = st.leather('#27413a', grain=.8)
pages = st.box((.138, .198, .013), st.paper('#efe6d2', tooth=.5), at=(0, 0, .0028), bevel=.0008)
cover = st.box((.144, .206, .0028), hide, at=(0, 0, .0158), bevel=.0012)
back = st.box((.144, .206, .0028), hide, bevel=.0012)
band = st.box((.008, .207, .0008), st.rubber('#17221f'), at=(0, 0, .0186), bevel=.0003)
for obj, dx in ((back, -.075), (pages, -.075), (cover, -.075), (band, -.028)):
    place(obj, dx, .0, 4)

wood = st.timber('ash', finish=.3)
shaft = st.lathe([(0, 0), (.0042, 0), (.0042, .148), (0, .148)], st.painted_metal('#b8862f', chips=.2), segments=6, bevel=.0003)
tip = st.lathe([(0, .148), (.0041, .148), (.0009, .166), (0, .166)], wood, segments=24, bevel=.0002)
lead = st.lathe([(0, .166), (.0009, .166), (0, .1695)], st.brushed_metal('#55565a'), bevel=0)
for part in (shaft, tip, lead):
    part.rotation_euler = (math.radians(-90), 0, math.radians(-9))
    part.location = (.012, -.085, .0042)

card = st.paper('#f1ead9')
note = place(st.sheet(.092, .058, card, thickness=.0006, cuts=40), .088, .052, -8, .0036)
under = place(st.sheet(.092, .058, st.paper('#b9653f'), thickness=.0006, cuts=40), .097, .04, 6, .001)
words = [place(st.text(t, s, st.matte('#2c2620', .7), flat=True, font=st.FONT), .088 + dx, .052 + dy, -8, .0045)
         for t, s, dx, dy in (('Notes for Tuesday', .0088, 0, .006), ('sample card', .005, -.002, -.012))]

cloth = st.sheet(.17, .16, st.linen('#cdbfa6', threads=800), thickness=.0008, cuts=240,
                 height=lambda u, v: .005 * math.sin(u * 9 + v * 4) ** 2 * u + .0012 * math.sin(v * 23 + u * 11))
place(cloth, .135, -.075, 23, .0002)
dish = st.lathe([(0, 0), (.030, 0), (.038, .010), (.036, .0115), (.028, .0035), (0, .003)],
                st.aged_metal('#c49a5a'), at=(.105, -.058, .008), bevel=.0015)
clips = []
for x, y, turn in [(.097, -.052, 20), (.112, -.062, -55), (.104, -.066, 80)]:
    loop = [(-.011, -.003, 0), (.011, -.003, 0), (.012, .003, 0), (-.008, .003, 0), (-.008, -.0005, 0), (.007, -.0005, 0)]
    clips.append(place(st.tube(loop, .00055, st.polished_metal()), x, y, turn, .0125))
st.scatter((-.005, -.09, 0), .018, 45, size=(.0003, .0012), material=st.matte('#6d5338', .9))

for i in range(-3, 4):  # a top made of boards, each with its own figure, under the things on it
    st.box((1.2, .0838, .02), st.timber('walnut', ring=75), at=((i * 37 % 7 - 3) * .03, i * .0842, -.0205), bevel=.0008)
st.backdrop('surface', '#1c120b', width=1.6, depth=1.0)
subject = [cover, note, dish, shaft]
st.light('flat_lay', subject)
st.camera('top', subject, fill=.86, fstop=11, phone_fill=.9)


def stack():
    """A phone is tall, so the desk is laid out again: notebook above, the small things below."""
    moves = [((back, pages, cover, band), .068, .06), ((shaft, tip, lead), .07, .055),
             ((note, under, *words), -.128, -.148), ((dish, cloth, *clips), -.045, -.052)]
    for group, dx, dy in moves:
        for obj in group:
            obj.location.x += dx
            obj.location.y += dy


st.render(args[0] if args else os.path.join(HERE, 'example-desk.webp'), phone=stack, max_kb=150)
