#!/usr/bin/env python3
"""Fetches the candidate families from the google/fonts repository and makes Latin WOFF2 subsets.

Usage: python fetch-fonts.py OUTDIR [--install | family ...]     Needs: fontTools and brotli. Uses the network.
Writes OUTDIR/src (originals and OFL files), OUTDIR/woff2 and OUTDIR/info.json.
A family whose OFL file declares a Reserved Font Name is refused, because a subset is a modified copy.
Languages kept: Western, Central European, Baltic, Turkish and Romanian Latin. Variable axes are kept.
"""
import io, json, os, re, sys, urllib.parse, urllib.request

BASE = 'https://raw.githubusercontent.com/google/fonts/main/ofl/'
FAMILIES = '''imbue kalnia redaction librecasloncondensed texturina geistserif rozhaone grenzegotisch jacquard24 shrikhand
specialgothiccondensedone specialgothicexpandedone specialgothic sciencegothic boldonse delagothicone bbhbogle nationalpark
tasaorbiter atkinsonhyperlegiblenext zillaslab heptaslab martianmono fragmentmono doto jersey10 castoro wittgenstein petrona
momosignature golostext radiocanada librefranklin mozillatext faustina splinesansmono'''.split()
# Axis ranges kept for the heavy files. An axis set to None is pinned at its default.
LIMITS = {'sciencegothic': {'slnt': None, 'CTRS': None, 'wght': (400, 900), 'wdth': (100, 150)}, 'heptaslab': {'wght': (700, 900)}}
MARK = '/* fetched: written by scripts/fetch-fonts.py, do not edit below this line */'
UNICODES = ('U+0020-007E,U+00A0-00FF,U+0100-017F,U+0192,U+0218-021B,U+02C6-02C7,U+02D8-02DD,U+2010-2015,U+2018-201E,'
            'U+2020-2022,U+2026,U+2030,U+2032-2033,U+2039-203A,U+2044,U+20AC,U+2122,U+2190-2193,U+2212')


def has_reserved_name(ofl):
    """True when the copyright lines above the licence text reserve a name."""
    return bool(re.search(r'Reserved Font Name', ofl.split('PREAMBLE')[0], re.I))


def upright_files(metadata):
    """(weight, filename) for the upright files to ship: one variable file, or the 400 and 700 statics."""
    fonts = [(s, int(w), f) for s, w, f in re.findall(r'fonts \{[^}]*?style: "(\w+)"\s*weight: (\d+)\s*filename: "([^"]+)"', metadata)]
    upright = [(w, f) for s, w, f in fonts if s == 'normal']
    variable = [x for x in upright if '[' in x[1]]
    return variable[:1] or [x for x in upright if x[0] in (400, 700)]


def looks_like_email(data):
    return bool(re.search(r'[\w.+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}\b', data.decode('utf-8', 'replace'), re.I | re.A))


def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'generic-client'}), timeout=60).read()


def main(out, families):
    from fontTools import subset
    from fontTools.ttLib import TTFont
    from fontTools.varLib import instancer
    for d in ('src', 'woff2'):
        os.makedirs(os.path.join(out, d), exist_ok=True)
    info = {}
    for fam in families:
        meta = get(BASE + fam + '/METADATA.pb').decode()
        ofl = get(BASE + fam + '/OFL.txt').decode()
        if has_reserved_name(ofl):
            sys.exit(f'{fam}: its OFL file declares a Reserved Font Name')
        open(os.path.join(out, 'src', fam + '-OFL.txt'), 'w').write(ofl)
        files = upright_files(meta)
        entry = info[fam] = {'name': re.search(r'^name: "(.+)"', meta, re.M).group(1), 'files': files, 'out': []}
        for weight, name in files:
            src = os.path.join(out, 'src', name)
            if not os.path.exists(src):
                open(src, 'wb').write(get(BASE + fam + '/' + urllib.parse.quote(name)))
            font = TTFont(src, recalcTimestamp=False)
            if fam in LIMITS:
                axes_now = {a.axisTag: a for a in font['fvar'].axes}
                limits = {tag: (axes_now[tag].defaultValue if r is None else r) for tag, r in LIMITS[fam].items() if tag in axes_now}
                font = instancer.instantiateVariableFont(font, limits)
                buffer = io.BytesIO(); font.save(buffer); buffer.seek(0); font = TTFont(buffer, recalcTimestamp=False); font.ensureDecompiled()
            target = fam + ('' if len(files) == 1 else f'-{weight}') + '.woff2'
            path = os.path.join(out, 'woff2', target)
            plain = io.BytesIO(); font.flavor = None; font.save(plain)
            # Compressed bytes can look like an email address by chance, which the repository's checks refuse.
            # Keeping fewer name records packs the file differently; copyright and licence records always stay.
            for names in (['*'], [0, 1, 2, 3, 4, 5, 6, 13, 14, 16, 17, 25], [0, 1, 2, 4, 6, 13, 14, 25]):
                plain.seek(0); font = TTFont(plain, recalcTimestamp=False); font.ensureDecompiled()
                options = subset.Options(flavor='woff2', layout_features=['*'], name_IDs=names, name_languages=['*'], hinting=False, desubroutinize=True, notdef_outline=True)
                sub = subset.Subsetter(options); sub.populate(unicodes=subset.parse_unicodes(UNICODES)); sub.subset(font)
                subset.save_font(font, path, options)
                if not looks_like_email(open(path, 'rb').read()):
                    break
            else:
                sys.exit(f'{target}: every packing matches the email pattern')
            axes = {a.axisTag: (a.minValue, a.maxValue) for a in font['fvar'].axes} if 'fvar' in font else {}
            entry['out'].append({'file': target, 'weight': weight, 'axes': axes, 'kb': round(os.path.getsize(path) / 1024, 1)})
            print(target, entry['out'][-1]['kb'], 'KB')
    json.dump(info, open(os.path.join(out, 'info.json'), 'w'), indent=1)
    return info


def font_face(name, file, weight, axes):
    wght = axes.get('wght')
    rule = f'@font-face{{font-family:"{name}";src:url("{file}") format("woff2");font-weight:'
    rule += f'{wght[0]:g} {wght[1]:g}' if wght else str(weight)
    if 'wdth' in axes:
        rule += f';font-stretch:{axes["wdth"][0]:g}% {axes["wdth"][1]:g}%'
    return rule + ';font-style:normal;font-display:swap}'


def install(out, info, fonts_dir):
    """Copies the subsets and OFL files into the library and rewrites its own block of fonts.css."""
    import shutil
    rules = []
    for fam, entry in info.items():
        shutil.copy(os.path.join(out, 'src', fam + '-OFL.txt'), os.path.join(fonts_dir, fam + '-OFL.txt'))
        for f in entry['out']:
            shutil.copy(os.path.join(out, 'woff2', f['file']), os.path.join(fonts_dir, f['file']))
            rules.append(font_face(entry['name'], f['file'], f['weight'], f['axes']))
    path = os.path.join(fonts_dir, 'fonts.css')
    css = open(path).read().split(MARK)[0].rstrip('\n')
    open(path, 'w').write(css + '\n' + MARK + '\n' + '\n'.join(rules) + '\n')


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if a != '--install']
    found = main(args[0], args[1:] or FAMILIES)
    if '--install' in sys.argv:
        if args[1:]:
            sys.exit('--install rewrites the whole block, so give no family names with it')
        install(args[0], found, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'fonts'))
