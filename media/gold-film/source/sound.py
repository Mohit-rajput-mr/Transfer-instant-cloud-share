# score.wav: everything synthesised, timed from the same clock as the picture (vo/lines.json + times.json)
import json,math,numpy as np,soundfile as sf
from scipy.signal import butter,sosfilt,resample_poly
SR=48000; J=json.load(open('vo/lines.json')); K=json.load(open('times.json')); DU=J['duration']; N=int(SR*DU); T=np.arange(N)/SR; TAU=2*np.pi; R=np.random.default_rng(4); C=K['cuts']; L={l['key']:l for l in J['lines']}
bp=lambda x,a,b:sosfilt(butter(2,[a,b],'band',fs=SR,output='sos'),x); lp=lambda x,a:sosfilt(butter(2,a,'low',fs=SR,output='sos'),x); hz=lambda m:440*2**((m-69)/12)
mus=np.zeros((2,N)); fx=np.zeros((2,N)); tt_=lambda d:np.arange(int(d*SR))/SR; W=np.concatenate([R.standard_normal(N),R.standard_normal(SR*4)])
def put(b,s,t,g=1.,pan=0.):
    i=int(t*SR)
    if i<0 or i>=N: return
    s=s[:N-i]; b[0,i:i+len(s)]+=s*g*math.sqrt((1-pan)/2)*1.414; b[1,i:i+len(s)]+=s*g*math.sqrt((1+pan)/2)*1.414
def bell(f,d,dec): t=tt_(d); return (np.sin(TAU*f*t)+.4*np.sin(TAU*2.01*f*t)*np.exp(-t*3)+.15*np.sin(TAU*3.02*f*t)*np.exp(-t*7))*np.exp(-t*dec)*np.minimum(1,t/.004)
def clink(f,d=.35,dec=14):      # a small piece of gold: inharmonic, short
    t=tt_(d); return sum(a*np.sin(TAU*f*r*t+r)*np.exp(-t*dec*q) for r,a,q in ((1,1,1),(2.76,.6,1.5),(5.4,.35,2.4),(8.9,.2,3.6)))*np.minimum(1,t/.0008)
CL=[clink(f) for f in R.uniform(2300,5200,24)]; RG=[clink(f,.7,7) for f in R.uniform(3000,6400,12)]; BR=[clink(f,.5,11)*.8+np.sin(TAU*f*.25*tt_(.5))*np.exp(-tt_(.5)*26) for f in R.uniform(700,1300,12)]
def many(A,t0,t1,n,g,shape=1.):
    for _ in range(n): put(fx,A[R.integers(len(A))],t0+(t1-t0)*R.random()**shape,g*R.uniform(.25,1),R.uniform(-.8,.8))
def pad(ms,a,b,g,cut,fi=.6,fo=.8):
    n=int((b-a)*SR); t=np.arange(n)/SR; x=np.zeros((2,n)); i=int(a*SR); e=np.minimum(1,t/fi)*np.minimum(1,(b-a-t)/fo); n2=min(n,N-i)
    for m in ms:
        for k,d in enumerate((-.06,.05)): f=hz(m+d); x[k]+=sum(np.sin(TAU*f*h*t+h*m)/h for h in range(1,7))
    for k in (0,1): mus[k,i:i+n2]+=(lp(x[k],cut)*e*g/len(ms))[:n2]
def whoosh(t,d,g,a=300,b=5000,peak=.5,pan=(0,0)):      # t = the loudest moment
    n=int(d*SR); u=np.arange(n)/n; e=np.where(u<peak,(u/peak)**2.2,((1-u)/(1-peak))**2); i=int((t-d*peak)*SR)
    if i<0: e=e[-i:]; n=len(e); i=0
    x=bp(W[i:i+n],a,b)*e*g; p=np.linspace(*pan,n); n=min(n,N-i); fx[0,i:i+n]+=(x*np.sqrt((1-p)/2)*1.4)[:n]; fx[1,i:i+n]+=(x*np.sqrt((1+p)/2)*1.4)[:n]
