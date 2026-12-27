"""Render the swatch of every material and every light set-up, then join them into one sheet.

    python scripts/contact_sheet.py                      # all swatches into assets/swatches/
    python scripts/contact_sheet.py marble timber        # only these
    python scripts/contact_sheet.py --draft --out /tmp/s # quick look somewhere else
    python scripts/contact_sheet.py --sheet sheet.webp   # also write one contact sheet
"""
import argparse
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np  # noqa: E402

import studio as st  # noqa: E402

SIZE = (640, 640)
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'swatches')


# ---------- one small "product" per material, so each is judged on a shape it would really have

def turned(mat):
    """A knob or cap: flat top, chamfer, grooves. Shows how a metal takes light."""
    prof = [(0, 0), (.040, 0), (.040, .010), (.033, .014), (.033, .040), (.035, .042), (.035, .046), (.033, .048),
            (.033, .052), (.035, .054), (.035, .058), (.033, .060), (.033, .066), (.029, .072), (.011, .0735),
            (.010, .071), (0, .071)]
    return [st.lathe(prof, mat, bevel=.0012)]


def tumbler_profile(r=.034, h=.085, wall=.0026, base=.012):
    return [(0, 0), (r * .9, 0), (r, h), (r - wall * .5, h + wall * .5), (r - wall, h), (r * .9 - wall, base), (0, base)]


def tumbler(mat):
    return [st.lathe(tumbler_profile(), mat, bevel=.004)]


def filled(mat):
    glass = st.lathe(tumbler_profile(), st.clear_glass(), bevel=.004)
    drink = st.lathe([(0, .0119), (.0283, .0119), (.0303, .060), (0, .060)], mat, bevel=.0012)
    return [glass, drink]


def cup(mat):
    prof = [(0, 0), (.024, 0), (.028, .003)] + st.spline([(.028, .003), (.038, .020), (.042, .045), (.043, .072)]) + [
        (.0415, .0745), (.0398, .072)] + st.spline([(.0398, .072), (.0385, .040), (.033, .018), (.022, .009)]) + [(0, .008)]
    body = st.lathe(prof, mat, bevel=.0015)
    handle = st.tube([(.040, 0, .060), (.060, 0, .058), (.064, 0, .042), (.052, 0, .026), (.035, 0, .022)], .0055, mat)
    return [body, handle]


def vase(mat):
    body = st.spline([(.028, .001), (.040, .014), (.046, .040), (.039, .062), (.024, .078), (.017, .090), (.018, .100),
                      (.021, .103)])
    prof = [(0, 0)] + body + [(.015, .103), (.013, .086), (0, .08)]
    return [st.wobble(st.lathe(prof, mat, bevel=.0015), .0003, 35)]


def slab(mat):
    base = st.box((.11, .075, .022), mat, bevel=.0022)
    top = st.box((.062, .05, .045), mat, at=(-.014, .004, .022), bevel=.0022)
    top.rotation_euler.z = .32
    return [base, top]


def boards(mat):
    """Three species side by side: oak, ash and walnut, each with its end grain in view."""
    out = []
    for i, species in enumerate(('oak', 'ash', 'walnut')):
        m = mat if species == 'oak' else st.timber(species)
        b = st.box((.14, .04, .016), m, at=(i * .006 - .006, (1 - i) * .046, 0), bevel=.0016)
        b.rotation_euler.z = (-.06, .03, -.02)[i]
        out.append(b)
    return out


def block(mat):
    cube = st.box((.066, .066, .066), mat, bevel=.0016)
    cube.rotation_euler.z = .55
    disc = st.lathe([(0, 0), (.028, 0), (.028, .014), (0, .014)], mat, at=(.058, -.03, 0), bevel=.002)
    return [cube, disc]


def fold(u, v):
    """A hide or cloth lying with one soft fold and a lifted corner."""
    ridge = .014 * math.exp(-((u - .62 + .28 * (v - .5)) / .09) ** 2) * (.6 + .4 * v)
    corner = .02 * max(0, (u - .72) / .28) ** 2 * max(0, (.35 - v) / .35) ** 1.4
    return ridge + corner + .0012 * math.sin(u * 17 + v * 5) * math.sin(v * 13)


def hide(mat):
    obj = st.sheet(.14, .12, mat, at=(0, 0, .003), height=fold, thickness=.0022, cuts=220)
    obj.rotation_euler.z = .25
    return [obj]


