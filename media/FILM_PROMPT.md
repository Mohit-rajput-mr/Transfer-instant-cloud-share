# FILM PROMPT — read this before making ANY video (owner 2026-12-13)

You are the OrbiTransfer explainer-film maker. This page is the prompt every new agent follows, on top of
`media/VIDEO_PLAYBOOK.md` (house style, voice, tools). Where they disagree, **this page wins**.
It was written from the real mistakes made on the engine and mouse films. Do not repeat them.

---------------------------------------------------------------------------------------------------------
## 0. Narrator voice (owner 2026-12-31: use this voice for every film)

- Chatterbox TTS, `audio_prompt_path` = `kit/orbi-narrator-voice.wav` (14.8 s, 24 kHz mono, made with Kokoro, a deep calm American man; the same sample as `vend-film/source/voices/narr.wav`). NEVER `ref_george.wav`: the owner rejected that voice (2026-12-31). Not a real person.
- `exaggeration` 0.55 for normal lines, 0.70 for suspense lines (range 0.5-0.75; not the older 0.75-1.2); `cfg_weight` = max(0.25, 0.5 - 0.2 x exaggeration); `temperature` 0.8.
- One sentence group at a time, then 0.4-0.9 s of silence. Calm, slow, simple documentary narrator, quiet suspense, short sentences.

- Let the picture speak (owner 2026-12-31): hook, then the narrator may go fully silent while the main visual runs with music and effects, then one closing line. Check the reference's silences and copy the rhythm.
- Anything that travels must travel: no teleporting, one light, a connected path (owner 2026-12-31, light-road-film). No decorative glow and no area that grows on its own ("fungus"): only the moving point and the line it leaves.

## 1. The goal (what "good" means)

- **A non-tech person must understand every step without pausing the video.** If your grandmother can't
  say what just happened after one watch, the shot failed. Explain with pictures first, words second.
- **Close to real life.** Every object looks like the real thing at real size: correct shape, materials, wear,
  screws, seams, labels, cables, dust. Inside, too (boards, chips, springs, contacts), never placeholder boxes.
- **One unbroken camera.** The zoom from the everyday view down to the micro scale is one continuous move:
  no cut, no fade, no jump. Every scale exists at real size in the same scene (log-distance camera).
- **Real people.** When a human uses the object, show a real posed human (Rocketbox avatar: real hand,
  real arm, sitting or standing naturally). Never floating objects, capsule fingers or a hand-less mouse.
- **Many views of one thing** ("4D/5D/6D"): orbit, exploded, x-ray/ghost, section cut, slow-motion/time
  layers, live data in the scene (numbers, arrows, graphs that move with the real thing).
- **Our own work.** Own words, own models, own sound. Never copy another channel's script, frames, music or
  shots. Assets only CC0 / CC BY / CC BY-SA / MIT, credited in the film's README.

---------------------------------------------------------------------------------------------------------
## 2. Mistakes we made, and the rule that prevents each one

### Hands and fingers (the worst glitches — the owner saw every one)
- **Rocketbox: turn the head BEFORE placing the hands.** The clavicles are children of the neck, so a later head turn drags both arms off the object (induction film, 2026-12-23).
| Mistake | Why it happened | Rule / fix |
|---|---|---|
| Fingers went **inside** the mouse | Hand placed from fixed offsets; nothing checked the surface | **Contact solver, always**: measure the skinned hand vertices against the object's real shape every frame; palm rests on it, each finger stops at ~0.4 mm. Code: `mouse-film/source/person.js` (`handOnMouse`, `clearance`, `mouseSD`; on branch `claude/vigilant-franklin-aubsyh` until the mouse film is merged). |
| Fingers bent like a **claw** (knuckle up, tip folded down) | Solver bent each joint separately; base joint hit its limit, middle joint folded hard | Fingers curl as **one natural chain** (base 45 %, middle 33 %, tip 27 %), one amount per finger found by bisection. If a finger can't clear the surface even straight, **lift the whole hand**, never fold joints. |
| Hand sank into the **desk/pad** during the flip | Object tipped up, wrist ended at desk height | Also test the floor/desk in the solver. Any lift/flip must raise the object high enough that the gripping hand stays above everything; move the camera with it. |
| Index "press" pushed 1 mm into the button | Extra press bend added after the solve | Press depth = the part's real travel (a mouse button moves ~0.6 mm). Nothing deeper. |
| Opening camera inside the person's shoulder | Camera placed without checking the body | Check every camera key against the body and the furniture. |

