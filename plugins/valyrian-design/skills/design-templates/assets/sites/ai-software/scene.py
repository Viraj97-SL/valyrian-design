"""Pictures for the Lineproof site.

Needs bpy 5.3.1, pillow, numpy, fonttools, brotli.
  python scene.py --out /tmp/renders                 render everything at full size
  python scene.py --out /tmp/renders --shot hero --scale .4 --spp 24   quick look
  python scene.py --out /tmp/renders --webp          turn the PNGs into images/*.webp
The contract text is read from index.html, so the printed pages match the page.
"""
import bpy, bmesh, json, math, os, random, re, sys, tempfile
from mathutils import Vector, noise
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
argv = sys.argv[1:]
def arg(n, d): return type(d)(argv[argv.index('--' + n) + 1]) if '--' + n in argv else d
OUT = os.path.abspath(arg('out', os.path.join(tempfile.gettempdir(), 'lineproof')))
SCALE, SPP, ONLY = arg('scale', 1.0), arg('spp', 96), arg('shot', '')
os.makedirs(OUT, exist_ok=True)

# name: (width, height, phone width or 0, quality)
SIZES = {'hero': (2000, 1250, 0, 70), 'hero-phone': (1280, 1600, 800, 68),
         'sheet-off': (1360, 1600, 700, 62), 'sheet-lit': (1360, 1600, 700, 62),
         'spread': (1800, 1170, 900, 58), 'edge': (2000, 860, 0, 66), 'edge-phone': (1200, 1600, 750, 62),
         'loupe': (1480, 1600, 800, 66), 'desk': (1600, 1480, 800, 64), 'plans': (1360, 1600, 800, 66),
         **{f'q{i}': (1600, 1200, 800, 60) for i in range(1, 6)}}

