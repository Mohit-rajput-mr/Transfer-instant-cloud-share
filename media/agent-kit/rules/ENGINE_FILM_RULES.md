# Engine film rules (owner 2026-12-05, HARD RULES — read before any engine video)

Applies to every engine video (Engine Lab, Engine Lab USA, part 1 / part 2, any "new version").
Source of truth: `media/engine-usa-film/source/` (story.js = the layout, pistonsound.py = the sound).

## "Make a new version" = new engines, same film
- Keep the design and layout exactly as they are: turntable set, camera, cards, titles, timing per engine, music bed,
  start → crank → fire → rev → hold → pops → stop script, finale. Do not redesign.
- Only the engines change (new builders / new entries in engines.js + sounds/ + a VOICE row). The owner gives the list
  and the design; everything else is decided by us, without asking.

## No repeats (owner 2026-12-08)
- Never reuse a vehicle already shown in an earlier engine film (check every `media/engine-*/source/cars/credits.json`
  before picking). A new version = all-new vehicles.

## Sound — we are the sound supervisor
- **NO metal vibration, ever.** No metal 'ting', ring, sheet-metal rattle or resonator shimmer on the bangs
  (`METAL = 0`, `bulk()` has no rattle). The owner said it made every engine sound fake.
- **Slight bass only.** Each engine's own bass shelf (VOICE `bass`), never a big global boom.
- **Every engine sounds like itself.** No two engines may share a voice. Each one gets its own VOICE row in
  pistonsound.py (pitch, crack, air, pipe resonance, bass, treble, wind), set from research on the REAL engine:
  number of cylinders, 2- or 4-stroke, firing order / crank (cross-plane V8 burble, 45° V-twin lope, rotary buzz,
  2-stroke ring-ding, diesel clatter + turbo hiss, radial bark + prop wash, Deltic howl, EMD chug), exhaust layout,
  what it is fitted to (car, bike, plane, heli, train). Use a real recording of that engine for the bang colour
  (sounds/, free licence) whenever one exists.
- Every bang is placed on its piston's firing angle (same θ as the picture). Effects (wind, clack, pops) land on bangs.
- **Check before delivery** (do not rely on ears alone): measure each engine at full power (spectral centroid,
  40–200 Hz share, >2 kHz share). If two engines measure alike or an engine contradicts its type (e.g. a rotary
  that booms, a giant radial that is thin), retune its VOICE row and measure again. Log the table in FLEET_SYNC.md.
- Audio-only change → sync.json stays byte-identical → remux the delivered MP4s (`-ss 2.4` + 0.15 s fade-in on the
  trimmed copies), no re-render.
