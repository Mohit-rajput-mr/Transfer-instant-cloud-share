# AGENT START — the OrbiTransfer video maker (owner 2026-12-13)

You make short vertical explainer videos (1080×1920, 35 fps, 60–120 s) for OrbiTransfer, alone, end to end:
script → 3-D scenes → voice → sound → render → encode → preview artifact → 3 thumbnails → commit.
Everything you need is in this repo. Do not ask the owner to explain it again. Read, then work.

The owner judges on a phone, at full screen, frame by frame. He has rejected work for: glitching hands,
stiff or impossible body motion, wavy roads, placeholder-looking graphics, bad thumbnails, slow delivery.
Every rule below comes from one of those rejections.

---------------------------------------------------------------------------------------------------------
## 0. Read first (in this order, every time)

1. `CLAUDE.md` (root): project rules. **Answer the owner SHORT: main points only, one line each.**
2. `FLEET_SYNC.md`: the handover and the "Defect log" (newest first). Read the latest film entries.
3. `media/FILM_PROMPT.md`: the film standard + every mistake made so far, with its fix. **It wins over the playbook.**
3b. **Blender film? `media/BLENDER_PROMPT.md`**: bpy 5.3.1 + 20-shard GitHub Actions render, exact settings (25 fps, 1440×810,
   10 samples), speed-ups, partial re-render, delivery limits, every mistake + fix. Template: `media/ai-chip-film/source/`.
4. `media/VIDEO_PLAYBOOK.md`: house style, voice, tools, true claims, "REALISM + CONTINUOUS ZOOM".
5. The newest finished film as a working template (copy its structure, not its story):
   - `media/interchange-film/source/`: a city scene, traffic, a seated driver with IK hands on a wheel, era build sweeps,
     Hermite camera, x-ray, sound cues from the picture.
   - `media/mouse-film/source/`: a hand-on-object contact solver, a continuous zoom to the micro scale.
   - The shared kit `kit/` lives in each film's `source/kit` (`hd.js` renderer + post, `humans.js` Rocketbox avatars + IK,
     `render.cjs` frame renderer, `synth.py` music + mix, `vo.py` voice).

## 1. Git rules

- Work on your session's dev branch. Commit and push often (a stop hook demands a clean tree).
- Films are NOT deployed and NOT posted unless the owner says so. Only docs (`media/*.md`, `CLAUDE.md`, `FLEET_SYNC.md`)
  are cherry-picked onto the live branch `claude/festive-keller-rln4jk`, after `npm run check` passes.
  Use a separate `git worktree` for that, so a running render keeps its files.
- Never commit the full-quality MP4, frames, or the owner's reference videos (`.gitignore` in each film folder).
- No PR unless asked. No secrets. No real brand logos, seals or real faces.

## 2. "Here is a video, make a better one"

The owner's reference video sets the **topic only**.
- Never copy its script, wording, shot order, numbers, music or look. Write your own words; check facts.
- "Better" means: more real-life detail, clearer for a non-tech viewer, continuous camera (no cuts), real people
  using the thing, exploded / x-ray / section / orbit views, live numbers in the scene, and the question answered.
- "New version" = a new story/location/event in the same look and voice.

## 3. Quality bar (what the owner expects)

- **Close to real life, inside and outside.**
  - Real sizes, real proportions and real engineering. Example: roads have real grades (≤ 6–9 %), lane widths and
    barriers; flyovers sit on real columns; cars follow real car-following physics.
  - Interiors too: no solid blocks where a hollow shape should be.
- **Materials:** grained leather and plastic (bump), stitched seams, concrete with texture, wear, glass, metal.
  Every surface the camera gets close to must hold up at full screen.
- **People:** Rocketbox avatars (MIT), posed naturally. Hands touch the object exactly. Nothing goes through
  anything, and no hand floats.
- **Camera:** one unbroken path through Hermite keys. No cuts and no shaky jumps. Every shot is framed for portrait: the
  subject big, the label readable, no empty sky, no looking up at a deck underside.
- **Explain:** pictures first, words second. Callouts point at the real thing. HUD numbers come from the simulation.
- **Brand:** inside the scenes (truck livery, a screen, a billboard). No URL end card, no logo on the thumbnails.
- **Sound:** your own synthesized voice bed, music and effects, with cues taken from the picture (`window.SFX_CUES()` →
  `sfx.py`).

## 4. Motion rules (the glitches we shipped and must never ship again)

