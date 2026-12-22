# REFERENCE FILM RULES — how to make a film when the owner attaches a reference video (owner, 2026-12-01, hard rule)

The owner sends a reference Short (Zack D. Films style or similar) and says "make this". That means: **the same topic,
facts and story flow, told in OUR OWN words with OUR OWN gags, and clearly better in 3D, detail, textures, camera and
sound.** Inspired by, never copied (owner 2026-12-07, copyright: protects the channel from claims/strikes).

**Copyright line (owner 2026-12-07, hard rule — overrides anything older below):**
- FREE to reuse: the idea, the topic, the true facts, the general order of explanation, the kind of joke.
- NEVER copy: their sentences (rewrite every line in our own words), their unique gags shot-for-shot (make our own
  twist), their exact scene-by-scene cut, any of their audio (no voice, music or sound-effect clips — not even one bang;
  measure numbers from it if needed and build our own sound), any of their frames.
- Check before sending: no line of ours matches a reference line word-for-word (compare against the transcript). Approved examples: `media/gotthard-film/OrbiTransfer-gotthard-v4-9x16.mp4`
(source `media/gotthard-film/v2/`) and Infinite chocolate v3 (`media/chocolate-film/`, owner: "NICE"). The first attempt at that film was rejected; v2→v4 fixed it. Every mistake below
really happened. Read all of it before you start.

