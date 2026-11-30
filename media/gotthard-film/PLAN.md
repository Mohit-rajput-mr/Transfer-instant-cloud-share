# Gotthard Base Tunnel — production plan (from the owner's reference video)

## 1. Reference analysis ("Nothing To The GREAT Alps Tunnel", 70.4 s, 720×1280)

**Story engine:** a "But… So…" chain, problem → fix, 9 rounds:
1. Tracks
2. Too steep, so zigzag
3. Too slow, so tunnel
4. Too thick, so machine
5. Too hot, so air
6. Water, so lining and drains
7. Collisions, so 2nd tube
8. Trapped passengers, so cross passages
9. Too slow, so dig from many points

It ends on the meeting (off by 8 cm), then 35 miles and more than a mile overhead. One word of caption per beat.

**Strengths to keep**
- A relentless chain that gives a new reason to keep watching every 4 s.
- One idea per shot.
- A big-number payoff.

**Weaknesses to fix**

| Area | In the reference |
|---|---|
| Models | Toy-like: flat-colour train, Minecraft-style workers, a red ball for the machine head |
| Terrain | Generic, not the real Gotthard |
| Rock and lining | Flat textures, no light, no volume |
| Facts | "Zigzag" is wrong (the old Gotthard line climbs in loops and spiral tunnels). "Journey takes hours" is vague |
| Cross passages | Never shown in 3D |
| Payoff | The 8 cm number is never given meaning |
| Sound | Generic |
| Captions | Overlap the action |

## 2. Rules for our version
- **Format:** 9:16, 1080×1920.
- **Story:** same story and chain, but every line is verified.
- **Models:** no famous thing built from code, and no real 3D model exists for the boring machine or the trains (checked Printables, Smithsonian, NASA). So:
  - **real terrain:** the Gotthard massif from open elevation data (AWS Terrain Tiles; SRTM and others), at true scale;
  - **real photos** (Wikimedia Commons, CC BY / BY-SA / PD) of:
    - the Gotthard cutterhead;
    - the boring machines;
    - the breakthrough;
    - the tunnel itself;
  - **labelled DIAGRAMS** for the mechanism: cut-away boring machine, ventilation, drainage, cross passages, the 5 work sites. They are clearly marked "DIAGRAM", like the Perseverance parachute.
  - A side-by-side with a real photo for every hero shot.
- **Ending:** a new, verified Orbi feature: **throw a task into another space** (TaskThrow.tsx). Tie-in: every crew had its own job, and work moves to the team that needs it.

## 3. Script (final, as recorded; 90.6 s with the end card)

| # | key | narration |
|---|-----|-----------|
| 1 | hook | Trains used to climb over the Alps. Now they go straight through. |
| 2 | climb | The old Gotthard line climbs to eleven hundred and fifty metres, looping through spiral tunnels just to gain height. |
| 3 | flat | So you dig at the foot of the mountains instead. Six hundred metres lower, almost flat, and fifty-seven kilometres long. |
| 4 | machine | By hand, that would take forever. So you bring a machine with a spinning steel head that grinds through solid rock. |
| 5 | hot | But with two kilometres of mountain overhead, the rock is about forty-five degrees. So you blow in cooled air. |
| 6 | water | Then water bursts from cracks. So you seal the tunnel, and drain the water away beneath the tracks. |
| 7 | twin | One tube for both directions is risky. So you dig two, one for each direction. |
| 8 | escape | And every three hundred metres or so, a passage links them, so passengers can escape into the other tube. |
| 9 | split | Digging from two ends would take decades. So you dig from five places at once, even from shafts eight hundred metres deep. |
| 10 | meet | In October twenty ten, a machine broke through to the crew digging toward it. Off by just eight centimetres. |
| 11 | orbi | A project this big works because every team gets the right job. Orbi Transfer works that way too. |
| 12 | orbi2 | Pick up a task, and throw it into another space. It flies right in. |
| 13 | orbi3 | No account, no app. |
| 14 | end | Orbi Transfer dot com. |