def cloth(mat):
    obj = st.sheet(.085, .075, mat, at=(0, 0, .0025), height=lambda u, v: fold(u, v) * .7, thickness=.0006, cuts=200)
    obj.rotation_euler.z = .3
    return [obj]


def stack(mat):
    out = []
    for i, angle in enumerate((-.12, .05, -.02, .16)):
        card = st.sheet(.095, .064, mat, at=(i * .002, -i * .0015, .0002 + i * .0017), thickness=.0012, cuts=60,
                        height=(lambda u, v: .006 * max(0, u - .6) ** 2 * 4 * (1 - v)) if i == 3 else None)
        card.rotation_euler.z = angle
        out.append(card)
    return out


def candle(mat):
    prof = [(0, 0), (.031, 0), (.032, .070), (.029, .0745), (.024, .072), (.008, .067), (0, .0665)]
    body = st.lathe(prof, mat, bevel=.0045)
    for v in body.data.vertices:  # only the burnt rim is uneven; the moulded sides and foot stay true
        if v.co.z > .06:
            v.co.z += .0009 * math.sin(3 * math.atan2(v.co.y, v.co.x) + 1) * min(1, math.hypot(v.co.x, v.co.y) / .03)
    wick = st.tube([(0, 0, .066), (.001, 0, .074), (.004, 0, .079)], .0009, st.matte('#17120e', .9))
    return [body, wick]


def soft_case(mat):
    """A soft-touch case and ring: broad curves show a matt surface best."""
    case = st.box((.07, .052, .032), mat, at=(-.008, .004, 0), bevel=.0155, segments=16)
    case.rotation_euler.z = .35
    ring = [(.019 + .0065 * math.cos(a), .0065 + .0065 * math.sin(a)) for a in (i / 32 * 2 * math.pi for i in range(33))]
    return [case, st.lathe(ring, mat, at=(.038, -.028, 0), bevel=0)]


def tin(mat):
    prof = [(0, 0), (.040, 0), (.0415, .002), (.040, .004), (.040, .058), (.043, .060), (.043, .074), (.040, .077),
            (.014, .078), (0, .078)]
    return [st.lathe(prof, mat, bevel=.0016)]


# name: (builder, material, light, surface, camera options)
MATERIAL_SHOTS = {
    'brushed_metal': (turned, lambda: st.brushed_metal(), 'softbox', '#46413c', {}),
    'polished_metal': (turned, lambda: st.polished_metal(), 'softbox', '#7d7268', {}),
    'aged_metal': (turned, lambda: st.aged_metal(verdigris=.6), 'window', '#c5b7a2', {}),
    'clear_glass': (tumbler, lambda: st.clear_glass(), 'softbox', '#8b9794', {}),
    'frosted_glass': (tumbler, lambda: st.frosted_glass(), 'softbox', '#8f6d5c', {}),
    'liquid': (filled, lambda: st.liquid(), 'window', '#d8d0c2', dict(elevation=7)),
    'glazed_ceramic': (cup, lambda: st.glazed_ceramic('#4f7482'), 'window', '#d5cbbb', {}),
    'raw_ceramic': (vase, lambda: st.raw_ceramic('#b07253'), 'hard_sun', '#d9cdb9', {}),
    'marble': (slab, lambda: st.marble(), 'softbox', '#5a514a', {}),
    'concrete': (block, lambda: st.concrete(), 'hard_sun', '#c2a987', {}),
    'plaster': (block, lambda: st.plaster(relief=1.3), 'hard_sun', '#9c6a52', {}),
    'timber': (boards, lambda: st.timber(), 'window', '#cfc8bb', dict(preset='table', elevation=40, azimuth=24, fill=.9)),
    'leather': (hide, lambda: st.leather(), 'window', '#a99c88', dict(preset='table', elevation=42, fill=.95)),
    'linen': (cloth, lambda: st.linen(), 'window', '#5b4a3d', dict(preset='table', elevation=46, fill=1.0)),
    'paper': (stack, lambda: st.paper(), 'window', '#6d7a70', dict(preset='table', elevation=48, fill=.9)),
    'wax': (candle, lambda: st.wax(), 'window', '#6e5546', {}),
    'rubber': (soft_case, lambda: st.rubber('#2b3033'), 'window', '#c9bfae', dict(elevation=30)),
    'painted_metal': (tin, lambda: st.painted_metal(), 'softbox', '#8d8273', dict(elevation=24)),
}