def webp():
    dest = os.path.join(HERE, 'images'); os.makedirs(dest, exist_ok=True)
    for name, (w, h, sw, q) in SIZES.items():
        src = os.path.join(OUT, name + '.png')
        if not os.path.exists(src): print('missing', name); continue
        im = Image.open(src).convert('RGB')
        if name == 'edge-phone':                                # only ever shown on phones
            im.resize((sw, round(sw * h / w)), Image.LANCZOS).save(os.path.join(dest, 'edge-s.webp'), quality=q, method=6); continue
        out = name
        im.save(os.path.join(dest, out + '.webp'), quality=q, method=6)
        if sw:
            ph = round(sw * h / w)
            small = im
            if name == 'spread': ph = 600                       # phone crop keeps the marked page large
            if name == 'loupe': ph = 700
            if name == 'plans': ph = 700
            if name == 'desk': ph = 600
            if ph != round(sw * h / w):
                cw = min(im.width, round(im.height * sw / ph)); ch = min(im.height, round(cw * ph / sw))
                x, y = (im.width - cw) // 2, (im.height - ch) // 2
                small = im.crop((x, y, x + cw, y + ch))
            small.resize((sw, ph), Image.LANCZOS).save(os.path.join(dest, out + '-s.webp'), quality=q - 4, method=6)
    # compressed bytes can spell an email address by chance, which the repository's tests refuse
    email = re.compile(rb'[\w.+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}\b', re.I)
    for f in os.listdir(dest):
        path = os.path.join(dest, f); q = 70
        while email.search(open(path, 'rb').read()) and q > 40:
            q -= 1; Image.open(path).copy().save(path, quality=q, method=6)
    total = sum(os.path.getsize(os.path.join(dest, f)) for f in os.listdir(dest))
    print('images', total // 1024, 'KB')

if '--webp' in argv:
    webp(); sys.exit()

# ---------------------------------------------------------------- printed pages
DOC = json.loads(re.search(r'id="contract">(.*?)</script>', open(os.path.join(HERE, 'index.html'), encoding='utf-8').read(), re.S).group(1))
PW, PH = 1654, 2339                                            # A4 at about 200 dpi
def ttf():
    from fontTools.ttLib import TTFont
    p = os.path.join(tempfile.gettempdir(), 'lineproof-crimson.ttf')
    f = TTFont(os.path.join(HERE, 'fonts', 'crimsonpro.woff2')); f.flavor = None; f.save(p); return p
TTF = ttf()
def font(size, weight):
    f = ImageFont.truetype(TTF, size); f.set_variation_by_axes([weight]); return f
BODY, BOLD, HEAD, SMALL = font(47, 420), font(47, 700), font(62, 700), font(30, 500)
FILL = [
    "The Supplier shall keep the Depot secure and shall allow the Customer to inspect it on reasonable notice.",
    "Each party shall name a contract manager, and shall tell the other in writing of any change of that person.",
    "The Customer shall give delivery instructions no later than noon on the working day before the run.",
    "Pallets shall be labelled with the order number, the product code and the date of production.",
    "The Supplier may use a subcontractor only with written consent, and remains responsible for its acts.",
    "Records kept under this Agreement shall be open to audit once in each contract year.",
    "A failure to enforce a term on one occasion does not waive the right to enforce it later.",
    "If a part of this Agreement is found to be unenforceable, the remaining parts continue in force.",
    "The parties shall meet each quarter to review volumes, forecasts and any matters in dispute.",
    "Neither party may assign this Agreement without the written consent of the other."]

def page(n, mark=(), back=False, seed=0):
    """Returns (image, {clause id: [line boxes]}). n=None gives a page of general clauses."""
    pg = next((p for p in DOC['pages'] if p['n'] == n), None)
    rnd = random.Random(seed or n or 1)
    num = n or rnd.randrange(5, 200)
    im = Image.new('RGB', (PW, PH), (250, 246, 236)); d = ImageDraw.Draw(im)
    fr = random.Random(1000 + num)
    for _ in range(14000):                                     # short pale and dark fibres
        x, y, a, ln = fr.random() * PW, fr.random() * PH, fr.random() * 6.283, fr.uniform(5, 22)
        c = fr.choice(((226, 219, 204), (232, 226, 212), (255, 253, 246), (216, 208, 192)))
        d.line((x, y, x + ln * math.cos(a), y + ln * math.sin(a)), fill=c, width=fr.choice((1, 1, 2)))
    ink = (28, 28, 34)
    x0, x1, lh = 170, PW - 170, 61
    d.text((x0, 112), 'Cold Chain Services Agreement', font=SMALL, fill=(90, 90, 100))
    d.text((x1, 112), 'SAMPLE', font=SMALL, fill=(90, 90, 100), anchor='ra')
    d.line((x0, 165, x1, 165), fill=(120, 120, 128), width=2)
    head = pg['heading'] if pg else f'{rnd.randrange(4, 19)}. General'
    d.text((x0, 230), head, font=HEAD, fill=ink)
    clauses = [list(c) for c in pg['clauses']] if pg else []
    stem = head.split('.')[0]
    pool = FILL[:]; rnd.shuffle(pool); k = len(clauses)
    for i in range(12):
        k += 1
        cid = f'S2.{k}' if stem.startswith('Schedule') else f'{stem}.{k}'
        clauses.append([cid, [pool[i % len(pool)], pool[(i + 3) % len(pool)]][:1 + (i % 2)]])
    y, boxes = 345, {}
    tx = x0 + 120
    for cid, sents in clauses:
        words = [w for s in sents for w in s.split()]
        lines, cur = [], []
        for w in words:
            if cur and d.textlength(' '.join(cur + [w]), font=BODY) > x1 - tx: lines.append(cur); cur = [w]
            else: cur.append(w)
        lines.append(cur)
        if y + lh * len(lines) > PH - 230: break
        d.text((x0, y), cid, font=BOLD, fill=ink)
        rects = []
        for ln in lines:
            s = ' '.join(ln); w = d.textlength(s, font=BODY)
            rects.append((tx, y - 2, tx + w, y + lh - 6))
            if cid in mark: d.rectangle((tx - 8, y + 2, tx + w + 8, y + lh - 6), fill=(255, 221, 46))
            d.text((tx, y), s, font=BODY, fill=ink); y += lh
        boxes[cid] = rects; y += 40
    d.text((PW / 2, PH - 140), f'{num}', font=SMALL, fill=ink, anchor='ma')
    d.text((x1, PH - 140), DOC['parties'], font=SMALL, fill=(120, 120, 128), anchor='ra')
    if back: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    return im, boxes

def bbox(rects):
    return (min(r[0] for r in rects), min(r[1] for r in rects), max(r[2] for r in rects), max(r[3] for r in rects))

# ---------------------------------------------------------------- scene helpers
W2, H2 = 1.05, 1.485                                           # half an A4 sheet, one unit = 10 cm
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; c = sc.cycles
    c.device = 'CPU'; c.samples = SPP; c.use_adaptive_sampling = True; c.adaptive_threshold = .02
    c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 7; c.transmission_bounces = 8
    c.caustics_reflective = False; c.caustics_refractive = False; c.sample_clamp_indirect = 5
    sc.view_settings.view_transform = 'AgX'
    try: sc.view_settings.look = 'AgX - Medium High Contrast'
    except TypeError: pass
    sc.view_settings.exposure = .7                             # sunlit paper reads near white
    sc.render.image_settings.file_format = 'PNG'
    return sc

def link(o): bpy.context.scene.collection.objects.link(o); return o

def mat(name, color=(.8, .8, .8), rough=.6, metal=0.0, bumps=(), tex=None, vary=0.0, spec=.5):
    """bumps: (scale, strength, distance) per noise layer."""
    m = bpy.data.materials.new(name); m.use_nodes = True
    t = m.node_tree; b = t.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal; b.inputs['Specular IOR Level'].default_value = spec
    pos = t.nodes.new('ShaderNodeNewGeometry').outputs['Position']
    def nz(scale, detail=3):
        n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail
        t.links.new(pos, n.inputs['Vector']); return n.outputs[0]
    def mr(src, lo, hi):
        n = t.nodes.new('ShaderNodeMapRange'); t.links.new(src, n.inputs[0])
        n.inputs[1].default_value = .3; n.inputs[2].default_value = .7; n.inputs[3].default_value = lo; n.inputs[4].default_value = hi
        return n.outputs[0]
    if tex:
        it = t.nodes.new('ShaderNodeTexImage'); it.image = tex; it.interpolation = 'Cubic'; it.extension = 'EXTEND'
        t.links.new(it.outputs['Color'], b.inputs['Base Color'])
    if vary:
        mx = t.nodes.new('ShaderNodeHueSaturation')
        t.links.new(mr(nz(1.7, 6), 1 - vary, 1 + vary), mx.inputs['Value'])
        if tex: t.links.new(b.inputs['Base Color'].links[0].from_socket, mx.inputs['Color'])
        else: mx.inputs['Color'].default_value = (*color, 1)
        t.links.new(mx.outputs[0], b.inputs['Base Color'])
        t.links.new(mr(nz(5, 5), max(0, rough - vary), min(1, rough + vary)), b.inputs['Roughness'])
    last = None
    for scale, strength, dist in bumps:
        bp = t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = strength; bp.inputs['Distance'].default_value = dist
        t.links.new(nz(scale), bp.inputs['Height'])
        if last: t.links.new(last, bp.inputs['Normal'])
        last = bp.outputs[0]
    if last: t.links.new(last, b.inputs['Normal'])
    return m

def image(pil, name):
    p = os.path.join(OUT, f'_tex_{name}.png'); pil.save(p); return bpy.data.images.load(p)

PAPER_BUMPS = ((38, .4, .007), (170, .65, .0022))
def paper_mat(tex, name): return mat(name, rough=.72, tex=tex, bumps=PAPER_BUMPS, spec=.25)
def brass():
    return mat('brass', (.78, .55, .22), .27, 1.0, bumps=((55, .12, .004), (400, .15, .0006)), vary=.16)
def table(color=(.004, .022, .19)):
    g = mesh('table', [(-30, -30, 0), (30, -30, 0), (30, 30, 0), (-30, 30, 0)], [(0, 1, 2, 3)],
             mat('board', color, .82, bumps=((9, .25, .02), (70, .55, .006), (260, .4, .0015)), vary=.13, spec=.3))
    return g

def mesh(name, verts, faces, m, smooth=False, uvs=None, bevel=0.0):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    if uvs:
        layer = me.uv_layers.new()
        for poly in me.polygons:
            for li in poly.loop_indices: layer.data[li].uv = uvs[me.loops[li].vertex_index]
    if smooth:
        for p in me.polygons: p.use_smooth = True
    me.materials.append(m)
    o = link(bpy.data.objects.new(name, me))
    if bevel:
        md = o.modifiers.new('bevel', 'BEVEL'); md.width = bevel; md.segments = 3; md.limit_method = 'ANGLE'
        for p in me.polygons: p.use_smooth = True
        me.set_sharp_from_angle(angle=math.radians(40))
    return o

def rot(x, y, a):
    return x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a)

