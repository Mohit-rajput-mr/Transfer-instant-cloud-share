# Every swing splits a ball — the upside-down bell (owner 2026-12-17: "… the other is inverted bell")
Same engine as `../overflow-film` (see its README), mode "bell": no arrow; an upside-down brass bell on a pivot at the bottom of
the V rocks ±0.75 rad every 1.8 s through the balls. Every time it hits a ball at ≥ 110 px/s, that ball splits in two — until
the tank is full and they pour out over the top. From v2 its `sim.js film.js make_events.cjs ball_sound.py` are its OWN (started from overflow-film v4; do not keep them identical); `cfg.js` sets the mode and words.
- Sound: `node source/make_events.cjs paddle source/events.json` → `python3 source/ball_sound.py source/events.json source/score.wav`.

## v2 — the paddle, with music (owner 2026-12-17: "now create the other one, add some satisfying music which properly syncs with each bang")
The owner's second reference: a paddle hinged at the V's apex, lying flush on a plate. Mode "paddle": a tapered steel paddle
whose faces are cut so it lies flush (7 px) on each plate; it swings across in 0.6 s (angle ∝ u², speeding up) and slams onto
the other plate — one bang every 0.75 s. A ball between the closing face and the plate is squeezed out along it; one still
there when the gap is thinner than a ball is smashed into two that pop out past the paddle's end. Tank closed; full 1,120 at
26.9 s (measured); breaks at 3× (3,360) at 39.5 s. Music (`source/ball_sound.py`): every bang is a beat (80 bpm), D · Bm · G · A
one chord per 4 bangs; clang + kick + bass on each bang; pad, arpeggio, hats, claps and 16ths come in as the count grows; a
riser into the break; the D chord after. Release swing-film-v2; 0:47.
