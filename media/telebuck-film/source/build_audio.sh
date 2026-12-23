#!/bin/bash
# Rebuilds the soundtrack: sound design + music bed (sfx.py), events, then the mix with the voice (kit/synth.py) -> score.wav.
set -e
/tmp/cb/bin/python sfx.py
python3 make_events.py
# each layer's switch and volume (edit.json)
g() { python3 -c "import json;c=json.load(open('edit.json'));print($2 * c.get('layers',{}).get('$1',True) * c.get('volume',{}).get('$1',1))"; }
VO_GAIN=$(g voice 1) MUSIC_WAV=music.wav MUSIC_GAIN=$(g music 0.55) EXTRA_GAIN=$(g effects 2.6) TAIL_FADE=2.5 /tmp/cb/bin/python kit/synth.py
