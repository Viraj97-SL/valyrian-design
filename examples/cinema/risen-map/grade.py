# A light film grade and WebP: clear cool shadows, pale gold highlights, a soft vignette. Needs pillow, numpy and ffmpeg.
#   python grade.py raw/d frames/d 80      the number is the best quality to try; it steps down until the set is under 5 MB
import sys, os, glob, subprocess
import numpy as np
from PIL import Image, ImageFilter
from concurrent.futures import ProcessPoolExecutor

def grade(f):
    im = Image.open(f).convert('RGB'); a = np.asarray(im, np.float32) / 255; h, w, _ = a.shape
    glow = np.asarray(im.filter(ImageFilter.GaussianBlur(w / 70)), np.float32) / 255          # morning air around the bright parts
    g = np.clip((glow @ np.array((.3, .6, .1), np.float32) - .62) / .38, 0, 1)[..., None]
    a = 1 - (1 - a) * (1 - glow * g * .14 * np.array((1.0, .9, .68), np.float32))
    l = (a @ np.array((.2126, .7152, .0722), np.float32))[..., None]
    a = l + (a - l) * 1.07
    cool = np.array((.955, 1.0, 1.035), np.float32); warm = np.array((1.035, 1.005, .945), np.float32)
    a = a * (cool + (warm - cool) * np.clip((l - .2) / .5, 0, 1))
    a = np.clip(a, 0, 1); s = a * a * (3 - 2 * a); a = a + (s - a) * .14
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); r = ((xx / w - .5) ** 2 + (yy / h - .5) ** 2) * 2
    a *= (1 - .18 * np.clip(r, 0, 1) ** 1.6)[..., None]
    return Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))

def one(job):
    f, o, q = job; im = grade(f)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{im.width}x{im.height}', '-i', '-', '-c:v', 'libwebp', '-preset', 'photo',
                    '-quality', str(q), '-compression_level', '6', o], input=im.tobytes(), check=True)

if __name__ == '__main__':
    A, B, Q = sys.argv[1], sys.argv[2], int(sys.argv[3]); os.makedirs(B, exist_ok=True); BUDGET = 4_900_000
    jobs = [(f, f'{B}/{os.path.basename(f)[:-4]}.webp') for f in sorted(glob.glob(A + '/*.png'))]
    with ProcessPoolExecutor(4) as p:
        while True:                                              # lower the quality until the set fits the budget
            list(p.map(one, [(f, o, Q) for f, o in jobs])); size = sum(os.path.getsize(o) for _, o in jobs)
            print(f'quality {Q}: {size / 1e6:.2f} MB')
            if size <= BUDGET or Q <= 30: break
            Q -= 4
