"use strict";

const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = (process.env.PWA_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const context = await browser.newContext({ serviceWorkers: "allow" });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.stack || error.message));

  try {
    const response = await page.goto(base + "/index.html", { waitUntil: "networkidle", timeout: 45000 });
    assert.ok(response && response.ok(), "Главная страница должна открываться до установки PWA");

    await page.waitForFunction(async () => {
      if (!("serviceWorker" in navigator)) return false;
      const registrations = await navigator.serviceWorker.getRegistrations();
      return registrations.some(registration => registration.active);
    }, null, { timeout: 60000 });
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });

    const cacheState = await page.evaluate(async () => {
      const keys = await caches.keys();
      const cacheName = keys.find(key => key.startsWith("pp-v"));
      if (!cacheName) return { cacheName: null, entries: [] };
      const cache = await caches.open(cacheName);
      const required = ["./index.html", "./method.html", "./data/method-index.json", "./js/common.js"];
      const entries = await Promise.all(required.map(async path => ({
        path,
        cached: !!(await cache.match(new URL(path, location.href).href))
      })));
      return { cacheName, entries };
    });
    assert.ok(cacheState.cacheName, "Service Worker должен создать версионный офлайн-кэш");
    for (const entry of cacheState.entries) {
      assert.ok(entry.cached, "Обязательный офлайн-ресурс отсутствует в кэше: " + entry.path);
    }

    await context.setOffline(true);
    const offlineResponse = await page.goto(base + "/method.html", {
      waitUntil: "domcontentloaded",
      timeout: 30000
    });
    assert.ok(offlineResponse && offlineResponse.ok(), "Страница методички должна открываться из кэша без сети");
    await page.waitForLoadState("domcontentloaded");
    const offlineContent = await page.locator("body").innerText();
    assert.ok(offlineContent.trim().length > 100, "Офлайн-страница должна содержать учебный материал");

    await page.goto(base + "/search.html?q=" + encodeURIComponent("турникет"));
    const route = page.locator('.study-links a[href="scenarios.html?case=k06"]');
    await route.waitFor();
    await route.click();
    await page.locator("[data-choice]").first().waitFor();
    await page.waitForFunction(() => document.querySelector("#scn-stage img")?.naturalWidth > 0);
    await page.goto(base + "/tests.html?set=4");
    await page.locator(".q-text").waitFor();
    await page.goto(base + "/method.html#m10");
    await page.getByText(/MED-CLIN-001/).first().waitFor();
    assert.ok(!(await page.locator("body").innerText()).includes("1–1,5 литра"));
    await context.setOffline(false);
    assert.deepEqual(pageErrors, [], "PWA не должна вызывать необработанные ошибки JavaScript");
    console.log("PWA offline smoke passed: service worker active, core assets cached, method page opens offline.");
  } finally {
    await context.close();
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
