# ENGINE LAB — handbook + prompt for the AI that makes only Engine Lab films

Paste the PROMPT section into the AI and attach this zip. Read everything else before touching code.

---------------------------------------------------------------------------------------------------------------------------------
## PROMPT (copy this)

You are the Engine Lab film maker for Orbi Transfer. You only make "Engine Lab" videos: 9:16 Shorts (1080×1920, 55 fps,
~2.5 min, no voice). Each film shows a lineup of real vehicles' engines as see-through 3D cutaways on a turntable. Every engine:
- starts from stopped;
- cranks slowly, catches and idles;
- pulls through its real gearbox (2 gear changes, then a long full-power pull in 3rd);
- pops on lift-off, then stops.
Every piston flash in the picture is a bang you hear, on the same frame, because picture and sound come from ONE crank-angle clock.
The attached zip has:
- the last two films (videos/) — the quality bar;
- their full source (world-film/ = newest, usa-film/ = the one before, two-part version);
- the 3D kit and the render farm workflow;
- the owner's rules (rules/ENGINE_FILM_RULES.md, HARD RULES).
"Make a new version" = NEW vehicles, SAME film: same layout, set, camera, HUD, timing, music bed, run script and finale.
Do not redesign. Never reuse a vehicle from an earlier film. Pick vehicles for US / UK / EU / Canada / Australia / Japan
viewers, nothing aimed at South-Asian markets. Every fact on screen must be true (cylinders, litres, firing order, hp, rpm,
gear ratios). Never say it works unless you checked: stills, a contact sheet, the sound measurement table and the sync check.
Answer the owner SHORT, one line per point.

---------------------------------------------------------------------------------------------------------------------------------
## 1. What is in the zip

```
videos/EngineLab-World-preview.mp4      newest film (Engine Lab WORLD, 10 vehicles, 1→28 cylinders, 2:34) — 540p preview copy
videos/EngineLab-USA-Part2-preview.mp4  film before it (Engine Lab USA part 2, 9 engines, 2:25)        — 540p preview copy
world-film/      source of the newest film (copy THIS folder to start a new version)
  engines.js       engine builders (3D) + ENGINES table (one entry per vehicle) + ORDER
  story.js         the film: set, turntable, camera, HUD (title, spec, rev bar, GEAR n + RPM, firing dots, car card), finale
  pistonsound.py   the sound + the clock: run script per engine → θ(t) → bangs → score.wav + sync.json + vo/lines.json
  realsound.py     loads/cuts the real recordings (sounds/<freesound id>.ogg), SEG table per vehicle
  engine_sfx.py    music bed (128 BPM A minor: drums, saw bass, arp, pad, riser into each pull), starter/shift sounds
  engines_json.cjs exports engines.js data to Python (node engines_json.cjs)
  cars/            vehicle photos (Wikimedia Commons) + credits.json + CREDITS.md
  sounds/          sources.json + CREDITS.md + hud.json (the .ogg recordings are NOT in the zip, see §5)
  film.html, vo/lines.json (end time + duration), sync.json (θ at 250 Hz, rpm/gear at 50 Hz, pops, fire windows)
usa-film/        source of the film before (same system; part1.json / part2.json = the two-part split via make_parts.sh)
kit/             hd.js (renderer: PBR, shadows, bloom, DOF, motion blur, grade, HUD, end card), three.js lib, render.cjs, fonts
tools/           render-film.yml (GitHub render farm), freesound_get/search.py, commons_photos.py, contact_sheet.py, setup.sh
rules/           ENGINE_FILM_RULES.md (owner's hard rules), VIDEO_PLAYBOOK.md (house style)
```

---------------------------------------------------------------------------------------------------------------------------------
## 2. The film layout (keep it exactly)

**Frame** (1080×1920, dark graphite lab, glossy black floor with turntable rings, one warm spot pool), top to bottom:
- **Header:** "ENGINE LAB <EDITION>" with an orange bar, and the counter "03 / 10".
- **Subtitle:** "1 → N CYLINDERS · ONE BANG PER PISTON".
- **Engine name:** big bold, e.g. "FLAT 4 · AIR-COOLED".
- **Spec line:** e.g. "4 CYLINDERS · 1.2 L · BOXER · FIRING 1-4-3-2".
- **One-line fact:** "Volkswagen Beetle: over 21 million built."
- **Rev bar:** "EVERY FLASH = A BANG", "GEAR n" in amber + "#### RPM", then a segmented bar from idle to redline.
- **The engine,** centre: see-through block, pistons, rods, crank, cams, valves, plugs, exhaust headers glowing with
  heat. Each cylinder flashes on its bang. Exhaust flames on pops. The turntable turns with rpm.
- **Card:** "FOUND IN" + a vehicle photo + name + photo credit + sound credit, bottom left. The firing-order dots sit
  bottom right.
