// Prints the engine layouts (firing angles, banks, rpm, cycle, blades) as JSON for engine_sfx.py: one source of truth.
const fs = require("fs");
const src = fs.readFileSync(__dirname + "/engines.js", "utf8");
const a = src.indexOf("const inline ="), b = src.indexOf("export const ORDER");
const code = src.slice(a, b).replace("export const ENGINES", "const ENGINES") + "\nreturn ENGINES;";
const ENGINES = new Function(code)();
const ORDER = JSON.parse(src.slice(b).match(/\[.*?\]/)[0].replace(/'/g, '"'));
const out = {}; for (const k of ORDER) { const d = ENGINES[k];
  out[k] = { fire: d.cyl.filter((c) => !c.shared).map((c) => c.fire), bank: d.cyl.filter((c) => !c.shared).map((c) => (c.exSide ?? 1) > 0 ? 1 : 0), idle: d.idle, red: d.redline, cyc: d.cycle ?? 720, blades: d.blades ?? 0, diesel: !!d.diesel, turbo: !!d.turbo, prop: !!d.prop, name: d.name, gears: d.gears ?? null, dct: !!d.dct }; }
console.log(JSON.stringify({ ORDER, E: out }));
