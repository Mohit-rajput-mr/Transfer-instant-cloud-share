# Cooking with a magnet — how an induction cooker works (2026-12-23)
Owner's reference: a Short on boiling water without fire. Same topic and order of ideas, our own words, gags (power drill), pictures and sounds.
- `source/story.js` shots · `set.js` kitchen, pot, coil, field lines · `cook.js` + `cast.js` the cook · `ind_sfx.py` sounds · `thumbs.cjs` thumbnails.
- Order: `vo.py` → `mklines.py` → `ind_sfx.py` → `make_events.py` → `MUSIC_GAIN=0.8 kit/synth.py` → render-film workflow → ffmpeg mux.
- Physics: changing field → eddy currents → resistive heat in the steel; steady field = no heat; mains 50/60 Hz buzzes at twice that;
  cookers run at roughly 20–100 kHz. Heat colours are a thermal-camera style look, not visible glow. Soup temperatures are illustrative.
Credits: kitchen props and textures Poly Haven (CC0); cook: Microsoft Rocketbox (MIT); voice: Chatterbox (synthetic); music and sounds synthesised.
