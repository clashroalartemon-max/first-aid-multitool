"use strict";

const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const origin = new URL(base).origin;

async function route(browser, fault) {
  const page = await browser.newPage({ locale: "ru-RU", viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  page.setDefaultTimeout(5000);
  let failedCore = 0, failedVersion = 0;
  try {
    await page.route("**/*", requestRoute => {
      const url = new URL(requestRoute.request().url());
      if (url.origin !== origin) return requestRoute.abort();
      if (fault && url.pathname.endsWith("/data/method-index.json")) {
        failedCore++;
        return requestRoute.fulfill({ status: 503, body: "Synthetic catalog unavailable" });
      }
      if (fault === "core+version" && url.pathname.endsWith("/data/reference-release.json")) {
        failedVersion++;
        return requestRoute.fulfill({ status: 503, body: "Synthetic version unavailable" });
      }
      return requestRoute.continue();
    });

    await page.goto(base + "/reference.html", { waitUntil: "domcontentloaded" });
    const status = page.locator("#reference-status");
    const version = page.locator("#reference-version");
    const review = page.locator("#reference-review");
    const search = page.locator("#reference-search");
    const type = page.locator("#reference-type");
    const typed = async text => { await search.focus(); await page.keyboard.type(text); };
    const reset = async () => { await page.keyboard.press("Control+a"); await page.keyboard.press("Backspace"); };
    const active = locator => locator.evaluate(el => el === document.activeElement && el.matches(":focus-visible"));

    if (!fault) {
      const versionLink = version.getByRole("link");
      await versionLink.waitFor();
      await type.focus();
      await page.keyboard.press("Tab");
      assert.ok(await active(versionLink), "Tab reaches visible reference version link");
      let reached = false;
      for (let i = 0; i < 30; i++) {
        await page.keyboard.press("Tab");
        reached = await review.evaluate(el => el.contains(document.activeElement) &&
          document.activeElement.matches('a[href^="https:"]:focus-visible'));
        if (reached) break;
      }
      assert.ok(reached, "review source links are reachable by Tab");
      await typed("zz-no-match");
      assert.match(await status.textContent(), /Найдено материалов: 0 из/);
      await reset();
      assert.equal(await search.inputValue(), "");
      assert.ok(await active(search), "reset retains search focus");
      assert.match(await status.textContent(), /Найдено материалов: [1-9]/);
      return;
    }

    const error = page.locator("#reference-catalog .notice.danger");
    await error.waitFor();
    assert.ok(failedCore > 0);
    const original = await status.textContent();
    assert.match(original, /Не удалось загрузить каталог/);
    await typed("x");
    await reset();
    assert.equal(await status.textContent(), original, "keyboard reset must not replace the load error");
    assert.ok(await active(search), "reset retains usable search focus");
    await page.keyboard.press("Tab");
    assert.ok(await active(type), "type select is still keyboard reachable");
    await page.keyboard.press("ArrowDown");
    assert.notEqual(await type.inputValue(), "all", "type selection actually changes");
    assert.equal(await status.textContent(), original, "type change must not replace the load error");
    assert.ok(await error.isVisible());
    assert.match(await review.textContent(), /Не удалось загрузить данные справочника/);
    if (fault === "core") {
      await version.getByRole("link").waitFor();
      assert.match(await version.textContent(), /Выпуск справочника/);
      assert.equal(failedVersion, 0);
    } else {
      await version.getByRole("status").waitFor();
      assert.match(await version.textContent(), /Версия справочника недоступна/);
      assert.ok(failedVersion > 0);
    }
    assert.doesNotMatch(await version.textContent(), /Загрузка версии/);
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
    args: ["--no-sandbox"]
  });
  try {
    for (const fault of [null, "core", "core+version"]) {
      await route(browser, fault);
      console.log("Reference catalog state: " + (fault || "healthy keyboard controls") + " passed.");
    }
  } finally { await browser.close(); }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
