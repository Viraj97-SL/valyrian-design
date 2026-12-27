#!/usr/bin/env python3
"""One small picture sheet per film, for the phone version of the front page.

Every second frame of examples/cinema/<film>/frames/d, 10 across, 6 down, 512 x 288 each.
Usage: python3 scripts/build-reels.py [film ...]     Needs Pillow.
"""
import sys
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parent.parent
out = root / 'showcase' / 'reels'
out.mkdir(exist_ok=True)
for film in sys.argv[1:] or sorted(p.name for p in (root / 'examples' / 'cinema').iterdir() if p.is_dir()):
    sheet = Image.new('RGB', (5120, 1728))
    for i in range(60):
        frame = Image.open(root / 'examples' / 'cinema' / film / 'frames' / 'd' / f'f{119 if i == 59 else i * 2:03d}.webp').convert('RGB')
        sheet.paste(frame.resize((512, 288), Image.LANCZOS), (i % 10 * 512, i // 10 * 288))
    sheet.save(out / f'{film}.webp', quality=62, method=6)
    print(film, (out / f'{film}.webp').stat().st_size // 1024, 'KB')
