# Orbi Transfer — "How a microSD card holds 2 TB" (≈2:19, 1080×1920, 35 fps, house voice)

`OrbiTransfer-microsd-small.mp4` (≤ 32 MB preview encode). Our own script, shots and design; no frames, audio, lines or
designs from any reference video are used.

**Story (one unbroken camera, no cuts):** the card resting on a fingertip (400,000 photos) → it lifts off, the body turns
to glass, every layer floats apart (label, moulded body, eight memory dies, copper, controller, passives, board, gold
contacts) with a short orbit → the dies settle back into their staircase; a real human hair lies at its foot for scale →
down onto the top die: a block of the memory array is cut and lifts out (232 layers, holes) → a 13-layer chunk is pulled
out of its cut face (tungsten plates, oxide, channel pillars) → one cell is pulled out of the chunk and opens ring by ring
(word line, blocking oxide, charge trap, tunnel oxide, channel, core) → electrons tunnel into the trap (write) → 8 charge
levels = 3 bits → a read current runs up the channel → no power: each cell's trapped charge is tagged with its 3 bits →
everything goes back home, the card settles on the fingertip ("a file is numbers, numbers are bits") → down to the phone
on the desk and into its screen: one pixel = 3 sub-pixel lights = R, G, B numbers of 8 bits → the letter H = 72 = 01001000
→ a voice memo: 48,000 measurements a second, each a 16-bit number → a video: 30 photos a second, only changes saved →
"charge → bits → numbers → light" → back to the card on the fingertip.

**Look:** `kit/hd.js` PBR, lit by a real room (Poly Haven HDRI) + key, fill and two rims that drift slowly; SAO ambient
occlusion at the hand-to-chip scales; depth of field at the hand scale; no bloom. Card (`source/card.js`): 11 × 15 mm outline
with the stepped notch, 0.7 mm body + 1.0 mm grip ridge, 8 gold contacts (the middle two shorter), BT substrate with raised
copper traces, vias and planes on both sides, 0201 passives, controller, 8 dies 40 µm thick on 10 µm die-attach film in a
staircase, gold bond wires. Array (`source/array.js`, `source/nand3d.js`): real dimensions in nm. Hand: Rocketbox avatar,
Loop-subdivided hand, contact solved from the skin vertices (card on the index pad, gap 0.04 mm). Camera: log-distance zoom on
a monotone (Fritsch–Carlson) path. The scale bar is computed from the focus distance every frame.

**Claims and sources**
- 2 TB ≈ 400,000 photos: 2,000,000 MB ÷ ~5 MB per 12 MP phone JPEG (typical 3–6 MB) ≈ 400,000.
- Stacked dies in microSD: high-capacity cards stack 8–16 NAND dies in one package (e.g. SanDisk 1 TB microSDXC
  announcement, MWC 2019; teardowns by TechInsights). Dies are back-ground to ≈ 40 µm for such stacks (wafer-thinning
  literature, e.g. DISCO / TechInsights package cross-sections); the 8-die stack here is ≈ 0.4 mm, "less than a millimetre".
- 232 layers: Micron 232-layer NAND (Micron press release, 26 July 2022). "More than two hundred layers" in the voice.
- Layer pitch ≈ 55 nm, channel holes ≈ 100 nm across on a ~160 nm grid: TechInsights / published 3-D NAND cross-sections
  (≈ 45–60 nm word-line pitch; 90–120 nm holes).
- Over a billion holes per chip: a 1 Tb TLC die holds ≈ 3.3 × 10¹¹ cells ÷ 232 layers ≈ 1.4 × 10⁹ vertical strings (holes).
- Cell ≈ 100 nm wide (the hole diameter + its oxide shells).
- Charge-trap cell: silicon-nitride trap between tunnel and blocking oxide; programmed by Fowler–Nordheim tunnelling at
  ~15–20 V; retention ~10 years (JEDEC JESD218 / vendor data sheets). TLC = 8 levels = 3 bits, QLC = 16 levels = 4 bits.
- No power needed to keep data: charge-trap / floating-gate flash is non-volatile; nothing flows while it is stored
  (JEDEC JESD218 retention tests are run unpowered).
- A pixel = red, green, blue values of 8 bits each (0–255): 8-bit sRGB / JPEG baseline (IEC 61966-2-1; ITU-T T.81).
- Phone display pixel ≈ 61 µm: 1080 × 2340 on a 6.1″ panel ≈ 420 ppi → 25.4 mm ÷ 420 ≈ 60 µm; each pixel is lit by red,
  green and blue sub-pixels (shown as stripes; many OLEDs use other layouts).
- Capital H = 72 = 01001000: ASCII / UTF-8 (U+0048, RFC 3629).
- Sound sampled 48,000 times a second, 16-bit numbers: the 48 kHz standard rate (AES5) used for video audio; 16-bit PCM.
- Video ≈ 30 frames a second, compressed by coding mostly the changes between frames (inter prediction, ITU-T H.264/H.265).
- Reading: the controller turns sensed charge levels into bits and corrects errors (ECC, e.g. LDPC) before sending them.
- Human hair ≈ 70 µm across (range ~17–180 µm; Ley, "Diameter of a human hair", The Physics Factbook, 1999), cuticle
  scales ≈ 5–10 µm apart.

**Sound:** `source/sfx.py` synthesized from cues dumped from the picture (`dump_cues.cjs` → `sfx_cues.json`); `kit/synth.py`
bed + voice. **Voice:** Chatterbox cloned house voice, checked by faster-whisper; word-timed subtitles.

**Credits / licences:** HDRI "Hotel Room" and texture "Walnut Veneer 02" — Poly Haven, CC0. Avatar — Microsoft Rocketbox
(MIT). three.js (MIT, incl. SAOPass). Chatterbox (MIT), faster-whisper (MIT). The photo on the phone is a frame rendered from this film. Everything else made from code in this repo. No
real brand logos: the label carries only "2TB", "microSDXC", speed marks and the house mark.

**Rebuild** (in `source/`): `./build_audio.sh` → push to `render/microsd-film` (GitHub Actions, 20 runners) → download the
release asset → mux `score.wav` → encode (see `../VIDEO_PLAYBOOK.md`).