def sheet(name, m, cx, cy, ang, zf, nx=60, ny=84):
    """A printed sheet. zf(x, y) gives the height at a world point."""
    verts, uvs, faces = [], [], []
    for j in range(ny + 1):
        for i in range(nx + 1):
            u, v = i / nx, j / ny
            x, y = rot((u - .5) * 2 * W2, (v - .5) * 2 * H2, ang); x += cx; y += cy
            verts.append((x, y, zf(x, y))); uvs.append((u, v))
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i; faces.append((a, a + 1, a + nx + 2, a + nx + 1))
    return mesh(name, verts, faces, m, True, uvs)

def stack(cx, cy, ang, n=108, t=.0042, seed=4, wild=1.0):
    """n separate sheets, each a little out of line, so the edges read as paper."""
    rnd = random.Random(seed)
    shades = [mat(f'edge{i}', (v, v * .965, v * .89), .85, bumps=((160, .7, .003),), vary=.1, spec=.2)
              for i, v in enumerate((.90, .85, .80, .88))]
    parts = [([], []) for _ in shades]
    ox = oy = 0.0
    for k in range(n):
        ox = ox * .9 + rnd.gauss(0, .0032 * wild); oy = oy * .9 + rnd.gauss(0, .0032 * wild)
        a = ang + rnd.gauss(0, .0022 * wild); sx = sy = 0
        if rnd.random() < .06: sx, sy, a = rnd.gauss(0, .022 * wild), rnd.gauss(0, .022 * wild), a + rnd.gauss(0, .008 * wild)
        edge = []
        for side, (p, q) in enumerate((((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1)))):
            for s in range(40):
                f = s / 40
                lx, ly = (p[0] + (q[0] - p[0]) * f) * W2, (p[1] + (q[1] - p[1]) * f) * H2
                wob = noise.noise(Vector((lx * 2.1, ly * 2.1, k * .37)))
                x, y = rot(lx * (1 + wob * .0016), ly * (1 + wob * .0016), a)
                edge.append((x + cx + ox + sx, y + cy + oy + sy, k * t + noise.noise(Vector((lx * 3, ly * 3, k * .9))) * t * .42))
        verts, faces = parts[rnd.randrange(len(shades))]
        b = len(verts); m = len(edge)
        verts.extend(edge); verts.extend((x, y, z + t * .74) for x, y, z in edge)
        for i in range(m): faces.append((b + i, b + (i + 1) % m, b + m + (i + 1) % m, b + m + i))
        faces.append(tuple(range(b + m, b + 2 * m))); faces.append(tuple(range(b + m - 1, b - 1, -1)))
    for (v, f), m in zip(parts, shades):
        if v: mesh('stack', v, f, m)
    return n * t

