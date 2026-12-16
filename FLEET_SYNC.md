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
- 2026-12-16 · media/gear-film v6 (owner on a v5 thumbnail: "why is there a space at the right side; while the balls adjust don't pull them towards gravity; if it's congested they should take every possible space before overlapping"). TWO DEFECTS, both root-caused. (1) Black hole at 3 o'clock in every version v1–v5: film.js teethPath drew teeth k = 0…n, so tooth 0 was drawn twice and cancelled itself under the ring's even-odd fill; the physics tooth was still there, so a black tooth-shaped hole showed → k < n (fixes ring, gear and shards, which share the function). (2) Gaps in the pile: measured v5 (grid every 3 px, places a whole marble fits without overlap): 38 % empty at the 'ring is full' moment (gravity packed the bottom while the top was empty) and 1.5–3 % empty behind the gear for the whole squeeze (its wake, the owner's screenshot). Tried and measured, rejected: stiffer contacts / less damping (fills, but boils at 7–8 px a frame); stronger pairwise pressure (fills, boils 40–50 px); position-only pressure (calm, but 10–35 % empty); a slower gear (worse). ROOT CAUSE: the jammed pile moved like stiff clay while the gear (fastest exactly when the ring fills, ~680 px/s) cut through it. FIX in sim.js: gravity fades out between 30 % and 70 % of CAP; pressure (marbles push apart a little beyond touching, range 18 px); the packed pile is carried round the moving gear as a liquid (potential flow of a disc with the marble-exclusion radius rc + M + b, ring wall by the circle theorem: u − iv = V a²/(z − z0)² − V̄ a² R²/(R² − z̄0 z)²); crush budget from 45 % of CAP so the pile spreads before it is called full. 'Full' is now MEASURED in the sim (fewer than 0.5 % holes): 2,936 at 39.85 s; crack at 3× that = 8,808 at 61.5 s (13 doublings; v5 cracked at 54.5 s); ending text '3× what filled the ring (2,936)', thumbs '8,808 squeezed into one ring / 3× what filled it', '1 marble → 8,808 / 13 doublings'. Result: 0.00 % empty from 41 s to the crack (v5 1.5–3 %), motion 4–5 px a frame of smooth flow (5-frame net ≈ 70–90 % of it, no boiling). Node vs Chromium hashes identical at 20/39.9/45/55/61.6/64 s. Render tag gear-film-v6: run 49796412999 OK (3,400 frames); CI frame 2900 vs local still 10.7 % pixels > 24 vs 23 % one frame off → in sync; contact sheet at 12 times OK. Muxed 3,400k, 31.5 MB (< 32 MiB). Artifact dad88dc7 republished (version 1797424880-b62c). OPEN: no human listening test of the mix; the old ~2,300 capacity was measured under gravity — even spreading fits ~2,500, and the moving gear only lets the last holes close at ~2,900.
- 2026-12-16 · media/peg-film v1 (NEW; owner: "create another 2-3 videos with similar satisfaction"). "Every peg makes 2": one marble drops from the dot onto a 10-row peg triangle and splits in two at every peg it hits, so row k carries 2^k marbles; 1,024 land in 11 bins 1 10 45 120 210 252 210 120 45 10 1. Every peg shows its hit count (they build Pascal's triangle), the bins fill to the binomial bell curve; ending "PASCAL'S TRIANGLE · each peg's count = the two above it, added". sim.js precomputes every path (no trig, pure + − × ÷ sqrt, so no Node/Chromium drift); END 18.98 s, DURATION 26.5. DEFECT fixed: bell curve invisible (film.js read P.perRow → undefined → NaN heights) → B.perRow. Sound: a tink per peg hit one pentatonic step higher per row, a click per landing, a chime per row on the reveal, a closing chord. Render tag peg-film-v1: run 49776715914 OK (1,325 frames); CI frame 800 vs local still 2.2 % pixels > 24 vs 4.8 % one frame off → in sync; contact sheet at 12 times OK. Muxed 3,000k, 10.1 MB. Artifact cfee55e8 (downloads declared). OPEN: no human listening test of the mix.
- 2026-12-16 · media/grow-film v1 (NEW; owner: "create another 2-3 videos with similar satisfaction"). "Every bounce, it grows": one ball drops from the dot in the middle of a steel ring and bounces under gravity; each bounce restores a fixed energy (never dies down) and grows it by max(0.55 px, 1.2 % of the gap); 267 bounces, fits at 45.98 s, DURATION 51.6. Own sim (+ − × ÷ sqrt only), count inside the ball, trail, ring ripple/flash per hit, SIZE % HUD, "PERFECT FIT". Sound: a struck note per bounce, LOWER as the ball grows (pentatonic, falling melody that speeds up), thud heavier with size, fit thump + chord + shimmer. Render run 49772486839 OK (2,580 frames); CI frame 1800 vs local still 1.0 % pixels > 24 vs 9 % one frame off → in sync; contact sheet at 12 times OK. Muxed 11.2 MB. Artifact f9111b06 (downloads declared).
- 2026-12-16 · media/gear-film v5. DEFECT found in the v4 render (run 49770757883 OK, frames in sync: 8.7 % vs 26.7 % one frame off): from "ring full" on the encode turned to mush (blocky at 1,560k, still at 3,500k; crf 21 = 193 MB; 8 Mbps fine but 62 MB > the 32 MiB artifact limit). ROOT CAUSE: the overfull pile BOILED — mean marble movement 24–44 px per frame (measured), because with unavoidable overlap every contact pair's full-strength position correction fights every step (Verlet turns that into speed). Damping alone (0.9 / 0.8 per step) changed nothing (36–42 px). FIX in sim.js: once full, contact stiffness ramps 1 → SOFT 0.1 and velocity damping JAM 0.9; gravity eases to 5 % (otherwise the soft pile sags and leaves the top empty; in a jammed ring the squeeze from all sides holds it up). Now 2–3 px per frame, ring full to the top, the gear cuts a visible wake; crack 54.48 s at 6,900, DURATION 60.9. Node vs Chromium identical at 20/40/50/54.4/57 s. Thumbs 2/3 re-made from the new run. Render tag gear-film-v5: run 49775460443 OK (3,045 frames); CI frame 2400 vs local still 9.5 % pixels > 24 vs 19.4 % one frame off → in sync; the calm pile now encodes cleanly: muxed at 3,000k (24.8 MB, under the 32 MiB artifact limit) instead of 1,560k (13 MB was a bit soft). Artifact dad88dc7 republished (version 1797417727-9c65).
- 2026-12-16 · media/gear-film v4 (owner on v3 while it rendered: "still it broke so fast; congest it so much it overlaps 2–3× the space, still consistent; break it at last, but not fast"). v3 render superseded. sim.js: NCRACK 4,096 → 6,900 (3× CAP 2,300); once full, crushes come from a steady budget (SQRATE 420/s × (1 − 0.6 p), p = overfull fraction) so the count climbs evenly instead of ~600/s; MAXB 9,000. Result: full at 37.9 s, 4,096 at 42.8 s, crack 54.68 s at 6,900 (n == 1 + crushed to the end), mean per-marble overlap ~18 px at the end; DURATION 61.1. Hot glow normalised to the deeper overlap (/18) and alpha 0.38 so colours stay. Ending text "1 marble → 6,900 marbles · 12 doublings · 3× what the ring holds (~2,300)". Thumbs "6,900 squeezed into one ring / 3× what it holds", "IT CRACKED / 1 marble → 6,900". Node vs Chromium hashes identical at 20/40/50/54.7/57 s. Render tag gear-film-v4 (30 chunks, 3,055 frames).
- 2026-12-16 · media/gear-film v3 (owner on v2: "each new ball should fall from the centre, from the dot / orbi.films"; "the gear broke too early, I want it to survive; all balls should overlap each other a bit, real tension"; "remove this [doubling ladder] and its sound, we don't need that blink sound"). sim.js: both halves (and the first marble) are born at a dot at the ring centre 34 px above "@orbi.films" and fall (nudged ±110 px/s apart); if the dot is covered, the nearest free place within 150 px; else they squeeze in at the dot anyway (jittered so no two are coincident). No more crack-on-no-room: the gear survives; past CAP 2,300 (v2 without squeezing jammed at 2,347) a "full" event; the gear slows (×0.12 + 0.88(1−p)², p = overfull fraction); per-marble overlap (pres) is recorded; crack at exactly 4,096 (12 doublings; n == 1 + crushed holds to the end). Doublings now ~4 s apart early (4.5 / 9.0 / 13.4 / 17.5 / 21.5 …), full at 37.9 s, crack 44.75 s, DURATION 51.2. film.js: the dot (glow, pulses on each birth), comet line crush → dot, ×2 pops above the dot, squeezed marbles glow hot by overlap, gear heat/tremble follow the overfull fraction, subtitle "The ring is full. They keep squeezing in…", ending "1 marble → 4,096 marbles · 12 doublings · in a ring that holds ~2,300"; doubling ladder REMOVED. Sound: doubling chime + tooth bell REMOVED; strain groan + glass grinding now from "full" to the crack; that dense stretch is ridden down to 0.5 so it sits ~4 dB over the body; master body = 5 s … full. Node vs Chromium hashes identical at 5/20/38/42/44.7/46 s. Render tag gear-film-v3 (24 chunks, 2,560 frames).
- 2026-12-16 · media/gear-film v2 (owner: "the video is wrong, it's a math: start with 1 ball; every ball it breaks makes 2: 1, 2, 4, 8 … until it is so congested the whole gear cracks"). ROOT CAUSE of the wrong v1 math: v1 started with 8 marbles and released 3 per crush at random places, so no doubling could be seen. v2 sim.js: ONE start marble; crush → exactly 2 halves (spawnNear: popped out over the gear, side by side, thrown up and apart; else the nearest free place along the ring; else anywhere free); count == 1 + crushed checked for the whole run; every doubling (2, 4 … 2048) adds 2 teeth (8 → 30); when a crushed marble's halves find no room the ring is jammed → "crack" event; after it the gear stops and stops colliding, the marbles slump into its space. Tuned for legible generations (first halves were re-crushed at once: throw over the gear + OMEGA 1.4): doublings at 4.4 / 8.3 / 9.6 / 12.8 / 16.5 … 2048 @ 27.7 s, crack 28.51 s with 2,551 marbles (2,552 crushed: the last one had nowhere to go), DURATION 35.0. thresholds.json + CAL/lock code removed. film.js: halos while < 64 marbles (7 px marbles read on a phone), ×2 = N pops for the first 6 doublings, streaks from each crush to its two halves, HUD = MARBLES count + crushed + GEAR teeth + doubling ladder 1…4K; last 2.6 s strain (brass glows red, trembles, 7 jagged cracks run in from the teeth), then flash + shake + 8 shards (7 wedges + hub) fly out under gravity, "IT CRACKED · 1 marble → 2,551 marbles · 11 doublings". A tried smoothed follow-camera was dropped (it roamed with the gear; halos read better). Sound: doubling chime climbing one step per doubling + soft tooth bell, strain groan/creak, a splinter per crack line (times replicated from film.js's hash in make_events.cjs), crack (snap + boom + metal ring), 26 shard clinks, glass pour. Node vs Chromium hashes identical at 5/12/20/28/28.6/33 s. Render tag gear-film-v2 FAILED on one runner (packages.microsoft.com apt source 403 → apt-get update → playwright --with-deps install failed → fail-fast cancelled all; same as the Napier v3 failure). ROOT CAUSE fix in render-film.yml: drop that third-party apt source before the browser install (we need nothing from it) and retry the install 3×. Re-rendered as gear-film-v2b: run 49760216031 OK (fix verified: all 20 chunks installed), 1750 frames 1080×1920 50 fps = 35.0 s; muxed 7.7 MB; CI frame 1431 vs local still: 5 % pixels > 24 (encoding noise) vs 27–30 % for frames 1430/1432 → picture = sound clock; contact sheet at 12 times checked, luma 21–79. Thumbs: "1 → 2 → 4 → 8 …", "2,551 marbles from just 1", "IT CRACKED". Artifact dad88dc7 republished (version 1797412405-f172, downloads kept). OPEN: no human listening test of the mix.
- 2026-12-16 · media/gear-film v1 (NEW; owner sent a "balls crushed by a growing cog" satisfying video: "create our own version, more satisfying, each action its own sound, how the gear gets bigger, @orbi.films in between"). Own look, words, numbers and sound (reference not committed). source/sim.js: deterministic 2-D physics (fixed 1/240 s step, seeded PRNG): a brass gear rolls inside a 60-tooth steel ring as a real internal mesh (ψ = φ − (Zφ − π)/z so teeth always sit in the ring's gaps); marbles under gravity with position-based contacts; a marble still > 0.32 r inside the ring after the gear pushed it is crushed and releases 3 new marbles in free space (smaller late on, so the crescent never runs dry); teeth go on at crushed-count thresholds (thresholds.json, calibrated once in CAL mode against a planned growth curve, so it grows slowly first and cascades at the end); lock at 53.5 s, 26,243 crushed. ROOT CAUSES fixed on the way: grid linked-list cycle when a recycled slot was re-inserted (infinite loop) → rebuild the grid before each spawn; Node and Chromium drifted apart after ~5 s because Math.sin/cos/atan2/hypot round differently per engine → sim.js uses its own sin/cos/atan2 (+ − × ÷ sqrt only, max error 9e-16) → hashes identical at 5/20/40/53/54.5 s. Sound (gear_sound.py, from make_events.cjs): crush crack, spawn bloop (pentatonic by colour), glass clicks, steel ticks, ratchet tick per ring tooth + whirr, a bell per new tooth climbing the scale, sparkles at 100/1,000/10,000, lock clunk + chord + whoosh; density-compensated gains. Render run 49754451887 (30 chunks) OK: 1080×1920, 50 fps, 2,990 frames, 59.8 s, 12.9 MB; CI frames 673 and 1736 vs local stills differ only by encoding noise (1 frame off = 24 % of pixels), so picture = sound clock; contact sheet every 3 s checked; luma 36–79. Artifact dad88dc7 (downloads declared). OPEN: no human listening test of the mix in this container.
- 2026-12-16 · media/napier-film v3 (owner on v2: "too x-ray, decrease it … piston and its hotness visible better than the rest"; "sound too pitched, needs bass, RPM moves too fast, doesn't sound like a train"; "why km/h shows less after full power"; a full sound-simulator spec; then on a Lamborghini still: "don't use the x-ray / blueprint look, use the same visual as the Lamborghini / Mustang, but with more real detail"). LOOK: napier.js keeps the v2 geometry but goes back to the Engine Lab materials (steel moving parts, glass liners with fresnel edges, see-through metal castings, brass gears, copper exhaust glowing with heat; edge lines only on see-through parts); chrome pistons with a per-cylinder, crown-weighted emissive glow (onBeforeCompile, uniform hot) driven by each firing; real injectors (nozzle tip, cap nut, body, clamp on two studs, leak-off banjo, union nut), four bolts on every exhaust branch flange; the generator as glass (it read as a black hole). story.js: the v1 graphite set back (envK 0.55). SOUND: new source/deltic_synth.py per the spec (18 cylinders = 3 banks of 6 — the spec's "six banks" is wrong; one pulse per cylinder per turn on the accumulated crank angle, every 20°; double-exponential pulse attack 1 ms decay 11 ms; layers A combustion / B exhaust (per-bank blowdown through quarter-wave pipe modes) / harmonic sum on 18θ / C body 35–120 Hz / D blower 5.4× crank, 15 vanes / E gears + rattle; 48 kHz). Sweep check (page/deltic-sweep.wav + -check.json): 90/150/225/300/375/450 firings/s at 300…1500 rpm exactly, gap 20.00°, max error 0.000°, firing order kept for 8,519 firings; 35–120 Hz share 49 % at 300 rpm, 11 % at 1,500 (body raised 0.55→0.8 for the owner's "needs bass"). Film: governor rate-limited 100 rpm/s up, 140 down (was too fast); the locomotive's second engine heard behind (0.9 s lag, LP 1.6 kHz). km/h ROOT CAUSE: the speed model pulled a 450 t train → now the locomotive on its own (101 t incl. rotating mass, 222 kN, 2×1,230 kW × 0.8 at rail, Davis resistance): 36 km/h at the start of full power, 89 at power off. Sync (synccheck): C1 +4.9 ms, 150 rpm +3.0, idle +0.10, step 2 +0.81, full −0.44 ms. HEAT (owner: "as it spins faster, parts get hotter, slightly red"): story.js HEAT builds with rpm and load (τ ≈ 2.5 s up, slower down) and drives the copper exhaust's emissive, the glass liners' tint (blue → warm red), a faint red on the blocks and jackets, and the pistons' base glow; checked: idle stays cool blue, full power glows. Film 87.2 s, 4,360 frames, render tag napier-film-v3c (v3 blueprint render cancelled; v3b failed on one runner's Playwright install, superseded by the heat change). v3c render run 49737859911 OK: muxed 1080×1920, 50 fps, 4,360 frames, 87.2 s, 19.0 MB; contact sheet every 3.5 s checked (heat builds from idle to full power, slow-mo glow, smoke at start); luma every 0.2 s 24.7–68.4, no dark frames; artifact d197892a republished (version 1797405939-f41e, downloads kept, sweep WAV + check added). OPEN RISKS: no real Deltic recording was reachable to compare (freesound has none; Commons rate-limited) — parameters are sound design from written descriptions, not measured; the light-engine run is our assumption (the owner asked for higher km/h).
- 2026-12-16 · media/napier-film v2 LOOK (owner on a v1 still: "much more detailed, 3D, close to the realistic design … no metallic finish or colour because it shines … non-metallic x-ray sketchy version, detailed like a blueprint"). napier.js rebuilt: matte unlit shaders only (flat fill + pen hatching on the shaded side + pale rim, no specular/metalness anywhere), crisp edge lines, see-through castings, blueprint-blue set (grid floor, dimension rings, dashed crank centre lines). Detail added from research: 3 monobloc blocks + 3 corner crankcases (hull), main-bearing bulkheads with caps, 42 steel tie-rods with nuts, wet liners with flanges + O-ring grooves, angled inlet ports, pistons with bowl + ring grooves + gudgeon pin, I-section rods with split big end + cap bolts, shaped crank webs with counterweights + 7 journals, camshaft housing per bank with 6-lobe camshaft (turns with its crank), 6 injection pumps + fuel rack + HP pipes to 2 injectors per cylinder (oldmachinepress), water-cooled exhaust manifold (pipe inside jacket, branch flanges, central outlet), air chests + ducts, centrifugal blower (volute, bell-mouth, 15-vane impeller) driven by gears from the two upper cranks, phasing gears with real tooth outlines + lightening holes, gear cases, coupling + generator. Sound/clock unchanged (same layout numbers). Fixes: backdrop sphere (r 180) was beyond the camera far plane (60) → black sky; scaled to 45. v1 render 49723228305 cancelled (old look). Render tag napier-film-v2. Render run 49727305702 (success), 4,000 frames @ 50 fps; muxed 80.0 s / 16.7 MB; QA contact sheet every 2.5 s + luma scan every 0.2 s (min 27, no black/NaN frames). Preview artifact d197892a-d45c-4c46-84b7-5bb6cf865ee0 (downloads declared).
- 2026-12-16 · media/napier-film v1 (NEW; owner: "now create napier deltic engine" + "use your own research, don't use the other agent's Deltic work … create your own with your own researched sound and acceleration"). Nothing taken from origin/claude/gifted-allen-ls36jq media/deltic-film. Engine Lab look (same as Mustang). FACTS (own web research): Napier Deltic D18-25 in the Class 55, 18 cylinders, 36 opposed pistons, 3 crankshafts in a triangle, two-stroke uniflow valveless, mechanically blown (engine-driven centrifugal scavenge blower, no turbo), bore 5.125 in, stroke 7.25 in per piston, 1,650 hp at 1,500 rpm; exhaust piston leads inlet by 20°, one crank turns the other way, a firing every 20°; published firing order C1 A6 B1 C5 A1 B5 C3 A5 B3 C4 A3 B4 C2 A4 B2 C6 A2 B6; Class 55 two engines 3,300 hp, 99 t, 222 kN max tractive effort, 100 mph, diesel-electric. OWN GEOMETRY: napier_sound.py solve_layout() derives the pin phases from the triangle + lead + firing order and asserts one consistent orientation (banks C +0°, B +40°, A +80° at each position); picture (napier.js update) and sound read the same layout from sync.json. SOUND (napier_sound.py, own model): per-bank exhaust manifold resonances, knock + blowdown per firing at its crank angle, phasing-gear rattle at idle fading with load, gear whine, blower whistle (5.4× ratio, 15 blades — drawn values) and air rush rising with flow; slow-mo foley: exhaust whoosh at port opening, inlet rush, compression, injector hiss, the bang. ACCELERATION (own model): idle ~700 rpm, notch steps 850/1,000/1,150/1,300/1,500 rpm with a 0.75 s governor ramp; train speed from F = min(TE·frac, P·η·frac/v) − resistance, 450 t incl. coaches, rotating mass 1.08, η 0.80 → 0→34 km/h in 24 s (heavy train, realistic, slow). km/h is the TRAIN speed (blue) next to RPM. Fixes during build: fuel spray invisible (sits in the ~1 cm crown gap, hidden by opaque pistons) → drawn on top (depthTest off); labels overlapped → both right of the liner at own heights; slow-mo too hissy (centroid 2.7 → 1.5 kHz). Tests: synccheck lag ≤ 0.15 ms (C1 alone, all 18 at 150 rpm, idle, step 2, full power), stills over the whole film at RS 0.35 (HUD START/IDLE/FULL POWER/POWER OFF, rpm + km/h, card + photo credit), thumbnails. Photo: Commons "Deltic at Waverley - geograph.org.uk - 7667114.jpg", Richard Sutcliffe, CC BY-SA 2.0 (credited on screen + page). OPEN RISKS: idle 700 rpm from one enthusiast source; rod length, port heights, gear teeth, blower ratio and blade count, train mass/resistance are my estimates (shown as no claim); firing-order variants exist (4/6 swapped in a model-builder source). SUSPECTED KIT BUG (not verified on the shipped films): in V12/Hellcat/Mustang engines.js the drawn crank throw is at −θ−p but the rod big end at 2b−θ−p → for V engines (b≠0) throws drawn mirrored by 2b. The Deltic uses its own napier.js, unaffected.
- 2026-12-15 · media/mustang-film v1 (NEW; owner: "nice now make mustang GT"). Same Engine Lab look as the Hellcat; engine-specific: Ford Coyote 5.0 Gen 4, naturally aspirated 90° V8 (bore 93 × stroke 92.7 mm, 12.0:1, DOHC 32 valves, port + direct injection, TWO 80 mm throttle bodies, 480 hp), firing order 1-5-4-8-6-3-7-2 (Ford numbering 1–4 right bank, 5–8 left), cross-plane crank (shared pins 1-5/2-6/3-7/4-8). Story: full power → one cylinder slowed (intake, squeeze, spark, bang, exhaust) → the other 7 added in firing order → start flare, idle, two neutral blips (label "2 THROTTLE BODIES" only there), launch hold 3,000 → MT82 6-speed manual 1st→4th (3.24/2.10/1.42/1.00, final drive 3.73, 275/40R19), 0–100 km/h 4.4 s, braking with REV-MATCHED downshifts 4→3→2, neutral, stop. Sound mustang_sound.py: no supercharger whine; intake howl pulsed per cylinder + runner/plenum resonances, DI ticks at idle, pops on upshifts and overrun; synccheck lag ≤ 0.10 ms in every section; no silent shift gaps (lift dips ≈ −18 dB RMS). km/h blue next to RPM. Car photo: Commons "2024 Ford Mustang GT 5.0 v8.jpg", Fercavanha, CC0 (credited anyway). ROOT CAUSES fixed while building: (1) frames went BLACK for the rest of the film from 39.9 s → the bang point light inside the glass cylinder made a specular hot spot of ~49,500 (float32 probe); kit-hd renders to a HalfFloat MSAA target, it overflowed to Inf, bloom made NaN, the afterimage trail kept NaN forever. Fix: opaque_fragment clamps outgoingLight at 1e4 (throws if three.js changes the chunk), and the bang light was removed (it also washed out the cylinders). (2) engines.js: plenum, throttle bodies, crank pulley and blower snout used .position.set(0, …) AFTER rodX → x reset to 0, the TBs sat hidden inside the plenum — SAME BUG in the shipped V12 and Hellcat engines.js (not re-rendered). (3) story.js in V12/Hellcat: trailing // comments swallowed code (`scene.add(bangL)`, `if (f <= 0.01) continue;`) → the bang light was never added; fixed in the Mustang copy, logged for the shipped films; the comment linter now flags this. (4) Hellcat page downloads were named lamborghini/v12 → fixed, Hellcat artifact republished (1797355487-8980). Tests: npm run check (0 errors, 99 tests), stills across the whole film at RS 0.35/0.5 (HUD gear/rpm/km/h correct, card + credit), section loudness and spectra, 4 thumbnails. Render: run 49601866936, tag mustang-film-v1, 3,720 frames @ 50 fps. Muxed 74.4 s / 16.2 MB; QA: contact sheet every 2.5 s + luma scan every 0.2 s (min 26 in slow-mo, no black/NaN frames). Preview artifact 1cb6e824-b1bd-4ca0-b3cc-fceb052ae70e (downloads declared). OPEN RISKS: redline 7,500 not confirmed by Ford (shown nowhere as a claim; rev limit in the sim 7,300); gear ratios and final drive from search snippets (Ford pages not reachable here); idle 700 rpm assumed.
- 2026-12-15 · Prop film (WWI synchroniser, new). ROOT CAUSES found and fixed: supplied planes are single meshes with prop + engine baked in → models.js splits triangles by centroid around the measured hub (prop slab / engine drum / cut boxes), verified with colour renders; the Fokker and Avro models carry their own guns → cut boxes, our LMG 08 / Lewis placed instead; the LMG 08 model's muzzle is at −z → rotated π (was mounted backwards); the Hotchkiss sat half inside the cowl (cowl top measured y 0.50) → raised to 0.64; Garros wedges pointed into the blade (invisible) → V apex toward −z on the blade's back face, checked from 4 angles; slow-motion bullets crossed in one frame at 1/60 → film-time cadence at k=1/400, badge says only SLOW MOTION; static A-pose pilot → procedural skeleton (measured joints, distance weights, armpit penalty, skeleton bound after updateMatrixWorld — was stretched), measured hand axes, finger curl sign fixed; x-ray by transparent skin gave a white haze → clipping-plane cutaway + a fuel-tank box (Object_9) hidden mid-cutaway since it hid the rod; prop blur disc invisible from the cockpit (brown haze fills the frame, no edge) → brass tip ring + blade smears; OTS shots blocked by the parasol pylon → camera on the centreline between the legs; gap shot blocked by flying wires → front three-quarter; Avro victim hidden behind the Fokker's wing → camera higher, victim 42 m ahead; ENGINE OUT caption over the plane → plane framed low. Later in the same pass (thumbnail close-ups exposed them): the Avro's Lewis sat behind the top wing's trailing edge (wing chord measured z 2.0–2.9, gun was at 1.55; posts ended in mid-air) → gun on the centre section, posts reach the skin; the Lewis model is 6.5 cm off its own centreline and its drum is at local z −0.2 (code assumed −0.05) → measured targets; Strange's hands were 0.5 m short of the drum (half-crouched) → he stands on the seat and leans in; the hang shot framed the plane root so he drifted to the frame edge → framed on the gun he hangs from. Open risks: no German soldiers in "caught"; shop cowl texture looks fluffy under point lights; Strange's plane was a Martinsyde (Avro used as stand-in, noted in README).
- 2026-12-15 · Prop film v2 (owner feedback). ROOT CAUSES: the hanging pilot's leg kick put the feet behind the hips (target z went negative on the back swing) → feet only swing forward of the hips (kL/kR = max(0,±kick)), checked in hang stills 0.05–0.7; the gap-shot gun origin was the breech (SPA z 0.05) not the muzzle (1.15) → fixed; the gap-shot sound cue used a guessed firing phase → computed from the same FIRE_PH the picture uses. Explainer rebuilt for non-technical viewers (owner: "show a gap opens, it fires one, the other gap opens, it fires again"): head-on timing dial whose blade line turns with the 3D blade (checked against a head-on camera: 28° dial = 29° screen), red WAIT zone ±0.4 rad = blade width + gun offset, FIRE! 34° after a blade clears, a guide line + ring on the propeller plane coloured red/yellow/green, a glowing tracer that flies through the ring in each gap, a turns + gaps counter. Open risk: one round per gap is a simplification (real LMG 08 ~1 gap in 5) — stated in the README.
- 2026-12-16 · Owner review 2: pipe film open end looked empty ("invisible") + asks for an outside view of the growth, visible atom shake/spread, an x-ray of 1 m growing. ROOT CAUSE: makeTube built one outer skin, so an open end showed nothing behind the near wall → steel tubes (pipeMat) are now hollow: bore (12.7 mm wall, mill-scale grey) + bare-steel end rings, clip planes shared by all three materials. Added: open shot ends on a side view with an x-ray ghost of the end at dawn + the new 60 cm lit yellow; atoms block 7×7×4 held in frame, shake (heat) and spacing (spread, shown) split, bonds stretch, white cold-size outline + outward arrows; grow shot backs straight out of the cut face (was passing through the wall: grey frames) then widens to an x-ray metre whose hot end ring pushes past the cold one (× 100, labelled). Verified with stills of every tube shot. Open risk: none known.
- 2026-12-16 · Owner review: pipe film hands/body + prop film legs/tracer/explainer. ROOT CAUSES: welder's "open stop-sign hands" → curl() bent the Rocketbox fingers about −z (backward) with too small a range → +z measured, power-grip range; the stinger sat beside the fist → one curl amount per finger stopped when the middle phalanx touched → per-finger (MCP, PIP) search for the closest clear wrap + thumb wrap, handle seated 1.5 cm behind the knuckles, no post-wrap lift (HANDQC ≥ 0.5 mm); hunched touch + crossed "stump" arm + stop-sign recoil → new reach/reflex/look-at-palm sequence, left hand cradles the wrist in front; pilot's legs faced backward → pilot.js leg flip −1 twisted each thigh 180° (s0 already uses −FWD) → flip 1; tracer behind the plane → the streak mesh trails 0.5×len behind the bullet and was 8 m long from 1 m past the muzzle → length clamped to the path flown; added a one-round sync explainer (new VO line, shot 18, engine ghosted, blade timed to the words, dial/tags from the same angle). Verified with 4-side close-ups, film-camera stills, HANDQC. Open risk: the rough far-wall texture in the cutaway still reads a little like stone.
- 2026-12-15 · Pipeline film (thermal expansion loops, new). ROOT CAUSES found and fixed: the pipe looked dark brown → makeTube's triangle winding faced inward (we saw the inside of the far wall) → index order fixed, u flipped so the stencil reads; the welder floated and flailed → Bip01 spine local x is TWIST, z is the forward bow (measured: +0.5 rad on z moves the head 27 cm) and the IK targets were out of reach → measured axes, worker placed at reach, two-handed stinger grip; palms faced away → aimHand N is the direction the palm FACES (pass −n for a surface normal n); anchors/pedestals black → the Poly Haven concrete scan has mean 79/255 → derived conc_cast_1k.jpg (desaturated, levelled to ~165); black sky in Alaska → the sky box (±20 km) didn't reach x 30 km → sky + stars follow the camera; a fake hot spot on the thermometer → the HDR's own sun → HDR clipped at 2.5; black specks over the pipe in the crack → oil droplets seen head-on → side camera + a ballistic fan sheet + finer streaks; stones poking through the pipes → stones scaled 0 along both lines; the slide shot's red travel mark was inside the steel plate (y 0.432 < plate top 0.44) → 0.443, arrow brought into frame; the loop fly-over jumped from the leaking line to an intact one and spent ~1.5 s on blurred sand → the line stays broken/leaking in shot 13, look target eased with smoothstep, cubic whip; inline `//` comments swallowed code twice (python edits joining lines) → `node --check` on a .mjs copy after every scripted edit. Voice: WER 0 after normalising spellings (tonnes/metres, numbers) in kit/vo.py. Open risks: Alaska mountains low-poly; trucks boxy; the stencil on the grow shot reads mirrored from one side.
- 2026-12-15 · media/hellcat-film v3 (owner: "from this time, also add the speed, km/h for the RPM, same as the RPM readout"). km/h is computed on the SAME clock as the RPM: hellcat_sound.py road_speed() = rpm ÷ (gear 4.71/3.14/2.10/1.67 × final drive 2.62) × tyre 275/40 R20 (2.287 m); 0 until the launch, grip-limited (0.8 g) until it meets the gear speed, coasts after lift-off (drag + rolling) → sync.json "kmh"; score.wav byte-identical (md5 checked). HUD: "GEAR 4 · 6,180 RPM · 194 KM/H" same font/size, from the idle zoom on; after lift "GEAR N" (revs to idle while coasting). Gear tops 69/103/155 km/h, 194 at lift, 0–100 in 5.9 s from go (no claim on screen). Defect found: a trailing `//` comment on a one-line block again swallowed code ("Unexpected reserved word", page did not load) — caught by the still render; comment moved above the function. Rule added for all future car films: FILM_PROMPT §7 checklist "KM/H next to RPM". v3 render cancelled while queued: owner said RPM and km/h "look like one part" → km/h now BLUE after a thin divider (separate chip, same size), hidden until shown. Also fixed (found in the same still check, was in v2): the "SUPERCHARGER" label overlapped the rev bar (label y clamp 330 → 470). Render tag hellcat-film-v4 (run 49567913738, success) → muxed 73.4 s, 16.07 MB; frames QA'd at 10 times (km/h blue + divider from idle on, GEAR N at the end, label clear of the bar); artifact cd367dc6 republished (version 1797348668-82d0).
- 2026-12-15 · media/hellcat-film v1 (NEW; owner: "Dodge Challenger Hellcat like the Lamborghini film, but don't accelerate every car on one template: think from this engine's mechanism, sound, gear shifts; the black Challenger; most important: the pistons sync with the sound"). Built from the engine's own facts (sources: musclecarclub, hemibird, engine-build, enginelabs ?p=97954, slashgear whine + 16-plug articles, dodgegarage 16 plugs, cars.com launch control, wardsauto idle): 6.2 L supercharged HEMI, 90° V8, bore 103.9 × stroke 90.9, rods 158.5, bore spacing 113.3, order 1-8-4-3-6-5-7-2, odd cylinders driver's bank. Engine (engines.js hemi()): bank signs chosen so each pair 1-2/3-4/5-6/7-8 truly SHARES one crankpin and the pins sit 90° apart (cross-plane, checked p = bank − fire); pushrods from ONE cam in the V (rockers, pushrods move with the valve lift); TWO spark plugs per cylinder both lit on the bang; IHI twin-screw supercharger (5-lobe rotor 2.36 × crank, 3-lobe 5/3 faster, opposite ways) on a belt from the crank pulley, throttle body, 2 intercooler bricks, runners from every port. Sound (hellcat_sound.py, NOT the V12 template): per-bank uneven pulse gaps 270/180/90/180 (cross-plane burble, pulse weighted by the pipe's rest), cycle-to-cycle variation at idle, valved mufflers (shut = darker), whine tone whose PHASE = crank angle × 2.36 × 5 (≈1,220 Hz at 6,200; locked to the rotors on screen) loud only under boost; run = lumpy idle 750 → launch control holds 1,825 rpm → converter flare → 8-speed auto 1st–4th (4.71/3.14/2.10/1.67, 160 ms torque-reduction shifts, never a cut; revs fall by the ratio step) → lift-off: bypass dump + overrun crackle (flames) → idle. Loudness follows log-rpm + throttle (idle 7 dB under full power). Checks: whole-section onset correlation sound vs picture crank = +0.19…+0.25 ms at 150 rpm, idle, launch hold, 1st, 4th (rule ≤ 2 / ≤ 15 ms); adds single bangs median 0.04 ms; shifts: 20 ms RMS stays within ~4 dB; spectra: strongest 300–2k peak = firing frequency (400 Hz at 6,000 = rpm/15, matches a CC-BY supercharged-V8 dyno recording we MEASURED only, never mixed); 4th gear centroid 953 Hz, 40–200 Hz 4.4 % (slight bass). Picture fixes found in QA: flashes used the V12's 60° spacing (→ 720/8 = 90°) and lit ~5 cylinders per frame (→ only the one(s) fired this frame, gone within a frame); header glow capped (a 15 s pull ≠ white-hot); idle/launch camera moved back; a `//` comment swallowed a closing brace (page didn't load — caught by the still render). Car photo: the owner then supplied their own black Hellcat photo (palms, red halo lights) → used in the car card + thumbnail 4, no Commons credit line (HUD credit is now optional: credits.json "credit": false); v1 render (Commons photo) cancelled after ~15 min and re-run as hellcat-film-v2. Open risk: the owner's photo has no stated source/licence — the owner must hold the rights. 4 thumbnails (707 HP / TWO SPARKS / 8 PISTONS / car + HELLCAT). Render: GitHub tag hellcat-film-v2 (run 49554135742, 3,670 frames, 48 chunks) → muxed 73.4 s, 16.1 MB (2-pass 1560k + aac 160k); frames QA'd from the final MP4. Preview artifact cd367dc6-5f76-4483-891a-b8f031e28e80 (downloads: film + 4 thumbnails). Open risk: no free recording of THIS engine exists → the voice is modelled from its numbers; redline 6,200 is widely cited but not confirmed by Dodge (not claimed on screen).
- 2026-12-14 · media/pizza-film v9 (owner: the script never says the shiny penny is a fake; explain the auction and the planted coin; more detail). Root cause: s2 said only "Leo dropped it in that bucket himself" — the word fake was on a small card, never spoken. Fix: s1 "That morning, Leo took the real 1943 penny to auction. It sold for over a million." s2 "He knew the rich kid would come back. So he planted a fake in the bucket: a shiny 1982 penny, worth one cent." n11 drops its repeated "one sold for over a million" (its `say` field also had to change — vo.py speaks `say` over `text`) to stay ≤ 2:30 (148.9 s). Gavel timed on "sold", the coin leaves Leo's fingers on "in the bucket" (word timings from faster-whisper), new Leo close-ups before and after, the FAKE card ends before the last close-up. Test: stills over 112–134 s; npm run check passed; GitHub render tag pizza-film-v9.
- 2026-12-15 · media/v12-film thumbnail 4 (owner: "a thumbnail showing the Lamborghini photo and its name highlighted"): real car photo on top (Commons, MrWalkr, CC BY-SA 4.0, 1600 px via thumb.php, credit printed on the thumbnail), LAMBORGHINI in a highlighted amber box, AVENTADOR SVJ · V12, the film's full-power engine below, "850 BANGS A SECOND" + pill. Script source/thumbs/mkthumb_car.py; page shows 4 thumbnails.
- 2026-12-15 · media/v12-film thumbnails (owner: "thumbnail should have some text" — after asking to remove text on 12-14): the 3 thumbnails now follow FILM_PROMPT §6: hero frame + big words, one accent word + one pill ("850 / BANGS A SECOND" · "ONE BANG / IN SLOW MOTION" · "12 PISTONS / ONE BY ONE"), text on a dark band at the bottom, the engine unblocked above. True: 12 × 8,500 / 120 = 850. Script: media/v12-film/source/thumbs/mkthumb.py. Artifact republished.
- 2026-12-14 · media/v12-film v5 (owner: "acceleration should increase gradually, slowly"; "label inlet and outlet in the single-piston slow motion"): the run was 1.6 s to idle + a 0.35 s launch jump to 4,000 rpm + steep gear climbs → now 3 s to idle, 0.9 s clutch take-up to 3,500, 1st/2nd climb at a pace that gathers (slope 0.6→1.4), 3rd smoothstep into 8,500, rpm falls at the shifts over ~0.18 s; run 46.8→68.3 s, film 71.8 s. Slow motion: two kit callouts anchored on cylinder 1's runner (AIR + FUEL IN, blue) and header (BURNT GAS OUT, orange). Full re-render (48 chunks), the v4b patch render was cancelled (superseded).
- 2026-12-14 · media/v12-film v4b (owner: "after each gear shift the sound just cuts, a huge gap"): root cause = the upshift was modelled as a 70 ms ignition cut with NO firings (−20…−23 dB hole); the other engine films keep firing at part load through the shift. Fix = no silent cut: during the 0.14 s rpm fall every bang still fires at 0.55 load (20 ms edges), thump + 3 exhaust pops layered on top; picture flashes dim to the same load (no dark frames), tail-pipe flames at the pops. Tested: 20 ms windows through both shifts stay within ~3 dB, spectrogram continuous, crank unchanged (max diff 0.0°). render-film.yml gained an optional "start" (re-render only frames start..start+frames−1); only frames 2560–2729 were re-rendered and spliced into the v4 frames.
- 2026-12-14 · media/v12-film v4 (owner: "the pistons move slower than the sound", "add 2 gear shifts and 3rd at full power", "pistons come in at random positions", "rotate the engine 360°"): root cause 1 = picture_phase capped the picture crank at 28°/frame (≈233 rpm) while the sound ran to 8,500 → the picture is now the TRUE crank at every speed (sync.json phi == phiTrue, max diff 0.05°), with real motion blur: the afterimage pass is turned into a running average of up to 8 sub-frames over a 180° shutter (bloom only on the last pass; bang flashes and HUD from the frame time; flashes fainter/smaller when many bangs land in one frame so the blurred pistons stay visible). Root cause 2 = adds followed the firing order (1-12-4-9…: jumps across the engine) → adds now 2…12 by position (left bank front→back, then right bank), each appears 0.45 s before its own bang (checked: all 11 = +0.45 s), camera glides slot to slot and blends orbit parameters (not positions). New run: idle → launch → 1st → ISR shift (70 ms ignition cut: no bang, no flash, thump + 3 exhaust pops with tail-pipe flames) → 2nd → shift → 3rd to 8,500 rpm (ratios 3.91/2.44/1.81 approx.), GEAR n next to the rpm; the turntable turns the engine 360° from launch to off. Tests: bang onsets vs clock median 0.06–0.08 ms; stills at every beat. Render cost: ~3× per fast frame → 40 chunks. Open risk: at 8,500 rpm the picture is a blur by nature (17 bangs per frame).
- 2026-12-14 · media/v12-film v3 sound (owner: "as it speeds up the piston sound shifts to another sound, a big gap"): root cause = engine_track hard-switched at 30 bangs/s from a full per-bang bark to pipe pulses, plus a ~3.5 dB level dip at the run-up. Fix = ONE model for every firing at every speed (each bang on its cylinder's firing angle = crack whose weight/length shrink smoothly with rate + pulse into its bank's tuned pipes, rings overlap into the scream) and loudness smoothing from all-12 to off. Tested: 1 s levels 48–64 s −9.4…−10.7 dB (no dip); spectrogram continuous (no switch); bang onsets vs picture clock median 0.05–0.11 ms, p90 ≤ 0.21 ms. Picture unchanged → no re-render, v3 frames remuxed; artifact republished. Open risk: brightness still eases from ~2.3 to ~1.3 kHz centroid over 55–57 s (gradual, by design: rings take over from cracks).
- 2026-12-14 · media/v12-film v3 (owner: "remove all this title/text, we don't need that much text"): no captions, no section tag, no gas panel, no rev-bar labels (bar + rpm only, hidden in slow motion), no "FIRING"/"FOUND IN" labels; kept the car name + photo credit (CC BY-SA needs it) and the footer (@orbitransfer · NOT AFFILIATED WITH ANY MAKER). Thumbnails: picture only, no text. v2 render cancelled (superseded). hudShow(id, 0) does not hide a block already shown this frame → show each HUD block once per frame.
- 2026-12-14 · media/v12-film v2 (owner on v1: "remove this extra detail, same frame as our recent engines; slow-mo seen from the front like the Deltic; the bangs skip pistons; visuals/camera like the Deltic, more detail"). HUD now the recent Engine Lab frame: captions + thin rev bar (rpm, bangs/s, "picture slowed n×") + small FIRING dots + car card; the stroke pills and the big stats panel are gone; slow motion shows the Deltic's "GAS IN THE CYLINDER" panel (≈40 → 470 → 2,200 → 1,000 °C) with the stroke name. Slow motion now from the FRONT (the V's cross-section: glass runner inside, header outside, crank + gear below), engine larger in every wide shot. Root cause of "skipped bangs": the picture crank ran up to 66°/frame (more than the 60° between bangs) and each bang lit one frame at low opacity behind the red covers → picture cap 28°/frame and every bang is a bright amber flash drawn over the covers lasting ~2 frames, plus a bang light → each of the 12 bangs is seen in turn. Captions now explain the firing order (12 fires after 1, not 2: the banks take turns). Gas particles kept inside the pipes (thin streams, the featured header see-through in slow motion). Test: still sheets of every beat + an 8-frame strip at 8,500 rpm (a new flash each frame, alternating banks), sync 0.05° in all un-capped stretches.
- 2026-12-14 · media/v12-film v1 (owner: "like the Deltic film: show it at speed first, then one piston slow, then faster and faster; an advanced engine with its own sound, Lamborghini over Bugatti; use the cartoon Engine Lab look of the 4 engine videos, not the Deltic look"). Lamborghini L539 V12 (6.5 L, 60°, NA, bore 95 × stroke 76.4, 770 PS at 8,500 rpm, firing order 1-12-4-9-2-11-6-7-3-10-5-8) built with the Engine Lab generator (engines.js copied from the engine-world film + an aventador def); 78.1 s, captions only: full speed → taken apart → cylinder 1 alone → its 4 strokes in slow motion (blue air + fuel through a glass runner, charge squeezed, spark, BANG flash + shock ring, orange gas out through the copper header, stroke pills) → the other 11 added in firing order, each firing 0.45 s after it appears → all 12 dressed (heads, cams, covers, plenums) → run-up → 8,500 rpm hold. One clock (v12_sound.py → sync.json); sound modelled from the engine's numbers (per-bank header quarter-wave modes, 850 pulses/s, no metal ring, slight bass); no recording used. Defects found + fixed: exhaust valve sat on the intake side for the left bank (valves now follow exSide, cams too); slow-motion effects read the picture θ, which differs from the sound's by whole cycles after the capped opening → burning/exhaust never showed (now use phiTrue); rim lights and the bang light mirrored as blobs on the glossy turntable (lights raised to ~70°, bang light reach 0.3 m). Test: 5 still sheets (no page errors), sync check: picture vs sound phase 0.05° in every un-capped stretch (≤ 0.8 ms adds, ≤ 4 ms at 2 rpm slow-mo); spectra at 8,500 rpm centroid ~690 Hz, 40–200 Hz 14 %, >2 kHz 9 %. Open risks: above ~275 rpm the PICTURE is slowed (on-screen "PICTURE SLOWED n× · SOUND REAL SPEED"), so the full-power section is not frame-synced (the Engine Lab convention); single bangs still carry ~55 % of their energy below 200 Hz.
- 2026-12-14 · media/vend-film v2 (owner: "not visually appealing; make every visual and the script close to the reference"; "the coin holding is wrong, fix it with two fingers"). Rebuilt to the reference's trick → fix order in our own words (26 lines, 141.2 s): box with a hole, slot, balance arm, magnet, eddy speed (lead flies past the far edge), copper alloy thin (too light) / thick (spring thickness stops), holed token (spring pin), coin on a string (one-way toothed gate), jam → coin-return lever → worn lever, two-coil validator, steel-core Canadian quarter. Look: bright colour-coded parts with fat-line ink outlines (three LineSegments2, MIT), light-blue backplate, translucent green/orange chutes, cash box, red horseshoe magnet behind the coin path, yellow outlined labels, grazing key light with a tight shadow map so parts cast sharp shadows. Root causes fixed: the pinch held the coin by its centre (pad midpoint offset 0.72 r) and the other three fingers were half open → the coin's centre now sits one radius + 3 mm ahead of the thumb/index pads, other fingers curled into the palm; after release the IK flipped the elbow into the camera → hand opens only 35 % and backs off 11 cm, elbow pole down; sim left the thick coin in the rail-gap valley after release (open removes rail 1 and the cradle too); "made just as thin" claim not true at quarter thickness → "made thin". Test: still sheets at every beat (no page errors), sim outcomes in node, WER check on all lines, npm run check; GitHub render tag vend-film-v2. Open risks: a one-sided magnet brakes less than the real two-sided pole pair (drawn like the classic diagram); Rocketbox hand is low-poly in macro.
- 2026-12-14 · media/vend-film v1 ("Real or fake?", new film; owner: make the coin-check video 10× better than the reference; check every detail, proper camera angles; colours looked too light). Built: break room, glass-front drinks machine with a cut-away coin mech (mech.js: 2D rolling-disc sim with size gap, weighing cradle, magnet, eddy braking from real conductivity × thickness, knife edge), coin return, newer machine with a two-coil validator, real coin sizes/masses, 21 TTS lines (124.7 s), sounds from the sim's own hit events (vend_sfx.py). Root causes found + fixed: quarter stuck in the size gap (rail geometry search); copper/quarter braking exaggerated (switched to σ·t per gram: copper ~14 % harder, true physics); a released washer rolled on into ACCEPT after coin return (rail 2 now on a gate the lever swings away: washer → return cup); white haze over x-ray shots (transparent clear-coat panels reflecting the room → hidden instead); return cup hidden behind the solid control-panel face (opening cut); display plane inside its bezel (black); washed-out colours (kit grade gained saturation/contrast uniforms, film uses 1.38/1.16 with lower exposure and darker inner walls). Test: still sheets over every beat at each fix (no page errors), sim outcomes in node (quarter accept, copper/token/dime reject, washer held then returned); npm run check passed; GitHub render tag vend-film-v1 (frames 3558–3654 re-rendered locally after the end pull-out fix: side panel filled the screen while fading in, now fades in later) and spliced; MP4 26.9 MB. Open risks: the hand is a Rocketbox hand (smooth in macro); no hand takes the can from the bin.
- 2026-12-14 · media/pizza-film v8 (owner: no Nico, only Leo; Leo at the auction and Leo plants the fake; replace the shocked boss with Brock, who then comes to the shop; Brock looks back after the 3 pennies; fix every detail). Story: Nico removed (person, dough, shots, lines c1/c2/n8/n13), brand "Nico's" → "Crust"; new lines n9/n13c/b0/n17/s1/s2/n22 (TTS, 145.5 s); new home scene (Brock watches the replay, "No, no, no!", then storms into the shop); auction and flashback acted by Leo; Brock stops, turns and glares after the pennies hit. Root causes found + fixed: cap crown 72 % deep → hair through the top (full-depth crown, refit); shop bag tipped about its bottom centre → hinge edge and lid sank into the counter (bag held up so its lowest edge clears the counter, lid hinged on Leo's side and kept upright); `fix()` 7th arg is focus distance, not duration → n22 pan never reached the frame (split into ovens + framed receipt shots); home scene started 0.5 s before its camera cut → black frames (start on the cut); Brock's phone followed his head → left frame (aimed in front of his chest); counting and 3-hours shots framed from inside a leg / behind the counter (re-framed); new ovens now visibly new; door knock, back-step, friends exiting after the door opens, bucket pour two-hand grips, box carry, Mia's phone grip (previous pass). Test: stills every 1.5 s over the film + fine steps on each changed beat (HQC grips 0.5 mm); npm run check passed; GitHub render tag pizza-film-v8. Note: scratchpad dbg tool served CSS as octet-stream (titles looked missing) — tool bug only, real renderer serves text/css. Open risks: counting hand still sweeps rather than pinching single coins; Leo wears his work cap and shirt at the auction.
- 2026-12-13 · media/pizza-film v7 (owner: door kick fake, script names "another coin", 2:06 shot senseless, show the auction, body glitch at the last flick, fix uncaught issues, add a 10–20 word moral, ≤ 2:30). Root causes: kick hidden behind the door's opaque bottom rail from an inside camera; inline `//` comments swallowed code (count HUD stuck at 0, a page crash); the gavel was positioned in world space inside the AUCT group (rendered 60 m away); porch reverse angles showed the HDRI's lit lobby as background; shot list depended on write order; flick toss let the arm cross the chest. Fixes: outside approach + low side kick shot, kick on "kicked"; script l1 "find your penny", moral card "Respect costs nothing. Disrespect can cost you a million dollars." (subtitles off under it); 148 s cut; auction room (bidders, paddles, bid screen, gavel in a fist, Nico among bidders, back wall); flick clamp; night colour background on the porch; bag lid opens for sweep/pour; red-vinyl clip + counter-level macros for the magnet test; scale display insert; titles 80 px; shots sorted by start; comment lint (scratchpad tools/cmtlint.py). Test: 3 independent QA agents (physics, body language, story clarity) over 297 stills; GitHub render (4451 frames, frames 2968–3011 re-rendered locally after the receipt-cut fix and spliced in), fixes re-rendered and checked; npm run check passed. Open risks: Jay's hair cards render as plates (asset alpha), Leo's cap shows hair through the crown in close-ups, counting hand does not pinch single coins, dough drop not readable.
- 2026-12-13 · media/pizza-film v5/v6 (owner: "hand holding objects not accurate"). Root cause: held objects were placed at the palm and arms IK'd to rough points, fingers curled blind → hands through boxes / floating magnet / bag on an open hand. Fix: `source/grasp.js` contact solver (skinned hand verts vs box/cylinder/capsule SDF, palm settle, per-finger scan + bisection, thin-bar fist wrap, back-off, mid-reach back-off) used for phones, pizza box (under/side holds, box rides the hands), buckets (wall + tipping-axis holds, bail hang), bag strap, magnet (fridge moved within reach, Leo leans), Nico's dough. Also Brock's phone at his ear, wide n18–n20 shots. Test: HQC sweep every 0.5 s over the film → all holds 0.5 mm except two blend frames (−5 mm 31.9 s Brock reach, −1.4 mm 141.5 s); stills checked. Open risk: coin pinches during counting still use the old curl.
- 2026-12-13 · media/pizza-film v4 (owner phone QC of v3). Root causes + fixes: cap was placed BEFORE the look-at turned the head → cut through / floated
  above the head → cap is now a child of the head bone (moves exactly with the drawn skull); people crouched in the air → P.ground(plant) after every pose;
  every close-up too tight → close-ups are chest-up phone-style mediums; phones floated beside an open hand → arm IK to the phone + finger grip, live feed
  rendered every frame; Brock "caught" the box with no hands on it → Leo holds it out, Brock grabs both sides (IK), carries it; tosses were hidden/absent →
  overhand toss (windup, snap, follow-through) on the camera side, wide shots with both people head to toe (porch + final toss; friends exit first so
  nobody blocks); "2:14" now plays a real clip of the stream on Nico's phone, pauses, zooms + rings the 1943 coin (placed in the porch pile).
  kit render.cjs: the first frame of each session drew a stale pose (would glitch every GH chunk start) → one warm-up render before the loop.
- 2026-12-13 · media/pizza-film ("Keep the change", new film). Built porch + shop, 5 Rocketbox people with ARKit faces, lip sync, look-at, real-size cents + pour sim.
  Defects found by stills and fixed: night porch blown out (bloom + porch point lights 4× the key → bloom off, lights cut, porch exposure 0.78);
  close-ups inside heads / behind backs (fixed shots → shots built from bone positions, close-ups follow the head's look);
  `act` crash (`capRef` used before init); look-at crash on `null` targets; 1943 coin buried in the pile (now placed on the pile top);
  pennies looked polka-dotted (big tarnish blobs → fine specks); kit hd.js crashed without an "end" line (guarded).
  VO: n5 number line failed WER (whisper digits) → text "3,997." + spoken `say`; l2 take repeated itself → trimmed. Open: Brock's pale face still bright on the porch. Owner: "focus on faces, body language, cinematic" → look-at between people, brows with the voice, low-angle bully shots, shake on slam/kick; "make him look like a delivery guy" → branded cap, shirt print front+back, bag at the door (v3).
  Render: GitHub artifacts host is blocked from this sandbox → splice via the release frames.mp4; local SwiftShader rendered the last 20 % in parallel (~1 frame/s on 4 cores).
  Gas thumb v1: title moved up + dark bottom fade (owner: live-view overlay clashed).
- 2026-12-13 · Film: gas station v3 (owner: cars through posts, blank black price board, 'cram into one tiny shop' needs people rushing, road glitch at start). Root causes + fixes: (1) road vanished under the grass near the camera = one 7 km slab triangle lost depth precision on SwiftShader → slabs/ground split into ≤20/40 m cells (frame-to-frame flicker check of the opening: road clean); (2) wagon drove through billboard post (bb1 on its exit path) → billboard moved; store-lot rows, stripes and 2 lamp posts ran into the car wash → trimmed; right-of-way fence at z=10 crossed the site → opened ±170 m; (3) model price sign showed a sliver of its texture → own price pylon (GAS / REGULAR 2.79 / PREMIUM 3.29 / DIESEL 3.49); (4) shop: 11 shoppers rush the door + line out of it + 4 inside, camera faces the door; shop scale reset per frame (a later shrink stuck on stills); (5) callouts fade when their anchor leaves the frame (kit hd.js; leader lines to off-screen points); (6) camera skimmed the canopy roof → extra key outside the edge. New: GitHub Actions film render (.github/workflows/render-film.yml, 20 runners) — first run failed (vo/lines.json gitignored), fixed. Tested: stills of every fixed beat, full render, contact sheet, artifact republished. Open: confirm the GitHub render run end-to-end.
- 2026-12-13 · Interchange film (media/interchange-film, not posted). Owner: driver hands glitch / arms wrong, ramps wavy, graphics not real enough. Root causes: driver.js passed a world POINT as the IK pole (kit twoBone takes a DIRECTION) → elbow plane followed the car's world position; per-frame finger re-solve; raw path curvature as steer. Fixed: car-frame pole dir, seat +6 cm (elbow 121°→101°, measured), grip solved once and carried by the wheel, steer = atan(2.8·κ)·15 averaged over the road ahead, head/lean/breath. Ramps: roads.js prof() = straight grades + parabolic vertical curves (was smoothstep per knot), flyovers 320 m approaches, max grade 8.9 %. Hero cabin hollowed (traffic body was solid across the cabin), detailed wheel (grained leather, airbag dome, spokes, buttons), dash grain, vents, stitch. Tested: stills + hand clearance sweep (0.5 mm, no penetration). Open: full re-render + owner review.
- 2026-12-13 · Film: biggest gas station v2 (owner: road glitches, poor quality, bus comparison invisible, dust car flat, wheels not turning, need US flag, hot sunny Texas look, more far detail; later: no glow at all; thumbnails must ask the whole film's question). Root causes + fixes: (1) road flicker = depth precision (near 0.05) → cam.near 0.4 + ground polygonOffset; (2) bus lost in frame → baked world geometry, placed on the surface beside the tank with dimension bars; (3) wheels never rotated → parts.js wheelify() splits wheel triangles into pivots, spin(car, distance) on every moving car; (4) flag → US flag drawn in code next to Texas flag; (5) look → clear-sky 4K HDRI sky, sky reflections on all materials, horizon heat shimmer, detail.js (5k+ instanced shrubs/grass/boulders, power lines, fences, pumpjacks, mesas); (6) glow → bloom off, dust plume removed, canopy emissive down; dust shown by callouts instead; (7) thumbnails remade as question hooks (100 miles/one pump?, why is Texas building this?, how does 1 pump become 120?). Tested: stills of each fixed beat, full 3377-frame render, 1-per-6 s contact sheet, artifact republished (preview 31 MB + 3 thumbnail downloads). Open: none.
- 2026-12-13 · Film: biggest gas station (`media/gas-film`, owner's new reference video; FILM_PROMPT followed). Own script (0 % 5-gram overlap), house voice WER 0 (2 lines flagged only for spelling/digit normalisation), 35 fps, no URL end card (NOENDCARD added to kit hd.js), brand in-scene 4× (2 billboards, T-shirt, EV decal), CC BY credits in README/POSTING/final scene. Defects found + fixed in stills: (1) split cars 11 m long (approx Box3 + quantized positions + ground disc) → precise Box3, floatGeo, cylinder skip; (2) instanced fleets/pumps culled (InstancedMesh bounding sphere computed once) → frustumCulled=false; (3) camera dipped under ground between far keys (Catmull overshoot) → monotone Fritsch–Carlson Hermite; (4) callouts placed with last frame's camera → camera set before overlays; (5) school bus 5× too big (PCA on quantized coords) → box-based orientation; (6) man floating over the cut-away trench → moved outside the section. Hand QC: no hand contact in this film (nozzle never held), sweep n/a. Delivered: artifact https://claude.ai/artifact/K6GZLu9yhnYTajjkpr7U5J (preview 30.7 MB, download), repo MP4 42 MB. Open: none.
- 2026-12-12 · Film rights audit (owner: "copyright free, qualified views on all social media"). Defect: the state-car model's own textures carried the Presidential seal (rear door emblem) and the Presidential flag (fender) and the Cadillac crest (grille, boot, wheel hubs, steering wheel) → visible in the hook/twin/beast/front shots; the seal may not be used in advertising (18 U.S.C. 713). Root cause: model textures were not inspected at import. Fix: `world.js finish()` hides every `Logo_*`/`logo_part_*` mesh and the coloured hub/steering crest parts (rig copies keep `visible`), paints `emblem` with body paint and maps `national_flags` to `models/beast/flags_us.png` (US flag on both fenders); end card now carries the CC BY credits; `media/beast-film/POSTING.md` has the description text and platform notes; playbook got a RIGHTS section (inspect every model's textures). Tested: preview stills (flag = US, door plain, credit line legible), full re-render, ffprobe, artifact page republished. Open risk: platform rules change (TikTok rewards need a personal account and non-ad framing).
- 2026-12-12 · Film: The President's car v2 (`media/beast-film/v2`, owner: v1 low-poly rejected, "use real, close to hyper-realistic 3D models", zip kit → `media/kit-hd`). Real licensed models (Sketchfab CC BY: state car, sedan, A320, truck chassis; Rocketbox MIT people + mocap; Poly Haven CC0 street HDRI + asphalt), credits in `media/beast-film/README.md`. Defects found + fixed: (1) per-frame reset zeroed the model's base yaw → body turned 90° away from its doors/wheels (looked like open doors, brown paint) → reset restores the stored yaw; (2) `H.project` used last frame's camera → callouts/HUD misplaced on stills → `cam.updateMatrixWorld()` in project (kit-hd/hd.js); (3) HUD blocks not absolutely positioned in some loads → inline `position:absolute` in hudEl; (4) seated man poked through the roof → pelvis pinned to the seat point; (5) shared materials got the section shader twice (GLSL redefinition) → once-only flag. Owner asks this session: sedan orange, driver seated. Tests: stills of every beat (contact sheets), full render, ffprobe, 1-fps sheet, Whisper on the final mix. Open risk: the photo street ground smears far from the origin (twin chase kept within ±14 m).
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
- **NEXT FILM (owner 2026-12-13): "How a 4-way stop grows into a 5-level interchange" — plan in `media/interchange-film/PLAN.md`. Start it right after the mouse film (branch `claude/vigilant-franklin-aubsyh`) is delivered. Follow `media/FILM_PROMPT.md` first.**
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

- 2026-12-14 · Defect: in a workspace (Work look) the room's green "closes in" pill sat under the ALL/MINE scope tabs (top centre overlap). Root cause: workspaces now have an end time, so the Classic `.space-clock` rendered in Work look too, duplicating the Work bar's "Closes in" clock. Fix: `html[data-ui="work"] .space-clock { display:none }` (globals.css). Tested: local dev + Playwright workspace, top bar clean, clock still in Work bar.
