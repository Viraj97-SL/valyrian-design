"""Stoneware in hard afternoon sun on a plaster plinth. Run: python example-ceramics.py [out.webp] [--draft]"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'scripts'))
import studio as st  # noqa: E402

args = [a for a in sys.argv[1:] if not a.startswith('--')]
st.setup((1600, 1200), quality='draft' if '--draft' in sys.argv else 'final')

# A tall vase with a wall: up the outside, over the lip, down the inside.
vase = st.lathe([(0, 0), (.038, 0), (.066, .045), (.068, .095), (.040, .150), (.022, .172), (.022, .205),
                 (.029, .216), (.021, .217), (.017, .205), (.017, .175), (0, .16)],
                st.glazed_ceramic('#d6c8ac', speckle=.9), at=(-.055, .035, .045), bevel=.008)
st.wobble(vase, .0009, 34)
bowl = st.lathe([(0, 0), (.030, 0), (.034, .006), (.066, .034), (.071, .052), (.068, .054), (.062, .037),
                 (.028, .013), (0, .012)], st.glazed_ceramic('#35505a'), at=(.078, -.040, 0), bevel=.003)
st.wobble(bowl, .0007, 40, seed=4)
beaker = st.lathe([(0, 0), (.027, 0), (.033, .068), (.0305, .070), (.0285, .066), (.024, .010), (0, .009)],
                  st.raw_ceramic('#a85f43'), at=(.040, .050, 0), bevel=.003)
st.wobble(beaker, .0006, 55, seed=2)

# A stem gives the eye a line to follow and throws a fine shadow.
bark = st.matte('#4a3524', .8)
stem = [st.tube([(-.055, .035, .19), (-.066, .032, .28), (-.045, .025, .35), (-.012, .02, .385)], .0016, bark,
                taper=[1.3, 1, .7, .35])]
for i, (x, z, turn) in enumerate([(-.068, .262, 2.5), (-.052, .318, .5), (-.050, .343, 2.7), (-.030, .370, .2),
                                  (-.012, .385, .9)]):
    leaf = st.sheet(.040, .017, st.matte('#6d7048', .55), at=(x, .025, z), cuts=30, thickness=.0003,
                    height=lambda u, v: .004 * (v - .5) ** 2 * 4 + .003 * u)
    for vert in leaf.data.vertices:  # pinch the rectangle into a leaf
        u = vert.co.x / .040 + .5
        vert.co.y *= max(.04, 4 * u * (1 - u)) ** .8
        vert.co.x += .019
    leaf.rotation_euler = (1.0, -.5 if turn < 1.5 else .5, turn)
    stem.append(leaf)

plinth = st.box((.15, .13, .045), st.plaster('#d9cbb4'), at=(-.055, .035, 0), bevel=.004)
st.scatter((.02, -.09, 0), .03, 70, material=st.raw_ceramic('#9c8366'))
st.backdrop('sweep', st.plaster('#c99e7d', relief=.5), wall=.3)

subject = [vase, bowl, beaker, plinth]
st.light('hard_sun', subject)
st.camera('product', subject + stem, elevation=17, fill=.94, fstop=6.3, focus=(0, -.03, .08), phone_fill=.96)
st.render(args[0] if args else os.path.join(HERE, 'example-ceramics.webp'), max_kb=150)