def boom(t,g,f=38,dec=2.4): q=tt_(1.9); put(fx,np.sin(TAU*np.cumsum(f+110*np.exp(-q*16))/SR)*np.exp(-q*dec),t,.62*g); put(fx,lp(R.standard_normal(len(q)),2200)*np.exp(-q*6),t,.24*g)
def pop(t,f=900,g=.12): q=tt_(.14); put(fx,np.sin(TAU*(f*q+f*2*q*q))*np.exp(-q*30),t,g)
def ding(t,g=.12,ms=(76,83,88)): [put(fx,bell(hz(m),1.8,2.6),t+i*.05,g,(-.3,.3,0)[i%3]) for i,m in enumerate(ms)]
H2,H3,G1,P1,G2,P2,G3,R1=C[1:9]; no=K['no']
# 1 gold takes off: wonder that grows, then the melting
pad([45,52,57,61],0,G1+.2,.20,700,.8,.4); pad([45,52,57,61,64],G1,P1+.2,.25,1500,.2,.4); pad([43,50,55,59,62],P1,K['build'][1]+.2,.24,1200,.2,.4); pad([41,48,53,57,60],K['build'][1],G2+.1,.27,1700,.2,.3)
for i,a in enumerate(np.arange(.3,G2-.3,.268)):       # a running figure, brighter with every scene
    m=[69,73,76,81,76,73][i%6]-(0 if a<P1 else 2 if a<K['build'][1] else 4); put(mus,bell(hz(m),.6,7),a,.045*(1+.5*(a>H2)+.5*(a>G1)),.5*(-1)**i)
for i,a in enumerate(np.arange(H2,G2-.3,.536)): q=tt_(.3); put(mus,np.sin(TAU*np.cumsum(48+90*np.exp(-q*40))/SR)*np.exp(-q*11),a,.20+.10*(a>G1))
many(RG,.9,3.,16,.05); many(RG,2.0,H2,80,.045); [whoosh(a,.8,.16,600,7000,.5,(R.uniform(-.8,.8),0)) for a in np.arange(2.4,H2,.42)]
many(CL,H2+.05,H3,190,.05); whoosh(H2,.7,.25); whoosh(H3,.7,.28); many(BR,H3+.05,G1,90,.085); [whoosh(a,.55,.2,200,3000,.5,(R.uniform(-.8,.8),R.uniform(-.8,.8))) for a in np.arange(H3+.3,G1,.25)]
whoosh(G1,1.2,.35,200,4000); many(RG,G1,P1,120,.022); x=bp(W[:N],2500,9000)*np.clip((T-G1)*1.2,0,1)*np.clip((P1+.1-T)*6,0,1); fx+=x*.035
whoosh(P1,.9,.3); many(CL,P1,K['build'][0]+.9,200,.06); many(BR,P1,K['build'][0]+.9,60,.05)
b0,b1=K['build']; [put(fx,lp(R.standard_normal(int(.22*SR)),900)*np.exp(-tt_(.22)*22),b0+(b1-b0)*k/46,.16,R.uniform(-.7,.7)) for k in range(46)]; many(BR,b0,b1,150,.06); [boom(b0+(b1-b0)*(k+1)/12,.28,55,9) for k in range(12)]
m0,m1=K['melt']; e=np.clip((T-m0)/.5,0,1)*np.clip((m1+.3-T)/.9,0,1); fx+=lp(W[:N],260)*e*.55*(1+.35*np.sin(TAU*7*T)); fx+=bp(W[:N],3000,9000)*e*.05*(R.random(N)>.5); whoosh(m0+.2,1.1,.4,150,2500); ding(m1,.07)
# 2 the wrong guesses: playful tip-toe, each cube lands heavier; then everything stops
pad([38,45,50,53],G2,no-.02,.17,600,.3,.03); 
for i,a in enumerate(np.arange(G2+.2,no-.25,.30)): put(mus,bell(hz([50,57,62,65,63,62,57,53][i%8]),.32,13),a,.16,.35*(-1)**i)
whoosh(G2,.9,.28); boom(K['g1']+.25,.6,50,4); q=tt_(1.6); put(fx,np.sin(TAU*np.cumsum(60+55*(q/1.6)**2)/SR)*np.minimum(1,q/.3)*np.clip((1.6-q)*8,0,1),K['g2'],.22); boom(K['g2']+1.45,1.1,34,1.8)
q=tt_(.55); [put(fx,np.tanh(3*np.sin(TAU*f*q))*np.clip((.5-q)*20,0,1)*np.minimum(1,q/.01),no+.01,.075) for f in (104,110.5,156)]; put(fx,lp(R.standard_normal(int(.3*SR)),3000)*np.exp(-tt_(.3)*16),no,.35)
whoosh(no+1.05,.7,.3,500,7000,.35); d=P2+1.35-(no+1.3); q=tt_(d); put(fx,bp(W[:len(q)],250,3500)*(q/d)**2.2,no+1.3,.55); put(fx,np.sin(TAU*np.cumsum(900*np.exp(-q/d*2.4))/SR)*(q/d)*.5,no+1.3,.10)      # the fall from space
# 3 the real size
r=P2+1.35; boom(r,1.15); pad([45,52,57,61,64,69],r-.02,K['weigh']+.2,.27,1500,.03,.6); [put(mus,bell(hz(m),3.,1.2),r+i*.07,.09,(-1)**i*.4) for i,m in enumerate([69,73,76,81,85])]
pad([42,49,54,57,61],K['weigh'],G3+.2,.25,1500,.3,.4)
for i,a in enumerate(np.arange(r+1.6,G3-.2,.402)): put(mus,bell(hz([57,61,64,69,64,61][i%6]+(-3 if a>K['weigh'] else 0)),.7,6),a,.06,.4*(-1)**i)
for a,d in ((K['weigh'],1.5),(K['worth'],2.2)):
    for u in np.arange(0,d,.045): q=tt_(.02); put(fx,np.sin(TAU*2400*q)*np.exp(-q*260),a+u,.035*(1-.5*u/d))