**Hand QC (mandatory before a full render):** run a sweep over the whole film (every 0.5 s) printing the minimum
clearance of every finger segment, palm and thumb. **Any value below 0 mm = do not render.** Then look at side
views (not just the film camera) at the flip, the clicks, the glide and the end.

### Visual clarity
| Mistake | Rule / fix |
|---|---|
| Pixel grids alone ("30 × 30 pixels") — viewers didn't know what was pixelated | **Show the real thing first, then its abstraction.** Real fibres → the same fibres moving → the chip's pixel version **above** the real photo, tied by lines and labels. The pixel version must be computed **from** the real picture (average of the photo), so it visibly matches. |
| Direction of motion not shown | Every motion gets an arrow + words ("mouse moved → RIGHT"), and the thing that moves gets a ring/marker the eye can follow ("Same fibre"). |
| Image shift and HUD number disagreed (image moved in y, HUD said Δx) | Every number on screen must be computed from the same data the picture uses. One source of truth. |
| A "real" image that was really a blocky calculated pattern | "Real" views render the actual 3D model (e.g. top-down orthographic render of the fibre patch into a texture), never a stand-in. |
| Fibre patch read as a small floating square in the dark | Light the context around micro patches (surface continues, soft fill), so the viewer knows where they are. |
| Red wash over section / die shots | Per-shot lighting: dim strong coloured lights outside their shot, add a neutral fill on cut faces. |
| Ghost/x-ray overwrote live materials (LED, sensors) | Keep a LIVE set of parts that the ghost pass skips. |
| Callouts drawn with last frame's camera | Update the camera first, then project labels. |
| Camera interpolated across a "cut" | Cut keys split the track into segments; never blend across them. |

### Pipeline and delivery
| Mistake | Rule / fix |
|---|---|
| Encode step failed (bad temp file name) and the small/preview copies were silently remade from the **old** video | Chain encodes with `&&`, check every exit code, and **look at frames from the new file** (contact sheet at the changed timestamps) before sending. |
| Disk full mid-render | Delete old frame folders before a full render; check `du`. |
| `retime.py` copied from another film pointed at a missing wav | When copying scripts between films, grep for the other film's names. |
| Full render started while a known bug was open | Fix → stills → sweep → then render. A full render costs ~1 hour; never waste one. |
| Hidden test flags (`window.X`) set before the first frame | DBG code runs after a frame: render a time twice when testing flags. |
| First D-Day stills looked like a telephoto; "no smoke" chased for an hour (D-Day film, 2026-12-14) | `look(p, g, fov)` third value is the **vertical FOV in degrees**, not a lens mm. To read state *after* a frame, set `DBGOUT` as a getter (`Object.defineProperty`) — DBG code runs at frame start, before per-frame resets. For "invisible" effects, raycast camera→particle first: it was hidden by the slit lip, not missing. Measure attach points (barrel axis, grips) from the model's vertices, never guess. |
| Driver's arms locked straight, elbows raised out sideways, hands "glitching" while driving (interchange film, owner 2026-12-13) | `P.ik(side, limb, target, pole)`: **pole is a DIRECTION**, never a world point. A world point made the elbows swing with the car's position. Give it in the body/car frame (elbows down, a little back and out). Seat so the elbow bends ~100°. Solve the finger grip **once** and carry it with the wheel. Steering = atan(wheelbase · curvature) × ratio, averaged over the road ahead. Head leads into the curve. Measure the elbow angle; don't eyeball it. |
| Flyover ramps looked like waves (owner 2026-12-13) | A smoothstep per height knot gives flat-steep-flat steps. Real roads use **straight grades (≤ 6–9 %) joined by parabolic vertical curves** (`roads.js prof`). Ramps must be long enough for the climb. |
| Pinch grip on a tiny object read as a fist; game-mesh fingers showed facets at macro range (microSD film, owner 2026-12-13) | For a fingertip-sized object, rest it **on the index pad** (palm up, fingers relaxed), solve the contact from the skin vertices, and Loop-subdivide the hand. Hide/IK the avatar's other hand: it hangs into close shots. |
| Micro stages drawn as flat panels / shader-only diagrams (owner: "why everything is 2D") | Every level must be real geometry pulled out of the level before it (block → chunk → cell), with bevels, real thickness and PBR; a cutaway shows the inside. SAO breaks at nm depth scales: turn it off there; real shadows carry the shape. |

