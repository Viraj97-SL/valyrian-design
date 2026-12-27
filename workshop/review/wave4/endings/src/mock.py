"""Stage 1 mock: live HTML words over each render, then one screenshot. usage: mock.py <renders dir> <out dir>"""
import json, sys, os, subprocess, shutil, base64
R, O = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = os.path.abspath(os.path.join(HERE, '../../../../../plugins/valyrian-design/skills/design-library/fonts'))
fams = 'fraunces dmsans gloock geistmono bricolagegrotesque fragmentmono bigshoulders figtree atkinsonhyperlegiblenext archivo cormorantgaramond familjengrotesk'.split()
FACE = ''.join(f"@font-face{{font-family:{f};src:url(file://{FONTS}/{f}.woff2);font-weight:100 900}}" for f in fams)
BASE = FACE + """*{box-sizing:border-box;margin:0}body{overflow:hidden;font-family:figtree}main{position:relative;width:100vw;height:100vh}
img{position:absolute;inset:0;width:100%;height:100%}div.a{position:absolute}a{color:inherit}ul{list-style:none;padding:0}h1,h2{hyphens:manual;font-weight:600}
button,input{font:inherit;border:0;border-radius:6px;padding:11px 16px}"""

def page(name, P):
    k = f"{name}-{'p' if P else 'l'}"
    A = json.load(open(f'{R}/{k}.json'))
    W, H = (390, 844) if P else (1440, 900)
    x = lambda n: A[n][0] * W
    y = lambda n: A[n][1] * H
    out = []
    def at(l, t, html, w=None, style='', anchor=''):
        tr = {'': '', 'c': 'transform:translate(-50%,-50%);text-align:center;', 'r': 'transform:translate(-100%,-50%);text-align:right;', 'm': 'transform:translateY(-50%);'}[anchor]
        out.append(f'<div class="a" style="left:{l:.1f}px;top:{t:.1f}px;{f"width:{w:.0f}px;" if w else ""}{tr}{style}">{html}</div>')
    css = ''
    if name == 'week':
        css = "body{color:#f6ead6;font-family:dmsans}h1{font-family:fraunces;line-height:1.02}a{text-underline-offset:3px}"
        at(24 if P else 88, 44 if P else 196, f'<p style="font-size:13px;letter-spacing:.14em">NETTLE &amp; RYE BAKERY (SAMPLE)</p><h1 style="font-size:{46 if P else 68}px;margin:14px 0">Open now,<br>until 17:00</h1><p style="font-size:{15 if P else 18}px;line-height:1.55">Thursday, 14:20. The red thread is the time.<br>Where it crosses brass, the door is open.</p>', 342 if P else 440)
        for i, d in enumerate('Monday Tuesday Wednesday Thursday Friday Saturday Sunday'.split()):
            at(x(f'day{i}'), y(f'day{i}'), d[:3] if P else d, style=f'font-size:{12 if P else 16}px;{"font-weight:700;" if i == 3 else ""}', anchor='r')
        for h in (8, 11, 14, 17, 20): at(x(f'h{h}'), y(f'h{h}'), f'{h:02d}', style=f'font-size:{12 if P else 14}px', anchor='c')
        at(x('day6'), y('day6') + (30 if P else 34), 'Monday closed. Sample hours.', style=f'font-size:{12 if P else 14}px;margin-left:{-28 if P else -70}px')
        at(24 if P else 88, H - (170 if P else 190), '<ul style="line-height:2;font-size:15px"><li>3 Sample Lane, Harbour Town</li><li><a href="#">01632 960482</a></li><li><a href="#">hello@example.org</a></li><li><a href="#">Bread list</a> &nbsp; <a href="#">Allergens</a> &nbsp; <a href="#">Privacy</a></li></ul>', 342)
    if name == 'tide':
        css = "body{font-family:figtree;color:#16262f}h2{font-family:familjengrotesk;line-height:1}table{width:100%;border-collapse:collapse;font-variant-numeric:lining-nums}td,th{padding:6px 0;border-bottom:1px solid #16262f33;text-align:left}td+td,th+th{text-align:right}"
        l, t, r, b = x('tl'), y('tl'), x('br'), y('br'); pad = 18 if P else 48
        rows = [('Low', '03:12', '0.9 m'), ('High', '09:28', '4.6 m'), ('Low', '15:40', '1.1 m'), ('High', '21:55', '4.4 m')]
        tr = ''.join(f'<tr><td>{a}</td><td>{b_}</td><td>{c}</td></tr>' for a, b_, c in rows)
        at(l + pad, t + (20 if P else 34), f'<p style="font-size:{11 if P else 13}px;letter-spacing:.14em">SALT STEPS SWIM CLUB (SAMPLE)</p><h2 style="font-size:{27 if P else 46}px;margin:10px 0 {10 if P else 18}px">{"Rising. 1.6 m at 16:40" if not P else "Rising. 1.6 m<br>at 16:40"}</h2><table style="font-size:{14 if P else 18}px"><tr><th>Today</th><th>Time</th><th>Height</th></tr>{tr}</table><p style="font-size:{11 if P else 14}px;margin-top:12px;line-height:1.5">Sample figures, not a tide prediction. Do not plan a swim by them.</p>', r - l - 2 * pad)
        for m in range(0, 6):
            if m >= 2 and y(f'm{m}') > 10: at(x(f'm{m}') + (6 if P else 12), y(f'm{m}'), f'{m} m' if m else '', style=f'color:#121416;font:700 {10 if P else 17}px familjengrotesk', anchor='m')
        at(24 if P else 88, H - (88 if P else 62), f'<p style="font-size:14px;color:#fff;text-shadow:0 1px 4px #000;line-height:2"><a href="#">Join a swim</a> &nbsp; <a href="#">Water safety</a> &nbsp; <a href="#">Tide source</a> &nbsp; <a href="#">Contact</a></p>')
    if name == 'colophon':
        css = "body{color:#1d1f22}h2{font-family:gloock;font-weight:400;line-height:1.02}.m{font-family:geistmono}"
        at(24 if P else 88, 40 if P else 200, f'<h2 style="font-size:{42 if P else 66}px">How this<br>site was made</h2><p style="font-size:{15 if P else 18}px;line-height:1.6;margin-top:18px">Set in Gloock and Figtree, both under the Open Font License. Five inks, no more. No trackers, no cookies. Last changed 27 December 2026.</p><p style="margin-top:16px;font-size:15px"><a href="#">Source</a> &nbsp; <a href="#">Accessibility</a> &nbsp; <a href="#">Write to us</a></p>', 342 if P else 480)
        for i, (n, h) in enumerate([('Harbour', '#22345C'), ('Kiln', '#B4432B'), ('Barley', '#D79A2B'), ('Fern', '#3F6B52'), ('Oat', '#E9D9C3')]):
            at(x(f'c{i}'), y(f'c{i}'), f'<p style="font:400 {15 if P else 19}px gloock">{n}</p><p class="m" style="font-size:{11 if P else 13}px">{h}</p>')
        at(24 if P else 88, H - 52, '<p class="m" style="font-size:12px">Sample colophon. Each card is a button that copies its ink.</p>')
    if name == 'signpost':
        css = "body{font-family:bricolagegrotesque;color:#17211f}h1{line-height:1;font-weight:700}"
        at(24 if P else 88, 36 if P else 210, f'<p style="font-size:14px">Page not found: <span style="font-family:fragmentmono">/pricng</span></p><h1 style="font-size:{44 if P else 70}px;margin:14px 0">This path<br>goes nowhere.</h1><p style="font-size:{16 if P else 19}px;line-height:1.55">The signpost shows the three pages closest to the address you typed.</p>', 342 if P else 470)
        for i, t in enumerate(['Prices', 'Printing', 'Projects']):
            at((x(f'arm{i}l') + x(f'arm{i}r')) / 2, y(f'arm{i}l'), f'<a href="#" style="text-decoration:none">{t}</a>', style=f'color:#f4efe2;font-weight:600;font-size:{19 if P else 30}px;white-space:nowrap', anchor='c')
        at(24 if P else 88, H - (150 if P else 190), '<div style="color:#fff;text-shadow:0 1px 4px #000"><p style="font-size:15px;margin-bottom:8px">Or search the whole site</p><p style="display:flex;gap:8px"><input value="pricing" aria-label="Search" style="flex:1;min-width:0"><button style="background:#27383a;color:#fff">Search</button></p><p style="margin-top:12px;font-size:15px"><a href="#">Back to the last page</a> &nbsp; <a href="#">Home</a></p></div>', 342 if P else 420)
    if name == 'letter':
        css = "body{font-family:figtree;color:#2a2520}.t{font-family:fragmentmono}input::placeholder{color:#555}h1{font-family:fragmentmono;font-weight:400}"
        ax, ay, aw = x('addr'), y('addr'), x('addr_r') - x('addr')
        at(ax, ay - (34 if P else 70), f'<p class="t" style="font-size:{12 if P else 17}px;line-height:1.7">To the page at</p><h1 style="font-size:{19 if P else 40}px;line-height:1.4">example.org<br>/autum-menu</h1>', aw)
        at(x('nk'), y('nk') + (-6 if P else 18), f'<p style="font:800 {16 if P else 33}px bigshoulders;letter-spacing:.08em;color:#a5301f;border:{2 if P else 4}px solid #a5301f;padding:{3 if P else 8}px {7 if P else 18}px;transform:rotate(-7deg);mix-blend-mode:multiply;opacity:.9;white-space:nowrap">NOT KNOWN AT<br>THIS ADDRESS</p>', anchor='c')
        at(x('stamp'), y('stamp'), '404', style=f'font:800 {14 if P else 24}px bigshoulders;color:#f3efe4', anchor='c')
        l, t, r, b = x('lab_tl'), y('lab_tl'), x('lab_br'), y('lab_br')
        at(l + 22, t + (16 if P else 34), f'<p class="t" style="font-size:{11 if P else 14}px">REDIRECT TO</p><p style="font:600 {24 if P else 38}px figtree;margin:6px 0"><a href="#">Autumn menu</a></p><p style="font-size:{13 if P else 17}px;line-height:1.7">Also close: <a href="#">All menus</a>, <a href="#">Book a table</a></p>', r - l - 44)
        at(24 if P else 88, 36 if P else 60, f'<p style="color:#fff;font-size:{24 if P else 30}px;font-weight:600">That page has moved, or never was.</p>', 340 if P else 800)
        at(24 if P else 88, H - (112 if P else 92), '<p style="display:flex;gap:8px"><input value="menu" aria-label="Search" style="flex:1;min-width:0"><button style="background:#f2d45c">Search the site</button></p><p style="margin-top:10px;color:#fff;font-size:14px"><a href="#">Home</a> &nbsp; <a href="#">Back</a></p>', 342 if P else 460)
    if name == 'sheet':
        css = "body{font-family:atkinsonhyperlegiblenext;color:#17324a}h2{font-weight:700;line-height:1.08}input{border-radius:0;border-bottom:2px solid #17324a;background:transparent;padding:8px 0}input::placeholder{color:#47596b}button{background:#17324a;color:#fff;font-weight:700}"
        l, t, r, b = x('tl'), y('tl'), x('br'), y('br'); pad = 28 if P else 90
        at(l + pad, t + (34 if P else 110), f'<p style="font-size:{13 if P else 15}px">Projects: none yet</p><h2 style="font-size:{34 if P else 58}px;margin:10px 0 {12 if P else 20}px">Name your<br>first project</h2><p style="font-size:{15 if P else 19}px;line-height:1.55">A name is all it needs today. You can change it later.</p><p style="margin-top:{22 if P else 38}px"><input placeholder="For example: Kitchen rebuild" aria-label="Project name" style="width:100%;font-size:{16 if P else 24}px"></p><p style="margin-top:20px"><button style="font-size:{16 if P else 18}px">Start project</button></p><p style="margin-top:18px;font-size:{14 if P else 16}px"><a href="#">Look at a finished sample instead</a></p>', min(r - l - 2 * pad, 560))
    if name == 'rail':
        css = "body{font-family:archivo;color:#2b1a08}h2{line-height:1.02;font-weight:750;font-stretch:112%}.m{font-family:geistmono}button{background:#2b1a08;color:#fff;font-weight:600}"
        at(24 if P else 88, 34 if P else 220, f'<p style="font-size:14px;font-weight:600">Orders</p><h2 style="font-size:{34 if P else 60}px;margin:10px 0 {10 if P else 18}px">The rail<br>is clear.</h2><p style="font-size:{15 if P else 19}px;line-height:1.55">New orders hang here. Send a test one to see how it arrives, prints and clears.</p>' + ('' if P else '<p style="margin-top:30px"><button style="font-size:18px">Send a test order</button></p><p style="margin-top:16px"><a href="#">Connect your till</a></p>'), 342 if P else 440)
        l, t, r, b = x('tl'), y('tl'), x('tr'), y('br')
        li = ''.join(f'<li style="display:flex;justify-content:space-between;padding:7px 0;border-bottom:1px dashed #0003"><span>{a}</span><span>{c}</span></li>' for a, c in [('1 x Leek tart', '7.50'), ('2 x Flat white', '6.80')])
        at(l + 20, t + (26 if P else 44), f'<p class="m" style="font-size:{12 if P else 15}px">TEST ORDER (not real)<br>Table 4, 12:30</p><ul class="m" style="font-size:{13 if P else 17}px;margin-top:18px">{li}</ul><p class="m" style="font-size:{13 if P else 17}px;margin-top:12px;font-weight:700">Total 14.30</p>', r - l - 40)
        if P: at(24, H - 190, '<p><button style="width:100%">Send a test order</button></p><p style="margin-top:14px;text-align:center"><a href="#">Connect your till</a></p>', 342)
    if name == 'album':
        css = "body{color:#241f18}h2{font-family:cormorantgaramond;font-weight:600;line-height:.98}button{background:#1c1b1c;color:#f6efe0}"
        l, t, r, b = x('tl'), y('tl'), x('br'), y('br')
        at((l + r) / 2, (t + b) / 2, f'<p style="font:600 {26 if P else 38}px cormorantgaramond">Drop a photograph here</p><p style="font-size:{13 if P else 15}px;margin:8px 0 16px">or paste one, or</p><p><button>Choose photographs</button></p>', r - l - 30, anchor='c')
        at(24 if P else 88, 46 if P else 220, f'<h2 style="font-size:{52 if P else 84}px">An album<br>waiting</h2><p style="font-size:{15 if P else 19}px;line-height:1.6;margin-top:18px">The first picture becomes the cover. Nothing leaves your device until you press Share.</p>', 342 if P else 420)
    if name == 'wetpaint':
        css = "body{font-family:figtree;color:#13234d}h1{font-family:bigshoulders;font-weight:900;line-height:.9;letter-spacing:.01em}"
        l, t, r, b = x('tl'), y('tl'), x('br'), y('br')
        at((l + r) / 2, (t + b) / 2, f'<h1 style="font-size:{52 if P else 90}px">WET PAINT</h1><p style="font-size:{17 if P else 24}px;font-weight:700;margin-top:8px">Back at 15:00, in 40 minutes</p><p style="font-size:{13 if P else 16}px;line-height:1.5;margin-top:8px">We are updating the site. Orders already placed are safe.</p>', r - l - 30, anchor='c')
        box = 'background:#f4f0e6;border-radius:10px;padding:14px 18px;'
        at(16 if P else 88, H - (128 if P else 132), f'<div style="{box}font-size:15px;line-height:1.7"><b>Still working:</b> phone <a href="#">01632 960771</a>,<br>email <a href="#">help@example.org</a>. Sample page.</div>', 358 if P else 440)
    html = f'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>{BASE}{css}</style><main><img src="{k}.png" alt="">{"".join(out)}</main>'
    open(f'{R}/{k}.html', 'w').write(html)
    return k

