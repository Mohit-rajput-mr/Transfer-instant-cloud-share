# The hamster in the wall (remake of the owner's 24 s reference)

Source: `source/` (story.js = shots, set.js = outlet + room + wheel + dynamo + pipe, hamster.js = fur-shell hamster with
procedural rig, whip.js = mass-spring whip simulation (cracks = cracker speed peaks above Mach 1), cowboy.js = Rocketbox
cowboy with mocap + face). Sound: `hamster_sfx.py` (all times from `sfxt.json`, which story.js logs) → `extra.wav`,
then `EXTRA_GAIN=3.2 MUSIC_GAIN=0.55 MUSIC_OFF="6.3:7.0" TAIL_FADE=2 python3 kit/synth.py` → `score.wav`.
Farm request: `media/render-requests/hamster-9x16.json`.

## Credits
- Hamster: "Mouse" by a955090 (https://sketchfab.com/a955090), CC BY 4.0 — via Objaverse; geometry tessellated, fur/whiskers/eyes added.
- Cowboy hat: "Cowboy Hat" by SusanKing (https://sketchfab.com/krolzuzannapl), CC BY 4.0 — via Objaverse.
- People: Microsoft Rocketbox avatars (Construction_Male_08, Male_Adult_16), MIT.
- Motion: CMU Graphics Lab Motion Capture Database (13_01 stand-up, 79_34 whip cast), free to use; Rocketbox animations, MIT.
- Poly Haven (CC0): ArmChair_01, alarm_clock_01, wooden_crate_01, retro_multimeter, metal_toolbox, power_box_01,
  hanging_industrial_lamp, wood_floor, blue_floor_tiles_01, blue_plaster_weathered, painted_plaster_wall, red_brick_03.
- Outlet, charger, phone, wheel, dynamo, belt, pipe: built to real dimensions in code (NEMA 5-15R, USB-C 20 W charger).
- Voice: Chatterbox (cloned house voice), checked with faster-whisper.
