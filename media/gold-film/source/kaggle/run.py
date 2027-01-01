# Kaggle kernel (2x T4): renders parts of the gold film. push.py fills JOB. Nothing secret in here: the repo is public.
import subprocess,os,json,time,threading,glob
JOB=json.loads("""@JOB@""")
S="/tmp/repo/media/gold-film/source"; W="/kaggle/working"; t0=time.time()
def sh(c,**k): print("$",c[:160],flush=True); r=subprocess.run(c,shell=True,capture_output=True,text=True,**k); print((r.stdout+r.stderr)[-1500:],flush=True); return r.returncode
sh("nvidia-smi -L; nproc; free -g | head -2")
sh("apt-get update -q >/dev/null 2>&1; apt-get install -y -q ffmpeg libxrender1 libxxf86vm1 libxfixes3 libxi6 libxkbcommon0 libsm6 libgl1 libegl1 >/dev/null 2>&1; pip -q install uv; uv venv -q --python 3.13 /tmp/v && uv pip install -q --python /tmp/v/bin/python bpy==5.3.1 pillow numpy scipy")
assert sh(f"git clone -q --filter=blob:none --no-checkout --depth 1 -b claude/festive-keller-rln4jk https://github.com/Mohit-rajput-mr/Transfer-instant-cloud-share /tmp/repo && cd /tmp/repo && git sparse-checkout set media/gold-film && git checkout -q && git log --oneline -1")==0
assert sh("/tmp/v/bin/python fetch_assets.py",cwd=S)==0
print("ready",round(time.time()-t0),"s",flush=True); Q=list(JOB["parts"]); L=threading.Lock()
def worker(g):
    env=dict(os.environ,CUDA_VISIBLE_DEVICES=str(g),FILM_GPU=JOB.get("gpu","OPTIX"),FILM_FPS="30")
    while True:
        with L:
            if not Q or time.time()-t0>JOB.get("limit",39000): return
            p=Q.pop(0)
        t=time.time()
        if JOB["mode"]=="still": cmd=f"/tmp/v/bin/python gold.py still {p} 1 {JOB['spp']} k{g}"
        else: a,b=p; cmd=f"/tmp/v/bin/python gold.py frames {a} {b} 1 {JOB['spp']}"
        r=subprocess.run(cmd,shell=True,cwd=S,env=env,capture_output=True,text=True); o=r.stdout+r.stderr; print("PART",p,"card",g,round(time.time()-t),"s\n"+"\n".join(l for l in o.splitlines() if l.startswith(("GPU","STILL","BUILD")) or "Error" in l)[-1800:],flush=True)
        if r.returncode: print(o[-2500:],flush=True)
        if JOB["mode"]=="still": sh(f"cp build/k{g}/*.png {W}/",cwd=S)
        else:
            n=f"{a:05d}"; sh(f"ffmpeg -v error -y -framerate 30 -start_number {a} -i build/frames/%05d.png -frames:v {b-a} -c:v libx264 -preset medium -crf 11 -pix_fmt yuv420p -x264-params keyint=30 {W}/seg-{n}.mp4; cd build/frames && tar czf {W}/seg-{n}.tgz "+" ".join(f"{f:05d}.json" for f in range(a,b))+" && rm -f "+" ".join(f"{f:05d}.png" for f in range(a,b)),cwd=S)
T=[threading.Thread(target=worker,args=(g,)) for g in range(JOB.get("cards",2))]; [t.start() for t in T]; [t.join() for t in T]; print("DONE",round(time.time()-t0),"s, left",Q,flush=True)
