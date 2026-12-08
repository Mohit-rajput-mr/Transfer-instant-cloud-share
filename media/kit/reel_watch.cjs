// Instagram / Facebook reel → frames, logged out, in the sandbox browser (no download).
//   node media/kit/reel_watch.cjs <reel-url> <outdir> [step=2]
// Prints the page's title/description, then seeks the <video> every `step` s and screenshots it (sign-up pop-ups hidden).
const { chromium } = require("playwright"); const fs = require("fs");
(async () => {
  const [url, out, step = "2"] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  await p.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 }); await p.waitForTimeout(6000);
  console.log(await p.evaluate(() => [...document.querySelectorAll('meta[property^="og:"],meta[name="description"]')].filter((m) => !/image|url/.test(m.getAttribute("property") || "")).map((m) => (m.getAttribute("property") || m.name) + ": " + m.content).join("\n")));
  const hide = () => p.evaluate(() => {
    document.querySelectorAll("[role=dialog],[role=presentation]").forEach((e) => { if (!e.querySelector("video")) e.style.display = "none"; });
    const v = document.querySelector("video"); if (!v) return; let el = v.parentElement;
    for (let i = 0; i < 6 && el; i++, el = el.parentElement) [...el.children].forEach((c) => { if (!c.contains(v) && getComputedStyle(c).position === "absolute" && c.getBoundingClientRect().width > 150) c.style.visibility = "hidden"; });
  });
  const dur = await p.evaluate(() => { const v = document.querySelector("video"); if (!v) return 0; v.muted = true; v.pause(); return v.duration; });
  if (!dur) { await p.screenshot({ path: `${out}/page.png` }); console.log("no video on the page (login wall?) — see page.png; ask the owner to attach the file"); return b.close(); }
  console.log("duration", dur.toFixed(1), "s");
  for (let i = 0, t = 0; t < dur; i++, t += +step) {
    await p.evaluate((t) => { document.querySelector("video").currentTime = t; }, t); await p.waitForTimeout(700); await hide();
    await (await p.$("video")).screenshot({ path: `${out}/f${String(i).padStart(3, "0")}.png` });
  }
  await b.close();
})();
