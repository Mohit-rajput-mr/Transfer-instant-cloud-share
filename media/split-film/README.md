# Every bounce makes 2 (owner 2026-12-16: "create something with balls which multiplies, similar way")
Own deterministic physics sim (`source/sim.js`, fixed step 1/480 s, seeded, + − × ÷ sqrt only: Node and Chromium give the
same bits). One ball starts at the dot in the middle of a steel ring (inside radius 430 px, balls 9 px). No gravity: balls fly
straight and bounce off each other elastically. Every bounce off the ring splits a ball in two (the bounced path turned ±20°),
so the count is 1 + bounces and keeps doubling. The crowd's net spin is taken out each step (else it whirls to the rim and the
middle empties), and as the ring fills the crowd slows (hard-disc crowding Z^¾ plus a slow correction toward one doubling
every ~2.4 s), so it fills evenly: from ~28.9 s there is no room left for another ball anywhere (measured). At 2,048
(11 doublings, 29.9 s) the ring cracks; the balls burst out under gravity and heap up on the floor.
- Picture: `source/film.html` + `film.js` (2-D canvas; steps the sim forward), rendered by the render-film workflow.
- Sound: `node source/make_events.cjs events.json` → `python3 source/split_sound.py events.json source/score.wav 36.2`.
- Thumbnails: `film.html?thumb=1&` stills at 12.4 / 29.8 / 30.12 s → `source/thumbs/mkthumb.py`.
All assets our own (fonts: kit Archivo / JetBrains Mono, OFL; Inter for thumbnails, OFL).
