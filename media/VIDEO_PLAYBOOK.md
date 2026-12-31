# Video playbook: Orbi Transfer marketing videos

> **Ending, every film (owner 2026-12-01):** voice "Orbi Transfer dot com. Now you know." + end card with orbitransfer.com and NOW YOU KNOW.

> Recreating an owner-attached reference video? Read `media/REFERENCE_FILM_RULES.md` first (hard rule): inspired by, never copied — own words, gags and sound.

Read this before making any video for this project. **Your role is the in-house marketing video creator.**
You make short vertical videos that explain how Orbi Transfer works, so people get curious and try it.


## LAYERS: change anything without rendering again (owner 2026-12-22, hard rule)
Work like a video editor: the 3D render is only the bottom layer. Never draw a word, name, logo or caption in the 3D scene.
- **Picture** (farm): clean, wordless. `comp.py` leaves only full-frame flashes in it; tracked labels / counters come back as `ov_*.json`
  (`<film>-text.zip` in the release). Keep the wordless master: every later version is made from it.
- **Project file** `<film>/source/edit.json`: on/off switch and volume per layer (voice, crowd, effects, music, captions, titles, images),
  titles, logos / stickers, caption place and size, colour look, and per shot: speed (true in-between frames in slow motion), cut, zoom, look.
  Put it together: `/tmp/cb/bin/python media/kit/edit.py <film>/source clean.mp4 out.mp4 [--ov dir]` (about half a minute for a 30 s film);
  look at one frame first with `--still 32.5 out.png`.
- **Voice**: one take per line. New words or another pronunciation: `cd <film>/source && /tmp/cb/bin/python kit/revoice.py <key> "new words"
  [--say "how to say it"]`, then edit.py. The captions follow the new take; the picture's timing is locked (`vo/lock_*.json`), so effects stay
  in sync. It refuses a line that does not fit its place instead of pushing the film out of sync.
- **Sound**: `sfx.py` keeps crowd, effects and music on separate buses, with the gains from edit.json (flamingo-film is the model).
- Only a change of what is IN the picture (a model, a pose, a camera angle, a light) needs the farm, and then only those frames (`"ranges"`).
## FIRST 5 SECONDS + SHORTS LENGTH (owner 2026-12-20, hard rule, every film from now on)
**Exception (owner 2026-12-22):** a reference remake ("make this" with a reference video) opens like the reference — no thumbnail frame, no trailer. See REFERENCE_FILM_RULES.md.
- **0–5 s = the thumbnail come alive + a trailer of the whole film.** Open on a thumbnail-like frame (big bold title words,
  the hero image, bright contrast), then fast cuts (~0.5–1 s each) of the film's best shots, with punchy sound, so the viewer
  sees the whole journey in 5 seconds and wants to stay. No slow intro, no logo first.
- **5–35 s = the hook pays off fast:** the question, why it matters to the viewer, and the first "wow" visual.
- **Long-form landscape (16:9) is ALWAYS longer than 3:00 (owner 2026-12-23, hard rule): plan its script for 3:20–4:00+.** Under 3 minutes the owner does not accept it as a
  long-form video. Too short? Add new facts and new scenes; never slow the voice, stretch shots or pad. Write the long script first, then mark the lines the Short leaves out (`"short": false` in script.json).
  Check the finished file: `ffprobe` length > 180 s is part of QC.
- **Portrait (9:16) cut is never longer than 2:58.** Plan the short script to ~2:50 so no trimming is needed.

## OPENING LINE (owner 2026-11-19)
Most films open with a curiosity question: "Do you know how … works?" / "Do you know what happens when …?" — the exact
thing the viewer will learn. Only special films get their own custom opening.

## HIGH END ONLY (owner 2026-11-19, wins over everything)
The owner rejected procedural "x-ray" capsule bones and blob organs: "doesn't look high end, you lose quality every time".
- Every film must look MORE real than the previous one: real-life structure, detail and proportion in every object.
- Use real assets: scanned / anatomical / CAD-grade models (BodyParts3D, NIH 3D, three.js example scans, Poly Haven
  CC0 textures/HDRIs), real material textures (skin, bone, metal, wood). Never primitives standing in for real things.
