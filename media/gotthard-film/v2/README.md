# Gotthard Base Tunnel — v2 (made from the owner's reference, 2026-11-30)

The reference video's 18 lines, kept word for word, each acted out in CGI: the problem first (often with a bit of humour),
then the fix. Not an ad (owner, 2026-11-30): no product lines; it ends on "Now you know." and the orbitransfer end card.
~109 s, 9:16 (`../OrbiTransfer-gotthard-v2-9x16.mp4`) and 16:9 (`../OrbiTransfer-gotthard-v2-16x9.mp4`).

## Scenes (line → what you see)
1 train runs up the real Reuss valley (track-level, then high behind) · 2 it charges a steep ramp, wheels spin and spark,
it rolls back; switchback tracks clank down leg by leg and it crawls up · 3 a bored passenger face-palms and checks his watch
as the hours tick; the mountain is cut open and one straight line is drawn through it · 4 a worker swings a pickaxe at the
rock face, the "years by hand" counter runs · 5 a 9.4 m cutterhead with 62 disc cutters spins up and chews the rock · 6 cutaway
pull-back along the whole machine · 7 the temperature climbs to 45 °C, a worker wipes away sweat · 8 a yellow duct unrolls,
the fan spins, air streams, 24 °C · 9 water bursts from cracks and soaks a worker · 10 membrane + lining, cutaway to the drains
· 11 two trains on one track, headlights blazing, freeze before impact · 12 a second tube bores in · 13 a train stops, red
light, a worried passenger; pull up: 1.4 miles of rock overhead · 14 cross passages appear every 325 m · 15 one heading,
decades · 16 both portals + shafts dig at once · 17 breakthrough, 8 cm off · 18 the mountain turns to glass: 35 miles, 1+ mile.

## Build
`node kit/render.cjs still 12.5 out/` · `python3 kit/preview.py sheet.png l4:0.5` · voice `/tmp/cb/bin/python kit/vo.py [keys]`
· `python3 make_events.py && python3 gotthard_sfx.py && EXTRA_GAIN=1.2 python3 kit/synth.py` · `bash render_all.sh port|land`
(resumable). Whisper check of score.wav: all 18 lines + "Now you know." present, in order.

## Credits (all licences allow commercial use)
- Train: "Swiss High Speed Train Model" (SBB ICN) by Alex_Repairs, Printables #1351631, CC BY 4.0 (finished: livery, bogies,
  pantograph, lights, interior). `media/kit/models/train-icn/`
- People: BodyParts3D 4.0 (© DBCLS, CC BY 4.0) via kit/anatomy.js.
- Pickaxe "picke_dirty_01", textures (rock_face, grass_ground, aerial_grass_rock, gravel_floor, concrete, denim, rubber
  tiles, metal plates), sky "kloofendal_48d_partly_cloudy_puresky": Poly Haven, CC0.
- Terrain: AWS Terrain Tiles (Mapzen; SRTM/EU-DEM etc., public-domain / open data attribution per tile sources).
- TBM, track, catenary, ducts, pipes: engineering geometry built from real dimensions (Herrenknecht gripper TBM, UIC-60 rail).
- Facts: Gotthard Base Tunnel 57 km (35 mi), up to ~2,300 m of rock overhead, rock up to ~45 °C, cross passages every
  ~325 m, breakthrough off by 8 cm (2010).
