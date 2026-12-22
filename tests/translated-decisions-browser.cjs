"use strict";

const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");

async function verify(browser, lang) {
  const page = await browser.newPage({serviceWorkers:"block", viewport:{width:390,height:844}, reducedMotion:"reduce"});
  try {
    page.setDefaultTimeout(12000);
    await page.addInitScript(lang => localStorage.setItem("pp-lang", lang), lang);
    const folder = "../" + (lang === "ru" ? "" : lang + "/");
    const bank = require(folder + "scenarios/bank.json");
    for (const id of ["s043","s068","s089","r059","r146","r233","r320","r378"]) {
      // These five generated routes begin with the s068 decision.
      const source = id.startsWith("r") ? "s068" : id;
      const expected = bank.items.find(item => item.id === source).scenes.start.choices[0];
      await page.goto(base + "/scenarios.html?case=" + id);
      const choice = page.locator('#scn-choices [data-choice="0"]');
      await choice.waitFor();
      assert.ok((await choice.textContent()).includes(expected.text), lang + " " + id);
      await choice.click();
      await page.waitForFunction(text =>
        [...document.querySelectorAll("#scn-choices .scn-comment,#scn-choices .notice")]
          .some(el => el.textContent.includes(text)), expected.comment);
      if (id.startsWith("s"))
        assert.ok((await page.locator(".scn-review-why").allTextContents()).includes(expected.comment));
    }
    const quiz = "test-04-krovotecheniya.json";
    const questions = require(folder + "tests/" + quiz).questions;
    const q = questions.find(q => q.id === "q10");
    await page.goto(base + "/tests.html");
    await page.locator('[data-test="' + quiz + '"]').click();
    for (let i=0; i<questions.length; i++) {
      await page.locator("#q-next").waitFor();
      if (await page.locator("#q-input").count()) await page.fill("#q-input", "QA");
      else await page.locator(".q-opt input").first().check();
      await page.locator("#q-next").press("Enter");
    }
    const options = await page.locator(".review-item .rv-opt").allTextContents();
    assert.ok(options.some(text => text.includes(q.options[2]) && text.includes(q.explanations[2])), lang + " q10");
    console.log(lang, "8 rendered scenario decisions and the q10 answer/explanation pair passed");
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch();
  try {
    for (const lang of ["ru","en","zh"]) await verify(browser,lang);
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
