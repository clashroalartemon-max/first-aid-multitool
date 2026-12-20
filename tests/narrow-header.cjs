"use strict";
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173";

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
    args: ["--no-sandbox"]
  });
  const targets = "button.nav-toggle,[data-style-btn],select[data-lang-select]";
  try {
    for (const language of ["ru", "en", "zh"]) {
      const page = await browser.newPage({ viewport: { width: 390, height: 900 }, serviceWorkers: "block", reducedMotion: "reduce" });
      await page.addInitScript(lang => localStorage.setItem("pp-lang", lang), language);
      for (const route of ["about.html", "alg.html", "feedback.html", "international.html"]) {
        await page.setViewportSize({ width: 390, height: 900 });
        const response = await page.goto(base + "/" + route);
        assert.ok(response?.ok(), route);
        await page.locator("[data-style-btn]").waitFor({ state: "attached" });
        await page.setViewportSize({ width: 320, height: 900 });
        await page.evaluate(async () => {
          await document.fonts.ready;
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        });
        assert.equal(await page.locator("html").getAttribute("lang"), language);
        await page.keyboard.press("Tab");
        assert.equal(await page.evaluate(() => document.activeElement.getAttribute("href")), "#main");
        const seen = new Set();
        for (let i = 0; i < 14 && seen.size < 3; i++) {
          await page.keyboard.press("Tab");
          const control = await page.evaluate(selector => {
            const node = document.activeElement;
            if (!node.matches(selector)) return null;
            const r = node.getBoundingClientRect();
            const p = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
            const style = getComputedStyle(node);
            return {
              name: node.matches(".nav-toggle") ? "menu" : node.matches("select") ? "language" : "appearance",
              inside: r.left >= 0 && r.right <= document.documentElement.clientWidth + 0.5,
              hit: node === p || node.contains(p),
              focus: node.matches(":focus-visible") && (style.outlineStyle !== "none" || style.boxShadow !== "none"),
              width: r.width,
              height: r.height
            };
          }, targets);
          if (!control) continue;
          assert.ok(control.inside && control.hit && control.focus, `${route} ${language}: ${JSON.stringify(control)}`);
          if (control.name === "menu") {
            assert.ok(control.width >= 44 && control.height >= 44);
            await page.keyboard.press("Enter");
            assert.equal(await page.locator(".nav-toggle").getAttribute("aria-expanded"), "true");
            await page.keyboard.press("Escape");
          }
          seen.add(control.name);
        }
        assert.equal(seen.size, 3, `${route} ${language}: ${[...seen]}`);
      }
      await page.close();
    }
    console.log("Narrow header: four routes × RU/EN/ZH; all three controls fit, retain focus and can be reached after resize.");
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
