# Why Air Force One Never Has to Land (OrbiTransfer remake, 720x1280, 30 fps)

Same original narration (`source/vo/original.wav`). Rebuilt with real 3D models, real dimensions and physics.

## Two render lanes
- **Lane A (Blender 5 / Cycles path tracing, GitHub Actions render farm)** — every shot from 0 to 99.3 s: aircraft, ground set with crew, x-ray airframe,
  Earth from orbit (missiles, EMP, 1962 test, 7,800 mi route), wire/shield lab, fuel tank with slosh, interior (meals, doctor, operating table).
  `render/film.py` (+ `space.py`, `lab.py`, `human.py`, `lib.py`), workflow `.github/workflows/airforce-render.yml` (edit `render/farm.json` and push to run).
  Real glTF models scaled to real lengths (VC-25A 70.7 m, KC-135R 41.5 m); the receptacle, boom, gear, belly airstair and wires are modelled on the skin by ray casting.
- **Lane B (three.js, headless Chromium)** — HUD labels/stats (anchored to Blender-projected 3D points via `_meta/*.json`), word-timed subtitles, end card.
  `source/` (`node render.cjs …`, `LANE_A=<dir>` renders the HUD overlay for Lane A frames).
- `render/assemble.py` composites both lanes; final ffmpeg mix with the original audio (padded with silence to 102 s so the end card plays). Finished film: `airforce-one-720p30.mp4`.

## Sync with the narration (every cue is tied to a word time in `source/vo/lines.json`)
Shot cuts sit on sentence boundaries; inside a shot the visual event is timed to its word, e.g. door callout on "door on the nose" (0.7 s), missiles land on
"nuclear attack" (10.9 s), flash on "blast" (25.55 s), ring reaches Honolulu on "streetlights" (32.06 s), wire pulse on "catches the pulse" (35.35 s),
chip burns on "burn out" (37.45 s), wires counted up to "238" (40.3 s), jacket appears on "metal jacket" (44.0 s), pulse enters the airframe on "into the airframe" (47.0 s),
tank drains on "war can outlast" (54.0 s) and is empty on "run dry" (59.25 s), boom lowers on "lowers a pipe" (65.3 s), nozzle seats on "socket" (71.2 s),
latches on "latches grab it" (71.7 s), fuel flow starts on "fuel pours in" (72.65 s), tankers swap on "second one takes its place" (80.5-82 s),
meals count to "2,000" (85.6 s), operating table folds on "folds out of the wall" (88.2 s).
Fuel-flow bands travel at 3x the real line speed (900 gal/min through a 6 in line = 3.1 m/s) so they cross the 15 m boom while "fuel pours in" is said.

## Physics / numbers used
E1 EMP double-exponential E(t)=E0·k·(e^-αt − e^-βt) (α=4e7/s, β=6e8/s, peak ≈ 50 kV/m); line-of-sight footprint radius R·acos(R/(R+h)) ≈ 2,200 km for 400 km;
Johnston Island → Honolulu ≈ 1,445 km; 7,800 mi = 12,550 km; 238 mi = 383 km; 900 gal/min = 15 gal/s; fuel slosh = damped 1-D wave equation.
Known deviation: the aircraft model's wingspan is ~63.8 m when scaled to the real length (real VC-25A 59.6 m).

## Credits (CC-BY 4.0, via Objaverse)
- "Air Force One" by agreene — https://sketchfab.com (Objaverse uid in the dataset)
- "KC135R" by Adastra
- Earth textures: NASA Blue Marble / Black Marble via three-globe (see `source/tex/LICENSE-three-globe.txt`)
