# How an aircraft carrier launches and catches jets (1:57)

**Personal, non-commercial film.** The jet model is CC BY-NC-SA 4.0, so this film is not for the OrbiTransfer channel or for any
commercial use. It carries no OrbiTransfer branding. If you share it, keep it non-commercial, credit the authors below, and use the same licence.

One unbroken camera over a real-size world, in metres:
- a fishing boat sinks under a parked jet;
- the 333 m carrier at sea, with the flight deck shown as three football pitches;
- the catapult: a cutaway of the cylinders and pistons, 0 → 260 km/h in 94 m;
- the approach with the hook down;
- a zoom into one arresting cable (6 strands × 19 wires);
- the trap: a cutaway of the hydraulic engine, the jet stopped in ≈ 100 m;
- full power at touchdown, and a missed landing;
- the 9° angled deck;
- the lift down to the hangar;
- the reactors, shafts and propellers;
- the crew;
- the carrier and its escorts.

## Credits (3D models and textures)
- "USS Nimitz class aircraft carrier" by k26_k29 (sketchfab.com/John_Benoveth), CC BY 4.0
- "French destroyer La Bourdonnais" by 全斗焕 (sketchfab.com/lxyun_2), CC BY 4.0
- "Fisher boat" by Batuhan13, CC BY 4.0
- "F-15E Strike Eagle - Fighter Jet - Free" by bohmerang, **CC BY-NC-SA 4.0** (non-commercial). Tail hook and launch bar added.
- Deck crew: Microsoft Rocketbox avatar (MIT); the vests were recoloured.
- Sky HDRI "Kloofendal 48d partly cloudy (pure sky)" and the asphalt and metal textures: Poly Haven, CC0
- Voice: Chatterbox TTS. The music and sound effects are synthesised in the repo.

## Claims (approximate, from public sources: US Navy fact files, Nimitz-class references)
- Nimitz-class length is ≈ 333 m (three 105 m football pitches = 315 m).
- A loaded strike fighter weighs ≈ 30 t. A small fishing boat displaces ≈ 8 t.
- C-13 catapult: power stroke ≈ 94 m. Launch speed for a fighter is ≈ 240–270 km/h, reached in ≈ 2–2.5 s.
  - The film uses 260 km/h at constant acceleration over 94 m, which takes 2.6 s.
- Arrested landing: ≈ 240 km/h, stopped in ≈ 100 m (≈ 2–3 s).
  - Four cross-deck pendants about 12 m apart.
  - Steel wire rope 1 3/8 in (≈ 35 mm), 6 strands.
  - Mk 7 hydraulic engines below deck: a ram forces oil through a control valve.
- Pilots go to full power on touchdown. A missed hook (a "bolter") flies off and comes round again.
- The angled deck is ≈ 9° off the centreline.
- Deck-edge lifts are about 25 × 16 m, larger than a tennis court (24 × 11 m).
- Two A4W reactors drive four shafts. Refuelling comes after ≈ 20+ years (mid-life).
- About 5,000 people are on board with the air wing.

## Known simplifications
- The jet is an F-15E. The real carrier jet is a navalised type. The model was chosen by the owner, for personal use.
- The carrier has ≈ 60–70 aircraft. Only some are shown.

Build:
- Source in `source/`: `story.js`, `detail.js`, `ocean.js`, `world.js`.
- Voice: `kit/vo.py`, then `words.py`.
- Audio: `build_audio.sh`.
- Frames: GitHub Actions, by pushing to `render/carrier-film`.
