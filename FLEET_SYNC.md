# FLEET SYNC — handover for the next AI agent

Read `CLAUDE.md` first (owner wants SHORT answers, deploy steps, IDs). This file is the live task board.
Last updated: 2026-10-17 (2nd session: A–D done + deployed).
- 2026-10-20: the scope part of session 01DHR116's claim was taken over on the owner's request (that session never pushed): navbar buttons **Open void · Nearby · Wi-Fi** (lib/scope.ts, components/ScopeTabs.tsx). Nearby = only your own area cell (asks for location first; migration 027 puts `area` on each item); Wi-Fi = same netHash. Still open from that claim: worldwide room, ~10 m sound handshake.
- 2026-10-19 (big): Work↔Classic switch is in place (route group src/app/(void)/, VoidShell, lib/view.ts pushState — never Link/router.push/reload). live.ts has outbox + pong watchdog + fast reconnect + resync; landed beams carry the full orb (cleanOrb) and repeat at +2/+6 s; Worker exempts must-messages from the burst limit. lib/net.ts governs upload/serve/peek turns across files; previews only warm small stored copies.
- 2026-10-19: anonymous spaces: 4-letter **knock** (Spaces → Browse; migration 022 applied; invite sealed to the knocker's ECDH key),
  being in an anonymous space always runs a timed session (create: 5–30 min, join: 30), phone ↕ scroll-mode toggle.
- DONE 2026-10-19: `orbit_session_forget` + `orbit_reap_anon` (migration 020) in place (pasted by the owner). The Supabase MCP
  hangs on any SQL containing `delete`: give the owner the SQL to paste in the SQL editor instead.
- 2026-10-19 (superseded by the entry above: the switch is history-only via lib/view.ts, Void never remounts): Work <-> Classic switch in-app.  Realtime (re)subscribe / back online -> refresh + queued beams sent; a landed upload sends a 2nd pulse at 4 s.
  Gentle uploads rest as long as each part took on a busy line. RELEASE bumped (r-2026-10-19-no-reload-switch).
- OPEN: real-device checks (popup on a 2nd device after a Wi-Fi switch, 4-letter knock, big upload on a slow line).
- 2026-10-19: uploads back off when the line chokes (lib/cloud.ts watchNet: RTT probe → 1 lane + pauses), and Work↔Classic asks before reloading during uploads (switchView).
- 2026-10-19: HQ has a **Void** tab (every area: files, notes, tasks; burn any, beamed live to the area; migration 023). Bubble notes default 15 min; tasks default 30 min (options to 8 h); screens drop expired tasks/notes every 5 s.
- 2026-10-18 late: the Vercel connector is read-only (403 on deploy). Vercel project `orbit` is now linked to GitHub, so a push to `claude/festive-keller-rln4jk` should deploy on its own. Work on that branch only.

## ⚠ MANDATORY: docs/ENGINEERING_DIRECTIVE.md (owner, 2026-10-19)
Every agent, every task: root cause, fix the pattern everywhere, verify real behaviour, report honestly, keep this log.

## Defect log (running list — keep it current; newest first)
- 2027-01-01 · Area 51 film (`media/area51-film/`, 16:9, 5:59, 8,970 frames): DELIVERED on its own private page https://claude.ai/artifact/Xq5DEfTNM82arQb7DST2N3 (source `media/artifact/area51-film.src.html` + `source/page.py` + `source/page.json`). Farm run 53103605865: 80 parts, 0 failed, 06:56-12:50 UTC (about 1 h a part, GitHub gave 10-20 machines at a time: plan 6 h for 6 min of this quality). Found and fixed after the render, without a new farm run: white building dots on the black map before the reveal (`shots.py a_space`; frames 530-567 rendered again, 566-579 painted out) and a stray red stamp corner from the page underneath (`sets2.py paper`; painted out in part 07096). `kit/edit.py` photos layer now also plays `.mp4` clips. Checked: every part's frame count, one frame every 3 s of the finished film, -14.9 LUFS, peak -2.2 dB. Open: the whole film was not listened to by a person.
- 2026-12-31 · Chernobyl film v2 (`media/chernobyl-film/`, 16:9, 8:51, 13,288 frames): DELIVERED on the same page https://claude.ai/artifact/Gt74vLgNorz4ZKx4FDAPUi. New: what the power station and reactor do (0:17-1:02), what a roentgen is, 50,000 X-rays, what radiation does to the body (3:44-5:07). Only new frames rendered (farm run 52932653473 + `kit/modal_render.py`), joined with the old film. Found and fixed: red dose title over the skull (y 76 → 40), REACTOR 1 / REACTOR 2 labels on top of each other (`core.lab` now takes dx, dy). Checked: frame count, −14.7 LUFS, 69 lines in sync, joins, frozen/black frames, page on desktop + phone, 1080p saved file = original sha256. Upload trap: a cut-up part whose first bytes look like markup is refused (HTTP 415) → cut at another byte.
- 2026-12-31 · Modal (`kit/modal_render.py`): 9 of 10 pieces rendered on CPU, then Modal disabled the workspace. Not retried; needs the owner to contact Modal.
- 2026-12-31 · Voice: guides still named the OLD George sample, so other agents used it. Fixed: current narrator = `media/kit/voice_narr.wav` (AI voice made with Kokoro, not a real person).
- 2026-12-30 · Chernobyl film (`media/chernobyl-film/`, 16:9, 7:10): DELIVERED on its own private page https://claude.ai/artifact/Gt74vLgNorz4ZKx4FDAPUi (source `media/artifact/chernobyl-film.src.html` + `source/page.py` + `source/page.json`; the Orbi Films shelf is FULL, 1 GB). Farm runs: main 52864122424, fixes 52898816424, lava drip 52916554905; run 52842925255 stopped, only changed + missing frames rendered again (branch `render-blender/chernobyl-film`). Checked before the render: one frame every 3 s in order against the words. Found and fixed: 738 candle lights from a loop on one line (overexposed table), explosion flash colour that would have crashed `comp.py`, spark split not on its word, orange glow left after the hole was covered, overlapping name labels. First farm footage showed loose stones hanging in front of the cut and above the lava (random heights) and looking blocky: `ruin.py lie()` now drops every stone onto the heap under it, behind the cut, `broken()` gives them real broken sides; black line under the sand (two faces in one plane) gone. Farm runs only 20 pieces at once, so a full film takes ~6 h, not 3. Owner: end with the final answer, the moral and a conclusion -> new lines `z_sum`, `z_moral`. Found on the farm footage and re-rendered: lava piles with a straight cut edge, a candle floating over the scanned holder, a spinning drill bar, smoke left over the arch, "TONS" next to "tonnes"; 2:24 the voice says the lava DRIPPED but it grew out of the floor -> real falling streams (`lava_run ls0/ls1`, `set_run(drip=)`), black patch behind the steam = more transparent puffs than `transparent_max_bounces`. AAC peaked at +0.6 dBFS (score -2.0) -> limiter before the encode, now -2.2 / -1.4 (720p). Checked on the finished file: 10768 frames, a frame of every second against its words, every joint between pieces measured, 56 voice lines at offset 0.000 s, -14.6 LUFS, page play + save in Chromium (saved file = same SHA-256). Not checked: saving on a real phone.
- 2026-12-30 · Plane-ceiling film: 5 more thumbnails (4-8), each with its own render (`source/thumb_shots2.py` + `thumbs2.py`), checked at 246 px wide; on the film's page. First pick: 4.
- 2026-12-29 · Plane-ceiling film (`media/plane-ceiling-film/`, 16:9, 5:43): why airliners stop near 40,000 ft, told through one true accident (NTSB DCA05MA003) and three traps; the question is fully answered at the end. Facts `FACTS.md`, YouTube text and credits `YOUTUBE.md`, thumbnails `source/thumb_shots.py` + `thumbs.py`. Farm run 52595518228 (60 equal-work pieces from `cost.json`). Defects fixed before the farm: (1) speckled wing = doubled faces in the 787 model (`planes.py` single_skin) + sharp cloud reflections (soft sky for reflections); (2) cuts fired on the wrong word ("The" matched "there") → exact word first in core / sfx / mkedit; (3) old stills were shown when the still server had not started → stills are deleted first; (4) cabin shots slow → 2 bounces, light tree off (about 40% faster). Tests: 132 stills with every word layer viewed; asset script run from an empty folder. DELIVERED on its own private page https://claude.ai/artifact/XUSerhLv5umRxx7AhWfsSn (source `media/artifact/plane-film.src.html` + `source/page.py` + `page.json`). Farm: 60 of 60 pieces, 8606 frames, no gaps, 3 h 20 (about 45 min a piece; the cost map said 26, so multiply still timings by 1.7 next time). After the picture was done, fixed as layers only: captions got a dark plate (white clouds swallowed them), answer ticks moved off the face, end title off the plane. Final checks: 144 frames of the finished film with all words; speech recognition on the final mix understood every word; -14.8 LUFS. Not checked by ear.
- 2026-12-29 · Pyramid film thumbnails redone (owner: "no meaning about what we are discussing"). LESSON for every film: a thumbnail must show the main topic by itself (here the whole pyramid + the robot + the hidden space) and NAME it in the words ("GREAT PYRAMID"); never an unexplained close-up from the film. Own layers rendered for it: `source/thumb_shots.py`, put together by `source/thumbs.py`; checked at phone size (246 px wide).
- 2026-12-29 · Pyramid robot film, VERSION 2 (owner: "not a new question at the last … give an estimate answer"; 5:25 → 6:59), same page https://claude.ai/artifact/KkmogYpMCw2fMhPLjhfBCB. New ending from 5:00: the red marks (one reading: 121 cubits = the passage length), then what the Big Void could be: treasure room, second gallery, gap, and the best estimate, a builders' ramp (Kate Spence), seen from inside. Every theory is labelled on screen; sources in `FACTS.md`. New sets `source/ideas.py`; test stills `t_ideas.py`. Only frames 7506–10463 were rendered (farm run 52449520596, 40 pieces via `ranges`); frames 0–7505 are the old picture. `kit/edit.py` got `--part A B` (finish a long film in pieces side by side; used here in 4 parts). Checks: 10464 frames, −14.0 LUFS, peak −1.6 dBFS, black only at the three intended pauses, no frozen parts, recogniser understands every new line (hears "cubits" as "qubits"). Defects fixed: museum scans kept their own glow / tint under the gold; wood grain ran across the beams; the King's Chamber was too dark; the ramp in the cutaway was a glowing tube → a real opening in the cut face. Open: no person has listened yet.
- 2026-12-29 · Pyramid robot film (`media/pyramid-film/`, 16:9, 5:25): what the Djedi robot found (2011) and, kept separate, the Big Void (muons, 2017). Facts and sources in `FACTS.md`, YouTube text and all credits in `YOUTUBE.md`. DELIVERED on its own private page https://claude.ai/artifact/KkmogYpMCw2fMhPLjhfBCB (source `media/artifact/pyramid-film.src.html` + `source/page.py` + `source/page.json`). Farm runs: main 52371625087 (49 of 60 pieces), fix 52387086156 (20 half pieces), piece 14 rendered locally; 8120 frames, no gaps. Defects fixed: (1) `comp.py` crashed with `KeyError: 't0'` in pieces holding inspection-camera ("pov") frames, after hours of rendering → those overlays are skipped; tested on all 252 preview overlay items; lesson: the pre-launch test must include one piece of EVERY overlay kind. (2) bounced light evaluated the full stone shader → `stone.quick()` (plain colour for bounces): about 125 s → 20 s a frame. (3) dusk light was pink and came from the wrong side → late-afternoon sun, clean sky. (4) `kit/revoice.py` did not find a film's own `voices/`. (5) `kit/edit.py`: photo prints grew into the "REAL PHOTO" label at the end of their move → they now stay between label and caption. Checks: speech recognition understands every line (it writes "Djedi" as "Jetty", "muons" as "Mayuons"); -14.0 LUFS, peak -1.4 dBFS; black moments at 2:06, 3:00 and 3:54 are intended pauses. Open: no person has listened yet; real photos fill about 13 % (Djedi's own photos are copyrighted, so those scenes are labelled reconstructions); the shaft walls' fine diagonal chisel lines look slightly regular; the peer-reviewed robot paper could not be opened (403), so robot facts rest on the team's own pages.
- 2026-12-28 · FINAL STYLE DECISION (owner: "better you create this version with canva"): the Canva look from `media/drawn-test/` (round off-white head, mustard hoodie, orange headphones), NOT the coded hoodie character below. How: scene pictures from Canva `generate-image`, always with the character reference image MAHe_H8bbyY (first picture) and the same style words; export at 1920x1080 through a holder design; motion added by code as in `drawn-test/source/desk.py` (blink, head, hands, light, steam, camera); moving parts and overlays can use `orbi-2d/source/mate.py` + skia. Voice, words, sound stay separate layers. Waiting for the owner's transcript.
- 2026-12-28 · CHOSEN CARTOON STYLE (owner: "better to use this character only" = round white head, dot eyes, hoodie; "it's just a 2D version, do it faster"): real 2D engine in `media/orbi-2d/source/`. Rooms are drawn ONCE by `bg.py` (Blender picture + front layer + points), the character `mate.py` is live vector drawing (skia: IK arms and legs, 6 hand poses, blink, brows, lip-sync), `film.py` = one function per shot, `sound.py`, `bash make.sh out.mp4` = whole film. Measured: 390 frames 1080p24 with sound in 18 s on 4 cores (3D version: ~8 s PER FRAME), so ~6 min for a 5-min film, no farm needed. Own touches: teal diamond on the hoodie, own rooms, no real logos. Test film 16.3 s (desk, board, workshop; walk, wave, thumb, point, 3 lines, recogniser WER 0.00, -13.9 LUFS) checked on frame sheets, not listened to by a person. Fixed: `kit/vo.py` crashes at the first save when `vo/` is missing (make the folder first); camera showed black edges → clamped to the picture; arms akimbo / bent knees → targets at real arm and leg reach. NEXT: owner sends a transcript → own words, own scenes. Needs python `skia-python` + apt `libegl1 libgl1`.
- 2026-12-28 · DESIGN STAGE, not a film: own drawn-cartoon engine and characters, 100 % code in Blender, no AI pictures (`media/orbi-toon/source/`). `toon.py` = ink lines + flat shading painted from Blender passes (Cycles, 8 samples, no bounces); `kids.py` = CURRENT cast (5 cartoon people, one line of numbers each in `CAST`; owner's face type: shaped jaw, swept hair, big eyes, some with glasses), `faces.py` draws them → `pictures/five-faces.png`. Owner feedback on the way: round white head = belongs to another channel; anime hero (`hero.py`, `film.py`) = rejected ("looks anime"); real-proportioned people (`people.py`, Rocketbox) = "not like that"; white diamond head (`mascot.py`, `desk.py`, `study.py` = evening desk set) replaced by the cartoon-boy face type. `film.py` holds a finished 11.8 s acting test (walk, wave, point, wink, lip-sync from the voice, `check_walk.py`) made for the anime hero; its farm run 52228433264 was cancelled, never rendered in full. Fixed: crouching walk → hips follow the reach of the standing leg; close-up blur caught the hero; burned-out moon; hair shine blocky → smooth per point. The farm workflow now also installs OpenEXR. Cost of the workshop scene: ~17 s per 1080p frame on 2 cores. OPEN: owner picks a face; the new cast has not been animated yet; desk set still shows a black gap where the floor is missing; voice lines not ear-checked.
- 2026-12-28 · TEST, not a film: drawn-cartoon look (`media/drawn-test/`). 3 pictures made with the owner's connected Canva (`pictures/`, originals 2720×1536 in Canva; the connector exports 1920×1080): same original character (round head, mustard hoodie, orange headphones) in all three, clean hands, no garbled text. `source/desk.py` rigs ONE flat picture into a 9 s shot (`desk-alive.mp4`): blinks, head turn, writing hand with ink appearing, breathing, steam, lamp/laptop light, dust, camera; parts hidden by the head and hand are repainted by hand in `clean()`; each new picture needs its own cut-out points. Render 2.5 min on 4 cores. Limit: seated / talking / gesturing shots only; walking or turning round needs AI video. Open: sound not ear-checked; topic and method for the 5–6 min film not chosen.
- 2026-12-23 · Telebuck promo film (owner's own company; `media/telebuck-film/` 16:9 3:48, plus two versions with other openings, 3:11 and 3:19; `media/telebuck-film-short/` 9:16 1:25, `media/telebuck-film-open/` = a second opening; a third opening is cut from the wide film by `openings.py`). Mystery story → one order gets lost → real ForgeOS demo as proof; only true claims (`FACTS.md`), no prices, clients or reviews. DELIVERED on its own private page "Telebuck film" https://claude.ai/artifact/KN1s3F48ewpbHWn2dL4L5t (not Orbi Films: that page's store is nearly full), source `media/artifact/telebuck-film.src.html` + `source/page.json`. Farm runs: wide 51332519648 (5704 frames), Short 51332515009 (2142), opening 51332570260 (147); no missing or frozen parts; −13.2 to −14.1 LUFS, peak ≤ −1.0 dBFS. Defects fixed: the first farm runs lost a model (Hugging Face 504) and rendered anyway, because `| tail` hid the error → `set -o pipefail` in `render-blender.yml` (helps every film) + 9 patient retries with a size check in `fetch_assets.py`; the pre-launch test missed it because it copied local models → test downloads from an empty folder. The Short opened on the wrong first frame (`run.py` now starts with the first group present in the cut). Glow ball → the paper folds into the order card; static logo and chat now move; missing tick glyph → "CUT · DONE". Checked by speech recognition in the finished mixes: every line of the wide film and the Short is understood (only "Telebuck" is spelled "Talabuck"); no person has listened yet. Open (demo, not the film): the page heading stays "Sales orders" on Dashboard / Production / Inventory. Found while assembling: versions B and C had lost every on-screen title after the opening, because titles fade by film time and only their frames had been moved → `openings.py` now moves `t0`/`t1` too and stops if a title is outside its own time; the Short's caption covered the demo's "Sales order created" message → `kit/edit.py` captions can move for a while (`captions.at`), and one caption never changes place mid-way; version C opened on a dark screen without words → title "TRY TO LOSE IT" from frame 0.
- 2026-12-23 · Maps traffic film, wide version: owner: 2:36 is too short → NEW HARD RULE, long-form 16:9 is always longer than 3:00 (CLAUDE.md, VIDEO_PLAYBOOK.md). Four new chapters: `b_sensors` (2007 road sensors → 2009 phones), `b_cart` (99 phones in a handcart), `b_eco` (fuel-saving routes), `b_light` (Green Light) → 3:30. Only the new shots + the opening trailer are rendered (`render.json` → `ranges`); every old line moved by whole frames, so its old pictures are reused. The narrator reference was missing from the repo → recovered to `media/kit/voice_narr.wav` (use it for this film's voice). Defects fixed while building: the 25 m ground grid poked up through sloping streets → `cut_land()`; "fool it" was heard as "fold it" → "trick it"; two voice takes + the preview ran out of memory → takes run one at a time. The Short is unchanged. DELIVERED on Orbi Films (farm run 51260573206, 21 pieces, 1453 new frames joined with 3808 reused ones): 5261 frames, 210.4 s, −14.3 LUFS, peak −1.5 dBFS, no black/frozen/silent parts, all joins fall on real cuts, spoken words match the captions (all 21 lines, median 0.01 s); 147 MB two-pass copy in 6 parts + 33 MB 720p, page tested at phone width on a local copy. Defect found at assembly: the trailer showed 2 frames of the cart close-up before the street shot (it started just before a cut) → those 2 frames rebuilt, trailer start moved in `maps.py` (0.50 → 0.515) for the next render. Open: sound not ear-checked.
- 2026-12-22 · Flamingo film: the whole picture is now a wordless master (frames 0–792 from release `render-flamingo-film-51075679902`, 793–834 from `render-flamingo-film-51069932046`, joined in that order) and every caption, title and spoken line sits in `edit.json` / `vo/` (`text_from` 0). Reassembled with `kit/edit.py`: 835 frames, 33.4 s, -12.9 LUFS, peak -1.3 dBFS, no black or frozen parts, 0.990 similarity to the delivered file (differences: one encode less, so sharper; captions within a frame). Replaced on Orbi Films. A wording / name / sound change now takes ~2 minutes.
- 2026-12-22 · Maps traffic film (`media/maps-film/` 16:9 2:36 + `media/maps-film-short/` 9:16 2:02), SHORT DELIVERED on Orbi Films (farm run 51092126959, 40 pieces: 122.8 s, −14.2 LUFS, peak −1.6 dBFS, no black/frozen parts, no jump at any of the 39 joins; 89 MB two-pass copy + 26 MB 720p because the page store is limited to 1 GB); LONG DELIVERED on Orbi Films too (farm run 51092119712, 40 pieces: 156.9 s, −14.3 LUFS, peak −1.7 dBFS, no black/frozen/silent parts, all 39 joins clean; 135 MB two-pass copy in 6 parts + 27 MB 720p; page tested at phone width on a local copy). ORBI FILMS PAGE STORE IS NEARLY FULL: 1032 of 1074 MB used, ~41 MB left, so the next film needs old copies removed first (owner decides which). Fixed at assembly: `kit/edit.py` crashed on this film because comp.py's caption() takes other arguments than the flamingo film's → the editor now passes on whatever the film uses (both films checked). Open: sound not ear-checked; Bay Bridge deck is barely visible at night, only its towers; the first phone shot holds still ~1.5 s (only screen + captions move). Build notes: all 17 shots on the real San Francisco (OSM), voice, sound, graphics layer (`comp.py`) and `edit.json` done. Then: `gh release` clean video + text zip → `kit/edit.py` → QC → Orbi Films. Defects fixed while building: windows sparkled white from the air → facade shader melts to its average with distance; 66 buildings listed twice in OSM rendered black → deduplicated, parts kept a few cm apart; cars changed colour/place when the shown area changed → every road has its own dice; mph tags depended on the render shard → cars picked at one fixed moment; city pins 180° off on the globe; hard horizon edge at night → haze carried into the low sky; crash sound tied to the word 'crash' instead of the impact frame; short had no `script.json` link; the drive-ahead camera snapped at street corners → one smooth rise over the route. Render: true 1080p, 5 samples (compared side by side with 10: same look, no flicker between neighbouring frames), 40 shards per cut. Checks: 583 states dry-run in both cuts with no error, camera clearance/jerk check, stills of every shot in both formats. Raw voice takes (`vo/raw`) were lost with a container swap: a new tempo needs `kit/vo.py` again.
- 2026-12-22 · Flamingo film v2 rebuilt (`media/flamingo-film/`, 9:16 0:33, GitHub farm + local mux; supersedes the 0:54 cut): matched beat by beat to the owner's reference, own words/sound, narration ends at "TSAR FLAMBOMBA!" (then only the 16 real crowd takes + effects, owner 2026-12-22). New rig `bird.py` (beak cut along the real mouth line, lids/pupils, feathers on a posed neck, x-ray cage, gulp bulge). Defects fixed: neck tore when bending (owner) → centre line follows the real nape; berries eaten in bulk (owner) → one at a time, grab/toss/snap/swallow; H-bomb went in tail first and through the lower beak → nose first down the throat, close-up; 2-3 sub-frame motion blur ghosted → one sharp frame + optical-flow blur in `comp.py` (workflow now installs opencv); eyelid shadow read as a hole; blast ring looked like a string of balls → 460-billow dust wall; crowd far and calm → camera among them, jaw bone opened; bomb's open tail tube → bulkhead. Ending cut from 13.5 s to 9.9 s (owner: faster) with a new shot `s_ruin`: `ruin()` topples the real SF building mesh per building as the front passes, scorches it, debris + dust wall. Re-timing put two pose keys at the same moment (frames 354-500 crashed on the farm) → head turn retimed, `KEYS()` now names any out-of-order keys; all shots checked. Delivered 2026-12-22 on Orbi Films (0:33, 1080p 37 MB in 2 parts + 720p 14 MB; joined from runs 51000970677 + 51014424149). Films are now made in LAYERS (owner 2026-12-22): wordless 3D render + `edit.json` + `media/kit/edit.py` (titles, captions, logos, voice / crowd / effects / music switches and volumes, colour, speed, cuts, zoom) + `media/kit/revoice.py` (one line, re-spoken, captions follow). Tested: 33 s film reassembled in 23 s with a new name, 1 cut, 0.5x slow motion, zoom, colour; one line re-voiced in 2.5 min, only its own seconds changed. End card (owner): ORBI.FILMS big at the top, orbitransfer.com smaller under it. Orbi Films store: 20 unused old files deleted with the owner's OK (~320 MB freed; 1 GB limit). Tests: `npm run check`, stills of every beat, full low-res farm draft reviewed at 5 fps.
- 2026-12-21 · Flamingo film "TSAR FLAMBOMBA" (`media/flamingo-film/`, 9:16 0:54, Blender farm run 50868720970 + local mux): remake of an owner reference (own words/sound), extended per owner: egg-size H-bomb, flamingo→bomb transformation, drop over SF, screaming crowd (16 own Chatterbox voices + synth), mushroom. Owner cut the Bugatti part. Defects fixed: boom-shot camera behind crowd (grey slab) → camera runs ahead of runners; lawn rendered white → leafy_grass tint/rough; Whisper spellings in captions → words.json hand-fixed; end card overlapped captions → y 420; crowd masked 'run' line → ducked 0.35; hook frame 0 showed flight shot → trailer u 0.6. QC: contact sheet, no black frames, 54 s (≤2:58). Open risk: mushroom cloud a bit soft/blobby. On Orbi Films.
- 2026-12-20 · YouTube-algorithm film (`media/yt-algo-film/`, long 16:9 3:32 + short 9:16 2:33 in `media/yt-algo-film-short/`): first film under the new FIRST-5-SECONDS rule (1.2 s thumbnail frame + 6 fast trailer cuts under a persistent title, 0–4.5 s). New sets in `ytalgo.py`: curved wall of 4,200 instanced video cards (atlas of OUR films' frames/covers, `make_cards.py`), funnel to a few hundred, ranking with score bars + sort, taste map (3,600 dots in 8 labelled clusters, YOU marker, look-alike viewers), ripple of 5,200 instanced phones (circle grows / stalls), reused Rocketbox man + phone (new generic feed / watch / survey / not-interested screens, DOF) and data centre. Facts only from YouTube's 2021 blog, Help Center, press page and the 2016 Google paper. Defects fixed: missing glyphs (→ ≠ ★) in Archivo replaced by words; screen_images key 'game' expected by kit; floor mirrored area lights (visible_glossy off); over-shoulder framing too wide. Checks: stills QC both aspects, VO WER ok (number/brand spelling only). Farm runs 50670111652 (long) / 50670108540 (short) after fixing a committed `assets` symlink (farm needs `fetch_assets.py`). Defect: trailer cuts washed out white (0.25 s fill vs 0.56 s cuts) → 0.07 s blink at 0.6; frames 0–119 re-rendered with `ranges` (runs 50689690126 / 50695564786) and spliced. QC: blackdetect clean, contact sheets + intro sheet ok, long 212.6 s, short 153.6 s (≤2:58). Delivered on Orbi Films (1080p parts + 720p/single phone copies). Thumbnails: `media/yt-algo-film/thumbnails/`.
- 2026-12-19 · EUV / ASML film (`media/euv-film/`, long 16:9 7:57 + short 9:16 3:12 in `media/euv-film-short/`): kid-level, detailed explainer (tin, CO2 laser, Mo/Si mirrors, mask, spin-coat resist, PEB, develop, etch, Ta barrier, Cu plating, CMP, 2nd layer, 0/1 as voltage); owner misconceptions corrected in the script (spin-coat not dip, light changes not burns, copper carries 0/1). Defects fixed: atom nucleus packing loop hung the build; camera inside tool box / inside the hair model (black, then white frames); hair object leaked into other wave shots; bloom washed out bright paper shots (no bloom on lit wave shots); mirror rendered black (dark world → studio); bake haze + heat volume too strong; BIG captions overlapped in a_machine. Owner feedback mid-build: purple ray burst for laser-on-tin looked fake + reused last-film frames → new `hit` station (µm scale: liquid-tin drop, faint IR pre-pulse, pancake, small white-hot core + lilac volume glow + rim shell + hot tin sparks), new cameras for wafer/machine/copper floors. Checks: sweep errs 0 (both cuts), VO WER ok (only number/spelling diffs), farm test 8 frames OK. Long render run 50490348754 OK (11938 frames, blackdetect clean), muxed 1080p CRF23 132 MB, on Orbi Films (page now supports 16:9 films via `wide:true`); short run 50490352289 OK (4809 frames, blackdetect clean), 1080x1920 45 MB, on Orbi Films. Owner could not save the 132 MB film to phone (assets verified byte-identical, so device-side: too big to join in phone memory) → added 720p phone copies (53 MB long, 21 MB short) as the main "Save to phone" button, full 1080p as a second button, real error code shown on failure; Play uses the 720p copy; tested locally with Playwright (both saves + 7:57 playback). Artifact asset upload refused a part whose first bytes were `<` (sniffed as markup) → re-split at 28 MiB so no part starts with `<`. Open risks: cross-section/transistor scenes are diagram-style; collector cone still drawn faint purple.
- 2026-12-09 · Truck film v7 (owner: copy the excited bounce, match caption font + border): reel read at 15 fps → knee-bounce, heels down, ~0.24 s per dip, 4 dips 10.3–11.1 s + 2–3 before the cut (BOUNCE in story.js); caption was Inter 500 with an invisible stroke (-webkit-text-stroke + paint-order drew nothing) → Figtree 750, 75/90 px, 16-tap text-shadow outline, top 288 px, overlay-checked against the reel frame. Farm run 48334114651 OK; reel audio muxed locally; Orbi Films v13.
- 2026-12-09 · Truck film v6 (owner: match every hand/leg, use the reel audio, no voice): poses compared side-by-side with reel frames at 17 times. Fixes: rise was too early/upright → reel lunge keys (hips crouch, 1 rad forward lean, knees bent 1.6–1.9 s); stood up away from the door → UP moved toward it, walk ×1.4 so he reaches the knob at 2.5 s like the reel; seated pose → near leg stretched out; hands-to-face held to the cut. Farm run 48322519218 OK; reel audio muxed locally (not committed), −18.8 dB mean, −0.5 max; Orbi Films v12. Open risk: avatar is slimmer than the reel man.
- 2026-12-09 · Truck film v2 (owner: v1 'shittiest', wants the reel replicated shot-for-shot): rebuilt as one locked corner camera, reel room layout + body action timing (story.js; v1 kept as story_v1.js). Defects: door swung through the wall (hinge angle sign) and an exterior wall box blocked the doorway; first farm run lacked uncommitted Poly Haven assets (ceiling_fan, laminate) → committed, re-run 48300286100 OK, 16 s, −15 dB; Orbi Films v10. Reel audio not used (not fetchable; creator's audio = claims risk) — own sound; owner told Instagram 'Use audio' is the licensed way.
- 2026-12-09 · Truck POV skit (media/truck-film): owner's reel remade in 3D with own caption/staging/sound (reel audio not fetchable; never copied). Fixes: seated man had arms raised (FK arm angles wrong in Rocketbox body frame → hands placed on thighs by IK); S2 camera ended inside the house wall (offset 7.6 m past bz) and the open truck door hid the thief → shot from the passenger side with the cab dome light on; S5 over-shoulder lost the man (portrait FOV) → aim between head and truck; transom crossed his face in S7 → raised to 80 % height. Farm v1 QC: black rectangles flickered on ~6 frames of the firing shot only at full res (rs 1.4) — cab dome light sat inside the roof skin (1/d² → inf → NaN, smeared by the blur pass) + SketchUp zero normals → light moved below the roof, normals sanitized; reproduced at rs 1.4 before and clean after. Front-on S1 read as standing → 3/4 camera. Farm v2 (run 48280286949) clean, 18 s, -17 dB; on Orbi Films v9. Open risk: synthesized V8/starter not heard on real speakers by a human.
- 2026-12-09 · Slow-bullet short (media/bullet-film): opening follows owner's reference beats (ring pipe loop) in our own room/models/words; owner asked frame-by-frame — matched beats and shot order, not pixels/lines (copyright rule). Fixes during build: inside-pipe shot blown white (point light 1 cm from bore walls → intensity 0.004, bore skips studio env); macro bullet shots missed the bullet (portrait horizontal FOV ~19°, target offset too large → aim at the bullet). Farm run 48266533023 OK, 62.6 s, −13 dB. On Orbi Films v7. Open risk: graph '66' label crowds the curve top.
- 2026-12-08 Quake vs bullet train film built (`media/quake-train-film/`, 9:16, 98.8 s, 30 fps): own script (5-gram copy 0%), real Tōhoku DEM + Sentinel-2 map, GSI aerial photo plains, cabin/cup, rock P/S block, new mech.js (seismometer, substation with arc, bogie + L-guide + sparks, pantograph on the train roof, UV relay). Defects fixed: Object.assign on read-only mesh.position (page hung, no error), double gamma on map, panto shot floating on white (moved onto the train in the land set). Open risk: no licensed E5 model (§4 fallback: train only wide/side). RENDERED (farm run 48138157839, release render-quake-train-9x16; QC: 25-frame sheet clean, audio mean −13.0 dB / peak −0.4 dB); on Orbi Films page (CRF 22, 43 MB, 2 parts).
- 2026-12-09 Quake film v2 (owner feedback: low quality, no nose view, wrong nose, cartoon glow rings, real E5 colours, no polygon lines): train = owner-supplied CC BY model "Shinkansen e5 V.2.0" (source/models/e5.glb, train.js) repainted in real E5 livery via shader (green band painted over the model's dark window band; nose livery line sweeps down to the tip), owner then flagged glitchy/faceted edges: PN tessellation folds on the model's big triangles, Loop subdivision (three-subdivide) inflates its non-manifold mesh → final nose = analytic smooth loft (train.js noseGeo, windscreen on the canopy front), model body kept; green → blue-green #007A70 (owner); window panes kept dark (paint skips lum<0.1); clearcoat/env reflection lowered so the green reads. New shots: 320 km/h nose-tracking opener, low chase from the nose in l3, head-on approach in l6. Map: no epicentre flash, thin crisp P/S lines, crisp dot markers; rock ring glow off. Sound: train bed + pass-by added for new shots. Owner final call: "just use the model I sent, don't change it" → train.js RAW = true (model's own material/texture/normals/nose, only scaled + cars repeated). Rock: P front = thin crisp line, S tint softer (no glowing bullseye). Final: model green → turquoise-teal from the owner's photo (texture only). Farm run 48244199997 (request v6); QC 25-frame sheet clean, audio −13 dB; on Orbi Films (v6 page, CRF 22, 42.6 MB, 2 parts).
- 2026-12-08 USB tape / juice-jacking film RENDERED (farm run 48055379549, release render-usb-tape-9x16; QC: no black frames, audio −13.6 dB mean, contact sheet OK) (`media/usb-tape-film/`, 9:16, 78 s, Next queue #1): own script (0% copy), Chatterbox VO all lines WER 0 after retakes (l5 "chargers" heard as "charges" in all 3 takes — accepted). Sets: USB-A plug at USB 2.0 spec size (12×4.5 mm shell, 2.5 mm pitch, longer outer pins), Kapton tape + tweezers, airport gate at dusk + generic FREE CHARGING kiosk, x-ray chip, cutaway pins with power dots / data icons that bonk and pile up on the tape, slow-charge phone, $15 blocker vs 2¢ tape. Fixed in stills: overexposed insert, messy pin callout lines → 3D pin tags, shell spring tabs floating after the lid lifts, l5 camera inside the shelf, shop not fitting portrait, kiosk cable over the phone. Honest note in film: many phones charge slower without D+/D−. No FBI logo (text only).
- 2026-12-08 Engine Lab World RENDERED (farm run 48029264898, 36 shards, 55 fps, 1080x1920, 2:34): release render-engine-world-9x16. Owner changes before render: exactly 2 gear shifts then a long 3rd-gear pull (gear_plan uses gears[:3], last gear climbs at half rate); per-vehicle shift sounds (SHIFT dict: moto/lever/crash/bov/soft; paddle = existing DCT pop; none for the automatic tank and the B-36). QC: 24-frame sheet clean (darkest frames = designed crossfades, YAVG ≥ 28), audio −15.1 dB mean / 0 dB peak; sync check (bang times from sync θ vs audio envelope): idle offset 1–2 ms on all 10, full power ≤ 15 ms (< 1 frame).
- 2026-12-08 Engine Lab World lineup changed (owner): no South-Asian-market vehicles (tuk-tuk, Royal Enfield out) and no vehicle reused from earlier engine films (Supra, Huracán, Chiron were in Engine Lab → out). New: Vespa 2-stroke single, BMW R 1200 GS boxer twin, Skyline GT-R R34 (RB26), BMW M5 E60 V10, Cadillac V-16 (1930). Rules saved in CLAUDE.md + ENGINE_FILM_RULES.md. Sound (centroid / 40–200 / >2k): vespa 2493/21/44, bmw 1844/4/25, beetle 627/53/11, jeep 431/75/7, gtr 799/26/6, ferrari 3439/3/72, m5 1610/1.5/8, leopard 774/69/16, cadillac 1290/20/18, b36 1685/38/36. First pass: bmw 3120 Hz (bright source mic), m5 65% bass (M6 recording is all rumble → modelled), cadillac 2063 Hz → retuned. Open: M5 modelled; Cadillac uses a 1937 V-12 recording.
- 2026-12-08 Engine Lab World (`media/engine-world-film/`, 9:16, ~2:34): 10 vehicles 1→28 cyl (tuk-tuk, Royal Enfield, Beetle, Willys MB, Supra 2JZ, Ferrari 360, Huracán V10, Leopard 2 V12 diesel tank, Chiron W16, B-36 R-4360). New: slow crank from 0 rpm, real gear plan per vehicle (`gear_plan()` in pistonsound.py: per-gear climb ∝ ratio, rpm drop at each shift, DCT 0.14 s / manual 0.34 s / tank 0.55 s), GEAR n HUD from sync.json. Sound table at full power (centroid / 40–200 Hz / >2 kHz): tuktuk 2735/1.8%/54%, enfield 276/68%/4.3%, beetle 964/46%/18%, jeep 468/75%/7%, supra 1086/28%/21%, ferrari 3005/5%/58%, huracan 589/40%/6%, leopard 735/72%/13%, chiron 364/40%/3.5%, b36 1133/46%/25% (first pass tuk-tuk too thin, enfield/jeep/chiron too boomy → retuned twice). Fixed: HUD gear+rpm wrapped (label shortened, nowrap). Open: Chiron has no free recording (designed formants); B-36 uses a P-47 R-2800 recording.
- 2026-12-07 Ancient film v1 RENDERED (farm run 47906688421, 30 shards, 8:15, 1080p): release render-ancient-v1-16x9 / OrbiTransfer-before-jobs-existed-v1-1080p.mp4. QC: 25-frame sheet every 20 s clean, audio mean -16.3 dB / peak -1.0 dB. 10 thumbnails in media/ancient-film/thumbs (thumb-yt-*).
- 2026-12-07 Ancient-day 2D film `media/ancient-film/` (owner YouTube ref 49_Ph2q6uIM, 2D, 7-8 min, landscape): own script (92 lines, copy-checked <30% 5-gram vs `reference/transcript.txt`), new Canvas2D ink-on-paper engine (source/lib.js chars.js props.js story.js), synth score `ancient_score.py`. Fixed: missing `ink` imports (skeleton/gazelle crashed), people standing on the bed (new `lying()`), map streaks across date line (unwrap + skip Antarctica), e10 week bars, cave diary line made non-religious. Score.wav ~95 MB at this length → gitignored; farm now falls back to `score.m4a` (render-film.yml). Thumbs from `film_thumb.html` (window.NOTEXT).
- 2026-12-07 Nuke30 film PAUSED by owner ("don't do this video"). v3 work (Trump head graft, hook, rb-woman1) stays on branch claude/gifted-allen-ls36jq; no render. Don't resume unless the owner asks.
- 2026-12-07 Nuke30 hook cast (owner): onlooker in a headscarf (Rocketbox Female_Adult_06) replaced by a Western woman (Female_Adult_01, new `kit/models/rb-woman1`, MIT); rb-mother-f removed. Owner also stopped the v3 farm render: new story script (NYC hit, missile, President, fallout, after-30-min, moral) proposed and waiting for approval.
- 2026-12-07 Nuke30 v3 (owner: hook with crying people + blast wave, President like Trump, heavier/taller). New `media/kit/graft.js`: grafts a licensed bust (ModuForge 'Famous Figures: Donald Trump', CC BY-SA 4.0, `kit/models/trump-head`) onto a Rocketbox rig (weights copied from nearest head vertex; lip/mouth/cheek/eye bones dropped — they tore the mouth; own eyeballs on the head bone, fitted by IPD) + `shapeBody` belly/chest, scale 1.05. New `hook.js`: 6 s cold open, 5 crying onlookers (face rigs, sobs, tears), ray-marched mushroom + base-surge wall with debris, hard cut to black at 5.95 s, then the story. Bugs fixed: volume vanished at the ground (ground depthWrite off + analytic ground stop), purple band under the wall (shader terrain ≠ mesh terrain, unified formula), grainy cap (own cloud-box march), far-plane clip. Score: hook sfx + hard-cut gate (silence 5.95→story verified). Description: dramatization + altered-content note. Open: full-film QC after farm; thumbs: thumb-4 re-made with the new President, new thumb-0-blast.
- 2026-12-07 Nuke30 film ("The First 30 Minutes", media/nuke30-film, 16:9 long-form, 4:12). Defects found in my own still review and fixed: phone alert text overflowed the card (font now fitted by measureText); a camera move from phone to face passed through the arm (now a hard cut); phone PointLight blew out the hoodie (0.15 → 0.01); basement soil box overlapped the basement (z −11.3 → −13.7) and hid the shelves; mother's face over-lit by the basement bulb (moved to the ceiling, 2.2); Petrov (Soviet) wore US camo with a US flag and shared the aide's face (new `kit/models/rb-officer-olive`: soldier2 recoloured olive, flag + name tape painted out); chapter kickers read 'T+00:04' (looked like seconds → 'MINUTE 4'); stamps ran off the right edge; over-bright sun glint at dawn; film.html was truncated (no <body>, page never got ready). Voice re-paced from 3:25 to 4:12 by gaps only (script.json gaps updated to match). Furniture: Poly Haven CC0 (sofa_02, Television_01, tables, frames, shelves). Rendered (farm, 1 shard timed out on load → rerun-failed-jobs): master in release render-nuke30-16x9 (1.08 GB, 4:12, −16 dB mean); upload copy 313 MB + 720p preview sent. Open risk: no character dialogue (narration only).
- 2026-12-07 AI film ("How does AI think?", media/ai-film): owner said the explanation visuals were hard to understand and the finale reused the sand-chip film's sand. Fix: `guide.js` top HUD = 5-step pipeline (tokens → numbers → layers → attention → next word) + section chips (training / chip / phone / remember) + one plain headline and sub-line per voice line; phone and meaning-map shots reframed so nothing hides under it. Finale sand: owner rejected a glassy quartz version ("looks like glass, not sand") → now black volcanic basalt sand (pitted matte grains, a few olivine/quartz) at sunrise with one frosted quartz hero grain glowing cyan. Score: ai_score.py whoosh band was reversed (Wn error) → fixed; Whisper reads the mixed voice cleanly. Verified on stills (RS 0.5–0.6); farm render requested. Open: full-film QC after farm.
- 2026-12-07 Copyright audit of reference films (`media/kit/script_copy_check.py`, Whisper transcripts saved in each `reference/transcript.txt`). Word-for-word share of our script: gotthard 99%, chicken 88%, sand-chip 86%, jokeguns 85%, absurd 80%, f35 80%, blackout 76%, beachhole 66%, blood 60%, splinter 32%, stitches 31%; chocolate 0% (Hindi ref, translated), hamster/engine-lab refs have no speech. HIGH-risk films must get our own script + new voice before monetising. Open.
- 2026-12-07 Rule change (owner): reference films = same topic/facts/beats in OUR OWN words, own gags, no reference audio (copyright). REFERENCE_FILM_RULES.md, CLAUDE.md, VIDEO_PLAYBOOK.md updated. Older reference films were made under the old "same lines" rule (not checked one by one) — compare their scripts with the reference transcripts before monetising.
- 2026-12-07 Deltic v9 copyright: v6–v8 bangs were slices of the reference video's audio (Content ID / copyright risk). Fix: `own_bangs.py` builds our own bangs from fresh noise + new sine rings, using only coarse 1/3-octave loudness and ring pitch measured from the reference; reference slices deleted from the repo. Phone-band bangs -18.6 dB vs engine -17.7; onsets 5.101/8.422/19.481/24.997/27.0 s on picture. Not ear-checked by owner yet.
- 2026-12-07 Deltic v8 sound: owner couldn't hear the single bangs at 0:08/0:24. Cause: lone bangs ~10 dB under the engine and mostly a 62 Hz ring (silent on phone speakers). Fix: single bangs (<40 firings/s) use a phone-audible version (ring + its own harmonics + reference crack) at up to +10 dB. Measured 200–5k Hz band: bangs -17 dB = full engine level (was -20); onsets 5.103/8.424/24.998/26.998 s vs picture 5.10/8.42/25.00/27.00. Picture unchanged (v7 farm re-muxed).
- 2026-12-06 Deltic v7 (owner: HUD said 600 while captions said 1,500; slow-mo bang sounded late). Root cause of the late bang: the capped picture crank lost 4,505° during the new full-speed opening (≡186°), so after it the picture ran half a turn away from the sound — measured from sync.json (true − picture phase). Fix: picture_phase() is exact below a knee (0.5·cap) and rounds the angle lost in each fast stretch to whole turns → true − picture = 0.00° at the slow-mo bang, ≤0.04° everywhere from 5.1 s. HUD now shows 1,500 rpm / 450 bangs/s at the top (sound slowed ×2.5, labelled 'SOUND SLOWED · HEAR EVERY BANG'); temp label at TDC = 'BANG · IGNITION'.
- 2026-12-06 Deltic v6 sound (owner: our synthesized bang 'still shit' — use the reference video's single bang for everything). Owner's explicit instruction overrides the no-reuse rule for this film. 5 clean isolated bangs cut from the owner's reference (10.719, 16.457, 19.010, 19.238, 19.459 s; sharp hit + ~62 Hz ring, 0.2–0.4 s) → sounds/ref_bangs.wav; every firing plays one (cylinder j uses bang j mod 5) exactly on its firing angle; slow-mo bang = same bang + itself at half speed. Full power then 1/3-oct matched: centroid 308 Hz, 160–400 Hz 80 % (ref 301 Hz, 85 %). Sound check MP4 sent (sound-check/…-v2.mp4). Open risk: the bangs are sampled from a third-party video (owner-supplied) — fingerprint match unlikely (0.3 s grains re-sequenced) but not zero.
- 2026-12-06 Deltic v5 (owner: bangs louder + deeper; open on the whole engine at full speed like the reference, then the slow-mo piston; combined sound not Deltic-like; hold full power ~20 s longer). Measured: ref full power = 85 % of energy at 160–400 Hz, lines 150–280 Hz; ours was 400–1000 Hz (centroid 870). Fix: shorter pipes (f1 70–75 Hz, 3·f1 ≈ 215 Hz), higher pipe modes rolled off with firing rate, noise rush cut at speed, each cylinder repeats its own pulse at speed (tonal howl), then a 1/3-octave EQ matching the reference's tonal balance faded in with rpm (no reference audio used). Result: full power centroid 402 Hz, 200–800 Hz 68 %. Bangs: added a deep pitch-dropping body thump (74→44 Hz) ON each firing + louder crack; slow-mo boom 52 Hz. Film opens at 1,500 rpm (0–4.1 s), hold extended to ~22 s with an orbit. 84 s.
- 2026-12-06 Deltic v4 (owner: full speed looked SLOW; adds 4–18 felt instant; every added piston must bang on camera). Root cause, measured: the reference moves the crank ≈60°/frame with sharp frames (6-frame loop at 30 fps, frame-diff 9–15); ours at true 1,500 rpm/50 fps = 180°/frame + heavy blur → pistons flip between two poses and read slow. Adds 4–18 were 0.25–0.4 s apart. Fix: picture crank eases into a 60°/frame cap (tanh), short light blur, sound stays at true 1,500 rpm (HUD: 'SOUND AT TRUE SPEED'); adds scheduled from the clock so each new cylinder appears 0.45 s before ITS OWN firing (0.9–1.5 s apart, 1 turn/s), camera tracks each, a point light + gas flash on every bang, caption 'Cylinder n.' Verified: full-power frame-diff 13–14 (ref 9–15). Film 63.5 s.
- 2026-12-06 Deltic v3 (owner: show ONE slow piston, then add the 2nd, 3rd, 4th… with the camera moving to each new one; every bang synced and audible; speed up as sharp as possible; analyse the reference's audio, build the sound from each piston, not added exterior sounds). Root cause of v2 miss: sound was designed from assumptions, not measured; structure didn't follow the reference. Fix: measured the reference (bang = crack + damped ~63 Hz ring, 1/e ≈30 ms; bands per section); per-piston physics: knock at the firing angle, exhaust blow-down at +112° ringing that bank's pipe at its quarter-wave modes (c 550 m/s, L 2.0–2.2 m → 62–69 Hz …), a mode below the bank's pulse rate weighted 1/(1+(rb/f)²) so the drone moves to 200–800 Hz at speed, inlet breath at +132°, 45 Hz HPF (removed 73 % sub-40 Hz DC build-up). New timeline: 1 cylinder (3.6 s) → slow-mo (8–21.5) → cyl 2, 3 in end view → 15 more added one by one (camera tracks each, 32.4–40.5) → 1,500 rpm. Spectra ours vs ref (centroid / 40–200 / 200–800): one cyl 437/63/19 vs ref bangs 175–286/65–84/6–35; 1,500 rpm 869/2/62 vs ref 299/12/84. Open risk: our full-speed drone is brighter than the reference (more >800 Hz).
- 2026-12-06 Deltic v2 (owner: start too fast; each piston's bang must be heard — first one, then more as cylinders are added — then speeding up into the real train sound; full speed looked too low). Root cause: v1 slowed the PICTURE (×8–21) while the sound ran a separate real-time engine, so no bang matched a piston on screen and full power was shown at 1/8 speed. Fix: ONE clock — deltic_sound.py clock() drives both; the engine starts from rest, turns slowly (≈7 bangs/s, each with its own exhaust puff), and only VISIBLE cylinders bang (sync.json 'vis' = the same on-screen list story.js uses: 18 → 1 → 3 → 18 added one by one); the run-up goes to the Class 55's real 1,500 rpm (Wikipedia: D18-25 1,650 hp at 1,500 rpm) shown at TRUE speed with up to 12 motion-blur sub-frames; bangs fuse into the 450/s howl. HUD shows the true rpm and the heard bangs/s. Spectra (centroid / 40–200 / >2k): slow start 1110 Hz/28.5 %/9.1 %; slow-mo 1670/25.5/17.9; 18 added 1141/24.8/8.9; run-up 1186/19.0/9.5; 1,500 rpm 1420/5.5/12.3; two engines 1374/6.6/11.2. Open risk: a real Deltic can't fire at 10–50 rpm (demonstration speed, as in the reference); slow-bang bass share ~25–28 % (each bang's body).
- 2026-12-06 Deltic film v1 (owner reference: Napier Deltic explainer, single engine, slow-mo inlet/outlet + bang). Study in media/deltic-film/REFERENCE_STUDY.md. New model deltic.js: real proportions (bore 130 mm, stroke 184 mm/piston), fork+blade rods on shared crankpins, counterweighted webs, ported liners (exhaust angled / inlet tangential), injectors, manifolds, blower, phasing gear train with idler. Phasing SOLVED from the shared-pin geometry (firing every 20°, exhaust leads 20°) — the bottom crank must counter-rotate; the code throws if inconsistent. Checked on stills: end-view arrows match the cranks' real rotation. Own QC fixes: front gears hid the engine (camera moved to the blower end); cylinder shot cropped the cranks (pulled back); bang flash washed the frame (core/fill/bloom cut); temp readout used the compression formula at φ 0–2° (fixed); two camera blends flew through the engine (arc added); start smoke fogged the frame (smaller/darker). Sound (deltic_sound.py): no free Deltic recording exists → bang colour LPC-measured from CC0 two-stroke diesel (Freesound 433655), own Deltic VOICE row, bangs on real θ every 20° (18×rpm/60 = 450 Hz at 1,500 = the howl), blower blade-pass + slight gear mesh, starter + compression chuffs, misfiring catch, 2nd engine 1.2 % faster in the payoff (warble), slow-mo events placed from the picture's φ (exh open 12.96, inlet 13.96, ports shut 18.36, injection 21.09, BANG 22.48). METAL 0, no rattle. Spectra (centroid / 40–200 Hz / >2 kHz): idle 1310 Hz/10.7 %/10.8 %; 900 rpm 1374/6.1/11.6; slow-mo 2045/30.1/32.7; full power 1389/5.8/11.9; two engines 1361/6.3/12.5. −13 LUFS. Open risk: synthesized, not a recording; slow-mo bass share high (the designed boom).
- 2026-12-06 Deltic sound v2 (owner: sound is the most important — satisfying + synced; 50 fps; only 1080p): cranking chuffs now placed on the PICTURE's crank angle (cranking is the one real-speed part); slow-mo bass cut (boom 50 Hz, shorter; engine bed band-passed 110–900 Hz; 70 Hz HP on the design) and inlet hiss warmed (350–1600 Hz); a 0.3 s breath-in dip before the bang → +17 dB jump exactly at 22.48 s (= the flash frame, measured in score.wav). Spectra now: idle 1324 Hz/11.6 %/11.1 %; 900 rpm 1398/6.4/11.3; slow-mo 1669/24.6/18.3; full power 1416/4.8/13.2; two engines 1359/6.4/12.3. Audio re-muxed onto the farm video (timing unchanged).
- 2026-12-06 Joke-guns film v1 (owner reference "ranking the funniest joke guns", remade in our own courtyard): own still-sheet QC found and fixed: (1) every shot cropped by the white ranking band — root cause: the camera fov covered the full frame while the band hid the top 500 px; fixed with a view offset + per-frame fov remap so each shot's fov is the picture area; (2) silencer-landing dust whited out 3 shots — fewer, lower, fainter particles; (3) 16-trigger sweep: the left hand could not reach the front triggers (arm 0.53 m, row 0.58 m long ending 1 m ahead) so it froze and left frame — row packed ahead of the grip + reach-driven chest lean/turn, camera follows the finger; (4) juice-box POV showed only the wall (box 32° below a level look) — POV now pitches to the box; (5) face close-ups blocked by the gun receiver — cameras moved to the free side; (6) rank 1 never filled — added "Stop It!". Sound: jokeguns_sfx.py, all times from story.js (sfxt.json). Open risk: hands on the hoop/16-barrel are IK-solved, check close-ups in the farm MP4.
- 2026-12-06 Hamster v2f (owner: hamster legs don't run like a real hamster): root cause — each leg was a sine pendulum about the hip/shoulder (no planted stance, paws slid and swung symmetrically, one fixed half-bound pattern at every speed, the scan's forward-stretched front leg swung as a long stick). Rebuilt from rodent gait research (Bellardita & Kiehn 2015; Lemieux et al. 2016; wheel-running stride studies): per-paw STANCE (linear sweep at ground speed, leg extends so the paw stays planted) + fast eased SWING (paw lifts, lower leg folds back, reaches and unfolds); duty factor 0.6 → 0.4 with speed; footfall pattern blends trot (diagonal pairs) → half-bound (hinds together, fronts staggered) with wheel speed; spine arch only in the bound; body bob from the footfalls (2 dips/stride trot, 1 lift/stride bound); front leg re-aimed down and shortened; startle rear-up pose kept. Verified side close-ups (dash 9.0 s, wheel 12.0 s / 22.6 s) and the film shots. Footstep sfx unchanged (same gait phase).
- 2026-12-06 Hamster v2e (owner: phone hand still glitchy; open on the plugging guy's face): (1) phone hold re-solved — root cause: the fingertip estimate extended the MIDDLE segment, so curled fingers overshot the far edge and the phone read as floating; new `tipTrue` runs along the distal bone's own axis, solver re-run against the researched one-handed hold (thumb on the near edge, index/little behind, middle+ring wrapping the far edge, phone resting on the knuckles). Verified POV + 4 orbit views at 18.3 s and the raise at 17.0–18.1 s. (2) new 0.85 s face shot first (medium close-up on his face at the socket, slow push), then the side plug shot. Charger grip untouched (still uses the old tip, baked GRIP).
- 2026-12-05 Hamster v2d (own QC of the v2c farm render): (1) BLACK frames 2.7–3.6 s — root cause: the fly-in set `renderer.clippingPlanes` globally once the camera was inside, which also clipped the post-processing full-screen quads; now the clip plane is used only for the portal render-target pass (verified frames 125–190 at 50 fps, none dark). (2) the asleep cowboy read as STANDING — root cause: armchair scaled 1.25 put the seat at 0.62 m, his shins could not reach the floor bent; chair 1.05 (seat 0.52 m) → he sits. Whip re-simulated: cracks 6.456 s @172 m/s, 21.520 s @186 m/s (on target); sfx/score regenerated from the new cue sheet. Lesson repeated: never sed a `//` comment into the middle of a line.
- 2026-12-05 Hamster v2c (owner: hand on the charger still wrong — research real grasps): researched grasp taxonomies (Cutkosky/Feix) and hand-object datasets (GRAB, DexYCB, ContactPose = non-commercial licences, unusable for a marketing film; no free CC0 hand-holding model). Root cause = one curl value for all fingers can't make a pinch. Now a PALMAR PINCH as the reference: every finger joint posed separately (MCP/PIP/DIP, thumb CMC opposition) and solved (`optimiseGrip`, DBG=opt) against the charger's faces from measured bones: thumb pad flat on the top, index pad under, middle/ring/little tucked, no joint inside the body; verified from 4 angles (DBG=cu,<azimuth>). Side-by-side with the reference: media/hamster-film/preview/v2c-grip.jpg.
- 2026-12-05 Hamster v2b (owner: opening must match the reference — hand plugs in left→right, the wall cut open with the sleeping room on the right, then the camera goes in; find a proper hand-grab so the hand does not glitch with the charger): root cause = v2 opened on a front close-up and dived into the socket (black cut), and the grip was set from guessed hand axes. Now: `set.js` CUT = a wall section (plaster skin, timber beam, rubble stone, brick) cut 69 mm right of the socket, with a window into the room at 1:40; story.js renders the full-size room through it (portal: same view mapped by k, clip plane at the open front) and, once the window fills the frame, the camera becomes the room camera and flies straight to the cowboy (one continuous shot, no cut). Plug, pipe and blades moved to the room's LEFT wall (behind the socket); blades + debris enter on the click (K.plug), the bell clock still wakes him at T.punch. Grip: no free grab-hand model without Sketchfab, so the rig hand is solved instead — `optimiseGrip` (DBG=opt) searches finger line / palm normal / curls against the charger's faces from measured bone positions (index+middle on top, thumb under, no joint inside the body); result baked in GRIP. Man moved to the camera side (off frame, only his arm enters, as the reference); outside room closed (walls at x 2.2, z 4.5) and the wall is whole again after the opening; S13 reframed from in front of him. Sfx: punch crunch/debris at the plug (smaller, through the wall). Tested: RS 0.3 stills 0–3.8 s, full-film sheet, S13; still no voice. Open: seated-asleep cowboy reads a little upright from the front.
- 2026-12-05 Hamster v2 (owner: camera angles + subject distance must match the reference; hand-on-charger looked wrong; no voice): cameras rebuilt shot-by-shot to the reference framing (plug close-up from the side, dollhouse reveal through the cut wall, full-body cowboy at ~3.3 m, wide whip shot past the hamster, low behind-side dash to the wheel, wheel medium/side, belt → dynamo, phone in hand); no face/hamster macro close-ups. Hand: man rig curls fingers on local Y (Z fanned them) → `P.gripAxis`; charger rides in the hand from frame 1, stays in the socket after the click (it used to follow the releasing hand). No voice: `window.NOSUB`, `NO_VO=1` synth, cowboy yell without lip-sync; Whisper on score = no words. Physics: procedural whip throw (back-swing → drive → hard stop, wrist snap) cracks on cue 6.469 / 21.518 s, ceiling-safe; stand-up pose snap that whip-lashed at 4.0 s fixed; sleeping legs no longer through the cushion (slid forward + foot IK). Request `media/render-requests/hamster-v2-9x16.json`. Open: phone grip fingers mostly hidden behind the phone.
- 2026-12-05 Hamster-in-the-wall film v1 (owner uploaded a 24 s reference, "make this, much better"): source `media/hamster-film/source`, request `media/render-requests/hamster-9x16.json` (50 fps, 29.3 s). Same line/order/gags; outlet + charger to NEMA/USB-C dims, Rocketbox man plugs in (IK hand on the charger), dive through the socket into a room: Rocketbox cowboy (facial rig, CMU stand-up + whip-cast mocap) asleep → blades punch through → alarm clock → stands → simulated whip (46-link mass-spring, cracks = tip speed peaks) with a 0.28× slow-mo crack → lip-synced shout; fur-shell hamster (Objaverse CC BY scan + tessellation, shells, whiskers, glossy eyes, procedural gait/startle/leap) runs the wheel → belt → dynamo x-ray → copper pipe → blades → cable glow → phone 25 % → "Faster!" crack 2 → 26 %. Sound = hamster_sfx.py, every cue from sfxt.json logged by story.js. Defects found + fixed: (1) this Rocketbox facial rig opens the jaw on +Z (face.js now takes P.jawSign/P.lipGain; other films unchanged) — mouth stayed shut on the shout; (2) the crouch mocap keeps standing pelvis height → man floated 0.44 m (now grounded by the lowest foot); (3) IK missed the charger by 10 cm (shoulder out of reach → spine lean while plugging, then straightens; charger rides in the hand while travelling); (4) phone ended inside the wall after the man moved (settle back 0.3 m); (5) S10/S11 cameras sat inside the wheel's rungs (now under the rim / from the room); (6) S7b/S8 framed the hamster's back/rump (camera from its nose before the turn, side-tracking dash); (7) a dark ear-base texture patch was classed as 'eye' (glossy grey block, no fur) — eye mask now only at the real eyes (x≈0.52). Tested: preview sheets of every shot, full-res stills, face lip-sync stills, audio levels per second, npm run check. Delivered: OrbiTransfer-hamster-in-the-wall-9x16.mp4 (42 MB, 50 fps) + 720p (10 MB); master in release render-hamster-9x16; Whisper on the final mix reads all 4 lines. Open risks: hand/charger fingers intersect slightly at 1.6 s; whip also cracks once at 4.0 s (wake-up jerk) — heard as a soft snap; cowboy right leg sinks into the chair seat while asleep (v2).
- 2026-12-05 Blackout-bomb v2c (owner: after the thread lands, every main object must be fully visible): root cause = yard cameras were close-ups cutting the portal/tower at the frame edge, the station shot cropped the plant at the left edge, the 'empty bomblets' camera aimed 13° beside the cans (they were out of frame), and the arc point light (2.2e4) + flash washed the frame white. Now: drift/short = down the main bus from the west end (every portal whole), off = high wide (whole station, both stacks, yard below), used = along the line of cans (all whole, matte silver), arc light ×0.05 and flash 0.035. Tested: preview stills of every yard shot.
- 2026-12-05 Blackout-bomb v2b (owner screenshot at 0:27: no pop animation, wants to SEE the inside popping out): root cause = the chute was already open when the shot began, and at the pop the spools left at 6–14 m/s relative, so they were gone in 1–2 frames at 0.95 m — nothing readable. Now: the top cap flicks off and the packed canopy streams out of the can and blooms (scale about the line attach point); a cutaway plane slices the camera-facing half of the can 1 s before the pop (open-bottom shell + liner) showing 147 flanged bobbins packed 19 a layer × 8; the end cap blows off and the stack slides out layer by layer; hero spools leave at 22 % speed and catch up with their old paths by 1.3 s (later shots unchanged). Canopy rebuilt: gores billow between the lines, apex vent. Spools matte (glossy ones bloomed). SFX: cap tick + canopy whoosh + snap. Tested: preview stills 26.5–41 s, npm run check.
- 2026-12-05 Blackout-bomb v2 (owner: night too dark — plant, bombs, jets go black; want only slightly dark night and the hardware visible in neutral daylight colours): root cause = cold moonlight key 2.4 from above/behind + dark navy hemi + low env on dark materials. Now airLight = white key over the camera's shoulder (follows the camera, front-lights every object) 3.2, neutral hemi 1.1, env 1.0, white rims; air sky/land/clouds lifted to blue hour; yard night sky ×2.5, neutral key from the camera side, lighter fog; bomblet aluminium less mirror-like (was reading black). Tested: preview stills of every night shot (bomb olive, F-117 grey, chutes white, cans silver, plant readable).
- 2026-12-05 Blackout-bomb film v1 (owner uploaded the DetailFuse CBU-94 reference = "make this"): source `media/blackout-film/source`, request `media/render-requests/blackout-9x16.json`. Same 17 lines/order as the reference (VO Chatterbox, Whisper WER 0 on every line), 78 s. Built: SUU-66/B to real dims (stencils, folding canted fins, 3 skin panels), F-117A (Printables 90000, Jamie Claye, CC BY — credit file in kit/models/f117), NASA Black Marble Serbia + procedural street lamps, 5 switchyard pins + 70 % blackout waves, 202 bomblets spilling then chutes, BLU-114/B with cap pop and 147 spools whose threads are their own flight paths, a 400 kV yard (portals, disc strings, twin bundles, breakers/CT/arresters on porcelain), verlet thread sim (420 strands) colliding with every conductor → arc events drive arcs + sound (sfxt.json), trip + failed reclose, morning cobweb, 12 Rocketbox workers sweeping with Poly Haven brooms (IK hands), breeze sim lifting swept thread onto the jumpers → zap. Defects found+fixed in preview: stale camera far plane at shard start blacked the jet shot (projection now updated after every shot); HUD numbers broken by nested quotes; city grid aliasing (AA streets, lamp dots, blurred map); portrait FOV too narrow for the formation (camera along the echelon line). Open risks: power station still simple boxes; arc frames bloom hard in daylight.
- 2026-12-05 Nuclear-neighbor v4 (owner: the fence between the neighbour and the towers made them look like not HIS plant; move them a bit right/behind him): neighbour's back fence removed (only our fence along x = 7 stays), towers moved to (29,-82)/(47,-93) so they rise straight behind him. Tested: preview of S1a build + S10a.
- 2026-12-05 Nuclear-neighbor v3 (owner notes on v2): (1) opening = wide shot like the reference, towers moved far back (24,-84)/(46,-100) so both stand whole in frame, built as a time-lapse (world.js BUILD discard height in 1.7 m lifts, wet-concrete edge, slip-form scaffold ring, weathering after) + site sfx; S1a now 0–3.15 s; (2) steam was faceted hard blobs → icosa detail 5 + feathered alpha (normal.z), smaller, fainter; (3) shaved head kept the modelled hair VOLUME (looked like a skin-coloured haircut) → cast.js head vertex shader pulls shaved hair vertices onto a skull ellipsoid (normals too), softer colour edge; scalp glint sprite + bell removed; (4) mailbox: left-arm IK pole pointed up (elbow flew up = the hand glitch) → pole down/out; trout held up at chest, real trout colours (olive back, pink band, black spots), camera moved to the side so face + fish read; (5) owner's 'long faah' sting (sfx/faah.wav) when the horse stares, end card moved +1.6 s (lines.json end 32.42, duration 37.59), MUSIC_OFF 27.42:32.42. Tested: preview sheets of every changed shot, score levels.
- 2026-12-05 Nuclear-neighbor v2 (owner: faces look too serious, give everyone a funny facial structure): face.js caricature() — bone scales on the real skinned faces per person (P.cari: head, eye+lids, nose, jaw, cheeks, brows) + expression gain k (mouth/brows ×1.6–1.7, lids ×1). Hero big head + wide eyes, neighbour big nose + lantern chin + bushy brows, dentist big nose. Found: eye scale >1.3 dragged the lids into dark smeared sockets (dentist) → eyes ≤1.2; close-ups too tight with bigger heads → whisper/back/shock/S1b cameras pulled back; clipper path + onHead props scale their offsets with the head. Tested: preview sheets of every close-up.
- 2026-12-05 Nuclear-neighbor absurd film (owner: remake the reference funnier, real people, faces, funny sfx): source `media/absurd-film/source`, farm request `media/render-requests/nuclear-neighbor-9x16.json`. Cast = Rocketbox Male_Adult_16 / Male_Adult_12 / Medical_Male_01 with facial rigs (face.js: jaw, smile, brows, lids, pucker, sneer presets); horse Printables 18933 (Tycho, CC BY), trout Printables 272409 (DragonArtist15, CC BY-SA), Poly Haven CC0 props/textures. Defects found + fixed: (1) kit/humans.js opacity material had no alphaTest → hair cards rendered as opaque sheets (alphaTest 0.45, root cause for every Rocketbox avatar with an _opacity map); (2) `P.ik(..., pole)` takes a DIRECTION, not a world point — poles passed as points threw elbows/knees wild → `dir()` helper in cast.js; (3) clinic/studio floors z-fought the lawn → floors at 0.006 + lawn hidden indoors; (4) shave mask mis-centred → JS clipper path and shader share one head ellipsoid; (5) final horse turned away from camera (turn sign) → fixed. kit/synth.py: new MUSIC_OFF="a:b" gates music for silent gags. kit/rocketbox.js: `file`/`opacity` options (default unchanged for blood film). Checks: all VO lines pass Whisper, preview sheets of every shot, 5 fps motion check, npm run check. Open risk: final horse shot shares the frame with the end card.
- 2026-12-05 Engine film v10 audio (owner: the metal vibration ruined both parts; every engine sounds the same — each needs its own pitch, bass, wind, tuning; we supervise the sound from now on): root cause = METAL ring + bulk() sheet-metal rattle on every bang, and one shared tone stage (same +3 dB top shelf, same bass shelf 220 Hz, same crack, same noise) for all 17 engines, so only the LPC colour differed. Fix: METAL = 0 and no rattle (permanent); new VOICE table in pistonsound.py (pitch, crack, air, pipe resonance, bass shelf, treble, own wind band breathing with the bangs) set per real engine; rotary/Duke designed formants raised (old 105–130 Hz peaks = dull boom). Measured at full power (centroid Hz / 40–200 Hz % / >2 kHz %): single 564/61/10, vtwin 293/90/4, rotary 385/43/1, i6d 1280/46/25, vette 188/73/1, v12 841/57/14, deltic 704/52/14, radial36 1147/50/25, jawa 2511/26/43, flat4 690/56/11, rotax 687/60/11, duke 179/74/0, radial7 806/30/10, gt500 287/69/3, radial9 334/48/2, v16 715/64/12, radial18 1186/51/25. sync.json byte-identical → all 6 part MP4s remuxed (no re-render). Rules saved: media/ENGINE_FILM_RULES.md + CLAUDE.md. Open risk: flat4 and rotax still measure close (both flat-4s; different wind/pipe though).
- 2026-12-05 F-35 helmet film v3d (owner marked the ghost/IR shots: must be fully visible, clearer see-through): root cause = the ghost used a broad fresnel term (large curved parts became milky sheets) and the IR view had a heavy oval vignette that blacked out the frame edges. Now ghost = thin silhouette rim (pow 9) + hard-edge lines from fwidth(normal) (wireframe-like, like the reference); IR vignette almost off (0.3→0.42 max); IR terrain contrast curve (smoothstep) so ridges/rocks read; pilot thermal glow lowered (no flat blob). Tested: preview sheets hook/tail/down/desert/loop.
- 2026-12-05 F-35 helmet film v3c (owner: add the glass covering the whole cabin + more detail everywhere): root cause = the canopy glass was single-sided (invisible from inside) and hidden in 6 shots. Now DoubleSide with view-dependent alpha (fresnel: clear face-on, mirror at grazing; inside = light gold tint), micro-scratches/dust on its roughness, visible in every cockpit shot (only the holo + projector studio shots drop it). Skin: procedural panel seams, fastener rows along every seam, RAM panels with slightly mismatched tones + rougher seams (jet-local, `panels` hook option). Tested: preview sheets hook/tail/nohud/helmet/jet/das/seat/symb/why/lag + close-ups.
- 2026-12-05 F-35 helmet film v3b (owner, with reference frames: show the helmet view the way the reference does — full screen, the jet see-through, not a small window): root cause = our POV shots cut a screen-space rectangle out of the jet ("visor window"), so the IR view was a small box. Now: (1) a world-space DISSOLVE in the jet/cockpit shaders (`WIN.dis/disC`, ring grows from the pilot with a green burning edge; `dissolvable()` adds it to every non-hooked cockpit material); (2) a GHOST twin of every jet/cockpit mesh (additive fresnel edges) stays when the metal burns away, like the reference's x-ray airframe; (3) POV shots (tail, look down, loop) = full-frame DAS infrared (terrain + sky IR, visor corner brackets, thermal-glowing pilot body); hook = camera behind/above him, the whole jet dissolves and he sits in the open over the desert. sfx whooshes moved to the dissolve starts. Tested: preview sheets of hook/tail/down/desert/loop + every other line. Open risk: none known.
- 2026-12-05 F-35 helmet film v3 (owner: IR view not showing the real background, no outside reflections, cabin still hollow, helmet/camera look polygonal, more detail everywhere): (1) IR panels now show a live render from the pilot's eye (IRCAM → 640×480 target, IR shader on) instead of a stock picture; (2) env map = CubeCamera capture of the real desert/sky → visor, canopy, metals reflect the outside; studio helmet keeps studio env; (3) cockpit rebuilt solid: closed tub + bulkheads, frames/stringers/rivets/cables on the walls, solid side consoles with 6 panels each (dzus, knobs, guarded toggles, lit legends), panoramic display in a keyed bezel with glass, ISFD, gear handle, leather glare shield, lathe side-stick/throttle, ridged pedals, US16E-style seat (quilted cushions, headbox, drogue gun, decals, striped handle) + harness straps rebuilt per pose from pilot bones; hull/lining back faces closed; (4) helmet re-decimated at 0.4 with smooth normals (CREASE=60) + smooth lathe camera/projector pods/sensor dome. Bugs found + fixed: display plane sat 1.5 mm behind its bezel (black screen) → parented to the bezel group; lag-shot camera sat inside the new headbox → moved over the right shoulder. Tested: preview sheets of every line (no console errors), npm run check. Open risk: forward nose is visible from the eye through the windscreen (true to the jet, but dominant in nohud).
- 2026-12-05 F-35 helmet film v2 (owner: cabin looks hollow from inside — land visible through broken parts): root cause = the jet skin was single-sided, so from inside the hull did not exist and every gap in the cockpit tub (under the panel, beside the consoles, above the walls) showed the desert. Fix (jet.js hook/skinMat): skin DoubleSide, inside faces drawn as a dark lining; inside faces above the jet centreline ahead of the canopy rear are discarded (= windscreen/canopy, so the forward view is the real nose top, not the hull interior); tub closed with a footwell bulkhead, sloped kick panel and panel cheeks. Checked on 18 interior + exterior stills (hook, tail, nohud, helmet, seat, sensors, down, desert, symb, keep, lag, predict, loop, das, why): no see-through gaps, exteriors unchanged.
- 2026-12-04 F-35 helmet film (owner: remake the reference 10× better): `media/f35-helmet-film/OrbiTransfer-f35-helmet-9x16.mp4` (43 MB, 104 s) + 720p copy. Real models: F-35A Printables 1351212 (PD, `media/f35-model/USE_THIS_MODEL.md`), HGU-55/P shell Printables 475861 (CC BY-SA, `media/hgu55-model/`), Rocketbox pilot (MIT). Defects found in stills and fixed: cockpit tub walls poked through the nose skin (shortened to z −3.15…−0.85); pilot vanished in the projector shot (he is a child of the hidden cockpit → re-parented to the scene); helmet symbology invisible from outside (inner visor BackSide → DoubleSide); black slab in POV shots (pilot's own head mesh → head material hidden in POV); camo patrol cap showing under the helmet (head texture recoloured to a dark liner); terrain contour banding (cliff/strata only on steep slopes, lower contrast); over-bright DAS cones; DAS flyby cropped. vo.py: whisper '$400,000' now normalised; SEED env for re-takes. Checks: every VO take wer 0 (sensors re-take SEED=3), Whisper on the final MP4 = all 27 lines in order; 36-frame contact sheet QC. Sound `f35_sfx.py` timed from story.js formulas (flyby Doppler from the camera path, head-angle ticks per 2°, scan buzz follows the ring height). Open risk: wireframe head-scan still shows the cap shape (part of the head mesh).
- 2026-12-04 Engine film v9k (owner: metal ring not in sync with each piston on the part-1 train): METAL was resonators excited by the overall envelope → on the Deltic (hundreds of bangs/s) it smeared into a steady hum. Now one damped 5-mode 'ting' per firing event, placed at the event sample (bang peaks ≤ 1.4 ms after it), decay = half the bang interval so each dies before the next. All engines. Audio only, remuxed.
- 2026-12-04 Engine film v9i (owner: train sound effect + slight wind on both trains): pistonsound.py TRAINFX (loco kind = deltic, v16): rail-joint clack-clack (bogie axle pair, rate ∝ speed, from 35 % red) + slight gusting wind (180–1600 Hz, rises with speed). Defaults now = the approved mix (BOOST 2, METAL 0.9, TRAINFX 1). v9j (owner: effects must sync with the pistons): each clack is placed ON a firing event (rate ∝ speed, 2nd axle = first bang ≥ 0.1 s later); wind gets a 30 % puff on every bang; bass shelf + metal are driven by the bangs already. Audio only (sync.json identical) → remuxed, no re-render.
- 2026-12-04 Engine film v9h (owner: bass-boosted bangs, same pitch, slight metal vibration; trains even more): pistonsound.py BOOST (low shelf <220 Hz, linear + light saturation) and METAL (5 inharmonic resonators 347–3170 Hz excited by each bang), loco ×1.8/×2. Approved take = BOOST=3 METAL=1.8, then owner: no metal, slight bass → then metal back at 50 % → FINAL = BOOST=2 METAL=0.9. Only the audio changed (sync.json byte-identical), so the delivered MP4s were remuxed with the new score (-ss 2.4), no re-render. Note: the env defaults are 0 — run with BOOST=2 METAL=0.9 to reproduce.
- 2026-12-04 Engine film v9g (owner: 2–3 s of nothing at the start → viewers skip): delivered copies trimmed 2.4 s at the head (ffmpeg -ss 2.4, re-encoded, 0.15 s audio fade-in): starter cranks at 0.7 s, first bang 1.8 s. Same trim for part 2. Source still has the 2.6 s title pre-roll (pistonsound.py `pre`, story.js INTRO) — cut it there for any new film.
- 2026-12-04 Engine film v9f (owner: engines too small, big empty gaps on every side): solo camera moved in (story.js Z = 0.75 → engines ~33 % bigger; long engines i6d/vette/v12/gt500/v16/deltic Z = 0.87 so they stay inside the frame). Checked on ~40 stills across both parts (no side cuts). Finale unchanged.
- 2026-12-04 Engine film v9e (owner: use the same background music as the posted Engine Lab video): pistonsound.py music() is now the engine-lab-film track (engine_sfx.py music(): 128 BPM A minor, drums/saw bass/arp/pad + riser into each pull, quieter under the title), ducked 60 % at each pull, ≈ −16 dB RMS under the engines.
- 2026-12-04 Engine film v9d (owner: huge vehicles — slightly higher pitch + a 'dom' boom): BIG engines' PITCH +3–4 % (i6d, radial7/9/18/36, v12, v16, deltic); new dom(): a dropping 78→46 Hz sine + low thump once per engine cycle, louder under load, scaled by BIG. Measured: the sound changes by −8 dB on deltic/radial36 and −10 to −13 dB on v12/i6d; small engines unchanged. DOMK env = 0 turns it off for A/B. Owner judging by ear.
- 2026-12-04 Engine film v9c (owner: some engines 'break' at full acceleration, - . - . -): the car rev-limiter cut ignition 38 % of every 0.11 s for 1.5 s. Now held flat out at 97 % red with a slight wobble, no cuts. Checked: no dips in the 20 ms loudness at >60 % red on any of the 17 engines (only the single's own bang gaps, ~35–60 Hz). Re-rendered both parts.
- 2026-12-04 Engine film v9b (owner: engine wanders round the turntable instead of turning in place): holder was centred on the bounding box, not the pistons. Builders now expose `userData.pivot()` (piston mid-stroke points; rotary = rotor centres; axial = block centre); story.js centres on their mean and scales by the farthest corner from it. Verified on stills with a centre line (single, V-twin, Cummins, Deltic, Radial 36). Sound preview .m4a showed 0:00 in the owner's player → also sent as .mp3 and .mp4.
- 2026-12-04 Engine film v9 = TWO films (owner: 8 s per engine too short; pitch too low/compact; big engines should sound bigger; planes/trains rev up then hold a steady note; bring back the slight music). part1 (8: single, vtwin, rotary, i6d, vette, v12, deltic, radial36, 2:12) + part2 (9: jawa, flat4, rotax, duke, radial7, gt500, radial9, v16, radial18, 2:27), 15 s per engine. pistonsound.py: OUT=../partN + part.json; PITCH (timbre ×1.06–1.16 via resample, firing rate unchanged), +3 dB shelf >1.8 kHz, bulk() for BIG engines (saturated body <140 Hz + short metal hall + bang-following rattle), STEADY kinds (plane/loco/heli) spool up 4.6→7.8 s then hold 97 % red, slight original music bed (pad/bass/kick, ducked on every pull, ≈ −16 dB). story.js: part.json order + 'PART n' header, slow orbit + push-in, finale camera fits N. Deltic framing fixed after stills. Not done: listening test by ear (no speakers here) — owner to judge pitch/bulk.
- 2026-12-04 Engine film v8 (owner: vehicle photos (owner-supplied) on the Rotax, Duke, Deltic, XR-7755 cards, but keep the ENGINE names as the card titles): photos swapped, names Rotax 912 / Duke axial engine / Napier Deltic / Lycoming XR-7755, label "FOUND IN", credit "Photo supplied by the owner". Per-card `label` support kept in story.js (unused). Checked on stills.
- 2026-12-04 Engine film v7 (owner: add the audience requests even if not American: Jawa 250, Rotax, Napier Deltic, Duke): 17 engines, ~2:30 (8.1 s per engine, compressed start→rev→stop). New builders: opposed-piston Deltic (3 cranks in a point-down triangle, 18 liners, 36 pistons, `linerMid`, no heads) and `buildAxial` (Duke: 5 cylinders round the shaft, rotating block, fixed tilted reciprocator + fixed plug). Jawa = 2-stroke single with a kick start (no pushrods on 2-strokes now); Rotax = geared prop (2.43:1, `propRatio`). Header "ENGINE LAB WORLD", intro no longer says "American". Tones: real Jawa 250 (YleArkisto CC BY), Katana DV20/Rotax 912 (CC0); Deltic tone from a 2-stroke diesel and Duke modelled (both said on screen). Duke card = still of our model (no free photo; labelled). Verified: stills of every new engine + finale grid of 17, no page errors. Open: farm render v7.
- 2026-12-04 Engine film v7b (owner: "spark looks cartoonish — just a slight flash, barely visible, the flash hides the piston"): star sprite → a tiny soft glint (R·0.9, 45 %), combustion flash 4× → faint (≈ 28 %), burn glow 0.5 → 0.3; same in rotary + axial builders. Verified on stills.
- 2026-12-04 Engine Lab USA v6 (owner: add the audience's requests from the comments, keep ~2:30, drop a plane and the heavy
  machine, keep the train). Added: Wankel ROTARY (Mazda RX-7; most-liked request; real epitrochoid housing + rotor = inner
  envelope computed in engines.js; no free RX-7 recording → its sound is modelled only, said on screen), FLAT 4 (Robinson R22,
  requested; tone from an R44 recording; rotor 'whop' added), RADIAL 36 helix (Lycoming XR-7755, requested; no recording exists
  → P-47 tone, said on screen). Removed: B-25 (radial14), Sherman tank. 13 engines × 10.8 s → 2:32. Sparks now only on the
  firing frame (at high rpm the 0.3 afterglow lit every plug at once). Not added: Jawa 250, Rotax, Napier Deltic, Duke (not American).
- 2026-12-04 Engine Lab USA v5 (owner: "I don't see the spark plug flash"). Root cause: the combustion flash was a sphere INSIDE the
  chamber, hidden by the head. Fix: a blue-white spark star on every plug (drawn on top, depthTest off), lit on the frame the
  cylinder fires = the frame its bang is heard; diesels (Cummins, EMD) have no plugs, so no spark (true to life).
- 2026-12-04 Engine Lab USA v4 (owner: "the mower is not a vehicle", "sharpen each piston", "louder"). Engine 1 is now a Buell
  Blast (Harley-built 492 cc single); tone measured from a single-cylinder dirt-bike recording (kyles, CC0). Bangs 30 % shorter
  with a 1.2 kHz attack crack so each piston stands apart. Mix driven to -13 LUFS by a soft-clip limiter (was -18.3).
- 2026-12-04 Engine Lab USA v3 (owner: "sound moves left to right", "start every engine from stopped, crank slowly, sound must
  follow the pistons"). Root cause: v2 played real fly-by / take-off recordings (Doppler + level sweep = the vehicle passing by)
  and their speed was not under our control. Fix: pistonsound.py — one scripted run per engine (stopped → starter → catch →
  idle → blip → rev → limiter → lift-off pops → key off → stop) gives θ(t); every piston's bang is placed where θ passes its
  firing angle; bang colour = LPC envelope of the real recording; output MONO. story.js reads the same θ(t). On-screen claims
  changed from "REAL RECORDINGS" to "EVERY FLASH = THE BANG YOU HEAR". Open: tone is modelled, not a recording.
- 2026-12-04 Engine Lab USA v2 (owner: "synthesized sound is wrong, use each vehicle's real sound; sync every fire beat").
  Lineup is now 12 engines with REAL Freesound recordings of that vehicle (1 → 18 cyl; no free recordings exist for the old
  B-36/XR-7755/Cat 797/Viper etc., so those were dropped). realsound.py finds every combustion bang (YIN period in a per-engine
  rpm range + DP beat placement); story.js pins the crank angle to each bang, so cylinder k flashes on the frame its bang is
  heard. Defects hit: octave errors in rpm (P-51 read 1333, Harley 4486) → per-section rpm priors, envelope tracking for slow
  engines, Harley tracked per cycle. Exhaust flames first rendered as flat orange discs → soft shader flame; aircraft flames
  pointed into the engine (invisible) → blown out sideways. End card covered the finale (old lines.json "end" at 147.2) →
  realsound.py now writes end = finale end. Pops ("ta-ta-ta") are real backfire recordings (Chevy 350 / biplane), not each
  exact vehicle (mower: its own). Open: sync is exact only where bangs are < ~55/s (frame rate); above that rpm still follows.
- 2026-12-04 Engine Lab USA (media/engine-usa-film): long engine names ("RADIAL 18 · TWIN ROW") wrapped to 2 lines and pushed
  the spec/line text into the RPM bar → title is now one line, font auto-fit to length (all titles checked in stills). Finale
  6×3 grid was cropped in 9:16 → 3×6 grid. Wikimedia API returns 429 to the sandbox IP: query slowly and honour Retry-After
  (never retry in a tight loop). First Shelby GT350 photo pick was a 1965 car (cross-plane 289) → replaced with a 2016
  (flat-plane 5.2) photo. Sounds are synthesized from each engine's real firing order/intervals/rpm (no free recordings exist
  for most of these vehicles). Open: no real-recording check of the sound.
- 2026-12-04 Render farm: shards rendered all frames, then failed with exit 100 at `apt-get install ffmpeg` (Ubuntu mirror
  flake; 1 shard on 12-03, 2 on 12-04). Root cause: a single unretried apt install in the encode step (render-film.yml render +
  join, render-pc.yml join). Fix: skip if ffmpeg exists, retry apt 3x, else static ffmpeg from npm (ffmpeg-static@5.2.0).
  Workaround used: rerun-failed-jobs. Sand-chip film re-timed to 2:30 (vo_retime.py from vo/raw; tempo 1.49, c4/d2/i2 gentler;
  d2 must not be trimmed or Whisper hears "AND guide"); actE alu + actF library offsets now scale with shot length.
- 2026-12-03 Sand-chip film ("How does sand think?", media/sand-chip-film/source): acts A–K + end card built, voice 49 lines
  (sped 1.1x, originals in vo/raw), soundtrack sand_score.py → score.wav (D-minor cinematic bed following the acts, risers +
  impacts on reveals, SFX timed from the act formulas: litho flash per field, relays on c3–c5, clock ticks from actH clock()
  that blur into a 3 GHz whine and slow back to 1/s, voice ducking, one hall reverb). −14 LUFS, no gaps < −40 dB, no clipping.
  Defects fixed: instanced emissive used USE_INSTANCING_COLOR (vertex-only define → everything glowed; now USE_COLOR); e2 tiles
  under the floor + row too wide for 9:16 (→ 2×2); library cell count formula; program cards cut off (→ billboarded to camera);
  sprite labels drawn in a fallback serif before fonts loaded (→ redraw when document.fonts.check passes); tick rings were fat
  tori (→ RingGeometry); storage shot empty (camera follows the bead); j1 modules off-frame (vertical layout); globe arc lat/long
  mapping; finale glow leaking into a1 (reset per frame); score: SFX masked "fetch, decode" (→ duck SFX 50 % under voice;
  Whisper-small now hears it). Whisper homophones accepted: "cache"→"cash", "Orbi"→"Orbee", "write back"→"right back".
  Render: cloud 0–4800 + PC 4800–end (30 fps, rs 1.3), stitched with score.wav. Open: k3 face slightly mannequin-like.
- 2026-12-03 PC render runner (owner's laptop "PIXEL", AMD Radeon Vega 10 iGPU): self-hosted runner, labels self-hosted/Windows/gpu,
  started by hand with C:\actions-runner\run.cmd (Smart App Control blocks the service). Workflow render-pc.yml, trigger
  media/render-requests-pc/<name>.json (same fields + procs). Fixed on the way: quoted bash path, Git bash not on PATH, git symlinks
  (kit) checked out as text on Windows. Verified: 300 frames 1080p in 179 s = 100 frames/min on real GPU (D3D11), Release asset OK.
  The 20-shard cloud farm is ~220 frames/min: for a big film split frames between both. Only pushes trigger it (no PRs).
- 2026-12-03 Engine Lab v12 (owner: "Royal Enfield photo doesn't show for the first 3 s"). ROOT CAUSE: the car card only
  showed from T0+0.15 (engine 1's section), and the kit fades every film in from black over 0.35 s. Fixed: car card drawn in
  the intro too (carCard()), engine 1 card held from t=0 with no slide; kit hd.js now takes window.FADEIN (0 = no fade,
  default 0.35 unchanged for other films). Verified: preview frames t=0/0.02/0.2 show the photo at full opacity.
- 2026-12-02 Engine Lab v2 (owner: "each tap = one piston push + one spark, synced"). ROOT CAUSE: picture ran the crank at
  1/22 of the sound's rpm, so bangs and sparks were unrelated. Fixed: ONE clock — film rpm 150→1200 (slow motion, same curve
  shape), θ integrated identically (1 ms rectangle rule) in story.js and engine_sfx.py; a spark shows on the frame in which θ
  crosses that cylinder's firing angle; each crossing is one bang in the sound. Verified: single-cylinder segment = 32 sparks
  on the clock = 32 bang onsets in score.wav at the same times. Motion blur 180° shutter at high film rpm.
  v3 (owner: "don't slow the sound — make the pistons fast"): picture crank = the REAL rpm (same clock as the sound);
  speed shown with geometric motion blur (7 ghost pistons + rods over a 180° shutter, crankpin orbit ring), sparks on every
  frame a cylinder fires. Checked: V8 redline 430 Hz (expected 440), V12 893 Hz (900).
  v4 (owner screenshot: engine hidden low behind the photo; "full engine detail"; "rotate left to right"): engines centred
  on their bbox in the open middle; addDetail() builds heads, twin cams (½ crank speed) + gears + timing belt, glass valve
  covers, coils, intake plenum/runners/injectors/throttle body, collectors, turbos, alternator + belt, glass crankcase;
  turntable speed ∝ rpm; each bang kicks the engine on its mounts (same clock as the sound).
  v5: blueprint propellers (additive fresnel glass + glowing edges, on the crank, ghost blades = blur) on radial/X24;
  darker set. ROOT CAUSE of the white haze: the clearcoat floor reflected the studio soft-box strips (front camera angles) →
  floor excluded from the studio env (material.userData.studio = true); lens blur off.
  v6: true-to-type engines (air-cooled single / V-twin / radial: finned barrels + heads, pushrods, rocker boxes, carb;
  water-cooled: OHC heads, belts, plenums; opposed-piston: no valves/plugs) + heat model (dH/dt = 0.55·load·rev² − 0.28·H)
  driving a blackbody glow (red → orange → yellow-white) on headers, collectors, turbos; heads/fins/liners warm tint.
  v7 (owner screenshot: engine low, over the photo): the exit transition SANK the engine 0.6 m through the frame onto the
  photo card. Now every engine stays at one centred height; it pops in / shrinks away by scale only.
  v8 (owner: ~2:30): SEG 7.0 → 8.6 s; the full-throttle pull 2.65 → 4.0 s (limiter 6.75–7.3, lift-off to 8.6), same
  phase constants changed in story.js AND engine_sfx.py; film 150.4 s.
  v9 (owner: 50 fps so each beat maps to its piston): frame rate is now a render-request field ("fps"), threaded through
  render.cjs → ?fps= → H.fps → film per-frame maths; workflow encodes and joins at that rate. Engine Lab at 50 fps.
  v10 (owner: "first 2 s restart"): the intro showed engine 1 popping in, then at T0 its own section popped it in AGAIN
  and restarted its crank angle and its idle sound. Now the intro is u < 0 of engine 1's section on the same clock
  (θ = idle·6·u for u < 0, sound track starts at u0 = −T0): one pop-in, continuous motion and sound.
  Lesson: comments appended to a long one-line statement commented out the next statement twice — put comments on their own line.
  v11 (owner: "engine sound disabled"): the same mistake in engine_sfx.py — an appended comment disabled the line that
  ADDS each engine to the mix, so v10 had only music. Fixed + compressor/limiter (engines were also too quiet: pops set
  the peak). Checked: V8 432 Hz, V12 896 Hz at the redline; idle ≈ 0.15–0.24 RMS. Audio remuxed onto the v10 picture.
  QC rule added: measure the engine level per segment in the FINAL file before sending (not just the picture).
- 2026-12-02 300 hens film (reference: pasture egg farm, 143 s → 191 s). No API keys (owner): realistic hen = Microsoft
  Remix 3D hen via Ethereal Engine Open Asset Kit (AUTHOR.MD: CC0) — its materials are KHR spec-gloss (white in r160):
  kit/eeload.js maps them. No rig: kit/hen.js animates in the vertex shader (gait 2 steps/s, head-bob = head held then
  thrust, peck, scratch rakes, crouch), 300 instanced, LODs by meshoptimizer index-only simplify (UVs kept). World: wear
  shader (grass → dirt in noise patches, same function grazes the grass blades), tufted wind grass, analytic physics
  particles (linear-drag ballistics, land & stay; dust high-drag slow-settling), snow uniform. Sounds all synthesised
  (cluck = formant-filtered pulse train). Bugs fixed in preview: GLSL prepend without newline, night far too dark (moon
  key), hawk culled (frustumCulled=false), interior hidden by walls (cutaway: roof + south wall), grass through the shed
  floor (wear rect), timer behind the nests, snow hook replaced by an earlier patch.
- 2026-12-02 Tsunami tower film v2 (owner: "physics … close to real life … GTA 7"). Every wet shot is now SOLVED, not drawn:
  new source/sim.js = 2-D shallow-water finite volume (HLL, hydrostatic reconstruction + Chen–Noelle wet/dry bed, Manning n
  0.025, characteristic absorbing sea edge) coupled to a moving sand bed (Shields → Meyer-Peter–Müller bed load, van Rijn
  suspension, Exner with porosity, wet/dry angle-of-repose slumping), foam from breaking/hydraulic jumps, spray from wall
  impacts, floating bodies with drag/buoyancy/Coulomb contact on square vs round columns; the wall push (≈380 t) is computed,
  not typed. Shader reads the solver's textures (depth, bed, velocity, foam, sediment, wet memory); runners kick sand / splash
  at each mocap toe-off. simtest.mjs: 9 checks (lake at rest, mass, erosion, finite, columns). Defects found + fixed: foam
  saturating white (→ target-based growth/decay); spray fog (→ area-scaled rate, size cap); water piling at the sea edge
  (→ characteristic BC); slump → negative depth NaN (→ clamp); round columns pinning boats (→ solid type + low μ + swing);
  spikes at the domain edge (→ dry outside = bed − 0.12); TDZ on R6_T0/MELT_X; SFX cues now from solver events.
  QC round 2: wet front stair-stepped on the grid (→ B-spline depth + sub-cell jitter, surface continuous through the
  shoreline); wet sand looked like hammered metal (→ damp = matte, only a fresh film glossy with a flat normal); cow-print
  foam on the 8 m run-up sheet (→ down-pouring tear lines on steep faces); camera drowned in the r14 flood (→ camera rides
  0.8 m above the solved surface); drops 4× too big in low-res previews (→ point size scaled to the drawing buffer).
  Open: r7 run-up cones at the columns are physical (v²/2g ≈ 1.3 m) but read a bit spiky; left as is.
- 2026-12-02 Tsunami tower film (media/beachhole-film; owner reference "How a Hole on a Beach Becomes a Tsunami Tower", 63.6 s →
  131 s; owner: "even better body physics and motion"). Same 19 lines + 6 own lines (FEMA P-646 / NOAA facts). New kit/humans.js:
  Rocketbox avatars (MIT) moved ONLY by mocap: Rocketbox clips (MIT) + CMU BVH retargeted by world-rotation deltas from a per-clip
  matched T-pose; feet planted by two-bone IK on the terrain (soles tilted to the slope); run/walk cycles played at the speed
  their planted foot travels (no sliding); sand leaves the spade on the dig take's own throw frames.
  Defects found + fixed: AnimationMixer's value cache skipped writes after a rest reset (→ hand-sampled tracks); CMU feet toes-up
  18° (→ foot elevation from the avatar's rest); child rig named Bip02 (→ normalised); mother's textures picked by mesh name
  (→ by material name); shared BVH skeleton between clips (→ clone per clip); soil cut face hid the cut piles (same plane →
  piles/footings painted into the face shader); ladder take already carries its rise (extra lift floated the father → removed;
  body faces −z in 13_33; ladder lean matched to its hand-foot line); a sed comment swallowed a "}" in tower.js (page hung →
  wshot now run under timeout); many cameras under slabs / inside the wave → reframed after stills.
  Open risk: the generic crab and boats are simple geometry; the far wave on the horizon reads a little like dark hills.
- 2026-12-01 Blood vessels v2b (owner sent vascular-cast photos: "this is how it should look"; "microscopic zoom so people see
  even tiny vessels branch"). Capillary layer rebuilt like the casts: 26k seeds under the REAL skin (+12k on face/hands/feet,
  eyelids excluded) + 10k on vessels, curly 4-generation trees, arteries red / veins blue-green (cast colours); baked in the
  RELAX pose (never re-pose VES: the baked lines do not follow bones). New "powers of ten" zoom in l4: a Ø 120 µm artery
  splitting (Murray's law, 0.79 r) 11 times down to the hero capillary, scale bar 200 µm → 5 µm; DOF off during the zoom
  (it blurred the thin branches away). Capillaries faded to 13 % on the bright field (else a solid red silhouette).
  4K still tool: scratchpad snap4k.cjs reads the WebGL canvas at rs=2 (2160×3840, no HTML text).
- 2026-12-01 Blood vessels v2 (owner: wraps at the EQUATOR, thread-thin, whole Earth in frame; coil looked like an
  intestine; "billions" not shown — research how capillaries really look). Research: capillaries Ø 5–8 µm form a tight
  MESH 15–50 µm apart between an arteriole and a venule (corrosion casts); ~10 billion in a body. Done: capillary beds
  (190k hair-thin branches grown from the real vessels, revealed in l3), micro shot with a real-looking capillary mesh +
  arteriole/venule, thread ball (2 mm) instead of a fat coil, equator wraps 1.6–2.6 mm thread, full-globe camera,
  l4 line now verified facts ("about ten billion of them, end to end they add up fast").
- 2026-12-01 Blood vessels film (reference "How long are your blood vessels", 39.5 s → 74 s). Owner flagged the anatomy-scan
  man (shell clothes, stretched skin): replaced by a Rocketbox avatar (MIT, kit/rocketbox.js, FBXLoader added to kit). Real
  data: BodyParts3D vessels, Sentinel-2 2016 imagery + AWS terrain (New York, Grand Canyon, globe). Bugs found in preview:
  FBX bone names use underscores (pose silently did nothing); pose only set in some shots → leaked between frames (now reset
  every frame); globe loops not reset per frame; fog whiting out the top-down field. Added a soft ending line (owner ask).
  Farm: shards failed in 3 runs. REAL root cause (job logs, now readable via `gh api .../actions/jobs/<id>/logs`): the
  "Chromium" step — Ubuntu mirror timeouts in `playwright install --with-deps`. Fixed: retry ×3 + fall back to the browser
  alone. (Also trimmed the vessel figure to arteries/veins/heart layers — less memory, not the cause.) Vessel arms re-posed to sit inside the man's relaxed arms.
- 2026-12-01 Render farm picked the WRONG request on a merge commit (plan used `git diff HEAD~1 HEAD`; HEAD~1 of a merge = our
  side, so the diff showed the other session's stitches request → 25 min of 20 runners re-rendered stitches). Fixed: diff
  `github.event.before..HEAD` (fetch-depth 0). Lesson: after a merge push, check the plan job picked YOUR request.
- 2026-12-01 Infinite chocolate v3 (owner: knife straight while the cut is diagonal; mat green; simpler, slightly longer
  narration; more realism). ROOT CAUSE of the knife bug: `knife()` built its rotation with `makeBasis(dir, up, -(dir×up))`, a
  mirror matrix → `setFromRotationMatrix` gave the wrong yaw on any angled cut; plus camera drift (2 cm sway on a near
  top-down camera) rolled the frame ±20°. Fixed: right-handed basis, top views offset 11 cm, drift 0.25. Also: green
  self-healing mat with wear, rocking blade, motion blur on strokes/moves (afterimage damp 0.55), DOF on close-ups, glossier
  chocolate. Script rewritten into 11 short lines (count → diagonal cut "drops one block" → strip → swap → +1 … why: slope
  ¼ per column → 4 × ¼ = 1). Sound re-timed from the same phase formulas (choc_sfx.py `T1`/`Kt`).
- 2026-12-01 Gotthard v4 APPROVED by owner ("good as per my reference"): media/gotthard-film/OrbiTransfer-gotthard-v4-9x16.mp4.
  v3→v4: coach roofs were cut away by the mid-coach builder (vs.some → vs.every); expressive human characters (pixiv VRM
  sample, kit/models/vrm-sample, commercial use OK) via v2/person.js. Render farm: .github/workflows/render-film.yml —
  push media/render-requests/<name>.json, 20 parallel runners, MP4 delivered as a GitHub Release asset (~30 min/film at rs 0.8).
- 2026-11-30 Gotthard v2 (media/gotthard-film/v2, by me; owner rejected v1). Root causes of v1: rewrote the dialogue, dropped beats,
  used photos, diagrams instead of acted-out scenes. v2: the reference's 18 lines word for word, each problem acted out first
  (owner: "show the problem, funny, people's emotions") then the fix; all CGI (ICN train Printables CC BY, BodyParts3D people,
  Poly Haven pickaxe/textures, real DEM terrain, CAD-grade TBM). NOT an ad (owner): no product lines, ends "Now you know." +
  end card. Bugs found+fixed in preview: train upside down (Euler x reset), route ran north/away from the massif (DEM y axis),
  particles under TUN placed in world coords → offset twice (invisible water/debris), section hole touching its outline,
  camera targets interpolating through the train. Verified: Whisper on score.wav = 18 lines + end, in order; contact sheets
  9:16 + 16:9. Open: TBM cutaway pull-back (l6) is still dim; water streaks read as sticks up close.
- 2026-12-01 Splinter v3 (owner sent 3 stills of the ACCEPTED look: brown layered epidermis, pink dermis with a magenta cell network,
  red/blue vessels, yellow fat, starry blue backdrop, a dark grooved spike splinter near-vertical, crackled skin with a dark entry hole,
  glowing yellow cells). Rebuilt the skin set to match: spikeGeo + spikeMat (story_a), section shader layers, VESS tubes + fat globules
  that bend with the dome, crackle micro-relief + dimple + hole on the surface, WBC as glowing points, BG uSpace nebula for inside shots.
  Defect found in preview: section palette washed out — the ShaderMaterial treats colours as linear; fixed with pow(c, 2.2).
  Verified: stills of every phase; Whisper WER 0.0 on the MP4; 2-fps sheet clean. Farm render-splinter-v3-9x16, 37 MB copy.
- 2026-12-01 Splinter v2 (owner: "splinter direction and finger slide don't make sense"; "add a slight conclusion, soft ending").
  Defect: the shard was glued to the hand at a fixed angle, its outer end trailing the drag — physically backwards. Root cause: no
  sliver on the plank, no catch mechanics. Fix: a raised sliver on the plank points its free tip at the oncoming finger; the finger is
  dragged back onto it, the tip spears in pointing backwards, it snaps at the root (stub stays on the plank) and the broken end sticks
  out toward the drag; camera pushes in. Ending: new own line "cl" (living shield), healed cross-section (HEALED card), finger resting
  on the plank with a slow rise, warm pad; kit: window.ENDIN / window.FADEOUT (hd.js) and TAIL_FADE (synth.py), defaults unchanged.
  Verified: preview stills of the catch; Whisper WER 0.0 on the MP4; 2-fps sheet clean. Farm render-splinter-v2-9x16, 40 MB copy.
- 2026-12-01 Splinter film (media/splinter-film; owner reference "How Splinters Get Unstuck", 30.5 s → 72.7 s): same 5 lines + 5 own
  gap lines (true: LiveScience/KidsHealth). Real BodyParts3D hand, Printables tweezers (CC BY), Poly Haven planks; one mm-scale
  fingertip skin set (top = skin with fingerprint whorl + pores, section = corneum/epidermis/papillae/spiral sweat ducts/dermis/
  fat/bone; a swelling dome bends every layer; splinter rides up with it, breaks through an opening; germs, white cells, pus pocket,
  wall, pressure arrows). Defects fixed in preview: GLSL `flat` keyword; wall lit from behind; camera inside the wall box → plank
  shot from the side; exit point measured on a flat surface → on the swollen one; inside shots cropped the splinter → re-aimed.
  Verified: Whisper WER 0.0 on the MP4, 2-fps sheet clean. Farm render (render-splinter-9x16), 39 MB copy committed.
- 2026-12-01 Stitches v2 (owner: fill the silent gaps with our own lines; skin must stretch as each stitch closes the wound;
  more realism + light effects). Added 5 narration lines (a1–a5), all facts true; picture re-timed so each new line plays over
  its shot. Wound rebuilt in material coordinates with a stretch map: each bite snugs its part of the cut as it is sewn, the
  final pull closes it all; dimples, blanching, tension ripples, everted edges, cut epidermis rim, fat in the depth, blood
  beads, knots, a glint running along the thread. Verified: Whisper WER 0.0 on the MP4; 2-fps sheet clean. Farm render
  (render-stitches-v2-9x16), delivery copy media/stitches-film/OrbiTransfer-stitches-v2-9x16.mp4 (41 MB, 75.5 s).
- 2026-12-01 Stitches film (media/stitches-film; owner reference "How Stitches Work", 31 s → ours 65.7 s, same 5 lines + "Now you know").
  Real BodyParts3D leg skin (CC BY 4.0), Printables sneakers/scissors (CC BY), Poly Haven fabrics. Wound modelled on a fine patch
  laid exactly on the calf; 10-bite running suture with a curved needle, tightening, snip; healing on the skin AND in a skin
  cutaway (clot, white cells, fibroblasts, collagen, capillaries); stitch removal; scar. Defects found + fixed in preview:
  patch discarded itself (shared uniform) → own uPatch; patch normals inverted (winding) → flipped; sky shader #include on one
  line → compile error; anatomy cut pulled in a hand → kept only components touching the floor; the walking rig stretched the
  knee/thigh skin (owner: "leg glitches") → walk removed, legs keep the scanned pose, the camera moves instead; foot poked through
  the shoe → foot below 6 cm hidden inside the shoe. Verified: Whisper on score.wav WER 0.0, all lines in order. Rendered on the
  GitHub farm (request media/render-requests/stitches-9x16.json, 30 shards, rs 1.0).
- 2026-11-30 Gotthard film (media/gotthard-film): the owner's reference video ("Nothing To The GREAT Alps Tunnel") retold in our
  style; plan + scene breakdown in PLAN.md. Real terrain (AWS Terrain Tiles z11, true scale), real Commons photos (cutterhead,
  cross passage, Sedrun), labelled diagrams (no free 3D model of the TBMs/trains exists, none built). New Orbi ending: throw a task
  into another space (TaskThrow). Reference errors fixed: "zigzag" -> loop/spiral tunnels; "two machines met" -> TBM Sissi broke
  into the Sedrun drill-and-blast heading (8 cm). Fixed in preview: haze washing out terrain; X-ray terrain over a bright sky;
  section curtain blown white (uv.y = height bug); tunnel lamps lit the outside of the tube (normals flipped); cracks drawn on a
  face perpendicular to the kerfs; whiteout at the breakthrough. Tested: Whisper WER 0.088, 40 MB / 90.6 s, terrain rendered from
  a real photo's GPS point (check/side_by_side_terrain.jpg). Open: Chandra film paused by owner (script/model/images saved).
- 2026-11-25 Juno film (media/juno-film; NASA's own "Juno (A)" model; media/juno-model). New Orbi ending: the bubble board
  (own colour per person, "edited" mark). Hook uses a real JunoCam Great Red Spot image (NASA/JPL-Caltech/SwRI/MSSS, processed by
  Gerald Eichstaedt & Sean Doran, public domain). Fixed: chat used real-sounding names -> generic Ana/Kai/Mia; VO retakes for
  "this", "solar", "orbi", "end". Tested: Whisper WER 0.087 on the final MP4 (only "Orbi" misheard), side-by-side vs NASA preview.
- 2026-11-25 Kepler film (media/kepler-film; NASA's own "Kepler (A)" model; media/kepler-model). New Orbi ending: the Filter (file
  type / Wi-Fi / mine). Fixed in preview: blown-out star hid the transiting planet; a square halo edge around the star; wheel spin
  was frame-accumulated (non-deterministic across workers) → driven by t. The voice said "balancing a pencil" but every take was
  heard as "bouncing" → reworded ("a pencil standing on a fingertip"). Facts kept cautious: "more than 2,000 planets".
  Verified: WER 0.081, 34 MB / 75.2 s, side-by-side vs NASA's model preview in kepler-film/source/check.
- 2026-11-25 Cassini film (media/cassini-film; NASA's own "Cassini-Huygens (A)" model + a real backlit-Saturn photo, public domain;
  media/cassini-model). New Orbi ending: the sender destroys a file (gone for everyone). Saturn and rings drawn at real radii and
  Enceladus' jets are labelled illustrations (the real plume image hit Wikimedia 429). Fixed in preview: coarse jet particles,
  the plunge shot without Saturn, the "Object destroyed" toast under the subtitles. Verified: WER 0.073, 32 MB / 71.2 s,
  side-by-side vs NASA's model preview in cassini-film/source/check.
- 2026-11-25 OSIRIS-REx film (media/osirisrex-film; NASA's own model + the real Bennu mosaic, public domain; media/osirisrex-model).
  New Orbi ending: Go private with the team. Model choices: NASA's own Bennu model (1999 RQ36, smooth pre-arrival radar shape) does
  not look like the real asteroid → real photo instead; the probe's sampler arm is merged into one stowed mesh → the touchdown is a
  labelled diagram (no arm built); the real SamCam touchdown GIF could not be downloaded (Wikimedia 429 on originals/GIF thumbs).
  Fixed in preview: probe and fastener-ring framed too close; the passcode ran off the phone screen. Verified: WER 0.09, 36 MB /
  80.1 s, side-by-side vs NASA's model preview in osirisrex-film/source/check.
- 2026-11-25 MRO film (media/mro-film; NASA's own "MRO (C)" model + the real HiRISE Phoenix-descent image, public domain;
  media/mro-model). New Orbi ending: notes (links/emails/phones/codes tappable, Copy all). Fixed in preview: the photo shots were
  framed too close (blurry texture; the camera now shows the whole image, then the box, then the enlarged inset), the orbit view sat
  over the white polar cap (planet turned to a mid-latitude), the note's "https:" was split as a label, the end tagline wrapped.
  Verified: WER 0.165 (digits, "HiRISE" heard as "high-rise", "Orbi" as "Orbe"), 33 MB / 73.1 s, side-by-side vs NASA's model
  preview in mro-film/source/check (the real HiRISE photo is in the film itself).
- 2026-11-25 ISS film (media/iss-film; NASA's detailed "ISS (D) (IGOAL)" model, 96 MB; media/iss-model). New Orbi ending: the
  task board. Fixed in preview: Earth backdrop washed out white (darker grade, turned to the ocean), orbit/water-loop shots
  framed off. Defects: one render worker crashed ("Target crashed", heavy model) and rendered nothing — restarted on smaller
  ranges; a `pkill -f render.cjs` meant for one film killed another film's workers — never pkill by script name while two films
  render (kill by PID). Wikimedia Special:FilePath works with standard thumbnail widths (960) even when other widths get 429 →
  real-photo side-by-side for the ISS. Verified: WER 0.10, 37 MB / 81.9 s, side-by-side vs a real NASA photo in iss-film/source/check.
- 2026-11-25 Perseverance film (media/perseverance-film; NASA's own model; media/perseverance-model). New Orbi ending: anonymous
  spaces + knock. Defects fixed: the model's KHR_materials_transmission glass rendered the whole rover black (→ plain transparent);
  copying a line range from another film cut a template string in half (NOISE) → syntax error (node --check the bundle before a
  render); the planets in the delay diagram were off-frame; phone screens unreadable in a two-phone wide shot (→ one phone at a
  time); a "Mast cameras" callout pointed at empty sky in the final frames (the model's mast is stowed) → callout removed and the
  174 affected frames re-rendered. The hook voice line said "hid" but every take was heard as "hit" → reworded ("put").
  Process: the parachute's exact stripe layout could not be verified and NASA's decoder image is on hosts this environment blocks →
  the canopy is a labelled diagram of the idea ("not the real pattern"). Background jobs started in a foreground shell die at the
  30-minute limit → always `setsid nohup` render/encode workers. Verified: WER 0.082 (+ a hallucinated credit line at the end),
  39 MB / 86.7 s, side-by-side vs NASA's model preview in perseverance-film/source/check.
- 2026-11-25 Parker Solar Probe film (media/parker-film; NASA's own model; media/parker-model). New Orbi ending: live viewers +
  live download counts. Fixed in preview: the Sun off-frame in the hook (camera now behind the probe so the shield silhouettes
  against it) and washing out the title; the "hot shield" shot was a blown-out white disc (Sun placed in front of the camera, key
  ×1.2) → Sun behind the camera, key ×0.35, radial orange glow; thermal view showed only cold (shield out of frame); a GLSL
  `if (...) float x = …` without braces broke the shader. One voice line was heard as "Coast to the Sun" → reworded ("Near the
  Sun") and re-recorded alone (subset mode kept the other durations; checked against the wav lengths). Verified: WER 0.135 (digits),
  38 MB / 86.0 s, side-by-side vs NASA's model preview in parker-film/source/check. Open: real-photo side-by-sides for Parker and
  Ingenuity (Wikimedia 429s; NASA image hosts are not allowed by this environment's network policy).
- 2026-11-25 Voyager 1 film (media/voyager-film; NASA's own model "Voyager Probe (B)"; media/voyager-model). New Orbi ending: the
  Viewer (received files open in the browser; nothing downloaded unless asked). Fixed in preview: hook/X-ray/memory-map shots
  framed off the craft; wave-fronts edge-on (camera above the dish so the rings read); Earth beam invisible (rings faced away from
  the camera). Process: wrote an estimated lines.json during a full voice run (safe only in full mode — vo.py rewrites it at the
  end; never in subset mode). Callout anchors in still-mode can be one shot stale (camera matrix from the previous still) — not in
  full renders. Verified: WER 0.111 (digits; "Moving" heard as "Looking"), 43 MB / 96.3 s, side-by-side vs a real NASA/JPL photo
  (PIA21737) in voyager-film/source/check. Minor: the "High-gain dish" callout dot sits just off the dish rim in the dish shot.
- 2026-11-25 Hubble film (media/hubble-film; NASA's own model, "free and without copyright"; media/hubble-model). Defects fixed:
  GLB is Draco-compressed (needs DRACOLoader); the model's long axis is +y, not z (cutaway/inside rebuilt on that axis); Earth came
  out white (clouds are in the texture's alpha channel, not red; day/fresnel/atmosphere toned down); callouts overlapped subtitles
  (moved to y 1390); lock/washer framing. Process: the voice run hit the 1-hour background limit after 11 lines → ran the last 3
  as a subset; subset mode kept the estimated durations, so lines.json was rebuilt from the real wav durations (85.43 s).
  render.cjs skips frames that already exist: clear the still folder between preview rounds. Verified: WER 0.136 (all differences
  are digits vs words), 38 MB / 85.4 s, side-by-side vs a real NASA photo (STS-125) in hubble-film/source/check.
  Site defect seen (not fixed here): the passcode error reads "1 tries left" (Panels.tsx: `${e.left} tries left`, no singular).
- 2026-11-25 Ingenuity film (media/ingenuity-film; NASA's own model, "free and without copyright"; media/ingenuity-model).
  Rotors re-parented to spin in opposite directions; Wright Flyer cloth swatch placed under the solar panel. Process: the full
  render ran while the voice of the next film was being made → render workers reniced to 19 (fine); the encode then shared the CPU
  with a render + voice and took ~1 h. Verified: WER 0.113 (numbers as digits, "Orbi" heard as "or be"), 43 MB / 96.7 s 1080×1920,
  side-by-side vs NASA's model preview in ingenuity-film/source/check. Open: a real-photo side-by-side (Wikimedia rate-limited the
  container: API and Special:FilePath both answer 429 — retry later, one request per minute).
- 2026-11-25 Webb film (media/jwst-film; NASA's own model, "free and without copyright"; media/jwst-model). The model's named groups
  (batwing1/2, shield, mid_booms) drive a simplified deployment (labelled). Fixed: mirror blown out (deeper gold, lower key),
  Nearby phones invisible from above (stood upright, all at one x from consecutive reseeds → hash positions, laid flat). Defect:
  overwrote vo/lines.json with estimated timings while vo.py was still running; it then died before the last line → regenerated
  the last line and rebuilt timings from the real wav durations (vo.py keeps other lines' durations from lines.json when run for
  a subset — never edit lines.json during a voice run). Verified: WER 0.068; frames vs NASA's own render in jwst-film/source/check.
- 2026-11-25 Discovery film (media/sts-film; Smithsonian CC0 scan with its own markings; media/sts-model). Fixed in preview: hangar
  spotlights blew out the frame (9000 → 1400), plasma sheath covered the orbiter, tile tops read pink (heat glow too strong;
  real black coating), crush shot hidden by the press (press removed), glide-slope shot framed off the orbiter, a made-up code
  format on the phones (now masked: the sender chooses the code). Verified: WER 0.103 (numbers as digits), side-by-sides in
  sts-film/source/check. Process defect: `git ls-tree -l` on a blob-less clone downloaded ~1 GB of NASA models → killed and deleted;
  fetch single files from raw.githubusercontent.com instead.
- 2026-11-24 Bell X-1 film (media/x1-film; Smithsonian CC0 scan with its own paint, Draco; media/x1-model). Fixed in preview:
  rocket plumes invisible (shader read the radial axis after rotateX — use the cone axis), white-out haze over the desert backdrop,
  bullet comparison out of proportion (real .50 BMG ratio, side by side), Mach-cone shot framed off the aircraft, "No plane could"
  overstatement → "No plane had ever flown that fast". Encodes now kept under 45 MB (playbook limit; earlier films were ~62 MB).
  Verified: WER 0.089 (Mach/X-1 spelled as digits), side-by-sides in x1-film/source/check. Open: the scan's paint texture is patchier than the real finish.
- 2026-11-24 Wright Flyer film (media/wright-film, Smithsonian CC0 scan — shape only, real materials applied; media/wright-model).
  Fixed in preview: sand too dark (texture gamma), cameras inside the wings in 9:16, wind-tunnel box hid its inside (near wall → glass),
  dust puffs as big spheres, flight-path aerials unreadable (lines widened, camera up = +z, matrix refresh after lookAt so callouts
  project right). Overstated line ("kept their work between the two of them") reworded to the sourced "secret, shared with only a few".
  Verified: WER 0.068, side-by-sides in wright-film/source/check. Open: the engine reads grey; museum photos show it dark.
  Process defect: running the voice model during a 4-worker render made it ~100× slower → voice only when no render runs.
- 2026-11-24 Apollo 11 film (media/apollo-film, real Smithsonian CC0 scan, media/apollo-model/USE_THIS_MODEL.md). Defects found in preview and fixed:
  plasma/heat glow blew frames to white (emission 3× too strong; atmosphere shell drawn on top of the capsule because transparent
  objects sort after opaque → made it opaque-additive, renderOrder first); cameras 2–3× too close for 9:16; honeycomb section unreadable
  (cut at cell walls → moved the clip to cell centres, flat section paint); "flipped" heard as "flicked" by Whisper → line reworded.
  Verified: final WER 0.067, film-vs-photo pairs in apollo-film/source/check/side_by_side.jpg. Facts sourced in the README (Wikipedia;
  NASA/Smithsonian hosts are blocked here). Open risk: Apollo 11's own entry speed is stated as "about 11 km/s" from Apollo 10's
  record (11.08 km/s) and lunar-return entries; the mission report value could not be fetched.
- 2026-11-23 (2) · DEFECT (owner: "Burj doesn't look like the actual Burj Khalifa; the Eiffel doesn't match the real tower"): cause = models
  built from memory, never measured against photos. FIX: reference photos via Openverse/Flickr (Wikimedia rate-limits this IP;
  Sketchfab CC-BY models need an account token — declined by the owner, so the procedural path was used). Burj: fat-Y plan with
  convex bays + V-notches, 27 setbacks fitted to the width profile measured on a ground photo, tiers to 652 m, clad stepped spire,
  dark reflective glass + silver floor bands + fins + bronze louvres (anti-aliased); glass/stone Downtown, fountain lake, particle
  wind tunnel, x-ray at dusk. Eiffel: profile measured on a Trocadéro photo (2nd-floor platform = scale), legs 26 m at the foot,
  arch springing at 15 m with its crown at the 39 m girder, deep 1st-floor girder + arcaded frieze, 2nd-floor railing + lift cages,
  3rd-floor cage + cupola + short mast, bronze-brown paint, fine alpha lattice, sun raking from the side, Poly Haven trees baked to
  impostors, Les Invalides dome; acted on the red-pen review in media/review/eiffel-review.png. Burj sent 2026-11-23; Eiffel sent 2026-11-23
  (WER 0.025). Note: render.cjs builds its to-do list at start, so a 2nd worker on an overlapping range re-renders frames another
  worker already made — kill the overlapping worker once its own gap is done (it re-rendered ~110 frames here, harmless).
  Golden Gate: tower rebuilt from photos (4 portal openings, X-brace, fluted struts), clear sky, sent 2026-11-24 (WER 0.039).
  DEFECT: disk allowance full mid-render (ENOSPC, 4 broken PNGs) — cause: 21 GB of old frames kept. FIX: delete source/frames after
  each film is encoded + checked; re-check PNGs after any crash.
  Liberty: the figure was a lathe + boxes (box face, tube robe) — rebuilt as a sculpted signed-distance model polygonised with
  surface nets (gen_statue.cjs → statue.bin; first build had inverted winding, the inside of the head showed — fixed); grey
  granite pedestal, tree impostors; sent 2026-11-24 (WER 0.02).
  DEFECT (owner: "one of the ugliest statues"): agents built famous real things from code. FIX: hard rule media/MODEL_SOURCING_RULES.md —
  Liberty re-rendered with the owner's model (media/liberty-model, VinceCZ CC BY 4.0); Pisa uses André Spilari's public-domain
  Printables model (media/pisa-model); cathedral/baptistery/crowd removed (no licensed models); Burj/Eiffel/Golden Gate to redo.
  Env: api/files/media.printables.com + 3d-api.si.edu added to the allowlist.
  Owner 2026-11-24: do NOT redo the Eiffel Tower or Burj Khalifa films (real models are ready in media/eiffel-model,
  media/burj-model if ever needed); Golden Gate is re-rendered with the real towers (media/goldengate-model).
- 2026-11-23 · DEFECT (fix brief `media/BRIEF_LANDMARKS_FIX.md`: landmark films below quality): cause = landmarks/cities built from
  primitives and never compared with photos; flat foggy skies; diagrams as clip-art. FIX (eiffel-film, before shipping): Paris rebuilt
  as a procedural Haussmann city (Voronoi blocks cut by radiating boulevards, ≈25k buildings, facade + zinc-mansard shaders, chimneys,
  courtyards, Trocadéro, École Militaire, boats), procedural clouds + thinner blue-grey fog, the rivet redone as a true-scale gusset
  joint 150 m up the tower (no glowing blob), tower colour gradient + floor friezes, Orbi on a rooftop with a readable phone close-up,
  counters reach the sourced value fast (no "2.1 million" mid-count frames), one temperature range everywhere (+32/−10 °C → 15 cm).
  Reference photos: Wikimedia Commons (needs hosts commons/upload/thumb.wikimedia.org + a descriptive User-Agent, else HTTP 429)
  → `source/ref/` + credits.json. Burj (already sent) still needs the same pass. Format rule (owner): 9:16 ONLY, no landscape.
  Also found: the brief's Orbi line for Pisa listed "5, 10, 15, 20 or 30 minutes"; the site offers 5/10/15/20/25/30 (Panels.tsx LIVES) —
  the film uses the real list. Golden Gate's Orbi feature changed from "parts" (Burj already used it) to folders-as-one-bundle (bundle.ts).
- 2026-11-22 · DEFECT (owner: "each file line attached does not look structured"): files wired to a task panel on the map were put down
  at random spots on rings around the panel (lib/map.ts `place`), so cables from different tasks crossed and a task's files ended up on
  any side. FIX: files carry the row of the task they're wired to (`Thing.row`, set in Void.tsx); `place` lays them out per panel as
  lanes: one lane per task row, top-to-bottom in row order, that task's files side by side to the panel's right, each lane stepping
  right on its own if something is in the way; `worldSize` grows the world tall enough for every lane (before, a short world pushed a
  lane to the panel's left). Hand-moved (pinned) files keep their spot. Tests: src/lib/map.test.ts (order, one lane per task, world
  height). Verified: local prod build + Playwright on /work (dark) with 4 tasks / 5 files: lanes in order, no crossing cables
  (media/poster/workspace-lanes-after.png). Not deployed.
- 2026-11-20 · FEATURE (owner: "send and receive offline"): `/offline` page (`src/app/offline/*`, `src/lib/offline.ts`, `public/offline-sw.js`).
  Same Wi-Fi or a phone hotspot, no internet: WebRTC with NO ice servers; the offer/answer travel as QR codes (slimmed SDP, deflate, base64url,
  ~570 chars) scanned with the camera (BarcodeDetector, else jsQR) or pasted. Files stream over the data channel (64 KB chunks, back-pressure).
  Service worker scoped to /offline only (network-first page, cache-first /_next/static) so the page opens with no signal after one online visit.
  Root-cause note: browsers hide local IPs behind mDNS `.local` names unless the page is using the camera; those often don't resolve between
  phones, so the camera stays on while the code is made (`revealLocalAddress`). Verified: unit tests (codes), prod build, Playwright 2 contexts
  with ALL HTTP blocked after the first visit: page reloads from the SW, 2 files (2.9 MB random + jpg) arrive byte-identical; QR screenshot decodes
  with jsQR. NOT verified: two real phones (iOS Safari / Android Chrome) on a hotspot — test before announcing. Not deployed yet.
- 2026-11-19 (owner: "skeleton/organs look low-end; every film more realistic"). ADDED kit/anatomy.js: BodyParts3D 4.0
  real anatomy (2,234 meshes, CC BY 4.0) skinned to a 15-bone rig (2-bone blend, side/arm guards) so skin, bones, organs,
  vessels pose together; clothes/shoes as skin shells; x-ray, pulse, decal, thermal, swell hooks. Scanned head, Poly Haven
  CC0 assets (kit/ph_get.py), NASA Earth, Khronos car. Films: lightning-film + space-film (sources, voice, SFX). FIXED:
  hands stretched (radius-normalised weights), torso flaps on arm raise (arm/torso guards), ragged cloth hems (mask
  discard), fern overflow (spread → reduce), rain streaks at the lens (near-camera cull), convertible car (Faraday claim
  needs a hard top). Render ~2.5 s/frame with 4 workers if nothing else runs (previews during a render cost 3×).
  OPEN: BodyParts3D face reads mannequin-like in close-ups (use the scanned head for faces).
- 2026-11-19 (owner: "videos not HD / weak physics; Zach-D-style film; Orbi ad at end of every film"). ADDED
  media/kit/hd.js (three.js HD kit: bloom, DOF, motion blur, grade, analytic studio env — PMREM cost 6 s/frame on
  SwiftShader) + media/engine-film (3:04 inline-4 cutaway, real slider-crank/1-3-4-2/cam kinematics, crank-synced engine
  sound, Orbi ad = 12 GB video in parts phone → laptop). Playbook rule: every film ends on a DIFFERENT Orbi feature.
  FIXED render.cjs: screenshot 30 s timeout killed workers on heavy motion-blur frames (now no timeout). Verified frames
  by eye + duration 184 s. Open: cam lobes render too dark in close-ups. Not on live branch (media only).
- 2026-11-19 (owner: "Work: everything adapted to its look; PNG + one colour; light mode unreadable"). Work tiles: one
  accent tint (--w-tile, light + dark), big file type centred; ball stats as a straight row above the tile
  (.orb-statrow, the twin OrbStats renders; Classic shows the curved line) with the bubble name in a chip above it;
  same tint in containers and the opened container. Light mode: ran scripts/contrast-scan.cjs over canvas, anonymous,
  spaces, tasks, notes, share → fixed: anonymous card stays dark (white text), knock box, dim notes, task keep buttons,
  name/stat chips, disabled buttons. Remaining 2 per screen are hidden drop hints. RELEASE r-2026-11-19-work-look.
- 2026-11-19 (owner: "HQ All time: no white visitor dots"). Root cause: the data was there (214 spots; IN 36) but
  each visitor dot was 1.75 px with a black edge, and in Indian cities the DOM "last GPS seen" pins sit right on top.
  FIX (admin/Earth.tsx): visitor dots 3–9 px by device count, soft white ring + glow. Verified with a rendered globe.
  Also: DELETE on the ball turns into a red band with black text on hover / press (owner: make the click obvious).
- 2026-11-19 OWNER PICK: ball indicators = design #31 "Curved text" with line icons, live = green dot; opened count (eye) REMOVED by owner — only live · downloaded · DELETE
  (gallery: claude.ai/artifact/82JyqZQ2wmjhgUWQh6bPJR). OrbView OrbStats: live · opened · downloaded · DELETE (own) as
  words along the orbit (r 71, ball = 100); used on single balls (Classic + Work) and in the opened container
  (BubbleZoom, from 34° so it clears the download/lock buttons; its trash moved into the line). Container blob: plain
  line (.grp-stats). File-type icon gone from balls, container members and zoom. Top bar: Send pill and + removed; a
  white "+ Space" opens create-space. RELEASE r-2026-11-19-curved-stats. Verified Playwright: void, container, zoom.
- 2026-11-19 (owner: "every bubble defaults to Classic; switching to Classic doesn't change"). Every browser drops
  looks picked before 2026-11-19 once (lib/skins.ts RESET) and no longer pulls the computer-remembered look back:
  Classic (Orbit, vivid) unless someone applies a style or their account carries one. Verified: an old browser with
  ring+mono loads Classic; Apply Orbit turns its own "ring" ball into orbit and the server gets it. Arc a bit smaller
  again (r 56–72, 26° parts, 7° gaps). RELEASE r-2026-11-19-classic-default (open tabs reload when idle).
- 2026-11-19 ROOT CAUSE of "hide/show + style apply never reached floating files": .vercelignore had `live/` (meant
  for the root Cloudflare Worker) which also dropped src/app/api/account/live/ from every Vercel upload → 404. FIX:
  .vercelignore anchored to `/media/` `/live/`; route renamed /api/account/floating anyway. Rule: never name a route
  folder `live` or `media`. Arc made smaller (r 56–75) with clear gaps between parts.
- 2026-11-19 (owner design): the three circles became one curved glass arc (OrbView ARC/sector, SVG in ball units):
  views · downloads · destroy (yours, red, data-destroy) or live viewers; rounded corners via a round-joined rim+body
  pair; 11 px numbers, 13–16 px icons. Bug found while testing: `.orb-arc .seg path` also painted the icons' own paths
  dark (fixed: `.seg > path`). RELEASE bumped (r-2026-11-19-accounts-arc) so open tabs reload when idle — the owner kept
  seeing old builds in long-open tabs. Verified: render desktop/phone, delete segment fires DELETE.
- 2026-11-19 (owner: "I hid the name, the current bubble still shows it — fix from root"). Root cause: name and style
  live in each object's stored tags, written once at send; account changes only reached new sends. FIX: migration 043
  (orbit_user_live / orbit_user_retag, scoped to the account's own sends) + /api/account/live { show | skin }: the
  account switch and Style → Apply now rewrite every object that account still has floating, from any device (spaces
  and anonymous objects untouched). Tested retagName hide/show round trip.
- 2026-11-19 (owner: "Apply a style: my current bubbles don't change"). Root cause: each object draws the style it was
  SENT with (tag k=); Apply only changed new sends. FIX: Apply fires "orbi:restyle"; Void restyles the user's own live
  objects at once and POSTs /api/transfers/[id]/skin (owner key; retags k= so every screen gets it). Same pattern bug:
  /wire rebuilt the name without the newer tags (long life l=, account mark v=/c=) — both now use spaces.retagName,
  which keeps every tag (tested). Verified in Playwright: own ball orbit→card at once, others' unchanged, 1 server call.
- 2026-11-19 (owner: "a button to hide the name on my bubbles; hidden by default for every user"). ADDED account
  "Bubble name on my files: Hidden | Shown" (prefs.showName, saved at once); /api/transfers sends a logged-in user's
  files with NO name unless showName (default off, also ignores the browser's typed name); applyProfile clears
  orbit:bubble-name when hidden so notes/tasks carry no name either. Verified in a browser on the real Supabase user.
- 2026-11-19 (owner sketch): single ball = bubble name TOP LEFT (.orb-owner), three round buttons curving along the top
  right (.orb-dots: views, downloads, and destroy if yours / live viewers if not; destroy keeps data-destroy), title +
  size/time below; the stats pill and bottom-left trash are gone for single balls (containers unchanged). Renaming the
  bubble name now renames what is still floating (042: orbit_handle_claim rewrites b= on live v=1 objects listed in
  sends; every logged-in send is now recorded in sends, Free too). Verified: Playwright desktop + phone with mocked list.
- 2026-11-19 (owner: "files show my profile name; names repeat — need a unique compulsory bubble name, Gmail-style
  suggestions"). ADDED bubble names (migration 040 handles + 041 HQ, APPLIED): unique a-z0-9._ 3-20, reserved words
  refused; /api/account/handle GET (free? + 3 suggestions from wanted/name/email) and POST (claim/change); the profile
  step requires one (accounts without one are asked once); uploads are signed on the server with account.handle (never
  the profile name), notes/tasks via orbit:bubble-name; HQ Users shows it. Verified: SQL rules, browser flow with the
  API mocked (taken → 3 chips → pick → saved to the real Supabase user, header shows it).
- 2026-11-19: Supabase Auth email now goes through Brevo SMTP (smtp-relay.brevo.com:587, sender "Orbi Transfer"
  <transferorbi@gmail.com>), set via the Management API; codes are 6 digits, 10 minutes; email limit 100/h; templates
  (magic link, confirm signup, reauthentication) show {{ .Token }}, recovery keeps a link. Brevo: SMTP IP blocking had to
  be OFF (Supabase's IPs vary; error was "525 5.7.1 Unauthorized IP address"). Test code sent: HTTP 200.
- 2026-11-19: migration 039 (orbit_account_delete) APPLIED (owner approved). Code screen sent twice on open → Supabase's
  60 s limit showed a red error: now one send per address per minute per page, a friendly "already on its way" note.
- 2026-11-19 (owner: codes came from "Supabase Auth"; wants an email-code login like Claude; Style: white Apply top
  right, nothing changes until Apply, saved to the account). CHANGED: login codes are now Supabase Auth email OTP
  (signInWithOtp/verifyOtp); the server counts a session as logged in only when its JWT amr has otp (lib/otp.ts);
  Resend + login_codes table dropped (039 is now only orbit_account_delete). /login: "Email code" (default, creates the
  account on first use), "Password" (then a code), "Sign up"; Google then a code. Off switch: LOGIN_CODE=off.
  Sender name/address = Supabase SMTP settings (owner: Gmail SMTP for transferorbi@gmail.com) + templates must show
  {{ .Token }}. Style card: picks only mark a choice; Pop got a top-bar `action` (white Apply, stays while scrolling);
  Apply sets skin+palette and saves prefs.skin/pal to the user (lib/profile.ts applies them on every device).
- 2026-11-19 (owner: "admin pages separate + secured; profile page with more; name+colour on my bubbles; OTP on every
  login"). DONE: every /admin page checks the HQ cookie ON THE SERVER (lib/admin-page.ts adminIn) and sends only the
  sign-in otherwise; Users, Payments, Void are now their own pages (/admin/users, /admin/payments, /admin/void; nav in
  components/admin/Pages.tsx; AdminShell). Profile (lib/profile.ts, account page): name, name colour, DoB, defaults for
  sends (life, download limit, password, style) applied on every device; security (change password, log out
  everywhere, delete account with emailed code). Logged-in uploads carry the ACCOUNT's name + colour + tick (server sets
  tags v=1, c=hue from the Supabase user; the browser can't claim a name). OTP: lib/otp.ts + /api/auth/otp — every
  login (password or Google) needs a 6-digit code emailed via Resend, bound to the Supabase session_id; userOf()
  rejects unverified sessions. OFF until RESEND_API_KEY is set. Magic-link login removed. OPEN: migration 039 (OTP
  codes + account delete) NOT applied — the Supabase MCP asked for approval (it contains deletes); owner to approve or
  paste it. Verified: gate (curl with/without cookie), login → wrong pw → code step → wrong code → right code → account
  (mocked OTP API), profile colour + defaults saved to the real Supabase user and applied locally.
- 2026-11-18 (owner: "HQ: a separate Users section, how many new users, all info"). ADDED HQ tab Users
  (components/admin/AdminUsers.tsx, /api/admin/users, migration 038 APPLIED): totals (new today / 7 / 30 days, logged in
  today, active this week, paying, Google vs email, unconfirmed), filters, search, and per user: name, avatar, email,
  age (from DoB), sign-in method, joined, last login, plan (team), sends, paid, last vault sync. Verified with mocked
  data in Playwright; counts checked against auth.users in SQL.
- 2026-11-18 (owner: Google's window showed "continue to ntnfdvmzylxenjqwdsnp.supabase.co"; no paid custom domain).
  FIX: /login uses Google Identity Services on orbitransfer.com (app/login/GoogleButton.tsx) → ID token →
  auth.signInWithIdToken with a sha256 nonce; the old Supabase redirect stays as a fallback if Google's script fails.
- 2026-11-18 (owner: "login/sign-up inside the app too, so a user's things can be seen and managed from another device").
  ADDED components/AccountChip (Classic top bar icon + nav, Work bar, phone menu row) and the account vault:
  lib/vault.ts + lib/vault-merge.ts (tested) sync owner keys (orbit:own:*), notes (orbit:bubbles), tasks (orbit:tasks),
  trash/archive (orbit:trash), name and non-anonymous spaces; /api/account/vault seals it (AES-GCM, key per user from
  ORBIT_SECRET; migration 037 APPLIED); /api/spaces/[slug]/handoff gives a new device its own space pass from a pass
  in the vault (never anonymous spaces). Sync: on login, every 60 s, on tab hide; "orbi:vault" event refreshes spaces.
- 2026-11-18 (owner: "after login/sign-up show a profile: name, DoB; make sure they can log in again"). ADDED profile
  step on /account (name + date of birth, 13+; stored in Supabase Auth user_metadata; Google's full_name prefilled),
  shown right after a first login/sign-up, then on to ?next=; "Edit profile" any time; HQ Accounts shows the name
  (migration 036 APPLIED). Verified against the LIVE Supabase Auth with test user orbi-qa-test@example.com (Playwright):
  login → profile → save → log out (session gone) → log in again → profile shown, reload keeps the session, wrong
  password → "Invalid login credentials". OPEN: owner to delete that test user (SQL editor; MCP hangs on delete).
- 2026-11-18 (owner: "accounts + Paddle + real Pro/Business features, no coming soon"). BUILT:
  accounts (Supabase Auth: email+password, email link, Google; /login, /account; lib/auth.ts lazy client), Paddle Billing
  (lib/paddle.ts, /api/paddle/{config,webhook,portal}, lib/checkout.ts overlay with customData.uid; signature tested),
  plans (lib/plans.ts: Pro 100 GB / 7 days / 200 GB quota; Business 250 GB / 30 days / 1 TB team pool, seats by email),
  enforcement (/api/transfers: size + life by plan, orbit_send_open quota; store/finalize: orbit_send_live sets the long
  life once the copy is saved; name tag l=<min>; sync.ts accepts long lives; formatClock days), history + team
  (/api/account/{history,team}, account page), HQ Payments tab (/api/admin/payments). Migrations 034, 035 APPLIED.
  Upgrade page: only built features, buy buttons, 14-day refund link in cards; unbuilt ideas moved to roadmap.
  Verified: SQL logic in a rolled-back txn (plan_now, seats, lapse, download trigger), unit tests (83), local build,
  Playwright (cards, signed-out buy → login, account redirect, free chips unchanged, simulated Pro session → 1h…7d).
  NOT verified (needs owner keys): real Paddle checkout/webhook, Google/email login against Supabase settings, a real
  long-life upload end to end. OWNER TODO: Supabase Auth URL config + Google provider + SMTP; Vercel env PADDLE_*.
- 2026-11-18 (owner: Paddle domain review needs a refund policy). ADDED /refunds (14-day refund, Paddle as merchant of record),
  linked in SiteChrome footer + menu, Void footer, Terms, sitemap. Terms: "Who we are" (seller name) + "Paid plans" (Paddle reseller line).
  Verified: local build, /refunds 200, links present (Playwright). OPEN: Paddle checkout + webhook + HQ Payments not built; Pro/Business
  features still "soon" (PRO_FOR_ALL=true) — reviewers may want buyable plans. A live Paddle API key was pasted in chat: owner should revoke it.
- 2026-11-17 (owner: "the cancel × doesn't work and doesn't disappear instantly"). Root cause: the ball's button captures
  the pointer for dragging, so the click reported the button, never the × (OrbView). And a cancel waited on the network
  (storeCopy end, the kept copy, an awaited DELETE) before the ball/card went. FIX: × handled on pointerdown; Void
  cancelUp removes the card/ball at once and tells everyone (applySync + beam gone), then removeLater() deletes on the
  server in the background, retried (also on "online"); lib/transfer.ts ends an aborted launch at once (also when cancelled
  before the first byte, which used to start the upload anyway) and a launch cancelled while being placed is removed.
- 2026-11-17 (owner: "WhatsApp sends the same file 15× faster; Full speed looks the same as Gentle"). Evidence (geo_events):
  IN upload 127 MB took 397 s = 0.32 MB/s while the SAME file downloaded in IN at 15.7 MB/s (through the live/ edge);
  ES uploads 10–12 MB/s. Root cause: downloads read via the edge worker next to the reader, uploads PUT straight to the
  R2 S3 endpoint in Western Europe across the whole internet path. FIX: live/ worker PUT /u?s=<signed part link> relays
  the part from the nearest Cloudflare location (only this bucket's f/<id> signed links; R2 still checks the signature);
  lib/cloud.ts put() goes via the edge, falls back to direct after 2 edge failures. Also: Full speed is the default
  (lib/net.ts; a stored "gentle" pick is kept), 6 lanes calm / 2 busy / 1 only after real failures, no breather unless
  parts failed, 8 download lanes. SaveGuard widget removed (owner: it overlapped): "saving online % · speed · others see it once saved" sits in the sending card itself (LaunchDock, ResumeUploads).
  Tests: net.test.ts (full default 8 lanes, gentle 6/3). OPEN: measure a real India upload after deploy.
Severity: C critical · H high · M medium · L low. Status: FIXED (verified how) · OPEN · RISK (to verify).
- 2026-11-02 DONE (owner ask) — HQ "From" filter now covers everything and defaults to TODAY.
  - Default: HQ opens on today (savedSince → today midnight; an explicit "All time" stores the sentinel "all" so it
    sticks, otherwise reopening defaults to today). First overview call carries ?since=<today>.
  - Spaces were fetched from their own endpoint and never filtered — now filtered client-side by each space's `at`
    (creation time): the Spaces tile, panel and expanded table show only spaces created in the window (AdminApp spaceList).
    Objects, activity, countries, cities, anonymous, pins already filter server-side (orbit_admin_overview_since / route).
  - SinceBar: day-oriented quick spans (Today · Last hour · 7 days · 30 days · All time) with the active one lit; the
    datetime picker still allows any exact instant. Phone: 44–46 px tap targets, chips in a wrap grid, full-width date box.
  - Verified Playwright: default load uses ?since=today, Today chip active, date box = today; Spaces shows only today's by
    default and both after All time; phone chip 44 px / date 46 px. npm run check green.
  - NOTE (open): HQ "Void" tab still shows only what is alive right now (ephemeral), so it is not day-filtered; say so if asked.
- 2026-11-02 DONE (owner ask) — HQ Preview: Objects (side panel + full list) have a Preview button. Open objects open
  at once; passcode objects ask for the object's passcode (zero-knowledge: the server never has it, so there is no way
  around typing it — owner chose this over key escrow). Decrypted in the admin's browser only (components/admin/AdminPeek.tsx):
  image, video, audio, PDF, text/links (HTML/SVG shown as text, never run), anything else → Save. Up to 1.5 GB.
  Server: GET/POST /api/admin/transfers/[id]/peek (admin cookie only) → orbit_admin_peek (migration 033, APPLIED):
  counts nothing, a wrong passcode never adds to `failed` (can't lock it for receivers), download limits ignored.
  Limits: device-only objects (no stored copy) and open objects in anonymous spaces (space key) can't be previewed.
  2026-11-02: no size cap any more (owner: "any file size can preview but in chunks"). Each decrypted chunk streams
  into a Blob the browser backs on disk (TransformStream backpressure), so the whole file is never in memory at once;
  the 1.5 GB in-memory cap is gone. Verified Playwright: a 40 MB file (5 chunks) previews to a full-size blob: URL.
  2026-11-02: plays/streams as it loads (owner: "preview should be simultaneous as it loads"). A service worker
  (public/hqpeek-sw.js, scoped /admin, registered only by HQ) decrypts the stored copy on the fly and serves
  /hqpeek/<id> with Range, so <video>/<audio>/<img>/<iframe> stream and seek while loading. Key stays in the browser
  (postMessaged to the SW); nothing sent anywhere new. Falls back to decrypt-then-show blob when there's no SW or a
  browser won't route media through it (AdminPeek retryBlob on media onError). Verified Playwright: 46-chunk video
  played after 20 chunks (not all); img/video/text all render via the SW; text <script> stays inert.
  Verified: npm run check; real route answers 401 without the admin cookie; next dev + Playwright with real AES-GCM
  ciphertext and mocked API: wrong code → "Wrong passcode", PNG 400x300 shown, MP4 (2 chunks, no mime) plays 320x240
  3 s, open text shown with <script> as text, 1440 + 390 px. OPEN: try on prod with a real object (needs admin login).
- 2026-10-27 (C, owner: "opening Orbi makes the WHOLE computer's internet stop, other browsers too", desktop)
  - FIXED? Prime suspect: desktops with location allowed ran watchPosition (maximumAge 60 s) → Chrome on Windows asks
    for a fresh Wi-Fi position about every minute → each is a full Wi-Fi channel scan → the radio leaves its channel →
    machine-wide stalls/drops. Now (lib/where.ts follow): computers never watch; one cached position (maximumAge 30 min)
    every 30 min; locate() uses 30 min cache on computers; fix kept 40 min for the heartbeat. Phones unchanged.
    Verified Playwright 15 s: desktop 1 getCurrentPosition, 0 watchPosition; iPhone UA 1 watch.
  - Also: upload duty-cycle pause is back whenever the line is choking (lib/cloud.ts breather; was only after failures).
  - OPEN: owner to confirm on the real PC. Quick test: location switch off (pin menu) → if the internet no longer dies,
    the scan was it; if it still dies, next suspects: resumed outbox uploads on open (lib/outbox.ts), P2P serving.
- 2026-10-27 (owner: "internet disconnects / slow / Failed to fetch while I work in a space"; location pin can't be turned off)
  - FIXED? (H) Line choking. Root cause found in code (not reproduced on the owner's line): background preview downloads
    (lib/peek.ts) took files up to 100 MB in a space, 3 at a time, 300 MB/10 min, with NO round-trip watch (only uploads
    ran the RTT probe), so a space full of files filled the downlink → router queue full → other pages / API calls time
    out ("Failed to fetch"), Windows flips connectivity. And uploads kept 2 parallel 8 MB parts even when the probe said
    the line was choking. Now: guesses run the RTT watch and are called off the moment it climbs (then rest 3 min); space
    guesses ≤30 MB, 2 lanes, 150 MB/10 min; uploads drop to 1 part while busy (4 when calm, unchanged). OPEN: confirm on
    the owner's real Wi-Fi.
  - DONE Location pin opens a menu with an on/off switch. Off = `orbit:loc-off` (lib/where.ts locOff/setLocOff): GPS
    forgotten, no follow, no auto-locate or ask on load, Nearby falls back to Open. On = asks the browser again.
    Verified Playwright: on → off → reload stays off → on.
  - DONE Task hover card now sits outside the panel (under the row tools on the right). Verified Playwright.
- 2026-10-27 task panel (owner, screenshots): DONE name on its own line, task text under it, both wrap in full (no "…");
  a task without a name shows its line as the title (TaskBoard hasLabel, .tb-title/.tb-text). Upload pill → small "+".
  Header: no "MO's tasks" name any more (owner). Icons: Archive → eye-off ("Hide tasks"), Arrange → gantt-chart lanes icon. Panel compact + wider (384 px):
  shorter rows, Work header no longer reserves 112 px (name "MO's tasks" was cut to "MO'…"), phone rows hide their tools
  until tapped. Lanes (Arranged, spaces only) capped at 68 px (was up to 150 px → the tall empty row); balls now size by
  the real gap between lanes (Void grid k). Verified: npm run check, next dev + Playwright 1440 and 390 (map view).
  Then (owner): a row shows only name + task; its edge is tinted with its balls' colour (first wired sender, else the
  writer); hovering pops a card above it (who posted / assigned to whom, step, "X sent N", time left); phones show the
  same line with the row tools when a task is tapped. Verified Playwright 1440 hover + 390 tap.
  RISK: Arranged lanes inside a real space not checked in a browser (needs a space; mock can't enter one).
- 2026-10-27 big pass (owner report: uploads stuck "uploading", other countries never see files, slow, "0%" on
  download, extra "Landed" step, void freezes when a card opens). Commit on claude/focused-newton-dsxsd0 → live branch.
  - FIXED (C) Uploads stuck forever. Evidence: zecsa2 (Mumbai, 20 MB) "uploading" for 1 h in the DB, nothing failed.
    Root cause: the stored copy went up as ONE XHR PUT with no stall timeout (≤32 MB files were a single request) and
    no timeout on /store calls; a half-open connection hung it for good. Fix (lib/cloud.ts): PUT stall watchdog (30 s
    without progress → network error → retried), 25 s timeout on every /store call, 20 s on the CORS probe; parts are
    8 MB now (lib/limits.ts PART_CHUNKS 1, was 4) so a 20 MB file is 3 parallel parts; pages send `pc`, the server
    signs parts for that layout (old tabs without pc keep 4: no corruption across the deploy; resume records keep pc).
    Tests: limits.test.ts. OPEN: real far-away (India) upload not measured from here.
  - FIXED (H) Uploads slow. Desktops ran 1–2 parts with a pause after each whenever the RTT probe rose (it always
    rises under upload). Now (lib/net.ts) 4 lanes, 2 when busy/serving, 1 + pauses only after real part failures in
    the last 2 min (netShaky). Copying the file into IndexedDB (outbox) now runs beside the upload, not before it.
    resumeOutbox skips a copy this page is already uploading (copying()) — "back online" mid-send started a 2nd upload.
  - FIXED (H) "Other countries can't see files": same root cause as above (invisible until stored) + nothing shown
    meanwhile. FLY_TO_OTHERS back on: others see an "arriving NN%" ball at once (not openable; a tap opens it when it
    lands; fades 45 s after its sender goes quiet, so no dead balls). The public list itself is worldwide (checked SQL).
  - FIXED (H) Download "0% for 10 s": progress only moved per decrypted 8 MB chunk and stored ranges were read whole.
    Now ranges stream with byte counts (cloud.ts readAll/onBytes) and decrypt reports arriving bytes (crypto.ts);
    the edge's first range has a 12 s header timeout before falling back to the bucket. Test: progress.test.ts.
  - DONE (owner) One-click download: no "Landed" screen (same card, "✓ Downloaded · in Downloads", Download again);
    a file already fetched in the background is saved INSIDE the tap (measured 180 ms click→download, Chromium), then
    counted. Phones: only iPhone/iPad still get the "Save" step (iOS drops saves outside a tap); Android saves directly.
  - DONE (owner) Passcode-locked files: no preview anywhere (button, double-click, viewer). Verified in Chromium.
  - DONE (owner) Preview picture = button: pointer + lit border on hover, click opens the preview; a tile when there's
    no picture. Verified (border 0.16→0.5 alpha, cursor pointer).
  - DONE (owner) Notepad: notes and bubbles get an expand button → components/Notepad.tsx (full text, links/emails/
    phones/codes detected + clickable, Copy all, Select all, list of what was found). Verified desktop + iPhone size.
  - DONE (owner) Background download for live viewers (lib/peek.ts): open files ≤25 MB (8 MB low devices; spaces 100 MB)
    newest arrivals first, cap 300 MB / 10 min per tab, visible tab + idle line + not data-saver only.
  - FIXED (H) Void freezes with a card open. Measured: 54 fps → 7–9 fps with a card open. Cause: the full-screen
    .scrim backdrop-filter blur re-rendered every frame over the moving void. Removed (darker scrim); now 48 fps.
    Also `.orb:focus-visible` paused the ball, and closing a card hands focus back to it → that ball stopped moving.
  - DONE (owner) HQ: with "From"/1 h the globe routes are exactly those since then (were per-day route_daily). Each
    route/pin shows times: uploaded at + upload took, downloaded at + took, upload→download gap, pins first/last,
    devices registered/last seen, GPS time; object list shows started / in orbit / each download. Migration 032
    (orbit_admin_pins, geo_events.ms, orbit_received p_ms, finalize records ms).
  - DONE (owner) HQ Analytics page /admin/analytics: per UTC day visitors, new devices, uploaders, downloaders, visits,
    uploads, downloads, data, GPS, peak live, median upload/download time; range/custom dates/country/by day-week-month,
    one unit per chart (People/Activity/Data/Live/Speed), sortable table. Per-device counts start with migration 032.
  - DONE Migration 032 fully applied (owner OK'd): trigger sessions_device_day (as CREATE OR REPLACE TRIGGER), pg_cron
    job orbit-live-sample (*/2), orbit_admin_pins with 'uploads'. Checked: device_days and live_samples fill.
  - RISK: incoming "arriving" balls not re-tested with two live devices here (needs the worker; logic unchanged).
- FIXED 2026-10-25 (C, owner: "if it's visible on someone's phone it must be downloadable") — Objects appeared at
  once and were served from the sender's page until the online copy landed; a sender who closed the tab / locked the
  phone left balls nobody could open. Now (lib/transfer.ts launch): the encrypted copy is saved FIRST, then finalize
  makes it visible (status ready). Other screens no longer get the in-flight "launch" stand-in (FLY_TO_OTHERS=false).
  The file waits in this browser's IndexedDB (lib/outbox.ts, ≤500 MB): page closed mid-upload → the next visit uploads
  it again by itself (resumeOutbox on Void mount / back online) and then shows it (+ pulse). No online storage at all
  (501/507/bucket unreachable) → old direct-only way while the page is open. Anonymous already worked this way.
- DONE 2026-10-25 (H, owner: "make sending work when the sender closes or switches") — Web pages can't upload while a
  phone has them in the background (browser rule). So: (1) SaveGuard bar on top while a copy saves: "Saving online 37%
  · keep Orbi open until ✓", then "✓ Saved online · safe to close" + buzz; coming back after leaving early says it goes
  on. (2) Phones put the online copy first (lib/net.ts: 4 upload lanes, 2 on a busy line, direct sends 1 at a time
  while it saves). OPEN/next: test Chrome Background Fetch for uploads on a real Android; real background = native app.
- FIXED 2026-10-25 (H) — Downloads counted at "Unlocking" (owner screenshot: Lärm.m4a showed 6 downloads while nobody
  had it). orbit_unlock counted before a byte moved. Now unlock → orbit_unlock_check (passcode only, wrong tries still
  lock) and the page calls POST /api/transfers/<id>/received (orbit_received, needs the same auth proof) once the file
  is complete (receive(), and the pre-fetched hand-over in Panels). Objects with a download limit still count at unlock
  so the limit holds. Migration 031 applied.
- FIXED 2026-10-25 (H) — Barcelona ← Hannover, Lärm.m4a (40 MB from Chrome·Android) couldn't be downloaded. Root cause:
  its stored copy never completed (R2 404; the Android tab was frozen in the background), so only the sender's phone
  had it; when that page sleeps neither path answers, and the receiver gave up after one direct try + 3 min. Now
  firstSource retries the direct path every 15 s and watches the stored copy for 30 min; the card says "Sender's phone
  is away · starts by itself when it's back" (new stage "waiting"). Test added (firstsource.test.ts).
  OPEN: sender side on Android still can't upload while its tab is in the background (browser limit).
- DONE 2026-10-25 (M, owner) — Previews for more types: Word (docx/odt), Excel (xlsx/ods), PowerPoint (pptx/odp) as
  text, CSV/TSV as a table, ZIP/APK/EPUB file lists, svg/ico pictures, mkv/3gp video, opus/amr/m4b audio, more code
  files. Parsed on the device (lib/office.ts, fflate + DOMParser), only text put on the page. Verified in Chromium
  with python-docx/openpyxl/python-pptx files. Old binary .doc/.xls/.ppt: no preview (download).
- FIXED 2026-10-24 (M) — HQ "From" filter (owner: too much live info to track daily traffic). Header: date+time picker,
  1 h / Today / Now / All. With a time set, /api/admin/overview?since= calls orbit_admin_overview_since (migration 030,
  applied): devices, new devices, visits, GPS on vs no GPS, uploads/downloads/bytes/views, countries, cities, browsers,
  hourly, visitor/upload/download dots, arcs, feed, exact pins, objects, anonymous places/sessions all count only from
  then; globe routes = History since then. "Online now" and live dots stay live. Kept per browser (localStorage).
  RPC verified in SQL (3 h window: 34 devices, 36 visits, 16 up, 19 down); tsc, eslint, next build clean.
- FIXED 2026-10-24 (H) — Phone Send + Download cards: parts overlapping (owner screenshots). Root cause: .drawer-body
  is a grid inside a fixed-height card and its .col children had min-height 0, so on phones (one column) both rows were
  squeezed into the card height and each column's content spilled over the next. Mobile: grid-auto-rows max-content,
  .col min-height max-content, children flex-shrink 0 → stacked, card scrolls. Measured with Playwright iPhone 13.
- DONE 2026-10-24 (H, owner: auto-download like WhatsApp) — Found: lib/peek.ts already fetched small no-password
  files in the background (≤1 MB in sight, hover ≤100 MB, card open ≤400 MB), but Download IGNORED it and fetched the
  whole file again. Now UnlockPanel.go: after unlock (still counted), a ready peek file is handed over at once
  (autoDownload on desktop, held on phones). Spaces warm up to 50 MB (10 on low devices; worldwide void stays 1 MB;
  guessCap 160 MB/10 min still applies). A download from the card says sync {od} instead of a "pulse" (which made every
  tab worldwide reload its list). + Download waits for a background copy already on its way; not-stored retries
  5/10/20 s (was 60 s); every file type (non-previewable ≤ 50 MB; canPeek needed viewKind before, so .bin/.zip never
  pre-fetched). Measured prod: 1 MB tap→saved 0.44 s (only the counting unlock), was 1.4–2.3 s.
- DONE 2026-10-24 (H, owner: "fix speed for every corner of the earth, free") — Research: (1) R2 Local Uploads (open
  beta, free, no extra cost): uploads land in storage near the SENDER and copy to WEUR in the background, readable at once
  (fast for readers in the sender's region). Needs the OWNER to switch it on: dashboard → R2 → orbi-storage → Settings →
  Local Uploads → Enable (or `wrangler r2 bucket local-uploads enable orbi-storage`); no code change (presigned PUT /
  UploadPart are covered). (2) Cloudflare Realtime TURN (1,000 GB/month free, anycast nearest city): relays the direct
  device-to-device path on networks that block it (offices, campuses, carriers), which today fall back to waiting for
  the stored copy. Code shipped: /api/turn (credentials/generate-ice-servers, ttl 4 h, cached per instance) + p2p.ts
  ice() adds them to STUN. Dormant until the OWNER adds Vercel env CF_TURN_KEY_ID + CF_TURN_KEY_TOKEN (dashboard →
  Realtime → TURN → Create key) and redeploys.
- DONE 2026-10-24 (H, owner: "yes build for free") — Downloads through Cloudflare's edge. live/ worker now also serves
  GET /f/<id>?t=<token> (Range only) from an R2 binding STORE (orbi-storage) and caches each range at the reader's
  location (Cache API, TTL ≤ 3 h / the ticket's end). Auth: site writes ticket k/<id> (x-amz-meta tok = sha256(token),
  exp) on unlock/peek (lib/edge.ts; token = HMAC(ORBIT_SECRET, id), 32 chars; at most one write per file per ~hour per
  instance); the worker checks the ticket on EVERY request, cached or not; removeBlobs deletes k/<id> with f/ and t/ →
  burnt files are never served. Client (cloud.ts openStored): edge first; the worker's own 404 carries
  X-Edge-Missing: 1 (= not uploaded yet); any other edge trouble (no route, 403, 429 over the free 100k/day, network)
  falls back to the signed R2 link. Free: Workers free plan, R2 Class B reads + Cache API free, egress free.
  v2 (measured v1: unlock +0.3–0.7 s from the ticket write; cold miss 1.4–2.7 s vs direct ~0.8 s; hit 0.6 s, 16 MB
  range 1.2 s): ticket written ONCE at launch (api/transfers POST, next/server after()), unlock only computes the link;
  worker: cache.match first; hit → ticket only (memo 30 s per isolate); miss → ticket HEAD and R2 range GET in parallel.
- FIXED 2026-10-24 (H, owner ask: "even 1 MB takes time, make it faster worldwide") — Measured on prod (2 browsers):
  1 MB click→saved 2.26 s = unlock 0.37 s + a separate "is it stored?" ranged read (R2 TTFB 1.2 s) + the data read
  0.4 s; 20 MB 6.3 s (copy still uploading → direct path). R2 bucket orbi-storage is in WEUR, so every round trip from
  Asia/Americas costs 150–300 ms+. Fixes: cloud.ts openStored — the first data range IS the check (one R2 round trip
  less per download; transfer.ts source + anonymous path use it); layout preconnects to the R2 host on page load
  (DNS+TLS done before the tap); transfer.ts keyFor/warmKey — a no-password object's key is derived when its card
  opens (UnlockPanel), not after Download. Unlock still counts on the tap (it increments downloads). Remaining limit:
  one bucket in Europe; a Worker/edge cache in front of R2 or a second bucket per region is the next step (owner call).
- DONE 2026-10-24 (M, owner ask: "uploads only show after a reload") — Measured on prod first (2 browsers, Playwright):
  a far device's upload DOES arrive live (launch + landed over the worker's r/void in < 2.5 s) and after a 40 s offline
  drop the list catches up < 2.5 s after the line returns. What did NOT move live: downloads and viewers/views (they
  only reached others with the next list, up to 60 s). Now: a finished download says sync {od:[id]}; opening / closing a
  file says {ov}/{ox} (+{vw} on this device's first look); every screen bumps downloads / views / watchers in place
  (applySync), no list reload; the minute list still settles drift. If the owner still sees a stuck screen, get the
  device + browser + whether the tab was in the background (iOS freezes background tabs).
- DONE 2026-10-23 (H, owner ask) — Anonymous mode rebuilt simple (AnonCard = one black "portal" card, readable sans,
  squircle shapes). Home: Burns after 5–30 + three choices: Look around (open void as a ghost) · Create a space (code made
  up: 4 chars, caps + digits; PASSCODE REQUIRED, 6+) · Find a space (type code → "K7QX is live" via /api/anon-find →
  passcode → in). Inside a space: the code as 4 big tiles, Copy code / Share (text with the code, never the key link),
  Leave space, Exit anonymous. Passcode-less anonymous spaces are gone everywhere: card, Spaces → Create (required now),
  mobile menu (opens the card), and the SERVER (/api/spaces anon without a name → 400). RELEASE bumped so old tabs reload.
  Old #j=…&k=… links still join (join mode). Anonymous theme: terminal mono + "> " / "$" marks replaced by the site sans.
- FIXED 2026-10-23 (M) — Anonymous void layout (owner's iPhone: the hat sat on the seal's "ANON-XXXX · BURNS IN" label;
  on others the label hid under the bar). Root cause: AnonSeal measured the bar once, too early (28 px vs 62 px real), and
  the hat block was centred on its own with a tall list. Now AnonSeal re-measures (rAF for 2 s, every size change, lowest
  visible part of the bar) and shares --seal-top; .ghost-mid sits at max(50% − 90px, seal-top + 44px); the explainer list
  is gone (one line). Black portal: no grey tint / 100vmax shadow sliding over the fixed sky when the page scrolls.
  Verified iPhone 13 emulation: label at 76 px under a 62 px bar, hat at 226 px.
- DONE 2026-10-23 (M, owner ask) — Admin page switcher (HQ · Spaces, components/admin/Pages.tsx) and /admin/spaces
  (AdminSpaces.tsx, every 10 s): per space (30 d) live members, members, objects in it now + size, flowed all-time (files,
  bytes up, downloads, bytes out, notes, tasks), made / burnt / last seen; Anonymous tab (each session: alias, live mm:ss
  or how it ended, length, start UTC, the space codes it made + their totals, place); History tab (30-day bars + table).
  DB: migration 029 (space_members.seen_at stamped by /enter, which members call every ~15 s → live = 90 s;
  private.space_stats counted by exception-safe triggers on transfers/bubbles/tasks; orbit_admin_spaces). NOTE: the
  Supabase MCP apply_migration hung on CREATE TRIGGER twice (no locks seen); the triggers and orbit_admin_spaces were
  applied with execute_sql + lock_timeout instead. The file holds all of it.
- DONE 2026-10-23 (L, owner ask) — Phone top bar: the Anonymous (incognito) button now sits beside the location pin
  (Void m-bar, `anonOffButton("m-ic")`; while anonymous the pin's place already shows the on-badge). Verified iPhone 13.
- DONE 2026-10-23 (M, owner ask) — Public void opens FULL SIZE, glass edge only when zoomed out. Before: the world was
  window-sized (vw × max(620,vh)) then shrunk into the free band, so the edge always showed and phones got a small box.
  Now (Void map memo) the public void's base size = the free screen (window minus MAP_BAND), so the opening view is k=1
  and fills it exactly; MapWorld shows the glass (`.world.glass-on`, lenses) only below GLASS_K 0.97: zoomed out by hand
  or because many files grew the world. Spaces/archive keep the old sizing. Verified locally: desk 1440×900 + iPhone 13,
  default k=1 no edge, zoomed out k=0.55 edge shown. (`.glass` is a site-wide class: don't reuse it.)
- DONE 2026-10-23 (H, owner ask: privacy) — Globe removed from the public site. "Pick my area on the map" button gone
  (LocationBlocked now only says how to unblock + Try again); EarthView.tsx and the public `/api/world` route deleted
  (it served every area's live counts worldwide = where other people share). `orbit_world` stays secret-gated in the DB;
  the admin Earth (admin/Earth.tsx) is untouched. Areas picked earlier (lib/where pickArea) still work. Local: /api/world 404.
- DONE 2026-10-23 (L, owner ask) — Public void edge = clear glass pane (owner's reference image), no fill. MapWorld
  `framed` (public void only) renders `GlassEdge` SVG: faint hairline all round; light only on top-right + bottom-left: a
  crisp bright line plus a crescent stacked from 8 faint layers (inner curve wider than the outer), so it fades inward and
  its tips melt into the hairline (no hard edge); 2 rainbow glints on top/bottom edges; `.world.framed::after` = soft inner
  glow masked to the two lit corners. All sizes ÷ zoom. Verified locally (Chromium 2x).
  + Corners bend the background like real glass (owner ask): MapWorld `GlassLenses` = four 110 px patches in screen space
  just behind `.world` (a backdrop-filter INSIDE the scaled world sees nothing: verified), `backdrop-filter: url(#lens)`
  with a displacement map drawn once per corner (lensMap) + slight RGB split. Follows the corners, glides with
  `.world.glide`. Off on low-perf devices and where url() backdrop filters don't exist (Safari/Firefox: plain rim).
  NOTE: SVG filter primitives must be direct children of <filter> (a <g> silently breaks the chain).
- FIXED 2026-10-23 (H) — Downloads slow / stuck on "Unlocking" (owner: 4 MB took ages). Measured live (2 browsers, private
  space, 4 MB): unlock 0.36 s, stored copy not finished at the one check (404) → tied to the direct path → ~4 s handshake
  (new Supabase channel + ICE gather + answer) before bytes; on networks that block direct connections (STUN only, no
  TURN) up to ~35 s, then a 3 s-poll wait. Fixes: transfer.ts firstSource races the direct path and the stored copy
  (polled every 1 s for 30 s, then 3 s) — first ready serves, the loser is hung up; unlock/peek have a 12 s timeout +
  one retry (no endless "Unlocking"); net.ts: a live device-to-device send goes before stored-copy upload parts, which
  drop to 1 at a time while anyone is served (big files: the receiver gets the line). Unit tests: firstsource, net.
  OPEN: P2P signalling still opens a fresh Supabase channel per download (~1–3 s); no TURN relay (blocked networks
  rely on the stored copy). Big files are bound by the sender's upload speed (physics, not code).
- FIXED 2026-10-23 (M) — Open <select> lists were white with white text (HQ: Countries, Objects, Activity…): the page
  never said it was dark, so native controls used the light scheme while inheriting white text. :root color-scheme:
  dark (Work light keeps its own) + dark <option>s. Verified computed styles on all 12 HQ selects, desktop + phone.
- DONE 2026-10-23 (owner ask) — Anonymous spaces with a NAME + PASSCODE: the 4-character name is the slug's own 4
  (anon-NAME+4, unique among live anonymous spaces; knocking still works). The passcode never leaves the browser:
  PBKDF2-SHA256 (310k, salted with the name) gives the join code the server checks (passHash) and, separately, the
  content key (server never gets it). lib/space.ts createAnonPassSpace / joinAnonByName / passKeys (unit-tested);
  POST /api/spaces {anon, name}; GET /api/anon-find?name= (migration 028 orbit_anon_find, applied + grants checked);
  join reuses /api/spaces/[slug]/join and its wrong-passcode limits. UI: passcode field in the anonymous card, the gate
  and Spaces → Create; Spaces → Browse takes name + passcode (empty passcode = knock). Passcode min 6 (the key comes
  from it). Browser-tested with a mocked server (create → name shown; wrong pass refused; right pass → in the space).
  RISK: a weak passcode can be guessed offline by whoever holds the server's hash (same as any passcode).
- DONE 2026-10-23 (owner ask) — Anonymous screens read as a terminal: JetBrains Mono at normal width, sentence case,
  calm buttons, green prompt; every card/drawer while anonymous, the void's words, the space title (html:not(#_) beats
  Work). Plain "what anonymous means" lines under "You've gone anonymous" — only true claims. The owner asked for
  "location shuffles every second / routed through many IPs": NOT written, Orbi doesn't do that (that's Tor).
- FIXED 2026-10-23 (L) — React dev warning "getServerSnapshot should be cached": lib/trash.ts returned a new [] per call.
- **2026-10-23 Space join: a taken name no longer blocks entry (owner ask).** Join used to answer 409 "is taken". Now `uniqueHandle` (src/lib/spaces.ts, tested) adds the next number at the end ("Mohit" → "Mohit 2"); the same device keeps its name. Also removed the card/box behind member avatars in Work (work.css `.room-crew`). Verified: unit test, prod build + Playwright (no background/border), live API after deploy.
- **2026-10-21 Bubble life 30 min default, up to 8 h (owner ask).** Was fixed at 15 min (server fallback 15, allowed 5–30). Now `BUBBLE_LIVES` in `src/lib/limits.ts` (30 min, 1/2/4/8 h) is the one list for the composer picker ("Stays for"), `postBubble`, the API check and the ring. Hidden in a named space (bubble lives with the space). Copy updated (About, Upgrade). Verified: prod build + Playwright 1440/390, picker shows, note text follows the pick, POST sends life=480. DB `orbit_bubble_add` takes any int life (no migration).
- FIXED 2026-10-21 (QA pass, not deployed yet) — (H) /fr /ar /ru SEO said 2 GB → 20 (lib/seo.test.ts checks every
  language against limits.ts). (H) About/privacy/toasts/LocationAsk/AnonCard/WorkBar said the void is local ("the
  eight around it", "around you", geohash chip "⊕ DPHG") → worldwide Open void + Nearby (own area) + Wi-Fi (network);
  About §05 + Fig. 4 redrawn; "another area" pill and the look-elsewhere Earth path removed (meaningless worldwide);
  NEARBY tag on same-network orbs → WI-FI. (H) dialogs: lib/dialog.ts (one stack: focus in, Tab trap, Escape for
  the top card only, focus back to the trigger) used by Pop, Drawer, phone menu, Viewer; Escape closes the New task box
  and the Send menu; the New task box hides under any card (html.card-open). (M) html[lang] follows /fr… (boot script
  + VoidShell); dir=rtl stays on the Arabic guide only (the English app chrome must not mirror). (M) app/not-found.tsx.
  (M) anonymous message lifted above the orbs (slim plate when things float); Classic EXIT pill white. (M) Work phone:
  tabs no wrap, title fits, no stray Bubble FAB, Switch to Classic in ☰ ≤480; touch phones show only the fit button
  (pinch zooms) so the +/− row no longer covers labels. (M) Work light --w-text-3 #6b6b72 (≥4.5:1), k-other file glyph
  grey (was white on white); ghost captions #8a8a8a 10.5px, "30 MIN" caption above the Bubble button. (M) Share
  aria-label, /admin password label, orb :focus-visible ring. (L) lifetime copy true (files 30 min, tasks/spaces 8 h);
  Nearby count only once placed (GPS or picked; lib/scope countArea, tested); "Burns after" kept in Work; Text dialog
  "Send text or a link"/"Text"; Container "groups with what you send"; /admin asks GET /api/admin/login before the
  overview (no 401). Verified: npm run check (56 tests), next build, Playwright on next start with mocked /api at
  1440×900 + 390×844, Classic + Work dark/light (screens in /tmp/claude-0/qa-fix/). RISK: on phones orbs can still sit
  under the top bar at the opening view (OPEN_K zoom floor beats the band); real screen-reader pass not done.
- VERIFIED 2026-10-21 — two-device E2E on production (Playwright, 2–3 contexts, 0 reloads): public file 1.2 s, note 2 s,
  task 1.6 s, deletes 0.7–2.4 s; open + private spaces join from another area (Tokyo GPS vs Ohio IP), live 1–3 s, no leak
  to the public void; Work↔Classic across devices; offline 10 s → appears 30–500 ms after reconnect. Membership code has no
  IP/area/country check (spaces.ts member/search, join route).
- FIXED 2026-10-21 (M) — a new space wasn't findable for up to 60 s (per-instance search cache) → search looks again on a
  miss; a "no such space" is cached 3 s, not 60. (L) wrong-passcode lockout was per network (one VPN exit / office locked
  everyone) → 8 per device + 40 per network.
- FIXED 2026-10-21 (H, scale) — worldwide void load: card views no longer pulse every tab into a full list reload;
  /api/transfers/net asked at most every 30 s; list GET no longer waits on reap(); list s-maxage 2 / swr 20; thumbs
  CDN-cached (s-maxage); previews pre-warm only files ≤ 1 MB; heartbeat every 120 s and only from visible tabs; Worker
  passes on only launch/landed/gone/sync/pulse/invite; HQ Void beamed deletes to the old region rooms → now r/void.
  Verified: npm run check. OPEN (from the perf review): Worker sharding + per-IP socket caps, Supabase Realtime for P2P
  signalling (~200 connections free), Cloudflare Workers Paid before launch, list SQL counters, bundle (supabase-js 184 KB).
- FIXED 2026-10-21 (H) — deployed d60d56d after the owner started the Vercel Pro trial (/api/version = r-2026-10-21-workspace-only-spaces); owner set Vercel Ignored Build Step = "Only build production" for every branch. Was: production stuck on r-2026-10-21-world-void: Vercel refused 209d25a ("Deployment rate limited —
  retry in 24 hours", seen via `gh api .../commits/209d25a/statuses`). Cause: every agent branch + notes commit built
  (Hobby ≈100 builds/day). Fix: vercel.json ignoreCommand → scripts/vercel-ignore.sh (live branch + site code only;
  checked locally for: other branch → skip, code change → build, notes-only → skip). Pending: a push after the limit
  resets (~2026-10-22 10:15 UTC) or the owner starting the Pro trial, then Redeploy.
- DONE 2026-10-21 — Spaces: "Flexible / Workspace only" when creating (SpaceMeta.work, sealed meta, no migration). A
  Workspace-only space always opens in Work; switching to Classic steps out of it (parked) and the bar shows "Switch to
  <space> ▾"; the same control lists every space this browser is still in ("Your spaces"), one tap to enter; a space's
  close time (room.ends) rides on the saved pass and it leaves the list by itself when it closes. Verified: Playwright on a
  prod build (open in Work, step out to Classic, menu lists both, enter a flexible one in Classic, pick the Work-only one →
  Work + inside it). RISK: the parked space isn't remembered across a reload (it shows in "Your spaces" instead).
- FIXED 2026-10-21 (H) — Uploads invisible on the owner's other device: (1) the public void was local, and the devices sat
  in different IP areas (Barcelona vs Hillsboro US, a VPN/company network) → "Open void" is now worldwide (no ?a= list,
  one live room r/void / orbit-void; the area stays on items for the Nearby filter + HQ). (2) a launch could hang at
  "Locking" forever: the preview-picture POST had no timeout and blocked finalize → now fire-and-forget with 15 s timeout.
  Verified: npm run check; production list without ?a= returns items from all areas (curl). RISK: one global room's
  load (Cloudflare DO) as traffic grows; the stashed full design (git stash "WIP world void step1") adds server-sent beams.
- FIXED 2026-10-20 (M) — Anonymous frame (AnonSeal) shrank while scrolling and never came back: its top was the fixed
  navbar's bottom + scrollY, re-measured on every navbar resize (it turns compact on scroll), kept with a running max.
  Now: the bar's bottom as measured while full size (not compact) minus the layer's page offset. Verified: frame top
  70/80 px at start, after scrolling 2000 px and back up (1900 px and 390 px wide). No other code mixes scrollY with
  fixed-element positions (searched).
- FIXED 2026-10-20 (M) — Fixed width breakpoints can't know how wide the bar's contents are (counts, Mine, online
  number): at 1366–1680 the inline Open void/Nearby/Wi-Fi buttons slid under Filter. The Classic bar now measures itself
  (lib/fold.ts, unit-tested; data-fold 0–3 in Void.tsx) and folds only as far as needed: small labels + "How it works"
  → ☰, then the links → ☰, then the buttons to a 2nd row; --scope-h = the measured extra height. The buttons sit inline
  next to the links, each with its own border. Removed dead `.m-scope` rules (old phone toggle) that collided.
  Verified: overlap checker 0 issues at 25 sizes 320–1920 with counts/Mine and without, Classic + Work.
- DONE 2026-10-20 (owner ask) — "Everything" was meaningless: the void's choices are now buttons in the navbar (Classic: a
  row inside the bar; Work: the tabs), not in Filter: Open void (area + 8 around) · Nearby (your own area; asks for
  location, stays on Open void if refused, shows the blocked card) · Wi-Fi (same network) · Mine. Filter keeps file
  types only ("All files"). Migration 027 (applied, verified): private.pub returns `area` (null when anonymous).
  inScope unit-tested; browser-tested with mocked items: Open 3 / Nearby 1 / Wi-Fi 1, deny path, Classic+Work, 1440+390.
  Everything placed under the Classic bar moves down by the row's height (--scope-h, set with :has).
- DONE 2026-10-20 (owner ask) — Upgrade: same as other links, gold glass only on hover, no glow (Classic + Work).
- FIXED 2026-10-20 (M) — Navbar items slid under each other at 721–1480 px (Classic) and 721–1100 px + short landscape
  (Work): both bars were a `1fr auto 1fr` grid whose side columns overflow into the centre. Classic: links centre in the
  free room at 1201–1480, fold into ☰ (MobileMenu) at 721–1200 and short landscape. Work: All/Nearby/Mine float under
  the bar there (as on phones); ≤360 px Switch to Classic lives in ☰. Verified with an overlap checker (every header
  control vs every other + off-screen + sideways scroll) at 20 sizes 320–1920, portrait/landscape, both looks: 0 overlaps.
- DONE 2026-10-20 (owner ask) — Nav links are liquid-glass buttons that lift (translate −2px, scale 1.06, shadow) on
  hover; Upgrade is gold glass with a rocket icon (Classic nav, Work bar, menu card).
- FIXED 2026-10-20 (M) — "N in orbit" chip sat on the Bubble button (dock bottom 24px vs button 40–92px; Work 18 vs
  22–66). The dock now starts above the button at every breakpoint. Verified in browser: desktop, 390px, Work.
- DONE 2026-10-20 (owner ask) — Mid-screen "See what's right around you · Share location · Create your space" strip
  removed (both live in the navbar). The location popup shows once per browser every 2 days (lib/where.ts askedRecently,
  unit-tested; marked when shown). NOTE for session 01DHR116: the GPS Nearby void must call shareLocation() when the
  user opens it without location on (today "Nearby" is the same-network filter and needs no location).
- DONE 2026-10-19 (owner ask) — HQ globe pins drawn at 50% (globals.css .gdot*, Earth.tsx circle layers); invisible
  hit area (.gdot::before, `<layer>-hit` circle layers) keeps them hoverable/tappable. New HQ tab "Pins" (admin/pins.ts,
  unit-tested): every globe pin by layer, filter chips, map link. Verified in Playwright, desktop + 390px.
- FIXED 2026-10-19 (M) — On phones every HQ full-screen panel (Pins, Anonymous, Countries…) started under the wrapped
  header (fixed 96px guess). The header's real height now sets --hq-top; .hq-expand starts there. Verified at 390px.
- FIXED 2026-10-19 (M) — A note title saved as the device's name ("24-51 LITTLE NECK REPLY") showed as the sender on notes,
  tasks and files. lib/bubbles.ts looksLikeName (unit-tested): a saved value that isn't a name is dropped on read on every
  device, never saved again; the note box warns. NOTE for session 01DHR116 (owns Void.tsx now): in a space, prefer the
  member handle over bubbleName() for postName / task "me" (Void.tsx ~2355, ~657, ~1334); server already signs with it.
- FIXED 2026-10-19 (H) — Work↔Classic was a full reload (or a router remount): uploads, P2P holds, sockets and previews
  restarted at once and choked home uplinks (Chrome ERR_NETWORK_CHANGED). Now one mounted Void in the (void) route group,
  history-only switch (lib/view.ts). Verified: Playwright 20/20 on a prod build (0 document/RSC requests, no remount, back/
  forward, phones) + re-run after the merge with the other agent's work.
- FIXED 2026-10-19 (H) — New files sometimes never popped up elsewhere: live messages were fire-and-forget, the Worker
  dropped >40 msgs/10 s (incl. landed), half-open sockets went unnoticed. Now: live.ts outbox + 25 s ping/8 s pong watchdog
  + fast reconnect + resync; landed carries the full record (cleanOrb) and repeats at +2/+6 s; Worker exempts must-messages.
  Verified: 44/44 node tests with a fake socket; production Worker delivered 60/60 rapid landed (was 40).
- FIXED 2026-10-19 (M) — Preview warm-up downloaded every open file ≤100 MB from the sender's own uplink, endlessly after
  trims. Now lib/net.ts turns (up/serve/peek) across files; previews only from small stored copies, with cooldowns.
- RISK (M) — governor/peek limits never run on a real slow line; live outbox never run with two real phones.
- FIXED 2026-10-19 (H) — No tests / no CI. Now: Vitest unit tests (`npm test`, src/lib/*.test.ts: container rows,
  knock sealing, clocks/formats, space life, name tags), `npm run check` = tsc + eslint + tests, and
  .github/workflows/check.yml (typecheck, lint, tests, build) on every push. Add a test with every logic fix.
- FIXED 2026-10-19 (H, security) — Notes/tasks in a space were signed with whatever name the browser sent (any member could
  post as anyone; a wrong saved name showed instead of the member name). Server now signs with the member handle in
  bubbles, tasks, tasks/done, tasks/edit. Root cause of the "24-51 LITTLE NECK REPLY" name: an unlabelled name box saved
  any text as the device's name for good → box labelled, locked to the member name inside spaces, not saved from spaces.
- M RISK — Knock (4-letter code → Let in) never run end to end with two real devices (crypto round-trip unit-checked only).
- M RISK — Nearby across areas (migration 024 + per-network live room) not checked with two devices on one Wi-Fi.
- M RISK — 8-hour named spaces (025/026): spaces older than 8 h closed at deploy; file/note/task extension to the close time
  not yet observed on production data.
- M RISK — "+ New container" (rotating sender key) and sender names on public sends not yet seen with real uploads.
- M RISK — Gentle uploads (rest = part time on a busy line) never run on a real slow line (scripts/slow-net-test.cjs exists).
- L OPEN — sendRetry may re-POST /api/transfers after a timeout that actually succeeded → an unfinalized orphan row
  (never listed; expires). Fix: idempotency key on create.
- L OPEN — Dev console: "getServerSnapshot should be cached" from useAnon (lib/anon.ts useSyncExternalStore).
- L OPEN — Supabase MCP hangs on any SQL with `delete` (tooling, not app): hand the owner the SQL to paste.
- FIXED 2026-10-19 — Work (dark) follows the classic Blackboard theme of /about + /upgrade (site.css): #000, chalk ink,
  Archivo titles, Inter text, Chakra chrome, mono labels, hairlines, pill buttons; windows incl. the anonymous card.
  It's the last layer in app/work/work.css; earlier 'studio'/'liquid glass' Work layers above it are overridden.
- FIXED 2026-10-19 (this session, details in git log): Work↔Classic switch without reload (Playwright: 0 reloads);
  dropped live messages after reconnect (refresh + queued beams); launches stuck at "Locking" (20 s per try);
  Nearby empty across areas; container grid 9=3·3·3 / 10=5·5 (rendered); drop zone aligned with Upload (measured);
  Work fonts = classic (computed font checked); smooth wheel zoom (per-frame scale measured); drag top wall = header.

## ⚠ Branches (2026-10-18)
- Production was deployed from `claude/work`; on 2026-10-18 `claude/festive-keller-rln4jk` merged `claude/work` and deployed
  the task update below. **Before deploying from `claude/work` again, merge `origin/claude/festive-keller-rln4jk`**, or these go away:
  task names ("Name¦line"), Submit task + upload into it, orange Upload per task, double-click → route, per-step colours
  ("Name§colour", 9 colours, `STEP_COLORS` in lib/tasks.ts), highlighted Custom step, /work step colours = classic (red cancel),
  Arrange fixed on /work (MapWorld captures the mouse only once a panel moves), lanes level with the task dot, open notes/links
  show their text at once, file tools hover-only on /work, Exit button while anonymous.

## Marketing videos (taken over from the marketing agent on claude/festive-keller-rln4jk)
- Rules, facts, house style, pipeline: `media/VIDEO_PLAYBOOK.md` (copied here from his branch). "New version"/"next" = next story, don't ask.
- DONE 2026-10-18: `media/airport-film/OrbiTransfer-airport.mp4` (79 s) rendered + encoded from his committed source (he stopped before the render).
  Render tips: 4 workers ~1.1 s/frame each, ~25 min; run synth.py AFTER the frames (CPU-starved otherwise).
- His other films (wedding, gym, explainer-3d…) live on `claude/festive-keller-rln4jk` only; not merged into this branch.
- DONE: concert film (Chatterbox voice with feeling). Next story candidates: classroom, office meeting, film set, hospital, train, park photo walk.

## Marketing videos (owner's channel)
- You are also the marketing video creator. Everything lives in `media/VIDEO_PLAYBOOK.md`:
  - THE GOAL: teach how a file reaches nearby phones with no login;
  - the verified facts;
  - the house style: low-poly people and sets, George voice, subtitles;
  - the tools and pipeline (three.js frames, Kokoro voice, `synth.py`, ffmpeg);
  - the film list.
- Newest source to copy: `media/airport-film/source/`.
- Low-poly people samples: `media/people-samples/`.
- "New version" / "next" from the owner = the next story from the playbook list. Don't ask; make it, send the MP4, then commit.

## How to ship (every time)
1. `npx tsc --noEmit` and `npx eslint src` (0 errors). Production build check: copy repo without `node_modules/.next/.git/media/live`
   to a scratch dir, symlink node_modules, run `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:9 NEXT_PUBLIC_SUPABASE_ANON_KEY=x npx next build`.
2. Commit, `git push -u origin claude/festive-keller-rln4jk`.
3. Vercel deploy via MCP `create_deployment` (see CLAUDE.md). Check `get_deployment` until READY, then `get_runtime_errors`.
4. Bump `RELEASE` in `src/app/api/version/route.ts` only when open tabs must reload.
5. Cloudflare Worker (`live/`) redeploys itself on push (Workers Builds, Worker `transfer-instant-cloud-share`).

## Local test harness (no real backend needed)
- Worker: `cd live && npx wrangler dev --port 8787 --ip 127.0.0.1`
- Site: `NEXT_PUBLIC_LIVE_URL=ws://127.0.0.1:8787 NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:9 NEXT_PUBLIC_SUPABASE_ANON_KEY=x ORBIT_SECRET=x npx next dev -p 3100`
- Playwright: `playwright-core` with `executablePath: "/opt/pw-browsers/chromium-1194/chrome-linux/chrome"`; mock `/api/**` with
  `page.route` (GET /api/transfers → `{items,bubbles,tasks,online,now}`, /api/pulse → `{net, area}`), set
  `localStorage["orbit:geo-asked"]="1"` to skip the location card. Two contexts = two devices (live via the local worker).
- The sandbox cannot reach orbitransfer.com or workers.dev directly; use Vercel MCP `web_fetch_vercel_url` for the site.

## Architecture (what exists now)
- `src/components/Void.tsx` main screen. `MapWorld.tsx` = pan/zoom world (drag, wheel, pinch, keys, culling via onRect,
  panel drag via onMoveItem). `lib/map.ts` = random non-overlapping spots + pins (hand-moved, localStorage `orbit:pins`).
- Live sync: `lib/sync.ts` (records over realtime, overlay vs cached list), `lib/live.ts` (Cloudflare rooms, region =
  geohash-3, filter by `a` area). Fallback Supabase Realtime when `NEXT_PUBLIC_LIVE_URL` unset. P2P file signaling still Supabase (`lib/p2p.ts`).
- Areas: `lib/area.ts` (geohash-4 + neighbours), `lib/where.ts` (GPS or IP area), migrations 014/015/016.
- Earth globe: `EarthView.tsx` (MapLibre + OpenFreeMap), only via the 🌍 button now; `/api/world` counts per area.
- Speed: `lib/perf.ts` (`html[data-perf=low]`), `.map-view.moving`, `.world.far`, culling, cheap cables, still stars.
- Previews: `lib/peek.ts` preloads all open files (≤100 MB, low: 25 MB) smallest first; Viewer shows stored thumb at once.

## DONE but NOT DEPLOYED yet (in the last commit with this file — verify, then deploy)
- Zoom-out no longer switches to Earth; you can zoom out further (orbit just shrinks); fit button = default view. (MapWorld)
- Background preloading of every open file + instant thumbnail in preview. (peek.ts, Viewer, Panels, Void)
- File-shaped balls: round lifetime ring hidden, slim life bar under the shape (`.lifebar`, OrbView `shaped`). Fixes the "red arc".
- Low-perf CSS fix: blur only removed inside `.world`; cards keep glass (owner's phone showed see-through, overlapping
  card + dark SEND pill in low mode — that was caused by the old `html[data-perf=low] *` / `.lg` rules, now removed).
  ⚠ Verify on a 390×844 mobile Playwright context with `localStorage["orbit:perf"]="low"`: open a ball (tap) → card must be readable, SEND pill white.
- Bubble edit blink logic in `BubbleBoard.tsx` (`useEditMarks`, `changedWords`): JS done, **CSS missing** (see task B).

## OPEN TASKS (owner's requests, in priority order)
A. DONE: mobile low-perf card verified (390×844, perf=low): readable, SEND pill white. Deployed.
B. DONE: `.bub-edited` chip + `.bub-chg` blink (white→green ×3 in 5 s). Verified in Playwright. Deployed.
C. DONE: `.bub` border-radius 20px on all sides (variants removed). Deployed.
D. DONE + deployed: admin exact live location. Device with location allowed → `where.ts follow()` (watchPosition)
   → pulse sends lat/lon/acc/precise (early pulse on 100 m+ move, max every 15 s) → migration 017 keeps it 10 min
   → `orbit_admin_overview.exact` → pink "Exact (GPS)" markers on the admin globe (tip: label, coords, ±m, age).
   LocationAsk + privacy page now say the exact spot goes to Orbit's own map; others only see the rough area.
H. DONE + deployed (3rd round): balls are always plain round balls in the sender's colour (no file shape, no
   thumbnail; the picture only shows in preview). Bubbles drag from anywhere (not just the name row); phone drags no
   longer jump (drop uses the last move point, `.bub-stack.on-map` touch-action none); phone world ≥ 1.5× widest panel.
I. DONE + deployed: trash (`lib/trash.ts`, `components/Trash.tsx`): dragging any ball, bubble stack or task panel
   shows a big trash zone at the bottom; dropping on it hides it in THIS browser only (localStorage `orbit:trash`).
   Trash button (with count) in the zoom column lists them, Restore / Restore all.
J. DONE + deployed: location blocked/failed → `LocationBlocked` card with iPhone/Android/in-app steps and
   "Pick my area on the map" (Earth in picking mode; zooming in sets `where.ts` how:"pick", IP no longer overrides).
   Cause seen in data: owner's iPhone on mobile data had IP in Madrid while desktop GPS was Barcelona → different areas.
K. DONE + deployed: admin keeps each device's MOST RECENT exact spot after it goes offline. Migration 018 adds
   `exactSeen` to orbit_admin_overview (every device that ever shared GPS, last exact lat/lon, acc, city, last_seen,
   online). Admin layer "Last GPS seen" (dim pink #a0498f) shows the offline ones; "Exact · live" is the online ones.
   LocationAsk + privacy now say the exact spot is KEPT as the most recent location (not only shown live).
L. DONE + deployed (mobile clean pass): drawer/bottom-sheet is now SOLID on phones (#121216, no backdrop blur,
   no sheen/specular; `.drawer,.drawer.lg {...!important}` in the <=720px block) — Android no longer bleeds the void
   through the glass so content stops reading as "scattered". Columns were never actually overlapping (measured).
M. DONE + deployed: landed sends collapse into one "N in orbit" chip (LaunchDock: active cards stay, done ones fold
   into `.dock-hist`, tap to expand list + Clear all). Globe button removed from client map (MapWorld onEarth unset;
   EarthView still used for pick-my-area). Trash renamed to "Archive space" (slate/violet, LuArchive).
N. DONE + deployed: drag/zoom "disappear then reappear" fixed — cull margin is now a full screen (world px) and the
   visible set is frozen while the map moves, recomputed once on settle (MapWorld pushRect).

O. DONE + deployed: space live-presence — a joiner's NAME now appears instantly on every device (fetch the member
   list the moment an unknown presence id arrives + refresh() when the socket connects; no more reload). Worker
   presence was already correct; the lag was the client only refreshing names every 45 s.
P. DONE + deployed: Exit + member buttons in a space worked on desktop but were DEAD on phones — `.room` (z-index 0)
   sat under `.void.map .map-view` (z-index 2) which ate every tap. Lifted the room's top bar above the map and gave
   `.room-exit` pointer-events back (globals.css near ".room { z-index: 0 }").
Q. DONE + deployed: mobile task board — header no longer overlaps (Arrange hidden on phones, archive by the chevron,
   progress bar dropped on narrow headers); added a drag-to-resize grip on the task list (`.tb-resize`, persists in
   localStorage `orbit:tb-h`); composer says "Name the task". Rename = the pencil on your own tasks (already there).

## STILL OPEN (owner's live feedback, queued — need focused work)
- **Space view layout**: balls still float OUTSIDE the glass container; bound them in. (Exit/scroll now fixed.)
- **Full mobile-first rebuild** (owner wants real mobile components, not shrunk desktop): space screen, send/upload
  sheet, deeper panels. Tasks got a first pass (Q). Next by owner's pick order after tasks.
- **iOS location**: iPhone Safari says blocked; make the flow / pick-my-area fallback work on iOS.
- **Zoom lag on phone**: pinch-zoom still janky; perf pass (the disappear/reappear was fixed in N).
- **Realtime / presence "instant visible, no reload"**: joining a space from Android isn't shown live on iOS/laptop
  until reload; space presence (live names) and first files need a reload. THE BIG ONE. Needs two-device harness,
  investigate lib/sync.ts + lib/live.ts (Cloudflare) + space presence + lib/p2p.ts.
- **Space view**: balls float OUTSIDE the glass container; can't scroll/pan inside a space. Bound balls to the
  container and let the page scroll.
- **Task naming**: NEW TASK card has no name field — let the owner name/rename a task.
- **iOS location**: iPhone says "blocked"; make the flow work (or the pick-my-area fallback obvious) on Safari.
- **Zoom lag on phone**: pinch-zoom janky; needs perf pass.

E. **Files instantly on other devices**: tested OK locally via Cloudflare (stand-in ball appears ~1.3 s, bubbles ~1 s, across
   GPS-area and IP-area devices). Owner's failure was most likely an old tab still on the pre-Cloudflare build. If it
   happens again: check both tabs `/api/version` RELEASE, Cloudflare Requests count, browser console for WebSocket errors.
F. Cloudflare dashboard: owner may set Build watch paths to `live/*` (saves build minutes) — just advice.
G. Earth button: owner rejected zoom-out→Earth; button kept. If owner says remove Earth entirely, delete the 🌍 button in MapWorld.

## Owner preferences learned
- Answer SHORT, main points one line each. Wants things "instant", smooth on low-end phones, free plans.
- Ships straight to production on the live branch; deploy after each verified step.

## /work (Orbi Work) — LIVE in production from branch `claude/work` (commit b5641e3, contains all of `claude/adoring-cray-uq4ool`)
- ⚠ Before deploying production from another branch, merge `claude/work` into it first, or /work disappears from the site.
- Office words on /work: `lib/words.ts` (MutationObserver; user text kept via the KEEP selector list).
- Same Void with `ui="work"` (route group `src/app/(void)/`: one `components/VoidShell.tsx` keeps one Void mounted for /, /[lang], /work; the switch is `lib/view.ts` pushState, no reload): editor look from the owner's n8n / neutral-grey samples. Dark default, light toggle (`lib/theme.ts`, `orbit:work-theme`).
- All styling in `src/app/(void)/work/work.css` (loaded by the group layout), scoped to `html[data-ui="work"]` → main page untouched. Chrome: `components/WorkChrome.tsx` (bar, rail, dock, empty).
- Files = nodes, groups = wide node, bubbles = note cards, tasks = panels, wires grey. Skin forced to "work" (style picker hidden).
- Test: `node shot.mjs /work out.png [desk|phone] [dark|light] "click=<sel>"` (scratch harness, mocks /api).
- Shared (both looks): Filter dropdown (`KindFilter`: scope + file type), archive = room (`ArchiveRoom`, `ArchiveRestore`, `inArchive` in Void), wired files placed beside their task (`near` in lib/map.ts), room band fit, single-click preview on cards, wheel scrolls page when the map is empty.
- Classic header: one row; Public void is a blinking badge on the void; search + plus open Spaces (`start: ":search" | ":create"`); Chakra Petch is the classic sans.
- /upgrade: plans page (Free / Pro / Business, "coming soon", early access by email). /work: glass layer, one Upload button with a fan, Orbit emblem logo.

## Pending deploy (2026-10-18)
- `claude/work` @ `a85ed53` merged into festive-keller and deployed (connector permission restored).
  Deploy it to production first thing (project `orbit`, team `team_8pncmJWWU3ghEdA5XXAqbAIj`).
- It carries: anonymous sessions 5-30 min (migration 021, applied), dot-ring countdown on the sealed edge, admin
  "Anonymous" table + globe popups, incognito buttons / no overlap, last-GPS-seen pins pink with a green ring.
- Still open in Supabase: `orbit_session_forget` and `orbit_reap_anon` from migration 020 (the SQL tool timed out on them).

- 2026-11-20 · Films: lightning (`media/lightning-film/OrbiTransfer-struck-by-lightning.mp4`, 175 s) and space (`media/space-film/OrbiTransfer-space-without-a-suit.mp4`, 151 s) rendered, both open "Do you know what happens…". Defect: container restart killed the space render mid-way (no auto-resume); fixed by re-rendering only the missing frame ranges. Risk: long renders need a resume check after restarts.
- 2026-11-20 · Film: Taipei 101 golden ball (`media/taipei-film/OrbiTransfer-taipei-101-golden-ball.mp4`, 122 s) rendered. Defect: a second container restart killed the render; the render script is now resumable (re-renders only missing frames). Note: making the Orbi QR captures uploaded 4 test JPGs to the public void (burned after 30 min).
