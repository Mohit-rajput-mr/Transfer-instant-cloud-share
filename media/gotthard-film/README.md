# OrbiTransfer — Gotthard: straight through the Alps (9:16, 1080×1920, ~91 s)

The owner's reference film ("Nothing To The GREAT Alps Tunnel"), its story told again in our style, with verified facts and real data. Plan and scene breakdown: `PLAN.md`.

**Ending (new Orbi feature):** pick up a task and throw it into another space (`TaskThrow.tsx`; toast text from `Void.tsx`).

## Real material
- **Terrain:** the real Gotthard massif from open elevation data: AWS Terrain Tiles ("terrarium", zoom 11, ~52 m a pixel; sources include SRTM). It is true scale with no vertical exaggeration. The ground colours are illustrative. Routes are approximate.
- **Photos (Wikimedia Commons):**
  - Gotthard cutterhead in Erstfeld: Roy Egloff, CC BY-SA 4.0.
  - Cross passage: user 80686, CC BY-SA 3.0.
  - Tunnel at Sedrun multifunction station: Zacharie Grossen, CC BY-SA 4.0.
  - Side-by-side reference, Urseren valley from above Andermatt: W. Bulach, CC BY-SA 4.0.
- **Diagrams** (labelled DIAGRAM on screen):
  - spiral tunnel;
  - disc cutters and the cracks between kerfs;
  - the tunnel interior with thermal view, cooled air and water;
  - the lining layers;
  - the two tubes and cross passages;
  - the breakthrough.

  No 3D model of the Gotthard machines or trains exists under a free licence, so none were built. Real photos are used instead.

## Facts and sources
| Fact | Source |
|---|---|
| 57 km long; highest point 549 m; ~600 m below the old line's summit tunnel (~1,150 m) | Swiss government / AlpTransit fact sheet; Britannica; Wikipedia |
| Old line climbs through loop / spiral tunnels (Wassen) | Gotthard railway |
| Up to ~2,300 m of rock overhead; rock up to ~45 °C; fans and cooling units fed the workings | Swissinfo; World Construction Network |
| Waterproof layer and drainage pipes under the tracks | Swissinfo; Sika |
| Two single-track tubes; cross passages every ~325 m | admin.ch fact sheet; Structurae gives 312.5 m, so the film says "~325 m" / "every three hundred metres or so" |
| Five sections (Erstfeld, Amsteg, Sedrun, Faido, Bodio); Sedrun reached through two ~800 m vertical shafts | Implenia |
| 15 Oct 2010: TBM "Sissi" (Herrenknecht Gripper S-210) broke through from Faido into the Sedrun drill-and-blast heading, 8 cm off horizontally and 1 cm vertically | Herrenknecht; TunnelTalk; admin.ch |

## Checks
- `check/side_by_side_terrain.jpg`: the film's terrain rendered from the GPS position of a real photo. Same landform; the 52 m data is smoother and has no buildings.
- The voice-over was checked with Whisper.
