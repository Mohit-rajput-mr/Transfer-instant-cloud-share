# All the Gold in the World in One Cube

Vertical film, 1080×1920, 30 fps, made in Blender (Cycles). Gold leaves homes all over the world, melts into one cube; two wrong guesses, then the real size under the Eiffel Tower; top countries; the Earth opens like a watermelon, full of gold; mountains with gold veins; seven "gold indicators" asked as questions (mountains, rocks, soil color, chemical, river side, depth, trees) without the answers; the answers are in the long YouTube film.

**Post it only when the long YouTube film is up: the narrator says it is there.**

## Numbers
- 219,891 t mined up to the end of 2025, a 22.5 m cube (density 19.32): World Gold Council.
- Mined in 2025: China 380 t, Russia 310 t, Australia 280 t: USGS Mineral Commodity Summaries 2026.
- South Africa (Witwatersrand) about one third of all gold: academic sources, range 22–40 %.
- Value: $3,577.63 per troy ounce (spot, 1 January 2027) × 219,891 t = $25.3 trillion. The date is on the picture.
- "10 % of the Earth": the cube's base is 10 % of the Earth's surface. The live total in the opening counts up for the story; only the end number is a fact.

- Gold inside the Earth: enough to cover all the land about 50 cm deep. Estimate by B. Wood (Macquarie University, 2006); other reports say 33-50 cm, so the narrator says "scientists think".
- The gold in the Earth, the mountains and the leaf is drawn larger than life and labelled "illustration" / "enlarged" on the picture.
- **The long film must explain all seven indicators.** Sources so far: quartz veins and arsenic as the best pathfinder (USGS Bulletin 1693, low-sulfide Au-quartz veins); gold in eucalyptus leaves (CSIRO, 2013). Still to source: red soil / gossan, river side, depth.

## Sets
`homes.py`, `paris.py`, `globe.py`, `river.py`, `planet.py` (Earth cut open), `land.py` (mountains from real heights, quartz vein, soils, test tubes, cut through the ground, leaves).

## Make it again (in `source/`)
`fetch_assets.py` → `sim.py` → `vo.py 0 1` → `lay.py` → `gold.py times` → `plan.py 40 48 gold-film-v1` → push `render.json` (GitHub renders, release holds `frames.mp4` without text + `overlays.tgz`) → or `kaggle/film.py` (Kaggle 2x T4, ~1.5 h) → `sound.py` (only the end changed? `NEW=<dir of seg-<first frame>.mp4>` in `finish.py` keeps the old start) → `finish.py frames.mp4 <json dir> film.mp4` (text + sound). Text can change without a new render.

## Credits
Poly Haven (CC0), Microsoft Rocketbox people (MIT), NASA Blue Marble, Natural Earth, Archivo (OFL).
