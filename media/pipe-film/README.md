# Why bend a straight pipeline into loops?

The owner's reference video gave the topic only (thermal expansion and pipeline expansion loops). The script, the story order and every shot are our own.
One day in a desert pipeline's life, from the dawn weld to the afternoon heat:
- a welder closes the last joint at 10 °C; by 15:00 the steel is at 60 °C and too hot to touch (a real hand on the pipe);
- one unbroken zoom into the pipe wall down to the shaking iron atoms;
- a tape on the pipe grows 0.6 mm per metre, then 7 mm per 12-m joint, then 60 cm per kilometre;
- pin that kilometre between two anchors: about 300 tonnes on each, the line buckles sideways like a snake, cycles day and night, and a weld cracks and leaks;
- the fix: a loop on sliding shoes; both sides push in, the arms bend like a spring, and the anchor load drops to about 9 tonnes;
- the loop breathing over a day (closes about a quarter of a metre in the afternoon, opens at night);
- Alaska's pipeline on sliding shoes, and the 2002 Denali earthquake that moved the ground 4.3 m under it without a break.

## Claims and numbers (`source/story.js` header)
- **Expansion.** Carbon steel α ≈ 12 × 10⁻⁶ /°C. ΔT 50 °C → 0.6 mm per metre, 7 mm per 12-m joint, 60 cm per kilometre.
- **Pipe.** 610 mm (24 in) outside diameter, 12.7 mm wall, API 5L X52 (stencil on the joint is generic, no maker named).
- **Anchor force, straight.** F = E·A·α·ΔT with E 200 GPa and A = π·(0.610 − 0.0127)·0.0127 m² → about 2.9 MN ≈ 292 t. The voice says "about three hundred tonnes"; the bars and counter use 289–292 t from the same formula.
- **Anchor force, with a loop.** A cantilever-leg estimate for the loop's legs (each leg root moves 0.12 m) gives about 9 t. The voice says "about nine".
- **Loop breathing.** Each side pushes 0.12 m into the loop, so it closes about 0.24 m ("a quarter of a metre"). Shown ×20 in the top view (badge "MOVEMENT × 20"); the slide shot shows the real 3–4 cm of shoe travel.
- **Alaska.** The Trans-Alaska Pipeline (1,287 km, operating since 1977) zigzags on sliding shoes. On 3 Nov 2002 the M7.9 Denali fault earthquake offset the ground 4.3 m under it; the pipe slid on its beams and did not break (USGS fact sheet 014-03, Alyeska).
- **Simplifications.**
  - Soil friction and the line's own weight are ignored in the force numbers.
  - The atoms are a magnified, stylised lattice (badge "× 1,000,000"), not to scale.
  - The leak is one jet from one cracked weld; real fatigue cracks usually seep first.
  - The Alaska terrain, the gravel road and the fault trace are stylised; the zigzag and the shoes follow the real design.
  - Day lengths are compressed time-lapses (clock badge on screen).

## Credits
- Worker: Microsoft Rocketbox avatar (MIT), posed in code with IK and a hand-contact solver (`kit/humans.js`, `source/story.js`).
- Textures and sky HDRI: Poly Haven, CC0 — "Goegap" HDRI, "Aerial Sand", "Coast Sand 04", "Concrete Floor Damaged 01".
  `ph/concrete_floor_damaged_01/conc_cast_1k.jpg` is our derived version of that scan (desaturated, lifted to cast-concrete grey).
- Sky: three.js `Sky` shader (MIT), recoloured in code.
- Voice: Chatterbox TTS, checked word by word with Whisper. Music and sound effects are synthesised in the repo (`source/sfx.py`, `kit/synth.py`).
- Built in code (`source/world.js`, `pipe.js`, `story.js`): the pipe and joints, shoes, pedestals, anchors, the loop, the welder's kit, the trucks, the Alaska line, all effects.

The brand appears inside the scenes (pipeline marker posts, truck doors). No real company logos.

## Build
- Voice: `kit/vo.py` → `tempo.py 1.15` → `words.py` (vo/words.json).
- Sound: `bash build_audio.sh` (cues from the picture → `sfx.py` → events → `kit/synth.py` → `score.wav`, not committed).
- Frames: push to `render/pipe-film` (`.github/workflows/render.yml`), then mux with `score.wav`.

## Delivery (2026-12-15)
- Preview artifact: https://claude.ai/artifact/SZ4vb92oFYvFg5hf7geSzV (video, 3 thumbnails, downloads).
- v3 (owner 2026-12-16 review 2): hollow pipe ends (bore + cut ring), outside view of the 60 cm growth with an x-ray ghost of the dawn end, atoms shake and spread past a cold-size outline, x-ray metre growing (× 100). Frames: release render-pipe-film-49737113818 (all jobs succeeded), preview 30.4 MB.
- v2 (owner 2026-12-16: hands and body): real power grip on the stinger, welding helmet, natural touch + burn reflex. Frames: release render-pipe-film-49722592687 (all jobs succeeded), preview 30.5 MB. v1: render-pipe-film-49618312749.
- Muxed locally with source/score.wav; preview 30.5 MB (2-pass 2250k). The full file and preview/pipe.mp4 are not committed.
- Hand QC (v2): stinger grip 0.5 mm (every phalanx and the thumb wrap the handle), touch 0.9 mm, loop arm 0.6 mm; never below 0.
