# BLENDER FILM PROMPT — how an AI makes a film in Blender here (owner 2026-12-19)

Give this file to any AI that makes a video for this project. It is the method behind the AI-chip film v2
("How Did Humans Build a Tiny Chip That Can Make AI Think?", 6:25 landscape + 2:35 portrait), which the owner approved:
"the quality I liked everything". It lists the exact tools, settings, speed-ups, and every mistake made, with its fix.

**Where the code is:** film sources (`media/<film>/source/`, the template `media/ai-chip-film/source/`) live on the film
branch `claude/vigilant-franklin-aubsyh`, not the live site branch: `git fetch origin claude/vigilant-franklin-aubsyh` and work
from it (or a new film branch made from it). The render workflow `.github/workflows/render-blender.yml` and `media/kit/` are on both.

**Prompt to paste into the other AI:**
> Read `CLAUDE.md`, `FLEET_SYNC.md`, then `media/BLENDER_PROMPT.md` (this file), then `media/FILM_PROMPT.md`.
> Make the film in Blender (bpy 5.3.1, Cycles CPU) exactly the way BLENDER_PROMPT.md says: copy the structure of
> `media/ai-chip-film/source/`, render on the 20-shard GitHub Actions workflow, check stills before rendering, check
> the render frame by frame after, and deliver a 720p send copy, a preview artifact with an 810p download, and 3 thumbnails per cut.
> Do not pause to ask me; answer me short.

---------------------------------------------------------------------------------------------------------
## 1. What the owner liked (keep this bar)

- **Real-life detail at every scale.** A germ that looks like a real bacterium (lumpy capsule, sub-surface light,
  hair-like pili, long helical flagella), a hair with cuticle scales, copper wiring layers, vias, transistors with
  tungsten contacts. Anything the camera gets close to must hold up at full screen.
- **One unbroken microscope zoom, no cut:** the chip fills the frame, then the camera goes down through every wiring layer to one
  switch, then back out as the germ lands. A live "zoom ×N" counter and a scale bar show how far down we are.
- **Things that work look alive:** every switch and every tube glows and goes dark at its OWN random time (never all together,
  never strobing).
- **A big honest idea explained simply:** e.g. "Did my phone chip do all that thinking? Usually no": the question flies to a
  data centre, servers think, the answer flies back, and a phone chip sits beside a server's AI chip at real size.
- **No shake.** The camera glides. Captions are word-timed to the voice.
- Silly-question voice style (a curious voice asks, a calm voice answers), short words, numbers shown in the picture.

## 2. Tools (all free, CPU only, no GPU needed)

| What | Tool | Set up once per session |
|---|---|---|
| 3-D + render | Blender as a Python module: **bpy 5.3.1**, Cycles on CPU | `python3.13 -m venv /tmp/bv && /tmp/bv/bin/pip install bpy==5.3.1 pillow numpy` |
| Voice | **Chatterbox** (open TTS, sample `kit/voice_narr.wav`, NOT the old `kit/ref_george.wav`); every take checked by **faster-whisper**, best of 3 kept | `python3 -m venv /tmp/cb && /tmp/cb/bin/pip install chatterbox-tts faster-whisper jiwer soundfile librosa "setuptools<81"` |
| Word timings | faster-whisper `small.en` → `vo/words.json` (captions + scene cues on the word) | same venv |
| Music + SFX + mix | `sfx.py` (synthesized) + `kit/synth.py` | same venv |
| Overlays | PIL in `comp.py` (labels, BIG text, captions, scale bar, bloom) drawn on top of each rendered frame | — |
| Render farm | **`.github/workflows/render-blender.yml`**: 20 GitHub runners in parallel | push a branch, see §5 |
| Encode / QC | ffmpeg, `kit/shake_check.py`, contact sheets, Playwright for the preview page | preinstalled |

Assets: Poly Haven HDRIs / textures (CC0), credited in the film README. `fetch_assets.py` downloads them; the workflow runs it once.

## 3. Film folder layout (copy `media/ai-chip-film/source/`)

