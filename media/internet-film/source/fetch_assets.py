# Downloads the CC0 Poly Haven assets and the MIT Rocketbox people this film uses into assets/ (not committed; the render
# workflow runs this too).
import glob, json, os, shutil, subprocess, sys, urllib.request
_o = urllib.request.build_opener(); _o.addheaders = [("User-Agent", "film-asset-fetch/1.0")]; urllib.request.install_opener(_o)
TEX = ["asphalt_02", "red_brick_03", "laminate_floor_02", "plastered_wall_04", "concrete_wall_008", "rusty_metal_02", "metal_plate_02", "concrete_floor_worn_001"]
HDRI = ["shanghai_bund", "photo_studio_01"]
os.makedirs("assets", exist_ok=True)
def get(url, path):
    if os.path.exists(path): return
    os.makedirs(os.path.dirname(path), exist_ok=True)
    urllib.request.urlretrieve(url, path); print("got", path)
def files(a): return json.load(urllib.request.urlopen(f"https://api.polyhaven.com/files/{a}"))
for a in TEX:
    f = files(a)
    for m, key in (("Diffuse", "diff"), ("nor_gl", "nor"), ("Rough", "rough"), ("Displacement", "disp")):
        if m in f and "2k" in f[m]: get(f[m]["2k"]["jpg"]["url"], f"assets/tex/{a}/{key}.jpg")
for a in HDRI: get(files(a)["hdri"]["2k"]["exr"]["url"], f"assets/hdri/{a}.exr")

# Natural Earth land outlines (public domain) for the globe
get("https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_land.geojson", "assets/geo/land.geojson")
# Microsoft Rocketbox (MIT): a man in a T-shirt (holds the phone at the window) + clips
RB = {"man": "Adults/Male_Adult_05"}
ANIM = ["m_walk_neutral_01", "m_idle_breathe_01"]
if any(not os.path.exists(f"assets/rb/{k}/{os.path.basename(p)}.fbx") for k, p in RB.items()) or any(not os.path.exists(f"assets/anim/{a}.max.fbx") for a in ANIM):
    from PIL import Image
    tmp = "/tmp/rbx_net"; shutil.rmtree(tmp, ignore_errors=True)
    run = lambda *c: subprocess.run(c, cwd=tmp if os.path.isdir(tmp) else None, check=True)
    run("git", "clone", "-q", "--depth", "1", "--filter=blob:none", "--no-checkout", "https://github.com/microsoft/Microsoft-Rocketbox.git", tmp)
    run("git", "sparse-checkout", "set", "--no-cone", *[f"Assets/Avatars/{p}/**" for p in RB.values()], *[f"Assets/Animations/**/{a}.max.fbx" for a in ANIM])
    run("git", "checkout", "-q")
    for k, p in RB.items():
        src, d, n = f"{tmp}/Assets/Avatars/{p}", f"assets/rb/{k}", os.path.basename(p); os.makedirs(d, exist_ok=True)
        shutil.copy(f"{src}/Export/{n}.fbx", d)
        for f in glob.glob(f"{src}/Textures/*.tga"):
            Image.open(f).convert("RGB").save(f"{d}/{os.path.basename(f)[:-4]}.jpg", quality=92)
    os.makedirs("assets/anim", exist_ok=True)
    for a in ANIM:
        hit = glob.glob(f"{tmp}/Assets/Animations/**/{a}.max.fbx", recursive=True)
        if not hit: sys.exit(f"missing anim {a}")
        shutil.copy(hit[0], "assets/anim/")
    shutil.rmtree(tmp, ignore_errors=True); print("rocketbox ready")
