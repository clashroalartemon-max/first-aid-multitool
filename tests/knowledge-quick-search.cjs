"use strict";

const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const titles = {ru:"Полевые и удалённые условия", en:"Field and remote settings", zh:"野外及偏远环境"};
const source = "European Resuscitation Council Guidelines 2025";

(async () => {
  const browser = await chromium.launch({headless:true,args:["--no-sandbox"]});
  async function search(page, query, result, destination, id) {
    await page.goto(base + "/index.html");
    if (await page.locator(".atlas-search").isVisible()) await page.locator(".atlas-search").click();
    else await page.keyboard.press("Control+k");
    const input = page.locator("#cmdk-input");
    await input.fill(query);
    const option = page.locator("#cmdk-list [role='option'][aria-selected='true']");
    await option.getByText(result,{exact:true}).waitFor();
    await Promise.all([page.waitForURL(base + "/" + destination),input.press("Enter")]);
    if (id) {
      await page.waitForFunction(id => document.activeElement?.id === id, id);
      assert.equal(await page.locator("#" + id).count(), 1);
    }
  }
  try {
    for (const [locale, width] of [["ru",1365],["en",1365],["zh",390]]) {
      const context = await browser.newContext({serviceWorkers:"block", viewport:{width,height:900}});
      await context.addInitScript(locale => localStorage.setItem("pp-lang",locale),locale);
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror",error => errors.push(error.message));
      await search(page, titles[locale], titles[locale], "special-conditions.html#track-field", "track-field");
      await search(page, source, source, "international.html#source-ERC-2025","source-ERC-2025");
      assert.deepEqual(errors,[]);
      if (locale === "en") {
        let failures = 0;
        await page.route("**/en/data/special-conditions.json", r => {
          failures++;
          return r.fulfill({status:503,body:"fixture unavailable"});
        });
        await search(page, source, source, "international.html#source-ERC-2025","source-ERC-2025");
        await search(page, "First aid in special conditions","First aid in special conditions","special-conditions.html");
        await page.goto(base + "/index.html");
        await page.keyboard.press("Control+k");
        await page.locator("#cmdk-input").fill(source);
        await page.getByRole("option").filter({hasText:source}).first().waitFor();
        await page.locator(".cmdk-close").click();
        await page.unroute("**/en/data/special-conditions.json");
        await page.keyboard.press("Control+k");
        await page.locator("#cmdk-input").fill(titles.en);
        await page.getByRole("option").filter({hasText:titles.en}).first().waitFor();
        assert.ok(failures > 0,"Test must exercise the independent catalogue load failure");
      }
      await context.close();
    }
    console.log("Atlas knowledge search passed: both catalogues in RU/EN/ZH, keyboard focus and unaffected results under partial failure.");
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
