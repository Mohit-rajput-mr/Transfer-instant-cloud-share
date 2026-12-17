// node make_events.cjs MODE OUT.json — every split (a ball hit by the bar / bell), the overflow, the spills and the landings,
// from the same deterministic sim the picture draws (sim.js), run to the end of the film (v3, film.js: crack + 7 s)
const fs = require("fs");
import(__dirname + "/sim.js").then(({ createSim }) => { const mode = process.argv[2]; const S = createSim({ MODE: mode }); while (S.stop < 0 && S.t < 150) S.stepOnce();
  const stop = S.stop, crack = S.crack, end = Math.ceil((crack + 7) * 10) / 10; S.advance(end);
  const ev = S.ev.filter((e) => e.k !== "start").map((e) => { const o = { k: e.k, t: +e.t.toFixed(5) }; for (const f of ["n", "d", "g", "clap"]) if (e[f] !== undefined) o[f] = e[f];
    if (e.x !== undefined) o.x = +e.x.toFixed(1); if (e.y !== undefined) o.y = +e.y.toFixed(1); if (e.nx !== undefined) { o.nx = +e.nx.toFixed(4); o.ny = +e.ny.toFixed(4); } if (e.v !== undefined) o.v = Math.round(e.v); return o; });
  const over = (S.ev.find((e) => e.k === "over") || { t: -1 }).t;
  fs.writeFileSync(process.argv[3], JSON.stringify({ mode, over, stop, crack, end, n: S.n, ev }));
  console.log(mode, "over", over.toFixed(2), "stop", stop.toFixed(2), "crack", crack.toFixed(2), "end", end, "n", S.n, "splits", ev.filter((e) => e.k === "split").length, "spills", ev.filter((e) => e.k === "spill").length, "lands", ev.filter((e) => e.k === "land").length); });