def outline(w, h, r, seg=10):
    pts = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for s in range(seg + 1):
            a = math.radians(a0 + 90 * s / seg); pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts

def place(pts, cx, cy, ang, z):
    out = []
    for x, y in pts:
        x, y = rot(x, y, ang); out.append((x + cx, y + cy, z))
    return out

def lathe(name, profile, m, loc=(0, 0, 0), seg=96, ridges=0, depth=0.0, tilt=(0, 0, 0), cap=True):
    """profile: (radius, height) pairs around the z axis."""
    verts, faces = [], []
    for k, (r, z) in enumerate(profile):
        for i in range(seg):
            a = 2 * math.pi * i / seg
            rr = r * (1 + (depth * (i % 2) if ridges and ridges[0] <= k <= ridges[1] else 0))
            verts.append((rr * math.cos(a), rr * math.sin(a), z))
    for k in range(len(profile) - 1):
        for i in range(seg):
            a, b = k * seg + i, k * seg + (i + 1) % seg
            faces.append((a, b, b + seg, a + seg))
    if cap:
        faces.append(tuple(range(seg - 1, -1, -1))); faces.append(tuple(range((len(profile) - 1) * seg, len(profile) * seg)))
    o = mesh(name, verts, faces, m, True)
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
    o.data.set_sharp_from_angle(angle=math.radians(35)); o.location = loc; o.rotation_euler = tilt
    return o

def marker(cx, cy, z, ang, iw, ih, m, scale=1.0):
    """A brass line marker: a frame whose window (iw by ih) sits round the sentence."""
    b, th = .062 * scale, .040 * scale
    inner, outer = outline(iw, ih, .018), outline(iw + 2 * b, ih + 2 * b, .06 * scale)
    n = len(inner)
    verts = place(outer, cx, cy, ang, z) + place(inner, cx, cy, ang, z) + place(outer, cx, cy, ang, z + th) + place(inner, cx, cy, ang, z + th * .62)
    faces = []
    for i in range(n):
        j = (i + 1) % n
        faces += [(2 * n + i, 2 * n + j, 3 * n + j, 3 * n + i), (i, j, 2 * n + j, 2 * n + i),
                  (n + j, n + i, 3 * n + i, 3 * n + j), (j, i, n + i, n + j)]
    mesh('frame', verts, faces, m, bevel=.009 * scale)
    # grip at the right-hand end, with a knurled knob
    gx = iw / 2 + b + .11 * scale
    tab = outline(.25 * scale, min(ih + 2 * b, .3 * scale), .07 * scale)
    nt = len(tab)
    x, y = rot(gx, 0, ang)
    v = place(tab, cx + x, cy + y, ang, z) + place(tab, cx + x, cy + y, ang, z + th * .8)
    f = [(i, (i + 1) % nt, nt + (i + 1) % nt, nt + i) for i in range(nt)]
    f += [tuple(range(nt, 2 * nt)), tuple(range(nt - 1, -1, -1))]
    mesh('tab', v, f, m, bevel=.009 * scale)
    x, y = rot(gx + .012, 0, ang)
    lathe('knob', [(.075, 0), (.082, .008), (.082, .05), (.074, .058), (.05, .062), (.045, .054), (.018, .056), (.001, .068)],
          m, (cx + x, cy + y, z + th * .8), 120, (1, 2), .045).scale = (scale, scale, scale)

def glass():
    m = bpy.data.materials.new('glass'); m.use_nodes = True
    t = m.node_tree; t.nodes.clear()
    out = t.nodes.new('ShaderNodeOutputMaterial'); mix = t.nodes.new('ShaderNodeMixShader')
    g = t.nodes.new('ShaderNodeBsdfGlass'); g.inputs['IOR'].default_value = 1.5; g.inputs['Roughness'].default_value = 0.0
    g.inputs['Color'].default_value = (.97, .99, .98, 1)
    tr = t.nodes.new('ShaderNodeBsdfTransparent'); tr.inputs['Color'].default_value = (.9, .93, .92, 1)
    lp = t.nodes.new('ShaderNodeLightPath')
    t.links.new(lp.outputs['Is Shadow Ray'], mix.inputs[0]); t.links.new(g.outputs[0], mix.inputs[1])
    t.links.new(tr.outputs[0], mix.inputs[2]); t.links.new(mix.outputs[0], out.inputs[0])
    return m

