"use strict";
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173";

(async () => {
  const browser = await chromium.launch();
  try {
    for (const lang of ["en", "zh"]) {
      const page = await browser.newPage({serviceWorkers:"block", viewport:{width:320,height:740}});
      page.setDefaultTimeout(7500);
      const errors = [];
      page.on("pageerror", e => errors.push(e.message));
      await page.addInitScript(lang => localStorage.setItem("pp-lang", lang), lang);
      const path = lang === "en" ? /\/js\/i18n\.js\?/ : /\/js\/i18n-zh\.(js|json)\?/;
      await page.route(path, route => route.fulfill({status:503,body:"unavailable"}));
      await page.goto(base + "/index.html");
      const retry = page.locator("#pp-language-error button");
      await retry.waitFor();
      assert.equal(await page.evaluate(() => localStorage.getItem("pp-lang")), lang);
      await page.unroute(path);
      await Promise.all([page.waitForEvent("load"), retry.click()]);
      await page.locator("#pp-language-error").waitFor({state:"detached"});
      await page.waitForFunction(lang => document.documentElement.lang === lang, lang);
      assert.doesNotMatch(await page.locator("main").innerText(), /[а-яё]{3}/i);

      const style = page.locator("[data-style-btn]");
      await style.focus();
      await page.keyboard.press("Enter");
      await page.keyboard.press("Shift+Tab");
      assert.ok(await page.locator(".pp-style-panel :focus").count());
      await page.keyboard.press("Tab");
      assert.ok(await page.locator(".pp-style-close:focus").count());
      await page.keyboard.press("Escape");
      assert.ok(await page.locator("[data-style-btn]:focus").count());
      await page.keyboard.press("Control+k");
      await page.locator("#cmdk-input").waitFor();
      for (const key of ["Tab", "Shift+Tab"]) {
        await page.keyboard.press(key);
        assert.equal(await page.locator(".cmdk-panel :focus").count(), 1);
      }
      await page.keyboard.press("Escape");
      assert.ok(await page.locator("[data-style-btn]:focus").count());
      assert.deepEqual(errors, []);
      await page.close();
    }
    console.log("Dictionary failure, recovery and keyboard dialog focus passed in EN/ZH at 320px.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
