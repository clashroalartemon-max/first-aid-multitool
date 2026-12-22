"use strict";

const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const origin = new URL(base).origin;

async function retryCase(browser, lang) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  page.setDefaultTimeout(7500);
  const target = new URL(base + "/" + lang + "/scenarios/bank.json").pathname;
  const fallback = new URL(base + "/scenarios/bank.json").pathname;
  const attempts = [], errors = [];
  let navigations = 0, releaseSecond;
  const pauseSecond = new Promise(resolve => { releaseSecond = resolve; });
  page.on("pageerror", error => errors.push(error.message));
  page.on("framenavigated", frame => { if (frame === page.mainFrame()) navigations++; });
  try {
    await page.addInitScript(locale => localStorage.setItem("pp-lang", locale), lang);
    await page.route("**/*", async r => {
      const u = new URL(r.request().url());
      if (u.origin !== origin) return r.abort();
      if (u.pathname === fallback) attempts.push(u.pathname);
      if (u.pathname !== target) return r.continue();
      attempts.push(u.pathname);
      if (attempts.length === 1) return r.fulfill({ status: 503, body: "Synthetic initial fault" });
      if (attempts.length === 2) {
        await pauseSecond;
        if (lang === "en") return r.fulfill({ status: 503, body: "Synthetic repeated fault" });
      }
      return r.continue();
    });

    await page.goto(base + "/scenarios.html", { waitUntil: "domcontentloaded" });
    const list = page.locator("#scn-list");
    const retry = list.getByRole("button", { name: lang === "en" ? "Try loading again" : "重新加载", exact: true });
    const copy = lang === "en" ? /Could not load scenarios/ : /无法加载情景/;
    await list.getByRole("alert").waitFor();
    assert.match(await list.getByRole("alert").textContent(), copy);
    assert.ok(await page.evaluate(() => document.activeElement === document.body), "initial error must not steal focus");
    await retry.focus();
    const original = await retry.elementHandle();
    assert.ok(await original.evaluate(e => e === document.activeElement && e.matches(":focus-visible")));
    await Promise.all([
      page.waitForRequest(r => new URL(r.url()).pathname === target),
      page.keyboard.press("Enter")
    ]);
    assert.ok(await original.evaluate(e => e.isConnected && e === document.activeElement),
      "pending retry keeps the original focused button connected");
    assert.equal(await retry.getAttribute("aria-disabled"), "true");
    assert.equal(await list.getAttribute("data-catalog-state"), "loading");
    assert.match(await list.getByRole("status").textContent(), lang === "en" ? /Retrying scenario load/ : /正在重新加载情景/);
    await page.keyboard.press("Enter");
    let moved;
    if (lang === "zh") {
      // Test a real Tab away from Retry while the request is held open.
      await page.keyboard.press("Tab");
      moved = await page.evaluateHandle(() => document.activeElement);
      assert.ok(await moved.evaluate(e => e !== document.body && !e.closest("#scn-list")));
    }
    releaseSecond();
    if (lang === "en") {
      await list.getByRole("alert").waitFor();
      assert.match(await list.getByRole("alert").textContent(), copy);
      assert.equal(await retry.getAttribute("aria-disabled"), null);
      assert.ok(await original.evaluate(e => e.isConnected && e === document.activeElement),
        "repeat failure restores the same focused Retry button");
      assert.deepEqual(attempts, [target, target]);
      await page.keyboard.press("Enter");
    }
    const search = list.getByRole("searchbox");
    await search.waitFor();
    await list.locator("button[data-open]").first().waitFor();
    assert.equal(await list.getAttribute("data-catalog-state"), "ready");
    assert.equal(await retry.count(), 0);
    if (lang === "en") {
      assert.ok(await search.evaluate(e => e === document.activeElement && e.matches(":focus-visible")));
    } else {
      assert.ok(await moved.evaluate(e => e === document.activeElement && e.isConnected),
        "retry success must not steal focus after the person moves on");
    }
    assert.equal(await page.locator("html").getAttribute("lang"), lang);
    assert.equal(navigations, 1, "retry must not reload the document");
    assert.deepEqual(attempts, lang === "en" ? [target, target, target] : [target, target]);
    assert.deepEqual(errors, []);
    console.log("PASS scenario retry " + lang + ": keyboard focus, guarded activation and strict local bank.");
  } finally { releaseSecond(); await page.close(); }
}

async function initialDirectEntry(browser) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  try {
    await page.goto(base + "/scenarios.html?case=s001", { waitUntil: "domcontentloaded" });
    await page.locator("#pane-player:not([hidden]) #scn-title").waitFor();
    assert.ok(await page.evaluate(() => document.activeElement === document.body),
      "an initial direct case does not acquire focus without a user action");
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
    args: ["--no-sandbox"]
  });
  try {
    for (const lang of ["en", "zh"]) await retryCase(browser, lang);
    await initialDirectEntry(browser);
    console.log("PASS initial direct case: no auto-focus.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
