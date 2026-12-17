#!/bin/bash
# Rebuilds the soundtrack: sound design + music bed (sfx.py), events, then the mix with the voice (kit/synth.py) -> score.wav.
set -e
/tmp/cb/bin/python sfx.py
python3 make_events.py
MUSIC_WAV=music.wav MUSIC_GAIN=0.55 EXTRA_GAIN=2.6 TAIL_FADE=2.5 /tmp/cb/bin/python kit/synth.py