Corrections vs. the reference: the old line climbs in loops/spiral tunnels (not a zigzag); on 15 Oct 2010 one TBM ("Sissi") broke through into the Sedrun drill-and-blast heading (not two machines meeting).

## 4. Scene by scene

**S1 hook (0–4 s)**
- **Visual:** dawn over the real Gotthard massif from real elevation data, at true scale. Snow line by altitude, rock faces by slope, valley haze, warm sun rim. A bright rail line traces the old route over the pass. A second line cuts through the mountain's base.
- **Camera:** a high drone glide down the Reuss valley.
- **Effects:** volumetric haze layers and light shafts.
- **Sound:** high wind, distant cowbell-free ambience, a low sub swell on "straight through".
- **Transition:** the camera dives toward the slope.

**S2 climb**
- **Visual:** the old line drawn on real terrain as it climbs. One spiral loop is shown as a glowing helix inside a transparent hillside, a cutaway of a spiral tunnel (DIAGRAM).
- **Counter:** a height counter climbs to the summit height.
- **Sound:** a rising tonal ramp, rail clacks.

**S3 flat**
- **Visual:** the mountain is sliced in half like a cake: a cross-section with real layered geology colours (gneiss and granite labels, illustrative). A flat, glowing line runs 57 km at the base.
- **Camera:** dolly along the cut face.
- **Sound:** a deep stone "slice" whoosh and a sub hit when the line locks.

**S4 machine**
- **Visual:** the REAL Gotthard cutterhead photo, with a slow parallax push. Then a DIAGRAM cut-away boring machine: rotating disc cutters, chips falling onto a conveyor, gripper pads pushing on the rock. Rock-dust particles, and a macro shot of one disc cutter rolling and cracking the rock.
- **Sound:** a heavy rotating grind, crackle and conveyor rattle.

**S5 hot**
- **Visual:** inside the tunnel (DIAGRAM interior): wet rock, shotcrete, work lights. A heat-haze shader, and a thermal-camera look that rises to about 45 °C. Then a cool blue airflow (particle streams) from a giant duct, and the colour grade cools.
- **Sound:** fan spin-up and an air rush.

**S6 water**
- **Visual:** water jets burst from cracks (particle fluid, splashes). An exploded view shows the layers: rock, shotcrete, waterproof membrane, concrete lining, drain pipe under the slab. Each layer slides in with a click.
- **Sound:** water burst, drips, then a membrane snap.

**S7 twin**
- **Visual:** an X-ray view of the mountain: two parallel tubes glowing inside translucent rock, a train light in each going in opposite directions.
- **Sound:** two Doppler passes.

**S8 escape**
- **Visual:** a ladder of cross passages lights up one by one along the tubes. Camera flies through one passage, with green exit signs. A door opens.
- **Counter:** about 325 m.
- **Sound:** door seal hiss, footsteps echo.

**S9 split**
- **Visual:** a mountain cross-section with 5 work sites. Two 800 m vertical shafts drop at Sedrun (a lift-cage dive), and the faces advance toward each other.
- **Sound:** five staggered drilling layers.

**S10 meet (slow motion)**
- **Visual:** a dark rock wall cracks, light breaks through, dust in volumetric light. Then the REAL breakthrough photo (if a free one exists). The text "8 cm" is shown next to a ruler for scale.
- **Sound:** silence, crack, cheer-free sub drop.

**S11–14 Orbi**
- **Visual:** the phone set shows the real TaskThrow UI. The task lifts and flies into "Team space"; chips appear; end card.
- **Sound:** the usual end sting.

## 5. Quality checks before sending
- Whisper check of the voice-over (WER < 0.1).
- A source for every fact.
- A real-photo side-by-side for the terrain and the cutterhead.
- No captions or toasts under the subtitles.
- Encode ≤ 45 MB.