ding(K['worth']+2.15,.10,(81,85,88,93)); many(CL,K['worth']+1.9,K['worth']+2.9,26,.05)
# 4 the map
pad([38,45,50,54,57],G3,K['sa'],.23,1100,.3,.3); pad([34,41,46,50,53],K['sa'],R1+.2,.27,1300,.1,.5); whoosh(G3,1.,.3)
for i,a in enumerate(np.arange(G3+.2,R1-.2,.469)): q=tt_(.3); put(mus,np.sin(TAU*np.cumsum(46+90*np.exp(-q*40))/SR)*np.exp(-q*11),a,.24); put(mus,bell(hz([62,66,69,74][i%4]-(4 if a>K['sa'] else 0)),.5,8),a+.234,.05,.5*(-1)**i)
for c,n in zip(K['col'],(38,31,28)): [put(fx,BR[j%12],c+1.15*(1-(1-j/n)**(1/3)),.085*(1+.4*j/n),.2) for j in range(n)]; whoosh(c-.25,.8,.2)
whoosh(K['sa'],1.1,.35); boom(K['third']+.15,.95); many(BR,K['third'],K['third']+.7,40,.07)
# 5a the Earth opens
c=K['cut']; M0=C[9]; pad([33,40,45,52],R1,c+.7,.24,700,.1,.3); pad([45,52,57,61,64,69],c+.7,M0+.1,.28,1500,.3,.3); d=.75; q=tt_(d); put(fx,bp(W[:len(q)],2500,9000)*np.minimum(1,q/.05)*(1-q/d)**.6,c,.30); ding(c+.05,.07,(88,93,100)); boom(c+.8,1.0); q=tt_(1.9); put(fx,lp(W[:len(q)],240)*np.sin(np.pi*q/1.9),c+.7,1.1); put(fx,bp(W[:len(q)],500,1800)*np.sin(np.pi*q/1.9)**2*(R.random(len(q))>.93),c+.7,.9)      # crack and deep rumble
many(BR,c+1.,c+2.6,90,.06); many(CL,c+1.1,M0,150,.05); ding(K['land'],.08,(81,85,88)); whoosh(M0,.8,.3,300,5000); ding(M0+.45,.09,(76,81,85,88))
for i,a in enumerate(np.arange(c+1.3,M0-.2,.268)): put(mus,bell(hz([69,73,76,81,85,81,76,73][i%8]),.6,6),a,.05,.5*(-1)**i)
# 5 the gold indicators: a low pulse that climbs one step with every question; each place has its own sound
M1,K1,S1,Q1,V1,D1,T1,D2,R2=C[9:18]
w=np.clip((T-V1)*5,0,1)*np.clip((D1-T)*6,0,1)+np.clip((T-R2)*2.5,0,1); sw=1+.25*np.sin(TAU*.31*T)+.18*np.sin(TAU*.83*T+1)
for k,s in ((0,0),(1,9000)): z=np.roll(W[:N],s); fx[k]+=(bp(z,350,1500)*.10+bp(z,1800,6000)*.032)*w*sw
for _ in range(int(7*DU)):
    a=R.uniform(M1,DU-.3)
    if not (V1<a<D1 or a>R2): continue
    f=R.uniform(420,1500); q=tt_(.07); put(fx,np.sin(TAU*(f*q+f*4*q*q))*np.exp(-q*55)*np.minimum(1,q/.004),a,.035*R.uniform(.3,1),R.uniform(-.8,.8))
