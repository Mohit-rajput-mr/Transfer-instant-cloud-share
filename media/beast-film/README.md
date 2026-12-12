# The President's car (9:16, ~2 min 9 s)

How a normal car becomes the President's car, one attack at a time: bullet through the window → 5-inch glass and plastic
stack (glass flattens, plastic catches) → thin door → steel / titanium / ceramic doors, 8 in → about as heavy as a jet's
cabin door → shot tyres → steel run-flat ring → road bomb → steel floor plate (blast pushed out sideways) → poison gas →
sealed cabin + own oxygen tanks → windows never open, driver's only 3 in → about 9 t vs under 2 t → the car sinks →
built on a truck → stands tall, "a truck wearing a suit" → easy to spot → an identical twin → night vision, tear gas, a
fridge with your blood type → "the Beast". Ends "Orbi Transfer dot com. Now you know." on the end card.

- **Current: `v2/`** (realistic remake on the HD kit `media/kit-hd`, owner 2026-12-12: "use real, close to hyper-realistic 3D
  models"). `source/` is the rejected low-poly v1; kept only for reference.
- Reference: the owner's reel (same beats, our own words). Copy check vs `reference/transcript.txt`: no line ≥ 60 %
  word-for-word; the lines closest to it were rewritten.
- Build (in `v2/`): voice `kit/vo.py` (Chatterbox George, Whisper-checked) → preview `python3 kit/preview.py out.png key:frac …`
  → full render `node kit/render.cjs a b frames` (4 workers, RS 0.8) → `node evdump.cjs` (the picture's own event times) →
  `python3 make_events.py && python3 beast_sfx.py && python3 kit/synth.py` → ffmpeg.
- Files: `story.js` (cast, props, hook → jet), `story_b.js` (tyres → the Beast), `world.js` (street, sun, car rig: rolling and
  squashing wheels, hinged door, section cut, x-ray), `cast.js` (Rocketbox helpers from the kit example), `beast_sfx.py`.

## Credits (every asset; shown on the end card, paste them from `POSTING.md` into every post)
- "Presidential State Car" by CAPTAAINRO — Sketchfab, CC BY 4.0 (re-materialed, body stretched to the real car's height;
  its Cadillac crest removed, its presidential door seal painted over and its presidential flag swapped for `models/beast/flags_us.png`: 18 U.S.C. 713).
- "Modern Sedan" by Chazbc — Sketchfab, CC BY 4.0 (repainted orange).
- "Airbus A320 Airliner" by Kyaie — Sketchfab, CC BY 4.0.
- "Truck Chassis" by Gerhald — Sketchfab, CC BY 4.0 (simplified).
- People: Microsoft Rocketbox avatars Business_Male_01, Business_Male_02, Male_Adult_16, Construction_Male_07 and Rocketbox
  motion capture (sit, idle) — MIT, https://github.com/microsoft/Microsoft-Rocketbox
- Street: Poly Haven HDRI "urban_street_04" and texture "asphalt_02" — CC0.
- Built here (simple engineering parts): glass / polycarbonate layers, armour plates, run-flat ring, floor plate and bolts,
  oxygen tanks and pipe, launcher tubes, camera lens, fridge and blood bags, weighbridge plates, paper bag, bullet.
- Voice: Chatterbox TTS (MIT) with the house "George" reference voice. Music bed, UI sounds and every effect: synthesized
  in `kit/synth.py` and `beast_sfx.py` (no samples, no reference audio).
- Fonts: Archivo, JetBrains Mono (SIL OFL).

## Facts used (widely reported, kept approximate)
Window glass ~5 in, doors ~8 in of steel/aluminium/titanium/ceramic, each door about as heavy as a Boeing 757 cabin door,
run-flat tyres with steel rims, armoured underbody against road bombs, sealed cabin with its own oxygen, only the driver's
window opens (~3 in), weight roughly 15,000–20,000 lb (~7–9 t), built on a heavy-duty truck chassis, decoy twins, night
vision, tear-gas cannons, a supply of the President's blood type.