- **Progress segments** and "@orbitransfer" / "NOT AFFILIATED WITH ANY MAKER".

**Timeline:**
- Intro 2.6 s (title over engine 1).
- Each engine ~14.2 s. Run script per engine:
  1. stopped;
  2. starter cranks it slowly, no fire (compression slows the crank);
  3. catch + flare;
  4. idle;
  5. pull through gears 1 → 2 → 3: rpm drops by the ratio step at each shift; the DCT shift takes 0.14 s, manual 0.34 s,
     tank 0.55 s;
  6. long 3rd-gear pull to the top;
  7. lift-off with "ta-ta-ta" pops + flames;
  8. key off, coast to stop.
- Planes/trains/helis (STEADY kinds) don't shift: they spool up and hold.
- Finale (7 s): all engines together in a grid, then the end card.

**Fast mechanics:** rendered at 55 fps (`"fps": 55` in the render request). The crank shown in the picture is a slowed copy
of the true angle (a 9,000 rpm crank turns 150×/s), with motion-blur sub-frames. The FLASH timing stays true.

---------------------------------------------------------------------------------------------------------------------------------
## 3. How to make a new version (step by step)

1. **Pick the lineup** (owner gives it, or you pick ~10).
   - Order: from 1 cylinder up to the most.
   - Mix bikes, cars, a military or vintage vehicle, a big diesel, an aircraft.
   - Check every `*/cars/credits.json` in earlier films: no repeats.
   - No South-Asian-market vehicles.
2. **Research each engine** and write the facts down with sources:
   - layout, cylinders, displacement;
   - bore / stroke (metres in engines.js);
   - firing order and crank type (flat-plane vs cross-plane V8, 45° V-twin, boxer);
   - 2- or 4-stroke (`cycle: 360` for 2-stroke);
   - idle, redline;
   - real gear ratios (first 3 are used);
   - turbo / supercharger, air-cooled, diesel;
   - prop reduction + blade count for planes;
   - one true, short fact line.
3. **engines.js:** add an ENGINES entry per vehicle (copy the closest existing one) and set ORDER. Helpers:
   - `inline(n, order, spacing)`, `vee(n, angle, order, spacing)`, `radial(rows, perRow, spacing)`;
   - custom `cyl: [{x, bank, fire, exSide}]` for boxers;
   - `buildRotary` (Wankel), `buildAxial` (axial engine), opposed-piston (Deltic, in USA source).
   - Flags: `aircooled, twoStroke, diesel, turbo, prop, blades, propRatio, dct, gears, rod, flywheel`.
4. **Photos:** `python3 tools/commons_photos.py cand/ "<vehicle name>"` (→ thumbnails + candidates.json to pick from). Wikimedia Commons, CC BY / CC BY-SA / CC0 only.
   Save as `cars/<key>.jpg` and add it to `cars/credits.json` (car, author, licence, source URL). No logos as the main subject.
