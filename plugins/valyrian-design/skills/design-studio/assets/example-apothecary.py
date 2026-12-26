"""Amber dropper bottle and cream jar on dark stone, rim lit. Run: python example-apothecary.py [out.webp] [--draft]"""
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'scripts'))
import studio as st  # noqa: E402

FONT = os.path.join(HERE, '..', '..', 'design-library', 'fonts', 'besley.woff2')
args = [a for a in sys.argv[1:] if not a.startswith('--')]
st.setup((1600, 1200), quality='draft' if '--draft' in sys.argv else 'final')

# Bottle: one closed wall of glass, and the oil as its own solid a hair inside the glass.
glass = st.lathe([(0, 0), (.032, 0), (.034, .006), (.034, .092), (.030, .103), (.014, .112), (.0125, .128),
                  (.0105, .128), (.0105, .112), (.028, .099), (.031, .090), (.031, .010), (0, .009)],
                 st.clear_glass('#e9a93a', density=17), bevel=.005)
oil = st.lathe([(0, .0089), (.0311, .0099), (.0311, .072), (0, .072)], st.liquid('#ffd45a', 15), bevel=.002)
collar = st.lathe([(0, .112), (.0155, .112), (.0155, .135), (.0135, .137), (0, .137)],
                  st.aged_metal('#c79a5e'), bevel=.0012)
teat = st.lathe([(0, .137), (.010, .137), (.009, .150), (.0105, .166), (.007, .173), (0, .174)],
                st.rubber('#2a2a2e'), bevel=.004)
ink = st.matte('#2a211a', .7)
paper = st.paper('#e9e0cc', tooth=.6)
label = st.lathe([(.0342, .030), (.0345, .030), (.0345, .078), (.0342, .078)], paper, bevel=0)
words = [st.text('NIGHT OIL', .0074, ink, (0, 0, .061), FONT, wrap=.0347, spacing=1.12),
         st.text('cold pressed\nsample label, 30 ml', .0042, ink, (0, 0, .045), FONT, wrap=.0347)]

# Jar: frosted glass with a brass lid.
jar_at = (.082, .012, 0)
jar = st.lathe([(0, 0), (.034, 0), (.037, .005), (.037, .040), (.033, .046), (0, .046)],
               st.frosted_glass('#e7ece6'), at=jar_at, bevel=.006)
lid = st.lathe([(0, .0462), (.036, .0462), (.0365, .064), (.034, .0665), (0, .0665)],
               st.brushed_metal('#d9b77a', rough=.3), at=jar_at, bevel=.0018)

slab = st.box((.9, .34, .022), st.marble('#24231f', '#57534b', scale=1.7, polish=.2), at=(.03, .03, -.022), bevel=.003)
st.backdrop('sweep', '#14130f', wall=.34).location.z = -.0222
# Drops of oil beside the bottle: the detail that says someone has used it.
for x, y, r in [(-.052, -.038, .0062), (-.040, -.052, .0028), (-.063, -.050, .0018)]:
    st.lathe([(0, 0), (r, 0), (r * .82, r * .28), (0, r * .42)], st.liquid('#f0b44a', 90), at=(x, y, 0), bevel=r * .3)

# The old trick for amber glass on black: a small bright card behind the bottle, seen only through it.
card = st.sheet(.052, .06, st.matte('#000000'), at=(0, .06, .038), thickness=0)
card.rotation_euler.x = math.pi / 2
glow = card.data.materials[0].node_tree.nodes['Principled BSDF'].inputs
glow['Emission Color'].default_value, glow['Emission Strength'].default_value = (1, .52, .12, 1), 1.5
card.visible_camera = card.visible_glossy = card.visible_diffuse = card.visible_shadow = False

subject = [glass, teat, jar, lid]  # what the camera frames
st.light('rim_dark', subject, level=1.15)
st.area_light(st.Vector((0, 0, .06)), .1, -38, 22, 6, (2.2, 3.0), .16, (1, .93, .85))  # a soft key for the label
st.camera('product', subject, elevation=15, fill=.72, fstop=6.3, focus=(0, -.035, .06), phone_fill=.92)
st.render(args[0] if args else os.path.join(HERE, 'example-apothecary.webp'), max_kb=150)
