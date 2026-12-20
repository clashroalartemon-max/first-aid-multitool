"use strict";
const fs = require("node:fs");
const assert = require("node:assert/strict");
const playwright = require("playwright");


const routes = fs.readdirSync(".").filter(f => f.endsWith(".html")).sort();
const styles = ["classic", "ocean", "forest", "sunset", "rose", "graphite"];

async function verifySettings(browser, base) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers:"block" });
  try {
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
      // Firefox may report the conditional GET itself after visiting a cached route.
      // Even on HTTP 304 require the expected document and its visible main content.
      assert.ok(response && (response.ok() || response.status() === 304),
        route + " HTTP " + (response ? response.status() : "no response"));
      assert.equal(await page.locator("body").getAttribute("data-page"), route.slice(0, -5));
      await page.locator("main#main").waitFor({state:"visible"});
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

    for (const [lang, word, label] of [["ru","жгут",/^Найдено/],["en","tourniquet",/^Found/],["zh","止血带",/^找到/]]) {
      await page.goto(base + "/search.html", { waitUntil: "networkidle" });
      await Promise.all([page.waitForEvent("load"), page.locator("[data-lang-select]").selectOption(lang)]);
      await page.waitForFunction(l => document.documentElement.lang === l, lang);
      await page.locator("#site-q").fill(word);
      const results = page.locator("#site-results .search-hit-block");
      await results.first().waitFor({state:"visible"});
      const status = await page.locator("#site-status").innerText();
      assert.match(status, label);
      assert.equal(await results.count(), Math.min(80, Number(status.match(/\d+/)[0])));
      assert.ok((await results.allTextContents()).some(t => t.toLowerCase().includes(word)));
      await page.locator("#site-q").fill("IFRC");
      const source = page.locator('#site-results a[href^="international.html#source-"]').first();
      const href = await source.getAttribute("href");
      await source.click();
      await page.waitForURL("**/" + href);
      const card = page.locator("#" + href.split("#")[1]);
      await card.waitFor();
      assert.match(await card.innerText(), /IFRC/i);
      await page.waitForFunction(id => {
        const el = document.getElementById(id);
        const rect = el?.getBoundingClientRect();
        return el === document.activeElement && rect.top < innerHeight && rect.bottom > 0;
      }, href.split("#")[1], {timeout:5000});
    }

    for (const lang of ["en","zh"]) {
      await page.evaluate(l => localStorage.setItem("pp-lang",l),lang);
      await page.setViewportSize({width:320,height:760});
      for (const route of routes) {
        await page.goto(base + "/" + route, {waitUntil:"networkidle"});
        assert.equal(await page.locator("html").getAttribute("lang"),lang);
        assert.doesNotMatch(await page.locator("body").innerText(), /[а-яё]{3}/i, lang + " Russian fallback on " + route);
        const labels = await page.locator("[placeholder]:visible,[aria-label]:visible,[title]:visible")
          .evaluateAll(nodes => nodes.flatMap(node => ["placeholder","aria-label","title"].map(name => node.getAttribute(name))));
        assert.doesNotMatch(labels.join(" "), /[а-яё]{3}/i, lang + " untranslated control on " + route);
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1), lang + " overflow on " + route);
        if (route === "npa.html") {
          const documents = JSON.parse(fs.readFileSync(lang + "/data/npa-list.json", "utf8"));
          assert.equal(await page.locator(".npa-doc").count(), documents.items.length);
        }
        if (route === "reference.html") {
          const register = JSON.parse(fs.readFileSync(lang + "/data/medical-review.json", "utf8"));
          assert.equal(await page.locator("#reference-review article").count(),
            register.findings.filter(item => item.status === "review_required").length);
          assert.ok(await page.locator("#reference-catalog article").count() > 50);
        }
      }
    }
    assert.deepEqual(pageErrors, [], "settings and search flows must not emit uncaught page errors");
    console.log("Settings functional regression passed: 6 palettes, 3 theme modes, custom accent, all routes, 3 languages and search.");
  } finally {
    await context.close();
  }
}
module.exports = verifySettings;
if (require.main === module) (async () => {
  const engine = process.env.SETTINGS_BROWSER || "chromium";
  assert.ok(["chromium", "firefox", "webkit"].includes(engine), "Unknown browser engine");
  const browser = await playwright[engine].launch({headless:true});
  console.log(engine, browser.version());
  try {
    await verifySettings(browser, process.env.SETTINGS_BASE_URL || "http://127.0.0.1:4173");
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
