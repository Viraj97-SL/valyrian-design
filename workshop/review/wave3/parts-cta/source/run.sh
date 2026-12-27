# Blender sources of the pictures. From this folder:  ./run.sh door_s wall sign door-lit door-dark btn
# Renders into spr/<script>/. When all are made:  python conv.py   (crops the shadow veil, writes the WebP files)
#   book_s page-l page-r ribbon pen table      keys_s wall frame felt door hook key0 key1 key2 key3 btn
#   queue_s tiles dispenser ticket board btn   post_s door panel plate flap card
cd "$(dirname "$0")"; s=$1; shift; mkdir -p spr/$s
for w in "$@"; do /tmp/bpy/bin/python $s.py --out "$PWD/spr/$s" --what "$w" --spp ${SPP:-48}; done
