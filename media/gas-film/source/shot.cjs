// node shot.cjs out.png "query" [page] — one still from a test page (1080×1920 at rs)
const { chromium } = require("playwright"); const http = require("http"), fs = require("fs"), path = require("path");
const root = process.cwd(); const T = { ".js": "text/javascript", ".html": "text/html", ".css": "text/css", ".json": "application/json", ".wasm": "application/wasm", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp" };
const srv = http.createServer((q, s) => { const p = path.join(root, decodeURIComponent(q.url.split("?")[0])); fs.readFile(p, (e, d) => { if (e) { s.writeHead(404); return s.end(); } s.writeHead(200, { "Content-Type": T[path.extname(p)] || "application/octet-stream" }); s.end(d); }); }).listen(0, async () => {
  const port = srv.address().port; const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } }); p.on("pageerror", (e) => console.log("ERR", e.message)); p.on("console", (m) => m.type() === "error" && console.log("console", m.text().slice(0, 300)));
  await p.goto(`http://localhost:${port}/${process.argv[4] || "check.html"}?rs=0.5&${process.argv[3] || ""}`); await p.waitForFunction(() => window.CHECKED, null, { timeout: 300000 });
  await p.screenshot({ path: process.argv[2] }); const info = await p.evaluate(() => window.INFO); if (info) console.log(JSON.stringify(info)); await b.close(); srv.close(); });
