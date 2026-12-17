# How Did Humans Build a Tiny Chip That Can Make AI Think?

The owner gave the title and a 13-scene narration (why humans invented chips, smaller than a germ, that AI runs on) and
asked for it in words a child can follow, with every explanation shown on screen. The narration was adapted (shorter
sentences, one idea per line, a curious voice asking the questions); the story order, every shot, the 3D world and the
sound are our own.

Two cuts from the same Blender scenes (bpy 5.3, Cycles, 25 fps):
- **YouTube, landscape** 1920×1080, ~5:45 (`source/`, render.json `"aspect": "land"`).
- **TikTok / Instagram / Shorts, portrait** 1080×1920, ~2:35 (`../ai-chip-film-short/`: a film dir whose files link to
  `source/` here; its own `render.json` `"aspect": "port"` and its own faster voice track of the lines marked `"short"`
  in `script.json`, built by `source/short_vo.py`). The camera's fov spans the frame's short side, so the same framing
  reads in both shapes; labels and titles fit the frame.

What it shows:
- a man asks his phone a question → x-ray into the phone to its chip → inside: a germ lying on rows of transistors;
- 1945: a room of 40 panels holding thousands of glowing glass tubes (ENIAC); one burns out and is swapped;
- light bulbs on a bench: off = 0, on = 1; four bulbs with place values 8 4 2 1 count 0, 1, 2, 3;
- 2 + 1 on a board of logic gates: the numbers as lamps, signals flowing into XOR gates (x-ray: a few switches inside),
  carry, the answer 0011 and a 7-segment "3";
- December 1947: the point-contact transistor on a lab bench, next to a vacuum tube; the switch at the nanoscale (the
  gate's push opens the flow); 1958: the first integrated circuit;
- sand → silicon wafer → dies → a packaged chip, with the counts (1961: 4, 1971: 2,300, 1990s: millions, today 100
  billion+); the chip factory; light through a mask, shrunk by lenses onto a wafer with light-sensitive goo; layers;
  the EUV light source (laser on tin drops);
- one unbroken zoom: a human hair (70,000 nm) → a germ (~1,000 nm) → one transistor (a few nm parts), with a scale bar;
- why billions: 2 + 2 is easy; a photo is a grid of numbers;
- the AI answer, step by step: "What is the capital of France?" → tokens → lists of numbers → a neural network (layers)
  → training patterns (France–Paris, capital–city) → one parameter, then a wall of them → multiply-add tiles →
  attention (capital and France are the clues) → an AI chip's thousands of cores lighting at once → the transistors
  only switch on and off → scores for the next word (Paris highest) → the answer piece by piece → "less than a second";
- why small: 16 big switches vs 256 small ones in the same space, shorter trips; heat and leaks; data-centre halls;
- the journey back (tubes → one transistor → billions on a chip) and "tiny switches + clever math = AI".

## Claims (all said by the voice, `source/vo/lines.json`)
- ENIAC (completed 1945, unveiled 1946) filled a room, weighed about 27 tonnes (~20 cars), used about 17,500–18,000
  vacuum tubes and ~150 kW; tubes burned out often and were replaced.
- Computers store numbers as on/off (binary); 4 bits count 0–15. Adding uses logic gates (XOR for the sum, AND for the
  carry), each a few switches. The machine does not "know" the numbers' meaning.
- The first transistor: John Bardeen and Walter Brattain, with William Shockley's group, Bell Labs, December 1947
  (point-contact, germanium). A transistor switches a current with a small control signal and no moving parts.
- Integrated circuit: Jack Kilby (1958) and Robert Noyce (1959); today's chips are silicon, made from sand (quartz).
- Counts: early ICs had a few transistors; the Intel 4004 (1971) ~2,300; large AI chips today have over 100 billion.
- Photolithography: light through a mask (stencil), reduced by optics (4×) onto a wafer coated with photoresist; develop,
  etch, deposit, repeat over many layers. The newest machines use extreme ultraviolet light (13.5 nm), invisible to us.
- 1 nm = 10⁻⁹ m; a human hair is ~70,000 nm wide (50,000–100,000); a bacterium ~1,000 nm; the smallest transistor
  features are a few nm (the "3 nm" node names are labels, not one exact size).
- AI language models split text into tokens, turn each into a vector of numbers, pass them through a neural network of
  layers trained on large amounts of text; what is learned is stored as billions of parameters; the work is mostly
  multiply-and-add, done in parallel by thousands of cores; attention weighs which tokens matter; the model scores
  possible next tokens and picks one at a time.
- Smaller transistors: more per chip, shorter paths, less energy per switch; the costs are heat and leakage.

## Simplifications
- Scales change between stations under a colour flash; the nanoscale scenes are 1 unit = 1 nm.
- ENIAC's room, panels, tubes and the 1947 bench are generic reconstructions (no real logos). Bulbs stand in for bits.
- The adder board is a teaching model; the neural network is drawn with 6 layers × 9 nodes; tokens shown as whole words.
- "92%" for Paris and the parameter "0.73" are illustrative numbers.

## Brand (inside scenes, no end card)
"OrbiTransfer" on the poster in his room, on the chip factory's screen, on today's chip, and on the data-centre screen.

## Credits
- Person: Microsoft Rocketbox avatars Male_Adult_05 and Medical_Male_01 (MIT).
- Textures and light: Poly Haven, CC0 — asphalt 02, red brick 03, laminate floor 02, plastered wall 04, concrete wall 008,
  concrete floor worn 001, metal plate 02, rusty metal 02, coast sand 01; HDRIs shanghai bund, photo studio 01.
  (`source/fetch_assets.py` downloads them; not committed.)
- Font: Archivo (SIL OFL), instanced to `source/fonts/`.
- Voice: Chatterbox (the questions in its own voice, the answers cloned from our own reference), every take checked by
  faster-whisper. Sound and music synthesized in code (`source/sfx.py`, timed by `source/sfxmap.py`).

## Make it again
```
cd source && /tmp/cb/bin/python ../../kit/vo.py ... (voice) && python3 tempo.py 1.08 0.12 && /tmp/cb/bin/python words.py
/tmp/bv/bin/python ai.py probe sfxmap.py && bash build_audio.sh            # -> score.wav
python3 short_vo.py 1.12                                                    # the short's voice (then words.py, sfxmap, build_audio there)
git push origin HEAD:render-blender/ai-chip-film                            # cloud render (and render-blender/ai-chip-film-short)
```
Thumbnails: `ASPECT=land|port /tmp/bv/bin/python thumbs_render.py`, then `python3 thumbs_compose.py` → `thumbnails/`.
