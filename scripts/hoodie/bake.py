# Step 1 of 2 (then pack.py): in.glb = https://sketchfab.com/3d-models/this-is-a-low-poly-hoodie-ffd9ca805e624730aae1fcae790f9769
# (deymar, CC BY 4.0). Turns the arms at shoulder and elbow until they hang straight down; writes baked.npz.
import struct,json,numpy as np,sys
b=open('in.glb','rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); bn=b[28+n:]
def acc(i):
  a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; t={5126:'<f4',5125:'<u4',5123:'<u2'}[a['componentType']]; c={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]
  o=v.get('byteOffset',0)+a.get('byteOffset',0); st=v.get('byteStride') or np.dtype(t).itemsize*c
  return np.stack([np.frombuffer(bn,t,c,o+st*k) for k in range(a['count'])]).astype(float if t=='<f4' else int)
pr=j['meshes'][0]['primitives'][0]; P=acc(pr['attributes']['POSITION']);N=acc(pr['attributes']['NORMAL']);UV=acc(pr['attributes']['TEXCOORD_0']);I=acc(pr['indices']).reshape(-1,3)
# weld by position for connectivity (UV seams split vertices)
_,w=np.unique(np.round(P,3),axis=0,return_inverse=True); w=w.ravel(); nw=w.max()+1
ss=lambda x,a,c:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(c-a),0,1))
out=P.copy(); on=N.copy()
def rot(ax,a):
  c,s=np.cos(a),np.sin(a); x,y,z=ax; return np.array([[c+x*x*(1-c),x*y*(1-c)-z*s,x*z*(1-c)+y*s],[y*x*(1-c)+z*s,c+y*y*(1-c),y*z*(1-c)-x*s],[z*x*(1-c)-y*s,z*y*(1-c)+x*s,c+z*z*(1-c)]])
def between(a,b):
  a=a/np.linalg.norm(a);b=b/np.linalg.norm(b);k=np.cross(a,b);s=np.linalg.norm(k);return rot(k/s,np.arctan2(s,a@b))
for sd in (1,-1):
  X=P*[sd,1,1]
  x,y,z=X.T
  arm=(x>17+np.clip(138-y,0,99)*.42)
  # centre line of the sleeve, from slices across it
  d=np.array([.62,-.78,0]); t=X@d; 
  S=None
  def cen(lo,hi):
    m=arm&(t>lo)&(t<hi); q=X[m]; return (q.min(0)+q.max(0))/2
  tm=t[arm].max(); W=cen(tm-6,tm+1)
  if sd==1:
    for k in np.arange(tm-60,tm,6): print(round(k-tm),cen(k,k+6).round(1))
  Sh=np.array([19.,151,-1.5]); El=cen(tm-31,tm-25)
  if sd==1: print('S',Sh,'E',El.round(1),'W',W.round(1))
  R1=between(El-Sh,np.array([.10,-1,.02])); R2=between(W-El,np.array([.0,-1,.10]))
  u=(El-Sh)/np.linalg.norm(El-Sh); s1=(X-Sh)@u
  # arm weight: 0 in the body, 1 down the sleeve, spread over the shoulder; the body side below the armpit stays put
  side=ss(x-(17+np.clip(140-y,0,99)*.42),-3,3)
  w1=ss(s1,-7,9)*np.where(y<150,side*ss(150-y,0,8)+(1-ss(150-y,0,8)),1)*ss(x,11,20)
  f=(W-El)/np.linalg.norm(W-El); bis=(u+f);bis/=np.linalg.norm(bis)
  w2=ss((X-El)@bis,-6,6)*(w1>.5)
  # smooth weights over the surface so nothing tears
  E=np.concatenate([I[:,[0,1]],I[:,[1,2]],I[:,[2,0]]]);E=w[np.concatenate([E,E[:,::-1]])]
  deg=np.bincount(E[:,0],minlength=nw)
  def smooth(v,it):
    g=np.zeros(nw);g[w]=v
    for _ in range(it): g=.4*g+.6*np.bincount(E[:,0],g[E[:,1]],minlength=nw)/np.maximum(deg,1)
    return g[w]
  w1=smooth(w1,10);w2=smooth(w2,5)
  A=Sh+(X-Sh)@R1.T; El2=Sh+R1@(El-Sh); B=El2+(X-El)@R2.T
  Y=X*(1-w1)[:,None]+(A*(1-w2)[:,None]+B*w2[:,None])*w1[:,None]
  M=N*[sd,1,1]; Yn=M*(1-w1)[:,None]+((M@R1.T)*(1-w2)[:,None]+(M@R2.T)*w2[:,None])*w1[:,None]
  pick=x>0
  out[pick]=(Y*[sd,1,1])[pick]; on[pick]=(Yn*[sd,1,1])[pick]
on/=np.linalg.norm(on,axis=1,keepdims=True)
np.savez('baked.npz',P=out,N=on,UV=UV,I=I)
# a glb copy for viewing
bn2=bytearray(bn)
for k,arr in(('POSITION',out),('NORMAL',on)):
  a=j['accessors'][pr['attributes'][k]];v=j['bufferViews'][a['bufferView']];o=v.get('byteOffset',0)+a.get('byteOffset',0);st=v.get('byteStride') or 12
  for q,r in enumerate(arr.astype('<f4')): bn2[o+st*q:o+st*q+12]=r.tobytes()
open('out.glb','wb').write(b[:28+n]+bytes(bn2))
e0=np.linalg.norm(P[I[:,0]]-P[I[:,1]],axis=1);e1=np.linalg.norm(out[I[:,0]]-out[I[:,1]],axis=1);r=e1/np.maximum(e0,1e-6);print('stretch',np.percentile(r,[0,1,50,99,100]).round(2),'size',out.min(0).round(1),out.max(0).round(1))
