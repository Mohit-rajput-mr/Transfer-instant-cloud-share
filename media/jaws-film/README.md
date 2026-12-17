# Every clap splits a ball — the jaws (owner 2026-12-17: "make another video based on your thought, with similar ball doubling")
Our own idea in the "every hit splits a ball" family. Two tapered steel blades on one hinge at the bottom of a closed round tank
with a V floor, like scissors standing up. From open (each blade flat on its V plate, 7 px off it) they snap shut in the middle
(a clap), hold, then snap open and slam flat onto both plates — one bang every 0.75 s, two per cycle. A ball caught between the
closing blades is smashed: it splits and the halves pop up out over the blades' ends, one each side. A ball between a blade and
its plate as it opens is squeezed out, or smashed past the blade's end. Any hard hit by a moving blade also splits a ball.
The tank fills (measured: free space < 0.4 %; 1,050 balls at 26.1 s), the jaws keep clapping and the balls squeeze in; at 3× the
full count (3,150, 38.4 s) the ring, V floor, blades and hinge break apart and the balls pour down.
- Engine: `source/sim.js` — this film's own copy (from swing-film v2), mode "jaws". Deterministic, + − × ÷ sqrt + polynomial cos/sin.
- Picture: `source/film.html` + `film.js` (2-D canvas). Rendered by the render-film workflow (release jaws-film-v1).
- Sound + music: `node source/make_events.cjs jaws source/events.json` → `python3 source/ball_sound.py source/events.json source/score.wav`.
  The bangs are the beat (80 bpm): open = kick + low clang + bass, shut = clap + bright clash — the film plays its own backbeat,
  in A minor (Am · F · C · G, one chord per 4 bangs); pad, arpeggio, hats and pickup kicks come in as the count grows; a riser
  into the break; Am after. Split tinks in A minor pentatonic.
- Thumbnails: `python3 source/thumbs/mkthumb.py jaws STILLS_DIR OUT_DIR` (stills 37.03, 38.71, 20.03 with `?thumb`).
All assets our own (fonts: kit Archivo / JetBrains Mono, OFL; Inter for thumbnails, OFL).
