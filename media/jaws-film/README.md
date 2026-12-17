# Every clap splits a ball — the jaws (owner 2026-12-17: "make another video based on your thought, with similar ball doubling")
Our own idea in the "every hit splits a ball" family. Two tapered steel blades on one hinge at the bottom of a closed round tank
with a V floor, like scissors standing up. From open (each blade flat on its V plate, 7 px off it) they snap shut in the middle
(a clap), hold, then snap open and slam flat onto both plates — one bang every 0.65 s, two per cycle. ONLY A BITE SPLITS
(owner 2026-12-17: "only smash and double the balls caught inside the two jaws; one that bounces off and goes outside is not
doubled — the jaws try to bite the balls"): a ball that comes inside the jaws while they shut is caught; when they clap, every
caught ball still in their grip (between them, or pressed against their sides within GRIP ball-radii, below their ends) is
bitten in two — the first ten of a clap pop up out over the blades' ends, one half each side; in a crowd the rest split where
they are. A hit, a bounce off a blade, or the plate side never splits a ball (they only push it).
The tank fills (measured: free space < 0.4 %; 1,005 balls at 37.7 s), the jaws keep biting and the balls squeeze in; at 3× the
full count (3,015, 47.4 s) the ring, V floor, blades and hinge break apart and the balls pour down. Closed tank: nothing gets
through the wall, however hard the jaws squeeze (they pushed balls through it before the fix).
- Engine: `source/sim.js` — this film's own copy (from swing-film v2), mode "jaws". Deterministic, + − × ÷ sqrt + polynomial cos/sin.
- Picture: `source/film.html` + `film.js` (2-D canvas). Rendered by the render-film workflow (release jaws-film-v1).
- Sound + music: `node source/make_events.cjs jaws source/events.json` → `python3 source/ball_sound.py source/events.json source/score.wav`.
  The bangs are the beat (92 bpm): open = kick + low clang + bass, shut = clap + bright clash — the film plays its own backbeat,
  in A minor (Am · F · C · G, one chord per 4 bangs); pad, arpeggio, hats and pickup kicks come in as the count grows; a riser
  into the break; Am after. Split tinks in A minor pentatonic.
- Thumbnails: `python3 source/thumbs/mkthumb.py jaws STILLS_DIR OUT_DIR` (stills 46.13, 47.65, 20.13 with `?thumb`).
All assets our own (fonts: kit Archivo / JetBrains Mono, OFL; Inter for thumbnails, OFL).
