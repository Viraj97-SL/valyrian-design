"""An open tin of loose-leaf tea on cream paper, window light. Run: python example-tea.py [out.webp] [--draft]"""
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'scripts'))
import studio as st  # noqa: E402

args = [a for a in sys.argv[1:] if not a.startswith('--')]
st.setup((1920, 1200), quality='draft' if '--draft' in sys.argv else 'final')
R, H = .042, .098  # a 100 g tin

# Tin: painted outside, then a rolled lip and bare tinplate inside as a second lathe.
paint = st.painted_metal('#22382b', gloss=.22)
steel = st.brushed_metal('#d8d3c4', rough=.34)
tin = st.lathe([(0, 0), (.0408, 0), (.0429, .0012), (.0429, .0042), (R, .0055), (R, H - .006),
                (.0426, H - .005)], paint, bevel=.0009)
st.lathe([(.0426, H - .005), (.0429, H - .001), (.0418, H + .0006), (.0406, H - .0008), (.0409, H - .004),
          (.0409, .006), (0, .006)], steel, bevel=.0006)

# Label: a paper band, lettering wrapped just outside it, two ruled lines.
ink = st.matte('#27352b', .7)
st.lathe([(R - .0002, .022), (.04235, .022), (.04235, .074), (R - .0002, .074)], st.paper('#eadfc4', .6), bevel=0)
for words, size, z, spacing in [('LOOSE LEAF', .0072, .0605, 1.18), ('black tea', .0112, .0475, 1.0),
                                ('sample label, 100 g', .0038, .0315, 1.1)]:
    st.text(words, size, ink, (0, 0, z), wrap=.04247, spacing=spacing)
for z in (.025, .071):
    st.lathe([(.04235, z), (.04243, z), (.04243, z + .0005), (.04235, z + .0005)], ink, bevel=0)

# Tea: a dark bed in the tin with leaf heaped on it, a drift in front, a few strays.
leaf = [st.dried('#17100a', '#4a2f1a'), st.dried('#2c2a15', '#585026'), st.dried('#8a5f2b', '#b98d4c')]
st.lathe([(0, .0062), (.0406, .0062), (.0406, H - .02), (.02, H - .012), (0, H - .009)], st.matte('#140e08', .9))
st.heap((0, 0, H - .018), .034, .016, leaf, 1100, seed=1)
drift = st.heap((-.040, -.064, 0), .032, .012, leaf, 300, seed=2)
st.heap((-.022, -.068, 0), .055, 0, leaf, 60, seed=3)
st.scatter((-.03, -.07, 0), .03, 160, size=(.0003, .0011), material=leaf[0])

# The lid upside up beside the tin, and a walnut scoop with its own small load.
lid = st.lathe([(0, 0), (.0421, 0), (.0436, .0015), (.0436, .019), (.0443, .0205), (.043, .0218), (0, .0218)],
               paint, at=(.097, .012, 0), bevel=.0012)
wood = st.timber('walnut')
spoon = st.scoop(wood, at=(.040, -.078, 0), turn=14)
load = st.heap((.040, -.078, .0028), .017, .009, leaf, 150, size=(.005, .011), seed=4)

st.backdrop('sweep', st.paper('#f0ddb4', .8), wall=.32, radius=.2, width=4, depth=2.0)
st.wobble(tin, .00022, 45)

subject = [tin, lid] + spoon + drift
st.light('window', subject, level=1.12)
st.camera('product', subject, elevation=23, azimuth=-4, fill=.70, fstop=7.1, focus=(-.01, -.043, .06),
          place=(.65, .46), phone_place=(.5, .42), phone_fill=.90)


def stack():
    """Portrait: the lid moves behind the tin and the scoop tucks in front."""
    lid.location = (.050, .072, 0)
    for obj in spoon + load:
        obj.location.x -= .036
        obj.location.y -= .014


st.render(args[0] if args else os.path.join(HERE, 'example-tea.webp'), phone=stack, max_kb=150, vignette=.12)
