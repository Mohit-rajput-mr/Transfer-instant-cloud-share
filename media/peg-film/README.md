# Every peg makes 2 (owner 2026-12-16: "create another 2-3 videos with similar kind of satisfaction")
Own deterministic model (`source/sim.js`, everything precomputed from a seeded hash, + − × ÷ sqrt only): one marble drops from
the dot onto 10 rows of pegs; at every peg it splits into two (left / right), each a ballistic hop of its own height (low
gravity, hop time 2.2 s at the top → 0.75 s at the bottom, jittered so the 1,024 spread into a stream). Peg (k, j) is hit
exactly C(k, j) times and the bins end with row 10 of Pascal's triangle (1 10 45 120 210 252 …), checked in the model.
- Picture: `source/film.html` + `film.js` (2-D canvas; any frame drawn on its own), rendered by the render-film workflow.
- Sound: `node source/make_events.cjs events.json` → `python3 source/peg_sound.py events.json source/score.wav 26.5`.
- Thumbnails: `film.html?thumb=1` stills → `source/thumbs/mkthumb.py`.
All assets our own (fonts: kit Archivo / JetBrains Mono, OFL; Inter for thumbnails, OFL).
