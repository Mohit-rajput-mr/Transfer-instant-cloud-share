# Real map data for the quake-train film (run once; outputs in geo/). Same sources as blood-film/source/fetch_geo.py:
#  - imagery: Sentinel-2 cloudless by EOX IT Services GmbH (s2maps.eu), CC BY 4.0 — "Contains modified Copernicus Sentinel data"
#  - elevation: AWS Terrain Tiles (Mapzen terrarium; SRTM, ETOPO1 bathymetry …)
import importlib.util, sys
spec = importlib.util.spec_from_file_location("fg", "../../blood-film/source/fetch_geo.py"); src = open(spec.origin).read().split("which = sys.argv")[0]
exec(src)
region("tohoku", 38.6, 141.6, 8, 8)      # Tōhoku + the Japan Trench offshore
region("paddy", 38.575, 140.965, 14, 8)  # rice paddies near Furukawa, crossed by the Tōhoku Shinkansen viaduct
