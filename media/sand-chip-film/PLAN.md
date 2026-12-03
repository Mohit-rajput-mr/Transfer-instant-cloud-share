# Plan — "How does sand think?" enhanced (30 fps, portrait, no humans: every talking-head shot becomes 3D)
Same lines, same order (script.json). Fact fix: "100 billion on your nail" → "about twenty billion fit on a chip the size of
your fingernail" (A17 Pro: 19 bn transistors on 103.8 mm² ≈ a fingernail). Timing facts checked: 3 GHz → 1 tick = 1 s;
DRAM ~120 ns = 360 ticks = 6 min; NVMe ~100 µs = 300 000 ticks ≈ 3.5 days; L1 ~4 ticks = 4 s.

| line | reference | ours (better) |
|---|---|---|
| a1 grain | grain on orange dune | macro: translucent frosted quartz grain (iron-stained, chipped) on a real sand bed of thousands of grains, sunset dunes, DOF, wind drifting grains |
| a2 melt | glowing pool | quartz crucible in graphite susceptor, grains drop in and melt; molten Si with convection cells, heat shimmer, glow |
| a3 crystal | rod lifted from melt | Czochralski puller: seed dips, neck, shoulder, mirror ingot grows while rotating, bright meniscus ring, growth ridges |
| a4 slice | wedge | multi-wire saw: ~60 wires cut the ingot, slurry spray, wafers fall forward like cards, polished mirror wafer |
| a5 light | wafer under machine | EUV scanner: step-and-repeat exposure flashes, rainbow die grid appears field by field |
| a6 think | chip on PCB | die singulated, packaged, placed on a phone board; first signal pulses through |
| b1 blink | talking head | 3D phone (generic) playing a frame of this film; x-ray into the SoC; counter of calculations racing |
| b2–b5 zoom | die shot zooms | one continuous zoom: die → CPU core → standard-cell rows → copper interconnect stack → FinFET (scale bars) |
| c1–c2 transistor | stylised switch | real FinFET (fins, wrap-around gate, epi source/drain, contacts) then the switch symbol it acts as; chip on a fingertip-size 1 cm square next to a coin; counter 20,000,000,000 |
| c3–c6 on/off | switch rows, 1/0 | gate voltage → electrons flow through the fin (glow) = 1; off = 0; a sea of switches flipping into binary |
| d1–d5 gates | switches + light | series switches with current particles (AND), parallel (OR), inverter (NOT); symbols drawn in light; truth tables |
| e1–e4 adder/ALU | gates into adder | 4-bit adder: 0101 + 0011 ripple carry glow → 1000 = 8; then ×, ÷; gates swarm into an ALU block |
| f1–f4 memory | NOT loop, library | inverter loop catches a pulse that keeps circling; billions of cells → a library/city with addressed rows (fly-through) |
| g1–g3 program | text to binary | instructions typed, turn into 0/1, flow into memory rows |
| h1–h3 control | tower with clock | control unit with clock; fetch/decode/execute/write-back light path over the chip floorplan; 3,000,000,000 / s |
| i1–i6 slow time | clocks | clock HUD 1 tick = 1 s; memory request travels a long road (6 min), storage across a far landscape (days); cache next door (seconds) |
| j1–j2 computer | phone, block diagram | camera module (input), screen (output), block diagram Input/Control/ALU/Memory/Output assembles over a phone; then a supercomputer hall |
| k1–k3 face/voice | person on call | switches flipping form a glowing dot-matrix face and a voice waveform on a phone screen across a globe (no real human) |
| k4 sand | glowing grain | back to the grain on the dune at sunset, it glows from inside with a tiny circuit; end card |
