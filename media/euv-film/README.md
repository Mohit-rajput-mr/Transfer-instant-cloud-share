# EUV film — "How a drop of tin draws a chip"

Kid-level, in-detail explainer of EUV lithography (generic, unbranded machine; ASML/Zeiss named only as facts).
Long cut (landscape, ~8 min) in `source/`; short (portrait, ~3 min) in `../euv-film-short/` (symlinks + own voice timing).

Pipeline: `source/euv.py` (Blender 5, Cycles) · voice `kit/vo.py` (house narrator) → `tempo.py 1.08 0.12` → `short_vo.py 1.12` → `words.py`
· sound `euv.py probe sfxmap.py && bash build_audio.sh` · farm `render-blender/euv-film` · thumbnails `thumbs_render.py` / `thumbs_compose.py`.

## Facts used (checked)
- One maker (ASML, Netherlands); bus-sized, ~180 t; ~$180–200M; ships in ~40 containers, 3 cargo planes; ~220 wafers/h.
- 13.5 nm light; ~30× shorter than violet (~400 nm); hair ~70,000 nm (50–100 µm).
- Air and glass absorb EUV → vacuum + mirrors only.
- Tin melts at 231.9 °C; droplets ~27–30 µm at 50,000/s; pre-pulse flattens, main pulse makes ~220,000 °C plasma (~40× Sun surface).
- CO2 laser (Trumpf), seed amplified >10,000× in 5 stages to >20 kW; ~5 % conversion to useful EUV; hydrogen gas flushes tin; water cooling.
- Mo/Si multilayer, ~40 pairs, ~6.9 nm period (half wavelength), ~70 % per mirror; Zeiss "size of Germany → 0.1 mm bump".
- Mask is a reflective multilayer with a Ta-based absorber; 4× reduction; scanner moves mask and wafer in opposite directions.
- 300 mm silicon wafer. Resist ~40–60 nm, spin-coated, soft bake ~100 °C, chemically amplified (light frees acid), post-exposure bake, developer (TMAH), positive tone.
- Etch digs trenches in the dielectric; TaN/Ta barrier; Cu electroplated from a CuSO4 (blue) bath, bottom-up; CMP.
- >12 metal levels; EUV only for the finest. Logic 1 ≈ <1 V on a wire; transistors do the switching.

## Simplifications (on purpose)
- Cross-sections are diagrams (not to scale in every axis); the barrier is drawn thicker than 2 nm to be visible.
- "About ten mirrors" (real count varies by tool); "few percent reaches the wafer".
- Dual damascene shown as one pass with vias; seed layer not shown separately.
- Owner's questions corrected gently: resist is spin-coated (not dipped); light changes it chemically (doesn't burn); etch digs the insulator and copper fills it; copper carries 0/1 as voltage, transistors switch.
