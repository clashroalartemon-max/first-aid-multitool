"use strict";

const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = (process.env.PWA_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const withTimeout = (promise, ms, label) => new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error(label + " (timeout " + ms + "ms)")), ms);
  Promise.resolve(promise).then(
    value => { clearTimeout(timer); resolve(value); },
    error => { clearTimeout(timer); reject(error); }
  );
});

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const context = await browser.newContext({ serviceWorkers: "allow", reducedMotion: "reduce" });
  const page = await context.newPage();
  const capture = require("./demo-screen.cjs")(page);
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
    console.log("PWA smoke: waiting for Service Worker activation");
    await withTimeout(
      page.evaluate(() => navigator.serviceWorker.ready.then(() => true)),
      30000,
      "Service Worker ready did not resolve"
    );
    console.log("PWA smoke: Service Worker activated");
    console.log("PWA smoke: reloading under active Service Worker");
    await page.reload({ waitUntil: "networkidle", timeout: 30000 });
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });

    const cacheState = await page.evaluate(async () => {
      const keys = await caches.keys();
      const cacheName = keys.find(key => key.startsWith("pp-v"));
      if (!cacheName) return { cacheName: null, entries: [] };
      const cache = await caches.open(cacheName);
      const required = ["./index.html", "./method.html", "./data/method-index.json", "./js/common.js", "./teachers.html", "./learner.html", "./css/workspaces.css", "./js/learner.js"];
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

    console.log("PWA smoke: checking cached assets before offline navigation");
    await context.setOffline(true);
    const offlineResponse = await page.goto(base + "/method.html", {
      waitUntil: "domcontentloaded",
      timeout: 30000
    });
    assert.ok(offlineResponse && offlineResponse.ok(), "Страница методички должна открываться из кэша без сети");
    await page.waitForLoadState("domcontentloaded");
    const offlineContent = await page.locator("body").innerText();
    assert.ok(offlineContent.trim().length > 100, "Офлайн-страница должна содержать учебный материал");
    console.log("PWA smoke: offline method page rendered from cache");

    await page.goto(base + "/search.html?q=" + encodeURIComponent("турникет"));
    const route = page.locator('.study-links a[href="scenarios.html?case=k06"]');
    await route.waitFor();
    await route.click();
    await page.locator("[data-choice]").first().waitFor();
    await page.waitForFunction(() => document.querySelector("#scn-stage img")?.naturalWidth > 0);
    await page.goto(base + "/tests.html?mix=ffff-2-32-0");
    await page.locator("#generate").click();
    await page.locator(".q-text").waitFor();
    assert.match(await page.locator(".q-count").innerText(), /32/);
    await page.goto(base + "/tests.html?set=4");
    await page.locator(".q-text").waitFor();
    await page.goto(base + "/method.html#m10");
    await page.getByText(/MED-CLIN-001/).first().waitFor();
    assert.ok(!(await page.locator("body").innerText()).includes("1–1,5 литра"));
    await page.setViewportSize({width: 360, height: 800});
    await page.goto(base + "/reference.html");
    await page.locator("#reference-version").getByText("Требуется экспертная проверка").waitFor();
    assert.equal(await page.locator("#reference-review article").count(), 3, "all three unresolved legal/clinical conflicts must be visible");
    assert.doesNotMatch(await page.locator("#reference-review").innerText(), /1–1,5 литра/);
    await capture("release", "#reference-version");
    await capture("review", "#reference-review article");
    await page.fill("#reference-search", "жгут");
    assert.ok(await page.locator("#reference-catalog article").count() > 0);
    await capture("catalog", "#reference-status");
    await page.goto(base + "/progress.html");
    await page.locator("#pp-consent-toggle").press("Space");
    await page.evaluate(() => {
      document.dispatchEvent(new CustomEvent("pp:scenario-complete", {detail: {
        id:"s031", topic:"bleed", level:2, correct:1, total:2, elapsedSeconds:12, completedAt:Date.now(), decisions:[]
      }}));
    });
    await page.reload();
    assert.equal(await page.evaluate(() => window.PP_ADAPTIVE.summary()[0]?.score), 50);
    await capture("adaptive", "#pp-adaptive-root");
    await capture("consent", "#pp-consent-toggle");
    page.once("dialog", dialog => dialog.accept());
    await page.locator("#pp-consent-toggle").press("Space");
    await page.reload();
    assert.equal(await page.evaluate(() => window.PP_ADAPTIVE.snapshot().length), 0);
    await capture("removed", "#pp-adaptive-root");
    for (const key of ["pp-progress-v1", "pp-adaptive-learning-v1"]) {
      assert.equal(await page.evaluate(k => localStorage.getItem(k), key), null);
    }
    await page.goto(base + "/teachers.html");
    await page.selectOption("#pc-jump", "tp-question-bank");
    const questions = page.locator("[data-qb-select]");
    await questions.first().waitFor();
    assert.equal(await questions.count(), 200);
    await questions.first().check();
    await page.locator('[data-qb-select="test-01-obiazannosti.json::q10"]').check();
    await page.fill("#qb-title", "DEMO");
    await capture("selection", "#qb-title");
    await page.click("#qb-save");
    await page.locator("[data-qb-load]").waitFor();
    await page.reload();
    await page.selectOption("#pc-jump", "tp-question-bank");
    await page.click("[data-qb-load]");
    assert.equal(await page.locator("[data-qb-select]:checked").count(), 2);
    const [download] = await Promise.all([page.waitForEvent("download"), page.click("#qb-export")]);
    const file = await download.path();
    const pack = JSON.parse(require("node:fs").readFileSync(file, "utf8"));
    assert.equal(pack.questions.length, 2);
    assert.equal(pack.questions[1].question.type, "input");
    await page.click("[data-qb-delete]");
    await page.setInputFiles("#qb-import-file", {name:"invalid.json", mimeType:"application/json", buffer:Buffer.from("{")});
    await page.locator('#qb-status[data-state="error"]').waitFor();
    assert.equal(await page.locator("[data-qb-load]").count(), 0);
    await page.setInputFiles("#qb-import-file", file);
    await page.locator("[data-qb-load]").waitFor();
    await capture("import", "[data-qb-load]");
    await page.click("[data-qb-delete]");
    const heading = await page.evaluate(async () => {
      const dict = await (await fetch("./js/i18n-zh.json?v=9.73")).json();
      return dict["Справочник"];
    });
    assert.equal(heading, "急救手册");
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
