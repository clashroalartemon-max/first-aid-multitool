"use strict";
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");

async function exercise(browser) {
  const page = await browser.newPage({
    viewport: {width:393, height:816}, isMobile:true, hasTouch:true,
    serviceWorkers:"block", reducedMotion:"no-preference"
  });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.setDefaultTimeout(15000);
  await page.addInitScript(() => {
    localStorage.setItem("pp-lang", "ru");
    window.addEventListener("pagereveal", e => {
      if (e.viewTransition) {
        window.ppNavigation = e.viewTransition.finished.catch(() => {});
      }
    });
  });
  const style = (selector, property) =>
    page.locator(selector).first().evaluate((el, name) => getComputedStyle(el)[name], property);
  const tap = selector => page.locator(selector).tap();
  const attr = (selector, name) => page.locator(selector).getAttribute(name);
  const visible = selector => page.locator(selector).first().waitFor({state:"visible"});
  const appearance = "[data-style-btn]", motion = "[data-motion-toggle]";
  const open = async () => {
    await tap(appearance);
    await visible(".pp-style-panel");
    assert.ok(await page.locator(".pp-style-panel").evaluate(p => p.scrollWidth <= p.clientWidth + 1));
  };
  const nav = async route => {
    await tap('.tabbar a[href="' + route + '.html"]');
    await page.waitForURL("**/" + route + ".html");
    await visible(".pp-tab-indicator");
    await page.evaluate(() => window.ppNavigation);
    assert.equal(await attr(".tabbar .is-current", "href"), route + ".html");
    assert.equal(await page.locator(".pp-splash,html.pp-splash-pending").count(), 0);
    assert.equal(await style("main","opacity"), "1");
  };
  try {
    // Landing on a section should never put the branding in front of it.
    await page.goto(base + "/search.html");
    assert.equal(await page.locator(".pp-splash,html.pp-splash-pending").count(), 0);
    assert.deepEqual(await page.evaluate(() => Object.keys(sessionStorage)), []);
    await nav("index");
    assert.deepEqual(await page.evaluate(() => Object.keys(sessionStorage)), []);
    if (await page.evaluate(() => CSS.supports("view-transition-name: pp-tabs"))) {
      assert.equal(await style(".pp-tab-indicator","viewTransitionName"), "pp-indicator");
    }
    await tap(".atlas-search");
    assert.equal(await style(".cmdk-panel","animationName"), "pp-surface-in");
    await page.keyboard.press("Escape");
    await open();
    assert.equal(await attr(motion,"aria-checked"), "true");
    assert.equal(await style(".pp-style-panel","animationName"), "pp-surface-in");
    await tap(motion);
    assert.equal(await attr(motion,"aria-checked"), "false");
    assert.equal(await style("html","scrollBehavior"), "auto");
    assert.ok(await page.locator("[data-splash-toggle]").isDisabled());
    await page.keyboard.press("Escape");
    assert.ok(await page.locator(appearance).evaluate(e => document.activeElement === e));
    await nav("progress");
    assert.equal(await attr("html","data-motion"), "off");
    assert.equal(await style(".tabbar a svg", "transitionDuration"), "0s");
    await open();
    await tap("[data-style-reset]");
    assert.equal(await attr(motion, "aria-checked"), "true");
    assert.equal(await page.evaluate(() => localStorage.getItem("pp-motion")), null);
    await page.emulateMedia({reducedMotion:"reduce"});
    await page.waitForFunction(() => document.querySelector("[data-motion-toggle]").disabled);
    assert.equal(await attr(motion,"aria-checked"), "false");
    assert.equal(await style(".tabbar a svg", "transitionDuration"), "0s");
    await page.emulateMedia({reducedMotion:"no-preference"});
    await page.waitForFunction(() => document.querySelector("[data-motion-toggle]").getAttribute("aria-checked") === "true");
    await page.keyboard.press("Escape");

    await page.goto(base + "/alg.html");
    await page.waitForFunction(() => !document.getElementById("alg-reset").disabled);
    await tap("#tab-steps");
    await visible(".step-dot.current");
    assert.equal(await style("#step-card .step-node","animationName"), "pp-reveal");
    const dot = await page.locator(".step-dot.current").elementHandle();
    await tap("#step-card [data-ans='0']");
    assert.ok(await dot.evaluate(el => el.isConnected && el.classList.contains("done")));
    assert.equal(await page.locator(".step-dot.current").count(), 1);
    // A rapid sequence must leave a single, interactive tab.
    await page.evaluate(() => {
      for (const id of ["tab-states", "tab-steps", "tab-scheme", "tab-steps"]) document.getElementById(id).click();
    });
    assert.equal(await attr('[role="tab"][aria-selected="true"]', "id"), "tab-steps");
    await visible("#step-card .step-answer");

    await page.goto(base + "/tests.html");
    await tap("#quick-practice");
    await visible(".q-text");
    for (let n = 1; n <= 2; n++) {
      if (await page.locator("#q-input").isVisible()) await page.fill("#q-input", "1");
      else await page.locator(".q-opt").first().tap();
      await tap("#q-next");
      await visible("#feedback:not(:empty)");
      assert.equal(await style("#feedback","animationName"), "pp-reveal");
      await tap("#q-next");
      const meter = await page.locator("#pane-quiz .bar > i").evaluate(i => [
        getComputedStyle(i).animationName, Number(i.style.getPropertyValue("--pp-from")),
        Number(i.style.getPropertyValue("--pp-to")), i.style.width
      ]);
      assert.deepEqual(meter, ["pp-meter", (n-1)/5, n/5, n*20 + "%"]);
    }
    assert.deepEqual(errors, []);
    console.log("PASS mobile navigation, settings, reduced motion, rapid tab switches and quiz progress");
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({headless:true, args:["--no-sandbox"], executablePath:process.env.CHROMIUM_EXECUTABLE_PATH || undefined});
  try { await exercise(browser); } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
