#!/bin/sh
# The final film, resumable: a picture already in frames/ is not rendered again. Commits and pushes every batch.
#   sh render.sh preview    every tenth landscape picture and five portrait ones
#   sh render.sh all        everything else, landscape first
# PY is a Python with bpy, numpy and pillow.
set -e
cd "$(dirname "$0")"
PY=${PY:-/tmp/bpy/bin/python}

batch() {   # set(d|m) width height frame...
  s=$1; w=$2; h=$3; shift 3; todo=""
  for f in "$@"; do [ -f "$(printf 'frames/%s/f%03d.webp' "$s" "$f")" ] || todo="$todo${todo:+,}$f"; done
  [ -n "$todo" ] || return 0
  "$PY" scene.py --frames "$todo" --out "raw/$s" --w "$w" --h "$h" --spp 24 --thr .07 > "raw/$s.log" 2>&1
  grep FRAME "raw/$s.log" >> raw/times.txt
  "$PY" grade.py "raw/$s" "frames/$s" 78 --new > /dev/null
  git add "frames/$s"
  git commit -qm "First fold: frames ($s, up to $f)

Co-Authored-By: Claude <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01YX14Y4rTPKQueWSmXsFyFs"
  git push -q || echo "push failed, will try again with the next batch"
}

mkdir -p raw frames/d frames/m
if [ "$1" = preview ]; then
  batch d 1280 720 0 10 20 30 40 50 60 70 80 90 100 110 119
  batch m 576 1024 0 30 60 90 119
else
  for set in "d 1280 720" "m 576 1024"; do
    start=0
    while [ $start -lt 120 ]; do
      batch $set $(seq $start $((start+9))); start=$((start+10))
    done
  done
fi
echo done
