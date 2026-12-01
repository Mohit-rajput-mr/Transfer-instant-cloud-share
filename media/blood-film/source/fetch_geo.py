# Real map data for the blood-vessel film (run once; outputs in geo/):
#  - imagery: Sentinel-2 cloudless 2016 by EOX IT Services GmbH (s2maps.eu), CC BY 4.0 — "Contains modified Copernicus Sentinel data 2016"
#  - elevation: AWS Terrain Tiles (Mapzen terrarium; SRTM, USGS NED, ETOPO1 …) — see https://github.com/tilezen/joerd/blob/master/docs/attribution.md
import io, math, os, sys, concurrent.futures as cf, urllib.request
from PIL import Image
import numpy as np
IMG = "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg"
DEM = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"
def get(url):
    for k in range(4):
        try: return Image.open(io.BytesIO(urllib.request.urlopen(url, timeout=60).read())).convert("RGB")
        except Exception as e: err = e
    raise err
def tile(lat, lon, z):
    n = 2 ** z; x = (lon + 180) / 360 * n; y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n; return x, y
def mosaic(url, z, x0, y0, nx, ny):
    out = Image.new("RGB", (nx * 256, ny * 256))
    jobs = {(i, j): url.format(z=z, x=x0 + i, y=y0 + j) for i in range(nx) for j in range(ny)}
    with cf.ThreadPoolExecutor(16) as ex:
        for (i, j), im in zip(jobs, ex.map(get, jobs.values())): out.paste(im, (i * 256, j * 256))
    return out
def region(name, lat, lon, z, n):
    x, y = tile(lat, lon, z); x0, y0 = int(x) - n // 2, int(y) - n // 2
    mosaic(IMG, z, x0, y0, n, n).save(f"geo/{name}_img.jpg", quality=92)
    mosaic(DEM, z, x0, y0, n, n).save(f"geo/{name}_dem.png")
    # bounds (lon/lat of the mosaic edges) for the scene
    def ll(tx, ty): N = 2 ** z; return tx / N * 360 - 180, math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * ty / N))))
    w, nlat = ll(x0, y0); e, s = ll(x0 + n, y0 + n); print(name, "W", w, "E", e, "N", nlat, "S", s)
    open(f"geo/{name}.txt", "w").write(f"{w} {e} {s} {nlat} {z}\n")
which = sys.argv[1:] or ["earth", "nyc", "gc"]
if "earth" in which:   # zoom 5 Web Mercator → equirectangular 8192 × 4096
    z = 5; n = 2 ** z; m = np.asarray(mosaic(IMG, z, 0, 0, n, n)); H, W = 4096, 8192
    lat = 90 - (np.arange(H) + 0.5) / H * 180; lon = -180 + (np.arange(W) + 0.5) / W * 360
    my = (1 - np.arcsinh(np.tan(np.radians(np.clip(lat, -85.05, 85.05)))) / np.pi) / 2 * m.shape[0]
    mx = (lon + 180) / 360 * m.shape[1]
    yi = np.clip(my.astype(int), 0, m.shape[0] - 1); xi = np.clip(mx.astype(int), 0, m.shape[1] - 1)
    eq = m[yi][:, xi]; ice = np.abs(lat) > 85.05; eq[ice] = (np.array([232, 238, 244]) if True else 0)
    Image.fromarray(eq).save("geo/earth_s2_8k.jpg", quality=90); print("earth ok")
if "nyc" in which: region("nyc", 40.735, -73.99, 13, 6)
if "gc" in which: region("gc", 36.10, -112.11, 12, 6)