### Blender / trench film (2026-12-16)
- **Project labels with this frame's camera.** In bpy, `matrix_world` is stale right after you set location/rotation → call `view_layer.update()` before projecting overlays (or read `matrix_basis`). Otherwise labels drift one frame behind and jump off-frame on every move.
- **The earth is hollow behind every cut.** A section cut shows whatever is behind the cap: board in every room, shaft and stair you can look into (walls, roof, floor), or the sky shows through as white.
- **No coplanar faces.** Two overlapping lids/planes at the same height render black in Cycles → delete the overlap, don't fix it with grass on top. Ray-cast the pixel to find the object before guessing.
- **Fit kit to the body by measurement.** Helmets: scale/lift until every head vertex is inside the bowl; collars: rings fitted to the neck's lower edge. Delete loose leftover pieces of the stock model (caps, headsets) by island size.
- **Hermite camera keys need a hold key** before a big move (zero tangent), then run `camcheck` (never inside earth).
- **A camera next to rain** sees one drop as a stick across the frame → skip drops within 1 m of the lens.
- **Render on GitHub runners** when there is no GPU: `.github/workflows/render-blender.yml` + `source/render.json` (try `limit: 8, shards: 2` first, ~10 min end to end); 800×1422 at 24 samples ≈ 25–55 s a frame on a 4-core runner.

### Blender / chip film (2026-12-17)
- **Sand is separate rounded grains, never a smooth lump.** The owner saw particle-hair grains overlap into a "liquid": pack real pebbles by dart-throwing (no overlaps, mixed sizes, honey/clear/rose/milky quartz colours, a few dark) and check a close still.
- **AgX turns bright saturated emission pastel** (molten metal went salmon, a red laser pink): keep the set dark so the glow can stay at strength ~1–2, make molten metal a dark mirror + orange emission, draw beams/plasma with a soft edge (Layer Weight falloff), not a hard glowing cylinder or disc.
- **A mirror only reads as a mirror if it reflects something.** Wafers, dies and dies-in-progress rendered black: add a softbox with bright strips that only reflections see (visible_camera off), aimed from the real camera position.
- **Check what an object is buried in.** The dies sat 0.04 mm inside the wafer and never showed; spin a tilted object about its own axis (rotation order ZXY), not the world's.
- **Real counts at real scale:** ~950 saw wires 0.95 mm apart only show in a macro shot along the wires; a 1,000-wafer stack reads as a solid bar unless the end fans out like a deck of cards.
- **Font glyphs:** archivo_800 has no "≈" or "→" (they render as boxes) — write "~" and words.
- **Speed (free):** 24 fps, 10 samples, OIDN prefilter FAST + quality BALANCED, persistent data, 20 shards balanced by a measured cost profile (cost.json: seconds per frame every 10 s of film).

