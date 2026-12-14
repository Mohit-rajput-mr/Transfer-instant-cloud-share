# How a boat becomes an aircraft carrier (1:48)

**Personal, non-commercial film.** The jet model is CC BY-NC-SA 4.0, so this film is not for the OrbiTransfer channel or for any
commercial use. It carries no OrbiTransfer branding. If you share it, keep it non-commercial, credit the authors below, and use the same licence.

One unbrokev2 (2026-12-14), rebuilt shot for shot on the owner's reference video, with a lightly paraphrased script. It is a chain of
"problem → fix → this is a ___". A CARRIER KIT checklist fills up, and a big keyword shows on each beat:
- jet on a boat: no room, the boat sinks → a giant ship, flattened → the flight deck;
- the deck is too short → a slingshot, 0 → 165 mph in 2 s → the catapult;
- no brakes → a hook and steel cables → the arresting wire;
- the hook misses, at the parked jets on the bow → angle the runway; full power at touchdown on purpose → the angled deck;
- 60 planes, nowhere to park → pack them in, the deck-edge elevator → the hangar;
- out of fuel → two reactors (cutaway) → 20+ years;
- the biggest target → destroyers + submarines → the strike group;
- 5,000 sailors, a barbershop, an ice cream machine → "you have built an aircraft carrier".

One deliberate change from the reference: it says "fold their wings", but the F-15E's wings don't fold, so ours says "pack them in tight".

(3D models and textures)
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
- C-13 catapult: power stroke ≈ 94 m. Launch speed for a fighter is ≈ 150–170 mph (240–270 km/h), reached in ≈ 2–2.5 s.
  - The film says 0 → 165 mph in 2 s, as the reference does; it shows constant acceleration over ≈ 74 m.
- Arrested landing: ≈ 240 km/h, stopped in ≈ 100 m (≈ 2–3 s).
  - Four cross-deck pendants about 12 m apart.
  - Steel wire rope 1 3/8 in (≈ 35 mm), 6 strands.
  - Mk 7 hydraulic engines below deck: a ram forces oil through a control valve.
- Pilots go to full power on touchdown. A missed hook (a "bolter") flies off and comes round again.
- The angled deck is ≈ 9° off the centreline.
- Deck-edge lifts are about 25 × 16 m, larger than a tennis court (24 × 11 m).
- Two A4W reactors drive four shafts. Refuelling comes after ≈ 20+ years (mid-life).
- About 5,000 people are on board with the air wing. Nimitz-class carriers have barbershops and soft-serve ice cream machines.

## Known simplifications
- The jet is an F-15E. The real carrier jet is a navalised type. The model was chosen by the owner, for personal use.
- The carrier has ≈ 60–70 aircraft; the packed deck shows ≈ 64 (real carriers keep part of the air wing in the hangar).
- The submarines are simple procedural hulls; the barbershop and ice cream machine are modelled in the repo.

Build:
- Source in `source/`: `story.js`, `detail.js`, `ocean.js`, `world.js`.
- Voice: `kit/vo.py`, then `words.py`.
- Audio: `build_audio.sh`.
- Frames: GitHub Actions, by pushing to `render/carrier-film`.
