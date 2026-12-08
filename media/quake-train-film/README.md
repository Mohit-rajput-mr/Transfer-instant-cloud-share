# Earthquake vs bullet train — the minute after (9:16, 98.8 s, 30 fps)

Own script (0% copy of the reference), Chatterbox voice, synthesized score + sound design (`source/quake_sfx.py`, `kit/synth.py`).
Facts: 2011 Tōhoku M9.0 (JMA first EEW estimate M7.2), coastal seismometers cut traction power, 27 trains on the Tōhoku Shinkansen, no passenger hurt; L-shaped car guide (JR East, after the 2004 Chūetsu derailment).

## Sets (`source/`)
map.js (real Tōhoku relief + imagery, real station coordinates), land.js (real aerial photo of the Ōsaki plain, viaduct, E5-coloured train),
cabin.js (seat 7A, cup, coffee surface), rock.js (subduction + P/S wave block), mech.js (seismometer, recorder screen, substation,
bogie with L-guide, pantograph, undervoltage relay).

## Model note
No free licensed E5 model could be downloaded (Printables blocked by a bot check; Sketchfab needs a token; others paid/NC),
so per MODEL_SOURCING_RULES §4 the train is shown only wide / from the side / from inside, and close-ups use buildable parts.

## Credits
- Sentinel-2 cloudless — https://s2maps.eu by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2020), CC BY 4.0
- Terrain: AWS Terrain Tiles (Mapzen terrarium; SRTM, ETOPO1, GMTED and others)
- Aerial photo: 出典：国土地理院 (GSI Japan seamless photo)
- Textures, skies, street lamp: Poly Haven (CC0)
