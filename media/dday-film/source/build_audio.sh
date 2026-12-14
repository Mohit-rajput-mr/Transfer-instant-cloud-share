#!/bin/bash
# Rebuilds the soundtrack: cues from the picture, sound design, events, mix (voice from vo/, music bed from kit/synth.py).
set -e
node dump_cues.cjs
/tmp/cb/bin/python sfx.py
python3 make_events.py
MUSIC_WAV=music.wav MUSIC_GAIN=0.55 EXTRA_GAIN=1.0 TAIL_FADE=2.5 /tmp/cb/bin/python kit/synth.py
