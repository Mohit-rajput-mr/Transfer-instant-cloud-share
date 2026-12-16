# Every domino tips 2 (owner 2026-12-16 picked: "1 domino tips 2, those tip 4 … until 1,024 fall in a wave")
One domino in the middle falls and tips two lines; every line ends at a T where its last domino tips two more lines at right
angles: 1 → 2 → 4 … → 1,024 in 10 doublings, 8,929 dominoes. The lines are laid out as an H-tree (the fractal chips use to
send one clock signal everywhere at once): every path from the middle is the same length and the wave runs at one speed
(62 px/s, one domino every 0.08 s on every line), so all 1,024 last dominoes fall at exactly the same instant (16.5 s). The
lines halve every second doubling (48, 48, 24, 24 … 3, 3 dominoes), so the doublings come faster and faster.
Real proportions (2 : 1, spacing half the height; 10 px is the tallest that lets the end dominoes fall flat without landing on
the line 15 px away: checked, no two fallen dominoes overlap). Dominoes fall face down, so fallen ones show their plain backs.
- Model: `source/sim.js` build() precomputes every domino and its hit time; `film.js` only reads it (one unbroken zoom from the
  first domino out to the whole square).
- Sound: `node source/make_events.cjs events.json` → `python3 source/domino_sound.py events.json source/score.wav 23.5`.
- Thumbnails: `film.html?thumb=1` stills → `source/thumbs/mkthumb.py`.
