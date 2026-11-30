#!/bin/bash
# Resumable full render: node workers render missing frames (render.cjs skips existing PNGs), then encode to .part.mp4 and move.
# usage: bash render_all.sh port|land
set -e; cd "$(dirname "$0")"
FMT=$1; OUT=/tmp/gv2_$FMT; mkdir -p $OUT; W=${W:-6}
TOT=$(python3 -c "import json;print(round(json.load(open('vo/lines.json'))['duration']*30))")
AR=""; [ "$FMT" = land ] && AR=land
for i in $(seq 0 $((W-1))); do a=$((TOT*i/W)); b=$((TOT*(i+1)/W)); AR=$AR RS=${RS:-0.75} node kit/render.cjs $a $b $OUT > $OUT.w$i.log 2>&1 & done; wait
N=$(ls $OUT | wc -l); echo "frames $N / $TOT"; [ $N -ge $TOT ] || exit 1
NAME=OrbiTransfer-gotthard-v2-$([ "$FMT" = land ] && echo 16x9 || echo 9x16)
ffmpeg -y -loglevel error -framerate 30 -i $OUT/%05d.png -i score.wav -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -c:a aac -b:a 192k -shortest -movflags +faststart ../$NAME.part.mp4
mv ../$NAME.part.mp4 ../$NAME.mp4; echo "done ../$NAME.mp4"
