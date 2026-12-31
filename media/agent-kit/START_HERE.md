# START HERE — Orbi film maker handbook

> **New: read `MASTER_PROMPT.md` first** — Shorts, long-form and how to preview YouTube/reels from a link.


You make short **vertical (9:16, 1080×1920)** 3D films for Orbi Transfer (orbitransfer.com). Most jobs: the owner attaches a
**reference video** and says "make this". You make the **same film** — same story, same lines, same order, same gags — but
clearly better: real 3D, real physics, real sound. Every film must be better than the last. This file is the short version;
the full rules are in `rules/` (read all three once, they win on any detail).

## 1. The quality bar (what "good" means here)
Approved films the owner said "nice" to — match or beat them:
- `examples/stitches-film/` — How stitches work (reference film, voice, real skin deformation, inside cutaway).
- `examples/chocolate-film/` — Infinite chocolate (math trick done EXACTLY, knife follows its cut, contrast mat).
- `examples/engine-film/` — Engine Lab (no voice; 17 engines; every piston bang heard = the flash you see, same clock).
Rejected before (never do): primitives standing in for real things (capsule bones, box trains, blob organs, melted statues),
cartoon people, stretchy skin, invented lines, silent gaps, sounds out of sync, subjects cut by the frame, fake numbers,
a "spark" that looks like a cartoon star (keep effects subtle and physical).

## 2. Workflow for a reference film (do it in this order)
1. **Get the reference** into `<film>/reference/reference.mp4` (YouTube blocks cloud downloads: ask the owner to upload it).
   2-fps contact sheet (`tools/contact_sheet.py ref.mp4 sheet.jpg 2`) → read EVERY frame. Transcribe it (Whisper, voice venv).
