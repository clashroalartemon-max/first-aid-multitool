"use strict";

const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined });
  try {
    for (const [lang, locale, alert, retryLabel, title] of [
      ["en", "en-US", "Could not load scenarios.", "Try loading again", "Refusal of help"],
      ["zh", "zh-CN", "无法加载情景。", "重新加载", "拒绝帮助"]
    ]) {
      const localizedBank = url => url.pathname.endsWith("/" + lang + "/scenarios/bank.json");
      const rootBank = url => url.pathname.endsWith("/scenarios/bank.json") && !localizedBank(url);
      const context = await browser.newContext({ locale, serviceWorkers: "block" });
      try {
        const origin = new URL(base).origin;
        await context.route(/^https?:\/\//, route =>
          new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
        await context.addInitScript(value => localStorage.setItem("pp-lang", value), lang);
        const page = await context.newPage(), requests = [], errors = [];
        page.setDefaultTimeout(10000);
        page.on("pageerror", error => errors.push(error.message));
        page.on("request", request => {
          const url = new URL(request.url());
          if (localizedBank(url)) requests.push(lang);
          else if (rootBank(url)) requests.push("ru");
        });

        let releaseFirst, sawFirst, allowRetry = false;
        const beforeFailure = new Promise(resolve => { releaseFirst = resolve; });
        const firstRequest = new Promise(resolve => { sawFirst = resolve; });
        await page.route(localizedBank, async route => {
          if (allowRetry) return route.continue();
          sawFirst();
          // Keep the first request pending until both warm-up and the page share it.
          await beforeFailure;
          return route.fulfill({ status: 503, body: "Synthetic localized bank outage" });
        });
        const list = page.locator("#scn-list");
        try {
          await page.goto(base + "/scenarios.html", { waitUntil: "domcontentloaded" });
          await Promise.all([
            firstRequest, list.and(page.locator('[data-catalog-state="loading"]')).waitFor(),
            page.waitForFunction(value => document.documentElement.lang === value, lang)
          ]);
          await page.evaluate(() => { window.__qaScenarioCatalogDocument = "first"; });
        } finally { releaseFirst(); }

        await page.waitForFunction(() => ["ready", "error"].includes(document.getElementById("scn-list").dataset.catalogState));
        assert.equal(await list.getAttribute("data-catalog-state"), "error", "a bad localized bank must not silently render the Russian catalog");
        assert.equal(await list.locator("button[data-open]").count(), 0);
        assert.equal(await list.getByRole("alert").innerText(), alert);
        const retry = list.getByRole("button", { name: retryLabel, exact: true });
        assert.equal(await retry.isEnabled(), true);
        assert.deepEqual(requests, [lang], "the failed localized request must not fetch the root bank");
        assert.equal(await page.inputValue("[data-lang-select]"), lang);

        allowRetry = true;
        const recovered = page.waitForResponse(response => localizedBank(new URL(response.url())) && response.ok());
        await retry.focus();
        await retry.press("Enter");
        await recovered;
        await list.and(page.locator('[data-catalog-state="ready"]')).waitFor();
        assert.deepEqual(requests, [lang, lang], "Retry must fetch the originally selected language bank only");
        await page.fill("#scn-q", title);
        await list.getByRole("heading", { name: title, exact: true }).waitFor();
        assert.deepEqual(await page.evaluate(() => ({
          html: document.documentElement.lang, settings: localStorage.getItem("pp-lang"),
          document: window.__qaScenarioCatalogDocument
        })), { html: lang, settings: lang, document: "first" });
        assert.deepEqual(errors, []);
        console.log(lang + ": localized bank failure, keyboard Retry in same document, no RU request.");
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
