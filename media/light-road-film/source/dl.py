# every US road (Census TIGER 2024): download each county zip, keep drivable roads, drop duplicate geometry, store compactly
import sys,os,io,zipfile,struct,hashlib,subprocess,numpy as np
from concurrent.futures import ProcessPoolExecutor
D=os.path.dirname(os.path.abspath(__file__))
KEEP={b'S1100':0,b'S1200':1,b'S1400':2,b'S1630':3,b'S1640':4,b'S1500':5,b'S1730':6,b'S1740':7,b'S1780':8}
def one(f):
    out=f'{D}/co/{f}.npz'
    if os.path.exists(out): return f,'skip'
    y=2025 if f=='48211' else 2024   # the 2024 file of Hemphill County, TX is missing on the server
    u=f'https://www2.census.gov/geo/tiger/TIGER{y}/ROADS/tl_{y}_{f}_roads.zip'
    for k in range(5):
        r=subprocess.run(['curl','-sS','-f','-m','180','--retry','2',u],capture_output=True)
        if r.returncode==0:
            try: z=zipfile.ZipFile(io.BytesIO(r.stdout)); break
            except Exception: pass
    else: return f,'FAIL '+r.stderr.decode()[:80]
    n=[x for x in z.namelist() if x.endswith('.shp')][0][:-4]; shp=z.read(n+'.shp'); dbf=z.read(n+'.dbf')
    nr,hl,rl=struct.unpack('<IHH',dbf[4:12]); p=32; off=1; fld={}
    while dbf[p]!=13:
        nm=dbf[p:p+11].split(b'\0')[0].decode(); fld[nm]=(off,dbf[p+16]); off+=dbf[p+16]; p+=32
    pos=100; pts=[]; lens=[]; cls=[]; names=[]; seen=set(); i=0; dup=0
    while pos<len(shp):
        cl=struct.unpack('>I',shp[pos+4:pos+8])[0]*2; c=pos+8; pos=c+cl
        rec=dbf[hl+i*rl:hl+(i+1)*rl]; i+=1
        a,l=fld['MTFCC']; k=rec[a:a+l].strip()
        if k not in KEEP or struct.unpack('<I',shp[c:c+4])[0]==0: continue
        a,l=fld['FULLNAME']; nm=rec[a:a+l].strip()
        npart,npt=struct.unpack('<II',shp[c+36:c+44]); parts=list(struct.unpack(f'<{npart}I',shp[c+44:c+44+4*npart]))+[npt]
        xy=np.frombuffer(shp,'<f8',npt*2,c+44+4*npart).reshape(-1,2); q=np.round(xy*1e6).astype(np.int32)
        for a,b in zip(parts,parts[1:]):
            s=q[a:b]
            if b-a<2: continue
            t=s if tuple(s[0])<=tuple(s[-1]) else s[::-1]; h=hashlib.md5(t.tobytes()).digest()
            if h in seen: dup+=1; continue
            seen.add(h); pts.append(s); lens.append(b-a); cls.append(KEEP[k]); names.append(nm if f in('06075','36061') else b'')
    np.savez(out+'.tmp.npz',p=np.concatenate(pts) if pts else np.zeros((0,2),np.int32),n=np.array(lens,np.int32),c=np.array(cls,np.uint8),nm=np.array(names,dtype='S60') if f in('06075','36061') else np.zeros(0,'S1')); os.rename(out+'.tmp.npz',out); return f,f'{len(lens)} dup {dup}'
if __name__=='__main__':
    F=[l.split('_')[2] for l in open(D+'/list.txt')]; F=sys.argv[1:] or F
    with ProcessPoolExecutor(8) as ex:
        for k,(f,m) in enumerate(ex.map(one,F)):
            if 'FAIL' in m or k%200==0: print(k,f,m,flush=True)
    print('DONE',len(os.listdir(D+'/co')),flush=True)