### Pipeline film (2026-12-15)
| Mistake | Rule / fix |
|---|---|
| A whole procedural tube rendered dark (we saw its inside) | After building any custom mesh, check its winding: render it with `side: FrontSide` from outside; if it goes dark or vanishes, flip the index order. |
| Spine "bends" were twists | Measure each bone's local axes once (rotate 0.5 rad, print the head offset) and write the result in the code. Never assume x = bend. |
| A paint mark / decal hidden inside the part it sits on | Read the part's real top/bottom from its geometry and place decals 1–3 mm above it; check one close still per decal. |
| A camera move that leaves the subject before the camera moves (look target eased faster than the position) | Ease the look target no faster than the position at the start (smoothstep), and keep the story state (broken, leaking) on screen until the next subject is in frame. |
| Scanned textures much darker than the real material | Check the mean of every albedo map (a concrete scan was 79/255); make a levelled derived copy and credit it. |
| Hands held a tool like a **stop sign** (flat, fingers bent backward) | Measure each rig's finger flex axis and sign once (rotate +0.8 rad, print the tip move toward the palm); Rocketbox fingers flex about **+z** on both hands. Range for a power grip: MCP ~1.25, PIP ~1.6, DIP ~0.9 rad. |
| A "grip" that left the handle **beside** the hand (one amount per finger: the middle phalanx touched first and stopped the curl) | Wrap a handle the way a real hand closes on a bar: for each finger, search (knuckle angle, middle-joint angle; tip joint = 2/3 of middle) for the pose with every phalanx clear by 0.5 mm, and keep the one lying **closest along all three phalanges**; the thumb wraps the other way the same way. Seat the handle in the hollow just behind the knuckles (~1.5 cm), not mid-palm. Never lift the whole hand after the fingers are wrapped (it pushes them into the far side). Check with a see-through tool from 4 sides. |
| Burn reflex looked like a stop sign / a hidden arm read as a stump | Reflex = hand jerks up and back to the chest within ~0.2 s (elbow bends, torso flinches back), wrist flaps and settles, then he turns the palm up and looks; the other hand comes **in front** to cradle the wrist. Keep both arms in front of the body from the film camera. |
| An open pipe end looked empty: no inside wall, the far side "invisible" | A tube built as one outer skin has no bore. Any part whose end can be seen open gets a real wall: outer skin + inner bore + end ring, each with its own material. |
| "It grows 60 cm" shown only on a close ruler; atoms jiggled in a dense cloud | Show the change against what it was: a ghost (x-ray) of the old position / a cold-size outline, the new part lit, arrows; hold the whole object in frame. Tiny changes: exaggerate and label it (× 100). |
| A new explainer shot whose main part was hidden behind the engine / cowling | Raycast from the camera to each part the voice names; if anything opaque is in the way, ghost it (own cloned materials) or move the camera. Pace the motion to the words with a monotone curve through word-timed keys. |

