# Keep the change (pizza pennies) — vertical story film, 1080×1920, 30 fps, ~2:25

A rich kid pays a $40 pizza in 4,000 pennies to mock the delivery guy (Leo) on a live stream. One penny is a 1943
bronze cent. The shop sells it at auction; when the kid comes back for it, Leo dumps 4,000 pennies at his feet. Moral: karma.
Own story, names, lines, faces and look (inspired by a viral story format; nothing copied).

Facts used (true): 1943 US cents were zinc-coated steel (copper went to the war); a few were struck on leftover bronze blanks;
one sold for about $1.7 M (2010) → "over a million"; steel sticks to a magnet, bronze does not; 1982 is the year the cent
changed from copper to copper-plated zinc (a shiny 1982 cent is worth 1¢).

## Build
- `source/world.js` porch + shop at real size, props, real-size cents (19.05 × 1.52 mm) with relief, deterministic pour simulation, face rig.
- `source/story.js` beats, people (clips + IK + look-at), faces (ARKit blendshapes + lip sync from `vo/lip.json`), shots.
- Voice: `script.json` → `kit/vo.py` (Chatterbox, voice refs in `voices/` made with Kokoro) → `vo/`; then `vo/lines.json` + `vo/lip.json`.
- Sound: `make_events.py` → `pizza_sfx.py` (extra.wav) → `MUSIC_GAIN=0.4 TAIL_FADE=2 python3 kit/synth.py` (score.wav).
- Frames: GitHub Actions (`media/render-request.json`, tag `pizza-film-v2`). Thumbnails: `thumbnails/thumbs.html#v1..3`.

## Credits / licences
- People: Microsoft Rocketbox avatars + animations (MIT).
- Textures, HDRIs, props: Poly Haven (CC0).
- Voices: Chatterbox (MIT) cloned from Kokoro voices (Apache-2.0). Music and sound: synthesized here.
- Everything else (pizza box, bag, bucket, coins, phones, magnet, receipt, cap) built in code. OrbiTransfer appears only as an in-scene poster and phone app.
