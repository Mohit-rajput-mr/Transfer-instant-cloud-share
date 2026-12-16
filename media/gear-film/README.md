# Gear vs marbles (owner 2026-12-16: "this kind of satisfying video, our own version, every action its own sound, @orbi.films in the middle")
v2 (owner 2026-12-16: "it's a math: start with 1 ball; every ball it breaks makes 2: 1, 2, 4, 8 … until it is so congested the gear cracks").
Own deterministic 2-D physics (`source/sim.js`): a brass gear rolls round the inside of a 60-tooth steel ring (real internal
mesh); ONE marble to start; a marble trapped between gear and ring is crushed and splits into exactly two, thrown out over the
gear (count = 1 + crushed); each doubling (2, 4, 8 …) adds two teeth; when a crushed marble's halves find no room, the gear cracks.
- Picture: `source/film.html` + `film.js` (2-D canvas), rendered by the render-film workflow (`kit/render.cjs`).
- Sound: `node source/make_events.cjs events.json` → `python3 source/gear_sound.py events.json source/score.wav 35.0`
  (every crush, spawn, click, gear tick, doubling chime, the strain, the crack and the shards from the same sim; Node and
  Chromium are bit-identical: sim.js uses its own sin/cos/atan2 and sqrt instead of Math.sin/cos/atan2/hypot).
- Thumbnails: `film.html?thumb=1` stills → `source/thumbs/mkthumb.py`.
All assets our own (fonts: kit Archivo / JetBrains Mono, OFL; Inter for thumbnails, OFL). Reference video not committed.
