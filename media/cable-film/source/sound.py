# score.wav: everything synthesised, timed from the same clock as the picture. water → rush → racing pulse → the last cable.
import json,wave,math,numpy as np,soundfile as sf
from scipy.signal import butter,sosfilt,resample_poly
from ramp import *
SR=48000; J=json.load(open('lines.json')); DU=J['duration']; N=int(SR*DU); T=np.arange(N)/SR; TAU=2*np.pi; rng=np.random.default_rng(3); K=json.load(open('tour.json'))
bp=lambda x,a,b:sosfilt(butter(2,[a,b],'band',fs=SR,output='sos'),x); lp=lambda x,a:sosfilt(butter(2,a,'low',fs=SR,output='sos'),x); hz=lambda m:440*2**((m-69)/12)
mus=np.zeros((2,N)); fx=np.zeros((2,N)); G0=13.4      # G0: nobody speaks any more, the race takes over
def put(b,s,t,g=1.,pan=0.):
    i=int(t*SR)
    if i<0 or i>=N: return
    s=s[:N-i]; b[0,i:i+len(s)]+=s*g*math.sqrt((1-pan)/2)*1.414; b[1,i:i+len(s)]+=s*g*math.sqrt((1+pan)/2)*1.414
def bell(f,d,dec): t=np.arange(int(d*SR))/SR; return (np.sin(TAU*f*t)+.4*np.sin(TAU*2.01*f*t)*np.exp(-t*3)+.15*np.sin(TAU*3.02*f*t)*np.exp(-t*7))*np.exp(-t*dec)*np.minimum(1,t/.004)
def pad(ms,a,b,g,cut,fi=.6,fo=.8):
    n=int((b-a)*SR); t=np.arange(n)/SR; x=np.zeros((2,n))
    for m in ms:
        for k,d in enumerate((-.06,.05)): f=hz(m+d); x[k]+=sum(np.sin(TAU*f*h*t+h*m)/h for h in range(1,7))
    e=np.minimum(1,t/fi)*np.minimum(1,(b-a-t)/fo); i=int(a*SR); n2=min(n,N-i)
    for k in (0,1): mus[k,i:i+n2]+=(lp(x[k],cut)*e*g/len(ms))[:n2]
def saw(f,n,cut): t=np.arange(n)/SR; return lp(2*((f*t)%1)-1+2*((f*1.007*t)%1)-1,cut)
pad([38,45,50],0,G0+.1,.28,380,1.2,.1); pad([57,62,65],6.2,G0+.1,.15,900,3,.1)
for i in range(40):
    a=6.3+(G0-6.3)*(1-math.exp(-i*.07)); 
    if a<G0-.3: put(mus,bell(hz([62,65,69,72][i%4]),.5,9),a,.05,.5*(-1)**i)