def loupe(cx, cy, z, m, r=.56, handle=-.7):
    half = .085; big = (r * r + half * half) / (2 * half)
    prof = []
    for k in range(15):                                        # centre to rim underneath, rim to centre on top
        rr = r * k / 14 if k else .001
        prof.append((rr, -(math.sqrt(big * big - rr * rr) - (big - half)) - .006))
    prof += [(q, -h) for q, h in reversed(prof)]
    lathe('lens', prof, glass(), (cx, cy, z), 128)
    ring = [(r - .004, -.032), (r + .022, -.052), (r + .065, -.042), (r + .08, 0), (r + .065, .042), (r + .022, .052), (r - .004, .032), (r - .004, -.032)]
    lathe('ring', ring, m, (cx, cy, z), 160, cap=False)
    # handle runs from the ring down to the table
    length = 1.25; drop = math.asin(min(.9, max(-.9, (z - .085) / length)))
    start = (cx + (r + .07) * math.cos(handle), cy + (r + .07) * math.sin(handle), z)
    wood = mat('ebony', (.018, .010, .007), .22, bumps=((60, .15, .003),), vary=.2)
    for nm, prof, mm in (('collar', [(.045, 0), (.062, .02), (.062, .1), (.045, .12)], m),
                         ('grip', [(.048, .11), (.07, .3), (.084, .62), (.078, .95), (.056, 1.14), (.03, 1.2), (.001, 1.215)], wood)):
        lathe(nm, prof, mm, start, 48, tilt=(0, math.pi / 2 + drop, handle))

def look(o, target):
    o.rotation_euler = (Vector(target) - o.location).to_track_quat('-Z', 'Y').to_euler()

def camera(loc, target, lens, fstop=None, focus=None, shift=(0, 0)):
    c = bpy.data.cameras.new('c'); o = link(bpy.data.objects.new('c', c))
    o.location = loc; look(o, target); c.lens = lens; c.sensor_width = 36; c.shift_x, c.shift_y = shift
    if fstop:
        c.dof.use_dof = True; c.dof.aperture_fstop = fstop / 10      # scene unit is 10 cm
        c.dof.focus_distance = (Vector(focus or target) - o.location).length
    bpy.context.scene.camera = o
    return o

def area(loc, target, size, power, color=(1, 1, 1), size_y=None, cam=False):
    l = bpy.data.lights.new('a', 'AREA'); l.energy = power; l.color = color; l.size = size
    if size_y: l.shape = 'RECTANGLE'; l.size_y = size_y
    o = link(bpy.data.objects.new('a', l)); o.location = loc; look(o, target); o.visible_camera = cam
    return o

