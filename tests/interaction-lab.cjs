"use strict";
// Synthetic Chromium interactions only. These observations cannot establish
// the field 75th percentile. The library is injected in the test profile only.
const { chromium } = require("playwright");
const path = require("node:path");
const fs = require("node:fs");
const assert = require("node:assert/strict");
const base = process.env.QUALITY_BASE_URL || "http://127.0.0.1:4173";
const library = path.join(path.dirname(require.resolve("web-vitals")), "web-vitals.iife.js");
const routes = ["index", "npa", "reference", "search", "tests", "scenarios", "teachers", "learner"];
(async () => {
  const browser = await chromium.launch({args:["--no-sandbox"]});
  const results = [];
  try {
    for (const width of [390,1366]) {
      const page = await browser.newPage({viewport:{width,height:900},serviceWorkers:"block"});
      // Include short interactions down to the Event Timing API minimum (default is 40 ms).
      await page.addInitScript({content:fs.readFileSync(library, "utf8") + '\nwebVitals.onINP(m => { window.labINP = m.value; }, {reportAllChanges:true, durationThreshold:16});'});
      for (const route of routes) {
        await page.goto(base + "/" + route + ".html",{waitUntil:"networkidle"});
        await page.locator("[data-style-btn]").click();
        await page.locator('[data-style-option="forest"]').click();
        await page.keyboard.press("Escape");
        if (route === "learner") {
          await page.locator("#learner-code").pressSequentially("QA-01", {delay:70});
          assert.equal(await page.locator("#learner-code").inputValue(), "QA-01");
        }
        const search = {search:"#site-q",reference:"#reference-search",npa:"#npa-search"}[route];
        if (search) {
          await page.locator(search).pressSequentially("жгут",{delay:70});
          await page.waitForTimeout(350);
        }
        await page.waitForTimeout(550);
        // The observer is delivered on idle. Never count an absent sample as zero.
        await page.waitForFunction(()=>Number.isFinite(window.labINP), null, {timeout:3000});
        const inp = await page.evaluate(()=>window.labINP);
        results.push({route,width,inp});
        console.log(JSON.stringify({route,width,inp}));
        await page.emulateMedia({media:"print"});
        const pdf = await page.pdf({format:"A4"});
        assert.ok(pdf.length > 5000 && pdf.subarray(0,4).toString() === "%PDF",route);
        await page.emulateMedia({media:"screen"});
      }
      await page.close();
    }
    const observed = results.filter(r=>Number.isFinite(r.inp));
    console.log("INP observations",observed.length,"of",results.length);
    assert.equal(observed.length, results.length, "Missing interaction entries");
    assert.deepEqual(observed.filter(r=>r.inp>200),[]);
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
