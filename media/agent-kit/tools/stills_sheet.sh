#!/usr/bin/env bash
# Render stills at given times (seconds) and tile them: run inside a film's source folder.
#   bash ../../tools/stills_sheet.sh 2,9,20,45 /tmp/st      (env: FPS=30|55, RS=0.5, AR=port)
set -e; T=$1; O=${2:-/tmp/stills}; rm -rf "${O:?}"; AR=${AR:-port} FPS=${FPS:-30} RS=${RS:-0.5} node kit/render.cjs still "$T" "$O"
python3 - "$O" <<'P'
import sys, glob; from PIL import Image
fs = sorted(glob.glob(sys.argv[1] + "/*.png")); ims = [Image.open(f).convert("RGB").resize((360, 640)) for f in fs]; c = min(6, len(ims)); r = (len(ims) + c - 1) // c
S = Image.new("RGB", (c * 360, r * 640)); [S.paste(im, ((i % c) * 360, (i // c) * 640)) for i, im in enumerate(ims)]; S.save(sys.argv[1] + "/sheet.jpg", quality=88); print(sys.argv[1] + "/sheet.jpg")
P
