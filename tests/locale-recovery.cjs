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
      await page.goto(base + "/teachers.html");
      await page.locator("#pc-consent").check();
      await page.locator("#pc-group").fill("QA");
      await page.locator("#pc-title").fill("Control");
      await page.locator("#pc-session-form button").click();
      await page.locator("#pc-student-codes-bulk").fill("QA-01, QA-02");
      await page.locator("#pc-student-bulk-add").click();
      async function checkJournal() {
        await page.waitForFunction(() => {
          const attrs = Array.from(document.querySelectorAll("[placeholder],[aria-label],[title]"))
            .filter(el => el.getClientRects().length)
            .flatMap(el => ["placeholder","aria-label","title"].map(name => el.getAttribute(name)));
          return !/[а-яё]{3}/i.test(document.body.innerText + attrs.join(" "));
        });
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1));
      }
      await checkJournal();
      await page.locator("#pc-live-create").click();
      await page.locator("[data-team-distribute]").click();
      await checkJournal();
      await page.locator('[data-run-action="start"]').click();
      await page.locator("[data-stage]").first().click();
      await checkJournal();
      await page.locator('[data-run-action="pause"]').click();
      await checkJournal();
      let prompt;
      page.once("dialog", dialog => { prompt = dialog.message(); return dialog.accept(); });
      await page.locator('[data-run-action="finish"]').click();
      await checkJournal();
      assert.doesNotMatch(prompt, /[а-яё]{3}/i);
      assert.equal(await page.locator("[data-stage]").count(), 0);
      assert.deepEqual(errors, []);
      await page.close();
    }
    console.log("Dictionary failure, recovery and keyboard dialog focus passed in EN/ZH at 320px.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
