#!/bin/bash
# Rebuilds the whole soundtrack from the takes in vo/: positions, word stamps, cues from the picture, sound design, mix.
set -e
/tmp/cb/bin/python retime.py
/tmp/cb/bin/python words.py
node dump_theta.cjs
python3 sfx.py
python3 make_events.py
# the bed drops out under the can's boom, "Spark!" and the firing order, so the bangs carry those moments
OFF=$(python3 -c "
import json; L={l['key']:l for l in json.load(open('vo/lines.json'))['lines']}; W=json.load(open('vo/words.json'))
w=lambda k,x,n=0:[a for a in W[k] if a[0].strip(',.!').lower()==x][n][1]+L[k]['at']
b=w('can','boom'); s=L['s3']['at']; o=w('four','one',1)
print(f'{b-1.1:.2f}:{b+4.4:.2f},{s-0.7:.2f}:{s+1.1:.2f},{o-0.4:.2f}:{o+2.2:.2f}')")
echo "music off: $OFF"
MUSIC_GAIN=0.6 MUSIC_OFF="$OFF" TAIL_FADE=2 python3 kit/synth.py
