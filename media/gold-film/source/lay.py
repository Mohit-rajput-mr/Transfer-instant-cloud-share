import json,os,soundfile as sf
S=json.load(open('script.json')); G=dict(g1=.35,g2=.45,g3=.95,g4=2.1,g5=.75,g6=.95,g7=.95,g8=.5,g9=.6,g10=1.3,g11=.5); t=0; R=[]
for l in S:
    k=l['key']; p=f'vo/{k}.wav'; ok=os.path.exists(p); d=sf.info(p).duration if ok else len(l['text'])/15.5; w=json.load(open(f'vo/{k}.json')) if ok else [[x,i*.35,i*.35+.3] for i,x in enumerate(l['text'].split())]
    X=l['text'].split(); w=[[a.strip(),b,c] for a,b,c in w]; w2=[]
    for q in w:      # Whisper splits 6 ,000 and one -third
        if w2 and q[0][:1] in ',-': w2[-1]=[w2[-1][0]+q[0],w2[-1][1],q[2]]
        else: w2.append(q)
    w=w2; cs=[0]; [cs.append(cs[-1]+len(a[0])+1) for a in w]; cx=[0]; [cx.append(cx[-1]+len(a)+1) for a in X]; f=cs[-1]/cx[-1]
    import numpy as np
    tm=lambda c:float(np.interp(c*f,[z for q in range(len(w)) for z in (cs[q],cs[q+1]-1)],[z for q in w for z in (q[1],q[2])])); show=[[a,w[i][1],w[i][2]] for i,a in enumerate(X)] if len(w)==len(X) else [[a,tm(cx[i]),tm(cx[i+1]-1)] for i,a in enumerate(X)]; print(k,len(w)==len(X))
    t+=G[k]; R.append(dict(show=show,key=k,text=l['text'],at=round(t,2),dur=round(d,3),words=w)); t+=d
json.dump(dict(lines=R,duration=round(t+1.7,2)),open('vo/lines.json','w'),indent=0); print([(r['key'],r['at'],r['dur']) for r in R],round(t+1.7,2))
