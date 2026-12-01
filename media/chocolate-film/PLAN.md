# Infinite chocolate — plan (reference: reference/reference.mp4, "Infinite Chocolate Trick Explained", Hindi, 20 s)
Owner (2026-12-01): "this is in Hindi but translate it in English" — same film, better 3D (media/REFERENCE_FILM_RULES.md).

| # | Reference (Hindi → English, Whisper translate) | Ours |
|---|---|---|
| 1 | "If you cut a chocolate into three pieces, you get an extra chocolate block" | real 4×6 bar on a walnut board; a real chef's knife cuts the diagonal, then one column; pieces swap; one square pops out "+1" |
| 2 | "If you cut it one more time, you get another extra block" | the trick again, "+2" |
| 3 | "You'll feel you've made chocolate that never ends" | fast-forward 4 more times, pile of free squares grows; she eats one, delighted ("∞") |
| 4 | "But really you keep making the chocolate block smaller" | ghost outline of the original bar: 15.0 → 11.3 cm; her face drops |
| 5 | "As much as you shave off, you get back on top" | a ¼-square strip lifts off each of the 4 columns and stacks into the "free" square: 4 × ¼ = 1 |
End: "Now you know." + end card. Not an ad.

Geometry is exact: diagonal from (0, T−1) to (4, T−2), cut at x = 3, top-left part moves (+1, −¼), the right strip moves
(−3, +¾) and pokes one full square above the new top T − ¼ (story.js `trick()`).
Assets: knife = Printables #299172 (CC0, aviola7x7) → kit/models/chef-knife; character = kit/models/vrm-sample (pixiv, VRM
licence, commercial OK); marble, wood, wall = Poly Haven CC0.

## v3 (2026-12-01) — owner feedback on v2
- Knife must follow the cut direction (fixed: mirrored basis matrix in `knife()`), green mat, more realism (motion blur,
  DOF, gloss, rocking blade, mat wear), simpler narration a little longer (`source/script.json`, v2 kept as `script_v2.json`).
- One step per line for the first trick: l2 diagonal cut (+ "drops 1 block" arrow), l3 strip cut, l4 swap → +1.
