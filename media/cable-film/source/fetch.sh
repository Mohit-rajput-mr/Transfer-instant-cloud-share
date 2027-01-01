#!/bin/bash
# public data → the Earth textures (tex0-3.npy, patch.npy). about 3 minutes on a runner
set -e; cd "$(dirname "$0")"; mkdir -p dem/t dem/p tex
python - <<'P'
B='https://s3.amazonaws.com/elevation-tiles-prod/terrarium/'
open('dem/a.cfg','w').write('\n'.join([f'url="{B}6/{x}/{y}.png"\noutput="dem/t/6_{x}_{y}.png"' for x in range(64) for y in range(64)]+[f'url="{B}10/{x}/{y}.png"\noutput="dem/p/{x}_{y}.png"' for x in range(290,307) for y in range(385,407)]))
P
curl -sS -f --parallel --parallel-max 24 --retry 5 --retry-all-errors -K dem/a.cfg; [ "$(ls dem/t | wc -l)" = 4096 ] && [ "$(ls dem/p | wc -l)" = 374 ]
curl -sS -f --retry 5 --retry-all-errors -o tex/bm.jpg "https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-base/august/world.200408.3x21600x10800.jpg"
python dem.py; python bake.py
