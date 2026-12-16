# How a ditch in a field becomes a trench

The owner's reference video gave the topic only. The script, the story order, every shot, the 3D world and the sound are our own.
The first film made in **Blender** (bpy 5.3, Cycles), as one unbroken camera move over 98 s:
- 1916 from a plane: the Western Front as a scribble of zigzag ditches; rewind to the 1914 field;
- one bay dug deeper than a man (1.8 m man vs 2.0 m ditch); rain floods it; trench foot;
- the fixes as they were made: duckboards on A-frames over a sump and a hand pump, revetment (sandbags, timber posts,
  corrugated iron), the fire step, parapet and parados, the sniper and the box periscope (x-ray of its two mirrors);
- the dugout 7 m under the field (a section cut), the communication trench with a ration party, the support and reserve lines;
- barbed-wire belts; why the zigzag: a shell bursts in the next bay and the traverse stops the blast.

## Claims (all said by the voice, `source/vo/lines.json`)
- The Western Front ran about 700 km from the North Sea to Switzerland, dug as zigzag (crenellated) lines on purpose.
- Trenches were dug deeper than a man is tall (about 2 m) so his head stayed below ground; clay holds water and flooded them.
- Trench foot: days in cold water made feet numb and rot; duckboards over a sump (pumped out) were the fix.
- Revetment: sandbags, timber posts and corrugated iron held the walls; the fire step, parapet and parados as named.
- Snipers watched the parapet; box periscopes with two mirrors let men look over safely.
- Shellfire was the biggest killer; deep dugouts were dug under the trench, some 7 m or more down.
- Communication trenches linked the front line with the support and reserve lines; barbed-wire belts lay in front.
- Traverses (solid blocks of earth every few metres) stopped a shell's blast or a machine gun's fire sweeping along the line.

## Simplifications
- Distances are compressed: the support line sits about 70 m behind the front, the reserve about 300 m.
- One bay is built in a few seconds; in reality a working party took nights.
- Soldiers are British privates in 1914–16 service dress (khaki, Brodie helmet, puttees), restyled from modern avatars.
- No enemy soldiers are shown; the sniper is a red sight line.

## Brand (inside scenes, no end card)
"ORBITRANSFER" stencilled on the ammunition crate on the fire step, the trench name board "ORBITRANSFER ALLEY"
(trenches were named like streets) and the ration party's mail sack.

## Credits
- Soldiers: Microsoft Rocketbox avatars Military_Male_01/02/03 and their mocap clips (MIT), restyled to WWI khaki
  (`source/tools/ww1_uniform.py`); Brodie helmet, puttees and stand collar built in code.
- Textures, sky and props: Poly Haven, CC0 — excavated soil wall, brown mud 02, muddy tracks, sparse grass, farm soil,
  brown planks 05, worn corrugated iron, rusty metal 02, bark brown 02, forest ground 04; HDRI "overcast soil puresky";
  models wooden military crate, old military crate, wooden bucket 01, dead tree trunks, tree stump 01, rusted can,
  enamel pot, wooden lantern 01, folding wooden stool. (`source/fetch_assets.py` downloads them; not committed.)
- Font: Archivo (SIL OFL), instanced to `source/fonts/`.
- Voice: Chatterbox, cloned from our own Kokoro "George" reference, every take checked by faster-whisper (WER 0).
- Sound and music: synthesized in code (`source/sfx.py`, `kit/synth.py`), no samples.

## Build
- Stills: `/tmp/bv/bin/python trench.py still 12,50 0.5 16` (bpy 5.3.1 venv) → `build/still_*.png` + overlay JSON;
  `python3 comp.py --still <png> <json> <out>` draws captions and labels.
- Camera check: `trench.py camcheck` → "camera inside earth at: never".
- Render: push to `render-blender/trench-film` (`.github/workflows/render-blender.yml`, settings in `source/render.json`).
- Sound: `source/build_audio.sh` → `score.wav`, muxed with the rendered video.
