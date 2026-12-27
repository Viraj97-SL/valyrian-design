#!/bin/sh
# Renders both sets. Finished pictures are skipped, so it can be run again after a stop.
#   sh render.sh first     every tenth picture, to check noise and jumps
#   sh render.sh           all of them
#   sh render.sh 0 39      a run of them, to commit in batches
cd "$(dirname "$0")"
PY=${PY:-python3}
if [ "$1" = first ]; then D="0,10,20,30,40,50,60,70,80,90,100,110,119"; M=$D
else D=$(seq -s, ${1:-0} ${2:-119}); M=$D; fi
$PY scene.py --frames "$D" --skip --w 1280 --h 720 --spp 48 --thr .02 --out raw/d
$PY scene.py --frames "$M" --skip --w 576 --h 1024 --spp 48 --thr .02 --out raw/m
$PY grade.py raw/d frames/d 84
$PY grade.py raw/m frames/m 84
