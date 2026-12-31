#!/bin/bash
# all source data (public): Census TIGER roads + boundaries, AWS terrain tiles, San Francisco building footprints, Natural Earth
set -e; cd "$(dirname "$0")"
curl -sS --retry 3 https://www2.census.gov/geo/tiger/TIGER2024/ROADS/ | grep -o 'tl_2024_[0-9]*_roads.zip</a>.*' | sed 's/<[^>]*>/ /g' > list.txt
mkdir -p co; python dl.py & python dem.py
for u in https://www2.census.gov/geo/tiger/GENZ2023/shp/cb_2023_us_state_500k.zip https://naciscdn.org/naturalearth/10m/physical/ne_10m_land.zip https://naciscdn.org/naturalearth/10m/physical/ne_10m_lakes.zip https://www2.census.gov/geo/tiger/TIGER2024/AREAWATER/tl_2024_06075_areawater.zip; do curl -sS -f --retry 3 -O $u; done
for i in 0 1 2 3; do curl -sSL -f --retry 3 "https://data.sf.gov/resource/ynuv-fyni.json?\$select=shape,hgt_median_m,hgt_maxcm,gnd_min_m&\$order=:id&\$limit=50000&\$offset=$((i*50000))" -o bld$i.json; done
wait
