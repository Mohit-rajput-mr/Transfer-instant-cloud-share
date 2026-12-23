# The shared Blender-film assets (Poly Haven CC0, Rocketbox MIT), then what only this film needs:
# the man with the handcart (Rocketbox, MIT) and three Objaverse models (CC BY 4.0, Hugging Face mirror):
#   "Old wooden cart" by GreenG · "Glendale AZ Westgate trafficlight" by daffyxxcoolxx · "McCain Leotek 12 Inch Signal Set" by Signalrenders
import os
exec(open(os.path.join(os.path.dirname(os.path.realpath(__file__)), "../../yt-algo-film/source/fetch_assets.py")).read())
OBJ = {"cart": "000-053/c06d6248b9d64173b376926ee212fd6f", "mast": "000-127/e802a0af37bc41978ca31ba845dbaab5", "signal": "000-140/5d1544f61cc74047a2453d55791882ba"}
for k, p in OBJ.items(): get(f"https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/{p}.glb", f"assets/{k}.glb")
if not os.path.exists("assets/rb/walker/Male_Adult_06.fbx"):
    from PIL import Image
    tmp = "/tmp/rbx_maps"; shutil.rmtree(tmp, ignore_errors=True); p = "Assets/Avatars/Adults/Male_Adult_06"; run = lambda *c: subprocess.run(c, cwd=tmp if os.path.isdir(tmp) else None, check=True)
    run("git", "clone", "-q", "--depth", "1", "--filter=blob:none", "--no-checkout", "https://github.com/microsoft/Microsoft-Rocketbox.git", tmp)
    run("git", "sparse-checkout", "set", "--no-cone", p + "/**"); run("git", "checkout", "-q"); os.makedirs("assets/rb/walker", exist_ok=True)
    for f in glob.glob(f"{tmp}/{p}/Textures/*.tga"): Image.open(f).convert("RGB").save(f"assets/rb/walker/{os.path.basename(f)[:-4]}.jpg", quality=92)
    shutil.copy(f"{tmp}/{p}/Export/Male_Adult_06.fbx", "assets/rb/walker"); shutil.rmtree(tmp, ignore_errors=True); print("walker ready")
