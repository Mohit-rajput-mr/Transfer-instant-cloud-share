# Downloads the CC0 Poly Haven assets this film uses into assets/ (not committed; the render workflow runs this too).
import json, os, sys, urllib.request
UA = {"User-Agent": "film-asset-fetch/1.0"}
urllib.request.install_opener(urllib.request.build_opener()); _o = urllib.request.build_opener(); _o.addheaders = list(UA.items()); urllib.request.install_opener(_o)
TEX = ["excavated_soil_wall", "brown_mud_02", "muddy_tracks", "sparse_grass", "farm_soil", "brown_planks_05", "worn_corrugated_iron", "rusty_metal_02", "bark_brown_02", "forest_ground_04"]
HDRI = ["overcast_soil_puresky"]
MODELS = ["wooden_military_crate", "old_military_crate", "wooden_bucket_01", "dead_tree_trunk", "dead_tree_trunk_02", "tree_stump_01", "can_rusted", "pot_enamel_01", "street_rat", "wooden_lantern_01", "folding_wooden_stool"]
os.makedirs("assets", exist_ok=True)
def get(url, path):
    if os.path.exists(path): return
    os.makedirs(os.path.dirname(path), exist_ok=True)
    urllib.request.urlretrieve(url, path); print("got", path)
def files(a): return json.load(urllib.request.urlopen(f"https://api.polyhaven.com/files/{a}"))
for a in TEX:
    f = files(a)
    for m, key in (("Diffuse", "diff"), ("nor_gl", "nor"), ("Rough", "rough"), ("Displacement", "disp"), ("AO", "ao")):
        if m in f and "2k" in f[m]: get(f[m]["2k"]["jpg"]["url"], f"assets/tex/{a}/{key}.jpg")
for a in HDRI: get(files(a)["hdri"]["4k"]["exr"]["url"], f"assets/hdri/{a}.exr")
for a in MODELS:
    g = files(a)["gltf"]["2k"]["gltf"]; d = f"assets/models/{a}"
    get(g["url"], f"{d}/{a}.gltf")
    for rel, v in g.get("include", {}).items(): get(v["url"], f"{d}/{rel}")
