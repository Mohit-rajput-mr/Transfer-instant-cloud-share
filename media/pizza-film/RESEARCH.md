# Realism research for "Keep the change" (2026-12-13, before the v7 rework)

Owner: "research how body motion, physics, holding work before animating; every frame must look like real life".

## 1. Walking without sliding
- Foot sliding = the walk cycle plays at a rate that does not match how fast the body travels
  (Autodesk Softimage "Controlling the Stride"; Unreal "fix foot sliding with IK retargeter"; bugnet "how to fix animation foot sliding").
- Fix used in games: **drive the cycle's playback from distance travelled** (distance matching): clip time = metres walked / the
  clip's own speed (how fast its planted foot moves backwards). The kit already measures that speed: `P.cycleSpeed(clip)`.
- Slow moves: shorten the stride (or use the walk_start / walk_stop clips), never play a normal stride in slow motion.
- Last layer: foot locking (a planted foot keeps its world position until it lifts). `P.ground(plant)` keeps feet on the floor.
- Turning on the spot slides too: turn while walking, or use the Rocketbox `m_turn_left_60_to_walk` style clips.

## 2. Handing an object over (the pizza box)
- Human–human handovers have four phases (Frontiers in Psychology 2023 systematic review): reach and grasp, transport,
  **transfer (both hold it at once)**, end. The giver adapts to the receiver.
- The transfer point is roughly midway between the two people, about waist to chest height, arms half extended.
- Hands move with bell-shaped (minimum-jerk) speed profiles (Lockwood et al.): use 10u³−15u⁴+6u⁵, not linear lerps.
- The giver lets go only after the receiver's hands carry the load; the receiver pulls it in to his body.
- A kneeling giver does not hand a box up to a standing man: Leo stands up first, then offers it.

## 3. Reaching
- Arm IK alone stretches a straight arm and the shoulder pivots oddly (Final IK forum). Distance past ~0.55 m from the shoulder is taken
  by the spine (lean) and hips, or by a step. Full-body IK (Unreal FBIK, Maya FBIK) spreads it: arm, then chest, then hips.
- Rule for this film: if a target is farther than 0.5 m from the shoulder, lean the spine first (up to ~0.4 rad), then step.

## 4. Holding things
- Contact solver (media/pizza-film/source/grasp.js): skinned hand vertices against the object's shape, 0.5 mm off its surface,
  fingers curl until contact. Every held object goes through it. A coin is held by its rim between the thumb and index pads,
  face to the camera (not inside a fist).
- Load bearing: heavy things (bucket of 4,000 cents ≈ 10 kg) hang from a straight arm by the bail with the shoulder pulled down and the
  body leaning away; two hands (bail + bottom) to pour.

## 5. Filming with a phone
- Upright phone 25–35 cm in front of the face, a little below the eyes, **back camera pointed at the subject**, the filmer's eyes on the
  screen, elbows in; the phone follows the subject.

## 6. The coin facts
- 1943 cents were zinc-coated steel; a few were struck on leftover bronze blanks. Steel sticks to a magnet; bronze does not
  (US Mint kids site; Wikipedia "1943 steel cent"). A strong magnet is needed; a fridge magnet still lifts a steel clip.
- Weight check: bronze ≈ 3.11 g, steel ≈ 2.70 g (APMEX). A kitchen scale reading in 0.01 g shows it.
- A 1943 bronze cent sold for about $1.7 M in 2010 (PCGS CoinFacts) → "over a million dollars" is true.

## 7. Process changes (because frames were not looked at closely enough)
- Each scene is reviewed at 2 frames per second on a contact sheet at readable size, plus full-size crops of every hand contact,
  before the GitHub render. Hand QC sweep (clearance ≥ 0) and a foot-slide check (planted foot moves < 1 cm) run over the whole film.

Sources: autodesk.com Softimage "Controlling the Stride"; dev.epicgames.com "fix foot sliding with IK retargeter";
bugnet.io "how to fix animation foot sliding"; frontiersin.org 10.3389/fpsyg.2023.1147296 (handover review);
arxiv.org 2310.00723 (HOH handover dataset); groups.google.com final-ik "Clavicle in Full Body Biped IK";
dev.epicgames.com "control rig full body ik"; kids.usmint.gov 1943 copper penny; en.wikipedia.org 1943 steel cent;
learn.apmex.com "how can I be sure my 1943 steel penny is real"; pcgs.com coinfacts 1943 bronze.
