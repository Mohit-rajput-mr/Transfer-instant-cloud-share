// node make_events.cjs OUT.json — run the film's sim in Node (bit-identical to the browser) and write every sound event:
// to the crack, then on through the finale (the marbles slumping into the space the gear left)
const fs=require("fs"); const DIR=__dirname, FINALE=6.4;
// the same crack lines as film.js (same hash, same order of draws): when each one starts to run across the gear
const hsh=(n)=>{let a=(n*2654435761)>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};};
import(DIR+"/sim.js").then(({createSim})=>{ const S=createSim();
 while(S.crack<0 && S.t<120) S.stepOnce(); const crack=S.crack, nAtCrack=S.n; S.advance(crack+FINALE);
 const CR=hsh(4242); for(let j=0;j<7;j++) CR(); const lines=[]; for(let j=0;j<7;j++){ for(let m=0;m<=8;m++) CR(); const delay=CR(); CR(); CR();
   lines.push(+(crack-2.6+2.6*(0.35+0.8*delay)).toFixed(4)); }
 const ev=S.ev.map(e=>{const o={k:e.k,t:+e.t.toFixed(5)}; for(const q of ["x","y","c","r","v","z","n","d"]) if(e[q]!==undefined) o[q]=typeof e[q]==="number"?+e[q].toFixed(3):e[q]; return o;});
 fs.writeFileSync(process.argv[2], JSON.stringify({crack, n:nAtCrack, crushed:S.crushed, lines, ev}));
 const k={}; for(const e of ev) k[e.k]=(k[e.k]||0)+1; console.log("crack",crack.toFixed(3),"marbles",nAtCrack,"crushed",S.crushed,"lines",lines.join(","),JSON.stringify(k));
});
