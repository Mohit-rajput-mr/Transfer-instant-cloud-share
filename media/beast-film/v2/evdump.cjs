// Writes ev_story.json: the event times story.js computes (window.EVENTS), so the sound uses the picture's own numbers.
const { chromium } = (() => { try { return require("/opt/node22/lib/node_modules/playwright"); } catch { return require("playwright"); } })();
const http = require("http"), fs = require("fs"), path = require("path"); const DIR = process.cwd();
const TYPES = { ".js": "text/javascript", ".html": "text/html", ".json": "application/json", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".wasm": "application/wasm", ".glb": "model/gltf-binary" };
(async () => {
  const srv = http.createServer((q, res) => { const f = path.join(DIR, decodeURIComponent(q.url.split("?")[0])); fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); res.end(d); }); }).listen(0);
  const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] }); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.goto(`http://localhost:${srv.address().port}/film.html?rs=0.2`); await p.waitForFunction(() => window.ready === true, null, { timeout: 180000 });
  fs.writeFileSync("ev_story.json", JSON.stringify(await p.evaluate(() => window.EVENTS), null, 1)); console.log("ev_story.json written");
  await b.close(); srv.close();
})();
