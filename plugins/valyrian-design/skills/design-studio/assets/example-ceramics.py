"""Stoneware in hard afternoon sun on a plaster plinth. Run: python example-ceramics.py [out.webp] [--draft]"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'scripts'))
import studio as st  # noqa: E402

args = [a for a in sys.argv[1:] if not a.startswith('--')]
st.setup((1600, 1200), quality='draft' if '--draft' in sys.argv else 'final')

# A tall vase with a wall: up the outside, over the lip, down the inside.
vase = st.lathe([(0, 0), (.038, 0), (.056, .022), (.066, .048), (.070, .074), (.067, .098), (.056, .124),
                 (.040, .150), (.027, .166), (.022, .180), (.022, .205), (.029, .216), (.021, .217),
                 (.017, .205), (.017, .175), (0, .16)],
                st.glazed_ceramic('#d6c8ac', speckle=.9), at=(-.055, .035, .045), bevel=.008)
st.wobble(vase, .0005, 30)
bowl = st.lathe([(0, 0), (.030, 0), (.034, .006), (.066, .034), (.071, .052), (.068, .054), (.062, .037),
                 (.028, .013), (0, .012)], st.glazed_ceramic('#35505a'), at=(.108, -.045, 0), bevel=.003)
st.wobble(bowl, .0004, 40, seed=4)
beaker = st.lathe([(0, 0), (.027, 0), (.033, .068), (.0305, .070), (.0285, .066), (.024, .010), (0, .009)],
                  st.raw_ceramic('#a85f43'), at=(.072, .056, 0), bevel=.003)
st.wobble(beaker, .0004, 50, seed=2)

# A dried stem gives the eye a line to follow and throws a fine shadow.
bark = st.matte('#5a402a', .85)
husk = st.raw_ceramic('#a8844f')
stem = [st.tube([(-.055, .035, .19), (-.064, .032, .27), (-.048, .026, .34), (-.016, .022, .385)], .0015, bark,
                taper=[1.3, 1, .75, .4])]
for start, end in [((-.062, .033, .25), (-.094, .026, .295)), ((-.059, .03, .295), (-.028, .014, .335)),
                   ((-.048, .026, .34), (-.072, .03, .385)), ((-.033, .024, .366), (-.004, .012, .372)),
                   ((-.016, .022, .385), (-.004, .026, .412))]:
    mid = [(a + b) / 2 + d for a, b, d in zip(start, end, (.003, 0, .006))]
    stem.append(st.tube([start, mid, end], .0006, bark))
    pod = st.lathe([(0, 0), (.0038, .002), (.0052, .007), (.0032, .012), (0, .016)], husk, at=end, bevel=.002,
                   segments=24)
    st.wobble(pod, .0007, 420, seed=len(stem))
    pod.rotation_euler = ((end[1] - start[1]) * -9, (end[0] - start[0]) * 22, 0)
    stem += [pod]

plinth = st.box((.15, .13, .045), st.plaster('#d9cbb4'), at=(-.055, .035, 0), bevel=.004)
st.scatter((.02, -.09, 0), .03, 70, material=st.raw_ceramic('#9c8366'))
st.backdrop('sweep', st.plaster('#c99e7d', relief=.5), wall=.3)

subject = [vase, bowl, beaker, plinth]
st.light('hard_sun', subject)
st.camera('product', subject + stem, elevation=17, fill=.94, fstop=6.3, focus=(0, -.03, .08), phone_fill=.96)
st.render(args[0] if args else os.path.join(HERE, 'example-ceramics.webp'), max_kb=150)
