#!/bin/bash
# Rebuilds the soundtrack: cues from the picture, sound design, events, mix (voice from vo/, music bed from kit/synth.py).
set -e
node dump_cues.cjs
/tmp/cb/bin/python sfx.py
python3 make_events.py
MUSIC_GAIN=0.5 EXTRA_GAIN=0.9 TAIL_FADE=2 /tmp/cb/bin/python kit/synth.py
