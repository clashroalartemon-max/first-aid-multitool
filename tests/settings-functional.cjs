"use strict";
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = process.env.SETTINGS_BASE_URL || "http://127.0.0.1:4173";
const routes = [
  "index.html", "about.html", "alg.html", "faq.html", "feedback.html",
  "glossary.html", "guide.html", "method.html", "npa.html", "progress.html",
  "reference.html", "scenarios.html", "search.html", "tests.html", "tools.html",
  "teachers.html", "learner.html"
];
const styles = ["classic", "ocean", "forest", "sunset", "rose", "graphite"];

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    const pageErrors = [];
    page.on("pageerror", error => pageErrors.push(error.message));

    await page.goto(base + "/index.html", { waitUntil: "networkidle" });

    // Each built-in palette must apply immediately and survive a full reload.
    await page.locator("[data-style-btn]").click();
    for (const style of styles) {
      await page.locator('[data-style-option="' + style + '"]').click();
      assert.equal(await page.locator("html").getAttribute("data-style"), style, style + " must apply");
      assert.equal(await page.evaluate(() => localStorage.getItem("pp-style")), style, style + " must persist");
      await page.reload({ waitUntil: "networkidle" });
      assert.equal(await page.locator("html").getAttribute("data-style"), style, style + " must restore after reload");
      await page.locator("[data-style-btn]").click();
    }

    // Explicit light/dark modes and automatic system-following mode.
    for (const theme of ["light", "dark"]) {
      await page.locator('[data-style-mode="' + theme + '"]').click();
      assert.equal(await page.locator("html").getAttribute("data-theme"), theme);
      assert.equal(await page.evaluate(() => localStorage.getItem("pp-theme")), theme);
      await page.reload({ waitUntil: "networkidle" });
      assert.equal(await page.locator("html").getAttribute("data-theme"), theme);
      await page.locator("[data-style-btn]").click();
    }
    await page.locator('[data-style-mode="auto"]').click();
    assert.equal(await page.evaluate(() => localStorage.getItem("pp-theme")), "auto");
    await page.emulateMedia({ colorScheme: "dark" });
    await page.reload({ waitUntil: "networkidle" });
    assert.equal(await page.locator("html").getAttribute("data-theme"), "dark", "auto mode must follow dark system preference");
    await page.emulateMedia({ colorScheme: "light" });
    await page.waitForFunction(() => document.documentElement.dataset.theme === "light");
    assert.equal(await page.evaluate(() => localStorage.getItem("pp-theme")), "auto", "system changes must not overwrite auto preference");

    // Custom accent is stored, restored and removable independently of palette.
    await page.locator("[data-style-btn]").click();
    await page.locator("#pp-accent-input").evaluate(input => {
      input.value = "#2468ac";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
    assert.equal(await page.evaluate(() => localStorage.getItem("pp-accent")), "#2468ac");
    await page.reload({ waitUntil: "networkidle" });
    assert.equal(await page.evaluate(() => localStorage.getItem("pp-accent")), "#2468ac");
    await page.locator("[data-style-btn]").click();
    await page.locator("[data-accent-reset]").click();
    assert.equal(await page.evaluate(() => localStorage.getItem("pp-accent")), null);

    // Preferences must remain stable when navigating between all public routes.
    // The accent reset leaves the appearance dialog open; reuse it instead of clicking the covered toolbar button.
    await page.locator('[data-style-option="graphite"]').click();
    await page.locator('[data-style-mode="dark"]').click();
    for (const route of routes) {
      const response = await page.goto(base + "/" + route, { waitUntil: "networkidle" });
      assert.ok(response && response.ok(), route + " must load");
      assert.equal(await page.locator("html").getAttribute("data-style"), "graphite", route + " must retain palette");
      assert.equal(await page.locator("html").getAttribute("data-theme"), "dark", route + " must retain theme");
    }

    // Language selector reloads into each supported locale and persists.
    for (const [lang, htmlLang] of [["ru", "ru"], ["en", "en"], ["zh", "zh"]]) {
      await page.goto(base + "/index.html", { waitUntil: "networkidle" });
      await page.locator("[data-lang-select]").selectOption(lang);
      await page.waitForLoadState("networkidle");
      await page.waitForFunction(expected => document.documentElement.lang === expected, htmlLang);
      assert.equal(await page.evaluate(() => localStorage.getItem("pp-lang")), lang);
      await page.reload({ waitUntil: "networkidle" });
      assert.equal(await page.locator("html").getAttribute("lang"), htmlLang);
      assert.equal(await page.locator("[data-lang-select]").inputValue(), lang);
    }

    // Search must load its index and return a real result in every locale.
    for (const lang of ["ru", "en", "zh"]) {
      await page.goto(base + "/search.html", { waitUntil: "networkidle" });
      await page.locator("[data-lang-select]").selectOption(lang);
      await page.waitForLoadState("networkidle");
      // The current search corpus is Russian source text in every UI locale; use a stable indexed term.
      await page.locator("#site-q").fill("жгут");
      // Wait for the debounced search AND asynchronous index loading to finish.
      // The initial idle prompt is not a completed search result.
      await page.waitForFunction(() => {
        const status = document.querySelector("#site-status");
        return status && /^(Найдено:|Found:)/.test(status.textContent.trim());
      }, { timeout: 30000 });
      const searchStatus = (await page.locator("#site-status").innerText()).trim();
      const matchCount = Number.parseInt(searchStatus.split(":")[1], 10) || 0;
      console.log("Search regression locale:", lang, "status:", searchStatus);
      assert.ok(matchCount > 0, "search must return a positive result count for " + lang + ": " + searchStatus);
      await page.locator("#site-results .search-hit-block").first().waitFor({ state: "visible", timeout: 5000 });
      assert.ok((await page.locator("#site-results").innerText()).length > 20, "search results must be rendered for " + lang);
    }

    assert.deepEqual(pageErrors, [], "settings and search flows must not emit uncaught page errors");
    console.log("Settings functional regression passed: 6 palettes, 3 theme modes, custom accent, 17 routes, 3 languages and search.");
    await context.close();
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
