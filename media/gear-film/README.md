# Gear vs marbles (owner 2026-12-16: "this kind of satisfying video, our own version, every action its own sound, @orbi.films in the middle")
Own deterministic 2-D physics (`source/sim.js`): a brass gear rolls round the inside of a 60-tooth steel ring (real internal
mesh); a marble trapped between gear and ring is crushed and releases three new ones in free space; crushed counts add teeth
(`thresholds.json`, calibrated once in the sim's CAL mode) until the gear has 60 teeth and fits the ring exactly.
- Picture: `source/film.html` + `film.js` (2-D canvas), rendered by the render-film workflow (`kit/render.cjs`).
- Sound: `node source/make_events.cjs events.json` → `python3 source/gear_sound.py events.json source/score.wav 59.8`
  (every crush, spawn, click, gear tick, tooth, milestone and the lock from the same sim; Node and Chromium are bit-identical:
  sim.js uses its own sin/cos/atan2 and sqrt instead of Math.sin/cos/atan2/hypot).
- Thumbnails: `film.html?thumb=1` stills → `source/thumbs/mkthumb.py`.
All assets our own (fonts: kit Archivo / JetBrains Mono, OFL; Inter for thumbnails, OFL). Reference video not committed.
