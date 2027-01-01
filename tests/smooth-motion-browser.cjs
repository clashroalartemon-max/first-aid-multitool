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

async function exerciseFlat(browser, width) {
  const page = await browser.newPage({viewport:{width,height:844},serviceWorkers:"block",
    isMobile:width < 1021,hasTouch:width < 1021,reducedMotion:"no-preference"});
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  try {
    await page.addInitScript(() => localStorage.setItem("pp-splash","0"));
    await page.goto(base + "/index.html");
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(document.getAnimations().filter(a => a.effect.getTiming().iterations === 1)
        .map(a => a.finished.catch(() => {})));
    });
    const actions = page.locator(".atlas-cover .pp-actions .btn");
    assert.equal(await actions.count(),4);
    assert.ok(await actions.evaluateAll(nodes => nodes.every(node => {
      const css = getComputedStyle(node);
      return css.backgroundImage === "none" && css.boxShadow === "none" && css.transform === "none";
    })));
    if(width < 1021) await page.locator(".nav-toggle").click();
    await page.locator("#main-nav summary").first().click();
    const menu = page.locator("#main-nav details[open] > div").first();
    assert.ok(await menu.isVisible());
    assert.ok(await menu.evaluate(panel => {
      const sample = document.createElement("span");
      sample.style.backgroundColor = "var(--v2-panel)";
      panel.append(sample);
      const css = getComputedStyle(panel);
      const flat = css.backgroundColor === getComputedStyle(sample).backgroundColor &&
        css.clipPath === "none" && css.boxShadow === "none" && css.backgroundImage === "none";
      sample.remove();
      return flat;
    }));
    assert.deepEqual(errors,[]);
    console.log("PASS flat controls and theme menu at " + width);
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({headless:true, args:["--no-sandbox"], executablePath:process.env.CHROMIUM_EXECUTABLE_PATH || undefined});
  try {
    await exercise(browser);
    for (const width of [390,1365]) await exerciseFlat(browser,width);
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
