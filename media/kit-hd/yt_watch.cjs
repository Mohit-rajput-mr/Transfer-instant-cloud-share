// Watch a YouTube reference in the sandbox browser (like a viewer) and save a sharp frame every STEP seconds.
// Video downloads are blocked from the cloud, but the normal player plays here (720p seen on 2026-12-07).
// For understanding the reference only — never reuse its frames in our films.
//   node media/kit/yt_watch.cjs <url> <out_dir> [step_s=1] [from_s=0] [to_s=end]
const { chromium } = (() => { try { return require("playwright"); } catch { return require("/opt/node22/lib/node_modules/playwright"); } })();
const fs = require("fs"), path = require("path");
const [, , url, out, step = "1", from = "0", to = ""] = process.argv;
fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  await p.goto(url, { waitUntil: "domcontentloaded", timeout: 90000 });
  await p.waitForSelector("video", { timeout: 60000 });
  // wait out pre-roll ads (skip when the button shows)
  for (let i = 0; i < 120; i++) {
    const ad = await p.evaluate(() => !!document.querySelector(".ad-showing"));
    if (!ad) break;
    await p.locator(".ytp-skip-ad-button, .ytp-ad-skip-button, .ytp-ad-skip-button-modern").first().click({ timeout: 1000 }).catch(() => {});
    await p.waitForTimeout(1000);
  }
  await p.waitForTimeout(3000);
  await p.keyboard.press("t").catch(() => {}); // theater mode: bigger player, sharper stream
  await p.waitForTimeout(2000);
  const dur = await p.evaluate(() => { const v = document.querySelector("video"); v.muted = true; v.pause(); return v.duration; });
  const end = Math.min(+to || dur, dur - 0.05);
  await p.addStyleTag({ content: ".ytp-chrome-bottom,.ytp-chrome-top,.ytp-gradient-bottom,.ytp-gradient-top,.ytp-ce-element,.ytp-pause-overlay,.ytp-spinner{display:none!important}" });
  let n = 0;
  for (let t = +from; t <= end; t += +step) {
    await p.evaluate((t) => new Promise((r) => { const v = document.querySelector("video"); const done = () => r(); v.addEventListener("seeked", done, { once: true }); v.currentTime = t; setTimeout(done, 8000); }), t);
    await p.waitForFunction(() => document.querySelector("video").readyState >= 2, null, { timeout: 15000 }).catch(() => {});
    await p.waitForTimeout(250);
    await p.locator("video").screenshot({ path: path.join(out, `f_${t.toFixed(1).padStart(7, "0")}.jpg`), quality: 85, type: "jpeg" });
    n++;
  }
  const res = await p.evaluate(() => { const v = document.querySelector("video"); return v.videoWidth + "x" + v.videoHeight; });
  console.log(`saved ${n} frames (${res} stream, every ${step}s, ${from}-${end.toFixed(1)}s of ${dur.toFixed(1)}s) to ${out}`);
  await b.close();
})();