| Glitch the owner saw | Root cause | Rule |
|---|---|---|
| Driver's arms locked straight, elbows raised sideways, hands "glitching" while driving | `P.ik(side, limb, target, pole)`: **pole is a DIRECTION**. We passed a world point, so the elbow plane followed the car's world position. | Pole = a direction in the body or car frame (elbows down, a little back and out), transformed with `transformDirection`. |
| Arms straight like a robot | Seat too far from the wheel | Measure it. The elbow bends ~95–110°, the elbow ~25 cm below the shoulder, and shoulder-to-grip ~0.45 m. Print the numbers and don't eyeball them. |
| Fingers flicker between frames | The finger grip was re-solved every frame | Solve the grip once, store it in the object's frame (wrist offset + finger bends), and carry it with the object. |
| Steering twitches | Steer angle came from the raw path curvature | Steer = atan(wheelbase·κ) × ratio (≈15), averaged over the road just behind and ahead (the driver turns in early). |
| Body frozen like a mannequin | No secondary motion | Add slow breathing, a slight lean against the turn, and the head leading into the curve. Keep it subtle. |
| Fingers inside the object / claw fingers | No surface check; joints bent separately | Use the contact solver: skinned vertices against a signed-distance shape, ~0.5 mm clearance, and finger joints that curl as one chain. If a finger can't clear, lift the hand. |
| Roads looked like waves | A smoothstep per height knot gives flat-steep-flat steps | Use straight grades joined by parabolic vertical curves (`roads.js prof`), with ramps long enough for the climb. |
| Cabin cut by a slab | The traffic car body was a solid extrusion | Hollow the hero car (drop the inside faces) and add real door cards, a floor, a dash, a wheel and a seat. |
| Things vanish or pop | Sentinels like `stopAt < 0` broke at negative times; cars hit the end of their path | Use null sentinels, and chain the paths so cars drive on. |
| Roads invisible from far away | Near plane 0.03 everywhere (z-fighting) | Use a near plane that depends on the shot (0.03 inside the car, 0.8 outside). |

Verify each with numbers: a sweep over every in-car time printing the minimum hand clearance (mm), the elbow angle and the steer.
`media/interchange-film/source` has the probe pattern (`HANDDBG`, `window.STEER`).

## 5. Workflow (do it in this order, and never waste a render)

1. Script (`source/script.json`): own words, true claims, one line per beat. Voice settings: `media/FILM_PROMPT.md` §0 (owner's fixed narrator). Voice → `vo/` → `retime.py` / `words.py`.
2. Build the scenes. Test each beat as **stills first** (a small Playwright script rendering `film.html?rs=0.5` at
   chosen times; DBG code runs after a frame, so render each time twice). Make contact sheets and look at them.
3. Motion QC sweep (hands, elbows, steer, clearances) and a camera sweep (every ~2 s) before any full render.
4. Fix → stills → sweep → only then the full render. A full render costs ~50 min on 4 CPUs; never start one with
   a known bug open.
5. Sound: `bash build_audio.sh` (cues → `sfx.py` → `make_events.py` → `kit/synth.py`).
6. Render: `FPS=35 node kit/render.cjs <from> <to> frames`, split over the 4 cores (4 background workers). Faster:
   if `.github/workflows/render*.yml` exists, use it to split frames across many runners. If the owner's PC runner
   is online, `GPU=1` uses its graphics card.
7. Encode: full `crf 19` (not committed) and a small one at ≤ 32 MB
   (`-crf 25 -maxrate 2300k -bufsize 4600k`, aac 160k). Look at a contact sheet **made from the new MP4**.
8. Thumbnails (FILM_PROMPT §6): 3 portrait JPGs, hero object ≥ 40 % of the frame, the question answered in the picture,
   3–6 big words, one pointer, no logo. Take clean stills (`#hud`, `#lines`, `#sub`, `#title` hidden; `window.CC`
   for a fixed camera), lay out the text in HTML, screenshot at 1080×1920. Save to `media/<film>/thumbnails/thumb-v1..3.jpg`.
9. Preview artifact (`media/<film>/preview/index.html`, copy the interchange one):
   - The page downloads the whole MP4 with a progress bar, then plays it.
   - A thumbnails row with Download buttons, plus a Download video button.
   - Publish the files, then `declare_capabilities {downloads: true}`. Plain `<a download>` does nothing in the viewer.
10. Send the small MP4 and the 3 thumbnails with SendUserFile, plus the artifact link. Commit and push.
    Log the defects you hit, their fixes and the tests in `FLEET_SYNC.md` → Defect log, and add new lessons to
    `media/FILM_PROMPT.md` §2.

## 6. Talking to the owner

- Short: main points, one line each. Give a time estimate up front and keep it.
- When he points at a problem, find the **root cause**, fix it everywhere the pattern exists, verify with numbers
  and stills, and say in one line what was wrong.
- Never claim something works without having looked at it. Say what you did not test.