def daylight(az=128, el=34, sun=3.6, sky=.42, window=True, offset=(0, 0)):
    """Warm low sun through a window frame, cool sky everywhere else."""
    sc = bpy.context.scene
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (.60, .72, 1.0, 1); bg.inputs[1].default_value = sky
    d = Vector((math.cos(math.radians(az)) * math.cos(math.radians(el)), math.sin(math.radians(az)) * math.cos(math.radians(el)), math.sin(math.radians(el))))
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = sun; l.color = (1.0, .90, .76); l.angle = math.radians(1.6)
    o = link(bpy.data.objects.new('sun', l)); o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    area((3.5, -1.5, 3.0), (0, 0, 0), 3.5, 38, (.86, .91, 1.0))
    if window:                                                   # bars far up the sun's path
        side = d.cross(Vector((0, 0, 1))).normalized(); up = side.cross(d).normalized()
        centre = Vector((offset[0], offset[1], 0)) + d * 14
        black = mat('frame-black', (0, 0, 0), 1)
        def bar(u, v, wu, wv):
            p = [centre + side * (u + a * wu / 2) + up * (v + b * wv / 2) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            o = mesh('bar', p, [(0, 1, 2, 3)], black); o.visible_camera = False; o.visible_glossy = False
        for u in (-4.3, 1.55, 5.2): bar(u, 0, .34, 16)
        bar(0, 2.55, 18, .36); bar(0, 7.0, 18, 4); bar(-8.5, 0, 6, 18); bar(8.6, 0, 5, 18)

def render(name):
    sc = bpy.context.scene; w, h = SIZES[name][:2]
    sc.render.resolution_x, sc.render.resolution_y = round(w * SCALE), round(h * SCALE)
    sc.render.filepath = os.path.join(OUT, name + '.png')
    bpy.ops.render.render(write_still=True)
    print('rendered', name, flush=True)

def px(x, y):                                                   # page pixel to sheet-local units
    return (x / PW - .5) * 2 * W2, (.5 - y / PH) * 2 * H2

# ---------------------------------------------------------------- shots
def hero(name):
    reset(); table(); daylight(az=142, el=33, sun=4.3, offset=(-1.2, .6))
    br = brass()
    sx, sy, sa = (1.72, 1.32, math.radians(-17)) if name == 'hero' else (1.02, 2.20, math.radians(-14))
    top = stack(sx, sy, sa, n=132, wild=1.3)
    sheet('top', paper_mat(image(page(3)[0], 'p3'), 'p3'), sx + .004, sy - .006, sa + .006, lambda x, y: top + .002, 2, 2)
    # one sheet half drawn out of the middle of the stack, sagging under its own weight
    ox, oy = rot(-.46, -.30, sa)
    def sag(x, y):
        lx, ly = rot(x - sx, y - sy, -sa)
        out = max(0.0, -W2 - lx) + max(0.0, -H2 - ly)
        return top * .56 - .34 * out * out
    sheet('half', paper_mat(image(page(88)[0], 'p88'), 'p88'), sx + ox, sy + oy, sa + math.radians(4), sag, 60, 84)
    # the sheet already drawn: flat on the table, one corner lifting
    cx, cy, a = -.94, -.72, math.radians(7)
    def zf(x, y):
        ux, uy = rot(x - cx, y - cy, -a)
        lift = max(0.0, -ux / W2 - .25) * max(0.0, -uy / H2 - .25)
        return .008 + .34 * lift * lift + .006 * max(0.0, uy / H2 - .5)
    im, boxes = page(41, ('14.2',))
    sheet('drawn', paper_mat(image(im, 'p41'), 'p41'), cx, cy, a, zf, 90, 126)
    x0, y0, x1, y1 = bbox(boxes['14.2'])
    mx, my = px((x0 + x1) / 2, (y0 + y1) / 2)
    wx, wy = rot(mx, my, a); wx += cx; wy += cy
    mw, mh = (x1 - x0) / PW * 2 * W2 + .075, (y1 - y0) / PH * 2 * H2 + .05
    marker(wx, wy, zf(wx, wy) + .006, a, mw, mh, br)
    target = (wx, wy, .05)
    if name == 'hero':
        camera((wx + 1.5, wy - 6.5, 5.4), (wx, wy, .1), 53, 3.0, target, shift=(.035, .14))
    else:
        camera((wx + .9, wy - 6.6, 7.4), (wx + .12, wy + .45, .1), 66, 3.2, target, shift=(.02, .03))
    render(name)

def answer(i):
    reset(); table(); br = brass()
    q = DOC['questions'][i - 1]
    near = 'near' in q
    im, boxes = page(q['page'], tuple(q.get('mark', ())))
    ids = q.get('mark') or q['near'][:1]
    daylight(az=135 + 4 * i, el=38, sky=.5, offset=(-.6 + .25 * i, .2))
    stack(0, 0, 0, n=14, seed=i)
    top = 14 * .0042 + .002
    sheet('top', paper_mat(image(im, f'q{i}'), f'q{i}'), 0, 0, 0, lambda x, y: top, 2, 2)
    x0, y0, x1, y1 = bbox(boxes[ids[0]])
    mx, my = px((x0 + x1) / 2, (y0 + y1) / 2)
    # frame the text column, centred a little below the line
    if near:
        marker(1.34, my - .72, .004, math.radians(-77), .95, .17, br)       # put down beside the page
        tx, ty = .40, my - .36
        camera((tx + .25, ty - 2.0, 4.6), (tx, ty, top), 57, 3.2, (mx, my - .2, top))
    else:
        mw, mh = (x1 - x0) / PW * 2 * W2 + .08, (y1 - y0) / PH * 2 * H2 + .05
        marker(mx, my, top + .002, 0, mw, mh, br)
        tx, ty = .12, my - .12
        camera((tx + .30, ty - 1.75, 3.7), (tx, ty, top), 64, 2.2, (mx, my, top))
    render(f'q{i}')

def spread(name):
    reset(); table(); br = brass()
    daylight(az=130, el=36, offset=(.2, .3))
    mats = [paper_mat(image(page(None, seed=s)[0], f'g{s}'), f'g{s}') for s in (11, 23, 31, 47, 59, 71)]
    im, boxes = page(41, ('14.2',)); key = paper_mat(image(im, 'spk'), 'spk')
    rnd = random.Random(8)
    for r in range(-2, 3):
        for c in range(-4, 5):
            hit = (r, c) == (0, 1)
            cx = c * 2.28 + (0 if hit else rnd.gauss(0, .035)); cy = r * 3.12 + (0 if hit else rnd.gauss(0, .035))
            a = 0 if hit else rnd.gauss(0, .016)
            z = .02 if hit else .006 + rnd.random() * .006
            sheet('pg', key if hit else mats[rnd.randrange(6)], cx, cy, a, lambda x, y, z=z: z, 2, 2)
            if hit:
                x0, y0, x1, y1 = bbox(boxes['14.2']); mx, my = px((x0 + x1) / 2, (y0 + y1) / 2)
                marker(cx + mx, cy + my, z + .002, 0, (x1 - x0) / PW * 2 * W2 + .08, (y1 - y0) / PH * 2 * H2 + .06, br, 1.5)
                focus = (cx + mx, cy + my, 0)
    camera((1.2, -7.5, 14.5), (.55, .15, 0), 58, 1.6, focus)
    render('spread')

def edge(name):
    reset(); table(); br = brass()
    daylight(az=205, el=24, sun=4.2, sky=.45, window=False)
    top = stack(0, 0, math.radians(4), n=150, t=.0046, seed=9, wild=1.7)
    sheet('top', paper_mat(image(page(41, ('14.2',))[0], 'edge'), 'edge'), 0, 0, math.radians(4.3), lambda x, y: top + .002, 2, 2)
    blue = mat('far', (.004, .022, .19), .85, bumps=((9, .3, .02), (60, .5, .006)), vary=.13, spec=.25)
    mesh('far', [(-20, 7, -1), (20, 7, -1), (20, 7, 12), (-20, 7, 12)], [(0, 1, 2, 3)], blue)
    front = rot(.25, -H2, math.radians(4))
    if name == 'edge':
        camera((front[0] - 1.1, front[1] - 3.6, top + .22), (front[0] - .05, front[1], top - .06), 80, 2.6, (front[0], front[1], .5), shift=(0, .095))
    else:
        camera((front[0] - .7, front[1] - 3.4, top + .25), (front[0] + .1, front[1], top - .05), 70, 2.6, (front[0], front[1], .5), shift=(0, .17))
    render(name)

def lens_shot(name):
    reset(); table(); br = brass()
    daylight(az=118, el=40, sky=.55, offset=(.7, 0))
    im, boxes = page(33)
    stack(0, 0, 0, n=20, seed=3)
    top = 20 * .0042 + .002
    sheet('top', paper_mat(image(im, 'lens'), 'lens'), 0, 0, 0, lambda x, y: top, 2, 2)
    x0, y0, x1, y1 = bbox(boxes['11.3']); mx, my = px(x0 + 330, (y0 + y1) / 2)
    loupe(mx, my - .02, top + .50, br)
    camera((mx + 1.0, my - 2.7, 4.5), (mx + .22, my - .28, top + .15), 70, 4.5, (mx, my, top - .25))
    render('loupe')

def desk(name):
    reset(); table(); br = brass()
    daylight(az=152, el=30, offset=(-.4, .5))
    a = math.radians(21)
    top = stack(.1, .2, a, n=96, seed=12)
    sheet('top', paper_mat(image(page(17)[0], 'desk'), 'desk'), .1, .2, a + .004, lambda x, y: top + .002, 2, 2)
    bx, by = rot(-.05, -.55, a)
    marker(.1 + bx, .2 + by, top + .004, a - .09, 1.45, .12, br, 1.2)
    loose = paper_mat(image(page(88)[0], 'desk2'), 'desk2')
    sheet('loose', loose, -1.75, -1.55, math.radians(-17), lambda x, y: .008, 2, 2)
    camera((2.4, -4.4, 4.4), (-.12, -.45, .15), 70, 2.0, (.1 + bx, .2 + by, top))
    render('desk')

def plans():
    reset(); table(); br = brass()
    daylight(az=150, el=34, sun=4.0, offset=(-.5, .4))
    for i, (x, y, n, a) in enumerate(((-1.15, -2.5, 12, 9), (1.15, .1, 58, -6), (-.95, 2.9, 150, 7))):
        a = math.radians(a)
        top = stack(x, y, a, n=n, t=.0046, seed=20 + i)
        sheet('top', paper_mat(image(page(None, seed=60 + i)[0], f'plan{i}'), f'plan{i}'), x, y, a + .004, lambda px_, py, z=top: z + .002, 2, 2)
        if i == 1:
            bx, by = rot(-.02, .35, a); marker(x + bx, y + by, top + .004, a - .06, 1.3, .14, br, 1.25)
    camera((3.4, -13.0, 11.0), (.0, .25, .2), 72, 3.6, (1.15, .1, .25))
    render('plans')

def held_sheet():
    """One page hung from a brass clip: first in room light, then with the sun behind it."""
    reset()
    front, boxes = page(33)
    ImageDraw.Draw(front).rectangle((0, boxes['11.6'][-1][3] + 22, PW, PH - 160), fill=(250, 246, 236))     # lower half left blank
    back = Image.new('RGB', (PW, PH), (250, 246, 236)); d = ImageDraw.Draw(back)
    d.text((170, 1350), 'Schedule 7. Unrecovered investment', font=font(78, 700), fill=(10, 10, 14))
    rows = (('Ended in contract year', 'Customer pays'), ('Two', '£180,000'), ('Three', '£95,000'), ('Four or later', 'Nothing'))
    for k, (l, r) in enumerate(rows):
        y = 1490 + k * 150
        d.line((170, y, PW - 170, y), fill=(10, 10, 14), width=7)
        f = font(66, 700 if k == 0 else 500)
        d.text((195, y + 36), l, font=f, fill=(10, 10, 14)); d.text((PW - 195, y + 36), r, font=f, fill=(10, 10, 14), anchor='ra')
    d.line((170, 2090, PW - 170, 2090), fill=(10, 10, 14), width=7)
    back = back.transpose(Image.FLIP_LEFT_RIGHT)
    br = brass()
    def translucent(tex_f, tex_b):
        m = bpy.data.materials.new('held'); m.use_nodes = True
        t = m.node_tree; t.nodes.clear()
        out = t.nodes.new('ShaderNodeOutputMaterial'); add = t.nodes.new('ShaderNodeAddShader')
        b = t.nodes.new('ShaderNodeBsdfDiffuse'); tl = t.nodes.new('ShaderNodeBsdfTranslucent')
        f = t.nodes.new('ShaderNodeTexImage'); f.image = tex_f; g = t.nodes.new('ShaderNodeTexImage'); g.image = tex_b
        def scale(sock, k):
            n = t.nodes.new('ShaderNodeVectorMath'); n.operation = 'SCALE'; t.links.new(sock, n.inputs[0]); n.inputs['Scale'].default_value = k; return n.outputs[0]
        both = t.nodes.new('ShaderNodeVectorMath'); both.operation = 'MULTIPLY'
        dim = t.nodes.new('ShaderNodeMix'); dim.data_type = 'RGBA'; dim.inputs[0].default_value = .9
        dim.inputs[6].default_value = (1, 1, 1, 1); t.links.new(g.outputs[0], dim.inputs[7])
        dense = t.nodes.new('ShaderNodeGamma'); t.links.new(f.outputs[0], dense.inputs[0]); dense.inputs[1].default_value = 2.6   # ink on the front stays black
        t.links.new(dense.outputs[0], both.inputs[0]); t.links.new(dim.outputs[2], both.inputs[1])
        # cloudy fibre: thicker and thinner patches show only when lit from behind
        geo = t.nodes.new('ShaderNodeNewGeometry')
        def nz(s, lo, hi):
            n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = s; n.inputs['Detail'].default_value = 5
            t.links.new(geo.outputs['Position'], n.inputs['Vector'])
            r = t.nodes.new('ShaderNodeMapRange'); t.links.new(n.outputs[0], r.inputs[0])
            r.inputs[1].default_value = .3; r.inputs[2].default_value = .7; r.inputs[3].default_value = lo; r.inputs[4].default_value = hi
            return r.outputs[0]
        k = t.nodes.new('ShaderNodeMath'); k.operation = 'MULTIPLY'; t.links.new(nz(7, .88, 1.1), k.inputs[0]); t.links.new(nz(45, .92, 1.08), k.inputs[1])
        thin = t.nodes.new('ShaderNodeVectorMath'); thin.operation = 'SCALE'; t.links.new(both.outputs[0], thin.inputs[0]); t.links.new(k.outputs[0], thin.inputs['Scale'])
        t.links.new(scale(f.outputs[0], .5), b.inputs['Color']); t.links.new(scale(thin.outputs[0], .5), tl.inputs['Color'])
        t.links.new(b.outputs[0], add.inputs[0]); t.links.new(tl.outputs[0], add.inputs[1]); t.links.new(add.outputs[0], out.inputs[0])
        return m
    m = translucent(image(front, 'held-f'), image(back, 'held-b'))
    nx, ny = 90, 128
    verts, uvs, faces = [], [], []
    for j in range(ny + 1):
        for i in range(nx + 1):
            u, v = i / nx, j / ny
            hang = 1 - v
            y = .13 * hang ** 2 * math.sin(u * math.pi * .9 + .5) - .10 * hang ** 3 * (u - .5)
            verts.append(((u - .5) * 2 * W2, y, (v - .5) * 2 * H2)); uvs.append((u, v))
    for j in range(ny):
        for i in range(nx):
            q = j * (nx + 1) + i; faces.append((q, q + 1, q + nx + 2, q + nx + 1))
    mesh('held', verts, faces, m, True, uvs)
    # brass clip and rod
    def block(w, h, d, z, mm):
        o = outline(w, h, .04); n = len(o)
        v = [(x, -d, z + y) for x, y in o] + [(x, d, z + y) for x, y in o]
        f = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))]
        mesh('clip', v, f, mm, bevel=.015)
    block(.72, .2, .045, H2 - .02, br)
    lathe('pin', [(.001, 0), (.05, .002), (.058, .03), (.04, .05)], br, (0, -.047, H2 - .02), 64, tilt=(math.pi / 2, 0, 0))
    lathe('rod', [(.022, -4), (.022, 4)], br, (0, .06, H2 + .2), 48, tilt=(0, math.pi / 2, 0))
    for x in (-.24, .24):
        lathe('wire', [(.008, 0), (.008, .16)], br, (x, .02, H2 + .06), 16)
    wall = mat('wall', (.012, .045, .27), .9, bumps=((14, .5, .02), (90, .35, .004)), vary=.15, spec=.2)
    mesh('wall', [(-9, 2.2, -7), (9, 2.2, -7), (9, 2.2, 7), (-9, 2.2, 7)], [(0, 1, 2, 3)], wall)
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (.6, .72, 1, 1); bg.inputs[1].default_value = .35
    camera((.55, -8.4, .1), (.03, 0, .05), 96, 3.2, (0, 0, 0))
    room = area((-3.2, -3.0, 2.4), (0, 0, 0), 2.2, 62, (.92, .95, 1.0))
    bg.inputs[1].default_value = .22
    render('sheet-off')
    room.data.energy = 30
    # sun through a window behind the page
    area((.1, 1.3, -.1), (0, 0, -.1), 2.4, 135, (1.0, .84, .62), 3.0)
    area((-2.6, 1.0, 2.6), (.5, 2.2, -.5), .5, 130, (1.0, .80, .55), 3.0)
    render('sheet-lit')

SHOTS = {'hero': lambda: hero('hero'), 'hero-phone': lambda: hero('hero-phone'), 'sheet': held_sheet,
         'spread': lambda: spread('spread'), 'edge': lambda: edge('edge'), 'edge-phone': lambda: edge('edge-phone'),
         'loupe': lambda: lens_shot('loupe'), 'plans': plans, 'desk': lambda: desk('desk'),
         **{f'q{i}': (lambda i=i: answer(i)) for i in range(1, 6)}}
for key in (ONLY.split(',') if ONLY else SHOTS):
    SHOTS[key]()
