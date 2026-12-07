# trump-head — sculpted head for a dramatized President

- Source: "Famous Figures: Donald Trump" bust by **ModuForge**, Printables model 1921326, licence **CC BY-SA 4.0** (credit the author; share alike).
- Changes (ours, same licence): cut above the collar, levelled (tilt, yaw, roll), centred, vertex-painted skin / hair / brows / lips,
  cavity shading, neck tucked for the collar, metres, three.js axes (+y up, +z face, origin under the chin). Script: see FLEET_SYNC defect log 2026-12-07.
- Use with `kit/graft.js` → `graftHead(P, "kit/models/trump-head/head.glb", { eyes: { r: 0.0122, x: 0.0345, y: 1.690, z: [0.0942, 0.0968] }, neck: 0.012, neckTint: 0xf0c8a8 })`
  on the Rocketbox `rb-suit` body (Business_Male_01), then `shapeBody(P)` and root scale 1.05.
- Always label the film a dramatization; recommend YouTube's "altered or synthetic content" disclosure.
