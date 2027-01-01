import zipfile,io,re,json,unicodedata,sys,math
def n(s): return re.sub(r'[^a-z0-9]','',unicodedata.normalize('NFKD',s).encode('ascii','ignore').decode().lower())
G={}
for l in io.TextIOWrapper(zipfile.ZipFile('data/cities500.zip').open('cities500.txt'),encoding='utf8'):
    f=l.split('\t'); p=int(f[14] or 0); r=(p,float(f[4]),float(f[5]),f[10],f[1])
    for k in {n(f[1]),n(f[2])}: G.setdefault((k,f[8],0),[]).append(r)
    for k in {n(x) for x in f[3].split(',') if x}: G.setdefault((k,f[8],1),[]).append(r)
# hand-set points: places that are not towns, or whose name is shared
M=dict(l.rsplit('=',1) for l in open('hand.txt').read().strip().split('\n')) if len(sys.argv)<2 else {}
out={};miss=[]
t=open('cables.txt').read()
for nm,cc in dict.fromkeys(re.findall(r"(?:[>|;]\s*)([^>|;\n]*?)\.([A-Z]{2})(?=\s*[>;\n]|\s*$)",t)):
    nm=nm.strip(); key=nm
    if nm in M: la,lo=map(float,M[nm].split(',')); out[key]=(la,lo,cc); continue
    c=G.get((n(nm),cc,0)) or G.get((n(nm),cc,1))
    if not c: miss.append(nm+'.'+cc); continue
    b=max(c); out[key]=(b[1],b[2],cc)
json.dump(out,open('gaz.json','w')); print(len(out),'found; missing',len(miss)); print('; '.join(miss))
names=set(x.strip() for l in t.split('\n') if '|' in l and l[0]!='#' for x in re.split(r'[>;]',re.sub(r'\.[A-Z]{2}(?=\s*[>;]|\s*$)','',l.split('|')[1]))); print('undefined',[x for x in names if x and x not in out and x not in [m[:-3] for m in miss]])
