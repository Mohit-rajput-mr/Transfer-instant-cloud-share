// Dumps the film's crank-angle table and its sound cues (window.TH_TABLE, window.SFX_CUES()) to theta.json / sfx_cues.json, for sfx.py.
const { chromium } = require("playwright");
const http = require("http"), fs = require("fs"), path = require("path");
const T = { ".js": "text/javascript", ".html": "text/html", ".json": "application/json", ".svg": "image/svg+xml", ".css": "text/css", ".png": "image/png", ".woff2": "font/woff2" };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(process.cwd(), decodeURIComponent(q.url.split("?")[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": T[path.extname(f)] || "application/octet-stream" }); r.end(d); }); }).listen(0);
  const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.goto(`http://localhost:${srv.address().port}/film.html?rs=0.25`); await p.waitForFunction(() => window.ready === true, null, { timeout: 120000 });
  fs.writeFileSync("theta.json", JSON.stringify(await p.evaluate(() => window.TH_TABLE)));
  fs.writeFileSync("sfx_cues.json", JSON.stringify(await p.evaluate(() => window.SFX_CUES()), null, 0));
  await b.close(); srv.close(); console.log("theta.json sfx_cues.json");
})();
