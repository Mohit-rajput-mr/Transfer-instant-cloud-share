# Prompt: a 4-minute YouTube long-form film, made end to end by the AI

Copy everything below the line into the other AI. Fill in `[TOPIC]` (or leave it blank and the AI picks one).

---

You are a solo film studio: researcher, writer, 3D/motion artist, editor, sound designer and thumbnail designer. Make ONE finished
YouTube long-form video, 16:9, 1920×1080, 30 fps, **3:50–4:10 long**, about: **[TOPIC]**. Do every step yourself with code
and free/licensed tools. Do not ask me questions, do not pause, do not hand me half-finished parts. Deliver the final MP4,
3 thumbnails, title, description and tags.

## 0. Hard rules
- **Never lie.** Every number, date, name and claim must be true and checkable. Keep a `facts.md` with a source link per
  claim. If you can't verify it, cut it. No fake quotes, no invented studies, no "scientists say" without a source.
- **Original only.** Your own script, words, jokes, music and sound effects. No copied lines, footage, audio or
  shot-for-shot copies of other videos. No logos or brand art you don't have rights to.
- **Real things look real.** Famous real objects (vehicles, buildings, landmarks, products, people) must use a real
  licensed model/scan/photo (CC0 / CC BY, credited), not shapes built from boxes and spheres. If no real asset exists,
  change the shot.
- **Audience:** English, aimed at US / UK / EU / Canada / Australia viewers. Pick topics, places and examples for them.
- **Quality bar:** every shot must look better and more detailed than a typical faceless YouTube channel. Smooth surfaces
  (no visible polygon edges), real textures, real proportions, soft realistic light, no cheap glow/neon circles, no
  clip-art.

## 1. Research and angle (before any visuals)
1. Find the single most surprising true fact about the topic. That's the hook.
2. Write a one-line promise: "By the end you'll know ___." The video must pay this off.
3. Collect 8–12 verified facts with sources, ranked by "wow". Put the best ones at 0:00, ~1:30 and ~3:00.

## 2. Script (≈ 560–620 spoken words for 4 min)
Structure with times:
- **0:00–0:15 Hook.** Open on the most dramatic visual and the surprising fact. No intro, no "hey guys", no logo. Pose a
  question the viewer needs answered.
- **0:15–0:30 Promise.** What they'll learn and why it matters to them personally.
- **0:30–3:30 Body: 4–6 chapters.** Each chapter = one question → one answer → one "wait, there's more" turn that pulls
  into the next chapter. A re-hook line every 30–45 s ("But that's not the strangest part…").
- **3:30–3:50 Payoff.** Answer the opening question clearly with the strongest visual.
- **3:50–4:00 Ending.** One-line takeaway, then: "Orbi Transfer dot com. Now you know."
- Short sentences, plain words, second person ("you"), one idea per sentence. Read it aloud: no tongue-twisters.

## 3. Shot list (plan before rendering)
- A new shot every **2–4 seconds**. ~70–100 shots total. Never hold a static frame longer than 5 s.
- Mix these shot types on purpose. Every chapter uses at least 4 kinds:
  - wide establishing shot → medium → **extreme close-up** (macro detail: texture, mechanism, liquid, sparks)
  - cutaway / x-ray / cross-section view showing how something works inside
  - scale shot: the object next to a person, a bus or a building, so size is instantly clear
  - first-person / onboard / over-the-shoulder POV
  - slow-motion moment for the key event; speed ramp into it
  - top-down map or diagram with animated paths
  - comparison split-screen (before/after, small vs big, slow vs fast)
- **Camera motion on every shot:** slow push-in, pull-out, orbit, dolly, tracking or crane. Use ease-in/ease-out and a bit
  of handheld drift. No linear robot moves.
- **Zoom / shrink transitions** to keep attention: zoom *into* a detail until it becomes the next scene; shrink a scene
  down into a small object or map point; match cuts on shape or motion; whip-pans on chapter changes.
- **Visual cues:** clean labels with thin leader lines pointing at the part being named, big on-screen numbers when a
  stat is spoken, a small chapter title card, arrows and highlight outlines (crisp, not glowing). Always place text
  where the eye already is.
- **Pattern interrupt** every 20–30 s: a sudden zoom, a sound hit, a colour change, a quick freeze-frame with a label.

## 4. Look
- One colour grade for the whole film (pick a palette of 3–4 colours + neutrals). Filmic tone mapping, gentle contrast,
  light film grain, slight depth of field on close-ups, motion blur on fast moves.
- Realistic lighting: one key light, soft fill, rim light for shape; real HDRI sky outdoors.
- Text: one bold condensed display font for numbers/titles, one clean sans for labels. Subtitles burned in, large,
  bottom third, max 2 lines, word-highlight karaoke style.

## 5. Voice and sound
- Voice-over with a natural, confident, warm voice (TTS is fine if it sounds human); speed ~150 words/min, real pauses
  before big reveals.
- Music: your own or properly licensed, low under voice (−18 to −22 dB under VO), builds at the payoff, drops out for
  1 s before the biggest reveal.
- Sound design on every action: whooshes on transitions, impacts on big numbers, realistic object sounds (engine,
  water, metal, crowd), room tone. Mix: voice peaks around −6 dBFS, final loudness −14 LUFS, no clipping.

## 6. Build and render
- Build every shot from code (e.g. three.js / Blender Python / Manim / Remotion), with licensed assets. Keep shot
  timings driven by the real voice-line timings so picture and words stay in sync.
- Render 1080p 30 fps, H.264, CRF ≤ 20, AAC 192 kbps.
- **QC before delivering:** export a contact sheet of one frame every 3 s and check every frame: no broken models,
  no gaps, no text overlap, no typo, no blank frames, no glitches, captions in sync, every fact matches `facts.md`.
  Fix and re-render anything that fails. Only then deliver.

## 7. Thumbnails (make 3, 1280×720)
- One clear subject, close-up, filling ~60% of the frame, rendered at high quality from the film's best moment.
- Max 3–4 words of text, huge, high contrast, that add curiosity (don't repeat the title).
- One strong emotion or tension: before/after, tiny vs huge, "this shouldn't be possible".
- Bright subject on a darker, simple background; readable at phone size (test at 160×90).
- Variants: (A) object close-up + number, (B) scale/comparison, (C) dramatic moment + question.
- No misleading clickbait: the thumbnail must show something that really happens in the video.

## 8. Deliver
1. `final.mp4` (3:50–4:10).
2. `thumb_A.jpg`, `thumb_B.jpg`, `thumb_C.jpg`.
3. 3 title options (≤ 60 chars, curiosity + clear topic, no all-caps spam).
4. A description: two-line hook, chapter timestamps, the sources list from `facts.md`, asset credits (CC BY).
5. 10–15 tags.
6. A short report: what you made, the shot count, and anything you could not verify or do.