CH=[[38,57,62,65],[34,58,62,65],[41,57,60,65],[36,55,60,64]]; B=(TE-G0)/round((TE-G0)*152/60)
nb=round((TE-G0)/B)
for k in range(nb):
    a=G0+k*B; c=CH[(k//8)%4]; pr=k/nb; e=.72+.42*pr; brk=k>=nb-4
    if k%8==0: pad(c[1:],a,min(TE,a+8*B)+.05,.13,800+2200*pr,.1,.15)
    if not brk: tt=np.arange(int(.30*SR))/SR; put(mus,np.tanh(1.6*np.sin(TAU*np.cumsum(46+150*np.exp(-tt*42))/SR))*np.exp(-tt*11),a,.42*e)
    for j in range(4):
        q=a+j*B/4; n=int(.10*SR); nt=np.arange(n)/SR; m=c[0]+(0,12,0,7,0,12,10,12)[(k%2)*4+j]
        if j or brk: put(mus,saw(hz(m),n,500+2800*pr+500*math.sin(k*.4))*np.exp(-nt*22),q,.15*e,.15*(-1)**j)
        put(mus,saw(hz(c[1+(k*3+j)%3]+24),int(.05*SR),6500)*np.exp(-np.arange(int(.05*SR))/SR*60),q,.045*e,.7*math.sin(k*1.3+j*2))
        if k>7: h=bp(rng.standard_normal(int(.03*SR)),8000,15000)*np.exp(-np.arange(int(.03*SR))/SR*130); put(mus,h,q,(.17 if j==2 else .07)*e,.25*(-1)**j)
    if k%2 and k>15: h=bp(rng.standard_normal(int(.16*SR)),1100,6500)*np.exp(-np.arange(int(.16*SR))/SR*30); put(mus,h,a,.17*e)
pad([38,45,50,57,62,66],TE,DU,.27,1500,.02,1.6)
for i,m in enumerate([62,66,69,74,78,81]): put(mus,bell(hz(m),3.,1.3),TE+i*.09,.10,(-1)**i*.4)
# under water: low rumble, soft movement, bubbles; then the surface breaks
x=rng.standard_normal(N); w=np.clip((6.5-T)/.35,0,1); fx+=lp(x,240)*w*(.5+.12*np.sin(TAU*.3*T)); fx+=bp(x,300,900)*w*.05*(1+np.sin(TAU*.21*T))
for i in range(46):
    a=rng.uniform(.1,5.9); f=rng.uniform(380,1100); n=int(.06*SR); tt=np.arange(n)/SR; put(fx,np.sin(TAU*(f*tt+f*5*tt*tt))*np.exp(-tt*60)*np.minimum(1,tt/.004),a,.05*rng.uniform(.4,1),rng.uniform(-.8,.8))
n=int(1.3*SR); tt=np.arange(n)/SR; put(fx,bp(rng.standard_normal(n),500,6000)*np.minimum(1,tt/.25)*np.exp(-np.maximum(0,tt-.25)*4.),6.2,.34)
sea=bp(rng.standard_normal(N),350,2600)*np.clip((T-6.4)/.4,0,1)*np.clip((9.5-T)/2,0,1); fx+=sea*.07*(1+.5*np.sin(TAU*.5*T))
# the light itself: a hum that climbs with its speed, then air
lo,hi=math.log(.045),math.log(V); u=np.interp(T,np.linspace(0,T2,600),[(math.log(speed(x))-lo)/(hi-lo) for x in np.linspace(0,T2,600)]); f=62*2**(u*4.4); ph=TAU*np.cumsum(f)/SR; g=np.minimum(1,T/.3)*(.35+.65*u)*np.clip((TE-T)*20,0,1); fx+=(np.sin(ph)+.5*np.sin(2.005*ph)+.25*np.sin(3.01*ph))*g*np.where(T<G0,.032,.016)
fx+=bp(x,500,3800)*np.clip((T-G0)*2,0,1)*np.clip((TE-T)*8,0,1)*(.02+.035*u**4)
n=int(.34*SR); tt=np.arange(n)/SR; put(fx,bell(880,.9,5)+.5*bell(1320,.9,6),1.75,.07)      # the light shows in the glass
for a,g_ in ((T2,1.),(TE,1.2)): tt=np.arange(int(1.6*SR))/SR; put(fx,np.sin(TAU*np.cumsum(38+110*np.exp(-tt*16))/SR)*np.exp(-tt*2.6),a,.60*g_); put(fx,lp(rng.standard_normal(len(tt)),2600)*np.exp(-tt*5),a,.28*g_)
VO=[(l['at']-.1,l['at']+l['dur']+.1) for l in J['lines']]; talk=lambda q:any(a<q<b for a,b in VO)
def bullet(a,g,way):    # a shot flying past: crack, doppler whistle and air from one ear to the other
    d=.62; n=int(d*SR); tt=np.arange(n)/SR; u=tt-.24; f=1500-1050*np.tanh(u*9); w=np.exp(-(u*9)**2*np.where(u<0,1.6,.45)); x=(np.sin(TAU*np.cumsum(f)/SR)*.22+bp(rng.standard_normal(n),700,7500)*.9)*w; p=np.clip(np.tanh(u*7)*way,-1,1)*.95; i=int((a-.24)*SR)
    if i<0 or i+n>N: return
    fx[0,i:i+n]+=x*g*np.sqrt((1-p)/2)*1.4; fx[1,i:i+n]+=x*g*np.sqrt((1+p)/2)*1.4; m=int(.05*SR); put(fx,bp(rng.standard_normal(m),1500,12000)*np.exp(-np.arange(m)/SR*140),a-.02,g*.9,0)
def typing(a,n,g):
    for i in range(n):
        q=a+i*.028+rng.uniform(0,.012); m=int(.02*SR); tt=np.arange(m)/SR; put(fx,bp(rng.standard_normal(m),1800,9000)*np.exp(-tt*300)+.35*np.sin(TAU*rng.uniform(900,1900)*tt)*np.exp(-tt*200),q,g*rng.uniform(.6,1),rng.uniform(-.7,.7))
# one blip when a cable is done; a long ocean crossing is a shot past the ear
last=lb=-9; i=0
for a,b in zip(K['N'],K['N'][1:]+[[K['total']]]):
    if a[4]: continue
    q=film(b[0]*1000); long=b[0]-a[0]>2500
    if q>G0 and q-lb>.045: n=int(.016*SR); tt=np.arange(n)/SR; put(fx,np.sign(np.sin(TAU*rng.choice([2200,2800,3500,4400,5600,7000])*tt))*np.exp(-tt*260),q,.030,rng.uniform(-.8,.8)); lb=q
    if (long or q<16) and q>8 and q-last>.45 and q<TE-.3: bullet(q,.42*(.6 if talk(q) else 1),(-1)**i); last=q; i+=1; m=74+[0,3,5,7,10,12,15][i%7]; n=int(.22*SR); put(fx,saw(hz(m),n,5200)*np.exp(-np.arange(n)/SR*16),q,.06 if q>G0 else .0,(-1)**i*.4)
for a in (3.55,5.1): bullet(a,.25,1)
for a in np.arange(G0+1,TE-1.5,2.6): typing(a,14,.09)
for e,d,g_ in ((T2,1.1,.45),(TE,.9,.5),(G0,.8,.3)): n=int(d*SR); tt=np.arange(n)/SR; put(fx,bp(rng.standard_normal(n),900,9000)*(tt/d)**3,e-d,g_)
# narrator, close and clear; music gives way to the voice
vo=np.zeros(N)
for l in J['lines']:
    y,sr=sf.read(f"vo/{l['key']}.wav"); y=resample_poly(y,SR,sr); i=int(l['at']*SR); y=y[:N-i]; vo[i:i+len(y)]+=y/np.sqrt((y[np.abs(y)>.02]**2).mean())*.15
env=np.convolve(np.abs(vo)>.01,np.ones(4800)/4800,'same'); env=np.convolve(env,np.ones(7200)/7200,'same'); duck=1-.62*np.clip(env*2.5,0,1); lift=1+.55*np.clip((T-G0+.4)/.5,0,1)*np.clip((TE+.4-T)/.4,0,1)
mix=(mus*.72+fx*.8)*duck*lift+vo*1.5; mix*=np.clip((DU-T)/1.1,0,1); mix=np.tanh(mix*1.05)*.93; print('peak',abs(mix).max(),'rms talk',mix[:,int(1*SR):int(5*SR)].std(),'race',mix[:,int(20*SR):int(30*SR)].std())
sf.write('score.wav',mix.T,SR,subtype='PCM_16')