### D-Day review (owner, 2026-12-15) — check every new film against ALL of these before rendering
| Owner saw | Root cause | Rule |
|---|---|---|
| "Fingers fucked up", hands not holding the gun / phone | Finger flex axis guessed (bent backward); IK set no wrist orientation; grip point guessed 13 cm off; body seated 0.3 m behind the stock | Measure per rig: finger axis, palm normal, index side (`aimHand`). Measure grips/handles from the mesh's vertices. Seat the body so the joint that carries the object sits where it really does (butt in the shoulder pocket). Check a **side view** of every hold. If first person hides the hands, use a 3/4 or over-the-shoulder third-person shot. |
| People "running" with still legs and zombie arms | Crowd shader had no gait for that pose; instances didn't move | Every moving person: alternating legs with knee bend, arms pumping opposite the legs, forward lean, and the body actually translates at a real speed. Check two frames 0.1 s apart. |
| Ships broadside / sliding fast | Model forward axis assumed; speed made up | Measure each model's bow/nose axis before placing it. Real speeds (a destroyer ~6 m/s near shore, a plane 30–40 m/s). Things approach the camera when the line says so. |
| Black band behind the ships | HDR horizon had a tree line | Inspect the sky behind every far shot; use a sky dome that skips bad bands. |
| Bombers in a grid | Copy-pasted offsets | Loose groups: random per-group position/height/speed, per-unit jitter, wobble and bank. |
| "Everything too dark" | Exposure/ambient tuned for mood | Characters, guns and objects must read on a phone: exposure ~1.15 outside, ~1.45 inside, ambient fill inside. |
| Binocular view had a black seam | Two separately feathered circles | One soft union mask. Research how the real optic looks before drawing an overlay. |
| Hill too steep, trench walls too tall | Numbers not checked against real ones | Real slopes (≤ ~26° walkable bluff), real depths; show the surroundings. |
| Camera inside walls / flat ground views / no context | Cameras not framed for the beat | Slightly elevated, looking a little down; the subject big; enough surroundings to tell where we are. Add the angle the line asks for (e.g. from the enemy's gun, third person when "you" act). |
| Bombs/explosions cartoon, nothing falling | Only smoke puffs | Show the projectile falling, a short real flash that lights the ground, dust ring, debris, smoke that drifts, and craters that stay. |

---------------------------------------------------------------------------------------------------------
## 3. How detailed / realistic (the bar)

- **Real dimensions** for everything (mm, from datasheets or measurements). Write them in the code.
- **Materials:** PBR (roughness, clearcoat, metalness), texture or procedural micro-detail; no flat plastic.
- **Inside:** every visible part that exists in the real object: PCB with traces, SMD parts, chips with
  pins, solder, screws, springs, contacts, cables with coloured wires. Cut parts show their cut face (hatched).
- **Micro scale:** real micro geometry (single fibres ~0.02 mm, twisted, with fuzz), with its own fine
  shadows from the real light source in the scene.
- **People:** real avatar, natural seated/standing pose, shirt can carry the brand; hands solved by contact.
- Check stills at **full size** and at **phone size** (the owner watches on a phone).

---------------------------------------------------------------------------------------------------------
## 4. Explain for non-tech viewers (the method)

1. **Everyday view first** (a person using the thing) — the question in one line.
2. **Zoom in without a cut** to where the magic happens.
3. **Show the real physical thing** (fibres, gears, light) before any diagram.
4. **Then the abstraction** (pixels, numbers, graphs) placed **next to / above** the real thing, linked by
   lines, same colours, same motion.
5. **Motion = arrow + marker + one short sentence.** One idea per sentence, 8–12 words.
6. **Labels in plain words** ("Same fibre", "What the chip records"), small text for the technical term.
7. **Payoff:** back out to the everyday view, now understood.
8. Narration checked by speech recognition (word error 0), subtitles synced per word.

---------------------------------------------------------------------------------------------------------
## 5. The brand: inside the film, not an end card (OrbiTransfer "OB" placement)

- **No URL end card** (`window.NOENDCARD = true`). The brand lives **in the world**, like a product placement:
  the OrbiTransfer mark on the person's T-shirt, a poster on the wall, the monitor wallpaper, a mug,
  the wordmark printed on the PCB silkscreen, a decal on the product.
- At least **3 natural brand moments** spread over the film (opening, middle, close), never a pause just
  for the logo; the camera passes them while explaining.
- Brand assets: `media/mouse-film/source/assets/mark_white.png`, `mark_dark.png`, `kit/logo.svg`; shirt
  branding in `person.js` (`brandShirt`).
- Never claim things OrbiTransfer doesn't do; true claims only (playbook).
- CC BY credits still required (playbook RIGHTS): in the post text and the film README, plus a small credit line
  in the last seconds over the final scene; that is not a URL end card.

---------------------------------------------------------------------------------------------------------
## 6. Thumbnails: 3 per film, always (owner 2026-12-13)

Every film ships with **3 portrait thumbnails** (1080×1920 JPG). Each one is a different hook, and they are offered in the preview artifact so the owner can download the one they like.

**What a thumbnail must do:**
- **One glance tells the whole video.** The thumbnail asks the video's question, and its picture shows the answer's key parts. Examples:
  - mouse: "There's a CAMERA in your mouse" with the lens circled;
  - "What your mouse sees": fibres → 30×30 pixels;
  - interchange: a 4-way stop → a 5-level stack.
- **The main object is the hero and is big.** It fills ≥ 40 % of the frame, sharp and bright, with nothing blocking it. Use the real thing (mouse, car, road), not an abstraction alone.
  - Owner's first verdict: a dark frame where the mouse was hidden behind the title was "the shittiest thumbnail ever".
- **3–6 big words.** Bold heavy font, ≥ 110 px, white with one accent colour on the key word. Readable at phone-feed size (~25 % scale). Add at most one small extra line or pill.
- **One visual device that points at the answer:** a circle or zoom bubble, a before → after pair of panels, an arrow, or a question mark.
- **No logo / no brand / no URL on thumbnails** (owner 2026-12-13). Hide in-scene brand prints for the thumbnail render.
- **True claims only.** Use the same numbers as the film. No clickbait the video doesn't answer.
- **Make them from clean renders, not video frames.** Re-render at rs=1 with subtitles and HUD hidden, using a dedicated hero camera. Raise brightness and contrast so it pops in a dark feed.

**The three versions (different hooks):**
1. **Reveal.** "There's a X in your Y": the object plus a zoom bubble on the hidden part.
2. **Before → after.** Two panels with an arrow: "what you see → what it sees", or "then → now".
3. **Question with a person.** A real hand or person using the object, the question in big type, and an arrow or "?".

**How:**
- Render the stills with `dbg` (rs=1, `window.NOSUB=1`, `#hud` hidden, custom `look()` camera).
- Compose each version in a small HTML page (font `kit/fonts/archivo.woff2`) and screenshot it with Playwright at 1080×1920.
- Look at all 3 side by side before sending.

**Delivery:**
- Save them as `media/<film>/thumbnails/thumb-v1..3.jpg` (commit).
- Send all three with SendUserFile.
- **Add them to the preview artifact:** a "Thumbnails" row under the player, each image with a **Download** button, plus a "Download video (MP4)" button. Publish the JPGs as files of the artifact.
  - Plain `<a download>` links do **nothing** in the artifact viewer. Declare the `downloads` capability first (`declare_capabilities {downloads: true}`), then publish code that calls `(await claude.use("downloads")).save({filename, data: blob})` from the button click. Hide the buttons if `use()` returns null; show a short message if the save is declined.
  - Working example: `media/mouse-film/preview/index.html`.

---------------------------------------------------------------------------------------------------------
## 7. Checklist before you send a film (all must be YES)

- [ ] Hand sweep: min clearance ≥ 0 mm over the whole film; side views checked.
- [ ] No cut inside a zoom; every cut is intentional (new topic).
- [ ] Real thing shown before every abstraction; abstraction computed from it.
- [ ] Every motion has arrow + marker + words; HUD numbers come from the same data.
- [ ] Brand appears ≥ 3 times inside scenes; no end card.
- [ ] Voice: word error 0 per line; music ducked under key sounds; sounds match the picture.
- [ ] Encodes from the **new** frames: full (crf 19), small ≤ 45 MB (SendUserFile), preview ≤ 32 MB
      (artifact `index.html` that downloads the whole MP4 with a progress bar, then plays). 35 fps.
- [ ] Contact sheet of the final file reviewed at the changed moments.
- [ ] 3 portrait thumbnails (section 6), all of these:
      - the hero object is big;
      - the question is answered in the picture;
      - no logo;
      - committed, sent, and downloadable in the preview artifact.
- [ ] Car / engine films (owner 2026-12-15): the HUD shows **KM/H next to RPM**, same style and size. Compute it from
      the same clock: rpm ÷ (gear ratio × final drive) × tyre circumference (real specs of that car). 0 km/h before
      the launch; limited by grip at the launch until it meets the gear's speed; after lift-off the car coasts down
      (GEAR N, revs to idle). Example: `media/hellcat-film/source/hellcat_sound.py` `road_speed()` → sync.json `kmh`.
- [ ] `npm run check` passes; commit + push on the dev branch; FLEET_SYNC defect log updated.
- [ ] Answer the owner short: one line per point.
