#!/bin/bash
# voice takes -> timing, with every old line moved by whole frames.   ./retime.sh <old lines.json> [new keys]
set -e; P=/tmp/cb/bin/python; $P mkvo.py land > /dev/null; $P mkgap.py $1; $P mkvo.py land; $P words.py ${@:2} > /dev/null; $P mkcost.py > /dev/null
$P - $1 <<'P'
import json,sys
O={l["key"]:l for l in json.load(open(sys.argv[1]))["lines"]};N=json.load(open("vo/lines.json"))["lines"];bad=[(l["key"],round((l["at"]-O[l["key"]]["at"])/.04,3)) for l in N if l["key"] in O and abs((l["at"]-O[l["key"]]["at"])/.04-round((l["at"]-O[l["key"]]["at"])/.04))>.03]
print("lines not on whole frames:",bad);[print(l["key"],round(l["at"],2),round(l["dur"],2)) for l in N if l["key"] not in O]
P
