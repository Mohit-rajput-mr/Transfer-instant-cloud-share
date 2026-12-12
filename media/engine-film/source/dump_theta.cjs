// Dumps the film's crank-angle table (window.TH_TABLE) to theta.json, for engine.py (the engine's firing sounds).
const { chromium } = require("/opt/node22/lib/node_modules/playwright");
const http = require("http"), fs = require("fs"), path = require("path");
const T = { ".js": "text/javascript", ".html": "text/html", ".json": "application/json", ".svg": "image/svg+xml", ".css": "text/css", ".png": "image/png", ".woff2": "font/woff2" };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(process.cwd(), decodeURIComponent(q.url.split("?")[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": T[path.extname(f)] || "application/octet-stream" }); r.end(d); }); }).listen(0);
  const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.goto(`http://localhost:${srv.address().port}/film.html`); await p.waitForFunction(() => window.ready === true, null, { timeout: 120000 });
  fs.writeFileSync("theta.json", JSON.stringify(await p.evaluate(() => window.TH_TABLE)));
  await b.close(); srv.close(); console.log("theta.json");
})();
