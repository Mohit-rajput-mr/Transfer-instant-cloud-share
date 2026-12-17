# Every hit splits a ball — the bar (owner 2026-12-17: "two videos: one the arrow comes from up to down, the other is inverted bell")
Our own version of the "every hit splits a ball, until it overflows" genre. Own deterministic gravity sim (`source/sim.js`,
fixed step 1/480 s, + − × ÷ sqrt only, sin/cos from a fixed polynomial: Node and Chromium give the same bits; checked: the
browser counts match Node at 20 s and 28 s). A round steel tank (inside radius 400 px) with a V floor and a 96 px opening at
the top; a flat steel bar slides down from its block into the tank (owner: "should not look like the arrow"; ends 74 px above the V so balls pass under). Balls (radius 10) fall, bounce off the walls and each
other. Every time a ball hits the bar at ≥ 110 px/s it splits in two (the halves part by ±20°, next colour; a ball waits
0.6 s before it can split again; at most one doubling per 2.6 s). The balls are kept lively (each eases toward the energy that
would carry it 560 → 420 px above the V's apex as the tank fills, only by ≤ 2 % a step), and the crowd's net spin about the
tank's centre is taken out (else it whirled up one wall). Full = no room: the push-apart squeezes balls up through the opening;
they spill over the rim and pour down the outside onto the floor ("over" counts only once ≥ 85 % of a full tank is inside: a
rare stray that bounces out early is not overflow). Splitting stops 7.5 s after the overflow (or 340 spilled).
- Picture: `source/film.html` + `film.js` (2-D canvas; steps the sim forward); `cfg.js` = which film. Rendered by the render-film workflow.
- Sound: `node source/make_events.cjs rod source/events.json` → `python3 source/ball_sound.py source/events.json source/score.wav`.
- swing-film is the same engine in bell mode: its `sim.js film.js film.html make_events.cjs ball_sound.py` are COPIES of these
  (the render job checks out only the film's own folder): change them here, then copy them over.
v3 (owner 2026-12-17: a concrete wedge on the bar's end, "when a ball comes in there it breaks into two, until it overlaps 3 times; then the entire structure is finished, including the circle"): the tank is closed; any touch on the bar/wedge splits once the tank is full (measured: free space < 0.4 %, 1,028 balls at 41.3 s); contacts soften so they squeeze in; at 3× the full count (3,084, 53.7 s) the ring, V floor, bar and wedge break and the balls pour down. v3 sim/film/sound are this film's own; swing-film keeps the v2 copies.
All assets our own (fonts: kit Archivo / JetBrains Mono, OFL; Inter for thumbnails, OFL).
