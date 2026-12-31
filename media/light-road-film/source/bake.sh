#!/bin/bash
# source data → packed map (pk_*.npy, head.npy, clock.json)
set -e; cd "$(dirname "$0")"
python route.py; python clock2.py
python bake.py land 0 1 2 3 4 5 6 7 8; python bake.py land 9 10 11 12 13; python bake.py bld; python bake.py roads 0 1 2 3 4 5 6 7 8; python bake.py roads 9; python bake.py roads 11; python mips.py; python pack.py
python - <<'P'
import json; c=json.load(open('clock.json')); m=sum(i[5] for i in c); print('check', len(c), round(m), c[-1][2]); assert len(c)==3144 and abs(m-6861733)<2000 and abs(c[-1][2]-53.219)<.05
P
