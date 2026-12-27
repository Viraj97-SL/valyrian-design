# Review pictures from screenshots. python make-stills.py <theme shots dir> <explorer shots dir>
# Theme shots come from scripts/direction-stills.mjs. Every file is kept under 200 KB.
import io, json, os, sys
from PIL import Image

here = os.path.dirname(os.path.abspath(__file__))
assets = os.path.join(here, '../../../../plugins/valyrian-design/skills/design-library/assets')
themes, studio = sys.argv[1], sys.argv[2]


def save(im, name):
    q = 84
    while True:
        b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=6)
        if b.tell() < 198000: break
        q -= 6
        if q < 54: im = im.resize((im.width * 9 // 10, im.height * 9 // 10), Image.LANCZOS); q = 74
    open(os.path.join(here, name + '.webp'), 'wb').write(b.getvalue())


def grid(paths, w, h, cols, name):
    g = Image.new('RGB', (w * cols, h * ((len(paths) + cols - 1) // cols)), (40, 38, 36))
    for i, p in enumerate(paths):
        im = Image.open(p).convert('RGB'); im.thumbnail((w - 6, h - 6), Image.LANCZOS); g.paste(im, ((i % cols) * w + 3, (i // cols) * h + 3))
    save(g, name)


for d in json.load(open(os.path.join(assets, 'directions.json')))['directions']:
    two = [Image.open(os.path.join(themes, f"{d['id']}-{s}.png")).convert('RGB') for s in ('light', 'dark')]
    two = [i.resize((760, i.height * 760 // i.width), Image.LANCZOS) for i in two]
    g = Image.new('RGB', (1528, max(i.height for i in two)), (120, 120, 120)); g.paste(two[0], (0, 0)); g.paste(two[1], (768, 0))
    save(g, f"theme-{d['id']}")
pairs = json.load(open(os.path.join(assets, 'pairings.json')))['pairings']
grid([f"{assets}/pairings/{p['id']}.webp" for p in pairs if p['kind'] == 'object'], 520, 390, 3, 'pairings-objects')
grid([f"{assets}/pairings/{p['id']}.webp" for p in pairs if p['kind'] == 'sheet'], 320, 420, 5, 'pairings-sheets')
grid([f"{assets}/materials/{p['id']}.webp" for p in json.load(open(os.path.join(assets, 'material-palettes.json')))['palettes']], 300, 225, 5, 'palettes')
for shot, name in (('studio-1440', 'explorer-desktop'), ('studio-390', 'explorer-phone'), ('studio-mid', 'explorer-mid-action'), ('studio-live', 'explorer-live-page'), ('studio-mix', 'explorer-mixed')):
    save(Image.open(os.path.join(studio, shot + '.png')).convert('RGB'), name)
