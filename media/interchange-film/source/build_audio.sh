#!/bin/bash
# Rebuilds the soundtrack from the takes in vo/: positions, word stamps, cues from the picture, sound design, mix.
set -e
/tmp/cb/bin/python retime.py
/tmp/cb/bin/python words.py
node dump_cues.cjs
/tmp/cb/bin/python sfx.py
python3 make_events.py
# the bed drops out under the switch close-up, so the snaps carry the moment
OFF=$(python3 -c "
import json; L={l['key']:l for l in json.load(open('vo/lines.json'))['lines']}
print(f\"{L['click']['at']+2.5:.2f}:{L['click']['at']+L['click']['dur']+0.3:.2f}\")")
echo "music off: $OFF"
MUSIC_GAIN=0.6 MUSIC_OFF="$OFF" TAIL_FADE=2 python3 kit/synth.py
