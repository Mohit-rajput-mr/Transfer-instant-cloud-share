# Why Air Force One Never Has to Land (OrbiTransfer remake, 720x1280, 30 fps)

Same original narration (`source/vo/original.wav`). Rebuilt with real 3D models, real dimensions and physics.

## Two render lanes
- **Lane A (Blender 5 / Cycles path tracing, GitHub Actions render farm)** — every aircraft shot, the ground set and the x-ray.
  `render/film.py`, `render/lib.py`, workflow `.github/workflows/airforce-render.yml` (edit `render/farm.json` and push to run).
  Real glTF models scaled to real lengths (VC-25A 70.7 m, KC-135R 41.5 m); the receptacle, boom, gear, belly airstair and wires are modelled on the skin by ray casting.
- **Lane B (three.js, headless Chromium)** — space/EMP (real NASA Blue Marble / night textures), lab, tank slosh, interior, HUD, subtitles, end card.
  `source/` (`node render.cjs …`, `LANE_A=<dir>` renders the HUD overlay for Lane A frames).
- `render/assemble.py` composites both lanes; final ffmpeg mix with the original audio.

## Physics / numbers used
E1 EMP double-exponential E(t)=E0·k·(e^-αt − e^-βt) (α=4e7/s, β=6e8/s, peak ≈ 50 kV/m); line-of-sight footprint radius R·acos(R/(R+h)) ≈ 2,200 km for 400 km;
Johnston Island → Honolulu ≈ 1,445 km; 7,800 mi = 12,550 km; 238 mi = 383 km; 900 gal/min = 15 gal/s; fuel slosh = damped 1-D wave equation.
Known deviation: the aircraft model's wingspan is ~63.8 m when scaled to the real length (real VC-25A 59.6 m).

## Credits (CC-BY 4.0, via Objaverse)
- "Air Force One" by agreene — https://sketchfab.com (Objaverse uid in the dataset)
- "KC135R" by Adastra
- Earth textures: NASA Blue Marble / Black Marble via three-globe (see `source/tex/LICENSE-three-globe.txt`)
