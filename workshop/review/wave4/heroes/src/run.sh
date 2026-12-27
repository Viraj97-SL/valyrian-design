#!/bin/sh
# Render every first screen. Usage: sh run.sh OUT_DIR
cd "$(dirname "$0")"
for mode in wide tall; do
  for f in paint cider boxes bench; do /tmp/bpy/bin/python $f.py "$1" $mode --spp 48 | grep '^rendered'; done
  /tmp/bpy/bin/python ferry.py "$1" $mode --spp 48 | grep '^rendered'
done
/tmp/bpy/bin/python ferry.py "$1" wide --time evening --spp 48 | grep '^rendered'
echo DONE
