# keep the finished route, fit the camera's turn to it: a smooth path that sees the light as much as possible
from earth import *
import json
from view import K,_a,_o
t0,t1,dt=15.,TE,.5; ts=np.arange(t0,t1+.01,dt); LO=np.arange(-180,720,9.); LA=NP([0,14,28,40.])
V=np.stack([[ll(a,o) for o in LO] for a in LA]).reshape(-1,3); la=np.repeat(LA,len(LO)); lo=np.tile(LO,len(LA)); C=[]
for t in ts:
    s=np.stack([head(u) for u in np.arange(t-dt/2,min(t+dt/2,TE-.001),.02)]); d=s@V.T; C.append((d<.24).mean(0)*1.+.12*(1-d.mean(0)))
DL=np.abs(lo[:,None]-lo[None]); DA=np.abs(la[:,None]-la[None]); MV=np.where(DL>24,9e9,(DL/24)**2*.10+(DA/20)**2*.06); back=(lo[None]<lo[:,None]-1)*.05; MV=MV+back   # MV[a,b]: from a to b
i0=((la-float(_a(t0)))**2+(lo-float(_o(t0)))**2).argmin(); J_=np.full(len(lo),9e9); J_[i0]=0; B=[]
for c in C: q=J_[:,None]+MV; b=q.argmin(0); J_=q.min(0)+c; B.append(b)
i=J_.argmin(); P_=[]
for b in B[::-1]: P_.append(i); i=b[i]
P_=P_[::-1]; from scipy.ndimage import gaussian_filter1d as gf
a=gf(la[P_].astype(float),1.0,mode='nearest'); o=gf(lo[P_].astype(float),1.0,mode='nearest'); K2=[k for k in K if k[0]<14]+[(float(t),float(x),float(y)) for t,x,y in zip(ts,a,o)]
v=max(8,min(30,(o[-1]-o[-3]))); K2.append((36.2,float(a[-1]),float(o[-1]+v*.9))); json.dump(K2,open('view.json','w')); print([round(x) for x in o],round(float(J_.min()),2))
