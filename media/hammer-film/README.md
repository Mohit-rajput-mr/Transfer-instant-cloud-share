# Every hit splits a ball — the hammer (owner 2026-12-17: reference picture, "next this"; then "create a similar unique method of doubling, satisfying")
A steel hammer hangs from a pivot at the top of a closed round tank and swings over a curved floor (an arc round the pivot, so
the head skims it, 7 px off). A concrete wedge with a steel strike plate stands on each end of the floor, its face pointing at the
pivot; the hammer swings across (speeding up) and slams flush onto one face, then the other — one bang every 0.75 s.
THE RULE: every ball the hammer hits splits in two — no hidden budget, no cooldown (the jaws lesson: "if 4 are smashed it should
be 8"), once per swing (a half that just split is not split again in the same swing). A ball caught between the head and a wedge
is smashed in two and both halves pop out above the head. The swing sweeps the floor, so the whole heap is hit on each pass:
1, 2, 4, 7, 13, 21, 33 … 295, 530, 880, 1,366 — the tank is full at 1,848 (measured: free space < 0.4 %, 21.7 s) and at 2× that,
3,696 balls (23.3 s), the ring, floor, wedges and hammer break apart and the balls pour down. (3× would need more balls than the
sim holds: it fills in one swing near the end.)
- Engine: `source/sim.js` — this film's own copy (from swing-film v2), mode "hammer". Deterministic, + − × ÷ sqrt + polynomial cos/sin.
- Picture: `source/film.html` + `film.js` (2-D canvas). Rendered by the render-film workflow (release hammer-film-v1).
- Sound + music: `node source/make_events.cjs hammer source/events.json` → `python3 source/ball_sound.py source/events.json source/score.wav`
  (the swing-film v2 score engine: every bang is a beat, 80 bpm, D · Bm · G · A; layers come in as the count grows).
- Thumbnails: `python3 source/thumbs/mkthumb.py hammer STILLS_DIR OUT_DIR` (stills 22.9, 23.55, 20.6 with `?thumb`).
All assets our own (fonts: kit Archivo / JetBrains Mono, OFL; Inter for thumbnails, OFL).
