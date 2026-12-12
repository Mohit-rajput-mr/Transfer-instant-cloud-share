# Orbi Transfer — "How a mouse works" (≈91 s, 1080×1920, 35 fps, house voice)

`OrbiTransfer-mouse-small.mp4` (the full-quality encode `OrbiTransfer-mouse.mp4` is not committed — rebuild with ffmpeg crf 19).
Script in our own words (`source/script.json`), facts checked: LED lit at a grazing angle, a lens imaging ~1 mm onto a
~30 × 30 px sensor at thousands of frames/s, motion = the shift that best lines up two frames, no texture on clear glass,
snap-action microswitch, slotted-disc wheel encoder with two sensors, USB reports 125–1,000+ per second, ball mice and lint.

**Branding (owner 2026-12-12):** no URL end card (`window.NOENDCARD` in `kit/hd.js`). The mark and the name live inside
the world instead: on the mouse's palm, the PCB silkscreen, the mousepad print, the monitor wallpaper, the mug and a
framed wall poster.

**v2 (owner 2026-12-12: "show an actual hand, zoom without any cut down to the fibres, more detail, close to real life"):**
a real person (Rocketbox avatar, MIT; shirt printed with the house mark) sits at the desk, his right hand on the mouse
(two-bone IK + measured hand basis, fingers draped on the buttons; the index presses the button and rolls the wheel).
One camera track with log-distance zooms: desk → hand tips the mouse up (red sensor window) → x-ray through hand and
shell → the lit patch → single fibres of the pad at real size (`source/fibres.js`: 0.22 mm thread pitch, twisted
~24 µm fibres, shadows from the LED's own spot light) → section of the optics → the sensor die (30 × 30 photo-sites,
showing the image computed from the same fibres) → frames N / N+1 rising out as sheets → back out to the desk. Inside
in detail (`source/mouse.js`): SMD parts, MCU, crystal, screws, cable header and wires, a sectioned microswitch with
its snapping bronze leaf, the encoder's beams. Exploded view at the end. Rules now in `../VIDEO_PLAYBOOK.md`.

**Story (v1):** a mouse gliding, its "photos" flying up → flipped over, the red LED → the pad's weave at 250× under grazing
light → a cut through the middle: LED, light pipe, lens, sensor → the sensor's 30 × 30 pixels showing the real weave
image → two frames slid until they match ("Δx 2") → counts → the cursor → on glass: a flat grey image, no tracking →
the microswitch cut open, strip snapping, circuit closing → the wheel's slotted disc, light and two sensors, A/B waveform →
one report (buttons, X, Y, wheel) → an old ball mouse cut open: ball, rollers, lint → the desk, wide.

**Look:** realistic PBR 3-D on `kit/hd.js`. The mouse (`source/mouse.js`) is built from code at real size (64 × 120 ×
38 mm shell from one height function, hollow, cut faces hatched); desk, monitor, keyboard, mug, pad, switch, encoder and
ball mouse are code-built too. The sensor image is computed from the same weave height field the macro shows.

**Sound:** `source/sfx.py` (synthesized, no samples), cued from the picture (`dump_cues.cjs` → `sfx_cues.json`): switch
snaps on the press frames, wheel detent ticks on each slot edge, shutter ticks, report blips, the ball's rumble.
`kit/synth.py` mixes it with the bed (dropped under the switch close-up) and the voice.

**Voice:** Chatterbox cloned house voice (`kit/vo.py`), every take checked by faster-whisper; subtitles follow word stamps.

**Credits / licences:** all geometry, textures, sound and music made from code in this repo; logo from the owner. Voice
model Chatterbox (MIT), speech check faster-whisper (MIT), three.js (MIT).

**Rebuild** (in `source/`): `/tmp/cb/bin/python kit/vo.py` → `./build_audio.sh` → `FPS=35 node kit/render.cjs <from> <to> frames`
(several workers) → ffmpeg (see `../VIDEO_PLAYBOOK.md`).
