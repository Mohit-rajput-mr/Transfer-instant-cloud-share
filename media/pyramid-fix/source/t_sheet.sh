#!/bin/bash
# contact-sheet stills: t_sheet.sh <jobs> <rs> <samples> key@u ...   (splits the list over <jobs> parallel Blender runs)
D=/tmp/claude-0/s/755306860853/scratchpad/pyr; J=$1; RS=$2; SM=$3; shift 3; A=("$@"); rm -f build/still_*
for ((j=0;j<J;j++)); do L=""; for ((i=j;i<${#A[@]};i+=J)); do L="$L,${A[$i]}"; done; /tmp/bv/bin/python pyr.py still "${L:1}" $RS $SM > $D/sheet$j.log 2>&1 & done; wait
grep -h "^build\|^frame\|Error:\|error:\|^  File" $D/sheet*.log | tail -40; /tmp/cb/bin/python $D/sh.py $D/q.png 4 480 $(ls build/still_*.png)