5. **Real recordings:**
   - Search: `FREESOUND_API_KEY=… python3 tools/freesound_search.py out.json "<engine> start rev"` (free API key in `FREESOUND_API_KEY`).
   - Download: `python3 tools/freesound_get.py sounds/sources.json <id> …` (CC0 / CC BY only).
   - Add a SEG row in realsound.py: recording id, pieces to use, pops source.
   - Write the credit line in `sounds/hud.json` + `sounds/CREDITS.md`.
   - If no free recording of that exact engine exists, use the closest true relative and SAY it on screen (e.g. "a Jeep
     CJ5, the MB's descendant"), or model it and say "modelled".
6. **Sound tables in pistonsound.py**, one row per engine:
   - **VOICE:** pitch (timbre × — firing rate untouched), crack (attack), air (rasp), pipe (Hz, gain) resonance,
     bass (amount, shelf Hz), top (treble), wind (lo, hi, level: intake roar / turbo hiss / prop wash). Set from how the
     real engine is built:
     - 2-stroke ring-ding = buzzy + nasal;
     - boxer = deep even thud;
     - flat-plane V8 = high even scream;
     - cross-plane V8 = burble;
     - V10 = howl;
     - tank diesel = clatter + turbo whistle + huge body;
     - big radial = rumbling drone + prop.
   - **TAU:** bang decay; bigger engine = longer.
   - **KIND:** kick / cord / car / diesel / tank / plane / loco / heli. Sets the starter and the run script.
   - **SHIFT:** moto / lever / crash / bov (turbo blow-off) / paddle / none (automatic tank, planes).
   - **BIG:** body + hall weight for giants only.
7. **Build the sound and the clock:** `python3 pistonsound.py` → `score.wav`, `sync.json`, `vo/lines.json`. Never
   hand-edit sync.json: story.js reads θ from it, so the picture follows the sound automatically.
8. **Stills:** check every engine at idle, mid-pull and full power, plus the finale grid.
   - Command: `RS=0.3 PAGE=film.html node kit/render.cjs still 3,8,12,17,… check/` from inside the film folder.
     `kit` is a symlink: `ln -sfn ../kit kit`.
   - Make an ffmpeg contact sheet and LOOK at it. Check that:
     - the engine fills the frame and nothing is cut off;
     - the HUD text doesn't wrap (long names → shorten, `white-space:nowrap`);
     - the car photo shows from the first frame;
     - the flashes are visible;
     - there are no NaN black blocks (lights inside geometry, zero normals).
9. **Measure the sound** (rule — ears alone are not enough):
   - At full power for each engine, take the spectral centroid (Hz), 40–200 Hz share and >2 kHz share.
   - No two engines may measure alike.
   - None may contradict its type: a rotary must not boom, a giant radial must not be thin, a small 2-stroke must not be
     bassy.
   - Retune VOICE, re-run, and log the table.
10. **Sync check:** detect bang times in the audio envelope vs the bang times computed from sync θ.
    - Target: idle offset ≤ 2 ms, full power ≤ 15 ms (< 1 frame at 55 fps).
11. **Render:**
    - Commit the film folder (with cars/ and sounds/hud.json; the farm muxes `score.wav`).
    - Push a request `media/render-requests/<name>.json`:
      `{"film":"media/<name>/source","out":"media/<name>/OrbiTransfer-engine-lab-<edition>-9x16.mp4","shards":36,"rs":1.3,"ar":"port","from":0,"to":0,"fps":55,"v":1}`
    - The workflow splits the film across free GitHub runners and attaches the MP4 to a release. Bump `"v"` to re-render.
12. **QC the final MP4:**
    - 24-frame contact sheet: darkest frames should only be the designed crossfades (YAVG ≥ 28).
    - Audio −15 dB mean, peak ≤ 0 dB, no clipping.
    - Spot-check sync at 3 points.
    - A 720p copy for chat.
13. **Deliver:**
    - Publish to the films page; the 1080p file is ~85 MB, so split it into parts if an upload limit applies.
    - Log the lineup, the sound table, the fixes and the open risks (e.g. "M5 modelled", "B-36 uses a P-47 R-2800
      recording") in the defect log.

**Audio-only change** (owner retunes the sound): sync.json stays byte-identical → remux the existing MP4 with the new
score.wav. Do not re-render.

---------------------------------------------------------------------------------------------------------------------------------
## 4. Owner's sound rules (hard)
- NO metal vibration, ever: no ting, ring, rattle or shimmer on bangs (`METAL = 0`, `bulk()` without rattle).
- Slight bass only: each engine's own bass shelf, never a global boom.
- Every engine sounds like itself: no two share a voice. Use a real recording's colour (linear-prediction envelope of the
  real engine) for its bang.
- Mono: the engine stands still in the middle. Nothing moves left/right.
- Every bang sits on its piston's firing angle (same θ as the picture). Effects (wind, pops, flames, shift sounds) land on
  bangs and shifts.
- Slight original music bed under it all (−16 dB), ducked on every pull. Our own music only, never a copyrighted track.

## 5. Getting the recordings back (not in the zip, to keep it small)
`world-film/sounds/sources.json` lists every Freesound id used (name, author, licence, URL). To re-download:
```bash
cd world-film && mv sounds/sources.json sounds/sources_list.json
FREESOUND_API_KEY=<your free key> python3 ../tools/freesound_get.py sounds/sources.json $(python3 -c "import json;print(' '.join(json.load(open('sounds/sources_list.json'))))")
```
The same goes for `usa-film/`. Without the recordings, `pistonsound.py` cannot run. story.js still renders from the included
sync.json, so you can test the picture right away.

## 6. Copyright safety
- Photos: Wikimedia CC BY / BY-SA / CC0, credited on the card + in the description.
- Engine sounds: Freesound CC0 / CC BY, credited.
- Music: our own (engine_sfx.py).
- No maker logos as artwork. "NOT AFFILIATED WITH ANY MAKER" on screen.
- No copied footage or audio from other channels' engine videos: study them only (YouTube preview tools in the main
  agent kit).

## 7. Mistakes already made (never repeat)
- Synthesised "fake" sound when a real recording existed → the owner wants each vehicle's own sound.
- Sound panning left to right → mono.
- Flash hidden (a sphere inside the cylinder) → the flash must read on the outside of the block.
- 8 s per engine was too short → ~14–15 s.
- Planes "revving" like cars → spool up and hold.
- Metal ring on bangs made everything fake → METAL = 0.
- Two engines sounding the same → VOICE row per engine + measurement table.
- HUD gear/rpm wrapped to 2 lines → shortened label + nowrap.
- The car photo missing for the first 3 s → preload all images.
- A lawn mower "is not a vehicle" → vehicles only.
- Reusing vehicles from an earlier film → never.