```
<film>/source/
  ai.py            the whole film: build() makes every scene once; state(t) sets EVERYTHING for time t (pure function)
  script.json      lines [{key, text, emo, gap, short?, say?}]; "short": true = also in the portrait cut
  vo/              {key}.wav, raw/, lines.json (start + length of each line), words.json (word timings)
  render.json      {"script":"ai.py","fps":25,"tail":0.55,"rs":0.75,"samples":10,"shards":20,"aspect":"land","balance":"cost.json"}
  cost.json        measured render cost along the film (kit/blender_prof.py) -> equal-work shards
  comp.py          overlays + bloom on each frame;  sfx.py / sfxmap.py / make_events.py / build_audio.sh -> score.wav
  fetch_assets.py  thumbs_render.py / thumbs_compose.py (3 thumbnails per cut)
<film>-short/source/  symlinks to the same ai.py, comp.py, script.json, sfx… + its own render.json ("aspect":"port"), vo/, cost.json
```

Rules of the code:
- **state(t) is pure:** it sets every object, material value, camera and overlay from t alone, so any shard can render any frame.
  Anything one shot hides or changes, the scene's own reset must restore. Example bug: the chip comparison hid the sand heap and
  nothing showed it again. Fix: reset it in `package_state`, beside the other per-shot toggles.
- Shots are registered per voice line (`@group("q_where")`) and timed with word helpers (`KT` line start, `KE` line end, `WW(line, word)`,
  `FR(line, frac)`). A line missing from a cut takes the next line's start, so the short reuses the same code.
- **Each scene ("station") is its own collection; `show_only(name)` renders one station at a time.**
- Overlays come from the 3-D positions projected with this frame's camera (call `view_layer.update()` first).

## 4. The workflow, step by step (do every step, in order)

1. **Script** (`script.json`): silly question → simple answer, ~150 words/min. Facts checked. Short cut ≈ 2:30: mark lines `short`.
   Keep the owner's key point in BOTH cuts. Once I dropped the "Usually no, AI runs on servers" line from the short to save
   time, then had to put it back and cut a less important line instead.
2. **Voice:** `/tmp/cb/bin/python kit/vo.py` (takes with word error rate > 0.1 are redone), then `tempo.py 1.08 0.12` (pace),
   `short_vo.py 1.12` (short), `words.py` in both folders. Run `soundfile` scripts with `/tmp/cb/bin/python` (system python lacks it).
3. **Build scenes** in `ai.py`. Real sizes. Real materials (§1). Units: 1 unit = 1 nm in the nano station, 1 m elsewhere.
4. **Stills QC before any cloud render:** `/tmp/bv/bin/python ai.py still 9.6,13,16,... 0.3 12` → `build/still_*.png`,
   then `python3 comp.py --still still.png still.json out.jpg`. Look at every changed shot in BOTH aspects. Fix, re-render, look again.
5. **State sweep:** `/tmp/bv/bin/python ai.py probe kit/blender_sweep.py` in both folders → must print `errs 0`.
6. **Cost profile:** `/tmp/bv/bin/python ai.py probe kit/blender_prof.py` in both folders (nothing else running).
7. **Sound:** `/tmp/bv/bin/python ai.py probe sfxmap.py && bash build_audio.sh` in both folders → `score.wav`.
8. **Thumbnails:** `ASPECT=land /tmp/bv/bin/python thumbs_render.py` (and `port`), `thumbs_compose.py` → 3 per cut, no logo.
   After any timeline change, check that each thumbnail's time still shows its subject (the germ thumbnail once sampled a moment
   before the germ had landed).
9. **Commit**, push the dev branch, then trigger the renders (§5). The landscape and short runs share the 20 runners and queue.
10. **After the render:** download, count frames (`ffprobe -count_frames`), contact sheet every 6 s, look at frames one by one in every
    scene with motion or blinking, and run `kit/shake_check.py`. Fix anything wrong with a partial re-render (§5.3).
11. **Mux + encode** (§6), **send** both cuts, **update the preview artifact** (§7), log in `FLEET_SYNC.md` → Defect log.

## 5. Rendering on GitHub Actions (20 runners) — settings and speed

