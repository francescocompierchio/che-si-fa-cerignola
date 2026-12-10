const { chromium, devices } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");

const out = path.resolve("visual-artifacts");
const origin = "http://127.0.0.1:8765";
const profiles = [
  ["android", { viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }],
  ["iphone-layout", { ...devices["iPhone 13"], deviceScaleFactor: 1, defaultBrowserType: undefined }],
  ["tablet", { viewport: { width: 768, height: 1024 }, hasTouch: true, deviceScaleFactor: 1 }],
  ["desktop", { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }]
];
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const report = { commit: process.env.GITHUB_SHA || "local", engine: "Chromium", source: "local checkout, public static data only", capturedAt: new Date().toISOString(), screenshots: [], issues: [] };
  try {
    for (const [name, options] of profiles) {
      const context = await browser.newContext({ ...options, serviceWorkers: "block", timezoneId: "Europe/Rome", locale: "it-IT", reducedMotion: "reduce" });
      try {
        await context.route("**/*", route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
        const page = await context.newPage();
        const errors = [];
        page.on("pageerror", e => errors.push(e.name || "Error"));
        page.setDefaultTimeout(12000);
        for (const theme of ["light", "dark"]) {
          await page.goto(origin + "/index.html", { waitUntil: "domcontentloaded" });
          await page.locator("#events-container").waitFor();
          await page.locator("#events-container details").first().waitFor();
          await page.evaluate(t => { document.documentElement.dataset.csfTheme = t; }, theme);
          await page.evaluate(() => document.fonts.ready);
          const prefix = name + "-" + theme;
          async function capture(label, locator) {
            const filename = prefix + "-" + label + ".png";
            const settings = { path: path.join(out, filename), animations: "disabled", caret: "hide", scale: "css", timeout: 15000 };
            if (locator) await locator.screenshot(settings);
            else await page.screenshot(settings);
            report.screenshots.push(filename);
          }
          await page.evaluate(() => window.scrollTo(0, 0));
          await capture("home");
          const dimensions = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, document: document.documentElement.scrollWidth }));
          if (dimensions.document > dimensions.viewport + 2) report.issues.push({ profile: prefix, check: "horizontal-overflow", ...dimensions });
          const card = page.locator("#events-container details.is-featured").first();
          const target = await card.count() ? card : page.locator("#events-container details").first();
          await target.scrollIntoViewIfNeeded();
          await target.locator("summary").scrollIntoViewIfNeeded();
          // Local posters may be lazy loaded; external requests remain blocked.
          await target.locator("img[src]").evaluateAll(images => Promise.allSettled(images.map(img => img.decode())));
          await capture("event-closed", target);
          await target.evaluate(el => { el.open = true; });
          await target.locator(".details-body").waitFor({ state: "visible" });
          await target.locator("img[src]").evaluateAll(images => Promise.allSettled(images.map(img => img.decode())));
          await capture("event-open", target);
          await target.evaluate(el => { el.open = false; });
          await page.evaluate(() => window.scrollTo({top:0,left:0,behavior:"instant"}));
          const filter = page.locator('[data-smart-filter="NIGHT"]');
          await filter.scrollIntoViewIfNeeded();
          await filter.click();
          await page.locator("#events-container").waitFor();
          await page.locator(".smart-filters").scrollIntoViewIfNeeded();
          await capture("filters");
          if (errors.length) report.issues.push({ profile: prefix, check: "page-errors", count: errors.length });
          errors.length = 0;
        }
      } finally { await context.close(); }
    }
    assert.equal(report.screenshots.length, profiles.length * 2 * 4);
  } finally {
    fs.writeFileSync(path.join(out, "report.json"), JSON.stringify(report, null, 2));
    await browser.close();
  }
})().catch(err => { console.error("Visual capture failed:", err.name, String(err.message).slice(0,1800)); process.exitCode = 1; });
