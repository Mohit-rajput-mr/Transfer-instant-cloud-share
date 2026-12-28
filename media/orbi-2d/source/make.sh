#!/bin/bash
# bash make.sh out.mp4 : the whole film on this machine: 4 parts at once, then the sound
cd "$(dirname "$0")"; O=$1; T=$(mktemp -d); PY=/tmp/cb/bin/python; N=$($PY -c "import film; print(int(film.END*24))"); for i in 0 1 2 3; do $PY film.py seg $((N*i/4)) $((N*(i+1)/4)) $T/$i.mp4 & done; $PY sound.py; wait
for i in 0 1 2 3; do echo "file '$T/$i.mp4'"; done > $T/l.txt; ffmpeg -v error -y -f concat -safe 0 -i $T/l.txt -i score.wav -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart $O; rm -r "$T"; echo "$N frames"