**Reference remakes match the reference frame by frame (owner 2026-12-22, hard rule — after Flamingo v1 was rejected):**
- Same staging, same locations/sets, same body actions, same order, start to end. Make a 2 fps sheet, write one row per
  beat (time → what is on screen → what the character's body does) and build each shot to match that row.
- Show every action literally (she actually eats the berries; the berries go down to her stomach; THEN she turns blue).
- NO thumbnail frame / fast trailer opening on a reference remake: open the way the reference opens.
- Still our own words, voice, sound and models (copyright); the close visual match overrides "no exact scene-by-scene cut".

## 0. Getting the reference
- YouTube blocks downloads from the cloud sandbox ("Sign in to confirm you're not a bot"). Do not fight it. Ask the owner
  once to upload the MP4 / screen recording into the chat. You can read the title with
  `curl "https://www.youtube.com/oembed?url=<link>&format=json"`.
- Save it as `media/<film>/reference/reference.mp4`; make a 2-frames-per-second contact sheet and READ EVERY FRAME.
- Transcribe it (Whisper, `media/kit/vo.py` venv). Write `OWNER_BRIEF.md` (owner's words, verbatim) and a `PLAN.md`:
  one row per line → what the reference shows → what we show (better).

## 1. Story and dialogue — same beats, our own words
- **Same beats, same order, own words.** Cover every point the reference makes, in the same order, but write each line
  fresh in our voice (simpler, clearer, a true extra fact where it helps). No dropped beats, no made-up facts.
  (v1 of Gotthard invented content and skipped beats → rejected; v4 kept the beats — keep that, but reword.)
- If the reference isn't English, write our own English lines for its points (no literal translation of their script).
- **Act out every line.** Each line = a problem shown, then the fix shown. Never a diagram standing in for the action.
- **Keep the reference's KIND of "illogical but fun" gag, with our own twist** (not their exact joke shot-for-shot) — that is why these films go viral: rails dropping from the sky,
  a train charging diagonally up a hill and sliding back, a mountain-thick wall erupting with tiny workers at its foot,
  a machine falling out of the sky, two trains actually crashing, the camera flipping upside down. Find every such gag
  in the reference and do our own, bigger version of it. Add more where a line is otherwise static.
- **People show emotion**: bored, angry, sweating, shocked, scared — faces and body language, not just labels.
- **Not an ad** unless the owner says so: no product lines in the story.
- **The ending, ALWAYS (owner 2026-12-01):** the last voice line is `"Orbi Transfer dot com. Now you know."` (key `end` in
  script.json) over the end card, which shows the logo, `orbitransfer.com` and `NOW YOU KNOW` (kit default: `H.frame("")`).
- Facts must be true (check them). Counters/labels on screen use real numbers.

## 2. Visual quality — "high end only" (also CLAUDE.md + MODEL_SOURCING_RULES.md)
- All CGI. **No photos, no screenshots, no reference frames** in the film.
- **Real models for real things** (trains, vehicles, landmarks, statues, people): source a licensed model
  (CC0 / CC BY / CC BY-SA / VRM licence allowing commercial use) — never build them from boxes and cylinders.
- **Vehicles**: full length (e.g. a 7-car train, not 2), every car with bogies, wheels, underfloor equipment, gangway
  bellows, roof units, pantograph. Check it from ABOVE and from below: a mirrored/cut mesh once lost its roof and showed
  the inside ("looks 2D") — always render a top view before rendering the film.
- **Realistic people (owner 2026-12-01: "more natural, why is his skin stretchy")**: use the Microsoft Rocketbox avatars (MIT,
  real clothes + scanned-style textures, authored skin weights → no stretching): `media/kit/rocketbox.js`
  (`loadRocketbox`, `pose({ "Bip01 L UpperArm": [0, 58, -20], "Bip01 R UpperArm": [0, -58, 20] })` = relaxed arms, `xray(k)`
  = glass body). More avatars: `git clone --filter=blob:none --sparse https://github.com/microsoft/microsoft-rocketbox`.
  NEVER the BodyParts3D anatomy man with shell clothes as a person (painted-on shirt, stretched skin). Set the pose EVERY
  frame — the farm renders shards out of order, a pose set in one shot leaks into others.
- **Expressive cartoon-free faces**: if a film needs facial acting, try the Rocketbox `_facial.fbx` first; the VRM sample is anime-styled.
- **People (older note)**: use the rigged expressive character `media/kit/models/vrm-sample/person.vrm` through
  `media/gotthard-film/v2/person.js` (`makePerson`, `pose`, `aim`, `face({ happy|angry|sad|surprised|relaxed|blink|aa|oh })`,
  `hold(tool)`). Never the BodyParts3D anatomy scan for acting (its sleeves/shoulders tear when arms move) and never
  faceless mannequins. Dress them for the job (hi-vis, hard hat with lamp, long trousers). Test every pose in the pose
  lab (`poses.js` + `t = 1 + 0.1·i`) before rendering — no hands through bodies, no tools through legs.
- **Terrain/rock/water**: real elevation data where it's a real place; PBR textures (Poly Haven); water as thin
  translucent streams with spray, not white sticks; rocks as lit faceted chunks, not black balls; dust light, never a
  white-out that hides the action.
- **Lighting**: a visible sun outdoors; raking light so objects read as 3D (a flat-lit white train looked 2D).

### 2b. Physics and realism — "GTA 7" (owner 2026-12-02, hard rule)
The film must be to the reference what GTA 6 is to GTA 3: better in EVERYTHING — models, materials, light, and above all
**physics**. Every substance moves the way it really does, driven by a simulation or real measured numbers, never a keyframed
guess: sand/dust/dirt as particles with gravity, drag and settling (they pile at their angle of repose, ~30–35°); water with
splash, spread and soak; grass and feathers bending with wind/springs; cloth draping; rigid bodies with real mass, bounce and
friction; animals with their real gait timing (a hen walks ~2 steps/s, head-bobs each step). Light from the real sun/sky
for the scene's time of day; shadows, contact shadows, wet/dry surfaces. Before shipping, ask of each shot: "would this look
real in a high-end game?" If not, fix it or change the shot. Low reference quality is never an excuse — we make the improved version.

## 3. Camera
- The subject fills the frame and is fully visible. Mistakes we made: train only a sliver at the edge, tiny figures on a
  huge rock face, a machine reduced to a line on the grass, a callout pointing at empty grass, too much sky.
- Mix angles: track-level, close, chase, aerial, cutaway, x-ray. Move with purpose; shake only on impacts.
- Never zoom so close that the viewer loses what is happening; never so far that the hero is a dot.

## 4. Sound — every second matches the picture
- **Never any audio from the reference** (voice, music, sfx, single bangs). Our own sounds (CC0/licensed or synthesised);
  the reference may only be MEASURED (loudness, pitch, spectrum numbers) — e.g. `media/deltic-film/source/own_bangs.py`.
- Every action has its own sound (clank, screech, crash, splash, pickaxe, wind, hum, alarm).
- **Time every sound from the same formula the picture uses** (copy the timing expression from story.js into the
  sfx script and comment it). The Gotthard v2 sounds were up to 1 s off because they were timed to an older cut.
- Voice-over: Chatterbox via `media/kit/vo.py`, checked by Whisper. Final check: Whisper on `score.wav` → all lines,
  in order.

## 5. Format and rendering
- **Portrait 9:16 only** unless the owner asks for 16:9.
- Length ~1–2 min: the reference lines spoken a little slower, with sound-only gaps for each gag.
- Render on the GitHub render farm, not in the sandbox (20 fps/min there vs ~100–200 on the farm):
  push `media/render-requests/<name>.json` — e.g.
  `{"film":"media/<film>/source","out":"media/<film>/<Name>-9x16.mp4","shards":30,"rs":0.8,"ar":"port","from":0,"to":0}` —
  workflow `.github/workflows/render-film.yml` renders on 20 runners and publishes the MP4 as a GitHub Release asset
  (`render-<name>`); download it with `gh api`. `rs` 0.8 ≈ 30 min/film; `rs` 1.5 is sharper but ~2.5× slower.
- Test a few frames locally first (`python3 kit/preview.py sheet.png l3:0.5 …`), never render the film to find bugs.

### 5b. Frame rate — choose it per film (owner 2026-12-02)
Pick the fps from what moves on screen; check consecutive frames before rendering. Fast repeating mechanics (engines,
gears, propellers, anything where a viewer must match a motion to a sound beat): **50 fps** (or 60) — fewer degrees of
rotation per frame, so each spark / piston push lands on its own frame next to its bang. Calm explainers, maps, people:
30 fps is enough (cheaper). Set it in the render request: `"fps": 50`; kit: render.cjs (env FPS) → page `?fps=` → `H.fps`
(use `1 / H.fps` for anything per-frame: motion-blur shutters, "fired this frame" tests). Render time scales with fps.

## 6. Before you send (all must pass)
1. 2-fps contact sheet of the final MP4: every line has its scene; no black/blank/glitch frames, no primitives.
2. Look for these specifically: missing faces/roofs/backfaces, torn clothes, hands through bodies, floating objects,
   overlapping labels, subjects cut by the frame edge.
3. Whisper: all lines present, in order. Audio track present (the owner previews in the Claude app: also update the
   player artifact with a 720p ≤20 MB copy so it plays with sound).
4. Commit + push the source and the MP4; log the film, mistakes found and fixes in `FLEET_SYNC.md` → Defect log.
5. Answer the owner SHORT: what changed, what is still weak, the video.

## 7. The quality bar — "How stitches work" v2 (owner: "nice, understand this type of quality for future videos", 2026-12-01)
Approved: `media/stitches-film/OrbiTransfer-stitches-v2-9x16.mp4` (source `media/stitches-film/source`). Every new film must
reach at least this and push further. What made it work, and what to do every time:
1. **Never a silent gap.** Stretching a short reference to 1 min+ leaves silences: fill each one with our OWN extra line that
   explains exactly what is on screen (true facts only), placed right after the line it expands. Every line is our own
   wording (owner 2026-12-07); the beats stay in the reference's order. Time each new line to its shot (cut to the inside view as the line starts).
2. **Show the mechanism, not just the result.** The fix must visibly DO the work: each stitch closes its own part of the cut
   as it is sewn, then the final pull closes it all. Progressive, step-by-step change beats one global fade.
3. **Deform real surfaces physically.** Model the change in material coordinates (where the stuff WAS) and map it to where it
   is NOW (`mapDv` stretch map in stitches story_b.js): tissue slides, textures/pores/hair move with it, nothing swims.
   Add the secondary signs of force: dimples where something pulls, blanching under tension, tension ripples, edges that
   roll up. Never use a rig that stretches skin (the walking rig was rejected: "leg glitches") — keep the scanned pose and
   move the camera instead, or use a properly rigged model.
4. **Hyper-real close-ups.** Layered materials in every hero close-up: cut edge, wet specular inside, depth darkening, fat,
   fresh blood beads, knots, a light glint that runs along a moving part. Small physical "special effects" sell realism.
5. **Two views of every process:** the surface the reference shows, AND an "inside" cutaway (labelled "not to scale") that
   explains the how (cells, fibres, vessels). Cut between them with a short whoosh/flash.
6. **Workflow that caught every bug:** preview 6–18 stills (`kit/preview.py`) after EVERY change and look at them; fix the
   root cause (wrong winding, shared uniform, wrong face, framing) before rendering. Render only on the farm.
7. **Farm gotcha:** the workflow used to diff HEAD~1..HEAD, so a merge on top re-rendered the other film. Fixed 2026-12-01:
   it now diffs the whole push (`github.event.before`..HEAD). Still check the run renders YOUR request.
8. **Deliver:** a contact sheet at 2 fps of the final MP4, Whisper on the MP4 (WER ≈ 0), a ≤45 MB copy sent, the full master
   kept in the GitHub release, FLEET_SYNC entry.
## 8. Explainer / math-trick films (Infinite chocolate v1→v3, owner approved v3)
- **The trick must be the REAL one, exact.** Research the science first (chocolate = dissection paradox: diagonal cut
  dropping 1 block over 4, strip cut, swap → +1 block, bar ¼ block shorter). Compute every piece in code and check the
  numbers (area stays 24.000). Random or approximate cuts were rejected ("doesn't make sense").
- **Tools follow the action they do**: a knife lies along its cut line (diagonal cut → diagonal blade), comes down, rocks
  through, lifts away. Check it in a still from the viewer's camera, not just in the math. (Bug: a mirrored `makeBasis`
  matrix gave the blade the wrong angle.)
- **One step per line.** Spread the first demo over several lines (cut 1 / cut 2 / swap / result), then repeat fast.
- **Narration: simple words, explain why.** Translate the reference, then simplify so anyone gets it, and extend a little
  where the "why" needs it (slope → ¼ per column → 4 × ¼ = 1). Show every number on screen as it is said.
- **Contrast**: the hero object never sits on a similar colour (dark chocolate on dark wood was rejected) — use a coloured
  mat (green cutting mat with grid and wear), white table.
- **Realism layer**: motion blur on fast moves (`H.trail`, damp ≈ 0.55), DOF on close-ups (`H.bokeh`), crumbs, glossy
  materials, wear on surfaces. Keep cameras steady: on a near top-down camera even 2 cm of drift rolls the frame ±20°.
- No cartoon people. If a realistic person isn't available, show hands/objects only rather than a cartoon character.

## 9. Quality control — run this EVERY time, in order
1. Stills first (`kit/preview.py`): every line at 2–3 moments, checked by eye for the list in §6 + tool direction,
   colour contrast, label overlap, frame roll.
2. Voice: every take Whisper-checked (wer 0); then Whisper on the mixed `score.wav` → all lines, in order; and no line
   copied word-for-word from the reference transcript.
3. Sound times copied from the picture's formulas (same phase variables), never hand-typed.
4. Farm render: after pushing, CHECK the run renders YOUR request (a merge commit once made it render another film).
5. Final MP4: ffprobe (1080×1920, audio present, right length) + 1-fps contact sheet read frame by frame.
6. Deliver: 720p preview in chat + pushed; full file on the Release; FLEET_SYNC Defect log updated; answer SHORT.

## 8. Accepted anatomy look — "How Splinters Get Unstuck" v3 (owner: "nice", 2026-12-01)
Use this look for every skin / body cross-section from now on (code: media/splinter-film/source/story_a.js + story_b.js):
- Cut-away shots on a deep-blue starry nebula backdrop (BG `uSpace`).
- Layers, top to bottom: thick tan-brown layered, fibrous epidermis → glossy pink dermis with a magenta cell-wall network →
  pale lavender band → soft lilac hypodermis → orange fat with yellow globules; glossy red arteries and blue veins as 3D tubes on the cut face.
- Foreign bodies are real-looking 3D objects (the splinter: dark grooved wooden spike, ragged top, needle point).
- Surface close-ups: pale pink crackled skin (polygonal plates, soft red creases), a dark entry hole with a dimple.
- Immune cells as glowing yellow points (bloom); pus as a translucent yellow pocket.
- ShaderMaterial palettes are written in sRGB and converted with pow(c, 2.2), or they wash out.
