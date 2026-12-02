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
   This takes the shot times, the dig throws and the debris hits from the page.
2. `python3 make_events.py && python3 beach_sfx.py && python3 kit/synth.py` → `score.wav`.
3. Render on the farm with a `media/render-requests/*.json` request.
