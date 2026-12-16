// node make_events.cjs OUT.json — the film's sim in Node (bit-identical to the browser): every bounce and the fit
const fs=require("fs");
import(__dirname+"/sim.js").then(({createSim})=>{ const S=createSim(); while(S.fit<0&&S.t<200) S.stepOnce();
 const ev=S.ev.map(e=>{const o={k:e.k,t:+e.t.toFixed(5)}; for(const q of ["x","y","r","v","n"]) if(e[q]!==undefined) o[q]=+e[q].toFixed(3); return o;});
 fs.writeFileSync(process.argv[2], JSON.stringify({fit:S.fit, n:S.n, R:S.p.R, r0:S.p.r0, ev})); console.log("fit",S.fit.toFixed(3),"bounces",S.n); });
