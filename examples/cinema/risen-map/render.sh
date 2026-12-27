#!/bin/sh
# Render what is missing, then grade. Safe to stop and run again: finished pictures are skipped.
#   PY=/path/to/python sh render.sh d 0:30      landscape, frames 0 to 29       sh render.sh m all      portrait
set -e
PY=${PY:-python}
case $1 in d) W=1280; H=720;; m) W=576; H=1024;; *) echo "d or m"; exit 2;; esac
$PY scene.py --frames "$2" --out raw/$1 --w $W --h $H --spp 12 --thr .06
$PY grade.py raw/$1 frames/$1 80
