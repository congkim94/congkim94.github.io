#!/usr/bin/env node
/*
 * Opens a page in headless Chrome at several sizes and themes. For each one it saves a full-page
 * screenshot, runs layout-audit.js, and collects console errors and failed requests.
 * For machines without a browser pane, such as cloud sessions.
 *
 *   NODE_PATH=<folder>/node_modules node capture.cjs <url> <output folder> [--sizes 375,768,1280] [--themes light,dark]
 *
 * Needs playwright-core (or playwright) in NODE_PATH. Uses the installed Chrome, so no browser download.
 */
const fs = require("fs");
const path = require("path");

const [url, out, ...rest] = process.argv.slice(2);
if (!url || !out) {
  console.error("usage: capture.cjs <url> <output folder> [--sizes 375,768,1280] [--themes light,dark]");
  process.exit(2);
}
const option = (name, fallback) => {
  const i = rest.indexOf(name);
  return (i >= 0 && rest[i + 1] ? rest[i + 1] : fallback).split(",");
};

const load = () => {
  for (const name of ["playwright-core", "playwright"]) {
    try { return require(name); } catch (e) { if (e.code !== "MODULE_NOT_FOUND") throw e; }
  }
  console.error("playwright-core not found. Install it outside the project and point NODE_PATH at it (see workflows/cloud.md).");
  process.exit(2);
};
const chrome = [process.env.CHROME_PATH, "/usr/bin/google-chrome", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find((p) => p && fs.existsSync(p));

(async () => {
  const { chromium } = load();
  if (!chrome) { console.error("Chrome not found. Set CHROME_PATH."); process.exit(2); }
  fs.mkdirSync(out, { recursive: true });
  const audit = fs.readFileSync(path.join(__dirname, "layout-audit.js"), "utf8");
  const browser = await chromium.launch({ executablePath: chrome });
  const looks = new Map(); // view -> page colors, to notice a theme that didn't change
  const seen = new Map(); // finding -> views it appears in, so repeats print once
  const note = (view, kind, text) => {
    const key = `${kind}: ${text}`;
    seen.set(key, [...(seen.get(key) || []), view]);
  };

  const views = option("--sizes", "375,768,1280").flatMap((width) => option("--themes", "light,dark").map((theme) => ({ width: Number(width), theme })));
  const check = async ({ width, theme }) => {
    const view = `${width}-${theme}`;
    const context = await browser.newContext({ viewport: { width, height: width < 600 ? 812 : 900 }, colorScheme: theme, hasTouch: width < 600 });
    const page = await context.newPage();
    page.on("pageerror", (e) => note(view, "script error", e.message.split("\n")[0]));
    page.on("console", (m) => m.type() === "error" && note(view, "console error", m.text().split("\n")[0].slice(0, 200)));
    page.on("requestfailed", (r) => note(view, "request failed", `${r.url().slice(0, 140)} (${r.failure()?.errorText})`));
    page.on("response", (r) => r.status() >= 400 && note(view, `HTTP ${r.status()}`, r.url().slice(0, 140)));
    try {
      await page.goto(url, { waitUntil: "load", timeout: 30000 });
      await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => {});
      // Scroll through once, so lazy images load and entrance animations play.
      await page.evaluate(async () => {
        for (let y = 0; y < Math.min(document.documentElement.scrollHeight, 30000); y += innerHeight * 0.8) {
          scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 120));
        }
        scrollTo(0, 0);
        await new Promise((r) => setTimeout(r, 400));
      });
      await page.screenshot({ path: path.join(out, `${view}.png`), fullPage: true });
      looks.set(view, await page.evaluate(() => [document.documentElement, document.body].map((e) => { const s = getComputedStyle(e); return s.backgroundColor + s.color; }).join()));
      await page.evaluate(audit);
      const result = await page.evaluate(() => window.__layoutAudit());
      console.log(`${view}: checked ${result.checked} elements${result.warning ? `. ${result.warning}` : ""}`);
      for (const [kind, items] of Object.entries(result.findings)) items.forEach((item) => note(view, kind, item));
    } catch (e) {
      note(view, "could not check", e.message.split("\n")[0]);
    }
    await context.close();
  };
  // Three at a time: quicker, without starving the page of processor time.
  await Promise.all([0, 1, 2].map(async () => { while (views.length) await check(views.shift()); }));
  await browser.close();

  const sameTheme = [...looks].filter(([view, look]) => view.endsWith("-dark") && looks.get(view.replace("-dark", "-light")) === look).map(([view]) => view);
  if (sameTheme.length) console.log(`\nDARK MODE NOT CHECKED: ${sameTheme.join(", ")} have the same page colors as light. The site may have no dark mode, or its own theme switch: set that and capture again.`);
  console.log(`\nScreenshots: ${path.resolve(out)}\n`);
  if (!seen.size) console.log("No errors or layout findings. Still open every screenshot and look.");
  for (const [finding, views] of [...seen].sort()) console.log(`- ${finding}  [${views.join(", ")}]`);
})().catch((e) => { console.error(e.message); process.exit(1); });
