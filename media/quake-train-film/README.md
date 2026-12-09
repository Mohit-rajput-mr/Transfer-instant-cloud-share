# Earthquake vs bullet train — the minute after (9:16, 98.8 s, 30 fps)

Own script (0% copy of the reference), Chatterbox voice, synthesized score + sound design (`source/quake_sfx.py`, `kit/synth.py`).
Facts: 2011 Tōhoku M9.0 (JMA first EEW estimate M7.2), coastal seismometers cut traction power, 27 trains on the Tōhoku Shinkansen, no passenger hurt; L-shaped car guide (JR East, after the 2004 Chūetsu derailment).

## Sets (`source/`)
map.js (real Tōhoku relief + imagery, real station coordinates), land.js (real aerial photo of the Ōsaki plain, viaduct, E5-coloured train),
cabin.js (seat 7A, cup, coffee surface), rock.js (subduction + P/S wave block), mech.js (seismometer, recorder screen, substation,
bogie with L-guide, pantograph, undervoltage relay).

## Model note
v2 (2026-12-09): the train is the owner-supplied licensed model "Shinkansen e5 V.2.0" (models/e5.glb), repainted in the
real E5 livery (Tokiwa green #00775A, Tsutsuji pink #E4007F line, Hiun white #F2F3F2) with the green/pink line swept down
the nose like the real train. The model's own nose is too low-poly to smooth (PN patches fold, Loop subdivision inflates
its non-manifold mesh), so the nose is an analytic smooth loft of the real E5 shape (train.js noseGeo) on the model's body.

## Credits
- "Shinkansen e5 V.2.0" by hilalhikmahvv — Sketchfab, CC BY 4.0 (body: repainted, re-proportioned; nose replaced)
- three-subdivide LoopSubdivision.js (MIT, Stephens Nunnally) — kit/lib/jsm, tried, not used in v2
- Sentinel-2 cloudless — https://s2maps.eu by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2020), CC BY 4.0
- Terrain: AWS Terrain Tiles (Mapzen terrarium; SRTM, ETOPO1, GMTED and others)
- Aerial photo: 出典：国土地理院 (GSI Japan seamless photo)
- Textures, skies, street lamp: Poly Haven (CC0)