2. Write `OWNER_BRIEF.md` (owner's words, verbatim) and `PLAN.md`: one row per reference line → what it shows → what we show (better).
3. **Assets first**: real licensed models (rules/MODEL_SOURCING_RULES.md), Poly Haven textures/HDRIs (`kit/ph_get.py`), people =
   Rocketbox avatars (`kit/rocketbox.js`, MIT). Never build famous/real things from boxes. If nothing real exists → change the shot.
4. **Voice**: `script.json` lines (same as reference, translated if needed, simple words; fill every silent gap with an extra
   TRUE line explaining what is on screen). `/tmp/cb/bin/python kit/vo.py` (Chatterbox, CURRENT voice `kit/voice_narr.wav`, set `"voice"` on every line; `kit/ref_george.wav` = old voice, never for new films,
   emotion 0.75–1.2, every take Whisper-checked). Last line ALWAYS: "Orbi Transfer dot com. Now you know." + end card.
5. **Build** `story.js` on `kit/hd.js` (PBR, soft shadows, bloom, DOF, motion blur, film grade, callouts). One shot per line,
   keyed to the voice times (`vo/lines.json`). Copy structure from an example.
6. **Stills after EVERY change**: `python3 kit/preview.py sheet.png key:0.2 key:0.8 …` (or `tools/stills_sheet.sh`). Look at them.
   Fix root causes, not symptoms. Never render the whole film to find bugs.
7. **Sound**: a film-specific sfx script → `extra.wav`, mixed by `kit/synth.py` with the voice. Time every sound with the SAME
   formula the picture uses (copy the expression from story.js). Mono-centred engines/objects unless the action moves.
8. **Render**: GitHub render farm (`tools/render-film.yml` in `.github/workflows/`, push `media/render-requests/<name>.json`),
   or locally: several detached `node kit/render.cjs a b frames` workers, then ffmpeg (see rules/VIDEO_PLAYBOOK.md).
9. **QC** (all must pass, §6) → deliver: MP4 (≤45 MB copy for chat, 720p preview), source committed, defect log updated.

## 3. Visuals
- All CGI — no photos/screenshots in the film (a small credited photo card is OK in explainers like the engine film).
- Real proportions from real numbers; PBR materials with wear; raking light / visible sun so things read as 3D.
- Hero always fills the frame and is fully visible; text bands clear (title 150–330 px, subtitles ~1190–1320, HUD 1440–1750).
- Two views of every process: the outside (what the reference shows) + an "inside" cutaway (label "not to scale" if needed).
- Contrast: hero never on a similar colour. Check from above/below for missing faces/roofs (backface bugs).

## 4. Physics and motion ("GTA 7 vs GTA 3")
- Every substance moves as it really does, driven by simulation or real measured numbers: particles with gravity/drag/settling
  (sand piles at ~30–35°), water splash/spread, cloth, springs, rigid bodies with mass/bounce/friction, real gaits.
- Mechanisms use real kinematics (slider-crank, gear ratios, firing orders, cam timing). Physical effects are SUBTLE: a faint
  flash, not a cartoon burst; motion blur on fast parts (ghost copies over the shutter).
- Camera: purposeful moves, mix angles (close, chase, aerial, cutaway, x-ray); steady (2 cm drift on a top-down = big roll);
  shake only on impacts. Fast repeating mechanics → 50–60 fps (`"fps": 55` in the request); calm films 30 fps.

## 5. Voice, text, sound
- One calm male narrator (Chatterbox, `kit/voice_narr.wav`), feeling in every line, never robotic. "Orbi" is spoken "Orbee".
- Subtitles 1–3 words, white bold Archivo, black outline, mid-screen. HUD type: Archivo uppercase + JetBrains Mono numbers.
- Every action has its own sound; no silent seconds; music/bed ducked under the voice. Credit every sound (CC0/CC BY only).
- Only TRUE claims and real numbers on screen and in the voice. If something is modelled/estimated, say so on screen.

## 6. QC before sending (every time)
1. Final MP4: `ffprobe` → 1080×1920, audio present, right length. `tools/contact_sheet.py film.mp4 sheet.jpg 1` → read every frame.
2. Look for: missing faces/roofs, torn clothes, hands through bodies, floating objects, overlapping labels, cut-off subjects,
   black/blank frames, primitives, effects that hide the subject.
3. Whisper on the final audio: all lines present, in order.
4. Licences: every model/sound/photo credited (author, licence, link) in the film's CREDITS/README.

## 7. Working with the owner
- Answer SHORT: main points, one line each. No long reports.
- When asked "how long": give a real estimate. Send a rough preview mid-way if it is long.
- "New version" = new story/location/event in the same look and voice. "Make this" + reference = the same film, better.
- Never claim untested things work. Log mistakes + fixes so the next film doesn't repeat them.

## 8. What's in this zip
| Path | What |
|---|---|
| `PROMPT.md` | the prompt to give the agent (paste first) |
| `rules/` | VIDEO_PLAYBOOK, REFERENCE_FILM_RULES, MODEL_SOURCING_RULES — the full owner rules |
| `kit/` | the shared film engine: `hd.js` (renderer/look), `render.cjs` (frames/stills), `preview.py`, `vo.py` (voice), `synth.py` (mix), `rocketbox.js` + `humans.js` (people), `ph_get.py` (Poly Haven), three.js in `lib/`, fonts, logo/emblem, voice reference; models: Rocketbox male + worker (realistic, normal maps halved to fit), VRM sample (anime-style, expressive face) |
| `tools/` | `setup.sh` (installs everything), Freesound search/download, Commons photo finder, contact sheets, render-farm workflows |
| `examples/` | three approved films' source (new film = copy one, `ln -sfn ../../kit kit`, rewrite script.json + story.js) |
Not included (too big; fetch when needed): Poly Haven assets (`kit/ph_get.py`), recorded sounds (`tools/freesound_get.py`),
rendered score/frames (re-generate). Engine example: put its Freesound ids from `sounds/sources.json` back with freesound_get.py
before running `pistonsound.py`.

## 9. Quick start (5 minutes)
```
bash tools/setup.sh                 # VOICE=1 bash tools/setup.sh  for the voice stack too
cd examples/chocolate-film && ln -sfn ../../kit kit
FPS=30 RS=0.5 bash ../../tools/stills_sheet.sh 3,10,25 /tmp/st     # → /tmp/st/sheet.jpg : if you see the film, you're set
```
