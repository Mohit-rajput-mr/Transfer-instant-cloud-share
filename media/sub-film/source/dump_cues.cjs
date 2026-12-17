// Loads the film headless and writes tcues.json: the cue times story.js computed from the voice (one source of truth for the sound)
const { chromium } = (() => { try { return require("/opt/node22/lib/node_modules/playwright"); } catch { return require("playwright"); } })();
const http = require("http"), fs = require("fs"), path = require("path"); const DIR = process.cwd();
(async () => {
  const srv = http.createServer((q, res) => { const f = path.join(DIR, decodeURIComponent(q.url.split("?")[0])); fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { "content-type": f.endsWith(".js") ? "text/javascript" : f.endsWith(".html") ? "text/html" : "application/octet-stream" }); res.end(d); }); }).listen(0);
  const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] }); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.goto(`http://localhost:${srv.address().port}/${process.env.PAGE || "film.html"}?rs=0.2`); await p.waitForFunction(() => window.ready === true, null, { timeout: 180000 });
  fs.writeFileSync("tcues.json", JSON.stringify(await p.evaluate(() => ({ T: window.TCUES, LAT: window.LAT, dur: window.DURATION })), null, 1)); await b.close(); srv.close(); console.log("tcues.json");
})();
