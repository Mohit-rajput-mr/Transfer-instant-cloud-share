# The gun that fires through its own propeller

The owner's reference video gave the topic only. The script, the story order and every shot are our own. It is 1915, and a fighter's
machine gun points straight at its own propeller. The film covers:
- why the gun had to fire through the propeller (there was no turret);
- the Lewis gun on the top wing, and Louis Strange hanging under his upside-down Avro;
- Roland Garros's steel wedges, his 3 kills in 18 days, and his engine failure behind German lines;
- the German test that showed steel-jacketed bullets smash the wedges;
- Fokker's cam-and-pushrod synchroniser, shown in one unbroken zoom from the plane to the cam;
- 40 gaps a second, then one round's cycle slowed right down (blade in front: no bump, no shot; blade clear: bump, rod, bang), and the "Fokker fodder" months.

## Claims (from public histories of the interrupter gear)
- **Fixed guns.** Single-seat fighters of 1915 had fixed guns; the pilot aimed the whole aeroplane.
- **Louis Strange, 10 May 1915.** While changing the Lewis gun's drum, his Martinsyde flipped and he hung from the gun until he got back in. The film uses the Avro 504 model as a stand-in.
- **Roland Garros, April 1915.** He fitted steel deflector wedges to a Morane-Saulnier propeller and shot down 3 German aircraft in about 18 days. His engine failed on 18 April and he landed behind German lines.
- **The German test.** German steel-jacketed bullets shattered the wedges, so copying Garros's fix did not work.
- **Fokker's synchroniser.** A cam on the engine drives a pushrod linkage that lets the gun fire only when no blade is in front of the barrel.
- **Fokker E-type.** It entered service in mid-1915; the period that followed was called the "Fokker Scourge", and Allied crews called themselves "Fokker fodder".
- **Numbers used.**
  - A rotary engine at about 1,200 rpm = 20 rev/s, so a 2-blade propeller gives 40 gaps a second.
  - Hotchkiss: about 450 rounds a minute.
  - LMG 08: about 500 rounds a minute.
- **Simplifications.**
  - The slow-motion bullet cadence is stylised, so the badge reads only "SLOW MOTION".
  - The cutaway uses a simplified cam, follower and rod.
  - The gap explainer (slow ×50) fires one round in every gap so the pattern is easy to follow.
    The real LMG 08 fired about 8 rounds a second, so it used roughly one gap in five; the gear only ever allowed a shot when a gap was open.
  - In that shot the round is drawn at a slow, readable speed (a glowing tracer), not its real 900 m/s.
  - The one-round explainer (after "40 gaps") is the same cutaway and cam, with the engine drawn see-through so the cam shows. The blade's speed is eased to the words
    (it crawls while the bump lifts the rod), and the trigger trips where the cam lift passes 60 %, about 26° after the blade line leaves the barrel.
  - The timing dial is a diagram of the real propeller: its blade line turns with the 3D blade; red = blade over the barrel (WAIT), the gun fires 34° after a blade clears.

## Credits (3D models and textures)
- "Albatros B.II", "Fokker Eindecker E.III" by helijah, CC BY 4.0 (propeller and engine split out to spin; the Fokker's own gun replaced)
- "Ms G" by manilov.ap, CC BY 4.0 (the built-in pilot figures removed; the cowling re-skinned in engine-turned aluminium)
- "Avro 504K" by mgg8, CC0 (its top-wing gun replaced by the Lewis below)
- "Russian pilot" by Chernov-Egor, CC BY 4.0 (rigged in code: skeleton, skin weights, IK and finger grips in `source/pilot.js`)
- "spandau Part1 esboço" by lm9241221, CC BY 4.0 (the LMG 08)
- "Type 92 (Lewis) aircraft machine gun" by everlasting17th, CC BY 4.0
- Textures and sky HDRI ("Kloofendal 48d partly cloudy"): Poly Haven, CC0
- Voice: Chatterbox TTS. The music and sound effects are synthesised in the repo (`source/sfx.py`).

Built in code (`source/story.js`, `world.js`, `models.js`):
- the Hotchkiss, the Garros wedges and the test stand;
- the cutaway engine, the cam, follower, pushrod and trigger;
- the hangars, the terrain with the trenches, the trees, and all effects.

National markings are period roundels and crosses. No real people's likenesses are shown.

## Delivery (2026-12-15)
- Preview artifact: https://claude.ai/artifact/1ShfVv1RdxzDtQvTpWLR5W (video, 3 thumbnails, downloads).
- v3 (owner 2026-12-16: hanging legs faced backward, tracer from behind the plane, one-round explainer): release render-prop-film-49725145229 (all jobs succeeded), 1:27, preview 29.9 MB.
- v2 (owner feedback: legs, visual gap-by-gap explainer): release render-prop-film-49601903311 (34/34 jobs), preview 27.8 MB. v1: render-prop-film-49557165047.
- Frames: release render-prop-film-49601903311 (all 34 jobs succeeded). Muxed locally with source/score.wav; the full file and preview/prop.mp4 are not committed.
