# Quake vs bullet train — plan

## What the reference does well (we must match)
- 60 fps, constant motion, a cut every 1.5–4 s; never a still frame.
- HUD: "SINCE THE QUAKE T+ x.x s" counter top-left the whole film; live km/h + mph speed counter from 41 s.
- Word-by-word kinetic captions (current word boxed in yellow).
- One home colour code: quake = red rings, rail line = yellow, P-wave thin red line, S-wave thick red block.
- Recurring anchor: the coffee cup on the tray table (10 s, 16 s, 48 s).

## Where it is weak (we beat it)
- Low-detail 3D: box terrain, flat fields, toy viaducts, blocky rock "bricks", mannequin glove hand, plain room.
- Train is a soft generic E5 shape; no interior, no passengers, no bogie detail beyond basic cylinders.
- Facts slightly loose (320 km/h in 2011 — Tōhoku ran ≤300 then; cutting power is the system, not a "strange" switch).
- Ends on a static map + subscribe overlay.

## Beat map (reference time → what it shows → OUR better version)
| # | ref s | Reference | Ours |
|---|---|---|---|
| 1 | 0–1.5 | Night Japan map, glow at sea, red rings | Real-DEM Tōhoku relief globe, dusk light, sea-floor rupture flash, rings + city lights |
| 2 | 1.5–6.5 | Green E5 on viaduct over paddies, T+0.0 appears | Licensed E5 model, real catenary/masts, flooded paddy reflections, heat shimmer, 60 fps chase |
| 3 | 6.5–9.5 | Low nose shot, "320 km/h" | Nose-level tracking shot, rain-streaked windshield glint, our speed tag |
| 4 | 10–11.5 | Coffee cup on tray, window blur | Real seat row, passengers, cup with liquid sim (flat surface = no shaking yet) |
| 5 | 11.5–13 | Cutaway sea, "100 km" line | Ocean cross-section with true depth (Japan Trench), distance gauge |
| 6 | 13.5–15 | Plate cutaway, ocean plate dives, snap burst | Layered plate model with real subduction angle, locked zone glows, slip + uplift of sea floor |
| 7 | 15–21 | Map, pulse ring grows toward coast, yellow train dot | Same idea with two rings (P/S) drawn at true speed ratio, train dots on line |
| 8 | 21–27 | Rock block cutaway; fast thin wave 7 km/s, slow fat wave 4 km/s, house on coast | Rock slab with P = compression ripple, S = side-shear wobble (real wave physics), house + rail on top |
| 9 | 27–33.5 | Coast sensor hut; seismometer pendulum; screen waveform, P mark, 1 s, M 7.2 → 7.5 | Real seismometer vault, pendulum mass + spring, live trace drawn from a real-shaped P-wave, magnitude estimate |
| 10 | 34–36.5 | Gloved hand on a lever | No hand — the signal itself trips the breaker (automatic, matches the facts) |
| 11 | 37–40 | Substation insulators, disconnect switch swings open | Real substation (CAD-grade insulators, breaker arc, switch opening), lights die |
| 12 | 40.5–41.5 | Map: substations go dark along line | Dots along the line go dark one by one |
| 13 | 41.5–43 | Pantograph on roof, wire goes dead | Pantograph close-up, wire glow fades |
| 14 | 43–44.5 | Undervoltage relay coil drops | Relay coil + armature drop, brake valve vents (air puff) |
| 15 | 44.5–48 | Bogie, brake disc glows; map: every train brakes | Real bogie (axle box, disc, caliper), disc heats orange; map dots all turn red |
| 16 | 48–51.5 | Coffee leans forward T+17 | Liquid sim tilts in cup, passengers lean slightly |
| 17 | 52–53 | Map: red fault band, S-wave arrival T+38 | S-wave front sweeping over relief map |
| 18 | 53.5–58.5 | Ground turns red under viaduct, sparks under wheels, speed 258→223 | Viaduct shakes (real sway), dust off piers, wheel sparks, speed counter |
| 19 | 59–65 | Aerial, ground "waves", speed → 190 at T+60 | Aerial with real ground roll, catenary swinging, counter freezes at T+60 |
| 20 | 65–72 | Bogie: L-shaped guide hooks rail, sparks | Real bogie + derail scenario: wheel lifts, L-guide catches rail head, sparks, steers |
| 21 | 72–81 | Map 2011, 27 trains on Tōhoku line, "not one passenger hurt" | Same facts on relief map, train dots counted up, our ending line |

## Facts to check before script (sources in FLEET_SYNC)
- 2011 Tōhoku M9.0; early-warning (coastal seismometers) cut power ~9–12 s before main shaking; 27 trains on the line; no passenger hurt; one out-of-service/test train derailed at low speed near Sendai.
- L-shaped car guide added after the 2004 Chūetsu derailment (Toki 325 derailed at ~200 km/h, no injuries).
- P ≈ 6–7 km/s, S ≈ 3.5–4 km/s. Hayabusa E5: 300 km/h in 2011, 320 km/h since 2013.

## Our own script (draft, 0% copy target — run kit/script_copy_check.py)
1. Thirty bullet trains, full speed. Then the ground under Japan breaks.
2. This is the minute after.
3. You're in seat 7A at three hundred and twenty. Coffee on the tray, not a ripple.
4. Far out at sea, one plate slips under another, a hundred kilometres away.
5. Clock starts. On board — nothing at all.
6. Yet your train is already about to slow down. Before any shaking arrives.
7. A quake sends out two waves: a quick, gentle one first...
8. ...and a slow, heavy one behind it. That second one breaks things.
9. Fourteen seconds. The quick wave touches a sensor on the coast.
10. It only needs one second of that wiggle to guess how big this is.
11. And the alarm doesn't call anyone. It just pulls the plug.
12. Fifteen seconds. Every substation on the line goes dark.
13. No power is the brake signal. The train hits the emergency brakes on its own.
14. Every train in the zone does the same.
15. Seventeen seconds. Your coffee slides forward. That's your warning.
16. Thirty-eight seconds. The heavy wave hits the viaduct.
17. You've been braking for twenty-one seconds already...
18. ...and you're still near two hundred, on ground that's moving.
19. If a wheel jumps the rail, a steel hook under the train catches it and keeps you on line.
20. March 2011. Japan's biggest quake on record. Twenty-seven trains running on that line.
21. Not one passenger hurt. Orbi Transfer dot com. Now you know.

## Build
- 30 fps (owner 2026-12-08), 1080×1920, ~80 s, GitHub Actions render farm (30 shards).
- Models: licensed E5 Shinkansen (Sketchfab CC-BY / free, per MODEL_SOURCING_RULES — no token needed for downloadable CC models via direct links), bogie, substation; DEM terrain for Tōhoku.
- Voice: kit/vo.py; sound: rumble, rail hiss, breaker clunk, air brake, sparks; own music bed.
- Deliver on Orbi Films artifact page.