wi=(np.clip((T-M1)*1.5,0,1)*np.clip((K1-T)*5,0,1))*(1+.5*np.sin(TAU*.23*T)); [fx[k].__iadd__(bp(np.roll(W[:N],k*7000),200,900)*.10*wi) for k in (0,1)]      # mountain wind
pad([38,45,50,57],M1,K['sg'][0]+.1,.21,800,.5,.4)
for i,(x,y) in enumerate(zip([M1+0]+[K1,S1,Q1,V1,D1,T1],[K1,S1,Q1,V1,D1,T1,D2])):
    if i: pad([m+i for m in (38,45,50,53)],x,y+.1,.20,800+130*i,.08,.15)
for i,a in enumerate(np.arange(M1+.4,R2-.1,.5)): q=tt_(.25); g=.6 if a<K['sg'][0] else 1; put(mus,np.sin(TAU*np.cumsum(44+40*np.exp(-q*30))/SR)*np.exp(-q*14),a,.34*g); put(mus,bell(hz([74,77,81,80][i%4]+min(6,sum(a>z for z in K['sg'])-1)),.5,8),a+.25,.04*g,.5*(-1)**i)
[pop(K['ind']+.15+i*.07,640+70*i,.10) for i in range(7)]; ding(K['ind'],.09)
for i,z in enumerate(K['sg']): ding(z,.085,(76+i,83+i)); 
for c in (K1,S1,Q1,V1,D1,T1): whoosh(c,.55,.24,300,5000,.5,(-.4,.4))
[put(fx,lp(R.standard_normal(int(.10*SR)),3500)*np.exp(-tt_(.10)*40),S1+.15+.22*i,.14,-.5+.33*i) for i in range(4)]      # soil
many(CL,Q1+.1,Q1+.9,9,.045); d=T1-D1-.3; q=tt_(d); put(fx,lp(W[:len(q)],420)*np.minimum(1,q/.4)*np.clip((d-q)*6,0,1),D1+.35,.40)
many(CL,T1+.6,T1+1.5,14,.05); d=K['feet']-D2-.3; q=tt_(d); put(fx,bp(W[:len(q)],200,2600)*(q/d)**2,D2+.3,.35); pad([45,52,57,61,64],D2,R2+.1,.26,1300,.3,.2); boom(K['feet']+.1,.95); many(BR,K['feet']+.1,K['feet']+.9,40,.07); many(CL,K['feet']+.1,K['feet']+1.,50,.05)
# 6 follow
boom(R2+.05,.7); pad([45,52,57,61,64],R2,K['subs'],.25,1500,.05,.3); pad([38,50,57,62,66,69],K['subs']-.1,DU,.27,1900,.2,1.)
for i,a in enumerate(np.arange(R2+.1,DU-.6,.268)): put(mus,bell(hz([69,73,76,81,85,81,76,73][i%8]+(5 if a>K['subs'] else 0)-(0)),.6,6),a,.055,.5*(-1)**i)
ding(K['full'],.08); ding(K['link'],.08,(78,85,90)); ding(K['subs'],.12,(81,86,90,93)); 
# narrator, close and clear; everything else gives way
vo=np.zeros(N)
for l in J['lines']:
    y,sr=sf.read(f"vo/{l['key']}.wav"); y=resample_poly(y,SR,sr); i=int(l['at']*SR); y=y[:N-i]; vo[i:i+len(y)]+=y/np.sqrt((y[np.abs(y)>.02]**2).mean())*.15
env=np.convolve(np.abs(vo)>.01,np.ones(4800)/4800,'same'); env=np.convolve(env,np.ones(7200)/7200,'same'); duck=1-.60*np.clip(env*2.5,0,1)
mix=(mus*.85+fx*.9)*duck+vo*1.5; mix*=np.clip((DU-T)/.9,0,1); mix=np.tanh(mix*1.05)*.93; print('peak',round(abs(mix).max(),3)); [print(n,round(float(mix[:,int(a*SR):int(b*SR)].std()),3),round(float((mus+fx)[:,int(a*SR):int(b*SR)].std()),3)) for n,a,b in (('home',0,H2),('chest',H2,H3),('vault',H3,G1),('flow',G1,P1),('melt',P1,G2),('guess',G2,no),('fall',no,P2),('real',P2,G3),('map',G3,R1),('core',R1,C[9]),('signs',C[9],R2),('end',R2,DU))]
sf.write('score.wav',mix.T,SR,subtype='PCM_16')
