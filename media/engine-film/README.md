# Orbi Transfer — "How a car engine works" (≈183 s, 1080×1920, 35 fps, house voice)

`OrbiTransfer-engine-small.mp4` (44 MB; the full-quality 258 MB encode `OrbiTransfer-engine.mp4` is not committed: over GitHub's 100 MB limit — rebuild with ffmpeg crf 19). A better, all-new version of a reference explainer
(`reference/transcript.txt`, for comparison only: our script is our own words, 0 % of lines share 5-word runs with it;
no frames, audio or sentences of the reference are used).

**Story:** the engine running and cut open → a tin, a few drops of fuel and a spark: the lid flies (real ballistics,
v₀ 4.6 m/s, shown 4× slowed and labelled) → the tin flipped, its lid now a piston kicked by blasts → piston, rod, crankshaft →
valves → camshaft at half crank speed, timing belt 2:1 → the four strokes on cylinder 1 (crank/cam angles on screen) →
"Spark!": coil steps 12 V to tens of thousands → why four cylinders, firing order 1-3-4-2 lit on the words → flywheel
(computed crank-speed chart) → fuel: tank, pump, rail, injector mist into the port, 14.7 : 1 → throttle: the pedal opens a
flap, the computer adds fuel → heat: ~2,000 °C gas vs aluminium melting at 660 °C, coolant → radiator → fan → oil: pump,
gallery, the film → exhaust: catalytic converter, muffler → starter and alternator → 3,000 rpm = 25 firings per piston,
100 per second → under a third of the energy moves the car.

**Look:** realistic PBR 3-D on `kit/hd.js`. The engine (`source/engine4.js`) is engineering geometry built from code with
real proportions (86 mm bore and stroke, 143 mm rods, 96 mm bore spacing, 14° valves, cam lobes cut from one smooth lift curve,
118-tooth ring gear); cutaways show cut metal hatched. Systems (`source/systems.js`) are placed round it "not to scale"
(said on screen). Every motion comes from one crank-angle table θ(t) (`window.TH_TABLE`): pistons by the slider-crank law,
valves by the cam lobes, firings at each cylinder's TDC in the 1-3-4-2 order.

**Sound:** `source/sfx.py` (synthesized, no samples): a full bang for every cylinder firing on screen (258), each on the
exact frame its cylinder reaches TDC (cues dumped from the picture by `dump_theta.cjs`), the can's slowed boom and the
lid's landing, the three piston-demo blasts, igniter and coil crackle, starter, fan. No metallic ring; slight bass lift.
`kit/synth.py` mixes it with the bed (dropped under the boom, "Spark!" and the firing order) and the voice.

**Voice:** Chatterbox cloned house voice (`kit/vo.py`); every take checked by faster-whisper; "Boom!" and "Spark!" picked
from several takes by emphasis. Subtitles follow the recogniser's word stamps (`source/words.py` → `vo/words.json`).

**Credits / licences:** all 3-D geometry, textures, sound and music are made from code in this repo; no external models,
images or recordings. Approach inspired by the approved agent-kit example `agent-kit/examples/engine-film`. Voice model:
Chatterbox (MIT), speech check: faster-whisper (MIT), three.js (MIT).

**Rebuild** (in `source/`): `/tmp/cb/bin/python kit/vo.py` → `python3 words.py` → `node dump_theta.cjs` → `python3 sfx.py` →
`python3 make_events.py` → `MUSIC_GAIN=0.6 MUSIC_OFF="<boom>,<spark>,<order>" TAIL_FADE=2 python3 kit/synth.py` →
`FPS=35 node kit/render.cjs <from> <to> frames` (several workers) → ffmpeg (see `../VIDEO_PLAYBOOK.md`).
