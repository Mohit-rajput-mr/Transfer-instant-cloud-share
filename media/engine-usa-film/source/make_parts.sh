#!/usr/bin/env bash
# owner v9: the engine film in two parts. Each part folder is a self-contained film (the render farm checks out one folder):
# copies of the shared code + photos, its own part.json, vo/lines.json, sync.json and score.wav (OUT=../partN python3 pistonsound.py)
set -e; cd "$(dirname "$0")"
for p in 1 2; do D=../part$p; mkdir -p $D/vo $D/sounds
  cp story.js engines.js film.html $D/; rm -rf "${D:?}/cars"; cp -r cars $D/cars; cp sounds/hud.json $D/sounds/; ln -sfn ../../kit $D/kit
  [ -f $D/vo/lines.json ] || cp vo/lines.json $D/vo/lines.json
done
