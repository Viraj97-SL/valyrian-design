"""PNG screenshots to WebP under 200 KB."""
import sys, io
from PIL import Image
src, dst = sys.argv[1:3]
names = {'menu': '1-menu', 'search': '2-search', 'rule': '3-timeline', 'map': '4-map', 'stitch': '5-contents'}
for s, n in names.items():
    for f, w in (('d', 1440), ('m', 390)):
        im = Image.open(f'{src}/shot-{s}-{f}.png').convert('RGB')
        for q in range(92, 30, -4):
            b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=6)
            if b.tell() < 195_000: break
        open(f'{dst}/{n}-{w}.webp', 'wb').write(b.getvalue()); print(n, w, q, b.tell() // 1024)
