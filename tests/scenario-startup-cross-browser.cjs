"use strict";

const assert = require("node:assert/strict");
const browsers = require("playwright");
const base = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "") + "/";
const engine = process.env.KNOWLEDGE_BROWSER || "chromium";
const browserType = { chromium: browsers.chromium, firefox: browsers.firefox,
  webkit: browsers.webkit, msedge: browsers.chromium }[engine];
const profiles = {
  ru: { title: "500 ситуаций", home: "Главная", bank: "scenarios/bank.json" },
  en: { title: "500 scenarios", home: "Home", bank: "en/scenarios/bank.json" },
  zh: { title: "500 个情景", home: "首页", bank: "zh/scenarios/bank.json" }
};

async function scenarios(browser, locale, expected) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, reducedMotion: "reduce", serviceWorkers: "block"
  });
  const errors = [], bankRequests = [], bankResponses = [];
  const isBank = url => /\/scenarios\/bank\.json$/.test(new URL(url).pathname);
  try {
    await context.addInitScript(lang => localStorage.setItem("pp-lang", lang), locale);
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    page.on("pageerror", error => errors.push(error.message));
    page.on("request", request => { if (isBank(request.url())) bankRequests.push(request.url()); });
    page.on("response", response => {
      if (isBank(response.url())) bankResponses.push([response.url(), response.status()]);
    });
    const pageUrl = new URL("scenarios.html", base).href;
    assert.ok((await page.goto(pageUrl, { waitUntil: "domcontentloaded" }))?.ok());
    assert.equal(await page.locator("html").getAttribute("lang"), locale);
    assert.equal(await page.locator("main h1").textContent(), expected.title);
    const scnScript = page.locator('script[src^="js/scenarios.js?"]');
    assert.equal(await scnScript.count(), 1);
    assert.ok(await scnScript.evaluate(el => el.defer && el.integrity.startsWith("sha384-")),
      "scenario startup uses the deferred integrity-checked script");

    const toggle = page.locator(".nav-toggle");
    const home = page.locator('#main-nav > a[href="index.html"]');
    assert.equal(await toggle.getAttribute("aria-expanded"), "false");
    await toggle.focus();
    await page.keyboard.press("Enter");
    await home.waitFor({ state: "visible" });
    assert.equal(await toggle.getAttribute("aria-expanded"), "true");
    assert.equal((await home.textContent()).trim(), expected.home);
    if (await page.evaluate(() => matchMedia("(pointer: fine)").matches)) {
      await page.waitForFunction(() => document.activeElement === document.querySelector('#main-nav > a[href="index.html"]'));
    } else {
      await page.keyboard.press("Tab");
      assert.ok(await home.evaluate(el => el === document.activeElement));
    }
    await page.keyboard.press("Escape");
    assert.equal(await toggle.getAttribute("aria-expanded"), "false");
    assert.ok(await toggle.evaluate(el => el === document.activeElement), "Escape returns keyboard focus to the menu button");

    const card = page.locator('#scn-list[data-catalog-state="ready"] article.scn-card:has(button[data-open])').first();
    const open = card.locator("button[data-open]");
    await open.waitFor({ state: "visible" });
    const title = (await card.locator("h3").textContent()).trim();
    assert.ok(title);
    await open.focus();
    await page.keyboard.press("Enter");
    const player = page.locator("#pane-player:not([hidden])");
    const heading = player.locator("#scn-title");
    await heading.waitFor({ state: "visible" });
    await player.locator("#scn-choices [data-choice]").first().waitFor({ state: "visible" });
    assert.equal((await heading.textContent()).trim(), title);
    assert.ok(await heading.evaluate(el => el === document.activeElement),
      "opening the first playable scenario moves focus to its heading");
    assert.equal(page.url(), pageUrl);
    const bankUrl = new URL(expected.bank, base).href;
    assert.deepEqual(bankRequests, [bankUrl], "one bank request, in the chosen locale");
    assert.deepEqual(bankResponses, [[bankUrl, 200]], "the chosen bank loads successfully");
    assert.deepEqual(errors, [], "no script errors during startup");
    console.log(`PASS ${engine} ${locale}: deferred startup, keyboard menu/focus and one localized bank.`);
  } finally { await context.close(); }
}

(async () => {
  assert.ok(browserType, "Use KNOWLEDGE_BROWSER=chromium, firefox, webkit, or msedge.");
  const executablePath = engine === "chromium"
    ? (process.env.CHROMIUM_EXECUTABLE_PATH || process.env.CHROMIUM_PATH) : undefined;
  const browser = await browserType.launch({
    ...(engine === "msedge" ? { channel: "msedge" } : {}),
    ...(engine === "chromium" || engine === "msedge" ? { args: ["--no-sandbox"] } : {}),
    ...(executablePath ? { executablePath } : {})
  });
  try {
    for (const [locale, expected] of Object.entries(profiles)) await scenarios(browser, locale, expected);
  } finally { await browser.close(); }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
