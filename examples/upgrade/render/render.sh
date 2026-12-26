#!/bin/sh
# Renders every picture, then makes the web files. PY is a Python with bpy, numpy and pillow.
set -e
cd "$(dirname "$0")"
PY=${PY:-/tmp/bpy/bin/python}
OUT=${1:-out}
[ -f "$OUT/hero.png" ] || $PY scene.py --shot hero --w 1600 --h 1000 --spp 72 --out "$OUT" >/dev/null
$PY scene.py --shot phone --w 780 --h 975 --spp 64 --out "$OUT" >/dev/null
$PY scene.py --shot nipple --w 1100 --h 1100 --spp 96 --out "$OUT" >/dev/null
$PY scene.py --shot bench --w 1800 --h 1200 --spp 72 --out "$OUT" >/dev/null
$PY scene.py --shot drive --w 1600 --h 1200 --spp 96 --out "$OUT" >/dev/null
$PY scene.py --shot hero --w 1600 --h 1000 --spp 40 --frames 24 --out "$OUT" >/dev/null
$PY scene.py --shot phone --w 780 --h 975 --spp 40 --frames 24 --out "$OUT" >/dev/null
$PY post.py "$OUT" ../after/img