### 5.1 Settings that gave the approved quality
| Setting | Value | Why |
|---|---|---|
| fps | **25** | smooth enough for explainers; 20 % fewer frames than 30 |
| resolution | base 1920×1080 × **rs 0.75 = 1440×810** (portrait 810×1440) | 1080p costs ~1.8× the time for little visible gain on a phone |
| samples | **10**, adaptive sampling threshold 0.03 | the denoiser does the rest |
| denoiser | OpenImageDenoise, prefilter **FAST**, quality **BALANCED** | ~1 s a frame instead of ~4 s, same look |
| bounces | max 6, diffuse 3, glossy 3, transmission 6, caustics off, blur glossy 1.0 | no fireflies, faster |
| persistent data | **on** | geometry is not rebuilt every frame |
| colour | AgX, look "AgX - Punchy", exposure 0.35 | keep emission ~1–2; AgX turns bright saturated glow pastel |
| shards | **20**, balanced by `cost.json` | no runner gets all the heavy shots |
| bloom | in `comp.py` (PIL, threshold 170, two blurs), per station | glow on lit parts without Blender compositor cost |

Time: a 6:25 film (9,625 frames) ≈ 2–4 h; a 2:35 short ≈ 1.5–2 h after it. Typical 20–45 s per frame on a 4-core runner.

### 5.2 How to run it
- `git push origin HEAD:render-blender/<film-folder>` (and `render-blender/<film>-short`). Test the pipeline first with `"limit": 8, "shards": 2`.
- **Pushing again to the same branch cancels the running render** (concurrency). Push only when the code is final.
- Each job has a **340-minute limit**, and a job that times out uploads nothing. City/data-centre shots cost ~43 s a frame.
  Re-measure cost.json after big changes, so those shots get short shards.
- Result: release asset `<film>-video.mp4` (no audio). Download it:
  `gh api -H "Accept: application/octet-stream" repos/<owner>/<repo>/releases/assets/<id> > raw.mp4`.
  A failed shard (e.g. a texture download hiccup): `gh api -X POST repos/<owner>/<repo>/actions/runs/<run>/rerun-failed-jobs`.
- Waiting: poll the run's status every 4 min in a background job. Background jobs die after 2 h, so restart the waiter;
  never sleep in the foreground.

### 5.3 Fix a few shots without re-rendering the film (partial re-render)
1. Find the frame spans that show the broken thing (probe: step state() and record when its collection is visible).
2. Split them into ~20 ranges, put them in render.json as `"ranges": [[a,b],...]`, `"shards": <count>`, commit that on a
   **detached** commit and push it to the render branch (the dev branch keeps the normal render.json).
3. Download the ranges video and splice: `python3 kit/splice.py raw.mp4 ranges.mp4 ranges.json <total frames> spliced.mp4`
   (one ffmpeg per piece; a single ffmpeg reading one input many times ran out of memory). Check the seams frame by frame.
This fixed the blink and the germ ring in ~1.5 h instead of a 5 h full re-render.

## 6. Encode and send
- Master: `ffmpeg -i spliced.mp4 -i score.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -shortest -movflags +faststart master.mp4`
- **Send copy (chat, ≤ 45 MB):** 720p two-pass, bitrate = 43 MB·8 / duration minus 128 kbit/s audio (6:25 → 765 kbit/s video).
- **Preview copy (artifact, ≤ 32 MB per file):** 720p two-pass, ~30 MB.
- **810p download:** crf 18 or a two-pass bitrate that fits the artifact budget (§7). 6:25 at 3.75 Mbit/s = 181 MB.
- Keep full MP4s OUT of git (`.gitignore`); keep masters in the scratchpad.

## 7. Preview artifact (what the owner opens)
- One page, both cuts as tabs, the whole file loads with a progress bar, then plays. 3 thumbnails per cut with Download buttons
  (`downloads` capability). Template: `media/ai-chip-film/preview/index.html`.
- **Limits:** 32 MB per file, **256 MiB total per version**, 64 MB per publish call. Only served types: name parts `.mp4`
  (a `.bin` is refused).
- **Full-quality download button:** split the 810p MP4 into 30 MiB parts (`split -b 30M -d -a 2 --additional-suffix=.mp4`);
  the page fetches them in order, joins them into one Blob and saves it. Test it in Playwright: the saved SHA-256 must equal the file's.
- Things that do NOT work for big files here: GitHub releases from an agent session (403), committing MP4s (forbidden, 100 MB cap),
  and the Google Drive connector (~7 MB upload cap).

