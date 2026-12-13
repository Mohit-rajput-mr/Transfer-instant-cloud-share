#!/bin/bash
# Rebuilds the soundtrack from the takes in vo/: positions, word stamps, cues from the picture, sound design, mix.
set -e
# retime.py and words.py already ran for these takes (vo/lines.json, vo/words.json)
# /tmp/cb/bin/python retime.py
# /tmp/cb/bin/python words.py
node dump_cues.cjs
/tmp/cb/bin/python sfx.py
python3 make_events.py
MUSIC_GAIN=0.5 EXTRA_GAIN=0.8 TAIL_FADE=2 /tmp/cb/bin/python kit/synth.py
