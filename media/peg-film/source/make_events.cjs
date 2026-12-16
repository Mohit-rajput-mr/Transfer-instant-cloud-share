// node make_events.cjs OUT.json — every peg hit and every landing, from the same precomputed model the picture draws
const fs=require("fs");
import(__dirname+"/sim.js").then(({build})=>{ const B=build();
 const ev=[...B.hits.map(h=>({k:"hit",t:+h.t.toFixed(5),row:h.k,j:h.j,x:+h.x.toFixed(1)})), ...B.lands.map(l=>({k:"land",t:+l.t.toFixed(5),bin:l.bin,slot:l.slot,x:+l.x.toFixed(1)}))].sort((a,b)=>a.t-b.t);
 fs.writeFileSync(process.argv[2], JSON.stringify({end:B.END, rows:B.p.ROWS, ev})); console.log("end",B.END.toFixed(3),"hits",B.hits.length,"lands",B.lands.length); });