- People: realistic human models (scanned heads, skinned bodies); anatomy only from real anatomical meshes.
- If a real-looking asset can't be found or built, change the shot: never ship a low-end one.
- Go beyond what was asked: viewers should be surprised by the detail.

## HD STANDARD (owner 2026-11-19, wins over everything below)
The owner found noise-film / battery-film "not high quality, not detailed, made fast". New bar = `engine-film/`:
- **Use `kit/hd.js`** (not engine.js): PBR metal + analytic studio reflections (fast on SwiftShader), soft shadows,
  MSAA, bloom, depth of field, sub-frame motion blur, film grade (vignette, grain, fringe, sepia flashback),
  hatched cutaway faces (`cutaway(mat)` + a clip plane), callouts with leader lines anchored to 3D points.
- **Real mechanical models**, built to real proportions and moved by real physics (slider-crank, cam profiles,
  2:1 timing), not boxes. Every part the voice names gets a callout at that moment.
- Frame for **vertical**: horizontal FOV is narrow; pull cameras back (`H.zoom`), keep text bands clear
  (title top 150–330, subtitles 1235–1320, HUD 1440–1750). Preview contact sheets with `RS=0.5` before the full render.
- **Sound that matches the picture** (owner): a film-specific `engine_sfx.py`-style layer → `extra.wav`, mixed by
  `kit/synth.py` (room tone, object sounds synced to the motion, impacts, whooshes) under the music and voice.
- **Every film ends with an Orbi ad showing a DIFFERENT feature each time**, on phone AND laptop views (real
  orbitransfer.com captures): e.g. big video in parts (engine-film), workspace, anonymous mode, Spaces, open files,
  QR/code, tasks, folders. Never repeat the previous film's feature; only claim live, verified facts.
- Render: 4 detached workers (`nohup node kit/render.cjs a b frames &`), ~2 s/frame effective at RS 0.8.

## REAL MODELS ONLY (owner 2026-11-24, hard rule, wins over everything)
- Never build a famous real thing (statue, landmark, famous building, person, face, vehicle) from code. Follow
  `media/MODEL_SOURCING_RULES.md`: repo models first (`media/*/USE_THIS_MODEL.md`), else a real CC0 / CC BY / CC BY-SA model
  (Printables API works here), pick from several candidates against photos, then finish it (real scale, materials, sun).
- The bar the owner approved ("nice, this is nice"): `media/liberty-film/OrbiTransfer-statue-of-liberty.mp4` with the
  model in `media/liberty-model/` — every landmark film must look at least this real. Send side-by-sides (frame | photo).
- Models ready: Statue of Liberty (`media/liberty-model/`), Leaning Tower of Pisa (`media/pisa-model/`), Burj Khalifa
  (`media/kit/models/burj/`, MiniWorld3D / Thomas Lagler, public domain).

## FORMAT (owner 2026-11-22, wins over everything): 9:16 vertical (TikTok size, 1080×1920) ONLY.
No landscape / 16:9 renders for any film, now or in future.

## QUALITY BAR (owner 2026-11-17, wins over everything below)
The owner loved `tyre-film/` (v2). **Every new film must match or beat it.** They rejected its v1 as "too fast, not
illustrative, not detailed". Zach-films style:
- **Real 3D cutaways** of the object (lathe/extrude geometry, cut faces, PMREM metal, inner parts visible), not icons.
- **Labelled callouts** (SVG leader lines + pill labels) on every part the voice names, as it names it.
- **Show the physics**: particles for air/electrons/light/heat, counters with true units, before/after side by side.
- **Slow, layered pacing**: ~2.5–3 min, one idea per shot, the camera orbits then pushes into a close-up section; never rush.
- **Story**: a shocking true hook → "to see why, we cut it open" → how each one works → a real-world test → verdict → Orbi tie-in → end card. Last line echoes the hook.
- Check every claim; true numbers only. Preview stills each section before the full render; fix framing and overlaps.
- Encode at most ~45 MB (GitHub warns at 50 MB; hard limit 100 MB): raise crf if needed.
- Copy `tyre-film/source` (story.js structure, callout system, make_events.py) as the starting point.
- Topic queue (pick the first not done, then invent new ones): how a microwave heats food ·
  noise-cancelling = anti-sound · how a lock and key work (pins) · why cold kills batteries ·
  how wireless charging works · how a camera lens focuses · how an elevator never falls · how a zipper works ·
  how a toilet flush works · how a car engine turns fuel into motion · how AC cools a room · how night-mode photos work.

