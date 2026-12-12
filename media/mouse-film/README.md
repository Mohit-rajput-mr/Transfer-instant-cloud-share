# Orbi Transfer — "How a mouse works" (≈91 s, 1080×1920, 35 fps, house voice)

`OrbiTransfer-mouse-small.mp4` (the full-quality encode `OrbiTransfer-mouse.mp4` is not committed — rebuild with ffmpeg crf 19).
Script in our own words (`source/script.json`), facts checked: LED lit at a grazing angle, a lens imaging ~1 mm onto a
~30 × 30 px sensor at thousands of frames/s, motion = the shift that best lines up two frames, no texture on clear glass,
snap-action microswitch, slotted-disc wheel encoder with two sensors, USB reports 125–1,000+ per second, ball mice and lint.

**Branding (owner 2026-12-12):** no URL end card (`window.NOENDCARD` in `kit/hd.js`). The mark and the name live inside
the world instead: on the mouse's palm, the PCB silkscreen, the mousepad print, the monitor wallpaper, the mug and a
framed wall poster.

**Story:** a mouse gliding, its "photos" flying up → flipped over, the red LED → the pad's weave at 250× under grazing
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
