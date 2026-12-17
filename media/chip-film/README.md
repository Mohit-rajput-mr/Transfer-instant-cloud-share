# How sand becomes an AI chip

The owner gave the topic only (no reference). The script, the story order, every shot, the 3D world and the sound are our own.
Made in **Blender** (bpy 5.3, Cycles), vertical 800×1422, 24 fps, 3:19. One continuous journey from a beach down to atoms and back:
- a handful of sand in a man's palm → one grain → its atoms (silicon + oxygen);
- the arc furnace (carbon pulls the oxygen away as CO), purifying to 99.9999999 %;
- the crystal puller: melt at 1414 °C, the seed touches, a single-crystal ingot grows (~2 m, beside a technician);
- the diamond wire saw (~950 wires, 1 mm apart) and a mirror-polished wafer;
- the cleanroom (yellow lithography light), a dust speck vs transistors;
- the EUV machine (x-ray view): tin drops, the two laser pulses, plasma, 13.5 nm light, vacuum, mirrors, the mask, 4× smaller;
- resist, exposure, plasma etch, ~hundreds of steps over ~3 months; the transistor as a switch, gate-all-around sheets,
  a bacterium on top; 80 billion transistors; 13+ copper wiring layers;
- 51 dies on a wafer, dicing, the package with stacked memory; how switches add (53 + 30 = 83) and multiply; a data centre;
- back on the beach, the chip in the same hand.

## Claims (all said by the voice, `source/vo/lines.json`)
- Sand is mostly quartz (SiO₂). Arc furnaces run at ~2000 °C; carbon takes the oxygen as CO gas.
- Electronic-grade silicon: about one foreign atom per billion (9 nines and better).
- Silicon melts at 1414 °C; Czochralski pulling takes more than a day; ingots are ~2 m long, 300 mm across.
- Wafers are 0.775 mm thick (300 mm), cut by diamond wire, polished to a mirror.
- Cleanrooms are far cleaner than operating rooms; a 1 µm speck covers hundreds of ~50 nm-pitch transistors.
- Only ASML builds EUV lithography machines; one is bus-sized and costs hundreds of millions of dollars.
- ~50,000 tin drops per second; a pre-pulse flattens each, a main pulse makes a plasma of ~220,000 °C (Sun's surface ~5,500 °C);
  it emits 13.5 nm EUV light, absorbed by air, so the path is in vacuum and uses only mirrors; ASML's own comparison: a
  mirror blown up to the size of Germany would have its biggest bump 0.1 mm high; the mask image is reduced 4×.
- A chip takes hundreds of process steps over about three months.
- Gate-all-around transistors: the gate wraps stacked silicon sheets a few nanometres thick.
- A large AI chip (e.g. 80 billion transistors) holds ~10 per person on Earth; 10+ copper layers wire them.
- Such a chip does on the order of 10¹⁵ (low-precision) operations per second.

## Simplifications
- Scales are stretched between stations (each "zoom" passes through a colour flash); atoms are drawn as balls.
- EUV light is invisible; it is drawn purple. The machine's inside is simplified (collector, 4 illuminator mirrors, mask,
  6 projection mirrors, wafer stage). The Germany outline is approximate.
- 51 dies on the wafer use a 26 × 33 mm reticle-sized die; the package is a generic AI accelerator (no real product shown).

## Brand (inside scenes, no end card)
"OrbiTransfer" on a fab tool's screen, on the chip's lid, and on the data centre's cluster screen.

## Credits
- People: Microsoft Rocketbox avatars Male_Adult_05 and Medical_Male_01 (MIT); the cleanroom suit, hood, goggles and mask built in code.
- Textures and light: Poly Haven, CC0 — coast sand 01, metal plate 02, concrete floor worn 001; HDRIs fish hoek beach, photo studio 01.
  (`source/fetch_assets.py` downloads them; not committed.)
- Font: Archivo (SIL OFL), instanced to `source/fonts/`.
- Voice: Chatterbox, cloned from our own reference, every take checked by faster-whisper. Sound and music synthesized in code (`source/sfx.py`).
