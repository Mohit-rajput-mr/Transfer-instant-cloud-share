# Every crush splits a ball — the hammer (owner 2026-12-17: reference picture, "next this"; then "create a similar unique method of doubling, satisfying")
A steel hammer hangs from a pivot at the top of a closed round tank and swings over a curved floor (an arc round the pivot, so
the head skims it, 7 px off). A concrete wedge with a steel strike plate stands on each end of the floor, its face pointing at the
pivot; the hammer swings across (speeding up) and slams flush onto one face, then the other — one bang every 0.75 s.
THE RULE (v2, owner 2026-12-18): a hit or a bounce never splits; only a ball crushed between the head and a wedge does — every
caught ball, no budget, no cooldown, once per swing. Bouncy balls (walls 0.95, balls 0.93, kept lively to ~520 px).
v3 (owner 2026-12-18: "the split balls should come out of the other end [the far bottom corner of the head]; I should see a ball
getting squeezed; no sound or animation before breaking — it just breaks; overlap 4 times, tighter"; then "check this breaking
sound and how it gets redder and glowier — I don't want that"):
- the stroke: fast across (SW1 0.5 s, angle ∝ u²) to 0.028 rad short of the wedge, then a slow press (SQZ 0.2 s) to the slam;
- a ball touching both faces is HELD in the gap (kept on its middle line, flattened to the gap's width: drawn squashed, over the
  hammer) until the slam; every other ball caught on that side within 12 ball-radii is locked still during the press (it cannot
  slip out); at the slam all of them are crushed;
- the halves burst out under the head's FAR bottom corner and shoot away along the floor (in front of the next swing);
- no strain shake, hairline cracks, red/hot glow, groan, creaks or riser before the break; the × FULL readout stays white;
- breaks at 4× full; contacts soften to 0.12 (tighter).
Measured: 1, 1, 2, 4, 8, 16, 29, 39, 53 …; full 1,765 at 32.1 s (free space < 0.4 %); 4× = 7,060 at 40.35 s.
- Engine: `source/sim.js` — this film's own copy (from swing-film v2), mode "hammer". Deterministic, + − × ÷ sqrt + polynomial cos/sin.
- Picture: `source/film.html` + `film.js` (2-D canvas). Rendered by the render-film workflow (rendered locally 2026-12-18 — owner OK: GitHub runners were held 1.5 h by other renders; queued run hammer-film-v3 cancelled).
- Sound + music: `node source/make_events.cjs hammer source/events.json` → `python3 source/ball_sound.py source/events.json source/score.wav`
  (the swing-film v2 score engine: every bang is a beat, 80 bpm, D · Bm · G · A; layers come in as the count grows).
- Thumbnails: `python3 source/thumbs/mkthumb.py hammer STILLS_DIR OUT_DIR` (stills 40.0, 40.6, 20.15 with `?thumb`).
All assets our own (fonts: kit Archivo / JetBrains Mono, OFL; Inter for thumbnails, OFL).
