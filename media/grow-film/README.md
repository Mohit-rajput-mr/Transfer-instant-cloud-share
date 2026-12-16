# Every bounce, it grows (owner 2026-12-16: "create another 2-3 videos with similar kind of satisfaction")
Own deterministic 2-D physics (`source/sim.js`): one ball drops from the dot in the middle of a steel ring (R 440 px) and bounces
under gravity; each bounce restores the speed of a fixed energy height (so it never dies down) and grows the ball by
max(0.55 px, 1.2 % of the gap left); bigger ball → less room → faster bounces, until it fills the ring (267 bounces, 45.98 s).
Only + − × ÷ sqrt in the sim, so Node (sound) and Chromium (picture) give the same numbers.
- Picture: `source/film.html` + `film.js` (2-D canvas), rendered by the render-film workflow (`kit/render.cjs`).
- Sound: `node source/make_events.cjs events.json` → `python3 source/grow_sound.py events.json source/score.wav 51.6`
  (a struck note per bounce, lower as the ball grows, on a pentatonic scale; a thud that gets heavier; the fit).
- Thumbnails: `film.html?thumb=1` stills → `source/thumbs/mkthumb.py`.
All assets our own (fonts: kit Archivo / JetBrains Mono, OFL; Inter for thumbnails, OFL).