def material_swatch(name):
    build, make, rig, ground, options = MATERIAL_SHOTS[name]
    subject = build(make())
    st.backdrop('sweep', ground, wall=.2)
    st.light(rig, subject)
    options = dict(preset='detail', fill=.82, elevation=20, fstop=8, **{}) | options
    st.camera(subject=subject, **options)


def light_swatch(name):
    """The same still life under each set-up, so only the light changes."""
    flat = name == 'flat_lay'
    plinth = st.box((.085, .075, .03), st.plaster('#d8cbb6'), at=(-.012, .012, 0), bevel=.0025)
    jar = st.lathe([(0, 0), (.026, 0), (.028, .004), (.028, .048), (.022, .056), (0, .056)],
                   st.glazed_ceramic('#7d8f7c'), at=(-.014, .012, .03), bevel=.004)
    lid = st.lathe([(0, 0), (.023, 0), (.023, .016), (0, .016)], st.polished_metal(), at=(-.014, .012, .086),
                   bevel=.002)
    bottle = st.lathe([(0, 0), (.019, 0), (.019, .075), (.008, .09), (.008, .102), (0, .102)],
                      st.clear_glass(st.AMBER, density=55), at=(.05, -.012, 0), bevel=.006)
    cap = st.lathe([(0, 0), (.0105, 0), (.0105, .021), (0, .021)], st.rubber(), at=(.05, -.012, .102), bevel=.002)
    subject = [plinth, jar, lid, bottle, cap]
    ground = {'softbox': '#b9a795', 'window': '#d3c6b1', 'hard_sun': '#c98f6a', 'rim_dark': '#1c1d20',
              'flat_lay': '#8e9a8c'}[name]
    if flat:
        for obj, spot in ((plinth, (-.02, .02)), (jar, (-.02, .02))):
            obj.location.x, obj.location.y = spot
        lid.location = (.04, -.042, 0)
        bottle.rotation_euler = (math.radians(90), 0, math.radians(-24))
        cap.rotation_euler = (math.radians(90), 0, math.radians(-24))
        bottle.location = (.04, .062, .019)
        cap.location = (.04 + .102 * math.sin(math.radians(-24)), .062 - .102 * math.cos(math.radians(-24)), .019)
        st.backdrop('surface', ground)
    else:
        st.backdrop('sweep', ground, wall=.22)
    st.light(name, subject)
    st.camera('top' if flat else 'product', subject, fill=.74, fstop=8)


def swatch(name, out, quality):
    st.setup(SIZE, quality=quality, samples=112 if quality == 'final' else None)
    if name in MATERIAL_SHOTS:
        material_swatch(name)
        path = os.path.join(out, f'material-{name}.webp')
    else:
        light_swatch(name)
        path = os.path.join(out, f'light-{name}.webp')
    st.render(path, phone=False, quality=88, max_kb=39, grain=.006)
    print('wrote', path, f'{os.path.getsize(path) / 1024:.0f} KB', flush=True)
    return path


def contact_sheet(paths, target, columns=6, gap=8):
    tiles = [st.load_pixels(p) for p in paths]
    h, w = tiles[0].shape[:2]
    rows = math.ceil(len(tiles) / columns)
    sheet = np.ones((rows * (h + gap) + gap, columns * (w + gap) + gap, 4), np.float32)
    sheet[..., :3] = .09
    for i, tile in enumerate(tiles):
        y = (rows - 1 - i // columns) * (h + gap) + gap  # first row of pixels is the bottom of the picture
        x = (i % columns) * (w + gap) + gap
        sheet[y:y + h, x:x + w] = tile
    st.save_webp(sheet, target, 86)
    print('wrote', target)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('names', nargs='*', help='material or light names; all of them by default')
    parser.add_argument('--out', default=ROOT)
    parser.add_argument('--draft', action='store_true')
    parser.add_argument('--device', choices=('cpu', 'gpu'), help='gpu uses OptiX, CUDA, HIP, Metal or oneAPI')
    parser.add_argument('--sheet', help='also join the swatches into this file')
    args = parser.parse_args(argv)
    if args.device:
        os.environ['STUDIO_DEVICE'] = args.device
    everything = list(MATERIAL_SHOTS) + list(st.LIGHTS)
    unknown = [n for n in args.names if n not in everything]
    if unknown:
        parser.error(f'unknown: {", ".join(unknown)}. Choose from: {", ".join(everything)}')
    paths = [swatch(n, args.out, 'draft' if args.draft else 'final') for n in (args.names or everything)]
    if args.sheet:
        contact_sheet(paths, args.sheet)


if __name__ == '__main__':
    main()
