# The truck that finally started (9:16, ~16 s)

v2 (current): a shot-for-shot 3D rebuild of the owner's reel (same locked camera, room layout, body motion read off the
reel at 4 fps). Owner's call (2026-12-09): the reel's own audio is used unchanged, no voice, no own sfx. The audio is muxed
locally onto the farm render and is NOT committed here. v1 (own story with truck + voice) lives in `story_v1.js` / `truck_sfx_v1.py`.

- Source: `source/story.js` (room, man, door, DOORKEYS hand/lean/knee keys, caption).
- Mux: `ffmpeg -i farm.mp4 -i reel_audio.wav -map 0:v -map 1:a -c:v libx264 -crf 22 -c:a aac -af apad -t <video len> out.mp4`.

## Credits
- Man: Microsoft Rocketbox avatar + mocap (MIT), own wardrobe recolour.
- Sofa, ceiling fan, laminate floor, grass: Poly Haven (CC0).
- Caption font: Figtree (SIL OFL).
- Audio: the owner's reference reel (used at the owner's request).
- v1 only: "GMC Sierra 1993" by David_Holiday, CC BY 4.0; Chatterbox voices.
