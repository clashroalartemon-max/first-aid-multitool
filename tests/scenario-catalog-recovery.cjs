"use strict";

const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");

async function run() {
  const browser = await chromium.launch({
    ...(process.env.CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.CHROMIUM_EXECUTABLE_PATH } : {})
  });
  let releaseInitial;
  const initialResponse = new Promise(resolve => { releaseInitial = resolve; });
  try {
    const context = await browser.newContext({ serviceWorkers: "block", viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    page.setDefaultTimeout(7500);
    let fail = true;
    let networkRequests = 0;
    await context.route(url => url.href === base + "/scenarios/bank.json", async route => {
      networkRequests++;
      if (fail) {
        await initialResponse;
        await route.fulfill({ status: 503, body: "Temporary test fixture" });
      } else {
        await route.continue();
      }
    });
    const initialRequest = page.waitForRequest(request => request.url() === base + "/scenarios/bank.json");
    await page.goto(base + "/scenarios.html", { waitUntil: "domcontentloaded" });
    const list = page.locator("#scn-list");
    const count = list.locator("#scn-count");
    const retry = list.getByRole("button", { name: "Повторить загрузку", exact: true });
    const empty = list.getByText(/^По этому запросу ситуаций нет/);
    const cases = list.locator("button[data-open]");
    const query = list.locator("#scn-q");
    await initialRequest;
    await list.getByRole("status").filter({ hasText: "Загрузка ситуаций" }).waitFor();
    assert.equal(await list.getAttribute("data-catalog-state"), "loading");
    assert.equal(await count.count(), 0, "In-flight bank must not show a false zero result");
    assert.equal(await empty.count(), 0, "In-flight bank must not look like a filter with no results");
    assert.equal(await cases.count(), 0);
    releaseInitial();

    await list.getByRole("alert").filter({ hasText: "Не удалось загрузить ситуации" }).waitFor();
    assert.equal(await list.getAttribute("data-catalog-state"), "error");
    assert.equal(await count.count(), 0);
    assert.equal(await empty.count(), 0);
    const beforeRetry = networkRequests;
    const originalUrl = page.url();
    let mainNavigations = 0;
    page.on("framenavigated", frame => { if (frame === page.mainFrame()) mainNavigations++; });
    fail = false;
    await retry.focus();
    await page.keyboard.press("Enter");
    await cases.first().waitFor();
    assert.equal(await list.getAttribute("data-catalog-state"), "ready");
    assert.equal(await page.url(), originalUrl);
    assert.equal(mainNavigations, 0, "Catalogue retry must not reload the document");
    assert.ok(networkRequests > beforeRetry, "Retry must fetch the bank again");
    assert.equal(await retry.count(), 0);
    assert.match(await count.innerText(), /^24\s+из\s+\d+$/);

    await query.fill("qa-unmatched-catalogue-40791");
    await empty.waitFor();
    assert.match(await count.innerText(), /^0\s+из\s+0$/);
    assert.equal(await retry.count(), 0, "A genuine empty filter is not a network error");
    await query.fill("");
    await cases.first().waitFor();
    await cases.first().click();
    await page.locator("#pane-player").waitFor();
    await page.locator("#scn-choices button").first().waitFor();
    console.log("Scenario bank: loading, 503 alert, keyboard retry in place, genuine empty filter, playable case.");
  } finally {
    releaseInitial();
    await browser.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
