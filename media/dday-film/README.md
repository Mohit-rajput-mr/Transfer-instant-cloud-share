# Your bunker on D-Day

Built shot for shot on the owner's reference video, with a lightly paraphrased script. You are a German machine-gunner in a
flanking casemate on a Normandy beach on 6 June 1944. Each line is a "So… / But…" beat: the fleet, the phone call, the naval
guns, the slit that faces down the beach, the bombers that miss, the landing craft at low tide, the mined stakes, the red-hot
barrel, the smoke, the last crate, the destroyer, the climbers behind you, and the night.

## Claims (approximate, from public histories of Omaha Beach)
- About 5,000 ships and landing craft took part in the landings (the Allied invasion fleet).
- The landing was timed for low tide so the mined beach obstacles would stand dry and be seen.
- Many bombers dropped late through cloud and their bombs fell inland, behind the beach defences.
- An MG 42 fires about 1,200 rounds a minute; the crew changes the hot barrel in seconds, with an asbestos mitt.
- Destroyers came in so close that some touched bottom, firing straight into the strongpoints.
- Rangers and small groups climbed the bluff between the strongpoints and came in behind them.
- About 34,000 men were ashore at Omaha by nightfall.

## Credits (3D models and textures)
- "American soldier WW2" by Danoob, CC BY 4.0 (limbs animated in our shader)
- "B-17G Flying Fortress Mary Alice" by mgg8, CC0
- "Barbed wire wooden", "Ladder rope", "Sandbag wall" by adventurer, CC BY 4.0
- "Czech hedgehog" by Panzerschokolade, **CC BY-SA 4.0** (re-skinned with rust textures)
- "Fletcher" by JZHU, CC BY 4.0 (re-skinned: navy paint, rust, deck)
- "French battleship Lorraine", "French destroyer La Bourdonnais" by 全斗焕 (lxyun_2), CC BY 4.0
- "German binocular 6x30" by MatthiasH, CC BY 4.0
- "German field telephone" by Ray Ferric, CC BY 4.0
- "German Stahlhelm M16" by Janovich, CC BY 4.0
- "German tunic uniform" by That one larry, CC BY 4.0 (first-person arms, posed by IK)
- "Kar98k free model" by Danya, CC BY 4.0
- "LCVP Higgins boat" by Thomas Visonà, CC BY 4.0
- "Liberty ship" by AlanTinka, CC BY 4.0
- "Low-poly MG42" by D_U, CC BY 4.0 (re-skinned: phosphate steel, bakelite, walnut, brass)
- "Plane P-47 Thunderbolt" by Sara Molina, CC BY 4.0
- "Soviet AT land mine" by GameDev Nick, CC BY 4.0
- "VR-ready MG42 belt box" by DavidFalke, CC BY 4.0 (re-skinned: field-grey paint)
- "WW2 Panzergrenadier 2k" by britdawgmasterfunk, CC BY 4.0 (face rig added in our shader)
- Textures and sky HDRI ("Farmland overcast"): Poly Haven, CC0
- Voice: Chatterbox TTS. The music and sound effects are synthesised in the repo.

The casemate, corridor, supply room, trench, range board and all effects are built in code (`source/bunker.js`, `source/story.js`).
No insignia or real people are shown.

## Delivery (2026-12-14)
- Preview artifact: https://claude.ai/artifact/QNLNdGNzbmoRy9JibKP2Pu (video, 3 thumbnails, downloads).
- Frames: release render-dday-film-49401573689 (render run 49365300255; its last shard timed out on the dusk shots and was finished by render-tail). Muxed locally with source/score.wav; full file dday-bunker.mp4 and preview/dday.mp4 are not committed.