## 8. Mistakes I made, and the fix (check every new film against ALL of them)

| Mistake the owner saw / I found | Root cause | Fix (do this from the start) |
|---|---|---|
| **"Each frame is shaking"** | 32-bit float precision: stations sat 9,000–12,000 units from the origin while the camera moved in mm/nm steps, so everything snapped to a ~1 mm grid (1–10 px jumps) | **Put every station at the origin** and render one at a time (`show_only`). Verify with a camera-projection probe: project a fixed point each frame; steps must change smoothly. (The internet and chip films still use far stations, which is an open risk.) |
| Switches **strobed** (white blocks flashing every frame) | each light popped fully on/off within one frame, up to 2.4 times a second, and bloom blew it to white | per-object random rate + phase (Object Info → Random), **slow (0.15–0.55 Hz), soft fades (≥16 % of the cycle)**, glow ~1.7. Check 6 consecutive frames before rendering. |
| "Glow at random times, not all at once" (owner) | one shared value drove every light | `add_blink()` in ai.py: every object/instance gets its own clock from Object Info Random; state(t) sets the clock |
| Germ looked fake (a smooth green pill) | primitive shape, flat material | capsule mesh with noise lumps, SSS + coat + sheen, Voronoi bump, 260 pili, 6 helical flagella that sag onto the surface, real size (2 µm × 0.7 µm) |
| Chip looked as small as the germ | the opening framed a box at the germ's size | start the zoom with the chip filling the frame (×1), go down by log-distance keys, show "zoom ×N" + a scale bar |
| A **blue ring** floated around the germ | the die's x-ray window rim stayed lit while the die faded out | rim strength × (die alpha)^6; fully remove the die once the dive is done |
| "zoom ×0" on screen | rounding a magnification < 10 to tens | `zoom_x()`: two significant figures, never below 1 |
| Phone chip read as grey on grey | dark material under bright studio light | glossy black mould on a green substrate; check each new prop in its real shot light |
| Hair looked like a smooth tube | cuticle bump of 0.6 µm is invisible at that scale | bump 2.6 µm and tint the scale edges, so the scales show in colour too |
| Hidden parent didn't hide its children | `hide_render` is not inherited | toggle every child |
| Cloud shards ran ~4 h, close to the limit | stale cost profile; heavy city/DC shots grouped together | re-run `kit/blender_prof.py` after any timeline/scene change, alone on the machine |
| `ffmpeg -ss T` + tile showed the wrong second | output seek is not frame-exact here | seek near (`-ss T-2`), then `select='between(n,a,b)'` by frame number |
| Shake check flagged ±1 px at a dolly-in | phase correlation misreads zoom/dolly and moving particles | confirm with the camera-projection probe before changing code |
| Splice ran out of memory | one ffmpeg reused one input 13 times | `kit/splice.py`: one process per piece, concat copy |
| Short came out at 2:59 for a 2:30 ask | too many lines marked short | trim lines with the least story value; keep the owner's key points |
| Delivery slow ("why so much time for the button?") | found size limits one by one | read §7 limits first; plan file sizes before encoding |

Also still valid from `FILM_PROMPT.md`: Blender notes (labels from this frame's camera, no coplanar faces, sand = real grains,
AgX glow, mirrors need something to reflect, peel layers by removing them, font has no "≈" or "→").

## 9. Before you send (all YES)
- [ ] State sweep: 0 errors in both cuts. Stills of every changed shot checked in both aspects.
- [ ] Render frame count = expected; contact sheet seen; motion and blinking checked frame by frame; no shake (probe-confirmed).
- [ ] Voice in sync (captions match words); score muxed; send copies ≤ 45 MB; preview files ≤ 32 MB, total ≤ 256 MiB.
- [ ] 3 thumbnails per cut (hero big, the question answered, no logo), downloadable on the preview page; 810p download tested.
- [ ] OrbiTransfer appears ≥ 3 times inside scenes, no URL end card; assets credited.
- [ ] Sources committed and pushed (no MP4s); FLEET_SYNC Defect log updated on the live branch after `npm run check`.
- [ ] Owner told in a few short lines: what changed, lengths, links.
