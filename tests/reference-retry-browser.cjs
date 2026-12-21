"use strict";

const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const origin = new URL(base).origin;

async function retryCase(browser, lang) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  page.setDefaultTimeout(7500);
  const reviewFault = lang === "zh";
  const core = "/data/method-index.json", review = "/data/medical-review.json";
  const release = "/data/reference-release.json";
  const cataloguePath = new URL(base + "/" + lang + core).pathname;
  const reviewPath = new URL(base + "/" + lang + review).pathname;
  const releasePath = new URL(base + release).pathname;
  const attempts = [], errors = [];
  let releaseCount = 0, reviewCount = 0, ruFallbacks = 0, navigations = 0;
  let unblock;
  const hold = new Promise(resolve => { unblock = resolve; });
  page.on("pageerror", error => errors.push(error.message));
  page.on("framenavigated", frame => { if (frame === page.mainFrame()) navigations++; });
  try {
    await page.addInitScript(locale => localStorage.setItem("pp-lang", locale), lang);
    await page.route("**/*", async r => {
      const u = new URL(r.request().url());
      if (u.origin !== origin) return r.abort();
      if (u.pathname === new URL(base + core).pathname || u.pathname === new URL(base + review).pathname) ruFallbacks++;
      if (u.pathname === releasePath) releaseCount++;
      if (u.pathname === reviewPath) {
        reviewCount++;
        if (reviewFault) return r.fulfill({ status: 503, body: "Synthetic review unavailable" });
      }
      if (u.pathname === cataloguePath) {
        attempts.push(u.pathname);
        if (attempts.length === 1) return r.fulfill({ status: 503, body: "Synthetic core unavailable" });
        if (attempts.length === 2) await hold;
      }
      return r.continue();
    });

    await page.goto(base + "/reference.html", { waitUntil: "domcontentloaded" });
    const retry = page.getByRole("button", { name: lang === "en" ? "Retry catalogue load" : "重试加载目录", exact: true });
    const status = page.locator("#reference-status"), catalogue = page.locator("#reference-catalog");
    const version = page.locator("#reference-version"), reviewBox = page.locator("#reference-review");
    const error = catalogue.locator(".notice.danger");
    await error.waitFor();
    assert.match(await status.textContent(), lang === "en" ? /Could not load the catalogue/ : /无法加载目录/);
    await retry.waitFor();
    assert.equal(await retry.getAttribute("aria-controls"), "reference-catalog");
    const search = page.locator("#reference-search"), type = page.locator("#reference-type");
    const query = "no-match-qa-918";
    await search.fill(query);
    await type.selectOption("term");
    assert.ok(await error.isVisible());
    await version.getByRole("link").waitFor();
    await (reviewFault ? reviewBox.getByRole("note") : reviewBox.getByRole("heading", { level: 2 })).waitFor();
    const metadata = await page.evaluateHandle(() => ({
      version: document.getElementById("reference-version").firstElementChild,
      review: document.getElementById("reference-review").firstElementChild
    }));

    await type.focus();
    await page.keyboard.press("Tab");
    assert.ok(await retry.evaluate(e => e === document.activeElement && e.matches(":focus-visible")));
    await Promise.all([
      page.waitForRequest(r => new URL(r.url()).pathname === cataloguePath),
      page.keyboard.press("Enter")
    ]);
    assert.equal(await retry.getAttribute("aria-disabled"), "true");
    assert.equal(await catalogue.getAttribute("aria-busy"), "true");
    assert.match(await status.textContent(), lang === "en" ? /Retrying catalogue/ : /正在重试加载/);
    assert.ok(await retry.evaluate(e => e === document.activeElement), "pending retry keeps keyboard focus");
    await page.keyboard.press("Enter");
    if (lang === "zh") {
      // Deliberately move on while the request is held; completion must not steal focus.
      await page.keyboard.press("Tab");
      assert.ok(await version.getByRole("link").evaluate(e => e === document.activeElement));
    }
    unblock();
    await retry.waitFor({ state: "hidden" });
    assert.equal(await catalogue.getAttribute("aria-busy"), null);
    assert.equal(await error.isVisible(), false);
    assert.equal(await search.inputValue(), query);
    assert.equal(await type.inputValue(), "term");
    assert.match(await status.textContent(), lang === "en" ? /Materials found: 0 of [1-9]/ : /找到 0 项资料（共 [1-9]/);
    const expectedFocus = lang === "en" ? search : version.getByRole("link");
    assert.ok(await expectedFocus.evaluate(e => e === document.activeElement));
    assert.ok(await page.evaluate(before => before.version === document.getElementById("reference-version").firstElementChild &&
      before.review === document.getElementById("reference-review").firstElementChild, metadata),
      "retry leaves the independently loaded metadata and review nodes in place");
    assert.equal(await page.locator("html").getAttribute("lang"), lang);
    assert.equal(navigations, 1, "retry must not reload the document");
    assert.deepEqual(attempts, [cataloguePath, cataloguePath], "no duplicate or fallback core fetch");
    assert.equal(ruFallbacks, 0);
    assert.equal(reviewCount, 1);
    assert.equal(releaseCount, 1);
    assert.deepEqual(errors, []);
    console.log("PASS reference retry " + lang + ": keyboard, retained filters, independent metadata, same document.");
  } finally { unblock(); await page.close(); }
}

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
    args: ["--no-sandbox"]
  });
  try {
    for (const lang of ["en", "zh"]) await retryCase(browser, lang);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
