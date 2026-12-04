# F-35A Lightning II — USE THIS MODEL

Source: Printables model 1351212 ("F-35", by leon legeeker), **public domain** (credit anyway: "F-35 model by leon legeeker,
Printables, public domain"). Three printable STLs (body, nose, vertical fins) assembled and cleaned by
`media/kit/models/f35/build_f35.py` (raw STLs go in `cand/`, git-ignored: re-download with the Printables GraphQL `getDownloadLink`).

## File (media/kit/models/f35/)
- `f35a.glb` (7.2 MB): meshes `nose`, `body`, `fins`, no materials (add your own skin). Welded at 0.02 mm, 35° crease normals.

## Frame
Metres (print mm × 0.062). Nose toward −z (tip z ≈ −5.7), tail z ≈ +9.5, +y up, span 10.91 m, height 3.77 m, length 15.2 m
(real: 15.67 m long, 10.7 m span). Cockpit eye point ≈ (0, 0.9, −2.0).

## Landmarks (jet metres)
- Canopy: no separate mesh — mask it per pixel in mm space (see `media/f35-helmet-film/source/jet.js` `hook()`: zone z −67…rear(x), y > sill).
- DAS apertures (AN/AAQ-37, 6): raycast-snap to the skin from approx. (0, 0.62, −4.55) up-front, (0, 1.06, −0.45) up-aft,
  (0, −0.86, −3.4) chin, (0, −0.9, 1.6) aft belly, (±0.86, 0.1, −3.7) nose sides.
- Nozzle centre ≈ (0, 0.14, 8.9), r ≈ 0.42.
