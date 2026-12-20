"use strict";
const assert = require("node:assert/strict");
const {chromium} = require("playwright");
const base = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
(async () => {
  const browser = await chromium.launch({args:["--no-sandbox"]});
  try {
    for (const [lang, width] of [["ru",1280],["en",390],["zh",320]]) {
      const c = await browser.newContext({serviceWorkers:"block",viewport:{width,height:844},reducedMotion:"reduce"});
      try {
        await c.addInitScript(value => localStorage.setItem("pp-lang",value),lang);
        const page = await c.newPage();
        for (const [term,fragment,id] of [["poryadok-220n","prikaz-220n","doc-prikaz-220n"],["medicinskaya-pomoshch","fz-323/st-31","art-fz-323-st-31"]]) {
          await page.goto(base+"/glossary.html#g-"+term);
          const href = "npa.html#"+fragment;
          await page.locator("#g-"+term+" a[href='"+href+"']").click();
          await page.waitForURL(u => u.pathname.endsWith("/npa.html") && u.hash === "#"+fragment);
          await page.locator("#"+id).waitFor({state:"attached"});
          assert.equal(await page.locator("html").getAttribute("lang"),lang);
          await page.waitForFunction(target => {
            const y = document.getElementById(target).getBoundingClientRect().top;
            return window.scrollY > 0 && y >= -3 && y < window.innerHeight / 2;
          },id,{timeout:10000});
          console.log(lang+": "+href+" -> "+id+" in viewport");
        }
      } finally { await c.close(); }
    }
  } finally { await browser.close(); }
})().catch(err => {console.error(err);process.exitCode=1;});
