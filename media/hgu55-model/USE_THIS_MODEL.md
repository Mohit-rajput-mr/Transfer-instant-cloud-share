# Pilot helmet (HGU-55/P shell) — USE THIS MODEL

Source: Printables model 475861 "HGU-55/P" by Daniel, **CC BY-SA** — credit "HGU-55/P helmet by Daniel (Printables), CC BY-SA";
derivatives must stay CC BY-SA. Built by `media/kit/models/helmet/build_helmet.py` (meshoptimizer 0.4 (v3; CREASE=60 smooth normals), rotated so the face is +z,
scaled by a sphere fit of the dome to r = 0.14 m, split into connected components; `groups.json` picks the parts).

## File (media/kit/models/helmet/)
- `hgu55.glb` (2.4 MB): meshes `shell`, `cover`, `parts`. Origin = dome centre, +y up, +z = face. Metres.
- The print's oxygen mask was dropped (would not re-seat); `media/f35-helmet-film/source/pilot.js` `makeHelmet()` adds a
  procedural mask, gold visor, inner projection surface, projectors, sensors and camera (F-35 Gen III look, scale 1.08).