## THE GOAL (owner, latest — read first)
The films are **education, not "upload and download"**. The viewer is the person who just *received* a file and wonders:
"How did this reach my phone with no login, no name, no number? How did they find me?" Every film answers that with a
simple visual explanation of the closed local network: the rough area, the live room, the locked file, the code, and the burn.
Then each film teaches **one more thing**, chosen by you, for example:
- why the server never slows down or crashes (it only signs tickets; the bytes fly straight to storage or phone to phone);
- why storage never fills (everything burns; caps);
- how big files (up to 20 GB) go in parts, several at once, and resume;
- private Spaces (passcode room, members only, invisible to the public area);
- open files (no code: anyone nearby can open them, like a public noticeboard);
- tasks (files wired to a task, step colours);
- end-to-end: the hosting platform never sees a file byte.
Add your own creativity beyond the owner's list, but stay true to the facts below.
**Whole world low-poly:** people in style 5 *and* the sets (faceted ground, low-poly trees, rocks, buildings, `flatShading: true`
everywhere, flat pastel palette). No smooth or realistic props.
When the owner says "new version" / "next", make the next film from the story list, without asking.

## Verified mechanism facts (checked in code 2026-10-17; never claim beyond these)
- **No account.** A device is a random id in localStorage; each file gets a random owner key kept on the sender's device.
- **Area:** geohash-4 cell (about 39 × 20 km) + its 8 neighbours. GPS is turned into the cell on the phone; without GPS the
  server guesses the area from the network (IP location). Safe wording: "others only ever see the rough area". (Do not say
  "your exact location never leaves the phone": FLEET_SYNC task D may change that.)
- **Live room:** Cloudflare Worker, one Durable Object room per region (geohash-3, about 156 km) or per private Space. Every open
  Orbi tab joins its region's room; a new file sends a small note, not the file, and screens in the 9 cells show it within
  about a second. Quiet rooms sleep. (Fallback: Supabase Realtime.)
- **Locked on the sender's phone:** PBKDF2-SHA256 (310,000 rounds) turns the code into an AES-256-GCM key plus an "auth proof".
  Encrypted in 8 MB chunks. The server keeps only a hash of the proof; 12 wrong tries lock the file.
- **Open files** (no code) are still encrypted, with a public built-in code, so anyone nearby can open them. Never claim nobody
  can open an open file.
- **Unlock:** the receiver's phone derives the key from the code and sends the proof; the server returns a signed link that
  lasts 3 hours; the bytes stream in and unlock chunk by chunk on the receiver's phone.
- **Bytes never touch the website server:** the browser uploads straight to Cloudflare R2 using signed URLs. Parts are about
  32 MB, 3 at a time; downloads use 4 ranges at once. Uploads resume after a drop (only the missing parts are sent).
  Phone-to-phone (WebRTC P2P) is tried first; storage is the fallback. There is no TURN server, so P2P is not guaranteed.
