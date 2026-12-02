# How a hole on a beach becomes a tsunami tower (9:16, ~131 s)
The owner's reference (63.6 s, 19 lines), same lines in the same order, plus our own true line in the gaps (see PLAN.md).
Owner brief: OWNER_BRIEF.md ("even better body physics and motion … as close to real human body physics as possible").

## Motion: real people, real motion capture
- **People**: Microsoft Rocketbox avatars (MIT licence): worker, father, mother, child (`kit/models/rb-*`).
- **Motion**: only motion capture, never hand-keyed limbs.
  - Rocketbox mocap clips (MIT; same Bip01 skeleton, played directly): running, walking, idles, nervous, look around, cheer,
    wave, clap, crouch, work.
  - CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu; free to use, including in products; the data itself is not
    resold), retargeted onto the Rocketbox skeleton by world-rotation deltas from a matched T-pose (`kit/humans.js`):
    79_04 digging, 13_33 ladder climb, 01_02 climbing, 13_35 steps, 79_73 scared, 77_09 ducking, 26_10 lifting,
    02_06 scooping, 83_27 stairs.
- **Physics on top**:
  - Feet are planted on the real terrain (hole, hill, slopes, ramp deck) by two-bone IK, with soles tilted to the slope.
  - Running and walking cycles play at the speed their feet really travel (measured from each clip), so feet never slide.
  - The ladder leans along the line the take's hands and feet trace.
  - Sand leaves the spade on the frames where the digging take actually throws.
- **Research** (what we chose and why):
  - CMU mocap licence: https://mocap.cs.cmu.edu/resources.php — usable.
  - AMASS: research-only licence — not used.
  - Bandai Namco Research Motiondataset: CC BY-NC-ND — not usable.
  - three.js retargeting (SkeletonUtils.retargetClip, community discussions on world-space retargeting) — we use our own
    world-delta retarget.
  - Microsoft Rocketbox: https://github.com/microsoft/Microsoft-Rocketbox (MIT).

## Physics: water and sand (v2, `source/sim.js`)
Every wet shot is a real simulation, not a drawn wave. Each shot runs its own solver from its own start time with fixed
steps, so every render shard computes the same water. `node source/simtest.mjs` checks it: still water stays still, mass is
conserved, a bore erodes a sand hill, a square column stops a body and a round one lets it slide past.

- **Water.** Depth-averaged shallow-water equations, finite volumes, HLL fluxes.
  - Hydrostatic reconstruction: Audusse et al. 2004, with the interface bed of Chen & Noelle 2017. This stays well-balanced
    and keeps depth ≥ 0 at wet/dry fronts.
  - Manning friction n = 0.025.
  - Solid cells for walls, columns and the house.
  - An absorbing sea edge built on characteristics: the incoming wave enters, and the reflected water leaves.
- **Sand.**
  - Shields threshold: θc = 0.047, d = 0.3 mm.
  - Meyer-Peter & Müller bed load, plus a down-slope gravity term.
  - Van Rijn suspension using skin friction, at most 5 %; settling speed 4 cm/s.
  - Exner bed update with porosity 0.4.
  - Avalanching to the angle of repose: damp sand 50° (why sandcastles stand), sand under water 28°.
- **Foam** is made where the flow breaks: a bore front, Froude number > 1, or a wall hit. It is carried by the current and
  fades over about 4 s. It is drawn as a bubble lace, stretched along the flow.
- **Turbid water** comes from the sand the flow really carries.
- **Spray** drops: ballistic with air drag. Wall jets leave at about the impact speed.
- **Debris** (boats, cars, junk, a swept person) uses real sizes and masses.
  - Bodies are dragged by the current (½ρCdA|Δu|Δu) and float at their draft.
  - Coulomb friction μ = 0.5 against flat faces: a square column pins the body.
  - Low friction plus a swing torque against round columns: the body slides past.
- **Computed numbers on screen:** the push on the closed wall in r6 = ρ Σ (pressure + momentum flux) over the sea-facing face.
- **Drawing the solver's fields.**
  - The surface depth uses a cubic B-spline over 4×4 cells, sampled at a point jittered by under one cell. A wet front
    never shows the grid's stair steps, and the water surface stays continuous through the shoreline.
  - Damp sand is dark and matte. Only a fresh water film glistens, and its normal is flat because the film fills the grains.
  - Foam on steep faces (run-up sheets, breaking fronts) is white water pouring down in tear lines.
  - Drops keep the same size in the frame at any render scale.
  - The camera never goes under the solved water: when a flood reaches it, it rises like a drone, 0.8 m above the surface.
- **Feet.** Runners kick sand back at each toe-off. The toe-offs are measured from each mocap take: the frame where the
  foot leaves its lowest band. When the foot is in water, it throws spray instead.
- **Melting hill:** a real sand hill takes about a minute to go, so a2's melt is a labelled time-lapse ×20.
- **Sources:**
  - [Bollermann et al., well-balanced wet/dry schemes](https://arxiv.org/abs/1412.3580)
  - Fritz et al. 2011 (Geophysical Research Letters), Tohoku flow speeds: 2.4–11 m/s on land, ~10 m/s in Kesennuma Bay
  - Juez et al.: Exner coupling with GPU shallow water
  - [Mei et al., hydraulic erosion](https://www.cs.purdue.edu/cgvlab/papers/xmei/Kristof09.pdf)
  - [arXiv 2103.15196](https://arxiv.org/abs/2103.15196)

## Other assets
- Poly Haven (CC0): rusted spade, wooden bucket, radio transceiver, barrel, crates, tyre, lifebuoy; aerial sand, weathered
  planks, clay roof tiles and concrete textures.
- Car: Khronos glTF sample "CarConcept" (CC BY 4.0), brand marks hidden.
- Generic geometry: the tower, ramp, ladder, house, boats, fish, crab and blanket.

## Facts
- FEMA P-646, *Guidelines for Design of Structures for Vertical Evacuation from Tsunamis*: open or breakaway ground floors,
  debris impact, scour, deep foundations.
- NOAA / NWS Tsunami Safety: a tsunami is a series of waves; a receding sea is a natural warning.
- Seawater is about 1,025 kg per cubic metre.

## Build
1. Write the cues:
   ```bash
   node <probe> 'window.CUES()' > cues.json
   ```
   This takes from the page:
   - the shot times and the dig throws;
   - the debris hits, the first water over the rim, the bore at the hill and the wall hit, all from the physics runs.
2. `python3 make_events.py && python3 beach_sfx.py && python3 kit/synth.py` → `score.wav`.
3. Render on the farm with a `media/render-requests/*.json` request.
