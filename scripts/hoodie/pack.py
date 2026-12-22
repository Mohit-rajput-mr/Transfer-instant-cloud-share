# hoodie.bin: u32 vertices, u32 indices | i16 pos*4 | i8 normal*4 | u16 uv*2 | u16 index
import numpy as np,struct
d=np.load('baked.npz');P,N,UV,I=d['P'],d['N'],d['UV'],d['I']
c=np.array([0,155,0]);q=(P-c)/80; assert abs(q).max()<=1 and UV.min()>=0 and UV.max()<=1,(abs(q).max(),UV.min(),UV.max())
z=lambda a:np.concatenate([a,np.zeros((len(a),1))],1)
b=struct.pack('<II',len(P),I.size)+np.round(z(q)*32767).astype('<i2').tobytes()+np.round(z(N)*127).astype('i1').tobytes()+np.round(UV*65535).astype('<u2').tobytes()+I.astype('<u2').tobytes()
open('hoodie.bin','wb').write(b);print(len(b))
