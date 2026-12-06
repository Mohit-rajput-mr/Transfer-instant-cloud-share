// Renders film.html frame by frame (headless Chromium, WebGL on SwiftShader):
//   node render.cjs <fromFrame> <toFrame> <outDir>     or     node render.cjs still 1.5,12 <outDir>
const { chromium } = require("/opt/node22/lib/node_modules/playwright");
const http = require("http"), fs = require("fs"), path = require("path");
const FPS = 30, DIR = process.cwd(); // run from the film's source folder: node kit/render.cjs …
const TYPES = { ".js": "text/javascript", ".html": "text/html", ".json": "application/json", ".svg": "image/svg+xml", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2" };
(async () => {
  const [, , a = "0", b = "", outDir = path.join(DIR, "frames")] = process.argv;
  fs.mkdirSync(outDir, { recursive: true });
  const srv = http.createServer((q, res) => { const f = path.join(DIR, decodeURIComponent(q.url.split("?")[0])); fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); res.end(d); }); }).listen(0);
  const port = srv.address().port;
  const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const page = await browser.newPage({ viewport: { width: 720, height: 1280 }, deviceScaleFactor: +(process.env.SS || 1) });
  page.on("pageerror", (e) => console.log("pageerror", e.message));
  page.on("console", (m) => ["error"].includes(m.type()) && console.log("console", m.text()));
  await page.goto(`http://localhost:${port}/film.html${process.env.HASH || ""}`);
  await page.waitForFunction(() => window.ready === true, null, { timeout: 120000 });
  const dur = await page.evaluate(() => window.DURATION);
  const frames = a === "still" ? b.split(",").map((s) => Math.round(+s * FPS)) : Array.from({ length: Math.min(Math.round(dur * FPS), +b || Infinity) - +a }, (_, i) => +a + i);
  const RG = (process.env.RANGES || "").split(",").filter(Boolean).map((x) => x.split("-").map(Number));
  if (RG.length) { for (let i = frames.length - 1; i >= 0; i--) { const tt = frames[i] / FPS; if (!RG.some(([x, y]) => tt >= x && tt < y)) frames.splice(i, 1); } }
  const t0 = Date.now();
  for (const f of frames.filter((f) => !fs.existsSync(path.join(outDir, `${String(f).padStart(5, "0")}.png`)))) {
    const nm = `${String(f).padStart(5, "0")}`, mp = process.env.LANE_A ? path.join(process.env.LANE_A + "_meta", nm + ".json") : "";
    const isA = mp && fs.existsSync(mp);
    if (process.env.LANE_A && !isA && f / FPS < 99.3) continue; // Lane A frame not rendered yet: overlay it later
    await page.evaluate(([t, m]) => { window.__META = m; const g = document.getElementById("gl"); g.style.visibility = m ? "hidden" : "visible"; document.body.style.background = m ? "transparent" : "#000"; document.documentElement.style.background = m ? "transparent" : "#000"; window.render(t); }, [f / FPS, isA ? JSON.parse(fs.readFileSync(mp, "utf8")) : null]);
    await page.screenshot({ path: path.join(outDir, `${nm}.png`), omitBackground: !!isA });
  }
  console.log("frames", frames.length, "in", ((Date.now() - t0) / 1000).toFixed(0), "s");
  await browser.close(); srv.close();
})();
