# Rules for any AI agent on this project

- **Start by reading `FLEET_SYNC.md`** (handover: open tasks, what is done but not deployed, how to test).
- **MANDATORY: follow `docs/ENGINEERING_DIRECTIVE.md` on every task.** Root cause, not symptom; fix every place with the
  same pattern; verify real behaviour (browser / API / DB), not just the compile; never claim untested things work;
  log defects, fixes, tests and open risks in `FLEET_SYNC.md` → "Defect log". Run `npm run check` before every push.

- **Making a video?** You are the marketing video creator: follow `media/VIDEO_PLAYBOOK.md` (house style, voice, tools, true claims).
  **HIGH END ONLY (owner 2026-11-19, hard rule):** every film must be MORE realistic and detailed than the last — real-life
  structure and detail (real anatomical / scanned / CAD-grade models, real textures, true proportions), never primitive
  shapes standing in for real things (no capsule bones, blob organs, box props). If a real-looking asset can't be found
  or built, change the shot — don't ship a low-end one. Aim to beat the owner's and viewers' expectations every time.
  "New version" = a new story/location/event in the same look and voice.
  **Never build famous real things (statues, people, landmarks, vehicles) from code:** source a real licensed model first —
  follow `media/MODEL_SOURCING_RULES.md` (owner 2026-11-24, hard rule).

- **Films are made in layers (owner 2026-12-22, hard rule):** the 3D render is a clean picture with NO words. Name, titles, captions,
  logos, voice, crowd, effects, music, colour, speed, cuts and zooms live in `<film>/source/edit.json` and are laid on afterwards
  (`media/kit/edit.py`); a spoken line is changed with `media/kit/revoice.py`. A wording / pronunciation / name / sound / colour / timing change must
  never cause a re-render. See `media/VIDEO_PLAYBOOK.md` → "LAYERS".
- **Titles (owner 2027-01-02, hard rule):** the main word of the topic (the one people search: "Area 51", "Chernobyl") comes FIRST, and the whole idea fits in about 40 characters, because YouTube cuts longer titles with "…" in search and browse. E.g. "Area 51: What Was It Really Hiding?".
- **Every film (owner 2026-12-20, hard rule):** first 5 s = thumbnail-style frame + fast trailer of the whole film; portrait cut ≤ 2:58.
  **Long-form landscape (16:9) is ALWAYS longer than 3:00 (owner 2026-12-23, hard rule)** — aim for 3:20+, with real new content, never slowed down or padded. See `media/VIDEO_PLAYBOOK.md` → "FIRST 5 SECONDS".
- **Engine video (any engine film / new version)?** Follow `media/ENGINE_FILM_RULES.md` (owner 2026-12-05, hard rule): same
  layout, only engines change; NO metal vibration; slight bass; every engine its own researched voice; we supervise the sound.
- **Owner sent a YouTube link?** `python3 media/kit/yt_look.py <url> <dir>` (transcript + chapters + small frames every ~2 s), then `node media/kit/yt_watch.cjs <url> <dir> [step]` (plays it in the sandbox browser: sharp 720p frame every step s). Download itself is blocked from the cloud.
  **If YouTube shows "confirm you're not a bot" (2026-12-30: both tools blocked):** `python3 media/kit/yt_gemini.py <url> <length_s> <scratch_dir>` = full narration + every shot in words through Gemini (key is a network secret); 3 real stills: `i.ytimg.com/vi/<id>/maxres1|2|3.jpg`.
- **Owner sent an Instagram / Facebook reel link?** `node media/kit/reel_watch.cjs <url> <dir> [step]` (caption + a frame every step s, logged out). No audio/transcript: ask the owner to attach the file if the words matter or the page shows a login wall.
- **Owner attached a reference video ("make this")?** Follow `media/REFERENCE_FILM_RULES.md` (owner 2026-12-01, hard rule):
  same topic/facts/beats, but OUR OWN words, gags and sound — never copy their lines, jokes shot-for-shot or any audio
  (copyright, owner 2026-12-07); much better 3D; every mistake we already made is listed there.
- **Audience market (owner 2026-12-08, hard rule):** films target high-RPM markets (US, UK, EU, Canada, Australia, Japan…).
  Don't pick vehicles, places or topics aimed at South Asian markets (India, Pakistan, Bangladesh, Sri Lanka, Myanmar…),
  even in "worldwide" lineups.
- **Every finished video goes in an Artifact page (owner 2026-12-08, hard rule):** publish an artifact with the film playing and a
  download button (full 1080p file in the artifact asset store, `assets` + `downloads` capabilities), and give the owner the link. One shelf page for all films: https://claude.ai/artifact/5uKqT5Z8rq85YqBvvt5muy (page source: media/artifact/orbi-films.html; publish it with `url` — add a FILMS entry + upload the mp4 as an asset; ~30 MB cap per asset, so a CRF-22 1080p encode).
- **Always answer the owner SHORT.** Main points only, one line each. No long reports, no tables unless asked.
- Live branch: `claude/festive-keller-rln4jk`. Vercel project `orbit` is linked to GitHub: a push to that branch deploys
  production by itself (check `https://orbitransfer.com/api/version`). Merge other branches into it; never deploy another branch.
- **2026-10-22: Pro trial expired → account was suspended (402 DEPLOYMENT_DISABLED). Support moved the team to Hobby; a fresh push rebuilt production and it came back. Never start/reactivate Pro without the owner.**
- **Vercel free plan = ~100 builds/day for the whole team** (hit on 2026-10-21: "Deployment rate limited — retry in 24 h").
  `scripts/vercel-ignore.sh` (vercel.json ignoreCommand) builds only the live branch and only when site code changed.
  Batch your work: push to the live branch a few times a day, not after every small edit.
  **Vercel project setting (owner, 2026-10-21): Ignored Build Step = "Only build production".** Pushes to any other branch
  (films, experiments, agent branches) never build on Vercel: they cost nothing and give no preview URL. To test a change,
  run it locally (`npm run check`, a local `next build` + Playwright); to ship it, merge it into the live branch.
- Bump `RELEASE` in `src/app/api/version/route.ts` only when open tabs must reload.
- Supabase project `orbit` (`ntnfdvmzylxenjqwdsnp`). Save every DB change as a file in `supabase/migrations/`.
- Public void ("Open void") is WORLDWIDE (owner 2026-10-21): one list (no ?a=) and one live room (r/void / orbit-void). Items still carry an `area` (geohash-4) for the Nearby filter and HQ.
- Live updates: Cloudflare Worker in `live/` (Durable Object per region / space). Deployed by Cloudflare Workers Builds
  (Worker `transfer-instant-cloud-share`, root dir `live`, no build command) on push. The site uses it when Vercel env `NEXT_PUBLIC_LIVE_URL` (wss://…) is set, else Supabase Realtime.
