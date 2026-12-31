# cost.json: seconds per full-size frame for every line (measured on full stills), so the farm can cut the film into equal work
import json
L = json.load(open("vo/lines.json")); D = L["duration"]; L = L["lines"]
C = dict(b_up=76, a_night=60, f_gun=30, f_in=20, n_spark=13, n_dry=13, r_drone=24, r_fix=24, n_why=30, a_layers=40, a_cut=42, z_end=42, z_moral=40, c_water=45, c_sea=42, b_lava=45, b_heat=38, b_melt=38)
P = [[0 if i == 0 else round(l["at"], 2), round(L[i + 1]["at"], 2) if i + 1 < len(L) else D + 1, C.get(l["key"], 34)] for i, l in enumerate(L)]
json.dump({"profile": P}, open("cost.json", "w")); print("total h", round(sum((b - a) * 25 * c for a, b, c in P) / 3600, 1))