names = 'week tide colophon signpost letter sheet rail album wetpaint'.split()
for n in names:
    page(n, False); page(n, True)
open(f'{R}/shoot.js', 'w').write("""const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const [R,O,...N]=process.argv.slice(2);
for(const n of N)for(const p of ['l','p']){const g=await b.newPage({viewport:p=='l'?{width:1440,height:900}:{width:390,height:844},deviceScaleFactor:p=='l'?1:2});
await g.goto(`file://${R}/${n}-${p}.html`);await g.evaluate(()=>document.fonts.ready);await g.waitForTimeout(500);await g.screenshot({path:`${O}/${n}-${p}.png`});await g.close()}await b.close()})();""")
os.makedirs(f'{R}/shots', exist_ok=True)
env = dict(os.environ, NODE_PATH=subprocess.check_output(['npm', 'root', '-g'], text=True).strip())
subprocess.run(['node', f'{R}/shoot.js', R, f'{R}/shots', *names], check=True, env=env)
from PIL import Image
os.makedirs(O, exist_ok=True)
for n in names:
    for p, label in (('l', '1440'), ('p', '390')):
        im = Image.open(f'{R}/shots/{n}-{p}.png').convert('RGB')
        for q in (86, 80, 72, 64, 56):
            f = f'{O}/{n}-{label}.webp'; im.save(f, quality=q, method=6)
            if os.path.getsize(f) < 195000: break
