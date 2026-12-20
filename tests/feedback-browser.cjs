"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const { chromium } = require("playwright");
const base = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const route = "/feedback.html?utm_source=NO_QUERY_IN_DRAFT#NO_FRAGMENT_IN_DRAFT";
const suppress = /NO_QUERY_IN_DRAFT|NO_FRAGMENT_IN_DRAFT|NO_AGENT_IN_DRAFT|https?:\/\/|(?:^|\s)4\.7(?:\s|$)/;
const label = "Synthetic contest rehearsal only";

(async () => {
  const b = await chromium.launch({headless:true,args:["--no-sandbox"]});
  try {
    for (const locale of ["ru","en","zh"]) {
      const c = await b.newContext({serviceWorkers:"block", userAgent:"NO_AGENT_IN_DRAFT", acceptDownloads:true,
        permissions:["clipboard-read","clipboard-write"]});
      await c.addInitScript(locale => localStorage.setItem("pp-lang",locale),locale);
      const page = await c.newPage();
      const unexpected = [];
      page.on("pageerror",error => unexpected.push(error.message));
      let outgoing = 0;
      page.on("request", r => {
        if (!r.url().startsWith(base + "/") || r.method() !== "GET") outgoing++;
      });
      assert.ok((await page.goto(base + route))?.ok());
      await page.waitForFunction(locale => document.documentElement.lang === locale, locale);
      await page.locator("#fb-what").fill(label + ": error");
      await page.locator("#fb-expected").fill("Expected demo-only result");
      await page.locator("#fb-contact").fill("example@example.invalid");
      await page.locator("#fb-error-form button[type=submit]").click();
      const error = await page.locator("#fb-error-preview").textContent();
      assert.match(error, /Synthetic contest rehearsal only: error/);
      assert.match(error, /example@example\.invalid/);
      assert.doesNotMatch(error, suppress);
      await page.locator("#fb-error-copy").click();
      await page.waitForFunction(async error => (await navigator.clipboard.readText()) === error, error);
      assert.equal(await page.evaluate(() => navigator.clipboard.readText()), error);

      await page.locator("#fb-suggest-text").fill(label + ": suggestion");
      await page.locator("#fb-suggest-form button[type=submit]").click();
      const suggestion = await page.locator("#fb-suggest-preview").textContent();
      assert.match(suggestion, /Synthetic contest rehearsal only: suggestion/);
      assert.doesNotMatch(suggestion, suppress);

      for (const name of ["sv-use","sv-clear","sv-help"]) await page.locator(`input[name="${name}"][value="3"]`).check();
      await page.locator("#fb-survey-comment").fill(label + ": survey");
      await page.locator("#fb-survey-form button[type=submit]").click();
      const report = await page.locator("#fb-survey-out").inputValue();
      assert.match(report, /Synthetic contest rehearsal only: survey/);
      assert.doesNotMatch(report, suppress);
      const [download] = await Promise.all([page.waitForEvent("download"),page.locator("#fb-survey-save").click()]);
      assert.equal(fs.readFileSync(await download.path(),"utf8"), report);
      assert.equal(new URL(page.url()).pathname,"/feedback.html");
      assert.deepEqual(unexpected,[]);
      assert.equal(outgoing,0,"Preparing feedback must not send a request");
      await c.close();
    }
    console.log("Feedback drafts passed RU/EN/ZH: all three previews remain local, clipboard and text file match, diagnostic tokens are absent.");
  } finally {await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
