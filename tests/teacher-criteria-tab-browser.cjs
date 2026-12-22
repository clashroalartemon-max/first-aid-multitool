"use strict";

const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const regionSelector = "#teacher-materials .pp-table-wrap[role=region]";

async function active(page) {
  return page.evaluate(selector => {
    const element = document.activeElement;
    const style = getComputedStyle(element);
    return {
      isRegion: element.matches(selector),
      tag: element.tagName,
      id: element.id,
      outline: style.outlineStyle,
      outlineWidth: parseFloat(style.outlineWidth),
      overflows: element.scrollWidth > element.clientWidth,
      scrollLeft: element.scrollLeft
    };
  }, regionSelector);
}

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
    args: ["--no-sandbox"]
  });
  try {
    const context = await browser.newContext({
      locale: "ru-RU", viewport: { width: 390, height: 844 }, serviceWorkers: "block"
    });
    try {
      const origin = new URL(base).origin;
      await context.route("**/*", route => new URL(route.request().url()).origin === origin
        ? route.continue() : route.abort());
      const page = await context.newPage();
      page.setDefaultTimeout(5000);
      await page.goto(base + "/teachers.html", { waitUntil: "domcontentloaded" });
      const trigger = page.getByRole("button").and(page.locator('[aria-controls="teacher-materials"]'));
      await trigger.waitFor();
      assert.equal(await trigger.getAttribute("aria-expanded"), "false");
      await trigger.focus();
      await page.keyboard.press("Enter");
      const region = page.locator(regionSelector);
      await region.waitFor({ state: "visible" });
      assert.equal(await trigger.getAttribute("aria-expanded"), "true");
      assert.equal(await region.locator("table").count(), 1);
      assert.ok(await region.locator("table th").count() > 0);

      let focus;
      for (let i = 0; i < 30; i++) {
        await page.keyboard.press("Tab");
        focus = await active(page);
        if (focus.isRegion) break;
      }
      assert.ok(focus?.isRegion, "Tab reaches the named scroll region");
      assert.ok(focus.outline !== "none" && focus.outlineWidth > 0, "region shows a focus outline");
      assert.ok(focus.overflows, "narrow viewport exercises horizontal overflow");

      await page.keyboard.press("ArrowRight");
      await page.waitForFunction(({ selector, initial }) => {
        const element = document.activeElement;
        return element.matches(selector) && element.scrollLeft > initial;
      }, { selector: regionSelector, initial: focus.scrollLeft }, { timeout: 2000 });

      await page.keyboard.press("Tab");
      const next = await active(page);
      assert.equal(next.id, "tp-test",
        `Expected next Tab to reach test selection, got ${next.tag}#${next.id || "(no id)"}`);
      await page.keyboard.press("Shift+Tab");
      const returned = await active(page);
      assert.ok(returned.isRegion, "Shift+Tab returns to the scroll region");
      assert.ok(returned.scrollLeft > focus.scrollLeft, "focus return retains the horizontal scroll position");
      console.log("Teacher criteria: keyboard entry, focus outline, horizontal scroll and direct Tab/Shift+Tab passed.");
    } finally { await context.close(); }
  } finally { await browser.close(); }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
