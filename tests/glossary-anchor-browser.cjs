"use strict";

const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const slug = "/glossary.html#g-obzornyy-osmotr";
const title = "Обзорный осмотр";
const testOffline = process.env.GLOSSARY_ANCHOR_OFFLINE !== "0";

const cases = [
  ["mobile normal", 390, "no-preference", "search"],
  ["mobile normal", 390, "no-preference", "bookmark"],
  ["mobile reduced", 390, "reduce", "search"],
  ["mobile reduced", 390, "reduce", "bookmark"],
  ["desktop normal", 1365, "no-preference", "search"],
  ["desktop reduced", 1365, "reduce", "search"]
];

async function run(browser, [label, width, reducedMotion, route], offline) {
  const context = await browser.newContext({
    serviceWorkers: offline ? "allow" : "block",
    viewport: { width, height: 844 },
    reducedMotion
  });
  const errors = [];
  const page = await context.newPage();
  page.on("pageerror", e => errors.push(e.message));
  try {
    if (offline) {
      await page.goto(base + "/index.html");
      await page.waitForFunction(() => navigator.serviceWorker.controller?.state === "activated");
      await context.setOffline(true);
    }
    const response = await page.goto(base + (route === "search" ? "/search.html" : slug));
    assert.ok(response?.ok(), "entry document must load");
    if (offline) {
      assert.ok(response.fromServiceWorker(), "entry document must load from the service worker");
      assert.equal(await page.evaluate(() => navigator.onLine), false);
    }
    if (route === "search") {
      for (const id of ["npa", "method", "alg", "faq", "pages"]) {
        await page.locator("#f-" + id).uncheck();
      }
      await page.locator("#site-q").fill("первичный осмотр");
      const link = page.getByRole("link", { name: title, exact: true })
        .and(page.locator('#site-results a[href="glossary.html#g-obzornyy-osmotr"]'));
      await Promise.all([page.waitForURL("**" + slug), link.press("Enter")]);
    }
    assert.equal(new URL(page.url()).hash, "#g-obzornyy-osmotr");
    const heading = page.locator("#g-obzornyy-osmotr").getByRole("heading", { name: title, exact: true });
    await heading.waitFor({ state: "attached" });
    // Do not call click(), focus(), or scrollIntoViewIfNeeded() on the target.
    // The test requires the browser's real navigation to position it.
    try {
      await page.waitForFunction(expected => {
        const h = document.querySelector("#g-obzornyy-osmotr h3");
        if (!h || h.innerText.trim() !== expected) return false;
        const range = document.createRange();
        range.selectNodeContents(h);
        const box = range.getBoundingClientRect();
        if (box.width <= 0 || box.height <= 0 || box.top < 0 || box.bottom > innerHeight) return false;
        const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
        return Boolean(hit && h.contains(hit));
      }, title, { timeout: 3500 });
    } catch (error) {
      const geometry = await heading.evaluate(h => {
        const rect = h.getBoundingClientRect();
        return { scrollY, top: Math.round(rect.top), bottom: Math.round(rect.bottom), height: innerHeight };
      });
      throw new Error("target loaded but was not positioned visibly: " + JSON.stringify(geometry), { cause: error });
    }
    assert.deepEqual(errors, [], "no page error on the journey");
    console.log("PASS " + label + " " + route + " " + (offline ? "offline" : "online"));
  } finally {
    await context.close();
  }
}

(async () => {
  const browser = await chromium.launch(process.env.CHROMIUM_PATH
    ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const failures = [];
  try {
    for (const offline of (testOffline ? [false, true] : [false])) {
      // Keep service-worker installations bounded; each case uses its own profile.
      for (let i = 0; i < cases.length; i += 2) {
        const batch = cases.slice(i, i + 2);
        const outcomes = await Promise.allSettled(batch.map(item => run(browser, item, offline)));
        outcomes.forEach((result, index) => {
          if (result.status !== "rejected") return;
          const item = batch[index];
          const failure = item[0] + " " + item[3] + " " + (offline ? "offline" : "online") +
            ": " + result.reason.message;
          failures.push(failure);
          console.error("FAIL " + failure);
        });
      }
    }
    assert.equal(failures.length, 0, failures.join("\n"));
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
