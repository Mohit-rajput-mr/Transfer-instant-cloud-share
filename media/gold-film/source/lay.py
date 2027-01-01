# when each line is spoken; line n2 ("Every ring. Every coin. Every bar.") is cut in three so each picture gets its moment
import json,os,re,soundfile as sf,numpy as np
S=json.load(open('script.json')); G=dict(n1=.75,n2a=.35,n2b=1.0,n2c=.95,n3=1.0,n4=2.0,n5=1.25,n6=.65,n7=1.45,n8=1.45,n9=1.7,n10=.7,n11=1.1,n12=1.,n13=1.,e1=.75,e2=.7,n14=.6,n15=1.,n16=1.05,n17=1.05,n18=1.05,n19=1.05,n20=1.05,n21=1.15,n22=1.35,n23=.9,n24=.5); t=0; R=[]
def show(text,w):       # script words on the spoken clock: matching words are anchors, number words in between share the gap
    import difflib
    X=text.split(); w=[[a.strip(),b,c] for a,b,c in w]; n=lambda q:re.sub(r'[^a-z0-9]','',q.lower()); m=[None]*len(X)
    for i,j,k in difflib.SequenceMatcher(None,[n(x) for x in X],[n(q[0]) for q in w],False).get_matching_blocks():
        for d in range(k): m[i+d]=(w[j+d][1],w[j+d][2])
    i=0
    while i<len(X):
        if m[i]: i+=1; continue
        j=i
        while j<len(X) and not m[j]: j+=1
        t0=m[i-1][1] if i else w[0][1]; t1=m[j][0] if j<len(X) else w[-1][2]; L_=sum(len(x)+1 for x in X[i:j]); c=0
        for k in range(i,j): q=len(X[k])+1; m[k]=(t0+(t1-t0)*c/L_,t0+(t1-t0)*(c+q-.6)/L_); c+=q
        i=j
    return [[x,float(p),float(q)] for x,(p,q) in zip(X,m)]
U=[]
for l in S:
    k=l['key']; p=f'vo/{k}.wav'; ok=os.path.exists(p); w=json.load(open(f'vo/{k}.json')) if ok else [[x,i*.35,i*.35+.3] for i,x in enumerate(l['text'].split())]; d=sf.info(p).duration if ok else len(w)*.36
    if not ok: print('MISSING',k)
    s=show(l['text'],w)
    if k=='n2':
        y,sr=sf.read(p); e=np.array([np.abs(y[i:i+240]).mean() for i in range(0,len(y)-240,240)]); cut=[0]
        for a,b in ((s[1][2],s[2][1]),(s[3][2],s[4][1])): i0,i1=int((a-.12)*sr/240),int((b+.14)*sr/240); cut.append((i0+int(np.argmin(np.convolve(e[i0:i1],np.ones(5),'same'))))*240/sr)
        cut.append(len(y)/sr)
        for j,c in enumerate('abc'):
            a,b=cut[j],cut[j+1]; z=y[int(a*sr):int(b*sr)]; nz=np.where(np.abs(z)>.012)[0]; i0=max(0,nz[0]-600); i1=min(len(z),nz[-1]+1800); z=z[i0:i1]; z[-1200:]*=np.linspace(1,0,1200); sf.write(f'vo/n2{c}.wav',z,sr); a+=i0/sr; U.append((f'n2{c}',' '.join(q[0] for q in s[2*j:2*j+2]),len(z)/sr,[[q[0],max(0,q[1]-a),q[2]-a] for q in s[2*j:2*j+2]]))
    else: U.append((k,l['text'],d,s))
GOLD_AT=107.30999999999999; AT=dict(n22=lambda s:GOLD_AT-next(q[1] for q in s if q[0]=='gold'),n23=lambda s:110.07)      # new words on finished pictures: 'gold' is said when the camera reaches the gold
for k,x,d,s in U: t=AT[k](s) if k in AT else t+G[k]; R.append(dict(key=k,text=x,at=round(t,2),dur=round(d,3),show=s)); t+=d
json.dump(dict(lines=R,duration=round(t+1.9,2)),open('vo/lines.json','w'),indent=0); print([(r['key'],r['at'],r['dur']) for r in R],round(t+1.9,2))
