#!/bin/sh
# Renders a range of pictures in both shapes and grades them. Finished pictures are skipped.
#   ./render.sh 0 57            pictures 0 to 56    (PYTHON and RAW can be set)
set -e
PYTHON=${PYTHON:-python}; RAW=${RAW:-raw}
range=$(seq -s, "$1" $(($2 - 1)))
for shape in "d 1280 720" "m 576 1024"; do
  set -- $shape
  todo=""
  for f in $(echo "$range" | tr , ' '); do
    [ -f "$RAW/$1/f$(printf %03d "$f").meta.npy" ] || todo="$todo${todo:+,}$f"
  done
  [ -z "$todo" ] || "$PYTHON" scene.py --frames "$todo" --out "$RAW/$1" --w "$2" --h "$3" --spp 28
  "$PYTHON" grade.py "$RAW/$1" "frames/$1"
done
