// node make_events.cjs OUT.json — every split (a ball bouncing off the ring), the crack and the landings, from the same
// deterministic sim the picture draws (sim.js), run to the end of the film
const fs = require("fs");
import(__dirname + "/sim.js").then(({ createSim }) => { const S = createSim(); while (S.crack < 0 && S.t < 120) S.stepOnce();
  const crack = S.crack, end = crack + 6.2; S.advance(end);
  const ev = S.ev.filter((e) => e.k !== "start").map((e) => { const o = { k: e.k, t: +e.t.toFixed(5) }; for (const f of ["n", "d", "g"]) if (e[f] !== undefined) o[f] = e[f];
    if (e.x !== undefined) o.x = +e.x.toFixed(1); if (e.nx !== undefined) { o.nx = +e.nx.toFixed(4); o.ny = +e.ny.toFixed(4); } if (e.v !== undefined) o.v = Math.round(e.v); return o; });
  fs.writeFileSync(process.argv[2], JSON.stringify({ crack, end, n: S.n, ev }));
  console.log("crack", crack.toFixed(3), "splits", ev.filter((e) => e.k === "split").length, "lands", ev.filter((e) => e.k === "land").length); });
