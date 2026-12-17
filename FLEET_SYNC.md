# FLEET SYNC — handover for the next AI agent

Read `CLAUDE.md` first (owner wants SHORT answers, deploy steps, IDs). This file is the live task board.
Last updated: 2026-10-17 (2nd session: A–D done + deployed).
- 2026-10-20: the scope part of session 01DHR116's claim was taken over on the owner's request (that session never pushed): navbar buttons **Open void · Nearby · Wi-Fi** (lib/scope.ts, components/ScopeTabs.tsx). Nearby = only your own area cell (asks for location first; migration 027 puts `area` on each item); Wi-Fi = same netHash. Still open from that claim: worldwide room, ~10 m sound handshake.
- 2026-10-19 (big): Work↔Classic switch is in place (route group src/app/(void)/, VoidShell, lib/view.ts pushState — never Link/router.push/reload). live.ts has outbox + pong watchdog + fast reconnect + resync; landed beams carry the full orb (cleanOrb) and repeat at +2/+6 s; Worker exempts must-messages from the burst limit. lib/net.ts governs upload/serve/peek turns across files; previews only warm small stored copies.
- 2026-10-19: anonymous spaces: 4-letter **knock** (Spaces → Browse; migration 022 applied; invite sealed to the knocker's ECDH key),
  being in an anonymous space always runs a timed session (create: 5–30 min, join: 30), phone ↕ scroll-mode toggle.
- DONE 2026-10-19: `orbit_session_forget` + `orbit_reap_anon` (migration 020) in place (pasted by the owner). The Supabase MCP
  hangs on any SQL containing `delete`: give the owner the SQL to paste in the SQL editor instead.
- 2026-10-19 (superseded by the entry above: the switch is history-only via lib/view.ts, Void never remounts): Work <-> Classic switch in-app.  Realtime (re)subscribe / back online -> refresh + queued beams sent; a landed upload sends a 2nd pulse at 4 s.
  Gentle uploads rest as long as each part took on a busy line. RELEASE bumped (r-2026-10-19-no-reload-switch).
- OPEN: real-device checks (popup on a 2nd device after a Wi-Fi switch, 4-letter knock, big upload on a slow line).
- 2026-10-19: uploads back off when the line chokes (lib/cloud.ts watchNet: RTT probe → 1 lane + pauses), and Work↔Classic asks before reloading during uploads (switchView).
- 2026-10-19: HQ has a **Void** tab (every area: files, notes, tasks; burn any, beamed live to the area; migration 023). Bubble notes default 15 min; tasks default 30 min (options to 8 h); screens drop expired tasks/notes every 5 s.
- 2026-10-18 late: the Vercel connector is read-only (403 on deploy). Vercel project `orbit` is now linked to GitHub, so a push to `claude/festive-keller-rln4jk` should deploy on its own. Work on that branch only.

## ⚠ MANDATORY: docs/ENGINEERING_DIRECTIVE.md (owner, 2026-10-19)
Every agent, every task: root cause, fix the pattern everywhere, verify real behaviour, report honestly, keep this log.

## Defect log (running list — keep it current; newest first)
- 2026-12-17 · Chip film (sand → AI chip, Blender, new; owner: "make sure it doesn't look like sand … looks like liquid"). ROOT CAUSES found and fixed: hair-particle grains overlapped into soft blobs → dart-throw packed separate rounded quartz pebbles (checked in close stills); molten silicon, laser and plasma read pastel under AgX → dark puller set, dark-mirror melt with orange emission ~1.1, soft-edged beam/plasma material; wafer/dies/blade black → strip softboxes seen only in reflections + dies were buried 0.04 mm inside the wafer (raised); hero wafer spun about world z (ZXY now); saw shots unreadable → 950 wires at 0.95 mm pitch, macro along the wires, kerf texture, end of the stack fans out; math beat had empty frames during the pan → whip pan + grid earlier; DC racks glowed solid → LED dots + perforated doors + down lights; missing "≈"/"→" glyphs → "~"/words. Trench speed-up test (run 49989788795) was cancelled by the owner, so the speed-ups were first validated on this film's GitHub render (run 50001847778, 20 balanced shards, all OK, ~2 h 10 min wall clock). Open risk: EUV hull still simple boxes with seams; Germany outline approximate. v2 (owner: "zoom constantly without any cut … to the single transistor … the most zoomable", "explainable visual how this ASML light designs chip"): one log-distance zoom chip → die → copper layers → one framed transistor → silicon atoms; first test went black under the copper → ROOT CAUSE: Cycles' transparent-bounce limit (13 clear layers) → layers above the section plane are now removed; die texture darkened as 5 grids multiplied → near-white grids + one tint, coarse grids fade out when close; dive saw the patch edge/void → field continued 2 tiles each way. Mask→light→wafer explainer added (pattern on mask, pattern cards on the beam shrinking 4×, fields printed with a slit, stage steps). Verified in stills; only those two frame ranges re-rendered. v2 ranges: run 50024142800 (12 ranges, 497 frames, OK), spliced into v1 locally (cuts checked frame by frame), muxed 30.8 MB. Artifact https://claude.ai/artifact/KJhcPsVmYJuZara9MCBHNx (downloads declared).
- 2026-12-16 · Trench film neck v2 (owner, on thumbnail 3 and the close-up: "his neck is still not visible … this half cut head will not work, create the entire neck section"). ROOT CAUSE: the Rocketbox military head mesh stops at the jaw in front (h +8.6 cm above the neck joint, out to the chin) — their modern kit hid the throat — and the tunic neckline sits ~6 cm lower, so there was an open hole under the chin; the v1 fix only hid it behind a tall collar band (the black void showed inside it). FIX (trench.py neck_build, all avatars, in rest pose inside the body mesh): under-chin, throat and neck column grown from the head's own lower boundary loop (welded), skinned from the 6 nearest original vertices so it bends with head and shoulders, skin UVs mirrored from the band just above the seam (pores/stubble, no seam, no streaks); thin 4 mm stand collar round the base, top 3.5 cm (front) / 5.5 cm (back) above the neck joint so the neck shows; the avatar's camo undershirt V and rank leaf/red tab painted out in tools/ww1_uniform.py. Verified: front/side/back close-ups, soldiers at 33/50.6/57/71.5 s, thumbnail 3 re-rendered. The 800p run 49828988014 had the old neck → re-rendered (run 49861673487: shards 4–5, frames 689–1034 at 20–30 s, hit the 340-min job limit → re-rendered as 12 ranges in run 49932264891; render-join workflow 49945561809 joined both, checked frame by frame: 3448 frames, 98.5 s). Artifacts are served from blob.core.windows.net, which this sandbox can't reach: join on GitHub, download the release asset.
- 2026-12-16 · Trench film (WWI, first Blender/Cycles film; bpy 5.3 on GitHub runners via `.github/workflows/render-blender.yml`, push `render-blender/<film>`). ROOT CAUSES found and fixed: overlay labels and rain used the camera's matrix_world right after look() — stale until the next depsgraph update, so every label was projected with the previous frame's camera (half the labels off-frame on moves) → view_layer.update() before projecting, rain uses matrix_basis; a raindrop inside 1 m of the lens filled the frame as a "stick" → drops near the lens skipped; owner: "his neck looks invisible" → the open modern collar left a dark gap, the Brodie sat high and the skull poked through its shallow bowl, leftover cap/headset fragments floated by the ear → WWI stand collar fitted to each avatar's neck edge, helmet_fit() (smallest scale, then lift, holding every head vertex inside the bowl), loose head islands < 100 faces deleted; black/dark squares on the 1914 field → corridor rects overlap at the jog corners, two coplanar lids there render black → the later lid's faces inside earlier rects deleted (ray-cast found the object; a vertex-group fix first was wrong); white void through the dugout cut → earth is not modelled behind the timber → room ceiling, end wall with door, stair shaft walls/roof/floor boarded in; communication-trench beat showed only flat field (2 m trench, 1 m wide, grazing camera) → camera drops into the trench looking along it at the ration party; Hermite overshoot through earth on the new keys → hold keys (zeroed tangents), camcheck "never"; shell burst was a dark solid blob → 4D-noise density volume with soft falloff + short fire core, rising column; end shot blocked by the parapet → camera above it. VO kit: numbers merged ("7 hundred" → 700) and compounds joined before WER. Kaggle was tried for free GPUs: the API works but new accounts can't run notebooks yet. Open risks: thin white line under the stair treads at 62 s for ~1 s; soldiers' collars are plain bands (no buttons).
- 2026-12-15 · Prop film (WWI synchroniser, new). ROOT CAUSES found and fixed: supplied planes are single meshes with prop + engine baked in → models.js splits triangles by centroid around the measured hub (prop slab / engine drum / cut boxes), verified with colour renders; the Fokker and Avro models carry their own guns → cut boxes, our LMG 08 / Lewis placed instead; the LMG 08 model's muzzle is at −z → rotated π (was mounted backwards); the Hotchkiss sat half inside the cowl (cowl top measured y 0.50) → raised to 0.64; Garros wedges pointed into the blade (invisible) → V apex toward −z on the blade's back face, checked from 4 angles; slow-motion bullets crossed in one frame at 1/60 → film-time cadence at k=1/400, badge says only SLOW MOTION; static A-pose pilot → procedural skeleton (measured joints, distance weights, armpit penalty, skeleton bound after updateMatrixWorld — was stretched), measured hand axes, finger curl sign fixed; x-ray by transparent skin gave a white haze → clipping-plane cutaway + a fuel-tank box (Object_9) hidden mid-cutaway since it hid the rod; prop blur disc invisible from the cockpit (brown haze fills the frame, no edge) → brass tip ring + blade smears; OTS shots blocked by the parasol pylon → camera on the centreline between the legs; gap shot blocked by flying wires → front three-quarter; Avro victim hidden behind the Fokker's wing → camera higher, victim 42 m ahead; ENGINE OUT caption over the plane → plane framed low. Later in the same pass (thumbnail close-ups exposed them): the Avro's Lewis sat behind the top wing's trailing edge (wing chord measured z 2.0–2.9, gun was at 1.55; posts ended in mid-air) → gun on the centre section, posts reach the skin; the Lewis model is 6.5 cm off its own centreline and its drum is at local z −0.2 (code assumed −0.05) → measured targets; Strange's hands were 0.5 m short of the drum (half-crouched) → he stands on the seat and leans in; the hang shot framed the plane root so he drifted to the frame edge → framed on the gun he hangs from. Open risks: no German soldiers in "caught"; shop cowl texture looks fluffy under point lights; Strange's plane was a Martinsyde (Avro used as stand-in, noted in README).
- 2026-12-15 · Prop film v2 (owner feedback). ROOT CAUSES: the hanging pilot's leg kick put the feet behind the hips (target z went negative on the back swing) → feet only swing forward of the hips (kL/kR = max(0,±kick)), checked in hang stills 0.05–0.7; the gap-shot gun origin was the breech (SPA z 0.05) not the muzzle (1.15) → fixed; the gap-shot sound cue used a guessed firing phase → computed from the same FIRE_PH the picture uses. Explainer rebuilt for non-technical viewers (owner: "show a gap opens, it fires one, the other gap opens, it fires again"): head-on timing dial whose blade line turns with the 3D blade (checked against a head-on camera: 28° dial = 29° screen), red WAIT zone ±0.4 rad = blade width + gun offset, FIRE! 34° after a blade clears, a guide line + ring on the propeller plane coloured red/yellow/green, a glowing tracer that flies through the ring in each gap, a turns + gaps counter. Open risk: one round per gap is a simplification (real LMG 08 ~1 gap in 5) — stated in the README.
- 2026-12-16 · Owner review 2: pipe film open end looked empty ("invisible") + asks for an outside view of the growth, visible atom shake/spread, an x-ray of 1 m growing. ROOT CAUSE: makeTube built one outer skin, so an open end showed nothing behind the near wall → steel tubes (pipeMat) are now hollow: bore (12.7 mm wall, mill-scale grey) + bare-steel end rings, clip planes shared by all three materials. Added: open shot ends on a side view with an x-ray ghost of the end at dawn + the new 60 cm lit yellow; atoms block 7×7×4 held in frame, shake (heat) and spacing (spread, shown) split, bonds stretch, white cold-size outline + outward arrows; grow shot backs straight out of the cut face (was passing through the wall: grey frames) then widens to an x-ray metre whose hot end ring pushes past the cold one (× 100, labelled). Verified with stills of every tube shot. Open risk: none known.
- 2026-12-16 · Owner review: pipe film hands/body + prop film legs/tracer/explainer. ROOT CAUSES: welder's "open stop-sign hands" → curl() bent the Rocketbox fingers about −z (backward) with too small a range → +z measured, power-grip range; the stinger sat beside the fist → one curl amount per finger stopped when the middle phalanx touched → per-finger (MCP, PIP) search for the closest clear wrap + thumb wrap, handle seated 1.5 cm behind the knuckles, no post-wrap lift (HANDQC ≥ 0.5 mm); hunched touch + crossed "stump" arm + stop-sign recoil → new reach/reflex/look-at-palm sequence, left hand cradles the wrist in front; pilot's legs faced backward → pilot.js leg flip −1 twisted each thigh 180° (s0 already uses −FWD) → flip 1; tracer behind the plane → the streak mesh trails 0.5×len behind the bullet and was 8 m long from 1 m past the muzzle → length clamped to the path flown; added a one-round sync explainer (new VO line, shot 18, engine ghosted, blade timed to the words, dial/tags from the same angle). Verified with 4-side close-ups, film-camera stills, HANDQC. Open risk: the rough far-wall texture in the cutaway still reads a little like stone.
- 2026-12-15 · Pipeline film (thermal expansion loops, new). ROOT CAUSES found and fixed: the pipe looked dark brown → makeTube's triangle winding faced inward (we saw the inside of the far wall) → index order fixed, u flipped so the stencil reads; the welder floated and flailed → Bip01 spine local x is TWIST, z is the forward bow (measured: +0.5 rad on z moves the head 27 cm) and the IK targets were out of reach → measured axes, worker placed at reach, two-handed stinger grip; palms faced away → aimHand N is the direction the palm FACES (pass −n for a surface normal n); anchors/pedestals black → the Poly Haven concrete scan has mean 79/255 → derived conc_cast_1k.jpg (desaturated, levelled to ~165); black sky in Alaska → the sky box (±20 km) didn't reach x 30 km → sky + stars follow the camera; a fake hot spot on the thermometer → the HDR's own sun → HDR clipped at 2.5; black specks over the pipe in the crack → oil droplets seen head-on → side camera + a ballistic fan sheet + finer streaks; stones poking through the pipes → stones scaled 0 along both lines; the slide shot's red travel mark was inside the steel plate (y 0.432 < plate top 0.44) → 0.443, arrow brought into frame; the loop fly-over jumped from the leaking line to an intact one and spent ~1.5 s on blurred sand → the line stays broken/leaking in shot 13, look target eased with smoothstep, cubic whip; inline `//` comments swallowed code twice (python edits joining lines) → `node --check` on a .mjs copy after every scripted edit. Voice: WER 0 after normalising spellings (tonnes/metres, numbers) in kit/vo.py. Open risks: Alaska mountains low-poly; trucks boxy; the stencil on the grow shot reads mirrored from one side.
- 2026-12-15 · D-Day film v2 (owner review of v1). ROOT CAUSES found and fixed: POV fingers bent backward → the Valve rig flexes about +Z, code used −Z; POV arms never reached the gun → arm model is 0.72 scale (0.41 m reach) and the body sat ~0.9 m from the targets → holder ×1.39, body placed so its head bone is at the camera eye; gun POV hid the hands → eye at the reachable spot, view tilted ~30° down, wider lens (measured hand-to-grip 0.036 m); ships broadside → liberty/battleship models are long on z with the bow +z (yaw π), the Fletcher long on x with the bow +x (atan2(−f.z, f.x)); "black backside of the ships" was the HDR's tree line on the horizon → sky dome shader that skips the 0–9° band; destroyer slid sideways ~170 m/s → now runs down the sightline at ~6 m/s; binocular seam was two separately feathered circles → one blurred union mask; bombers in a grid → loose groups; crowd legs/arms static or zombie-armed → run gait with pumping bent arms against the legs, all crowds now translate (beach, bluff, trench, night); bluff 42 m/55 m (~55° max) → 27 m/82 m (~26°); trench walls 2 m → 1.15 m with sandbag parapets both sides; phone handset at the far ear → camera moved to that side; third-person dive (run, curl, hands over helmet); film too dark → exposure 1.45 inside / 1.15 out, interior env 0.3, lamp 6; bombs now fall visibly, light the ground, leave craters.
- 2026-12-15 · D-Day v2, gun hold (owner: "doesn't make sense"). ROOT CAUSES: GP.grip was 13 cm off the real pistol grip (guessed; measured now from the mesh's vertex slices: (−0.26, −0.02, 0.032), stock top (−0.46, 0.11, 0.032)); the POV body sat with its shoulder 0.3 m behind the butt, so the arms reached out straight; IK set no wrist orientation, so palms never faced the grip/handset. FIX: hand axes measured per rig (POV: fingers +X, palm +Y; grenadier: fingers +Y, palm +X left / −X right) → aimHand(); gun shots are now third person (3/4 front + over the shoulder): crouch solved so the shoulder joint sits at the butt pocket, right hand round the grip with the index on the trigger, left hand on the butt; phone hand closes round the handset bar.
- 2026-12-14 · D-Day bunker film (new, autonomous overnight build): kit models had no colour/texture (owner flagged) → ROOT CAUSES: (a) Lorraine battleship + one P-47 use KHR_materials_pbrSpecularGlossiness, which three r160 ignores (white) → converted with gltf-transform metalrough; (b) MG42, belt box, hedgehog edges, Fletcher hull, Kar98 bolt, trench mud have no textures and mostly no UVs → skin.js: object-space triplanar Poly Haven textures + procedural rust streaks/grime/chipping. Assets cut 212 → 42 MB (resize 1k + webp + Draco). Other defects found in stills and fixed: lens values were treated as focal lengths but look() takes vertical FOV (first frames looked like 22° telephoto) → all shots re-set; IBL lit the closed room like outdoors → inside envK 0.16 + lamp + cool slit fill; gun POV saw no hands (camera aimed past them) → camera rides the gun (gunCam) and the gun aims (aimGun) at the action; wing wall hid the whole landing zone from the slit → wing wall 3.6 m, landing zone 300–1000 m down the beach (inside the range marks); "wooden_beam" was a flat frame, not a stake → procedural logs + mines; kit crates carried US/Soviet stencils → procedural German ammo boxes; stakeTarget crashed after the beach moved (filter empty) → fallback; sergeant faced away from camera → face-relative cameras; handset hidden by a later visible=false → set after the pose. Voice: "mined stakes" heard as "mind stakes" → reworded; 1.2× atempo to the reference pace (88 s). Later pass: smoke/bombs "never visible" → probe was wrong (DBG runs before the frame resets puffs; read values in a DBGOUT getter after render) and the real cause was placement: the smoke screen sat above the slit's top lip (raycast showed every puff hidden by the embrasure box) → smoke now low on the sand inside the slit's view; MG42 barrel glow/muzzle/barrel smoke were 9 cm below the real barrel (GP points guessed, not measured) → measured the model's vertex slices, GP on the real axis, glow only inside the jacket; climbers hidden behind the bluff brow → side view along the face; trench-rim soldiers off-frame → placed on the rim; destroyer "aims" shot too wide → FOV 9→3.2 on the forward guns; sound design was 12 dB under the music → EXTRA_GAIN 1.8, music 0.5.
- 2026-12-14 · Carrier v2 round 3: (1) "ghost wheels" floating near the jet = the wheel split's g2.setIndex() had been swallowed by a trailing // comment, so every wheel pivot spun a full copy of the gear → fixed, and grepped story/detail/world for code hidden in comments (none left). (2) Hook point looked like a plank/letter → forged hook head (shoe, forward toe, round cable throat) per real tailhooks; cable V anchors in the throat. (3) Slingshot not understood → nose close-up (launch bar drops into the shuttle, holdback to the deck), side section through the ship (shuttle → connector → steam piston in its cylinder, steam filling behind), slow-motion end of stroke (shuttle stops, bar slips off, jet free). MPH counter moved up so labels stay clear.
- 2026-12-14 · Carrier v2 owner review round 2 (fixed): tailhook swung UP (shank points aft, so +x rotation lifts it → negative, now a striped shank + J-claw point that rides the deck); hook POV shot over the 4 highlighted cables; wheels didn't spin (gear is one merged mesh → wheels split into own pivots; first try moved the whole gear because the split shared the position attribute and translate() moved it → clone attributes); afterburner cones sat off the nozzles (measured nozzle centres ±0.9, 1.8, −9.27; soft crossed-plane plumes); deck-edge lift looked like it floated outside the ship → inboard lift well cut in the deck into the hangar; slingshot not understood → launch bar + shuttle lit/labelled, deck cut open along the track through the launch with the steam pistons labelled; climb-out too steep/filmed from behind → shallow climb, side view; CARRIER KIT panel removed (covered 30% of frame); close shots widened. Twice a trailing `// comment` I appended mid-line commented out the rest of a statement (syntax error / ReferenceError) → node --check + a still pass after every edit.
- 2026-12-14 · Carrier film REJECTED by owner → rebuilt as v2 "How a boat becomes an aircraft carrier" (≈98 s), shot for shot on the owner's reference video (same beats/shots, paraphrased script, CARRIER KIT checklist + coloured keyword captions, a cut per beat). ROOT CAUSE of "jets fly backwards": world.js loadJet picked the nose by the canopy-glass centre, which landed on the tail → now the narrow end of the fuselage (verified with a marker at local +z). Other defects found+fixed in v2: boat rode ~1 m high (JS wave height ignores Gerstner xz shift → calm sea for the boat + deeper draft); hangar point lights 120 cd blew the hangar to white (a DBG override is reset by the frame code, so that first test was void) → 22; x-ray hull looked uncut: GLB materials are DoubleSide, so the far wall's inside showed as hull → back faces grey; deck-edge lift sat under the deck overhang → moved outboard; whisper writes numbers as digits ("60", "5,000", "hanger") → W() aliases; 152 packed jets vs the "60 planes" claim → 64. Deliberate deviation: reference says "fold their wings"; F-15E wings don't fold → "pack them in tight".
- 2026-12-14 · NEW film (personal, NOT for the channel: the jet is CC BY-NC-SA, no OrbiTransfer branding): media/carrier-film "How an aircraft carrier launches and catches jets" (117 s, 1080×1920, 35 fps). Real-size world: CC BY carrier/destroyer/boat + NC F-15E (hook + launch bar added), Gerstner ocean with ship-frame wake, non-skid deck shader, catapult/arresting engine/hangar/reactor cutaways (three.js intersection clipping, back faces grey), 6×19 cable macro, Rocketbox crew. Defects found+fixed: Object3D.clone JSON-copied jet userData (mesh refs) → renderer OOM crash (cleared userData); derivative bump on non-skid → per-pixel sparkle (world-space normal map, faded by distance); deck has a coplanar downward twin → DoubleSide for cutaway showed it as a bright patch (deck kept one-sided); parked jets off the narrow bow (now raycast-placed on the deck, clear of landing strip/catapults); far sun glitter moiré (lobe widens with pixel footprint); HDR sun reflected by the rough deck through a coarse mip = big square glow (env copy with the sun clipped, key light is the sun); lowered JBD ribs lay on deck as bars (hidden when flush). Rendered on Actions (render/carrier-film).
- 2026-12-13 · NEW film (not posted): media/microsd-film "How a microSD card holds 2 TB" (79.9 s, 1080×1920, 35 fps). Owner rejected flat/2-D stages and the pinch grip ("glitchy") → all 3-D: card.js to spec (outline+notch, epoxy body+ridge, raised copper, 8 pads, 40 µm dies staircase, gold wires), nand3d.js (13-layer chunk with real plates/pillars, 270° cell that opens ring by ring), hair with cuticle geometry, desk, HDRI + drifting key/fill/rims, SAO, no bloom, Fritsch–Carlson camera. Defects found+fixed: die staircase stepped the wrong way (upper dies covered the lower bond pads) → dieX steps +x; XR window floats printed as `494.692.0` in GLSL → toFixed; hidden left hand of the avatar dangled over the card → IK it down/back; electrons inside solid rings were invisible → placed on the open cut faces; SAO gives black NaN blocks below ~0.2 mm depth scale → SAO only d > 2e-4; pinch grip looked like a fist → card resting on the index pad (contact 0.04 mm, Loop-subdivided hand). Rendered on GitHub Actions (render/microsd-film, 20 runners). Open: tower outer faces still show faint stripe beat. · v2 (owner: explain how data is stored + read, ≤2:30): +7 lines (no power, file=numbers=bits, photo pixel R/G/B 8-bit, H=72, 48 kHz samples, 30 fps video, read back to light) → 138.8 s; new phone.js (1080×2340 screen shader with RGB sub-pixels, mip fade, canvas apps). Defect fixed: screen app switched while the camera was at pixel scale (black frame) → switch after pulling back.
- 2026-12-13 · Interchange film (media/interchange-film, not posted). Owner: driver hands glitch / arms wrong, ramps wavy, graphics not real enough. Root causes: driver.js passed a world POINT as the IK pole (kit twoBone takes a DIRECTION) → elbow plane followed the car's world position; per-frame finger re-solve; raw path curvature as steer. Fixed: car-frame pole dir, seat +6 cm (elbow 121°→101°, measured), grip solved once and carried by the wheel, steer = atan(2.8·κ)·15 averaged over the road ahead, head/lean/breath. Ramps: roads.js prof() = straight grades + parabolic vertical curves (was smoothstep per knot), flyovers 320 m approaches, max grade 8.9 %. Hero cabin hollowed (traffic body was solid across the cabin), detailed wheel (grained leather, airbag dome, spokes, buttons), dash grain, vents, stitch. Tested: stills + hand clearance sweep (0.5 mm, no penetration). Open: full re-render + owner review.
- 2026-12-12 · NEW film (not posted, owner said don't post): media/engine-film "How a car engine works" (183.6 s, 1080×1920, 35 fps by owner choice). Owner rejected a low-poly cut as "shit" → rebuilt on kit/hd.js realistic PBR: engine4.js (real-proportion inline-4, 86×86 mm, cutaway hatch), systems.js. Defects found+fixed: firing order KIDX was [0,2,3,1] (didn't match the crank throws) → [0,3,1,2]; firing-order words took the wrong "one"/"four" (line opens "One cylinder…", whisper hears the first "four" as "for") so bangs/HUD missed the words → nth fixed, cues verified to the ms (89.25/89.55/90.11/90.59); stroke ease ended 0.25 s early so TDC missed "Spark!" → ends on the line; particle sizes were in pixels ×depth (huge blobs near camera) → metres × screen scale (systems.js PSCALE); camera matrices were stale for callouts/badges in the frame they changed (hd.js look() now updates matrixWorld); subtitles were letter-timed and lagged a word → word stamps (window.SUBSTARTS hook in hd.js); voice: "lid" heard as "lead", weak "Spark!" → re-picked takes by emphasis (Boom 2.9×, Spark 2.9× line RMS). Sound: sfx.py, one synthesized bang per on-screen firing (258) from the picture's own θ table; final mix whisper-checked line by line (all clear). Open: not posted/deployed.
- 2026-12-12 · mouse film v2 (owner: "show an actual hand… zoom without cut till the micro fibres… close to real life"): rules hard-coded in VIDEO_PLAYBOOK "REALISM + CONTINUOUS ZOOM" + CLAUDE.md. Rebuilt: Rocketbox person (kit/models/rocketbox-male16/files.json added) with branded shirt, hand IK on the mouse; one log-distance camera track; real-scale fibres (fibres.js); detailed inside (mouse.js detail(): die+pixels, SMD, MCU, switch section, encoder beams; ghost() x-ray; explode()). Defects found+fixed: kit `look` near plane fixed at 4 mm hid micro scale → near/far from distance per frame; ghosted parts lost per-frame materials (LED, encoder sensors) → excluded; hand flip by rolling looked wrong → nose tipped up about the back edge.
- 2026-12-12 · NEW film (not posted): media/mouse-film "How a mouse works" (91.2 s, 1080×1920, 35 fps). Owner: no orbitransfer.com end card, brand inside the scenes → kit/hd.js gets `window.NOENDCARD` (default off, engine film unchanged); mark/name on mouse palm, PCB silkscreen, mousepad, monitor wallpaper, mug, wall poster. mouse.js = real-size code-built mouse (hollow shell, hatched cut). Defects found+fixed: kit treats the last line key "end" as the end card (black frame + hidden subs) → NOENDCARD flag; shellGeo/patchGeo winding inverted (shell showed hatch) → swapped; tube() checked pts.isCurve (undefined on THREE curves) → instanceof; lens cut used constant 0 instead of the mouse's world x → -mp.x; ball-mouse tail shot left the mouse hidden. Sound: sfx.py synthesized, cued from the picture (dump_cues.cjs): switch snaps, wheel detent ticks per slot edge, shutter, report blips, ball rumble. Open: not posted/deployed.
- 2026-12-08 · Owner: spaces are Classic or Workspace (no "Flexible"); inside a named space the look is fixed for everyone (switch buttons hidden in nav, Work bar, rail, phone menu; a flip by address goes back to the space's look). Workspaces open without login: closes after 4 h (closesAt work w/o user), Work bar shows "Closes in h:mm:ss" + "Log in to keep it" / "Keep it" for the creator → POST /api/spaces/[slug]/keep (login + owner key) puts the account on the sealed meta (orbit_space_set_meta, migration 046) and keeps everything (orbit_workspace_keep_all). Login page shows why you came (?why=workspace|notes|files|pro); intro text updated. Tests: spaces.test 4 h rule; Playwright (mocked API): Classic space from Work → Classic, no switch; Workspace signed out → Work look, clock, login link with context banner.
- 2026-12-08 · Owner: create-space passcode shows its minimum ("at least 6 characters" anonymous, 4 named) and live warnings under the fields (LuTriangleAlert, red): "Too short: N more characters needed", "The passcodes don't match". Screenshot checked.
- 2026-12-07 · Owner: notes 5/10/20/30 min for everyone (anonymous too), then 1 h (logged in) and 4 h (Pro) on a second row, locked ones invite to log in / upgrade. Files: logged-in free accounts now get a 1-hour life (lib/plans.ts SIGNED_IN_LIFE, 5 GB quota via orbit_send_open); the Send panel shows 🔒 1h (log in, free, still private) and 🔒 7d (Pro). Screenshots of both forms checked; tests 98 pass.
- 2026-12-07 · Owner: note life by account: signed out max 30 min, logged in max 1 h (default), Pro/Business max 4 h (lib/limits.ts noteLife/NOTE_MAX, enforced in /api/bubbles via planOf; postBubble sends the login). Locked choices show 🔒 and a prompt: "Log in · free" (stays private/anonymous) or "See Pro". Tests: notelife.test.ts (3); screenshot of the guest form checked.
- 2026-12-07 · Owner: notes 1 h by default, max 4 h (lib/limits.ts BUBBLE_LIVES 1/2/3/4 h). Notes on HQ globe: public notes add geo_events kind 'note' (IP city, never anonymous), orbit_admin_pins returns `notes`, yellow #ffd23f layer. Workspaces (migration 045): a space made as Workspace needs a logged-in account (POST /api/spaces 401 without), never closes (closesAt null for meta.work+meta.user), files/notes/tasks in it kept (orbit_workspace_keep, +100 y), 5 GB cap per workspace (transfers POST, orbit_workspace_used); public.workspaces records account, IP city, time. HQ: globe switch "Orbi Transfer · Classic / Workspace"; Workspace globe shows teal dots + table (title, host, account email, place, made, people, files+size, notes, tasks, downloads, last active; counts only). Tests: npm run check; SQL rolled-back insert check. Not yet seen: HQ screen live (needs your admin login).
- 2026-11-21 · NEW (owner): anonymous objects with a download limit burn the moment the last allowed device has the whole file, live on every screen (no reload); one device counts once. Migration 045 APPLIED (orbit_unlock_check2 / orbit_received2, used only for objects tagged anonymous): a device already counted is not counted again (unlimited and limited) and may fetch again while it lives; limited: counted at unlock as before, the receiver now also says "received" (r.tell) → 'got' event; when distinct got devices ≥ max the row is deleted, /received removes R2 copy+preview+ticket, the downloader's page fires orbit:burned → Void sync {og} + beam gone + toast. Device key: lib/transfer.ts dk = sha256(persistentId:objectId) (same in every tab, different per object, raw id never sent); server hashes it again (anonEventId). Pattern bug fixed everywhere: the live "+1 download" (sync od) was said on every landing, on a 2nd download by the same device, and even on gone/sealed/report → now only when the server says it was a NEW count (orbit:counted; downloads.ts no longer says it). SQL tested on the real DB in a rolled-back block (A twice = 1; limit 2: B seals, C refused, A may refetch sealed, B's receipt burns; unlimited D twice = 1; wrong pass still counted as fail). NOT yet tested on real devices. Open: a device that unlocked a limited object but never finishes keeps it sealed until the 10-min cap.
- 2026-11-21 · Classic bar: "Your spaces" pill sat on the logo (owner screenshot ~937 px). Root cause: foldKey didn't include the spaces pill, and the logo could shrink in its column so the fold measure was wrong. Fix: foldKey + mySpaces.length/parked; .brand min-width max-content; new fold level 3 = emblem only (FOLDS 4: 1 labels, 2 links, 3 emblem, 4 middle row). Measured 1920–800 px: full name ≥1100, emblem below, no overlap.
- 2026-11-21 · HQ globe white visitor dots: plain 2.25 px dots like the others (no glow, ring, size growth) (owner).
- 2026-11-21 · Login "Continue with Google": Orbit glass pill, site font, white chip with Google's G (public/brand/google.png from the owner's image), arrow; Google's real GIS button lies invisible over it (scaled to cover); where it doesn't, the pill runs the Supabase redirect. Not click-tested with Google here (sandbox blocks gstatic).
- 2026-11-20 · Owner: "let me drag anything out of the glass". Three clamps kept things in the area: lib/map.ts pin() (0..1), place() (pinned spots clamped, and the drawn rect via at()), OrbView clamp() (balls kept in the area box). Now a hand-moved thing may sit up to PIN_OUT (2) areas outside on every side; new things are still put inside. MapWorld takes an `extent` (area ∪ everything dragged out) so panning and Fit reach it all. The screen-edge wall while dragging stays (zoom out to go further). Tested (local, mocked lists): task panel dropped left of + below the glass stays there after reload, view fits to it; a ball dragged past the glass's left edge stays there.
- 2026-11-20 · Spaces panel redesigned (owner: "too much text; first only Browse and Create; name, passcode, confirm, your name as host; width from the screen"). + Space opens on two big choices; Browse = one search + cards with "Host · name" (+ a small link for anonymous codes); Create = Named / Anonymous, name, passcode (optional for named, empty = open), confirm, your name · host, Flexible / Workspace only, one-line hint. Host stored in the sealed meta (`host`, new spaces only), returned by search and /enter, shown in the room header. Width clamp(360px, 62vw, 920px); fields 2 columns ≥560 px. Screenshot-checked at 1600, 1300, 390 px (mocked search).
- 2026-11-20 · Owner still saw open-void files in Ghost World. Root cause: turning anonymous on left the open void's balls on screen until Ghost World opened, and a join answer that arrived while another space was being set was dropped with no retry. Fix: anonymous + no space empties orbs/notes/tasks/incoming at once, `visible` is [] in that gap, the join is retried every 4 s until in. Also the member row overran the page in a busy Ghost World: anonymous spaces list only who is online, any space shows at most 5 balls + "+N more".
- 2026-11-20 · Ghost World was the open void seen anonymously (owner: "public void uploads show inside anonymous"). Now its own worldwide room: lib/ghost.ts, an anonymous space with fixed slug anon-0-ghost (made on first join by ghostMeta, no passcode, fixed content key, never closes; the 7-day anon reaper may delete it, it is remade on the next join). Anonymous on and not in a space = joined to Ghost World at once; Void.refresh shows nothing of the open void to a ghost and heard() ignores the open void's rooms; Exit in Ghost World ends anonymous; leaving another anonymous space returns to Ghost World. Migration 044: its roster = ghosts of the last 35 min, old rows cleared on join. Downloader % moved under the downloader's ball (owner).
- 2026-11-20 · Downloaders live check (orbitransfer.com, 3 browsers, 60 MB file, throttled): sender saw "downloading 5% → 13% → 24%", "paused 24%" ~8 s after the downloader went offline, "canceled 28%" when the download died. Found + fixed: a file already fetched for the card's preview (videos/photos ≤400 MB start on opening the card) never reported → peek.ts reports asked-for fetches (guesses stay silent), landed() always says "got it". Sizes ×1.35 (tiny at 62% zoom), the ball's letter is the alias's first letter.
- 2026-11-20 · NEW (owner, pick #3 "Beam" of 20): anonymous spaces show the sender who is downloading their file. Downloader's page (UnlockPanel, lib/downloads.ts) → lib/dlprog.ts `orbit:dl` → Void says sync {dp:[{o,w,f,e,z,t}]} in the space room only (≤1/0.8 s, heartbeat 2.5 s). Sender (only its own balls, only space members, never itself): beam of dots + the downloader's colour ball + alias; "downloading 42%" green, "paused 42%" orange (quiet 7 s = their internet dropped, or stalled 6 s), "canceled/stopped 42%" red, "✓ got it". Several: one column, running first by %, max 4 rows (+N more). Tests: dlprog.test.ts (5). Live check: see next entry.
- 2026-11-20 · Anonymous "Enter space" slow after the passcode was right. Root cause: on submit the browser looked the code up a 2nd time, then ran PBKDF2 (2×310k, ~1 s on phones), then the server read meta and roster one after another. Fix: lib/space.ts `warmPassKeys` derives the key while the passcode is typed (AnonCard), the live check's slugs are reused (no 2nd anon-find), join route reads meta+roster in parallel. Tested: Playwright, mocked server: click → space open 0.4 s, 1 lookup.
- 2026-11-20 · Anonymous card: duration chips uneven (Pop button rules leaked in) → even 5-column squircles, number over MIN (html:not(#_) scoped, `all: unset`). "Look around" → "Ghost World" (ghost icon, "no device, no location, no identity"). Screenshot-checked at 452 and 360 px.
- 2026-11-20 · Upload speed setting removed (owner): always full speed. lib/net.ts lost upSpeed/setUpSpeed/netCongested (an old stored "gentle" is ignored), cloud.ts breather and p2p back-off gone, Send panel field removed; net.test updated (gentle test removed with the feature). npm run check: 90 tests pass.
- 2026-11-19 (owner: "Work: everything adapted to its look; PNG + one colour; light mode unreadable"). Work tiles: one
  accent tint (--w-tile, light + dark), big file type centred; ball stats as a straight row above the tile
  (.orb-statrow, the twin OrbStats renders; Classic shows the curved line) with the bubble name in a chip above it;
  same tint in containers and the opened container. Light mode: ran scripts/contrast-scan.cjs over canvas, anonymous,
  spaces, tasks, notes, share → fixed: anonymous card stays dark (white text), knock box, dim notes, task keep buttons,
  name/stat chips, disabled buttons. Remaining 2 per screen are hidden drop hints. RELEASE r-2026-11-19-work-look.
- 2026-11-19 (owner: "HQ All time: no white visitor dots"). Root cause: the data was there (214 spots; IN 36) but
  each visitor dot was 1.75 px with a black edge, and in Indian cities the DOM "last GPS seen" pins sit right on top.
  FIX (admin/Earth.tsx): visitor dots 3–9 px by device count, soft white ring + glow. Verified with a rendered globe.
  Also: DELETE on the ball turns into a red band with black text on hover / press (owner: make the click obvious).
- 2026-11-19 OWNER PICK: ball indicators = design #31 "Curved text" with line icons, live = green dot; opened count (eye) REMOVED by owner — only live · downloaded · DELETE
  (gallery: claude.ai/artifact/82JyqZQ2wmjhgUWQh6bPJR). OrbView OrbStats: live · opened · downloaded · DELETE (own) as
  words along the orbit (r 71, ball = 100); used on single balls (Classic + Work) and in the opened container
  (BubbleZoom, from 34° so it clears the download/lock buttons; its trash moved into the line). Container blob: plain
  line (.grp-stats). File-type icon gone from balls, container members and zoom. Top bar: Send pill and + removed; a
  white "+ Space" opens create-space. RELEASE r-2026-11-19-curved-stats. Verified Playwright: void, container, zoom.
- 2026-11-19 (owner: "every bubble defaults to Classic; switching to Classic doesn't change"). Every browser drops
  looks picked before 2026-11-19 once (lib/skins.ts RESET) and no longer pulls the computer-remembered look back:
  Classic (Orbit, vivid) unless someone applies a style or their account carries one. Verified: an old browser with
  ring+mono loads Classic; Apply Orbit turns its own "ring" ball into orbit and the server gets it. Arc a bit smaller
  again (r 56–72, 26° parts, 7° gaps). RELEASE r-2026-11-19-classic-default (open tabs reload when idle).
- 2026-11-19 ROOT CAUSE of "hide/show + style apply never reached floating files": .vercelignore had `live/` (meant
  for the root Cloudflare Worker) which also dropped src/app/api/account/live/ from every Vercel upload → 404. FIX:
  .vercelignore anchored to `/media/` `/live/`; route renamed /api/account/floating anyway. Rule: never name a route
  folder `live` or `media`. Arc made smaller (r 56–75) with clear gaps between parts.
- 2026-11-19 (owner design): the three circles became one curved glass arc (OrbView ARC/sector, SVG in ball units):
  views · downloads · destroy (yours, red, data-destroy) or live viewers; rounded corners via a round-joined rim+body
  pair; 11 px numbers, 13–16 px icons. Bug found while testing: `.orb-arc .seg path` also painted the icons' own paths
  dark (fixed: `.seg > path`). RELEASE bumped (r-2026-11-19-accounts-arc) so open tabs reload when idle — the owner kept
  seeing old builds in long-open tabs. Verified: render desktop/phone, delete segment fires DELETE.
- 2026-11-19 (owner: "I hid the name, the current bubble still shows it — fix from root"). Root cause: name and style
  live in each object's stored tags, written once at send; account changes only reached new sends. FIX: migration 043
  (orbit_user_live / orbit_user_retag, scoped to the account's own sends) + /api/account/live { show | skin }: the
  account switch and Style → Apply now rewrite every object that account still has floating, from any device (spaces
  and anonymous objects untouched). Tested retagName hide/show round trip.
- 2026-11-19 (owner: "Apply a style: my current bubbles don't change"). Root cause: each object draws the style it was
  SENT with (tag k=); Apply only changed new sends. FIX: Apply fires "orbi:restyle"; Void restyles the user's own live
  objects at once and POSTs /api/transfers/[id]/skin (owner key; retags k= so every screen gets it). Same pattern bug:
  /wire rebuilt the name without the newer tags (long life l=, account mark v=/c=) — both now use spaces.retagName,
  which keeps every tag (tested). Verified in Playwright: own ball orbit→card at once, others' unchanged, 1 server call.
- 2026-11-19 (owner: "a button to hide the name on my bubbles; hidden by default for every user"). ADDED account
  "Bubble name on my files: Hidden | Shown" (prefs.showName, saved at once); /api/transfers sends a logged-in user's
  files with NO name unless showName (default off, also ignores the browser's typed name); applyProfile clears
  orbit:bubble-name when hidden so notes/tasks carry no name either. Verified in a browser on the real Supabase user.
- 2026-11-19 (owner sketch): single ball = bubble name TOP LEFT (.orb-owner), three round buttons curving along the top
  right (.orb-dots: views, downloads, and destroy if yours / live viewers if not; destroy keeps data-destroy), title +
  size/time below; the stats pill and bottom-left trash are gone for single balls (containers unchanged). Renaming the
  bubble name now renames what is still floating (042: orbit_handle_claim rewrites b= on live v=1 objects listed in
  sends; every logged-in send is now recorded in sends, Free too). Verified: Playwright desktop + phone with mocked list.
- 2026-11-19 (owner: "files show my profile name; names repeat — need a unique compulsory bubble name, Gmail-style
  suggestions"). ADDED bubble names (migration 040 handles + 041 HQ, APPLIED): unique a-z0-9._ 3-20, reserved words
  refused; /api/account/handle GET (free? + 3 suggestions from wanted/name/email) and POST (claim/change); the profile
  step requires one (accounts without one are asked once); uploads are signed on the server with account.handle (never
  the profile name), notes/tasks via orbit:bubble-name; HQ Users shows it. Verified: SQL rules, browser flow with the
  API mocked (taken → 3 chips → pick → saved to the real Supabase user, header shows it).
- 2026-11-19: Supabase Auth email now goes through Brevo SMTP (smtp-relay.brevo.com:587, sender "Orbi Transfer"
  <transferorbi@gmail.com>), set via the Management API; codes are 6 digits, 10 minutes; email limit 100/h; templates
  (magic link, confirm signup, reauthentication) show {{ .Token }}, recovery keeps a link. Brevo: SMTP IP blocking had to
  be OFF (Supabase's IPs vary; error was "525 5.7.1 Unauthorized IP address"). Test code sent: HTTP 200.
- 2026-11-19: migration 039 (orbit_account_delete) APPLIED (owner approved). Code screen sent twice on open → Supabase's
  60 s limit showed a red error: now one send per address per minute per page, a friendly "already on its way" note.
- 2026-11-19 (owner: codes came from "Supabase Auth"; wants an email-code login like Claude; Style: white Apply top
  right, nothing changes until Apply, saved to the account). CHANGED: login codes are now Supabase Auth email OTP
  (signInWithOtp/verifyOtp); the server counts a session as logged in only when its JWT amr has otp (lib/otp.ts);
  Resend + login_codes table dropped (039 is now only orbit_account_delete). /login: "Email code" (default, creates the
  account on first use), "Password" (then a code), "Sign up"; Google then a code. Off switch: LOGIN_CODE=off.
  Sender name/address = Supabase SMTP settings (owner: Gmail SMTP for transferorbi@gmail.com) + templates must show
  {{ .Token }}. Style card: picks only mark a choice; Pop got a top-bar `action` (white Apply, stays while scrolling);
  Apply sets skin+palette and saves prefs.skin/pal to the user (lib/profile.ts applies them on every device).
- 2026-11-19 (owner: "admin pages separate + secured; profile page with more; name+colour on my bubbles; OTP on every
  login"). DONE: every /admin page checks the HQ cookie ON THE SERVER (lib/admin-page.ts adminIn) and sends only the
  sign-in otherwise; Users, Payments, Void are now their own pages (/admin/users, /admin/payments, /admin/void; nav in
  components/admin/Pages.tsx; AdminShell). Profile (lib/profile.ts, account page): name, name colour, DoB, defaults for
  sends (life, download limit, password, style) applied on every device; security (change password, log out
  everywhere, delete account with emailed code). Logged-in uploads carry the ACCOUNT's name + colour + tick (server sets
  tags v=1, c=hue from the Supabase user; the browser can't claim a name). OTP: lib/otp.ts + /api/auth/otp — every
  login (password or Google) needs a 6-digit code emailed via Resend, bound to the Supabase session_id; userOf()
  rejects unverified sessions. OFF until RESEND_API_KEY is set. Magic-link login removed. OPEN: migration 039 (OTP
  codes + account delete) NOT applied — the Supabase MCP asked for approval (it contains deletes); owner to approve or
  paste it. Verified: gate (curl with/without cookie), login → wrong pw → code step → wrong code → right code → account
  (mocked OTP API), profile colour + defaults saved to the real Supabase user and applied locally.
- 2026-11-18 (owner: "HQ: a separate Users section, how many new users, all info"). ADDED HQ tab Users
  (components/admin/AdminUsers.tsx, /api/admin/users, migration 038 APPLIED): totals (new today / 7 / 30 days, logged in
  today, active this week, paying, Google vs email, unconfirmed), filters, search, and per user: name, avatar, email,
  age (from DoB), sign-in method, joined, last login, plan (team), sends, paid, last vault sync. Verified with mocked
  data in Playwright; counts checked against auth.users in SQL.
- 2026-11-18 (owner: Google's window showed "continue to ntnfdvmzylxenjqwdsnp.supabase.co"; no paid custom domain).
  FIX: /login uses Google Identity Services on orbitransfer.com (app/login/GoogleButton.tsx) → ID token →
  auth.signInWithIdToken with a sha256 nonce; the old Supabase redirect stays as a fallback if Google's script fails.
- 2026-11-18 (owner: "login/sign-up inside the app too, so a user's things can be seen and managed from another device").
  ADDED components/AccountChip (Classic top bar icon + nav, Work bar, phone menu row) and the account vault:
  lib/vault.ts + lib/vault-merge.ts (tested) sync owner keys (orbit:own:*), notes (orbit:bubbles), tasks (orbit:tasks),
  trash/archive (orbit:trash), name and non-anonymous spaces; /api/account/vault seals it (AES-GCM, key per user from
  ORBIT_SECRET; migration 037 APPLIED); /api/spaces/[slug]/handoff gives a new device its own space pass from a pass
  in the vault (never anonymous spaces). Sync: on login, every 60 s, on tab hide; "orbi:vault" event refreshes spaces.
- 2026-11-18 (owner: "after login/sign-up show a profile: name, DoB; make sure they can log in again"). ADDED profile
  step on /account (name + date of birth, 13+; stored in Supabase Auth user_metadata; Google's full_name prefilled),
  shown right after a first login/sign-up, then on to ?next=; "Edit profile" any time; HQ Accounts shows the name
  (migration 036 APPLIED). Verified against the LIVE Supabase Auth with test user orbi-qa-test@example.com (Playwright):
  login → profile → save → log out (session gone) → log in again → profile shown, reload keeps the session, wrong
  password → "Invalid login credentials". OPEN: owner to delete that test user (SQL editor; MCP hangs on delete).
- 2026-11-18 (owner: "accounts + Paddle + real Pro/Business features, no coming soon"). BUILT:
  accounts (Supabase Auth: email+password, email link, Google; /login, /account; lib/auth.ts lazy client), Paddle Billing
  (lib/paddle.ts, /api/paddle/{config,webhook,portal}, lib/checkout.ts overlay with customData.uid; signature tested),
  plans (lib/plans.ts: Pro 100 GB / 7 days / 200 GB quota; Business 250 GB / 30 days / 1 TB team pool, seats by email),
  enforcement (/api/transfers: size + life by plan, orbit_send_open quota; store/finalize: orbit_send_live sets the long
  life once the copy is saved; name tag l=<min>; sync.ts accepts long lives; formatClock days), history + team
  (/api/account/{history,team}, account page), HQ Payments tab (/api/admin/payments). Migrations 034, 035 APPLIED.
  Upgrade page: only built features, buy buttons, 14-day refund link in cards; unbuilt ideas moved to roadmap.
  Verified: SQL logic in a rolled-back txn (plan_now, seats, lapse, download trigger), unit tests (83), local build,
  Playwright (cards, signed-out buy → login, account redirect, free chips unchanged, simulated Pro session → 1h…7d).
  NOT verified (needs owner keys): real Paddle checkout/webhook, Google/email login against Supabase settings, a real
  long-life upload end to end. OWNER TODO: Supabase Auth URL config + Google provider + SMTP; Vercel env PADDLE_*.
- 2026-11-18 (owner: Paddle domain review needs a refund policy). ADDED /refunds (14-day refund, Paddle as merchant of record),
  linked in SiteChrome footer + menu, Void footer, Terms, sitemap. Terms: "Who we are" (seller name) + "Paid plans" (Paddle reseller line).
  Verified: local build, /refunds 200, links present (Playwright). OPEN: Paddle checkout + webhook + HQ Payments not built; Pro/Business
  features still "soon" (PRO_FOR_ALL=true) — reviewers may want buyable plans. A live Paddle API key was pasted in chat: owner should revoke it.
- 2026-11-17 (owner: "the cancel × doesn't work and doesn't disappear instantly"). Root cause: the ball's button captures
  the pointer for dragging, so the click reported the button, never the × (OrbView). And a cancel waited on the network
  (storeCopy end, the kept copy, an awaited DELETE) before the ball/card went. FIX: × handled on pointerdown; Void
  cancelUp removes the card/ball at once and tells everyone (applySync + beam gone), then removeLater() deletes on the
  server in the background, retried (also on "online"); lib/transfer.ts ends an aborted launch at once (also when cancelled
  before the first byte, which used to start the upload anyway) and a launch cancelled while being placed is removed.
- 2026-11-17 (owner: "WhatsApp sends the same file 15× faster; Full speed looks the same as Gentle"). Evidence (geo_events):
  IN upload 127 MB took 397 s = 0.32 MB/s while the SAME file downloaded in IN at 15.7 MB/s (through the live/ edge);
  ES uploads 10–12 MB/s. Root cause: downloads read via the edge worker next to the reader, uploads PUT straight to the
  R2 S3 endpoint in Western Europe across the whole internet path. FIX: live/ worker PUT /u?s=<signed part link> relays
  the part from the nearest Cloudflare location (only this bucket's f/<id> signed links; R2 still checks the signature);
  lib/cloud.ts put() goes via the edge, falls back to direct after 2 edge failures. Also: Full speed is the default
  (lib/net.ts; a stored "gentle" pick is kept), 6 lanes calm / 2 busy / 1 only after real failures, no breather unless
  parts failed, 8 download lanes. SaveGuard widget removed (owner: it overlapped): "saving online % · speed · others see it once saved" sits in the sending card itself (LaunchDock, ResumeUploads).
  Tests: net.test.ts (full default 8 lanes, gentle 6/3). OPEN: measure a real India upload after deploy.
Severity: C critical · H high · M medium · L low. Status: FIXED (verified how) · OPEN · RISK (to verify).
- 2026-11-02 DONE (owner ask) — HQ "From" filter now covers everything and defaults to TODAY.
  - Default: HQ opens on today (savedSince → today midnight; an explicit "All time" stores the sentinel "all" so it
    sticks, otherwise reopening defaults to today). First overview call carries ?since=<today>.
  - Spaces were fetched from their own endpoint and never filtered — now filtered client-side by each space's `at`
    (creation time): the Spaces tile, panel and expanded table show only spaces created in the window (AdminApp spaceList).
    Objects, activity, countries, cities, anonymous, pins already filter server-side (orbit_admin_overview_since / route).
  - SinceBar: day-oriented quick spans (Today · Last hour · 7 days · 30 days · All time) with the active one lit; the
    datetime picker still allows any exact instant. Phone: 44–46 px tap targets, chips in a wrap grid, full-width date box.
  - Verified Playwright: default load uses ?since=today, Today chip active, date box = today; Spaces shows only today's by
    default and both after All time; phone chip 44 px / date 46 px. npm run check green.
  - NOTE (open): HQ "Void" tab still shows only what is alive right now (ephemeral), so it is not day-filtered; say so if asked.
- 2026-11-02 DONE (owner ask) — HQ Preview: Objects (side panel + full list) have a Preview button. Open objects open
  at once; passcode objects ask for the object's passcode (zero-knowledge: the server never has it, so there is no way
  around typing it — owner chose this over key escrow). Decrypted in the admin's browser only (components/admin/AdminPeek.tsx):
  image, video, audio, PDF, text/links (HTML/SVG shown as text, never run), anything else → Save. Up to 1.5 GB.
  Server: GET/POST /api/admin/transfers/[id]/peek (admin cookie only) → orbit_admin_peek (migration 033, APPLIED):
  counts nothing, a wrong passcode never adds to `failed` (can't lock it for receivers), download limits ignored.
  Limits: device-only objects (no stored copy) and open objects in anonymous spaces (space key) can't be previewed.
  2026-11-02: no size cap any more (owner: "any file size can preview but in chunks"). Each decrypted chunk streams
  into a Blob the browser backs on disk (TransformStream backpressure), so the whole file is never in memory at once;
  the 1.5 GB in-memory cap is gone. Verified Playwright: a 40 MB file (5 chunks) previews to a full-size blob: URL.
  2026-11-02: plays/streams as it loads (owner: "preview should be simultaneous as it loads"). A service worker
  (public/hqpeek-sw.js, scoped /admin, registered only by HQ) decrypts the stored copy on the fly and serves
  /hqpeek/<id> with Range, so <video>/<audio>/<img>/<iframe> stream and seek while loading. Key stays in the browser
  (postMessaged to the SW); nothing sent anywhere new. Falls back to decrypt-then-show blob when there's no SW or a
  browser won't route media through it (AdminPeek retryBlob on media onError). Verified Playwright: 46-chunk video
  played after 20 chunks (not all); img/video/text all render via the SW; text <script> stays inert.
  Verified: npm run check; real route answers 401 without the admin cookie; next dev + Playwright with real AES-GCM
  ciphertext and mocked API: wrong code → "Wrong passcode", PNG 400x300 shown, MP4 (2 chunks, no mime) plays 320x240
  3 s, open text shown with <script> as text, 1440 + 390 px. OPEN: try on prod with a real object (needs admin login).
- 2026-10-27 (C, owner: "opening Orbi makes the WHOLE computer's internet stop, other browsers too", desktop)
  - FIXED? Prime suspect: desktops with location allowed ran watchPosition (maximumAge 60 s) → Chrome on Windows asks
    for a fresh Wi-Fi position about every minute → each is a full Wi-Fi channel scan → the radio leaves its channel →
    machine-wide stalls/drops. Now (lib/where.ts follow): computers never watch; one cached position (maximumAge 30 min)
    every 30 min; locate() uses 30 min cache on computers; fix kept 40 min for the heartbeat. Phones unchanged.
    Verified Playwright 15 s: desktop 1 getCurrentPosition, 0 watchPosition; iPhone UA 1 watch.
  - Also: upload duty-cycle pause is back whenever the line is choking (lib/cloud.ts breather; was only after failures).
  - OPEN: owner to confirm on the real PC. Quick test: location switch off (pin menu) → if the internet no longer dies,
    the scan was it; if it still dies, next suspects: resumed outbox uploads on open (lib/outbox.ts), P2P serving.
- 2026-10-27 (owner: "internet disconnects / slow / Failed to fetch while I work in a space"; location pin can't be turned off)
  - FIXED? (H) Line choking. Root cause found in code (not reproduced on the owner's line): background preview downloads
    (lib/peek.ts) took files up to 100 MB in a space, 3 at a time, 300 MB/10 min, with NO round-trip watch (only uploads
    ran the RTT probe), so a space full of files filled the downlink → router queue full → other pages / API calls time
    out ("Failed to fetch"), Windows flips connectivity. And uploads kept 2 parallel 8 MB parts even when the probe said
    the line was choking. Now: guesses run the RTT watch and are called off the moment it climbs (then rest 3 min); space
    guesses ≤30 MB, 2 lanes, 150 MB/10 min; uploads drop to 1 part while busy (4 when calm, unchanged). OPEN: confirm on
    the owner's real Wi-Fi.
  - DONE Location pin opens a menu with an on/off switch. Off = `orbit:loc-off` (lib/where.ts locOff/setLocOff): GPS
    forgotten, no follow, no auto-locate or ask on load, Nearby falls back to Open. On = asks the browser again.
    Verified Playwright: on → off → reload stays off → on.
  - DONE Task hover card now sits outside the panel (under the row tools on the right). Verified Playwright.
- 2026-10-27 task panel (owner, screenshots): DONE name on its own line, task text under it, both wrap in full (no "…");
  a task without a name shows its line as the title (TaskBoard hasLabel, .tb-title/.tb-text). Upload pill → small "+".
  Header: no "MO's tasks" name any more (owner). Icons: Archive → eye-off ("Hide tasks"), Arrange → gantt-chart lanes icon. Panel compact + wider (384 px):
  shorter rows, Work header no longer reserves 112 px (name "MO's tasks" was cut to "MO'…"), phone rows hide their tools
  until tapped. Lanes (Arranged, spaces only) capped at 68 px (was up to 150 px → the tall empty row); balls now size by
  the real gap between lanes (Void grid k). Verified: npm run check, next dev + Playwright 1440 and 390 (map view).
  Then (owner): a row shows only name + task; its edge is tinted with its balls' colour (first wired sender, else the
  writer); hovering pops a card above it (who posted / assigned to whom, step, "X sent N", time left); phones show the
  same line with the row tools when a task is tapped. Verified Playwright 1440 hover + 390 tap.
  RISK: Arranged lanes inside a real space not checked in a browser (needs a space; mock can't enter one).
- 2026-10-27 big pass (owner report: uploads stuck "uploading", other countries never see files, slow, "0%" on
  download, extra "Landed" step, void freezes when a card opens). Commit on claude/focused-newton-dsxsd0 → live branch.
  - FIXED (C) Uploads stuck forever. Evidence: zecsa2 (Mumbai, 20 MB) "uploading" for 1 h in the DB, nothing failed.
    Root cause: the stored copy went up as ONE XHR PUT with no stall timeout (≤32 MB files were a single request) and
    no timeout on /store calls; a half-open connection hung it for good. Fix (lib/cloud.ts): PUT stall watchdog (30 s
    without progress → network error → retried), 25 s timeout on every /store call, 20 s on the CORS probe; parts are
    8 MB now (lib/limits.ts PART_CHUNKS 1, was 4) so a 20 MB file is 3 parallel parts; pages send `pc`, the server
    signs parts for that layout (old tabs without pc keep 4: no corruption across the deploy; resume records keep pc).
    Tests: limits.test.ts. OPEN: real far-away (India) upload not measured from here.
  - FIXED (H) Uploads slow. Desktops ran 1–2 parts with a pause after each whenever the RTT probe rose (it always
    rises under upload). Now (lib/net.ts) 4 lanes, 2 when busy/serving, 1 + pauses only after real part failures in
    the last 2 min (netShaky). Copying the file into IndexedDB (outbox) now runs beside the upload, not before it.
    resumeOutbox skips a copy this page is already uploading (copying()) — "back online" mid-send started a 2nd upload.
  - FIXED (H) "Other countries can't see files": same root cause as above (invisible until stored) + nothing shown
    meanwhile. FLY_TO_OTHERS back on: others see an "arriving NN%" ball at once (not openable; a tap opens it when it
    lands; fades 45 s after its sender goes quiet, so no dead balls). The public list itself is worldwide (checked SQL).
  - FIXED (H) Download "0% for 10 s": progress only moved per decrypted 8 MB chunk and stored ranges were read whole.
    Now ranges stream with byte counts (cloud.ts readAll/onBytes) and decrypt reports arriving bytes (crypto.ts);
    the edge's first range has a 12 s header timeout before falling back to the bucket. Test: progress.test.ts.
  - DONE (owner) One-click download: no "Landed" screen (same card, "✓ Downloaded · in Downloads", Download again);
    a file already fetched in the background is saved INSIDE the tap (measured 180 ms click→download, Chromium), then
    counted. Phones: only iPhone/iPad still get the "Save" step (iOS drops saves outside a tap); Android saves directly.
  - DONE (owner) Passcode-locked files: no preview anywhere (button, double-click, viewer). Verified in Chromium.
  - DONE (owner) Preview picture = button: pointer + lit border on hover, click opens the preview; a tile when there's
    no picture. Verified (border 0.16→0.5 alpha, cursor pointer).
  - DONE (owner) Notepad: notes and bubbles get an expand button → components/Notepad.tsx (full text, links/emails/
    phones/codes detected + clickable, Copy all, Select all, list of what was found). Verified desktop + iPhone size.
  - DONE (owner) Background download for live viewers (lib/peek.ts): open files ≤25 MB (8 MB low devices; spaces 100 MB)
    newest arrivals first, cap 300 MB / 10 min per tab, visible tab + idle line + not data-saver only.
  - FIXED (H) Void freezes with a card open. Measured: 54 fps → 7–9 fps with a card open. Cause: the full-screen
    .scrim backdrop-filter blur re-rendered every frame over the moving void. Removed (darker scrim); now 48 fps.
    Also `.orb:focus-visible` paused the ball, and closing a card hands focus back to it → that ball stopped moving.
  - DONE (owner) HQ: with "From"/1 h the globe routes are exactly those since then (were per-day route_daily). Each
    route/pin shows times: uploaded at + upload took, downloaded at + took, upload→download gap, pins first/last,
    devices registered/last seen, GPS time; object list shows started / in orbit / each download. Migration 032
    (orbit_admin_pins, geo_events.ms, orbit_received p_ms, finalize records ms).
  - DONE (owner) HQ Analytics page /admin/analytics: per UTC day visitors, new devices, uploaders, downloaders, visits,
    uploads, downloads, data, GPS, peak live, median upload/download time; range/custom dates/country/by day-week-month,
    one unit per chart (People/Activity/Data/Live/Speed), sortable table. Per-device counts start with migration 032.
  - DONE Migration 032 fully applied (owner OK'd): trigger sessions_device_day (as CREATE OR REPLACE TRIGGER), pg_cron
    job orbit-live-sample (*/2), orbit_admin_pins with 'uploads'. Checked: device_days and live_samples fill.
  - RISK: incoming "arriving" balls not re-tested with two live devices here (needs the worker; logic unchanged).
- FIXED 2026-10-25 (C, owner: "if it's visible on someone's phone it must be downloadable") — Objects appeared at
  once and were served from the sender's page until the online copy landed; a sender who closed the tab / locked the
  phone left balls nobody could open. Now (lib/transfer.ts launch): the encrypted copy is saved FIRST, then finalize
  makes it visible (status ready). Other screens no longer get the in-flight "launch" stand-in (FLY_TO_OTHERS=false).
  The file waits in this browser's IndexedDB (lib/outbox.ts, ≤500 MB): page closed mid-upload → the next visit uploads
  it again by itself (resumeOutbox on Void mount / back online) and then shows it (+ pulse). No online storage at all
  (501/507/bucket unreachable) → old direct-only way while the page is open. Anonymous already worked this way.
- DONE 2026-10-25 (H, owner: "make sending work when the sender closes or switches") — Web pages can't upload while a
  phone has them in the background (browser rule). So: (1) SaveGuard bar on top while a copy saves: "Saving online 37%
  · keep Orbi open until ✓", then "✓ Saved online · safe to close" + buzz; coming back after leaving early says it goes
  on. (2) Phones put the online copy first (lib/net.ts: 4 upload lanes, 2 on a busy line, direct sends 1 at a time
  while it saves). OPEN/next: test Chrome Background Fetch for uploads on a real Android; real background = native app.
- FIXED 2026-10-25 (H) — Downloads counted at "Unlocking" (owner screenshot: Lärm.m4a showed 6 downloads while nobody
  had it). orbit_unlock counted before a byte moved. Now unlock → orbit_unlock_check (passcode only, wrong tries still
  lock) and the page calls POST /api/transfers/<id>/received (orbit_received, needs the same auth proof) once the file
  is complete (receive(), and the pre-fetched hand-over in Panels). Objects with a download limit still count at unlock
  so the limit holds. Migration 031 applied.
- FIXED 2026-10-25 (H) — Barcelona ← Hannover, Lärm.m4a (40 MB from Chrome·Android) couldn't be downloaded. Root cause:
  its stored copy never completed (R2 404; the Android tab was frozen in the background), so only the sender's phone
  had it; when that page sleeps neither path answers, and the receiver gave up after one direct try + 3 min. Now
  firstSource retries the direct path every 15 s and watches the stored copy for 30 min; the card says "Sender's phone
  is away · starts by itself when it's back" (new stage "waiting"). Test added (firstsource.test.ts).
  OPEN: sender side on Android still can't upload while its tab is in the background (browser limit).
- DONE 2026-10-25 (M, owner) — Previews for more types: Word (docx/odt), Excel (xlsx/ods), PowerPoint (pptx/odp) as
  text, CSV/TSV as a table, ZIP/APK/EPUB file lists, svg/ico pictures, mkv/3gp video, opus/amr/m4b audio, more code
  files. Parsed on the device (lib/office.ts, fflate + DOMParser), only text put on the page. Verified in Chromium
  with python-docx/openpyxl/python-pptx files. Old binary .doc/.xls/.ppt: no preview (download).
- FIXED 2026-10-24 (M) — HQ "From" filter (owner: too much live info to track daily traffic). Header: date+time picker,
  1 h / Today / Now / All. With a time set, /api/admin/overview?since= calls orbit_admin_overview_since (migration 030,
  applied): devices, new devices, visits, GPS on vs no GPS, uploads/downloads/bytes/views, countries, cities, browsers,
  hourly, visitor/upload/download dots, arcs, feed, exact pins, objects, anonymous places/sessions all count only from
  then; globe routes = History since then. "Online now" and live dots stay live. Kept per browser (localStorage).
  RPC verified in SQL (3 h window: 34 devices, 36 visits, 16 up, 19 down); tsc, eslint, next build clean.
- FIXED 2026-10-24 (H) — Phone Send + Download cards: parts overlapping (owner screenshots). Root cause: .drawer-body
  is a grid inside a fixed-height card and its .col children had min-height 0, so on phones (one column) both rows were
  squeezed into the card height and each column's content spilled over the next. Mobile: grid-auto-rows max-content,
  .col min-height max-content, children flex-shrink 0 → stacked, card scrolls. Measured with Playwright iPhone 13.
- DONE 2026-10-24 (H, owner: auto-download like WhatsApp) — Found: lib/peek.ts already fetched small no-password
  files in the background (≤1 MB in sight, hover ≤100 MB, card open ≤400 MB), but Download IGNORED it and fetched the
  whole file again. Now UnlockPanel.go: after unlock (still counted), a ready peek file is handed over at once
  (autoDownload on desktop, held on phones). Spaces warm up to 50 MB (10 on low devices; worldwide void stays 1 MB;
  guessCap 160 MB/10 min still applies). A download from the card says sync {od} instead of a "pulse" (which made every
  tab worldwide reload its list). + Download waits for a background copy already on its way; not-stored retries
  5/10/20 s (was 60 s); every file type (non-previewable ≤ 50 MB; canPeek needed viewKind before, so .bin/.zip never
  pre-fetched). Measured prod: 1 MB tap→saved 0.44 s (only the counting unlock), was 1.4–2.3 s.
- DONE 2026-10-24 (H, owner: "fix speed for every corner of the earth, free") — Research: (1) R2 Local Uploads (open
  beta, free, no extra cost): uploads land in storage near the SENDER and copy to WEUR in the background, readable at once
  (fast for readers in the sender's region). Needs the OWNER to switch it on: dashboard → R2 → orbi-storage → Settings →
  Local Uploads → Enable (or `wrangler r2 bucket local-uploads enable orbi-storage`); no code change (presigned PUT /
  UploadPart are covered). (2) Cloudflare Realtime TURN (1,000 GB/month free, anycast nearest city): relays the direct
  device-to-device path on networks that block it (offices, campuses, carriers), which today fall back to waiting for
  the stored copy. Code shipped: /api/turn (credentials/generate-ice-servers, ttl 4 h, cached per instance) + p2p.ts
  ice() adds them to STUN. Dormant until the OWNER adds Vercel env CF_TURN_KEY_ID + CF_TURN_KEY_TOKEN (dashboard →
  Realtime → TURN → Create key) and redeploys.
- DONE 2026-10-24 (H, owner: "yes build for free") — Downloads through Cloudflare's edge. live/ worker now also serves
  GET /f/<id>?t=<token> (Range only) from an R2 binding STORE (orbi-storage) and caches each range at the reader's
  location (Cache API, TTL ≤ 3 h / the ticket's end). Auth: site writes ticket k/<id> (x-amz-meta tok = sha256(token),
  exp) on unlock/peek (lib/edge.ts; token = HMAC(ORBIT_SECRET, id), 32 chars; at most one write per file per ~hour per
  instance); the worker checks the ticket on EVERY request, cached or not; removeBlobs deletes k/<id> with f/ and t/ →
  burnt files are never served. Client (cloud.ts openStored): edge first; the worker's own 404 carries
  X-Edge-Missing: 1 (= not uploaded yet); any other edge trouble (no route, 403, 429 over the free 100k/day, network)
  falls back to the signed R2 link. Free: Workers free plan, R2 Class B reads + Cache API free, egress free.
  v2 (measured v1: unlock +0.3–0.7 s from the ticket write; cold miss 1.4–2.7 s vs direct ~0.8 s; hit 0.6 s, 16 MB
  range 1.2 s): ticket written ONCE at launch (api/transfers POST, next/server after()), unlock only computes the link;
  worker: cache.match first; hit → ticket only (memo 30 s per isolate); miss → ticket HEAD and R2 range GET in parallel.
- FIXED 2026-10-24 (H, owner ask: "even 1 MB takes time, make it faster worldwide") — Measured on prod (2 browsers):
  1 MB click→saved 2.26 s = unlock 0.37 s + a separate "is it stored?" ranged read (R2 TTFB 1.2 s) + the data read
  0.4 s; 20 MB 6.3 s (copy still uploading → direct path). R2 bucket orbi-storage is in WEUR, so every round trip from
  Asia/Americas costs 150–300 ms+. Fixes: cloud.ts openStored — the first data range IS the check (one R2 round trip
  less per download; transfer.ts source + anonymous path use it); layout preconnects to the R2 host on page load
  (DNS+TLS done before the tap); transfer.ts keyFor/warmKey — a no-password object's key is derived when its card
  opens (UnlockPanel), not after Download. Unlock still counts on the tap (it increments downloads). Remaining limit:
  one bucket in Europe; a Worker/edge cache in front of R2 or a second bucket per region is the next step (owner call).
- DONE 2026-10-24 (M, owner ask: "uploads only show after a reload") — Measured on prod first (2 browsers, Playwright):
  a far device's upload DOES arrive live (launch + landed over the worker's r/void in < 2.5 s) and after a 40 s offline
  drop the list catches up < 2.5 s after the line returns. What did NOT move live: downloads and viewers/views (they
  only reached others with the next list, up to 60 s). Now: a finished download says sync {od:[id]}; opening / closing a
  file says {ov}/{ox} (+{vw} on this device's first look); every screen bumps downloads / views / watchers in place
  (applySync), no list reload; the minute list still settles drift. If the owner still sees a stuck screen, get the
  device + browser + whether the tab was in the background (iOS freezes background tabs).
- DONE 2026-10-23 (H, owner ask) — Anonymous mode rebuilt simple (AnonCard = one black "portal" card, readable sans,
  squircle shapes). Home: Burns after 5–30 + three choices: Look around (open void as a ghost) · Create a space (code made
  up: 4 chars, caps + digits; PASSCODE REQUIRED, 6+) · Find a space (type code → "K7QX is live" via /api/anon-find →
  passcode → in). Inside a space: the code as 4 big tiles, Copy code / Share (text with the code, never the key link),
  Leave space, Exit anonymous. Passcode-less anonymous spaces are gone everywhere: card, Spaces → Create (required now),
  mobile menu (opens the card), and the SERVER (/api/spaces anon without a name → 400). RELEASE bumped so old tabs reload.
  Old #j=…&k=… links still join (join mode). Anonymous theme: terminal mono + "> " / "$" marks replaced by the site sans.
- FIXED 2026-10-23 (M) — Anonymous void layout (owner's iPhone: the hat sat on the seal's "ANON-XXXX · BURNS IN" label;
  on others the label hid under the bar). Root cause: AnonSeal measured the bar once, too early (28 px vs 62 px real), and
  the hat block was centred on its own with a tall list. Now AnonSeal re-measures (rAF for 2 s, every size change, lowest
  visible part of the bar) and shares --seal-top; .ghost-mid sits at max(50% − 90px, seal-top + 44px); the explainer list
  is gone (one line). Black portal: no grey tint / 100vmax shadow sliding over the fixed sky when the page scrolls.
  Verified iPhone 13 emulation: label at 76 px under a 62 px bar, hat at 226 px.
- DONE 2026-10-23 (M, owner ask) — Admin page switcher (HQ · Spaces, components/admin/Pages.tsx) and /admin/spaces
  (AdminSpaces.tsx, every 10 s): per space (30 d) live members, members, objects in it now + size, flowed all-time (files,
  bytes up, downloads, bytes out, notes, tasks), made / burnt / last seen; Anonymous tab (each session: alias, live mm:ss
  or how it ended, length, start UTC, the space codes it made + their totals, place); History tab (30-day bars + table).
  DB: migration 029 (space_members.seen_at stamped by /enter, which members call every ~15 s → live = 90 s;
  private.space_stats counted by exception-safe triggers on transfers/bubbles/tasks; orbit_admin_spaces). NOTE: the
  Supabase MCP apply_migration hung on CREATE TRIGGER twice (no locks seen); the triggers and orbit_admin_spaces were
  applied with execute_sql + lock_timeout instead. The file holds all of it.
- DONE 2026-10-23 (L, owner ask) — Phone top bar: the Anonymous (incognito) button now sits beside the location pin
  (Void m-bar, `anonOffButton("m-ic")`; while anonymous the pin's place already shows the on-badge). Verified iPhone 13.
- DONE 2026-10-23 (M, owner ask) — Public void opens FULL SIZE, glass edge only when zoomed out. Before: the world was
  window-sized (vw × max(620,vh)) then shrunk into the free band, so the edge always showed and phones got a small box.
  Now (Void map memo) the public void's base size = the free screen (window minus MAP_BAND), so the opening view is k=1
  and fills it exactly; MapWorld shows the glass (`.world.glass-on`, lenses) only below GLASS_K 0.97: zoomed out by hand
  or because many files grew the world. Spaces/archive keep the old sizing. Verified locally: desk 1440×900 + iPhone 13,
  default k=1 no edge, zoomed out k=0.55 edge shown. (`.glass` is a site-wide class: don't reuse it.)
- DONE 2026-10-23 (H, owner ask: privacy) — Globe removed from the public site. "Pick my area on the map" button gone
  (LocationBlocked now only says how to unblock + Try again); EarthView.tsx and the public `/api/world` route deleted
  (it served every area's live counts worldwide = where other people share). `orbit_world` stays secret-gated in the DB;
  the admin Earth (admin/Earth.tsx) is untouched. Areas picked earlier (lib/where pickArea) still work. Local: /api/world 404.
- DONE 2026-10-23 (L, owner ask) — Public void edge = clear glass pane (owner's reference image), no fill. MapWorld
  `framed` (public void only) renders `GlassEdge` SVG: faint hairline all round; light only on top-right + bottom-left: a
  crisp bright line plus a crescent stacked from 8 faint layers (inner curve wider than the outer), so it fades inward and
  its tips melt into the hairline (no hard edge); 2 rainbow glints on top/bottom edges; `.world.framed::after` = soft inner
  glow masked to the two lit corners. All sizes ÷ zoom. Verified locally (Chromium 2x).
  + Corners bend the background like real glass (owner ask): MapWorld `GlassLenses` = four 110 px patches in screen space
  just behind `.world` (a backdrop-filter INSIDE the scaled world sees nothing: verified), `backdrop-filter: url(#lens)`
  with a displacement map drawn once per corner (lensMap) + slight RGB split. Follows the corners, glides with
  `.world.glide`. Off on low-perf devices and where url() backdrop filters don't exist (Safari/Firefox: plain rim).
  NOTE: SVG filter primitives must be direct children of <filter> (a <g> silently breaks the chain).
- FIXED 2026-10-23 (H) — Downloads slow / stuck on "Unlocking" (owner: 4 MB took ages). Measured live (2 browsers, private
  space, 4 MB): unlock 0.36 s, stored copy not finished at the one check (404) → tied to the direct path → ~4 s handshake
  (new Supabase channel + ICE gather + answer) before bytes; on networks that block direct connections (STUN only, no
  TURN) up to ~35 s, then a 3 s-poll wait. Fixes: transfer.ts firstSource races the direct path and the stored copy
  (polled every 1 s for 30 s, then 3 s) — first ready serves, the loser is hung up; unlock/peek have a 12 s timeout +
  one retry (no endless "Unlocking"); net.ts: a live device-to-device send goes before stored-copy upload parts, which
  drop to 1 at a time while anyone is served (big files: the receiver gets the line). Unit tests: firstsource, net.
  OPEN: P2P signalling still opens a fresh Supabase channel per download (~1–3 s); no TURN relay (blocked networks
  rely on the stored copy). Big files are bound by the sender's upload speed (physics, not code).
- FIXED 2026-10-23 (M) — Open <select> lists were white with white text (HQ: Countries, Objects, Activity…): the page
  never said it was dark, so native controls used the light scheme while inheriting white text. :root color-scheme:
  dark (Work light keeps its own) + dark <option>s. Verified computed styles on all 12 HQ selects, desktop + phone.
- DONE 2026-10-23 (owner ask) — Anonymous spaces with a NAME + PASSCODE: the 4-character name is the slug's own 4
  (anon-NAME+4, unique among live anonymous spaces; knocking still works). The passcode never leaves the browser:
  PBKDF2-SHA256 (310k, salted with the name) gives the join code the server checks (passHash) and, separately, the
  content key (server never gets it). lib/space.ts createAnonPassSpace / joinAnonByName / passKeys (unit-tested);
  POST /api/spaces {anon, name}; GET /api/anon-find?name= (migration 028 orbit_anon_find, applied + grants checked);
  join reuses /api/spaces/[slug]/join and its wrong-passcode limits. UI: passcode field in the anonymous card, the gate
  and Spaces → Create; Spaces → Browse takes name + passcode (empty passcode = knock). Passcode min 6 (the key comes
  from it). Browser-tested with a mocked server (create → name shown; wrong pass refused; right pass → in the space).
  RISK: a weak passcode can be guessed offline by whoever holds the server's hash (same as any passcode).
- DONE 2026-10-23 (owner ask) — Anonymous screens read as a terminal: JetBrains Mono at normal width, sentence case,
  calm buttons, green prompt; every card/drawer while anonymous, the void's words, the space title (html:not(#_) beats
  Work). Plain "what anonymous means" lines under "You've gone anonymous" — only true claims. The owner asked for
  "location shuffles every second / routed through many IPs": NOT written, Orbi doesn't do that (that's Tor).
- FIXED 2026-10-23 (L) — React dev warning "getServerSnapshot should be cached": lib/trash.ts returned a new [] per call.
- **2026-10-23 Space join: a taken name no longer blocks entry (owner ask).** Join used to answer 409 "is taken". Now `uniqueHandle` (src/lib/spaces.ts, tested) adds the next number at the end ("Mohit" → "Mohit 2"); the same device keeps its name. Also removed the card/box behind member avatars in Work (work.css `.room-crew`). Verified: unit test, prod build + Playwright (no background/border), live API after deploy.
- **2026-10-21 Bubble life 30 min default, up to 8 h (owner ask).** Was fixed at 15 min (server fallback 15, allowed 5–30). Now `BUBBLE_LIVES` in `src/lib/limits.ts` (30 min, 1/2/4/8 h) is the one list for the composer picker ("Stays for"), `postBubble`, the API check and the ring. Hidden in a named space (bubble lives with the space). Copy updated (About, Upgrade). Verified: prod build + Playwright 1440/390, picker shows, note text follows the pick, POST sends life=480. DB `orbit_bubble_add` takes any int life (no migration).
- FIXED 2026-10-21 (QA pass, not deployed yet) — (H) /fr /ar /ru SEO said 2 GB → 20 (lib/seo.test.ts checks every
  language against limits.ts). (H) About/privacy/toasts/LocationAsk/AnonCard/WorkBar said the void is local ("the
  eight around it", "around you", geohash chip "⊕ DPHG") → worldwide Open void + Nearby (own area) + Wi-Fi (network);
  About §05 + Fig. 4 redrawn; "another area" pill and the look-elsewhere Earth path removed (meaningless worldwide);
  NEARBY tag on same-network orbs → WI-FI. (H) dialogs: lib/dialog.ts (one stack: focus in, Tab trap, Escape for
  the top card only, focus back to the trigger) used by Pop, Drawer, phone menu, Viewer; Escape closes the New task box
  and the Send menu; the New task box hides under any card (html.card-open). (M) html[lang] follows /fr… (boot script
  + VoidShell); dir=rtl stays on the Arabic guide only (the English app chrome must not mirror). (M) app/not-found.tsx.
  (M) anonymous message lifted above the orbs (slim plate when things float); Classic EXIT pill white. (M) Work phone:
  tabs no wrap, title fits, no stray Bubble FAB, Switch to Classic in ☰ ≤480; touch phones show only the fit button
  (pinch zooms) so the +/− row no longer covers labels. (M) Work light --w-text-3 #6b6b72 (≥4.5:1), k-other file glyph
  grey (was white on white); ghost captions #8a8a8a 10.5px, "30 MIN" caption above the Bubble button. (M) Share
  aria-label, /admin password label, orb :focus-visible ring. (L) lifetime copy true (files 30 min, tasks/spaces 8 h);
  Nearby count only once placed (GPS or picked; lib/scope countArea, tested); "Burns after" kept in Work; Text dialog
  "Send text or a link"/"Text"; Container "groups with what you send"; /admin asks GET /api/admin/login before the
  overview (no 401). Verified: npm run check (56 tests), next build, Playwright on next start with mocked /api at
  1440×900 + 390×844, Classic + Work dark/light (screens in /tmp/claude-0/qa-fix/). RISK: on phones orbs can still sit
  under the top bar at the opening view (OPEN_K zoom floor beats the band); real screen-reader pass not done.
- VERIFIED 2026-10-21 — two-device E2E on production (Playwright, 2–3 contexts, 0 reloads): public file 1.2 s, note 2 s,
  task 1.6 s, deletes 0.7–2.4 s; open + private spaces join from another area (Tokyo GPS vs Ohio IP), live 1–3 s, no leak
  to the public void; Work↔Classic across devices; offline 10 s → appears 30–500 ms after reconnect. Membership code has no
  IP/area/country check (spaces.ts member/search, join route).
- FIXED 2026-10-21 (M) — a new space wasn't findable for up to 60 s (per-instance search cache) → search looks again on a
  miss; a "no such space" is cached 3 s, not 60. (L) wrong-passcode lockout was per network (one VPN exit / office locked
  everyone) → 8 per device + 40 per network.
- FIXED 2026-10-21 (H, scale) — worldwide void load: card views no longer pulse every tab into a full list reload;
  /api/transfers/net asked at most every 30 s; list GET no longer waits on reap(); list s-maxage 2 / swr 20; thumbs
  CDN-cached (s-maxage); previews pre-warm only files ≤ 1 MB; heartbeat every 120 s and only from visible tabs; Worker
  passes on only launch/landed/gone/sync/pulse/invite; HQ Void beamed deletes to the old region rooms → now r/void.
  Verified: npm run check. OPEN (from the perf review): Worker sharding + per-IP socket caps, Supabase Realtime for P2P
  signalling (~200 connections free), Cloudflare Workers Paid before launch, list SQL counters, bundle (supabase-js 184 KB).
- FIXED 2026-10-21 (H) — deployed d60d56d after the owner started the Vercel Pro trial (/api/version = r-2026-10-21-workspace-only-spaces); owner set Vercel Ignored Build Step = "Only build production" for every branch. Was: production stuck on r-2026-10-21-world-void: Vercel refused 209d25a ("Deployment rate limited —
  retry in 24 hours", seen via `gh api .../commits/209d25a/statuses`). Cause: every agent branch + notes commit built
  (Hobby ≈100 builds/day). Fix: vercel.json ignoreCommand → scripts/vercel-ignore.sh (live branch + site code only;
  checked locally for: other branch → skip, code change → build, notes-only → skip). Pending: a push after the limit
  resets (~2026-10-22 10:15 UTC) or the owner starting the Pro trial, then Redeploy.
- DONE 2026-10-21 — Spaces: "Flexible / Workspace only" when creating (SpaceMeta.work, sealed meta, no migration). A
  Workspace-only space always opens in Work; switching to Classic steps out of it (parked) and the bar shows "Switch to
  <space> ▾"; the same control lists every space this browser is still in ("Your spaces"), one tap to enter; a space's
  close time (room.ends) rides on the saved pass and it leaves the list by itself when it closes. Verified: Playwright on a
  prod build (open in Work, step out to Classic, menu lists both, enter a flexible one in Classic, pick the Work-only one →
  Work + inside it). RISK: the parked space isn't remembered across a reload (it shows in "Your spaces" instead).
- FIXED 2026-10-21 (H) — Uploads invisible on the owner's other device: (1) the public void was local, and the devices sat
  in different IP areas (Barcelona vs Hillsboro US, a VPN/company network) → "Open void" is now worldwide (no ?a= list,
  one live room r/void / orbit-void; the area stays on items for the Nearby filter + HQ). (2) a launch could hang at
  "Locking" forever: the preview-picture POST had no timeout and blocked finalize → now fire-and-forget with 15 s timeout.
  Verified: npm run check; production list without ?a= returns items from all areas (curl). RISK: one global room's
  load (Cloudflare DO) as traffic grows; the stashed full design (git stash "WIP world void step1") adds server-sent beams.
- FIXED 2026-10-20 (M) — Anonymous frame (AnonSeal) shrank while scrolling and never came back: its top was the fixed
  navbar's bottom + scrollY, re-measured on every navbar resize (it turns compact on scroll), kept with a running max.
  Now: the bar's bottom as measured while full size (not compact) minus the layer's page offset. Verified: frame top
  70/80 px at start, after scrolling 2000 px and back up (1900 px and 390 px wide). No other code mixes scrollY with
  fixed-element positions (searched).
- FIXED 2026-10-20 (M) — Fixed width breakpoints can't know how wide the bar's contents are (counts, Mine, online
  number): at 1366–1680 the inline Open void/Nearby/Wi-Fi buttons slid under Filter. The Classic bar now measures itself
  (lib/fold.ts, unit-tested; data-fold 0–3 in Void.tsx) and folds only as far as needed: small labels + "How it works"
  → ☰, then the links → ☰, then the buttons to a 2nd row; --scope-h = the measured extra height. The buttons sit inline
  next to the links, each with its own border. Removed dead `.m-scope` rules (old phone toggle) that collided.
  Verified: overlap checker 0 issues at 25 sizes 320–1920 with counts/Mine and without, Classic + Work.
- DONE 2026-10-20 (owner ask) — "Everything" was meaningless: the void's choices are now buttons in the navbar (Classic: a
  row inside the bar; Work: the tabs), not in Filter: Open void (area + 8 around) · Nearby (your own area; asks for
  location, stays on Open void if refused, shows the blocked card) · Wi-Fi (same network) · Mine. Filter keeps file
  types only ("All files"). Migration 027 (applied, verified): private.pub returns `area` (null when anonymous).
  inScope unit-tested; browser-tested with mocked items: Open 3 / Nearby 1 / Wi-Fi 1, deny path, Classic+Work, 1440+390.
  Everything placed under the Classic bar moves down by the row's height (--scope-h, set with :has).
- DONE 2026-10-20 (owner ask) — Upgrade: same as other links, gold glass only on hover, no glow (Classic + Work).
- FIXED 2026-10-20 (M) — Navbar items slid under each other at 721–1480 px (Classic) and 721–1100 px + short landscape
  (Work): both bars were a `1fr auto 1fr` grid whose side columns overflow into the centre. Classic: links centre in the
  free room at 1201–1480, fold into ☰ (MobileMenu) at 721–1200 and short landscape. Work: All/Nearby/Mine float under
  the bar there (as on phones); ≤360 px Switch to Classic lives in ☰. Verified with an overlap checker (every header
  control vs every other + off-screen + sideways scroll) at 20 sizes 320–1920, portrait/landscape, both looks: 0 overlaps.
- DONE 2026-10-20 (owner ask) — Nav links are liquid-glass buttons that lift (translate −2px, scale 1.06, shadow) on
  hover; Upgrade is gold glass with a rocket icon (Classic nav, Work bar, menu card).
- FIXED 2026-10-20 (M) — "N in orbit" chip sat on the Bubble button (dock bottom 24px vs button 40–92px; Work 18 vs
  22–66). The dock now starts above the button at every breakpoint. Verified in browser: desktop, 390px, Work.
- DONE 2026-10-20 (owner ask) — Mid-screen "See what's right around you · Share location · Create your space" strip
  removed (both live in the navbar). The location popup shows once per browser every 2 days (lib/where.ts askedRecently,
  unit-tested; marked when shown). NOTE for session 01DHR116: the GPS Nearby void must call shareLocation() when the
  user opens it without location on (today "Nearby" is the same-network filter and needs no location).
- DONE 2026-10-19 (owner ask) — HQ globe pins drawn at 50% (globals.css .gdot*, Earth.tsx circle layers); invisible
  hit area (.gdot::before, `<layer>-hit` circle layers) keeps them hoverable/tappable. New HQ tab "Pins" (admin/pins.ts,
  unit-tested): every globe pin by layer, filter chips, map link. Verified in Playwright, desktop + 390px.
- FIXED 2026-10-19 (M) — On phones every HQ full-screen panel (Pins, Anonymous, Countries…) started under the wrapped
  header (fixed 96px guess). The header's real height now sets --hq-top; .hq-expand starts there. Verified at 390px.
- FIXED 2026-10-19 (M) — A note title saved as the device's name ("24-51 LITTLE NECK REPLY") showed as the sender on notes,
  tasks and files. lib/bubbles.ts looksLikeName (unit-tested): a saved value that isn't a name is dropped on read on every
  device, never saved again; the note box warns. NOTE for session 01DHR116 (owns Void.tsx now): in a space, prefer the
  member handle over bubbleName() for postName / task "me" (Void.tsx ~2355, ~657, ~1334); server already signs with it.
- FIXED 2026-10-19 (H) — Work↔Classic was a full reload (or a router remount): uploads, P2P holds, sockets and previews
  restarted at once and choked home uplinks (Chrome ERR_NETWORK_CHANGED). Now one mounted Void in the (void) route group,
  history-only switch (lib/view.ts). Verified: Playwright 20/20 on a prod build (0 document/RSC requests, no remount, back/
  forward, phones) + re-run after the merge with the other agent's work.
- FIXED 2026-10-19 (H) — New files sometimes never popped up elsewhere: live messages were fire-and-forget, the Worker
  dropped >40 msgs/10 s (incl. landed), half-open sockets went unnoticed. Now: live.ts outbox + 25 s ping/8 s pong watchdog
  + fast reconnect + resync; landed carries the full record (cleanOrb) and repeats at +2/+6 s; Worker exempts must-messages.
  Verified: 44/44 node tests with a fake socket; production Worker delivered 60/60 rapid landed (was 40).
- FIXED 2026-10-19 (M) — Preview warm-up downloaded every open file ≤100 MB from the sender's own uplink, endlessly after
  trims. Now lib/net.ts turns (up/serve/peek) across files; previews only from small stored copies, with cooldowns.
- RISK (M) — governor/peek limits never run on a real slow line; live outbox never run with two real phones.
- FIXED 2026-10-19 (H) — No tests / no CI. Now: Vitest unit tests (`npm test`, src/lib/*.test.ts: container rows,
  knock sealing, clocks/formats, space life, name tags), `npm run check` = tsc + eslint + tests, and
  .github/workflows/check.yml (typecheck, lint, tests, build) on every push. Add a test with every logic fix.
- FIXED 2026-10-19 (H, security) — Notes/tasks in a space were signed with whatever name the browser sent (any member could
  post as anyone; a wrong saved name showed instead of the member name). Server now signs with the member handle in
  bubbles, tasks, tasks/done, tasks/edit. Root cause of the "24-51 LITTLE NECK REPLY" name: an unlabelled name box saved
  any text as the device's name for good → box labelled, locked to the member name inside spaces, not saved from spaces.
- M RISK — Knock (4-letter code → Let in) never run end to end with two real devices (crypto round-trip unit-checked only).
- M RISK — Nearby across areas (migration 024 + per-network live room) not checked with two devices on one Wi-Fi.
- M RISK — 8-hour named spaces (025/026): spaces older than 8 h closed at deploy; file/note/task extension to the close time
  not yet observed on production data.
- M RISK — "+ New container" (rotating sender key) and sender names on public sends not yet seen with real uploads.
- M RISK — Gentle uploads (rest = part time on a busy line) never run on a real slow line (scripts/slow-net-test.cjs exists).
- L OPEN — sendRetry may re-POST /api/transfers after a timeout that actually succeeded → an unfinalized orphan row
  (never listed; expires). Fix: idempotency key on create.
- L OPEN — Dev console: "getServerSnapshot should be cached" from useAnon (lib/anon.ts useSyncExternalStore).
- L OPEN — Supabase MCP hangs on any SQL with `delete` (tooling, not app): hand the owner the SQL to paste.
- FIXED 2026-10-19 — Work (dark) follows the classic Blackboard theme of /about + /upgrade (site.css): #000, chalk ink,
  Archivo titles, Inter text, Chakra chrome, mono labels, hairlines, pill buttons; windows incl. the anonymous card.
  It's the last layer in app/work/work.css; earlier 'studio'/'liquid glass' Work layers above it are overridden.
- FIXED 2026-10-19 (this session, details in git log): Work↔Classic switch without reload (Playwright: 0 reloads);
  dropped live messages after reconnect (refresh + queued beams); launches stuck at "Locking" (20 s per try);
  Nearby empty across areas; container grid 9=3·3·3 / 10=5·5 (rendered); drop zone aligned with Upload (measured);
  Work fonts = classic (computed font checked); smooth wheel zoom (per-frame scale measured); drag top wall = header.

## ⚠ Branches (2026-10-18)
- Production was deployed from `claude/work`; on 2026-10-18 `claude/festive-keller-rln4jk` merged `claude/work` and deployed
  the task update below. **Before deploying from `claude/work` again, merge `origin/claude/festive-keller-rln4jk`**, or these go away:
  task names ("Name¦line"), Submit task + upload into it, orange Upload per task, double-click → route, per-step colours
  ("Name§colour", 9 colours, `STEP_COLORS` in lib/tasks.ts), highlighted Custom step, /work step colours = classic (red cancel),
  Arrange fixed on /work (MapWorld captures the mouse only once a panel moves), lanes level with the task dot, open notes/links
  show their text at once, file tools hover-only on /work, Exit button while anonymous.

## Marketing videos (taken over from the marketing agent on claude/festive-keller-rln4jk)
- Rules, facts, house style, pipeline: `media/VIDEO_PLAYBOOK.md` (copied here from his branch). "New version"/"next" = next story, don't ask.
- DONE 2026-10-18: `media/airport-film/OrbiTransfer-airport.mp4` (79 s) rendered + encoded from his committed source (he stopped before the render).
  Render tips: 4 workers ~1.1 s/frame each, ~25 min; run synth.py AFTER the frames (CPU-starved otherwise).
- His other films (wedding, gym, explainer-3d…) live on `claude/festive-keller-rln4jk` only; not merged into this branch.
- DONE: concert film (Chatterbox voice with feeling). Next story candidates: classroom, office meeting, film set, hospital, train, park photo walk.

## Marketing videos (owner's channel)
- **NEXT FILM (owner 2026-12-13): "How a 4-way stop grows into a 5-level interchange" — plan in `media/interchange-film/PLAN.md`. Start it right after the mouse film is delivered. Follow `media/FILM_PROMPT.md` first.**
- You are also the marketing video creator. Everything lives in `media/VIDEO_PLAYBOOK.md`:
  - THE GOAL: teach how a file reaches nearby phones with no login;
  - the verified facts;
  - the house style: low-poly people and sets, George voice, subtitles;
  - the tools and pipeline (three.js frames, Kokoro voice, `synth.py`, ffmpeg);
  - the film list.
- Newest source to copy: `media/airport-film/source/`.
- Low-poly people samples: `media/people-samples/`.
- "New version" / "next" from the owner = the next story from the playbook list. Don't ask; make it, send the MP4, then commit.

## How to ship (every time)
1. `npx tsc --noEmit` and `npx eslint src` (0 errors). Production build check: copy repo without `node_modules/.next/.git/media/live`
   to a scratch dir, symlink node_modules, run `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:9 NEXT_PUBLIC_SUPABASE_ANON_KEY=x npx next build`.
2. Commit, `git push -u origin claude/festive-keller-rln4jk`.
3. Vercel deploy via MCP `create_deployment` (see CLAUDE.md). Check `get_deployment` until READY, then `get_runtime_errors`.
4. Bump `RELEASE` in `src/app/api/version/route.ts` only when open tabs must reload.
5. Cloudflare Worker (`live/`) redeploys itself on push (Workers Builds, Worker `transfer-instant-cloud-share`).

## Local test harness (no real backend needed)
- Worker: `cd live && npx wrangler dev --port 8787 --ip 127.0.0.1`
- Site: `NEXT_PUBLIC_LIVE_URL=ws://127.0.0.1:8787 NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:9 NEXT_PUBLIC_SUPABASE_ANON_KEY=x ORBIT_SECRET=x npx next dev -p 3100`
- Playwright: `playwright-core` with `executablePath: "/opt/pw-browsers/chromium-1194/chrome-linux/chrome"`; mock `/api/**` with
  `page.route` (GET /api/transfers → `{items,bubbles,tasks,online,now}`, /api/pulse → `{net, area}`), set
  `localStorage["orbit:geo-asked"]="1"` to skip the location card. Two contexts = two devices (live via the local worker).
- The sandbox cannot reach orbitransfer.com or workers.dev directly; use Vercel MCP `web_fetch_vercel_url` for the site.

## Architecture (what exists now)
- `src/components/Void.tsx` main screen. `MapWorld.tsx` = pan/zoom world (drag, wheel, pinch, keys, culling via onRect,
  panel drag via onMoveItem). `lib/map.ts` = random non-overlapping spots + pins (hand-moved, localStorage `orbit:pins`).
- Live sync: `lib/sync.ts` (records over realtime, overlay vs cached list), `lib/live.ts` (Cloudflare rooms, region =
  geohash-3, filter by `a` area). Fallback Supabase Realtime when `NEXT_PUBLIC_LIVE_URL` unset. P2P file signaling still Supabase (`lib/p2p.ts`).
- Areas: `lib/area.ts` (geohash-4 + neighbours), `lib/where.ts` (GPS or IP area), migrations 014/015/016.
- Earth globe: `EarthView.tsx` (MapLibre + OpenFreeMap), only via the 🌍 button now; `/api/world` counts per area.
- Speed: `lib/perf.ts` (`html[data-perf=low]`), `.map-view.moving`, `.world.far`, culling, cheap cables, still stars.
- Previews: `lib/peek.ts` preloads all open files (≤100 MB, low: 25 MB) smallest first; Viewer shows stored thumb at once.

## DONE but NOT DEPLOYED yet (in the last commit with this file — verify, then deploy)
- Zoom-out no longer switches to Earth; you can zoom out further (orbit just shrinks); fit button = default view. (MapWorld)
- Background preloading of every open file + instant thumbnail in preview. (peek.ts, Viewer, Panels, Void)
- File-shaped balls: round lifetime ring hidden, slim life bar under the shape (`.lifebar`, OrbView `shaped`). Fixes the "red arc".
- Low-perf CSS fix: blur only removed inside `.world`; cards keep glass (owner's phone showed see-through, overlapping
  card + dark SEND pill in low mode — that was caused by the old `html[data-perf=low] *` / `.lg` rules, now removed).
  ⚠ Verify on a 390×844 mobile Playwright context with `localStorage["orbit:perf"]="low"`: open a ball (tap) → card must be readable, SEND pill white.
- Bubble edit blink logic in `BubbleBoard.tsx` (`useEditMarks`, `changedWords`): JS done, **CSS missing** (see task B).

## OPEN TASKS (owner's requests, in priority order)
A. DONE: mobile low-perf card verified (390×844, perf=low): readable, SEND pill white. Deployed.
B. DONE: `.bub-edited` chip + `.bub-chg` blink (white→green ×3 in 5 s). Verified in Playwright. Deployed.
C. DONE: `.bub` border-radius 20px on all sides (variants removed). Deployed.
D. DONE + deployed: admin exact live location. Device with location allowed → `where.ts follow()` (watchPosition)
   → pulse sends lat/lon/acc/precise (early pulse on 100 m+ move, max every 15 s) → migration 017 keeps it 10 min
   → `orbit_admin_overview.exact` → pink "Exact (GPS)" markers on the admin globe (tip: label, coords, ±m, age).
   LocationAsk + privacy page now say the exact spot goes to Orbit's own map; others only see the rough area.
H. DONE + deployed (3rd round): balls are always plain round balls in the sender's colour (no file shape, no
   thumbnail; the picture only shows in preview). Bubbles drag from anywhere (not just the name row); phone drags no
   longer jump (drop uses the last move point, `.bub-stack.on-map` touch-action none); phone world ≥ 1.5× widest panel.
I. DONE + deployed: trash (`lib/trash.ts`, `components/Trash.tsx`): dragging any ball, bubble stack or task panel
   shows a big trash zone at the bottom; dropping on it hides it in THIS browser only (localStorage `orbit:trash`).
   Trash button (with count) in the zoom column lists them, Restore / Restore all.
J. DONE + deployed: location blocked/failed → `LocationBlocked` card with iPhone/Android/in-app steps and
   "Pick my area on the map" (Earth in picking mode; zooming in sets `where.ts` how:"pick", IP no longer overrides).
   Cause seen in data: owner's iPhone on mobile data had IP in Madrid while desktop GPS was Barcelona → different areas.
K. DONE + deployed: admin keeps each device's MOST RECENT exact spot after it goes offline. Migration 018 adds
   `exactSeen` to orbit_admin_overview (every device that ever shared GPS, last exact lat/lon, acc, city, last_seen,
   online). Admin layer "Last GPS seen" (dim pink #a0498f) shows the offline ones; "Exact · live" is the online ones.
   LocationAsk + privacy now say the exact spot is KEPT as the most recent location (not only shown live).
L. DONE + deployed (mobile clean pass): drawer/bottom-sheet is now SOLID on phones (#121216, no backdrop blur,
   no sheen/specular; `.drawer,.drawer.lg {...!important}` in the <=720px block) — Android no longer bleeds the void
   through the glass so content stops reading as "scattered". Columns were never actually overlapping (measured).
M. DONE + deployed: landed sends collapse into one "N in orbit" chip (LaunchDock: active cards stay, done ones fold
   into `.dock-hist`, tap to expand list + Clear all). Globe button removed from client map (MapWorld onEarth unset;
   EarthView still used for pick-my-area). Trash renamed to "Archive space" (slate/violet, LuArchive).
N. DONE + deployed: drag/zoom "disappear then reappear" fixed — cull margin is now a full screen (world px) and the
   visible set is frozen while the map moves, recomputed once on settle (MapWorld pushRect).

O. DONE + deployed: space live-presence — a joiner's NAME now appears instantly on every device (fetch the member
   list the moment an unknown presence id arrives + refresh() when the socket connects; no more reload). Worker
   presence was already correct; the lag was the client only refreshing names every 45 s.
P. DONE + deployed: Exit + member buttons in a space worked on desktop but were DEAD on phones — `.room` (z-index 0)
   sat under `.void.map .map-view` (z-index 2) which ate every tap. Lifted the room's top bar above the map and gave
   `.room-exit` pointer-events back (globals.css near ".room { z-index: 0 }").
Q. DONE + deployed: mobile task board — header no longer overlaps (Arrange hidden on phones, archive by the chevron,
   progress bar dropped on narrow headers); added a drag-to-resize grip on the task list (`.tb-resize`, persists in
   localStorage `orbit:tb-h`); composer says "Name the task". Rename = the pencil on your own tasks (already there).

## STILL OPEN (owner's live feedback, queued — need focused work)
- **Space view layout**: balls still float OUTSIDE the glass container; bound them in. (Exit/scroll now fixed.)
- **Full mobile-first rebuild** (owner wants real mobile components, not shrunk desktop): space screen, send/upload
  sheet, deeper panels. Tasks got a first pass (Q). Next by owner's pick order after tasks.
- **iOS location**: iPhone Safari says blocked; make the flow / pick-my-area fallback work on iOS.
- **Zoom lag on phone**: pinch-zoom still janky; perf pass (the disappear/reappear was fixed in N).
- **Realtime / presence "instant visible, no reload"**: joining a space from Android isn't shown live on iOS/laptop
  until reload; space presence (live names) and first files need a reload. THE BIG ONE. Needs two-device harness,
  investigate lib/sync.ts + lib/live.ts (Cloudflare) + space presence + lib/p2p.ts.
- **Space view**: balls float OUTSIDE the glass container; can't scroll/pan inside a space. Bound balls to the
  container and let the page scroll.
- **Task naming**: NEW TASK card has no name field — let the owner name/rename a task.
- **iOS location**: iPhone says "blocked"; make the flow work (or the pick-my-area fallback obvious) on Safari.
- **Zoom lag on phone**: pinch-zoom janky; needs perf pass.

E. **Files instantly on other devices**: tested OK locally via Cloudflare (stand-in ball appears ~1.3 s, bubbles ~1 s, across
   GPS-area and IP-area devices). Owner's failure was most likely an old tab still on the pre-Cloudflare build. If it
   happens again: check both tabs `/api/version` RELEASE, Cloudflare Requests count, browser console for WebSocket errors.
F. Cloudflare dashboard: owner may set Build watch paths to `live/*` (saves build minutes) — just advice.
G. Earth button: owner rejected zoom-out→Earth; button kept. If owner says remove Earth entirely, delete the 🌍 button in MapWorld.

## Owner preferences learned
- Answer SHORT, main points one line each. Wants things "instant", smooth on low-end phones, free plans.
- Ships straight to production on the live branch; deploy after each verified step.

## /work (Orbi Work) — LIVE in production from branch `claude/work` (commit b5641e3, contains all of `claude/adoring-cray-uq4ool`)
- ⚠ Before deploying production from another branch, merge `claude/work` into it first, or /work disappears from the site.
- Office words on /work: `lib/words.ts` (MutationObserver; user text kept via the KEEP selector list).
- Same Void with `ui="work"` (route group `src/app/(void)/`: one `components/VoidShell.tsx` keeps one Void mounted for /, /[lang], /work; the switch is `lib/view.ts` pushState, no reload): editor look from the owner's n8n / neutral-grey samples. Dark default, light toggle (`lib/theme.ts`, `orbit:work-theme`).
- All styling in `src/app/(void)/work/work.css` (loaded by the group layout), scoped to `html[data-ui="work"]` → main page untouched. Chrome: `components/WorkChrome.tsx` (bar, rail, dock, empty).
- Files = nodes, groups = wide node, bubbles = note cards, tasks = panels, wires grey. Skin forced to "work" (style picker hidden).
- Test: `node shot.mjs /work out.png [desk|phone] [dark|light] "click=<sel>"` (scratch harness, mocks /api).
- Shared (both looks): Filter dropdown (`KindFilter`: scope + file type), archive = room (`ArchiveRoom`, `ArchiveRestore`, `inArchive` in Void), wired files placed beside their task (`near` in lib/map.ts), room band fit, single-click preview on cards, wheel scrolls page when the map is empty.
- Classic header: one row; Public void is a blinking badge on the void; search + plus open Spaces (`start: ":search" | ":create"`); Chakra Petch is the classic sans.
- /upgrade: plans page (Free / Pro / Business, "coming soon", early access by email). /work: glass layer, one Upload button with a fan, Orbit emblem logo.

## Pending deploy (2026-10-18)
- `claude/work` @ `a85ed53` merged into festive-keller and deployed (connector permission restored).
  Deploy it to production first thing (project `orbit`, team `team_8pncmJWWU3ghEdA5XXAqbAIj`).
- It carries: anonymous sessions 5-30 min (migration 021, applied), dot-ring countdown on the sealed edge, admin
  "Anonymous" table + globe popups, incognito buttons / no overlap, last-GPS-seen pins pink with a green ring.
- Still open in Supabase: `orbit_session_forget` and `orbit_reap_anon` from migration 020 (the SQL tool timed out on them).
