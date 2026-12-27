"""One quiet, seamless wall of figured walnut: growth rings bent by slow noise, long fibres, open pores. usage: walnut.py out.png"""
import sys, numpy as np
from PIL import Image
W, H = 1600, 1200
rng = np.random.default_rng(12)

def noise(sx, sy, seed):
    """Value noise with cells sx by sy pixels."""
    r = np.random.default_rng(seed)
    g = r.random((int(H / sy) + 3, int(W / sx) + 3))
    y = np.arange(H) / sy; x = np.arange(W) / sx
    yi = y.astype(int); xi = x.astype(int); fy = y - yi; fx = x - xi
    fy = (fy * fy * (3 - 2 * fy))[:, None]; fx = fx * fx * (3 - 2 * fx)
    a = g[yi][:, xi]; b = g[yi][:, xi + 1]; c = g[yi + 1][:, xi]; d = g[yi + 1][:, xi + 1]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy - .5

Y = np.mgrid[0:H, 0:W][0].astype(float)
warp = noise(620, 260, 1) * 260 + noise(230, 90, 2) * 70 + noise(80, 30, 3) * 12
t = (Y + warp) / 46 + noise(500, 130, 4) * 2.2
ring = np.abs((t % 1) - .5) * 2
late = np.clip((ring - .55) / .45, 0, 1) ** 1.6                    # the darker late wood
band = noise(900, 150, 5) * 1.0 + noise(300, 55, 6) * .55          # broad figure
fibre = noise(140, 1.6, 7) * .7 + noise(46, 1.1, 8) * .5
pores = np.clip((noise(13, 1.8, 9) - .27) * 7, 0, 1) * np.clip(noise(90, 14, 10) + .55, 0, 1)
ripple = noise(26, 400, 11) * np.clip(noise(380, 200, 13) * 2, 0, 1)  # cross figure that catches the light
v = .5 + band * .55 - late * .2 + fibre * .16 - pores * .28 + ripple * .12
stops = np.array([0, .25, .48, .7, 1.0])
cols = np.array([(58, 36, 24), (88, 55, 34), (122, 80, 49), (152, 105, 66), (184, 137, 90)], float)
rgb = np.stack([np.interp(v, stops, cols[:, i]) for i in range(3)], -1)
# light from the upper left across an oiled face, with a broad soft sheen
x = np.arange(W) / W; y = (np.arange(H) / H)[:, None]
light = 1.1 - .22 * (x * .55 + y * .7)
sheen = np.exp(-(((x - .28) / .34) ** 2 + ((y - .3) / .3) ** 2)) * 14
rgb = rgb * light[..., None] + (sheen * (1 - pores * .8))[..., None] * np.array([1, .86, .66])
rgb += (noise(2, 2, 20) * 7)[..., None]
Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).save(sys.argv[1])
