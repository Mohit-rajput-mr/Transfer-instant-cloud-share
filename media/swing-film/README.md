# Every swing splits a ball — the upside-down bell (owner 2026-12-17: "… the other is inverted bell")
Same engine as `../overflow-film` (see its README), mode "bell": no arrow; an upside-down brass bell on a pivot at the bottom of
the V rocks ±0.75 rad every 1.8 s through the balls. Every time it hits a ball at ≥ 110 px/s, that ball splits in two — until
the tank is full and they pour out over the top. `sim.js film.js film.html make_events.cjs ball_sound.py` are copies of
overflow-film's (keep them identical); `cfg.js` sets the mode and words.
- Sound: `node source/make_events.cjs bell source/events.json` → `python3 source/ball_sound.py source/events.json source/score.wav`.
