// node make_events.cjs OUT.json — every domino hit, from the same precomputed model the picture draws. The wave is synchronous,
// so the hits come in groups: one time, one generation, how many dominoes (all the lines of that generation together)
const fs=require("fs");
import(__dirname+"/sim.js").then(({build})=>{ const B=build();
 fs.writeFileSync(process.argv[2], JSON.stringify({end:B.END, gens:B.p.GENS, genT:B.genT, groups:B.groups.map(g=>({t:+g.t.toFixed(5),gen:g.gen,n:g.n,leaf:g.leaf}))}));
 console.log("end",B.END.toFixed(3),"groups",B.groups.length,"dominoes",B.dom.length); });
