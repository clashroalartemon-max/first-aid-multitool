"use strict";
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const addresses = [
  "https://clashroalartemon-max.github.io/first-aid-multitool/",
  "https://first-aid-multitool-106269959007.europe-west1.run.app/"
];

async function check(browser, width, lang, heading, motion) {
  const page = await browser.newPage({viewport: {width, height: 800}, hasTouch: width <= 1020, reducedMotion: motion, serviceWorkers: "block"});
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.addInitScript(locale => {
    localStorage.setItem("pp-lang", locale);
    localStorage.setItem("pp-splash", "0");
  }, lang);
  const view = async route => {
    await page.goto(base + "/" + route + ".html");
    await page.waitForFunction(locale => document.documentElement.lang === locale, lang);
    await page.evaluate(() => document.fonts.ready);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), route);
  };
  try {
    await view("index");
    assert.equal(await page.locator(".footer-sites h3").innerText(), heading);
    assert.deepEqual(await page.locator(".footer-qr-card").evaluateAll(cards => cards.map(c => c.href)), addresses);
    assert.equal(await page.locator(".footer-qr-card svg").count(), 2);
    const keys = page.locator(".atlas-cover .key-3d");
    assert.ok(await keys.evaluateAll(els => els.length === 4 && els.every(e => { const s = getComputedStyle(e); return s.boxShadow === "none" && s.borderTopWidth === "1px"; })));
    const root = page.locator(".nav-toggle");
    const compact = width <= 1020;
    if (compact) {
      await root.focus();
      await page.keyboard.press("Enter");
      assert.equal(await root.getAttribute("aria-expanded"), "true");
    }
    const group = page.locator("#main-nav .atlas-group").first();
    const trigger = group.locator("summary");
    // Check native activation before the next task can deliver a toggle event.
    // The animation must never leave the first destination inert.
    assert.ok(await group.evaluate(async details => {
      const summary = details.querySelector("summary");
      const link = details.querySelector("a");
      summary.focus();
      summary.click();
      await Promise.resolve();
      link.focus();
      const ready = document.activeElement === link && summary.getAttribute("aria-expanded") === "true";
      summary.focus();
      summary.click();
      await Promise.resolve();
      return ready && summary.getAttribute("aria-expanded") === "false";
    }), "The first menu link must accept focus immediately");
    await trigger.focus();
    await page.keyboard.press("ArrowDown");
    assert.equal(await trigger.getAttribute("aria-expanded"), "true");
    assert.ok(await group.locator("a").first().evaluate(e => document.activeElement === e));
    // Keyboard focus must be immediately visible, without waiting for the
    // decorative pointer cascade. Keep both requirements independent.
    // The entrance now uses a keyframe animation. Only the hover colour
    // uses a transition, which must stay responsive during the cascade.
    const destinations = () => group.locator("a").evaluateAll(els => els.map(e => {
      const style = getComputedStyle(e);
      return {
        animation:style.animationName, delay:parseFloat(style.animationDelay),
        duration:parseFloat(style.animationDuration), opacity:style.opacity,
        transitionDelay:parseFloat(style.transitionDelay)
      };
    }));
    const immediate = item => item.animation === "none" && item.opacity === "1" &&
      item.transitionDelay === 0 && item.delay === 0;
    assert.ok((await destinations()).every(immediate), "Keyboard reveals all destinations immediately");
    assert.ok(await group.locator("a").first().evaluate(e => {
      const r = e.getBoundingClientRect();
      const hit = document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
      return e === document.activeElement && e.matches(":focus-visible") &&
        getComputedStyle(e).opacity === "1" && getComputedStyle(e.parentElement).opacity === "1" && e.contains(hit);
    }), "Focused destination is actually painted and hit-testable");
    await page.keyboard.press("Escape");
    assert.ok(await trigger.evaluate(e => document.activeElement === e && !e.parentElement.open));
    if (compact) await trigger.tap();
    else await trigger.click();
    assert.equal(await trigger.getAttribute("aria-expanded"), "true");
    const links = await destinations();
    assert.ok(links.length >= 2, "Need at least two destinations to check the cascade");
    if (motion === "reduce") assert.ok(links.every(immediate), "Reduced motion reveals all links at once");
    else assert.ok(links.every((item,i) => item.animation === "pp-flow-line" && item.duration > 0 &&
      item.transitionDelay === 0 && item.delay > (i ? links[i - 1].delay : 0)),
      "Touch and mouse stagger the entrance of each link without delaying hover");
    await page.keyboard.press("Escape");
    assert.ok(await trigger.evaluate(e => document.activeElement === e && !e.parentElement.open));
    if (compact) {
      await page.keyboard.press("Escape");
      assert.ok(await root.evaluate(e => document.activeElement === e && e.getAttribute("aria-expanded") === "false"));
      await page.keyboard.press("Enter");
      await page.locator(".nav-backdrop").click({position:{x:4,y:200}});
      assert.equal(await root.getAttribute("aria-expanded"), "false");
      await page.locator(".footer-sites").evaluate(e => e.scrollIntoView());
      await page.locator(".topbar #to-top.show").waitFor();
    }
    await view("search");
    const sizes = await page.locator(".search-precision input").evaluateAll(els => els.map(e => [e.offsetWidth, e.offsetHeight]));
    assert.equal(sizes.length, 4);
    assert.ok(sizes.every(([w,h]) => w === h && w >= 16));
    await view("alg");
    await page.locator("#tab-steps").click();
    await page.locator("#step-progress .step-dot").first().waitFor();
    const centers = await page.locator("#step-progress .step-dot").evaluateAll(els => els.map(e => {
      const r = e.getBoundingClientRect();
      return Math.round(r.y + r.height/2);
    }));
    assert.ok(centers.length > 1 && Math.max(...centers) - Math.min(...centers) <= 1);
    await view("scenarios");
    await page.locator('[data-sort="topic"]').click();
    assert.equal(await page.locator('[data-sort="topic"]').getAttribute("aria-pressed"), "true");
    await page.goto(base + "/scenarios.html?learnerAssignment=1");
    await page.locator('#scn-list[data-catalog-state="ready"] [data-sort]').first().waitFor();
    await page.evaluate(() => {document.documentElement.lang = document.documentElement.lang;});
    const recover = page.locator('#scn-list .notice a[href="learner.html"]');
    await recover.waitFor();
    await page.locator('[data-sort="topic"]').click();
    assert.equal(await recover.count(), 1);
    assert.deepEqual(errors, []);
    console.log("PASS", width, lang, motion);
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({args:["--no-sandbox"]});
  try {
    await check(browser, 393, "ru", "Сайты проекта", "no-preference");
    await check(browser, 320, "en", "Project websites", "reduce");
    await check(browser, 1280, "zh", "项目网站", "no-preference");
  } finally { await browser.close(); }
})().catch(err => {console.error(err); process.exitCode = 1;});
