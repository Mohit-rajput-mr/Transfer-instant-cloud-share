#!/bin/bash
# all cloudscapes of the film (about 3 minutes each on 2 cores); kept in pano/ in the repo so the render farm need not bake them
P=${P:-/tmp/cb/bin/python}; W=${W:-8192}
b() { [ -s assets/pano/$1.jpg ] || $P clouds.py $1 $2 $3 $W $4 $5 $6; }
b day 12 28 .03 1 day; b gold 12 9 .08 2 gold; b night 12 40 .12 3 night; b d5 5.6 28 .03 1 day; b d8 8.6 28 .03 1 day; b high 20 28 .05 4 day