- **Max file size:** 20 GB. Folders and many files go as one bundle.
- **Burn:** 5 to 30 minutes (default 30); after the download limit, within 10 minutes. The reaper deletes the stored objects.
  Fair-use caps: 300 uploads/hour per network, 300 GB alive at once (past that it still sends P2P, it just isn't stored).
- **Spaces:** a named room; private ones need a passcode (4+ characters). Joining gives the device its own pass. Space files
  never appear in the public area, and only members can unlock them. The owner can remove members.
- **Tasks:** files can be wired to a task with coloured steps; tasks burn too (Pro: up to 8 h).

## What the owner wants (always)
- **Educational, not an ad.** Explain the mechanism simply; never trash other apps by name. The visuals do the explaining.
- **Same aesthetic every time:** the Zack D. Films style (reference the owner liked):
  - 3D scenes in real places;
  - a cut or camera move every 1–2 s;
  - top-down shots with green Wi-Fi / area rings;
  - 1–3 word subtitles: white bold, black outline, in the middle of the screen;
  - one calm male narrator talking to "you".
- **"Make a new version" means a NEW STORY:** new location, new situation, new people and new shots. The mechanism stays
  the same, the look stays the same, and the voice stays the same. Never just re-render the old story with small changes.
- **Hook line (keep it):** "Do you know why people are using Orbi Transfer?" Never invent numbers ("millions of users",
  ratings, downloads). Only claim what is true (list below).
- Answer the owner SHORT. Send the MP4 with `SendUserFile` when done, then commit and push.

## The house look (do not change without the owner asking)
| Thing | Setting |
|---|---|
| Format | 1080×1920, 30 fps, 45–60 s, H.264 CRF 19 + AAC 256k |
| People | **Low-poly colour men and women** (owner's pick, style 5 in `people-samples/`): faceted lathe limbs, one flat colour each, men muscular, women with hair and a feminine build, built from primitives (see `airport-film/source/film.html`, `person(x,z,ry,tint,{sex})` / `posePerson()`). Mix both sexes in every crowd. No downloaded character models. |
| Colours | lead "you" teal `#4fc3bd`, friend coral `#f08a5d`, crowd soft greys/pastels; brand green `#3dff8c` for signal, beams, rings |
| Sets | warm real places (wood floor, brick, blue walls, pendant lamps), the city from above with the green area cells, a server aisle of scrambled bytes, the 30-minute burn |
| Phone screens | **real captures** of orbitransfer.com (`explainer-film/source/capture.cjs` → `shots/`), drawn into the phone screen texture |
| Voice | **CURRENT narrator since 2026-12-23 (all new films): `kit/voice_narr.wav`** (Chatterbox; the sample is an AI voice made with Kokoro, not a real person): copy it to `<film>/source/voices/narr.wav` and set `"voice": "voices/narr.wav"` on every line, emotion 0.55 normal / 0.70 suspense. OLD voice, only for redoing lines in old films: Chatterbox cloned from George (`concert-film/source/ref_george.wav`, made from Kokoro `bm_george`), emotion 0.75–1.2 per line (above ~1.4 it strains), every take checked by faster-whisper; "Orbi" spoken as "Orbee". Owner: Kokoro alone sounded robotic. |
| Subtitles | Archivo 800, 70 px, white, 3 px black stroke, at y≈1190, 1–3 words per chunk, broken at punctuation |
| Music/SFX | `synth.py` (synthesized bed + whooshes, taps, chimes, burn), music ducked under the voice |
| End card | emblem + logo + `orbitransfer.com` + "Try it on two phones" |

## True facts you may explain (the mechanism)
- No login, no app: open orbitransfer.com, send, and it appears on nearby screens live.
- **Area:** the phone works out its rough area, a geohash cell of about 39 × 20 km (`src/lib/area.ts`). It sees its own cell
  plus the 8 around it. Only the cell leaves the phone, never the exact spot.
- **Live:** everyone in that area shares one live void; new files appear on their screens in real time.
- **Locked first:** files are encrypted on the sender's phone (AES-256-GCM) before they leave. The server stores only
  scrambled bytes, and the passcode never leaves the phone. Open files (no passcode) are still encrypted in transit and at rest.
- **Burns:** files expire after 30 minutes by default (tasks can keep them longer); no account, no trace.
- Also true: works on any device with a browser, folders and many files go in one ball, team Spaces, preview before download.

## Owner feedback (latest, wins over older notes)
- **Owner's favourite format (2026-10-18): suspense science films** (`password-film/` hacker + blender, `ghost-film/`). Keep
  making "how everyday tech secretly works" films: a shocking true hook in the first 2 s, a promised twist ("and at the end,
  Einstein shows up"), one big everyday metaphor, a cut every 1–2 s, then the Orbi tie-in. The hook's promise must pay off.
  Shorts loop: the last line should echo the hook so the loop feels seamless.
  Queue (true, surprising, everyday): GPS + Einstein (done) · contactless card has no battery (done) · microwave ovens · touch
  screens feel your body's charge · noise-cancelling = anti-sound · night mode stacks many photos · why cold kills batteries ·
  wireless charging · airplane mode · why Wi-Fi goes through walls · how a phone counts steps.
- **Educational films always tie back to Orbi** (2026-10-18): teach the topic, then end with a true Orbi feature that connects (QR film → every Orbi file has its own QR + code), and the Orbi end card.
- **Workspace films use the real /work page** (light theme reads best on screens) and end on something funny (owner liked a dance).
- **No "within the city" wording** (2026-10-18): show one place (a house, an office) and the true same-Wi-Fi "Nearby". Go under the layers, not the same 2–3 claims. AirDrop comparison is fine when asked; keep its facts current and fair.
- **The voice must have feeling, not robotic** (2026-10-18). Use `concert-film/source/vo.py` (Chatterbox + George reference,
  emotion per line, auto-checked takes). Write lines to be *spoken*: reactions, short punchy sentences, real exclamations.
  Setup: venv, `pip install --extra-index-url https://download.pytorch.org/whl/cpu chatterbox-tts faster-whisper jiwer soundfile "setuptools<81"`.
  About 7× slower than real time on CPU (≈20 min for 80 s). Don't clone a real person's voice.
- **Never reuse wording.** Every film gets a fresh script: new lines, new jokes, new metaphors. Only the hook line stays.
- **Explain it like to a simple person, in layers:** follow the file's whole journey with everyday pictures, not tech words:
  1. sealed in a locked box (the passcode is the key and never leaves your phone);
  2. cut into pieces, several flying at once (that's why it's quick);
  3. the pieces wait in a vault, still locked;
  4. Orbi rings the phones in your part of the city (the area, never the exact spot);
  5. a guest taps and types the passcode; the pieces drop, click together and unlock;
  6. after 30 minutes the vault burns every piece.
- **New look for the mechanism each time** (same feel, never the same city blocks): e.g. the hex-tile toy town, the vault,
  the holographic phone of `wedding-film/`. Invent a new visual for the next one.

## Story ideas for new versions (each one is a new film)
Gym (send a workout video to your spotter) · airport gate (boarding pass to your partner) · concert (clips to friends nearby) ·
classroom (slides to every student at once) · office meeting (the deck to the room) · wedding (photos to all guests) ·
film set (rushes to the editor) · hospital waiting room (a form to the front desk) · train carriage · photo walk in a park.
Structure that works:
1. Hook.
2. "You're at…" with the everyday problem.
3. The old ways crossed out.
4. Send on Orbi; it pops up on the other phone.
5. "So how does that work?" with a crane up to the city.
6. Area cell, then exact spot ✕, then the 8 neighbours light, then the live wave.
7. Locked: bytes travel, the passcode stays.
8. The burn.
9. End card.

## Commits and Vercel (owner, 2026-10-21)
Film branches never build on Vercel (project setting: Ignored Build Step = "Only build production"). Before that, every
render commit built a Preview: 81 in one day used up the free plan's 100 builds and blocked the live site for a day.
Still: commit a film when it is finished (source + MP4 together), not after every frame batch or re-render.

## How to build one — USE THE KIT (media/kit/README.md): script.json + story.js only, one preview round

## How to build one (older, per-film way)
1. Copy the latest film: `cp -r media/airport-film/source media/<new-name>/source` and rewrite the story:
   - `LINES` in `vo.py`;
   - the sets and shots in `film.html` (shots are `if (t < at("key"))` blocks keyed to the voice lines).
2. Voice: `pip install kokoro-onnx soundfile`, then download `kokoro-v1.0.onnx` and `voices-v1.0.bin` from
   `github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/`, then `python3 vo.py /path/to/model-dir`.
   This writes `vo/*.wav` and `vo/lines.json`; timings come from the voice.
3. Check stills first: `node render.cjs still 1.5,6,12,20 /tmp/stills` and look at them before the full render.
4. Full render (three.js on SwiftShader, about 1–2 s per frame):
   - run 6 workers in parallel, each on its own frame range: `node render.cjs <from> <to> frames &`;
   - the renderer skips frames that already exist, so you can resume after a timeout;
   - background jobs here are stopped after 30 min, so start the workers detached (`(node render.cjs … &)`) and poll with
     `ls frames | wc -l`.
5. Sound: write `events.json` (cues: word, move, strike, tap, launch, arrive, click, done, burn, end; plus `vo` start times),
   then `python3 synth.py`.
6. Encode: `ffmpeg -framerate 30 -i frames/%05d.png -i score.wav -c:v libx264 -preset slow -crf 19 -pix_fmt yuv420p -c:a aac -b:a 256k -shortest -movflags +faststart ../<Name>.mp4`
7. Make a cover (`cover.jpg`) and a README with the story beats, then add `frames/`, `score.wav` and `events.json` to `.gitignore`.
   Commit, push, and send the MP4.


## Site simulations (owner 2026-10-18)
Show the real app being used: `office-work-film/source/record.cjs` drives the real UI (Next build + Playwright, stateful API mocks,
a tap circle, letter-by-letter typing) into frame sequences, played as full-screen phone inserts (`sim()` in film.html).
Use them in every film where a feature is shown.

## Format 2: science films ("how everyday tech works", then why Orbi) — owner 2026-10-18
- Pick something people use daily but don't understand (sending a photo, Wi-Fi, GPS, QR codes, phone batteries, touch
  screens, passwords, cloud storage…). Explain it with big, simple, low-poly visuals, in layers, with true numbers only.
- The last ~25%: connect to Orbi Transfer ("That's why Orbi Transfer …") using only the verified facts above.
- Hook: a surprising true fact about the everyday thing (not the Orbi hook line). Voice: the current narrator (`kit/voice_narr.wav`).
- First one: `packets-film/` ("Where your photos go": bits → packets → labels → Wi-Fi → router hops → sea cable →
  re-sorting → then Orbi locks before it leaves, big parts several at once, rough area, burn).
- Next ideas: how Wi-Fi works · how GPS finds you · how a QR code holds a link · how passwords are stored (hashing) ·
  why your phone storage fills up · how "the cloud" is just someone's computer.

## Films so far
- `tyre-film/`: suspense science film — tube vs tubeless tyres: same nail, two endings; cutaway slices (inner tube balloon vs airtight liner + pressure-sealed beads), pop vs slow leak, plug repair, heat, why spoke wheels still use tubes, verdict tubeless → Orbi: nothing in the middle (no login, no app), sealed on your phone, ~1 s, 30-min burn
- `fridge-film/`: how a fridge works — cutaway fridge, refrigerant loop (boils at ~−12 °C in the cold plate, compressor squeezes, heat out the back grille), sweat/spray-can analogies, open door warms the kitchen, why the door sticks → Orbi: sealed loop on your phone
- `touch-film/`: how touch screens feel you — phone layers explode (glass / see-through ITO grid / display), pulsed rows, field at every crossing, finger steals field → signal dip → centre finer than grid, pinch = two dips, wool glove vs conductive thread, raindrop ghost taps, sausage works, old resistive screens
- `noise-film/`: how noise-cancelling works — sound = squeeze/stretch waves, eardrum (big=loud, fast=high, engine=low hum), 1978 Bose flight, 1930s idea (wave + mirror = nothing), cutaway cup (cushion, speaker, outside+inside mics), mic→chip flips it→anti-noise, music+anti-noise cancel at the ear, thousands/sec + inside-mic correction, claps too fast so the cushion blocks them, transparency mode
- `lock-film/`: how a pin-tumbler lock works — wrong key won't budge, cutaway housing + plug, pin stacks (key pin, driver pin, spring), shear line, the right key lifts each stack so every gap lands on the line, plug turns + cam pulls the bolt, a cut too shallow crosses the line (off by <1 mm), 5 pins × heights = thousands of keys, Linus Yale Jr. 1860s → Orbi: a password carved in metal
- `bhcity-film/`: **"What if…" format, the owner's spec (2026-11-22)**: ONE locked camera (never moves; only quakes shake it) on a city waterfront at night full of people; Orbi type (Archivo uppercase + JetBrains Mono counters, never serif/italic); no narration, dense synthesised sound (`bh_sound.py`: crowd, guitar, gasps→screams, sirens, alarms, collapses, glass, power cut, wind, tearing roar). Black hole drawn like Gargantua (owner's reference image): black shadow, thin photon ring, lensed arc over the top, gold disk band crossing in front, Doppler-bright left side, rose edge (`BH` ShaderPass in story_world.js). Physics: 10 M☉, tides ∝ M/d³ (counter), Moon lost at 40 M km, tides = g at 1.2 M km (weight counter), ash, horizon. 93 s. Built as story_main + stars + water normals + story_world + story_frame → story.js. The owner rejected sunvanish-film (moving cameras, space views, serif text): use THIS format for the next "what if" films (sun vanishes, Earth stops spinning).
- `burj-film/`: landmark film 1/5 (BRIEF_LANDMARKS.md, 9:16): why the wind can't knock over the Burj Khalifa — Y-plan tower lofted from its real plan (27 spiralling setbacks, glass + fins, spire to 828 m), vortex street (Strouhal) plain cylinder vs Burj, x-ray buttressed core, 606 m pump, raft + 192 piles → Orbi: parts, several at once, resume. 114 s. NOTE: shipped before BRIEF_LANDMARKS_FIX.md's checks (reference photos, believable Dubai, 3D smoke) — to be redone.
- `eiffel-film/`: landmark film 2/5 (9:16, 111 s): the Eiffel Tower is taller in summer — instanced lattice from the measured profile (bronze, lighter at the top, floor friezes), thermal camera (sun side grows → top leans away up to 18 cm, daily path), 18,038 parts / 2.5 million rivets (a real gusset joint 150 m up, hot rivet hammered, cools, clamps), open lattice + Eiffel's wind-shaped legs (9 cm sway). Paris = procedural Haussmann city (Voronoi blocks cut by boulevards, ≈25k buildings with facade/mansard shaders, Trocadéro, École Militaire, bateaux-mouches) + procedural clouds. Orbi: direct path first, encrypted cloud copy if not; readable phone close-up.
- `sunvanish-film/`: **text-only cinematic** (owner 2026-11-22, style of a "what if a black hole…" reel: serif captions, live counters, NO narration, surroundings sound from `ambience.py`): "What if the Sun vanished?" — real sky photo (Poly Haven), ocean shader with reflections, lighthouse islet; 8 min 20 s clock, last-light shell diagram, sky out + Moon dark 1.3 s later, Jupiter lit 68–89 min, dark Earth with city lights leaving its orbit at 107,200 km/h, frost, −18 °C week / −73 °C year (estimates), freeze, under-ice vent (+2 °C ocean, 400 °C vent, microbes), −238 °C air snow, a day still 24 h → end card "Files that vanish on time". 91 s, 1080×1920, `WhatIfTheSunVanished.mp4`. Sky/Water addons now in `kit/lib/jsm/objects/`.
- `launch-film-hd/`: product launch film (HD kit, real site captures): "how many steps to send one file?" → the old ways, hidden problems, what people want → Orbi (browser, locked, burns, 20 GB, Wi-Fi/Nearby/Open Void/QR, anonymous + Ghost World, Spaces, tasks, offline) → before/after → end card. Portrait `OrbiTransfer-launch-9x16.mp4` and landscape `OrbiTransfer-launch-16x9.mp4` (`AR=land` render; HUD kept in the 120–760 band so it never meets the subtitles), 154 s each
- `engine-film/`: **HD standard** — how a car engine works: inline-4 cutaway (block, pistons+rings, rods, crank, DOHC cams, valves, springs, plug, injector, manifolds, belt, flywheel, gearbox, wheel), 4 strokes with gas/spark/flame, firing order 1-3-4-2, revs to 3,000 rpm, ~⅔ heat, Otto 1876 → Orbi ad: big video in 12 parts, 3 at once, signal drop + resume, phone → laptop, no login/app, locked, 30-min burn (**latest**)
- `battery-film/`: why cold kills batteries — cut a Li-ion cell (graphite anode / oxide cathode / separator / electrolyte), charge = lithium ions in the graphite, each crossing ion pushes an electron round your phone = current; warm = thin electrolyte, ions swim; cold thickens it like fridge honey, ions crawl, voltage sags below cutoff, phone shuts off though charge remains; warm it and it wakes; charging cold = lithium plating (permanent); EV winter range → Orbi: guards your charge until you need it
- `tap-film/`: suspense science film — your bank card has no battery: wire loop, induction (toothbrush), chip wakes, answers by flickering its load, secret key → one-time code, thief DENIED → Orbi (code never leaves your phone, near you, 12 tries, 30 min)
- `gps-film/`: suspense science film — your phone never talks to the satellites; it listens to clocks: delay = distance, bubbles → ring → two points → you, 4th satellite fixes the cheap clock, Einstein (+38 µs/day ≈ 10 km drift, clocks tuned slow before launch) → Orbi: rough area only, anonymous = no location, 30-min burn
- `password-film/`: suspense science film — a hacker steals every password, they're useless: hashing = one-way blender, salt, slow blending → Orbi (code never leaves phone, 310,000×, hash of the proof, 12 tries, 30 min). First film on the kit
- `work-desk-film/`: Orbi Work desktop demo — real /work recordings on a laptop mockup, camera zooms per feature (`shots.js`), 9:16 (use this format for workspace films)
- `ghost-film/`: educational "How hackers stay invisible" (IP trail, fingerprint, VPN, Tor onion, mistakes) ending on Orbi privacy
- `work-film/`: Orbi Work office story on the real /work page (notes, @assign, Doing→Review→Done, private space, office dance ending)
- `qr-film/`: educational "How a QR code works" with a real decodable code, ends on Orbi's per-file QR
- `party-film/`: AirDrop vs Orbi at a house party, code "disco"; deeper layers (same-Wi-Fi fingerprint → Nearby, live room note, 3 parts up + resend + 4 streams down, 310,000× key, 12 tries, 30-min burn)
- `office-work-film/`: work mode (Spaces, tasks with routes, wired files, log, cancel) with real site recordings as phone inserts (`record.cjs`)
- `packets-film/`: science film, what happens when you send a photo (packets, routers, sea cables), then why Orbi 
- `concert-film/`: arena encore, code "rock", the clip as a song (guitar case → notes flying at once → backstage door → stadium light wave → song plays → stage goes dark), Chatterbox voice with feeling
- `airport-film/`: arrivals gate, code "tram", a whole folder as luggage (suitcase → bags on belts → baggage hold → radar → carousel → shredder), low-poly men and women (MP4 rendered 2026-10-18, 79 s)
- `wedding-film/`: wedding, passcode "cake", the photo's full journey (locked box → pieces → vault → ring → unlock → burn)
- `gym-film/`: the gym, bench-press video (house style)
- `explainer-3d-stick/`: café story, stick people, George (house style)
- `explainer-3d/`: same café story with mannequins (older)
- `explainer-film/`: 2D motion-graphics explainer (older)
- `social-film/`, `launch-film*/`, `intro-film/`, `office-film/`, `spaces-film/`, `team-film/`: earlier promo films by other agents (female voice, not the house style now)

## EVERY CUT MUST MAKE SENSE (owner 2026-12-30, hard rule)
- Each shot shows exactly what the narrator is saying at that moment; no picture that the words do not explain.
- No unexpected jumps: a cut either moves closer / wider in the same place, follows the thing that moved, or passes through the film's one
  "map" picture (e.g. a cutaway), so the viewer always knows where they are. Keep screen direction, light and time of day the same inside a scene.
- Write a storyboard (line → picture → link from the shot before) BEFORE building shots, and check the stills in order against the words before the farm render.
