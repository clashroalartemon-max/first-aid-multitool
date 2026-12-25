"use strict";

const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const noHit = "qxvzzqf987654zz <probe>&";
const filters = ["npa", "method", "alg", "gloss", "faq", "pages", "scn"];
const expected = {
  ru: { label: "Поисковый запрос", empty: "Введите не менее двух символов.", noFilters: "Выберите хотя бы один раздел.",
    zero: "Найдено: 0.", working: "первая помощь", short: "я",
    guidance: "По запросу «" + noHit + "» ничего не найдено. Попробуйте изменить формулировку или проверьте написание." },
  en: { label: "Search query", empty: "Type at least two characters.", noFilters: "Select at least one category.",
    zero: "Found: 0.", working: "first aid", short: "x",
    guidance: "Nothing found for “" + noHit + "”. Try different wording or check the spelling." },
  zh: { label: "搜索查询", empty: "输入至少两个字符。", noFilters: "请选择至少一个类别。",
    zero: "发现：0。", working: "急救", short: "急",
    guidance: "未找到与“" + noHit + "”匹配的结果。请更换搜索词或检查拼写。" }
};

async function run(browser, lang) {
  const ui = expected[lang];
  const context = await browser.newContext({ serviceWorkers: "block", viewport: { width: 390, height: 844 } });
  await context.addInitScript(saved => localStorage.setItem("pp-lang", saved), lang);
  const errors = [];
  const page = await context.newPage();
  page.on("pageerror", e => errors.push(e.message));
  try {
    assert.ok((await page.goto(base + "/search.html"))?.ok());
    await page.waitForFunction(value => document.documentElement.lang === value, lang);
    const query = page.getByRole("searchbox", { name: ui.label, exact: true });
    const status = page.locator("#site-status");
    const results = page.locator("#site-results");
    const visibleBody = results.locator(".notice p").first();

    const assertStatus = async text => {
      await page.waitForFunction(value => document.querySelector("#site-status")?.textContent.trim() === value, text,
        { timeout: 5000 });
      assert.equal(await status.getAttribute("aria-live"), "polite");
    };
    const assertZeroState = async () => {
      await assertStatus(ui.zero);
      try {
        await page.waitForFunction(value => document.querySelector("#site-results .notice p")?.textContent.trim() === value, ui.guidance,
          { timeout: 3000 });
      } catch (error) {
        throw new Error("wrong no-results guidance: " + JSON.stringify(await visibleBody.innerText()), { cause: error });
      }
      assert.equal(await visibleBody.innerText(), ui.guidance);
      assert.equal(await results.locator("probe").count(), 0, "angle brackets in the query must remain plain text");
      assert.equal(await results.locator(".search-hit-block").count(), 0, "no stale result cards");
      assert.equal(await query.inputValue(), noHit, "the zero state must preserve the query");
    };

    await query.waitFor();
    await assertStatus(ui.empty);
    await query.fill(ui.working);
    await results.locator(".search-hit-block").first().waitFor({ timeout: 15000 });
    await query.fill(noHit);
    await assertZeroState();

    for (const id of filters) await page.locator("#f-" + id).uncheck();
    await assertStatus(ui.noFilters);
    assert.equal(await results.locator(":scope > *").count(), 0);
    for (const id of filters) await page.locator("#f-" + id).check();
    await assertZeroState();

    await query.fill("");
    await assertStatus(ui.empty);
    assert.equal(await results.locator(":scope > *").count(), 0);
    await query.fill(ui.short);
    await assertStatus(ui.empty);
    assert.equal(await results.locator(":scope > *").count(), 0);
    assert.equal(await query.getAttribute("maxlength"), "120");
    assert.deepEqual(errors, []);
    console.log("PASS " + lang + " labeled search, positive result, escaped no-hit guidance, filters, clear and short query");
  } finally {
    await context.close();
  }
}

(async () => {
  const browser = await chromium.launch(process.env.CHROMIUM_PATH
    ? { executablePath: process.env.CHROMIUM_PATH } : {});
  try {
    const locales = Object.keys(expected);
    const outcomes = await Promise.allSettled(locales.map(lang => run(browser, lang)));
    let failures = 0;
    outcomes.forEach((result, index) => {
      if (result.status !== "rejected") return;
      failures++;
      console.error("FAIL " + locales[index] + " " + result.reason.message);
    });
    assert.equal(failures, 0);
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
