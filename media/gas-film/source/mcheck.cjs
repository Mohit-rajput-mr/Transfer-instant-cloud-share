const { chromium } = require("playwright"); const http = require("http"), fs = require("fs"), path = require("path");
const root = process.cwd(); const srv = http.createServer((q, s) => { const p = path.join(root, decodeURIComponent(q.url.split("?")[0])); fs.readFile(p, (e, d) => { if (e) { s.writeHead(404); return s.end(); } s.writeHead(200, { "Content-Type": p.endsWith(".js") ? "text/javascript" : p.endsWith(".html") ? "text/html" : p.endsWith(".wasm") ? "application/wasm" : "application/octet-stream" }); s.end(d); }); }).listen(8711);
(async () => { const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  for (const m of process.argv.slice(3)) { const [n, yaw] = m.split(":"); const p = await b.newPage({ viewport: { width: 1600, height: 900 } }); p.on("pageerror", e => console.log("ERR", e.message));
    await p.goto(`http://localhost:8711/mcheck.html?m=${n}&yaw=${yaw || 0.7}`); await p.waitForFunction(() => window.DONE, null, { timeout: 120000 });
    const info = await p.evaluate(() => window.INFO); fs.writeFileSync(`${process.argv[2]}/${n}.json`, JSON.stringify(info)); console.log(n, info.size.map(v => v.toFixed(2)).join(" x "), "meshes", info.n);
    await p.screenshot({ path: `${process.argv[2]}/${n}.png` }); await p.close(); }
  await b.close(); srv.close(); })();
