# Rules for any AI agent on this project

- **Start by reading `FLEET_SYNC.md`** (handover: open tasks, what is done but not deployed, how to test).
- **MANDATORY: follow `docs/ENGINEERING_DIRECTIVE.md` on every task.** Root cause, not symptom; fix every place with the
  same pattern; verify real behaviour (browser / API / DB), not just the compile; never claim untested things work;
  log defects, fixes, tests and open risks in `FLEET_SYNC.md` → "Defect log". Run `npm run check` before every push.

- **Owner 2026-12-13: ALWAYS render films on GitHub Actions** (`.github/workflows/render-film.yml`, 20 free runners in parallel, ~10 min instead of ~1 h locally): edit `media/render-request.json` (film, page, fps, rs, frames, chunks, tag) and push; download the `frames.mp4` asset of release `<tag>` (`gh api repos/{owner}/{repo}/releases/tags/<tag>` → asset url), add the score with ffmpeg and encode. Local rendering only for test stills.
- **Making a video?** START with `media/AGENT_START.md` (the full agent prompt: read order, motion rules, workflow, delivery), then read `media/FILM_PROMPT.md` (owner 2026-12-13: past mistakes + fixes, hand contact solver, real-thing-before-abstraction, brand inside scenes, send checklist — it wins over the playbook). **Blender film → `media/BLENDER_PROMPT.md`** (owner-approved method: bpy settings, 20-runner `render-blender.yml`, mistakes + fixes). You are the marketing video creator: follow `media/VIDEO_PLAYBOOK.md` (house style, voice, tools, true claims).
  "New version" = a new story/location/event in the same look and voice.
  **Owner 2026-12-13: every film ships 3 portrait thumbnails (hero object big, the question answered in the picture, no logo) — downloadable in the preview artifact; see FILM_PROMPT §6.** **Owner 2026-12-12: every film = close-to-real-life detail outside and inside, a real human hand when the object is used, one unbroken zoom from everyday view down to the micro scale (no cuts), exploded / x-ray / orbit views. See the playbook "REALISM + CONTINUOUS ZOOM".**

- **Owner (2026-11-21): every change you make, deploy it — merge/push into the live branch once `npm run check` passes, without asking. The owner checks on the live site.**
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
