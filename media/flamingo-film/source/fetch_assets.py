# Downloads what this film uses into assets/ (not committed; the render workflow runs this too):
# Objaverse models (CC BY 4.0, Hugging Face mirror), Poly Haven textures (CC0), and the Maps film's own assets (the city).
import json, os, subprocess, sys, urllib.request
_o = urllib.request.build_opener(); _o.addheaders = [("User-Agent", "film-asset-fetch/1.0")]; urllib.request.install_opener(_o)
HF = "https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/"
OBJ = {"tyres": "000-012/cca92aee71f34b52af361cc68e9418bb", "egg": "000-012/18371155b1074ecea96ead2d269aaae0", "shrimp": "000-140/7bf09478c7f94b419f1b90261c538e65", "chick": "000-071/8fffaef7902c4823834dd783a99c4316", "chiron": "000-136/c69ac6665dd84362b2a1b328d687d88d", "bowl": "000-010/72c6cb20c55d46d0af445b013921ce5b", "flamingo": "000-105/b363f8f4f7394ddb9d5b3a337f2f7fc7", "stork": "000-116/224ec84e92424611a1ba9178b663be0b", "tsar": "000-077/104ac336059c4042a5b125410c4e62f9"}
TEX = ["brown_mud_02", "brown_mud_rocks_01", "leafy_grass", "burned_ground_01", "laminate_floor_02"]
os.makedirs("assets", exist_ok=True)
def get(url, path):
    if os.path.exists(path) and os.path.getsize(path) > 1000: return
    os.makedirs(os.path.dirname(path), exist_ok=True); urllib.request.urlretrieve(url, path); print("got", path)
for k, p in OBJ.items(): get(HF + p + ".glb", f"assets/{k}.glb")
def files(a): return json.load(urllib.request.urlopen(f"https://api.polyhaven.com/files/{a}"))
for a in TEX:
    f = files(a)
    for m, key in (("Diffuse", "diff"), ("nor_gl", "nor"), ("Rough", "rough"), ("Displacement", "disp")):
        if m in f and "2k" in f[m]: get(f[m]["2k"]["jpg"]["url"], f"assets/tex/{a}/{key}.jpg")

# the backyard (reference look): palms, houses, picket fence, bucket, pith helmet (Objaverse CC BY), Poly Haven grass/shrubs + sunny sky (CC0)
OBJ2 = {"palm": "000-006/2b959f888db340259e0679839cd224e1", "datepalm": "000-151/11acf710e6c149daa8d6fb8cdc5d087f",
        "house": "000-139/b8375c5e5e6b40639fc06492fbd95fcb", "fence": "000-074/bd8afe2fa6c24d238a761bc4751ebb03",
        "bucket": "000-102/ca65bbda65534f3fb077951beee8ed3a", "helmet": "000-000/00fa05ae10834647a8bf00c5a5a899a1"}
for k, p in OBJ2.items(): get(HF + p + ".glb", f"assets/{k}.glb")
for a in ("grass_bermuda_01", "grass_medium_02", "shrub_01", "shrub_02", "flower_gazania"):
    g = files(a)["gltf"]["1k"]["gltf"]; get(g["url"], f"assets/ph/{a}/{a}.gltf")
    for rel, f in g.get("include", {}).items(): get(f["url"], f"assets/ph/{a}/{rel}")
get("https://dl.polyhaven.org/file/ph-assets/HDRIs/exr/2k/kloofendal_48d_partly_cloudy_puresky_2k.exr", "assets/hdri/sunny.exr")
for a in ("blue_floor_tiles_01", "square_tiled_wall", "white_sandstone_blocks_02", "painted_plaster_wall", "patio_tiles"):
    try:
        f = files(a)
        for m, key in (("Diffuse", "diff"), ("nor_gl", "nor"), ("Rough", "rough")):
            if m in f and "2k" in f[m]: get(f[m]["2k"]["jpg"]["url"], f"assets/tex/{a}/{key}.jpg")
    except Exception as e: print("skip", a, e)
MAPS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "maps-film", "source")
if not os.path.exists(os.path.join(MAPS, "assets", "hdri", "shanghai_bund.exr")):
    subprocess.run([sys.executable, "fetch_assets.py"], cwd=MAPS, check=True)
# the render farm ships only this film's assets/ to the render jobs: carry the Maps film's files along (a merge)
import shutil as _sh
for dp, dn, fn in os.walk(os.path.join(MAPS, "assets"), followlinks=True):
    rel = os.path.relpath(dp, os.path.join(MAPS, "assets"))
    for f in fn:
        dst = os.path.join("assets", rel, f)
        if not os.path.exists(dst): os.makedirs(os.path.dirname(dst), exist_ok=True); _sh.copy(os.path.join(dp, f), dst)

# Microsoft Rocketbox (MIT): the crowd in the park + their clips (run, look around)
import glob, shutil
RB = ["Adults/Male_Adult_01", "Adults/Male_Adult_03", "Adults/Male_Adult_08", "Adults/Male_Adult_12", "Adults/Female_Adult_02",
      "Adults/Female_Adult_04", "Adults/Female_Adult_09", "Professions/Business_Male_02", "Adults/Female_Adult_12", "Adults/Male_Adult_16"]
ANIM = ["m_run_fast_01", "m_run_fast_02", "f_run_fast_01", "f_run_extremefemale", "m_idle_look_around_01", "f_idle_look_around_01", "m_idle_breathe_01"]
if any(not os.path.exists(f"assets/rb/{os.path.basename(p)}/{os.path.basename(p)}.fbx") for p in RB) or any(not os.path.exists(f"assets/anim/{a}.max.fbx") for a in ANIM):
    from PIL import Image
    tmp = "/tmp/rbx_fl"; shutil.rmtree(tmp, ignore_errors=True)
    run = lambda *c: subprocess.run(c, cwd=tmp if os.path.isdir(tmp) else None, check=True)
    run("git", "clone", "-q", "--depth", "1", "--filter=blob:none", "--no-checkout", "https://github.com/microsoft/Microsoft-Rocketbox.git", tmp)
    run("git", "sparse-checkout", "set", "--no-cone", *[f"Assets/Avatars/{p}/Export/*.fbx" for p in RB], *[f"Assets/Avatars/{p}/Textures/*" for p in RB], *[f"Assets/Animations/**/{a}.max.fbx" for a in ANIM])
    run("git", "checkout", "-q")
    for p in RB:
        n = os.path.basename(p); src, d = f"{tmp}/Assets/Avatars/{p}", f"assets/rb/{n}"; os.makedirs(d, exist_ok=True)
        shutil.copy(f"{src}/Export/{n}.fbx", d)
        for f in glob.glob(f"{src}/Textures/*.tga"):
            if "color" in f or "normal" in f: Image.open(f).convert("RGB").save(f"{d}/{os.path.basename(f)[:-4]}.jpg", quality=90)
    os.makedirs("assets/anim", exist_ok=True)
    for a in ANIM:
        hit = sorted(glob.glob(f"{tmp}/Assets/Animations/**/{a}.max.fbx", recursive=True))
        if not hit: sys.exit(f"missing anim {a}")
        shutil.copy(hit[0], "assets/anim/")
    shutil.rmtree(tmp, ignore_errors=True); print("rocketbox ready")
