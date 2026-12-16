// node make_events.cjs OUT.json — run the film's sim in Node (bit-identical to the browser) and write every sound event
const fs=require("fs"); const path=require("path"); const DIR=__dirname;
import(DIR+"/sim.js").then(({createSim})=>{ const TH=JSON.parse(fs.readFileSync(DIR+"/thresholds.json")).TH; const S=createSim({TH});
 while(S.lock<0 && S.t<120) S.stepOnce(); const lock=S.lock; S.advance(lock+1.0);
 const ev=S.ev.map(e=>{const o={k:e.k,t:+e.t.toFixed(5)}; for(const q of ["x","y","c","r","v","z","n"]) if(e[q]!==undefined) o[q]=typeof e[q]==="number"?+e[q].toFixed(3):e[q]; return o;});
 fs.writeFileSync(process.argv[2], JSON.stringify({lock, final:S.crushed, ev}));
 const k={}; for(const e of ev) k[e.k]=(k[e.k]||0)+1; console.log("lock",lock.toFixed(3),"crushed",S.crushed,JSON.stringify(k));
});
