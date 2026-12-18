# Every crush splits a ball — the hammer (owner 2026-12-17: reference picture, "next this"; then "create a similar unique method of doubling, satisfying")
A steel hammer hangs from a pivot at the top of a closed round tank and swings over a curved floor (an arc round the pivot, so
the head skims it, 7 px off). A concrete wedge with a steel strike plate stands on each end of the floor, its face pointing at the
pivot; the hammer swings across (speeding up) and slams flush onto one face, then the other — one bang every 0.75 s.
THE RULE (v2, owner 2026-12-18: "when the ball bounces it just splits — not what we want; the ball must be crushed between the
concrete wall and the hammer; a caught ball must not slip outside; make each ball very bouncy"): a hit or a bounce never splits.
A ball inside the closing gap between the head's side and a wedge's face is caught; it is not squeezed out (v1 pushed it up out of
the gap); at the slam every caught ball still in the grip (in the gap, or up to 6 ball-radii above the head) is crushed in two —
no budget, no cooldown, once per swing — and the halves shoot out above the head in rows either side of the rod. Bouncier balls
(walls 0.95, balls 0.93, kept lively to ~520 px). Growth (measured): 1, 1, 2, 2, 3, 3, 4, 6, 7, 8, 11, 15, 18, 25 … 531, 931;
full 1,176 at 28.4 s (free space < 0.4 %); at 2× that, 2,352 balls (31.2 s), the ring, floor, wedges and hammer break apart.
v1 (hits split, 1 → 3,696 in 23 s) is gone.
- Engine: `source/sim.js` — this film's own copy (from swing-film v2), mode "hammer". Deterministic, + − × ÷ sqrt + polynomial cos/sin.
- Picture: `source/film.html` + `film.js` (2-D canvas). Rendered by the render-film workflow (release hammer-film-v2).
- Sound + music: `node source/make_events.cjs hammer source/events.json` → `python3 source/ball_sound.py source/events.json source/score.wav`
  (the swing-film v2 score engine: every bang is a beat, 80 bpm, D · Bm · G · A; layers come in as the count grows).
- Thumbnails: `python3 source/thumbs/mkthumb.py hammer STILLS_DIR OUT_DIR` (stills 30.9, 31.5, 14.03 with `?thumb`).
All assets our own (fonts: kit Archivo / JetBrains Mono, OFL; Inter for thumbnails, OFL).
